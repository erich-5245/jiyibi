// 改了任何檔案就把版本號加一，手機才會抓到新版
const VERSION = 'v14';
// 試用版在 /preview/，快取名稱分開，兩邊不會互相刪除
const PREVIEW = new URL(self.registration.scope).pathname.endsWith('/preview/');
const PREFIX = PREVIEW ? 'preview-jiyibi-' : 'jiyibi-', CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'logic.js', 'store.js', 'ui.js', 'editor.js', 'pages.js', 'settings.js', 'events.js', 'plans.js', 'calendar.html', 'calendar.js', 'main.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 介紹頁（about/）不歸 App 管，直接從網路拿，免得被換成 App 的畫面
const ABOUT = new URL(self.registration.scope).pathname + 'about';
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !PREVIEW && u.pathname.includes('/preview/')) return;
  if (u.pathname === ABOUT || u.pathname.startsWith(ABOUT + '/')) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
