self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (e) => {
  e.waitUntil(self.registration.showNotification('IBSU Music Club', {
    body: 'New booking request. Open the admin panel.',
    icon: './ibsu-logo.png'
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then((w) => w.length ? w[0].focus() : clients.openWindow('./')));
});
