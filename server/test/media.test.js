import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { serveMedia } from '../src/media.js';

const BYTES = Uint8Array.from({ length: 100 }, (_, i) => i);
const assets = {
  fetch: async (request) => {
    assert.equal(request.headers.get('range'), null);
    if (new URL(request.url).pathname !== '/media/clip.mp4') return new Response('not found', { status: 404 });
    return new Response(BYTES, { headers: { 'content-type': 'video/mp4', etag: '"abc"' } });
  },
};
const get = (range, method = 'GET', path = '/media/clip.mp4') =>
  serveMedia(new Request(`https://cycling.test${path}`, { method, headers: range ? { range } : {} }), assets);

describe('影片位元組範圍', () => {
  it('沒有 Range：回 200 全檔並宣告 Accept-Ranges', async () => {
    const res = await get();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('accept-ranges'), 'bytes');
    assert.equal((await res.arrayBuffer()).byteLength, 100);
  });

  it('bytes=0-9：回 206、Content-Range 與對應的 10 個位元組', async () => {
    const res = await get('bytes=0-9');
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-range'), 'bytes 0-9/100');
    assert.equal(res.headers.get('content-length'), '10');
    assert.equal(res.headers.get('content-type'), 'video/mp4');
    assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('bytes=90-：到檔尾；bytes=-5：最後 5 個；結尾超過檔長截到檔尾', async () => {
    assert.equal((await get('bytes=90-')).headers.get('content-range'), 'bytes 90-99/100');
    const tail = await get('bytes=-5');
    assert.deepEqual([...new Uint8Array(await tail.arrayBuffer())], [95, 96, 97, 98, 99]);
    assert.equal((await get('bytes=95-500')).headers.get('content-range'), 'bytes 95-99/100');
  });

  it('起點超過檔長：回 416 與 bytes */100', async () => {
    const res = await get('bytes=100-');
    assert.equal(res.status, 416);
    assert.equal(res.headers.get('content-range'), 'bytes */100');
  });

  it('多段或格式不對的 Range：忽略，回 200 全檔', async () => {
    assert.equal((await get('bytes=0-1,5-6')).status, 200);
    assert.equal((await get('items=0-1')).status, 200);
  });

  it('HEAD 回 200 不帶內容；找不到的檔原樣回 404', async () => {
    const head = await get(undefined, 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-length'), '100');
    assert.equal(head.body, null);
    assert.equal((await get('bytes=0-9', 'GET', '/media/none.mp4')).status, 404);
  });
});
