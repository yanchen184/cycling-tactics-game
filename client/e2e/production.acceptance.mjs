/**
 * 正式環境驗收：真實大廳 https://game.yanchen.app ＋ 正式遊戲 https://cycling.yanchen.app。
 *
 *   node e2e/production.acceptance.mjs --entry=direct|card --viewport=desktop|mobile --account=register|login
 *
 * 環境變數：
 *   帳號：LIVE_ACCOUNTS_FILE（既有帳號 JSON，{ "<key>": { name, email, password } }）＋ ACCOUNT_KEY（預設 a），
 *         或 PROD_EMAIL、PROD_PASSWORD、PROD_NAME（register 時用）。
 *   BROWSER（chromium／firefox／webkit，預設 chromium）、PROD_SHOT_DIR（截圖與 evidence JSON 目錄）。
 * entry=direct：從遊戲頁按「登入」到大廳登入頁，登入後導回遊戲。
 * entry=card：在大廳登入，從大廳卡片按「開始遊戲」開新分頁進遊戲。
 * 大廳帳號模式打完一場並登出後，再切到 #local 本機模式對電腦打完一場。
 * evidence 記 console 錯誤、頁面錯誤、失敗請求與 HTTP ≥ 400 回應。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit, expect } from '@playwright/test';

const LOBBY = 'https://game.yanchen.app';
const GAME = 'https://cycling.yanchen.app/';
const GAME_ID = 'cycling-tactics';
const RACES_PATH = '/api/races';
const ACTIONS_PATH = '/api/races/current/actions';
const MAX_STEPS = 200;
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

const args = Object.fromEntries(process.argv.slice(2).map((arg) => arg.replace(/^--/, '').split('=')));
const entry = args.entry ?? 'direct';
const viewportName = args.viewport ?? 'desktop';
const accountMode = args.account ?? 'login';
const BROWSERS = { chromium, firefox, webkit };
const browserName = process.env.BROWSER ?? 'chromium';
if (!BROWSERS[browserName]) throw new Error(`BROWSER 只能是 ${Object.keys(BROWSERS).join('／')}`);

function loadUser() {
  if (process.env.LIVE_ACCOUNTS_FILE) {
    const accounts = JSON.parse(readFileSync(process.env.LIVE_ACCOUNTS_FILE, 'utf8'));
    const account = accounts[process.env.ACCOUNT_KEY ?? 'a'];
    if (!account) throw new Error('LIVE_ACCOUNTS_FILE 裡沒有 ACCOUNT_KEY 指定的帳號');
    return { name: account.name, email: account.email, password: account.password };
  }
  return { name: process.env.PROD_NAME, email: process.env.PROD_EMAIL, password: process.env.PROD_PASSWORD };
}
const user = loadUser();
if (!user.email || !user.password || (accountMode === 'register' && !user.name)) {
  throw new Error('需要 LIVE_ACCOUNTS_FILE，或 PROD_EMAIL、PROD_PASSWORD；register 另需 PROD_NAME');
}
const SHOT_DIR = process.env.PROD_SHOT_DIR ?? 'prod-screenshots';
const prefix = `${browserName}-${entry}-${viewportName}`;
const evidence = { browser: browserName, entry, viewport: viewportName, account: accountMode, steps: {} };
mkdirSync(SHOT_DIR, { recursive: true });

/** 帳號欄位（名稱、email、大廳玩家名）在截圖中以色塊遮蓋。 */
const IDENTITY_SELECTORS = 'input[name=name], input[name=email], [data-testid=lobby-player-name]';

async function shot(page, name) {
  await page.waitForTimeout(400);
  const path = `${SHOT_DIR}/${prefix}-${name}.png`;
  await page.screenshot({ path, fullPage: true, mask: [page.locator(IDENTITY_SELECTORS)], maskColor: '#9aa3ad' });
  evidence.steps[name] = { ...(evidence.steps[name] ?? {}), screenshot: path };
}

