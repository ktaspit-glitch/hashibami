// 電波がなくても開けるようにするしくみ（しかくしえんカードの sw.js と同じ考え方）。
// アプリを直したら CACHE の番号を変える。古いものが入れ替わる。
const CACHE = 'hashibami-20261219-1';
const CORE = ['./', './index.html', './manual-data.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const VER = CACHE.split('-').slice(1).join('-');

// GitHub Pages はファイルを10分とっておくので、番号をつけて新しいものを取りにいく。
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) =>
    fetch(u + '?v=' + VER, { cache: 'reload' }).then((res) => {
      if (!res.ok) throw new Error(u);
      return c.put(u, res);
    })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || /(\/|\.html)$/.test(url.pathname);
  if (isPage) {
    // ページ：つながっていれば新しいものを出す。つながらない・遅い（4秒）ときは、しまってあるものを出す。
    e.respondWith(caches.open(CACHE).then(async (cache) => {
      const net = fetch(req, { cache: 'no-cache' }).then((res) => {
        if (!res || !res.ok) throw new Error('bad');
        cache.put('./', res.clone());
        return res;
      });
      e.waitUntil(net.catch(() => {}));
      try {
        return await Promise.race([net, new Promise((_, ng) => setTimeout(() => ng(new Error('slow')), 4000))]);
      } catch (err) {
        return (await cache.match('./')) || (await cache.match('./index.html')) || net;
      }
    }));
    return;
  }
  // マニュアルのデータ・アイコンなど：まずしまってあるものを出し、裏で新しいものに入れかえる。
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
