// 只負責把 calendar.js 做好的行事曆檔，用正常網址交給 Safari（只管 ics/ 底下的網址）
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !new URL(e.request.url).pathname.endsWith('.ics')) return;
  e.respondWith(caches.open('cal-file').then(c => c.match(e.request.url)).then(r => r || new Response('Not found', { status: 404 })));
});