const statsText = ({ races, finished, wins, bestTurns }) => `出賽${races}完賽${finished}勝場${wins}最快獲勝回合${bestTurns ?? '—'}`;
const parseStats = (text) => {
  const match = text.match(/出賽(\d+)完賽(\d+)勝場(\d+)最快獲勝回合(\d+|—)/);
  if (!match) throw new Error(`戰績格式不符：${text}`);
  const [, races, finished, wins, best] = match;
  return { races: Number(races), finished: Number(finished), wins: Number(wins), bestTurns: best === '—' ? null : Number(best) };
};

async function submitLobbyForm(page) {
  if (accountMode === 'register') {
    await page.locator('#tab-register').click();
    const form = page.locator('#form-register');
    await form.locator('input[name=name]').fill(user.name);
    await form.locator('input[name=email]').fill(user.email);
    await form.locator('input[name=password]').fill(user.password);
    await shot(page, '02-lobby-register');
    await form.locator('button[type=submit]').click();
  } else {
    const form = page.locator('#form-login');
    await form.locator('input[name=email]').fill(user.email);
    await form.locator('input[name=password]').fill(user.password);
    await shot(page, '02-lobby-login');
    await form.locator('button[type=submit]').click();
  }
}

/** 從遊戲頁按登入 → 大廳登入頁 → 導回遊戲頁。 */
async function enterDirect(page) {
  await page.goto(GAME);
  await expect(page.getByTestId('mode-lobby')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('lobby-account')).toHaveAttribute('data-status', 'signed-out');
  await shot(page, '01-game-signed-out');
  await page.getByTestId('lobby-login-button').click();
  await page.waitForURL((url) => url.origin === LOBBY && url.pathname.startsWith('/login'));
  evidence.steps.loginPage = { url: page.url() };
  await submitLobbyForm(page);
  await page.waitForURL((url) => url.origin === new URL(GAME).origin, { timeout: 20_000 });
  evidence.steps.returnedTo = { url: page.url() };
  return page;
}

/** 大廳登入 → 卡片「開始遊戲」→ 新分頁。 */
async function enterFromCard(page) {
  await page.goto(`${LOBBY}/login.html?return=${encodeURIComponent(`${LOBBY}/`)}`);
  await submitLobbyForm(page);
  await page.waitForURL((url) => url.origin === LOBBY && !url.pathname.startsWith('/login'));
  const card = page.locator(`.card[data-id="${GAME_ID}"]`);
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();
  await shot(page, '01-lobby-card');
  const play = page.locator(`a.btn-play[data-game="${GAME_ID}"]`).first();
  evidence.steps.card = { href: await play.getAttribute('href'), text: (await card.innerText()).slice(0, 200) };
  const [gamePage] = await Promise.all([page.context().waitForEvent('page'), play.click()]);
  await gamePage.waitForLoadState('domcontentloaded');
  evidence.steps.returnedTo = { url: gamePage.url() };
  return gamePage;
}

async function fromUi(page, path, click) {
  const pending = page.waitForResponse((res) => res.url().endsWith(path) && res.request().method() === 'POST');
  await click();
  const res = await pending;
  const body = await res.json();
  await expect(page.getByText('同步中…')).toHaveCount(0);
  return { status: res.status(), body, request: res.request().postDataJSON() };
}

async function pickButton(page) {
  for (const spaces of [3, 2, 1]) {
    const button = page.getByTestId(`action-move-${spaces}`);
    if (await button.isEnabled()) return { button, action: `move-${spaces}` };
  }
  return { button: page.getByTestId('action-rest'), action: 'rest' };
}

/** 選角：玩家點第一人、等電腦選兩人、再點兩人；只點可按的卡。 */
async function draft(page) {
  const free = async () => {
    const ids = [];
    for (let id = 1; id <= 10; id += 1) {
      const card = page.getByTestId(`draft-card-${id}`);
      if (await card.isEnabled()) ids.push(id);
    }
    return ids;
  };
  const first = (await free())[0];
  await page.getByTestId(`draft-card-${first}`).click();
  await expect(page.getByTestId('draft-status')).toHaveText('第 4 輪選擇: 您的選擇');
  const rest = (await free()).slice(0, 2);
  for (const id of rest) await page.getByTestId(`draft-card-${id}`).click();
  await expect(page.getByTestId('draft-status')).toHaveText('選擇完成！');
  return [first, ...rest];
}

