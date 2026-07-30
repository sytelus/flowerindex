const CACHE_NAME = 'flower-index-v8';
const APP_SHELL = [
  './',
  './index.html',
  './flower-icon.svg',
  './styles.css?direct&v=4',
  './src/app.js',
  './src/art-model.js',
  './src/domain.js',
  './src/interpreter.js',
  './src/repository.js',
  './src/renderer.js',
  './src/storage.js',
  './src/utils.js',
  './manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then(async (response) => {
          if (response.ok) {
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(event.request, response.clone());
            } catch {
              /* A cache quota failure must not discard a successful network response. */
            }
          }
          return response;
        }),
    ),
  );
});
