import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { createApp, handleAccountRequest } from '../src/api.js';
import { createLobbyVerifier } from '../src/lobbyTicket.js';
import { PlayerStore, decodeAccount, encodeAccount, forwardToPlayer } from '../src/worker.js';
import { AI, HUMAN, chooseAiAction } from '../../client/src/game/rules.js';
import { ISSUER, claims, createSigner } from './tickets.js';

const GAME_ORIGIN = 'http://localhost:3177';
const signer = await createSigner();
const EMPTY = { races: 0, finished: 0, wins: 0, bestTurns: null };
const SETUP = { picks: [1, 2, 3], trackType: 'random' };

function memoryStorage() {
  const data = new Map();
  return { data, get: async (key) => structuredClone(data.get(key)), put: async (key, value) => void data.set(key, structuredClone(value)) };
}

/** 與 dev/localServer.mjs 相同的組裝：每個帳號一份儲存；種子固定，比賽可重現。 */
function setup() {
  const stores = new Map();
  let ids = 0;
  const storeFor = (id) => stores.get(id) ?? stores.set(id, memoryStorage()).get(id);
  const app = createApp({
    verify: createLobbyVerifier({ origin: ISSUER, fetcher: async () => ({ ok: true, json: async () => ({ keys: [signer.jwk] }) }) }),
    allowedOrigins: [GAME_ORIGIN],
    dispatch: (account, request) =>
      handleAccountRequest(account, request, storeFor(account.id), { now: () => 1_000, newId: () => `race-${++ids}`, seed: () => 42 }),
  });
  return { app, stores };
}

async function call(app, path, { ticket, method = 'GET', body, origin = GAME_ORIGIN } = {}) {
  const init = { method, headers: {} };
  if (origin) init.headers.origin = origin;
  if (ticket) init.headers.authorization = `Bearer ${ticket}`;
  if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body);
  const response = await app(new Request(`http://api.test${path}`, init));
  return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
}

const post = (app, path, ticket, body) => call(app, path, { ticket, method: 'POST', body });
const act = (app, ticket, raceId, action) => post(app, '/api/races/current/actions', ticket, { raceId, action });
const ticketFor = (sub, name, extra = {}) => signer.sign(claims({ sub, name, ...extra }));

describe('API 身分', () => {
  it('缺票、錯票、給別款遊戲的票都回 401 與原因', async () => {
    const { app } = setup();
    const missing = await call(app, '/api/me');
    assert.deepEqual([missing.status, missing.body.error], [401, '缺少大廳票證']);
    const garbage = await call(app, '/api/me', { ticket: 'garbage' });
    assert.deepEqual([garbage.status, garbage.body.error], [401, '票證格式錯誤']);
    const otherGame = await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明', { aud: 'cycling-strategy' }) });
    assert.deepEqual([otherGame.status, otherGame.body.error], [401, '票證不是給這款遊戲的']);
  });

  it('名稱只取票證，請求帶的名稱與帳號不採用', async () => {
    const { app, stores } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    const me = await call(app, '/api/me', { ticket });
    assert.equal(me.status, 200);
    assert.deepEqual(me.body, { player: { id: 'user-a', name: '阿明' }, stats: EMPTY, race: null });

    const created = await post(app, '/api/races', ticket, { ...SETUP, name: '冒名', id: 'user-b', account: { id: 'user-b' } });
    assert.equal(created.status, 200);
    assert.deepEqual(created.body.player, { id: 'user-a', name: '阿明' });
    assert.equal(created.body.stats.races, 1);
    assert.deepEqual([...stores.keys()], ['user-a']);
  });

  it('B 拿 A 的比賽 id 行動被拒，A 的比賽不變', async () => {
    const { app } = setup();
    const a = await ticketFor('user-a', '阿明');
    const b = await ticketFor('user-b', '小美');
    const aRace = (await post(app, '/api/races', a, SETUP)).body.race;

    const asB = await act(app, b, aRace.id, { type: 'rest' });
    assert.deepEqual([asB.status, asB.body.error], [409, '這場比賽已不存在或已被取代']);
    assert.deepEqual((await call(app, '/api/me', { ticket: a })).body.race, aRace);
    assert.deepEqual((await call(app, '/api/me', { ticket: b })).body.stats, EMPTY);
  });
});

