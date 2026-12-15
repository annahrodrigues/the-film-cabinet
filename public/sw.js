// The Film Cabinet — service worker.
// Keeps the app shell, film data and posters you've already seen available offline.
const VERSION = 'v3';
const SHELL = `fc-shell-${VERSION}`;
const ASSETS = `fc-assets-${VERSION}`;
const DATA = `fc-data-${VERSION}`;
const IMAGES = `fc-images-${VERSION}`;
const KEEP = [SHELL, ASSETS, DATA, IMAGES];

const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './icons/favicon.ico?v=3', './icons/favicon-32.png?v=3', './icons/icon-192.png?v=3', './icons/apple-touch-icon.png?v=3'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fc-') && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function networkFirst(req, cacheName, max) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) {
      cache.put(req, res.clone());
      if (max) trim(cacheName, max);
    }
    return res;
  } catch (e) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw e;
  }
}

async function cacheFirst(req, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') {
    cache.put(req, res.clone());
    trim(cacheName, max);
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Pages: always try the network so new versions show up; fall back to the cached app offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          caches.open(SHELL).then((c) => c.put('./index.html', res.clone()));
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }).then((r) => r || caches.match('./'))),
    );
    return;
  }

  // Built files have a hash in their name: once cached, they never change.
  if (url.origin === self.location.origin && url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(req, ASSETS, 60));
    return;
  }

  // Posters and photos
  if (url.hostname === 'image.tmdb.org') {
    event.respondWith(cacheFirst(req, IMAGES, 250));
    return;
  }

  // Film data through the sync server: fresh when online, last copy when offline.
  // Account and sync requests are never cached.
  if (url.pathname.startsWith('/tmdb/')) {
    event.respondWith(networkFirst(req, DATA, 300));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(req, SHELL));
  }
});