/** 本機模式（#local）：電腦在瀏覽器內行動；能走就走最多格，不能就休息，直到結果畫面。 */
async function playLocal(page) {
  await page.goto(`${GAME}#local`);
  await page.reload();
  await expect(page.getByTestId('mode-local')).toHaveAttribute('aria-current', 'page');
  await page.getByText('開始新遊戲').click();
  for (let pick = 0; pick < 3; pick += 1) {
    await page.getByTestId('draft-status').filter({ hasText: '您的選擇' }).waitFor();
    await page.locator('.character-card:not([disabled])').first().click();
  }
  await page.getByTestId('draft-confirm').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await shot(page, '09-local-race-started');
  let actions = 0;
  for (let i = 0; i < MAX_STEPS * 20 && !(await page.getByTestId('race-result').count()); i += 1) {
    const rest = page.getByTestId('action-rest');
    if (!(await rest.count()) || !(await rest.isEnabled())) {
      await page.waitForTimeout(200);
      continue;
    }
    const { button } = await pickButton(page);
    await button.click();
    actions += 1;
    await page.waitForTimeout(150);
  }
  await expect(page.getByTestId('race-result')).toBeVisible();
  await shot(page, '10-local-result');
  evidence.steps.local = { actions, result: (await page.getByTestId('race-result').innerText()).replace(/\s+/g, ' ').slice(0, 80) };
}

/** 記錄 console 錯誤、頁面錯誤、失敗請求與 HTTP ≥ 400（只記路徑，不記 query）。 */
function watchErrors(context) {
  const errors = { console: [], page: [], requestFailed: [], http: [] };
  const where = (url) => { const u = new URL(url); return `${u.origin}${u.pathname}`; };
  const attach = (p) => {
    p.on('console', (msg) => { if (msg.type() === 'error') errors.console.push(msg.text().slice(0, 200)); });
    p.on('pageerror', (err) => errors.page.push(String(err).slice(0, 200)));
    p.on('requestfailed', (req) => errors.requestFailed.push(`${req.method()} ${where(req.url())} ${req.failure()?.errorText ?? ''}`));
    p.on('response', (res) => { if (res.status() >= 400) errors.http.push(`${res.request().method()} ${where(res.url())} ${res.status()}`); });
  };
  context.on('page', attach);
  return errors;
}

