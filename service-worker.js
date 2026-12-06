const CACHE_NAME = 'food-order-pwa-v1.14';
const APP_SHELL = [
  './', './index.html', './admin.html', './style.css',
  './customer.js', './admin.js', './firebase-config.js', './pwa.js',
  './customer-manifest.json', './admin-manifest.json', './icon.svg',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './admin-icon-192.png', './admin-icon-512.png', './admin-icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  // Do not skip waiting automatically. The page displays an Update button first.
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('food-order-pwa-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Network-first for app documents/scripts/styles so updated files are used as soon as activated.
  const isAppFile = /\.(html|js|css|json)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (isAppFile) {
    event.respondWith(fetch(request).then(response => {
      if (response && response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request)));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response && response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});


// When the user taps the scheduled closing reminder, open the Management App.
// The app then prepares the day's order image for download/share.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || './admin.html', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        await client.navigate(targetUrl);
        return client.focus();
      }
    }
    return self.clients.openWindow(targetUrl);
  })());
});
