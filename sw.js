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
      const adminTarget = url.pathname.startsWith('/admin');
      const path = new URL(client.url).pathname;
      if (adminTarget ? path.startsWith('/admin') : path.startsWith('/support')) {
        await client.navigate(url.href);
        return client.focus();
      }
    }
    return clients.openWindow(url.href);
  }));
});
const OFFLINE_CACHE = 'biopep-offline-v2';
self.addEventListener('install', event => event.waitUntil(
  caches.open(OFFLINE_CACHE).then(cache => cache.addAll(['/offline.html','/push-icon-192.png','/push-icon-512.png']))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('biopep-offline-') && key !== OFFLINE_CACHE).map(key => caches.delete(key))))
    .then(() => clients.claim())
));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && ['/push-icon-192.png','/push-icon-512.png'].includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
    return;
  }
  // Private conversations, API data and catalog pages always come from the network.
  if (event.request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html')));
});
