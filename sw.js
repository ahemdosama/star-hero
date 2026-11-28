// Offline support: cache the app shell, update in background.
const VERSION = 'v1';
const CACHE = 'starhero-' + VERSION;
const SHELL = [
  './', 'index.html', 'parent.html', 'css/app.css', 'manifest.webmanifest',
  'js/main.js', 'js/quiz.js', 'js/content.js', 'js/progress.js', 'js/speech.js', 'js/sfx.js', 'js/hero.js', 'js/parent.js',
  'js/reward/game.js', 'js/reward/audio.js', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Stale-while-revalidate for same-origin files and Google Fonts.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: url.origin === location.origin });
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
