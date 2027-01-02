/* 라이딩 코치 - 인터넷이 없어도 앱이 열리게 하는 파일
   앱 화면: 인터넷이 되면 늘 새것을 받고, 안 되면 저장해 둔 것을 보여 줌
   같은 주소를 쓰는 다른 앱의 저장분은 건드리지 않음 */
const NAME = 'riding-coach-v1';
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js'
];
const HOSTS = ['cdnjs.cloudflare.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(NAME);
    await c.addAll(['./', 'manifest.webmanifest']);
    await Promise.all(LIBS.map(async u => {
      try { await c.put(u, await fetch(u, { mode: 'no-cors' })); } catch (err) {}
    }));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if (k.startsWith('riding-coach-') && k !== NAME) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') { e.respondWith(page(e)); return; }
  if (HOSTS.includes(u.hostname)) e.respondWith(lib(e));
});

/* 화면: 4초 안에 새것이 안 오면 저장해 둔 것을 먼저 보여 줌 */
async function page(e) {
  const c = await caches.open(NAME);
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await c.put('./', res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  const old = await c.match('./');
  if (!old) return net;
  const slow = new Promise(ok => setTimeout(() => ok(old), 4000));
  return Promise.race([net.then(res => res.ok ? res : old).catch(() => old), slow]);
}

/* 지도·글꼴 등: 저장해 둔 것 먼저 */
async function lib(e) {
  const c = await caches.open(NAME);
  const old = await c.match(e.request.url);
  if (old) return old;
  const res = await fetch(e.request);
  if (res.ok || res.type === 'opaque') e.waitUntil(c.put(e.request.url, res.clone()));
  return res;
}

/* 스마트 글래스용 알림을 누르면 열려 있는 앱으로 돌아가기 */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const mine = all.find(c => c.url.startsWith(self.registration.scope));
    return mine ? mine.focus() : self.clients.openWindow('./');
  })());
});