async function main() {
  const mobile = viewportName === 'mobile';
  const browser = await BROWSERS[browserName].launch();
  // Firefox 不支援 isMobile，手機只設寬度與觸控
  const context = await browser.newContext({ viewport: VIEWPORTS[viewportName], hasTouch: mobile, ...(browserName === 'firefox' ? {} : { isMobile: mobile }) });
  const consoleErrors = watchErrors(context);
  const lobbyPage = await context.newPage();

  try {
    const page = entry === 'card' ? await enterFromCard(lobbyPage) : await enterDirect(lobbyPage);

    // 身分：名字來自大廳帳號、唯讀
    await expect(page.getByTestId('mode-lobby')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('lobby-account')).toHaveAttribute('data-status', 'signed-in', { timeout: 20_000 });
    await expect(page.getByTestId('lobby-player-name')).toHaveValue(user.name ?? /.+/);
    await expect(page.getByTestId('lobby-player-name')).toHaveAttribute('readonly', '');
    const statsBefore = parseStats(await page.getByTestId('lobby-stats').innerText().then((t) => t.replace(/\s+/g, '')));
    const shownName = await page.getByTestId('lobby-player-name').inputValue();
    evidence.steps.identity = { playerNameShown: shownName.length > 0, playerNameMatchesAccount: !user.name || shownName === user.name, statsBefore };
    // 帳號上一場已結束時，畫面先顯示那場的結果（存在服務端），按「再玩一次」回到選角
    await expect(page.getByRole('heading', { name: '選擇角色' }).or(page.getByTestId('play-again'))).toBeVisible();
    if (await page.getByTestId('play-again').isVisible()) {
      evidence.steps.previousRaceShown = (await page.getByTestId('race-result').innerText()).replace(/\s+/g, ' ').slice(0, 120);
      await shot(page, '03-signed-in-previous-result');
      await page.getByTestId('play-again').click();
    }
    await expect(page.getByRole('heading', { name: '選擇角色' })).toBeVisible();
    await shot(page, '03-signed-in');

    // 開賽
    await page.getByLabel('經典賽道').check();
    const picks = await draft(page);
    await shot(page, '04-draft-done');
    const started = await fromUi(page, RACES_PATH, () => page.getByTestId('draft-confirm').click());
    expect(started.status).toBe(200);
    expect(started.request).toEqual({ picks, trackType: 'classic' });
    await expect(page.getByTestId('game-board')).toBeVisible();
    await shot(page, '05-race-started');

    // 打完整場
    let race = started.body.race;
    const tally = { steps: 0, byAction: {} };
    for (let step = 0; step < MAX_STEPS && race.status !== 'finished'; step += 1) {
      await expect(page.getByTestId('turn-indicator')).toHaveText('輪到你');
      const { button, action } = await pickButton(page);
      const result = await fromUi(page, ACTIONS_PATH, () => button.click());
      expect(result.status).toBe(200);
      race = result.body.race;
      tally.steps += 1;
      tally.byAction[action] = (tally.byAction[action] ?? 0) + 1;
      if (step === 4) await shot(page, '06-race-in-progress');
    }
    expect(race.status).toBe('finished');
    const won = race.winner === 0;
    const outcome = race.winner === null ? '雙方平手' : won ? '你贏了！' : '對手獲勝';
    await expect(page.getByTestId('race-result')).toContainText(outcome);
    const best = won ? (statsBefore.bestTurns === null ? race.round : Math.min(statsBefore.bestTurns, race.round)) : statsBefore.bestTurns;
    const expectedStats = { races: statsBefore.races + 1, finished: statsBefore.finished + 1, wins: statsBefore.wins + (won ? 1 : 0), bestTurns: best };
    await expect(page.getByTestId('lobby-stats')).toHaveText(statsText(expectedStats));
    await shot(page, '07-race-result');
    evidence.steps.race = { raceId: race.id, picks, rounds: race.round, outcome, tally, positions: race.teams.map((t) => t.position), statsAfter: expectedStats };

    // 重新整理後戰績仍在（存在服務端）
    await page.reload();
    await expect(page.getByTestId('lobby-account')).toHaveAttribute('data-status', 'signed-in', { timeout: 20_000 });
    await expect(page.getByTestId('lobby-stats')).toHaveText(statsText(expectedStats));
    evidence.steps.reloadKeepsStats = true;

    // 登出
    await page.getByTestId('lobby-logout-button').click();
    await expect(page.getByTestId('lobby-account')).toHaveAttribute('data-status', 'signed-out');
    await page.reload();
    await expect(page.getByTestId('lobby-account')).toHaveAttribute('data-status', 'signed-out');
    const session = await page.evaluate(async (url) => (await fetch(url, { credentials: 'include' })).json(), `${LOBBY}/api/session`);
    expect(session.user ?? null).toBeNull();
    await shot(page, '08-logged-out');
    evidence.steps.logout = { session };

    // 本機模式（#local）對瀏覽器內電腦打一場
    await playLocal(page);
    evidence.consoleErrors = consoleErrors;
    evidence.result = 'pass';
  } catch (error) {
    evidence.result = 'fail';
    evidence.error = String(error?.stack ?? error);
    evidence.consoleErrors = consoleErrors;
    for (const p of context.pages()) await p.screenshot({ path: `${SHOT_DIR}/${prefix}-zz-failure-${context.pages().indexOf(p)}.png`, fullPage: true, mask: [p.locator(IDENTITY_SELECTORS)], maskColor: '#9aa3ad' }).catch(() => {});
    process.exitCode = 1;
  } finally {
    writeFileSync(`${SHOT_DIR}/${prefix}.json`, `${JSON.stringify(evidence, null, 2)}\n`);
    await browser.close();
  }
  console.log(JSON.stringify({ result: evidence.result, error: evidence.error?.split('\n')[0], race: evidence.steps.race, identity: evidence.steps.identity, previousRaceShown: evidence.steps.previousRaceShown, returnedTo: evidence.steps.returnedTo, local: evidence.steps.local, errors: evidence.consoleErrors }, null, 2));
}

await main();
