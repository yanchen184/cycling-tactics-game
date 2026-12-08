/**
 * /media/* 的影片檔：靜態資源本身不回 206，這裡依單段 Range 切出位元組。
 * Safari 播 <video> 要先拿到 206 才會播放。
 */
const RANGE = /^bytes=(\d*)-(\d*)$/;

function parseRange(header, size) {
  const match = RANGE.exec(header ?? '');
  if (!match || (match[1] === '' && match[2] === '')) return null;
  if (match[1] === '') {
    const length = Math.min(Number(match[2]), size);
    return { start: size - length, end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  return { start, end };
}

export async function serveMedia(request, assets) {
  const asset = await assets.fetch(new Request(request.url, { method: 'GET' }));
  if (!asset.ok) return asset;

  const body = await asset.arrayBuffer();
  const size = body.byteLength;
  const headers = new Headers(asset.headers);
  headers.set('accept-ranges', 'bytes');

  const range = parseRange(request.headers.get('range'), size);
  if (range && (range.start >= size || range.start > range.end)) {
    headers.delete('content-length');
    headers.set('content-range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  const slice = range ? body.slice(range.start, range.end + 1) : body;
  headers.set('content-length', String(slice.byteLength));
  if (range) headers.set('content-range', `bytes ${range.start}-${range.end}/${size}`);
  return new Response(request.method === 'HEAD' ? null : slice, { status: range ? 206 : 200, headers });
}
