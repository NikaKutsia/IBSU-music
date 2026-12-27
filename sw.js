const CACHE = 'ibsu-v11';
const FIREBASE = 'https://www.gstatic.com/firebasejs/11.6.1/';
const FILES = ['./', './index.html', './script.js', './i18n.js', './lang.png', './styles.css', './tw.css', './calendar.css', './rules.html', './manifest.json',
  './logo-small.png', './ibsu-logo.png', './sun.png', './moon.png', './bell.png', './bell-on.png', './book.png', './mine.png', './campus.jpg',
  'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f3a4.svg', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f3ab.svg', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f3bc.svg', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f31e.svg', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f31c.svg', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f515.svg', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f514.svg', 'https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/svgs/solid/bars-staggered.svg', 'https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;500;600;700&display=swap', 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f39b.svg',
  FIREBASE + 'firebase-app.js', FIREBASE + 'firebase-auth.js', FIREBASE + 'firebase-firestore.js'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(FILES.map((f) => c.add(f)))));
});
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const own = url.origin === self.location.origin;
  // Firebase code and fonts never change at the same address
  const fixed = url.href.startsWith(FIREBASE) || url.hostname.startsWith('fonts.') || url.href === 'https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/svgs/solid/bars-staggered.svg' || url.href.startsWith('https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/');
  if (e.request.method !== 'GET' || (!own && !fixed)) return;
  const key = own ? url.origin + url.pathname : e.request;
  const fresh = () => fetch(e.request).then((res) => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(key, copy));
    }
    return res;
  });
  e.respondWith(fixed
    ? caches.match(key).then((hit) => hit || fresh())
    : fresh().catch(() => caches.match(key).then((hit) => hit || Response.error())));
});

self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(data.title || 'IBSU Music Club', {
    body: data.body || 'Bookings changed. Open the admin panel.',
    icon: './ibsu-logo.png'
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then((w) => w.length ? w[0].focus() : clients.openWindow('./')));
});
