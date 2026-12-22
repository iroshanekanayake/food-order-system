const CACHE_NAME = 'food-order-pwa-v1.34';
const APP_SHELL = [
  './', './index.html', './admin.html', './style.css',
  './customer.js', './customer-push.js', './admin.js', './payments.js', './balances.js', './firebase-config.js', './pwa.js',
  './customer-manifest.json', './admin-manifest.json', './icon.svg',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './admin-icon-192.png', './admin-icon-512.png', './admin-icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' })))));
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

// Firebase SDK and fonts: versioned files, so keep them across app updates.
const LIB_CACHE = 'food-order-libs-v1';
const isLibrary = url =>
  (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) ||
  url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

async function save(cacheName, request, response) {
  try { await (await caches.open(cacheName)).put(request, response); } catch (_) {}
}

async function cacheFirst(event, cacheName) {
  const cached = await caches.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(save(cacheName, event.request, response.clone()));
  return response;
}

// Network first, but fall back to the saved copy if the network is slow or broken.
async function networkFirst(event) {
  const request = event.request;
  const network = fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(response => {
    if (response.ok) event.waitUntil(save(CACHE_NAME, request, response.clone()));
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const cached = await caches.match(request, { ignoreSearch: true });
  if (!cached) return network;
  const timeout = new Promise(resolve => setTimeout(() => resolve(cached), 4000));
  return Promise.race([network.then(r => (r.ok ? r : cached)).catch(() => cached), timeout]);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (isLibrary(url)) { event.respondWith(cacheFirst(event, LIB_CACHE)); return; }
  if (url.origin !== self.location.origin) return;
  const isAppFile = /\.(html|js|css|json)$/.test(url.pathname) || /\/banner\.png$/.test(url.pathname) || url.pathname.endsWith('/');
  event.respondWith(isAppFile ? networkFirst(event) : cacheFirst(event, CACHE_NAME));
});


// When the user taps the scheduled closing reminder, open the Management App.
// The app then prepares the day's order image for download/share.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || './admin.html', self.registration.scope).href;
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


// Web Push (Firebase Cloud Messaging) reminders for customers.
// The server sends the text in `notification` or `data`; we always show it ourselves.
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  const n = payload.notification || {};
  const d = payload.data || {};
  const title = n.title || d.title || 'Food Order';
  const options = {
    body: n.body || d.body || 'කෑම ඇණවුම් කිරීමට මතක් කිරීමක්',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: d.tag || 'food-order-reminder',
    renotify: true,
    data: { url: d.url || './index.html' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
