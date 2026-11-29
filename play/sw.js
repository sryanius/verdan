/*
 * 브라우저판(sryanius.github.io/verdan/play)용 서비스 워커: 한 번 받은 파일을 기기에 담아 두었다가 다음에 열 때 바로 내준다.
 * 다시 열 때 훨씬 빨리 뜨고, 인터넷이 끊겨도 이미 본 화면과 혼자 하기는 돈다. 앱(APK)에서는 쓰지 않는다(main.ts 가 등록하지 않는다).
 *
 * - 빌드할 때마다 아래 BUILD 가 바뀐다(vite.config.ts). 새 빌드의 워커가 켜지면 옛 빌드에서 담아 둔 것을 모두 버린다
 *   — 그림·모델 파일은 이름에 판 번호가 없어서, 이렇게 해야 고친 그림이 옛것으로 남지 않는다.
 * - 쪽(index.html)은 늘 새로 받아 본다(못 받으면 담아 둔 것). 그 밖의 파일은 담아 둔 것이 있으면 그것, 없으면 받아서 담는다.
 * - 다른 곳으로 가는 요청(계정 서버 · 방 중계)과 음악(조각으로 받는다)은 건드리지 않는다.
 */
const BUILD = 'mx1usxy1';
const CACHE = 'verdan-' + BUILD;

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('verdan-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  if (req.headers.has('range') || url.pathname.includes('/music/')) return;
  const page = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const keep = res => { if (res.ok && res.status === 200) e.waitUntil(cache.put(req, res.clone()).catch(() => { /* 자리가 모자라면 담지 않고 넘어간다 */ })); return res; };
    if (page) {
      try { return keep(await fetch(req, { cache: 'no-store' })); }
      catch { return (await cache.match(req, { ignoreSearch: true })) ?? Response.error(); }
    }
    const hit = await cache.match(req); if (hit) return hit;
    // (브라우저가 따로 들고 있는 옛 사본을 새 빌드의 것으로 담지 않게, 서버에 바뀌었는지 물어보고 받는다)
    return keep(await fetch(req, { cache: 'no-cache' }));
  })());
});
