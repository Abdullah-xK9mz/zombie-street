// كاش اللعبة: أول زيارة بتحمّل، وبعد كده كل حاجة من الكاش
const CACHE = 'zombie-v4';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isCode = /\.(js|html)$/.test(url.pathname) || url.pathname.endsWith('/');
  e.respondWith(
    caches.open(CACHE).then((c) => {
      if (isCode) {
        // الكود: الشبكة الأول عشان أي تحديث يوصل، والكاش لو النت قطع
        return fetch(req).then((res) => {
          if (res && res.status === 200) c.put(req, res.clone()).catch(() => {});
          return res;
        }).catch(() => c.match(req).then((hit) => hit || Response.error()));
      }
      return c.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && (res.type === 'basic' || res.type === 'default')) {
            c.put(req, res.clone()).catch(() => {});
          }
          return res;
        });
      });
    })
  );
});
