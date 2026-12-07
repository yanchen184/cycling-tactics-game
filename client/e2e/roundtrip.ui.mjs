/**
 * 大廳帳號端對端實測：game-lobby Worker（LOBBY_DIR，wrangler dev 本機儲存）＋本機服務端（server/dev/localServer.mjs）＋實際遊戲頁。
 * 截圖與 roundtrip.json 寫到 SCREENSHOT_DIR。
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { API_ORIGIN, GAME_BASE, LOBBY_DIR, LOBBY_ORIGIN, SCREENSHOT_DIR } from '../../tests/lobby/lobbyTarget.mjs';

const RUN = Date.now().toString(36);
const PASSWORD = 'cycling-lobby-2026';
const AUD = 'cycling-tactics';
const RACES_PATH = '/api/races';
const ACTIONS_PATH = '/api/races/current/actions';
const MAX_STEPS = 200;
const LOGIN_PAGE = /\/login(\.html)?\?return=/;
const MOBILE = { width: 390, height: 844 };
const HUMAN = 0;
const lobbyCommit = execFileSync('git', ['-C', LOBBY_DIR, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const evidence = { run: RUN, lobby: LOBBY_ORIGIN, lobbyCommit, api: API_ORIGIN, checks: {} };
const { checks } = evidence;

mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}.png`, fullPage: true });
}

const account = (page) => page.getByTestId('lobby-account');
const statsText = ({ races, finished, wins, bestTurns }) => `出賽${races}完賽${finished}勝場${wins}最快獲勝回合${bestTurns ?? '—'}`;
const riderIds = (team) => team.riders.map((rider) => rider.id).sort((a, b) => a - b);

/** 在大廳登入頁註冊；大廳只導回自己或 games.json 登記的 https origin，本機遊戲頁不在其中，所以停在大廳首頁，之後自行回到遊戲。 */
async function registerOnLobby(page, user, shotName) {
  await expect(page).toHaveURL(LOGIN_PAGE);
  await page.locator('#tab-register').click();
  const form = page.locator('#form-register');
  await form.locator('input[name=name]').fill(user.name);
  await form.locator('input[name=email]').fill(user.email);
  await form.locator('input[name=password]').fill(PASSWORD);
  if (shotName) await shot(page, shotName);
  await form.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

async function openLobbyMode(page) {
  await page.goto(`${GAME_BASE}#lobby`);
  await expect(account(page)).not.toHaveAttribute('data-status', 'loading');
}

/** 用遊戲頁瀏覽器的大廳 cookie 讀大廳 API（與 SDK 一樣走 CORS + credentials）。 */
const lobbyGet = (page, path) =>
  page.evaluate(async (url) => {
    const response = await fetch(url, { credentials: 'include' });
    return { status: response.status, body: await response.json() };
  }, `${LOBBY_ORIGIN}${path}`);

async function ticketOf(page, aud = AUD) {
  const { status, body } = await lobbyGet(page, `/api/ticket?aud=${aud}`);
  expect(status).toBe(200);
  return body.ticket;
}

/** 從遊戲頁直接打服務端，Authorization 由測試指定。 */
const apiCall = (page, path, { authorization, method = 'GET', body } = {}) =>
  page.evaluate(
    async ({ url, authorization, method, body }) => {
      const headers = {};
      if (authorization) headers.authorization = authorization;
      if (body !== undefined) headers['content-type'] = 'application/json';
      const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    },
    { url: `${API_ORIGIN}${path}`, authorization, method, body },
  );

const bearer = async (page) => `Bearer ${await ticketOf(page)}`;
const me = async (page) => (await apiCall(page, '/api/me', { authorization: await bearer(page) })).body;

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const decodePart = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

function tamperSignature(ticket) {
  const [header, payload, signature] = ticket.split('.');
  const flipped = signature[5] === 'A' ? 'B' : 'A';
  return `${header}.${payload}.${signature.slice(0, 5)}${flipped}${signature.slice(6)}`;
}

function tamperPayload(ticket, changes) {
  const [header, payload, signature] = ticket.split('.');
  return `${header}.${b64url({ ...decodePart(payload), ...changes })}.${signature}`;
}

function unknownKid(ticket) {
  const [header, payload, signature] = ticket.split('.');
  return `${b64url({ ...decodePart(header), kid: 'not-a-lobby-key' })}.${payload}.${signature}`;
}

/** 從畫面做一個動作，等服務端回應並等畫面同步完。 */
async function fromUi(page, path, click) {
  const pending = page.waitForResponse((res) => res.url().endsWith(path) && res.request().method() === 'POST');
  await click();
  const res = await pending;
  const body = await res.json();
  await expect(page.getByText('同步中…')).toHaveCount(0);
  return { status: res.status(), body, request: res.request().postDataJSON() };
}

/** 1-2-2-1 選角：玩家點 1、等電腦選兩人、點 2 與 3、等電腦選最後一人。 */
async function draftFromUi(page, picks, shotName) {
  await page.getByTestId(`draft-card-${picks[0]}`).click();
  await expect(page.getByTestId('draft-status')).toHaveText('第 4 輪選擇: 您的選擇');
  await page.getByTestId(`draft-card-${picks[1]}`).click();
  await page.getByTestId(`draft-card-${picks[2]}`).click();
  await expect(page.getByTestId('draft-status')).toHaveText('選擇完成！');
  if (shotName) await shot(page, shotName);
}

/** 能走就走最多格，體力不夠就休息。 */
async function pickButton(page) {
  for (const spaces of [3, 2, 1]) {
    const button = page.getByTestId(`action-move-${spaces}`);
    if (await button.isEnabled()) return { button, action: `move-${spaces}` };
  }
  return { button: page.getByTestId('action-rest'), action: 'rest' };
}

/** 從畫面一路點行動，直到比賽結束。 */
async function raceToFinish(page, { midShot }) {
  let race = (await me(page)).race;
  const tally = { steps: 0, byAction: {} };
  for (let step = 0; step < MAX_STEPS && race.status !== 'finished'; step += 1) {
    await expect(page.getByTestId('turn-indicator')).toHaveText('輪到你');
    const { button, action } = await pickButton(page);
    const result = await fromUi(page, ACTIONS_PATH, () => button.click());
    expect(result.status).toBe(200);
    expect(Object.keys(result.request).sort()).toEqual(['action', 'raceId']);
    race = result.body.race;
    tally.steps += 1;
    tally.byAction[action] = (tally.byAction[action] ?? 0) + 1;
    if (step === 4 && midShot) await shot(page, midShot);
  }
  return { race, tally };
}

test('LOBBY-UI 風馳電掣大廳帳號：登入、身分、完整一場、錯票、登出', async ({ browser }) => {
  const ming = { name: '阿明', email: `ming-${RUN}@example.test` };
  const mei = { name: '小美', email: `mei-${RUN}@example.test` };

  const contextA = await browser.newContext();
  const page = await contextA.newPage();

  // 1. #local 是本機模式（原玩法）；網站根目錄預設大廳帳號模式 → 未登入
  await page.goto('#local');
  await expect(page.getByTestId('mode-local')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: '開始新遊戲' })).toBeVisible();
  await shot(page, '01-local-mode');
  await page.goto(GAME_BASE);
  await expect(page.getByTestId('mode-lobby')).toHaveAttribute('aria-current', 'page');
  await expect(account(page)).toHaveAttribute('data-status', 'signed-out');
  await expect(page.getByRole('button', { name: '開始新遊戲' })).toHaveCount(0);
  await expect(page.getByTestId('draft-status')).toHaveCount(0);
  await shot(page, '02-lobby-signed-out');

  // 2. 大廳註冊 → 回到大廳帳號模式 → 經典賽道選角 → 開賽
  await page.getByTestId('lobby-login-button').click();
  await registerOnLobby(page, ming, '03-lobby-register');
  checks.returnTarget = { requested: GAME_BASE, landed: page.url(), lobbyHome: page.url() === `${LOBBY_ORIGIN}/` };
  expect(page.url()).toBe(`${LOBBY_ORIGIN}/`);
  await openLobbyMode(page);
  await expect(account(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('lobby-player-name')).toHaveValue(ming.name);
  await expect(page.getByTestId('lobby-player-name')).toHaveAttribute('readonly', '');
  await expect(page.getByTestId('lobby-stats')).toHaveText(statsText({ races: 0, finished: 0, wins: 0, bestTurns: null }));
  await expect(page.getByRole('heading', { name: '選擇角色' })).toBeVisible();
  await shot(page, '04-signed-in-draft');
  const session = await lobbyGet(page, '/api/session');
  checks.login = { lobbySession: session.body.user?.name, playerName: await page.getByTestId('lobby-player-name').inputValue() };

  await page.getByLabel('經典賽道').check();
  await draftFromUi(page, [1, 2, 3], '05-draft-done');
  const started = await fromUi(page, RACES_PATH, () => page.getByTestId('draft-confirm').click());
  expect(started.status).toBe(200);
  expect(started.request).toEqual({ picks: [1, 2, 3], trackType: 'classic' });
  expect(riderIds(started.body.race.teams[0])).toEqual([1, 2, 3]);
  expect(riderIds(started.body.race.teams[1])).toEqual([4, 6, 7]);
  expect(started.body.race.track).toHaveLength(20);
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('lobby-stats')).toHaveText(statsText({ races: 1, finished: 0, wins: 0, bestTurns: null }));
  await shot(page, '06-race-started');
  const raceId = started.body.race.id;

  // 3. 休息一次 → 重新整理後局面一樣（存在服務端）
  const firstAction = await fromUi(page, ACTIONS_PATH, () => page.getByTestId('action-rest').click());
  expect(firstAction.status).toBe(200);
  expect(firstAction.request).toEqual({ raceId, action: { type: 'rest' } });
  expect(firstAction.body.race.turn).toBe(HUMAN);
  expect(firstAction.body.race.round).toBe(2);
  await expect(page.getByTestId('round')).toHaveText('第 2 / 40 回合');
  const before = await me(page);
  await page.reload();
  await expect(account(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('round')).toHaveText('第 2 / 40 回合');
  const afterReload = await me(page);
  expect(afterReload.race).toEqual(before.race);
  checks.reloadKeepsRace = {
    raceId,
    round: afterReload.race.round,
    weather: afterReload.race.weather,
    positions: afterReload.race.teams.map((team) => team.position),
    same: true,
  };

  // 4. 防作弊：只接受白名單行動與開賽設定，違規請求不改動服務端局面（票證只能用一次，每次請求重新取票）
  const post = async (path, body) => apiCall(page, path, { authorization: await bearer(page), method: 'POST', body });
  const cheats = {
    unknownAction: await post(ACTIONS_PATH, { raceId, action: { type: 'teleport' } }),
    tooFar: await post(ACTIONS_PATH, { raceId, action: { type: 'move', spaces: 9 } }),
    otherTeamAbility: await post(ACTIONS_PATH, { raceId, action: { type: 'ability', riderId: 4 } }),
    staleRaceId: await post(ACTIONS_PATH, { raceId: 'not-this-race', action: { type: 'rest' } }),
    unknownTrack: await post(RACES_PATH, { picks: [1, 2, 3], trackType: 'moon' }),
    takenRider: await post(RACES_PATH, { picks: [1, 1, 2], trackType: 'classic' }),
    picksNotArray: await post(RACES_PATH, { picks: '1,2,3', trackType: 'classic' }),
  };
  expect(cheats.unknownAction).toMatchObject({ status: 400, body: { error: '不認得這個行動' } });
  expect(cheats.tooFar).toMatchObject({ status: 400, body: { error: '踩踏只能前進 1 到 3 格' } });
  expect(cheats.otherTeamAbility).toMatchObject({ status: 400, body: { error: '這名車手不在你的車隊' } });
  expect(cheats.staleRaceId).toMatchObject({ status: 409, body: { error: '這場比賽已不存在或已被取代' } });
  expect(cheats.unknownTrack).toMatchObject({ status: 400, body: { error: '賽道類型不存在' } });
  expect(cheats.takenRider).toMatchObject({ status: 400, body: { error: '這名車手已經被選走了' } });
  expect(cheats.picksNotArray).toMatchObject({ status: 400, body: { error: '請選擇 3 名車手' } });
  const afterCheats = await me(page);
  expect(afterCheats.race).toEqual(before.race);
  expect(afterCheats.stats).toEqual(before.stats);
  checks.cheats = cheats;

  // 5. 身分權限：另一個大廳帳號拿阿明的比賽 id 送行動被拒；送來的名字不採用；阿明的比賽不變
  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  await pageB.goto(`${GAME_BASE}#lobby`);
  await expect(account(pageB)).toHaveAttribute('data-status', 'signed-out');
  await pageB.getByTestId('lobby-login-button').click();
  await registerOnLobby(pageB, mei);
  await openLobbyMode(pageB);
  await expect(pageB.getByTestId('lobby-player-name')).toHaveValue(mei.name);
  await expect(pageB.getByRole('heading', { name: '選擇角色' })).toBeVisible();
  const meiAct = await apiCall(pageB, ACTIONS_PATH, { authorization: await bearer(pageB), method: 'POST', body: { raceId, action: { type: 'rest' } } });
  const spoofName = await apiCall(pageB, RACES_PATH, {
    authorization: await bearer(pageB),
    method: 'POST',
    body: { picks: [5, 8, 9], trackType: 'mountain', name: '阿明', id: raceId },
  });
  expect(meiAct).toMatchObject({ status: 409, body: { error: '這場比賽已不存在或已被取代' } });
  expect(spoofName.status).toBe(200);
  expect(spoofName.body.player.name).toBe(mei.name);
  expect(spoofName.body.race.id).not.toBe(raceId);
  expect((await me(page)).race).toEqual(before.race);
  await pageB.reload();
  await expect(pageB.getByTestId('game-board')).toBeVisible();
  await expect(pageB.getByTestId('lobby-player-name')).toHaveValue(mei.name);
  await shot(pageB, '07-other-account');
  checks.identity = {
    otherAccountAction: meiAct,
    nameFromRequestIgnored: spoofName.body.player,
    otherAccountRaceId: spoofName.body.race.id,
    ownerRaceUnchanged: true,
  };

  // 6. 完整一場：從畫面點行動直到比賽結束 → 結果與戰績 → 結束後再送行動被拒 → 再玩一次回到選角
  const finished = await raceToFinish(page, { midShot: '08-race-in-progress' });
  expect(finished.race.status).toBe('finished');
  await expect(page.getByTestId('race-result')).toBeVisible();
  const won = finished.race.winner === HUMAN;
  const outcome = finished.race.winner === null ? '雙方平手' : won ? '你贏了！' : '對手獲勝';
  await expect(page.getByTestId('race-result')).toContainText(outcome);
  const expectedStats = { races: 1, finished: 1, wins: won ? 1 : 0, bestTurns: won ? finished.race.round : null };
  await expect(page.getByTestId('lobby-stats')).toHaveText(statsText(expectedStats));
  await shot(page, '09-race-result');
  const afterFinish = await me(page);
  expect(afterFinish.stats).toEqual(expectedStats);
  const actAfterFinish = await post(ACTIONS_PATH, { raceId, action: { type: 'rest' } });
  expect(actAfterFinish).toMatchObject({ status: 400, body: { error: '比賽已經結束' } });
  await page.getByTestId('play-again').click();
  await expect(page.getByRole('heading', { name: '選擇角色' })).toBeVisible();
  await shot(page, '10-play-again-draft');
  checks.fullRace = {
    raceId,
    tally: finished.tally,
    rounds: finished.race.round,
    winner: outcome,
    positions: finished.race.teams.map((team) => team.position),
    stats: afterFinish.stats,
    actionAfterFinish: actAfterFinish,
  };

  // 7. 錯票：缺票、亂碼、改簽章、改帳號、別款遊戲的票、未知金鑰都回 401
  const good = await ticketOf(page);
  const otherGame = await ticketOf(page, 'reversi');
  const badTickets = {
    missing: await apiCall(page, '/api/me'),
    garbage: await apiCall(page, '/api/me', { authorization: 'Bearer not.a.ticket' }),
    tamperedSignature: await apiCall(page, '/api/me', { authorization: `Bearer ${tamperSignature(good)}` }),
    swappedAccount: await apiCall(page, '/api/me', { authorization: `Bearer ${tamperPayload(good, { sub: 'someone-else', name: '冒名' })}` }),
    otherGame: await apiCall(page, '/api/me', { authorization: `Bearer ${otherGame}` }),
    unknownKey: await apiCall(page, '/api/me', { authorization: `Bearer ${unknownKid(good)}` }),
  };
  expect(badTickets.missing).toMatchObject({ status: 401, body: { error: '缺少大廳票證' } });
  expect(badTickets.garbage).toMatchObject({ status: 401, body: { error: '票證格式錯誤' } });
  expect(badTickets.tamperedSignature).toMatchObject({ status: 401, body: { error: '票證簽章無效' } });
  expect(badTickets.swappedAccount).toMatchObject({ status: 401, body: { error: '票證簽章無效' } });
  expect(badTickets.otherGame).toMatchObject({ status: 401, body: { error: '票證不是給這款遊戲的' } });
  expect(badTickets.unknownKey).toMatchObject({ status: 401, body: { error: '找不到對應的大廳公鑰' } });
  checks.badTickets = badTickets;

  // 重放：大廳票證帶 jti，同一張票證第二次使用回 401
  const jti = decodePart(good.split('.')[1]).jti;
  const firstUse = await apiCall(page, '/api/me', { authorization: `Bearer ${good}` });
  const replay = await apiCall(page, '/api/me', { authorization: `Bearer ${good}` });
  expect(typeof jti).toBe('string');
  expect(firstUse.status).toBe(200);
  expect(replay).toMatchObject({ status: 401, body: { error: '票證已經用過，請重新取得' } });
  checks.replay = { jti, firstUse: firstUse.status, replay };

  // 畫面上的錯票：攔下對服務端的請求，換成改過簽章的票證
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const headers = { ...route.request().headers() };
    if (headers.authorization) headers.authorization = `Bearer ${tamperSignature(headers.authorization.slice(7))}`;
    return route.continue({ headers });
  });
  await page.reload();
  await expect(account(page)).toHaveAttribute('data-status', 'unavailable');
  await expect(page.getByTestId('lobby-error')).toHaveText('票證簽章無效');
  await expect(page.getByTestId('game-board')).toHaveCount(0);
  await expect(page.getByTestId('draft-status')).toHaveCount(0);
  await shot(page, '11-ui-tampered-ticket');
  await page.unroute(`${API_ORIGIN}/api/**`);
  await page.getByTestId('lobby-retry').click();
  await expect(account(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('lobby-stats')).toHaveText(statsText(expectedStats));
  checks.uiBadTicket = { shown: '票證簽章無效', retrySignedIn: true };

  // 8. 登出：大廳 session 清除，重新整理仍是未登入，也拿不到票證
  await page.getByTestId('lobby-logout-button').click();
  await expect(account(page)).toHaveAttribute('data-status', 'signed-out');
  await expect(page.getByTestId('game-board')).toHaveCount(0);
  await page.reload();
  await expect(account(page)).toHaveAttribute('data-status', 'signed-out');
  const afterLogout = await lobbyGet(page, '/api/session');
  const ticketAfterLogout = await lobbyGet(page, `/api/ticket?aud=${AUD}`);
  expect(afterLogout.body.user ?? null).toBeNull();
  expect(ticketAfterLogout.status).toBe(401);
  await shot(page, '12-logged-out');
  checks.logout = { session: afterLogout.body, ticketStatus: ticketAfterLogout.status };

  // 9. 再登入：戰績與上一場結果仍在（存在服務端，跟著大廳帳號走）
  await page.getByTestId('lobby-login-button').click();
  await expect(page).toHaveURL(LOGIN_PAGE);
  await page.locator('#form-login input[name=email]').fill(ming.email);
  await page.locator('#form-login input[name=password]').fill(PASSWORD);
  await page.locator('#form-login button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  await openLobbyMode(page);
  await expect(account(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('lobby-stats')).toHaveText(statsText(expectedStats));
  await expect(page.getByTestId('race-result')).toBeVisible();
  const relogin = await me(page);
  expect(relogin.race.id).toBe(raceId);
  await shot(page, '13-relogin-stats-kept');
  checks.relogin = { stats: relogin.stats, raceId: relogin.race.id };

  // 10. 本機模式仍是原玩法，不連服務端
  await page.getByTestId('mode-local').click();
  await expect(page.getByTestId('mode-local')).toHaveAttribute('aria-current', 'page');
  await expect(account(page)).toHaveCount(0);
  await page.getByRole('button', { name: '開始新遊戲' }).click();
  await expect(page.getByRole('heading', { name: '選擇角色' })).toBeVisible();
  await shot(page, '14-local-mode-after');
  checks.localModeAfter = true;

  // 11. 手機寬度 390px：同一帳號登入，看結果畫面、開新的一場並行動
  const mobile = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const phone = await mobile.newPage();
  await phone.goto(`${GAME_BASE}#lobby`);
  await expect(account(phone)).toHaveAttribute('data-status', 'signed-out');
  await shot(phone, '16-mobile-signed-out');
  await phone.getByTestId('lobby-login-button').click();
  await expect(phone).toHaveURL(LOGIN_PAGE);
  await phone.locator('#form-login input[name=email]').fill(ming.email);
  await phone.locator('#form-login input[name=password]').fill(PASSWORD);
  await shot(phone, '17-mobile-lobby-login');
  await phone.locator('#form-login button[type=submit]').click();
  await phone.waitForURL((url) => !url.pathname.startsWith('/login'));
  await openLobbyMode(phone);
  await expect(account(phone)).toHaveAttribute('data-status', 'signed-in');
  await expect(phone.getByTestId('lobby-stats')).toHaveText(statsText(expectedStats));
  await shot(phone, '18-mobile-signed-in-result');
  await phone.getByTestId('play-again').click();
  await draftFromUi(phone, [5, 8, 9], '19-mobile-draft');
  const mobileRace = await fromUi(phone, RACES_PATH, () => phone.getByTestId('draft-confirm').click());
  expect(mobileRace.status).toBe(200);
  const mobileMove = await fromUi(phone, ACTIONS_PATH, () => phone.getByTestId('action-rest').click());
  expect(mobileMove.status).toBe(200);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await shot(phone, '20-mobile-race');
  checks.mobile = { viewport: MOBILE, stats: mobileMove.body.stats, round: mobileMove.body.race.round, horizontalOverflowPx: overflow };
  await mobile.close();

  writeFileSync(`${SCREENSHOT_DIR}/roundtrip.json`, `${JSON.stringify(evidence, null, 2)}\n`);
  await contextA.close();
  await contextB.close();
});
