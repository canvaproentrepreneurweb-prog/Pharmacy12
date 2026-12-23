self.addEventListener('push', event => {
  let data = {};
  try { data = event.data.json(); } catch (_) {}
  event.waitUntil(self.registration.showNotification(data.title || 'Biopep', {
    body: data.body || 'New message', icon:'/push-icon-192.png', badge:'/push-icon-192.png',
    tag:data.tag || 'biopep', data:{url:data.url || '/admin'}
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/admin', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows => {
    for (const client of windows) {
      if (new URL(client.url).pathname.startsWith('/admin')) {
        await client.navigate(url.href);
        return client.focus();
      }
    }
    return clients.openWindow(url.href);
  }));
});
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(clients.claim()));
