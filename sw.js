const CACHE = 'regina-v3';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'ui98.js', 'lyricfx.js', 'engine.js', 'lyrics.js', 'manifest.json', 'assets/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  // audio/video y peticiones Range van directo a la red
  if (r.method !== 'GET' || r.headers.has('range') || /\.(mp3|mp4|ogg|m4a)$/i.test(r.url)) return;
  e.respondWith(
    fetch(r, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r))
  );
});
