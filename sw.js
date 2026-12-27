self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(data.title || 'IBSU Music Club', {
    body: data.body || 'Booking update. Open the admin panel.',
    icon: './ibsu-logo.png'
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then((w) => w.length ? w[0].focus() : clients.openWindow('./')));
});
