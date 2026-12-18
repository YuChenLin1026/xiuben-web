// 岫本 iPad 離線版：只有開過 ipad.html 的裝置會裝這個。檔案由 ipad.html 下載進快取，這裡負責斷網時從快取拿。
const BASE = new URL('./', self.location).href;
const JSQR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
const NO = () => new Response('離線中，這個檔案沒有存到 iPad 裡', {status: 504, headers: {'Content-Type': 'text/plain;charset=utf-8'}});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function find(href) {
  const u = new URL(href); u.search = ''; u.hash = '';
  let k = u.href;
  if (k.endsWith('/')) k += 'index.html';
  for (const name of await caches.keys()) {
    if (!name.startsWith('xiuben-')) continue;
    const r = await (await caches.open(name)).match(k);
    if (r) return r;
  }
}

async function ranged(req, r) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return r;
  const blob = await r.blob(), size = blob.size;
  let start, end;
  if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size) return new Response('', {status: 416, headers: {'Content-Range': `bytes */${size}`}});
  return new Response(blob.slice(start, end + 1), {status: 206, headers: {
    'Content-Type': r.headers.get('Content-Type') || 'video/mp4', 'Accept-Ranges': 'bytes',
    'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1)}});
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com') {
    e.respondWith(find(BASE + 'fonts/fonts.css').then(r => r || fetch(req)).catch(NO)); return;
  }
  if (url.hostname === 'fonts.gstatic.com') { e.respondWith(fetch(req).catch(NO)); return; }
  if (url.href === JSQR) { e.respondWith(find(JSQR).then(r => r || fetch(req)).catch(NO)); return; }
  if (!url.href.startsWith(BASE)) return;
  const path = url.pathname.slice(new URL(BASE).pathname.length);
  if (path === 'ipad.html' || path === 'ipad-files.json') {   // 有網路先拿新的（才知道要不要更新），沒網路用存好的
    e.respondWith(fetch(req, {cache: 'no-store'}).catch(async () => (await find(req.url)) || NO())); return;
  }
  e.respondWith((async () => {
    const r = await find(req.url);
    if (r) return ranged(req, r);
    try { return await fetch(req); } catch (err) { return NO(); }
  })());
});
