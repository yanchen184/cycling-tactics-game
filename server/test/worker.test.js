import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../src/worker.js';

const env = { LOBBY_ORIGIN: 'https://game.example', ALLOWED_ORIGINS: 'https://cycling.example', ASSETS: { fetch: () => new Response('asset') } };

describe('Worker 路由', () => {
  it('靜態檔找不到時回 404，不當成 API 要票證', async () => {
    const res = await worker.fetch(new Request('https://cycling.example/logo192.png'), env);
    assert.equal(res.status, 404);
  });

  it('/api/ 沒帶票證仍回 401', async () => {
    const res = await worker.fetch(new Request('https://cycling.example/api/me'), env);
    assert.equal(res.status, 401);
  });
});
