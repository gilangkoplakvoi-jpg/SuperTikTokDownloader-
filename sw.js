// Service worker Super TikTok Downloader
// - File situs: coba internet dulu (supaya update dari GitHub langsung terlihat), cadangan dari cache.
// - Gambar dan ikon: ambil dari cache dulu supaya cepat.
// - Permintaan ke API TikTok / situs lain tidak disentuh sama sekali.
const CACHE = 'super-tiktok-v2';
const SHELL = ['./', 'index.html', 'style.css', 'script.js', 'manifest.json', 'logo.png', 'favicon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\.apk$/i.test(url.pathname)) return; // file unduhan: langsung dari jaringan

  const isImage = /\.(png|jpe?g|svg|ico|webp)$/i.test(url.pathname);
  e.respondWith(isImage ? cacheFirst(req) : networkFirst(req));
});

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  } catch {
    return (await caches.match(req)) || (await caches.match('index.html'));
  }
}