describe('API 比賽', () => {
  it('開賽時服務端完成選角：玩家拿到自己選的三人，電腦依序補上', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    const { race } = (await post(app, '/api/races', ticket, SETUP)).body;
    assert.deepEqual(race.teams[HUMAN].riders.map((r) => r.id), [1, 2, 3]);
    assert.deepEqual(race.teams[AI].riders.map((r) => r.id), [4, 6, 7]);
    assert.equal(race.track.length, 20);
    assert.equal(race.turn, HUMAN);
  });

  it('一路行動到終點，電腦每回合都有動作，戰績更新', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    let body = (await post(app, '/api/races', ticket, SETUP)).body;
    for (let i = 0; i < 300 && body.race.status === 'playing'; i += 1) {
      assert.equal(body.race.turn, HUMAN);
      const response = await act(app, ticket, body.race.id, chooseAiAction(body.race));
      assert.equal(response.status, 200);
      body = response.body;
    }
    assert.equal(body.race.status, 'finished');
    assert.ok(body.race.log.some((line) => line.includes('對手車隊｜')));
    const won = body.race.winner === HUMAN;
    assert.deepEqual(body.stats, { races: 1, finished: 1, wins: won ? 1 : 0, bestTurns: won ? body.race.round : null });
    const again = await act(app, ticket, body.race.id, { type: 'rest' });
    assert.deepEqual([again.status, again.body.error], [400, '比賽已經結束']);
  });

  it('不合規則的行動與選角回 400，比賽不變', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    const started = (await post(app, '/api/races', ticket, SETUP)).body;
    const bad = await act(app, ticket, started.race.id, { type: 'teleport' });
    assert.deepEqual([bad.status, bad.body.error], [400, '不認得這個行動']);
    const far = await act(app, ticket, started.race.id, { type: 'move', spaces: 9 });
    assert.deepEqual([far.status, far.body.error], [400, '踩踏只能前進 1 到 3 格']);
    const foreign = await act(app, ticket, started.race.id, { type: 'ability', riderId: 6 });
    assert.deepEqual([foreign.status, foreign.body.error], [400, '這名車手不在你的車隊']);
    const dup = await post(app, '/api/races', ticket, { ...SETUP, picks: [1, 1, 3] });
    assert.deepEqual([dup.status, dup.body.error], [400, '這名車手已經被選走了']);
    const track = await post(app, '/api/races', ticket, { ...SETUP, trackType: 'moon' });
    assert.deepEqual([track.status, track.body.error], [400, '賽道類型不存在']);
    const me = await call(app, '/api/me', { ticket });
    assert.deepEqual(me.body.race, started.race);
    assert.equal(me.body.stats.races, 1);
  });

  it('換位不結束回合；第二次換位被拒', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    const { race } = (await post(app, '/api/races', ticket, SETUP)).body;
    const swapped = (await act(app, ticket, race.id, { type: 'swap', a: 1, b: 3 })).body.race;
    assert.deepEqual(swapped.teams[HUMAN].riders.map((r) => r.id), [3, 2, 1]);
    assert.equal(swapped.turn, HUMAN);
    const twice = await act(app, ticket, race.id, { type: 'swap', a: 3, b: 2 });
    assert.deepEqual([twice.status, twice.body.error], [400, '這回合已經換過位了']);
  });

  it('開新比賽後舊比賽 id 失效，戰績保留', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    const first = (await post(app, '/api/races', ticket, SETUP)).body.race;
    const second = await post(app, '/api/races', ticket, SETUP);
    assert.equal(second.body.stats.races, 2);
    assert.equal((await act(app, ticket, first.id, { type: 'rest' })).status, 409);
  });

  it('錯誤輸入：JSON、過大內容、未知路徑、缺 raceId', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    const broken = await post(app, '/api/races', ticket, '{bad');
    assert.deepEqual([broken.status, broken.body.error], [400, '請求內容不是有效的 JSON']);
    assert.equal((await post(app, '/api/races', ticket, { ...SETUP, pad: 'x'.repeat(2000) })).status, 413);
    assert.equal((await call(app, '/api/nope', { ticket })).status, 404);
    assert.equal((await post(app, '/api/races/current/actions', ticket, { action: { type: 'rest' } })).status, 409);
  });
});

describe('CORS', () => {
  it('允許的來源有 CORS 標頭；預檢回 204', async () => {
    const { app } = setup();
    const preflight = await call(app, '/api/me', { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), GAME_ORIGIN);
    assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/);
    const denied = await call(app, '/api/me', {});
    assert.equal(denied.headers.get('access-control-allow-origin'), GAME_ORIGIN);
  });

  it('不在白名單的來源回 403', async () => {
    const { app } = setup();
    const response = await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明'), origin: 'https://evil.test' });
    assert.deepEqual([response.status, response.body.error], [403, '來源網站不在允許清單']);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  });
});

describe('Worker 轉送', () => {
  it('只轉送驗證過的帳號，用戶端自帶的帳號標頭不會傳到 Durable Object', async () => {
    const fetch = mock.fn(async () => new Response('{}'));
    const idFromName = mock.fn((name) => `id:${name}`);
    const env = { PLAYERS: { idFromName, get: () => ({ fetch }) } };
    const request = new Request('http://api.test/api/races', {
      method: 'POST',
      headers: { 'x-lobby-account': encodeAccount({ id: 'user-b', name: '冒名' }), authorization: 'Bearer secret', cookie: 'a=b' },
      body: JSON.stringify(SETUP),
    });
    await forwardToPlayer(env, { id: 'user-a', name: '阿明' }, request);

    assert.equal(idFromName.mock.calls[0].arguments[0], 'user-a');
    const forwarded = fetch.mock.calls[0].arguments[0];
    assert.deepEqual(decodeAccount(forwarded.headers.get('x-lobby-account')), { id: 'user-a', name: '阿明' });
    assert.equal(forwarded.headers.get('authorization'), null);
    assert.equal(forwarded.headers.get('cookie'), null);
  });

  it('Durable Object 以轉送的帳號（含中文暱稱）存取自己的資料', async () => {
    const storage = memoryStorage();
    const store = new PlayerStore({ storage });
    const request = new Request('http://api.test/api/me', { headers: { 'x-lobby-account': encodeAccount({ id: 'user-a', name: '阿明' }) } });
    const body = await (await store.fetch(request)).json();
    assert.deepEqual(body.player, { id: 'user-a', name: '阿明' });
    assert.deepEqual(body.stats, EMPTY);
    assert.deepEqual(storage.data.get('record').account, { id: 'user-a', name: '阿明' });
  });
});
