const CACHE_NAME = 'dasher-tracker-v7.0.0';
const APP_SHELL = [
    './',
    './index.html',
    './styles.css?v=7.0.0',
    './script.js?v=7.0.0',
    './manifest.json',
    './icons/icon-192.png',
    './icons/icon-512.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_SHELL).catch(() => {}))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    // Bypass external origins (Google Apps Script, Google Sheets, Firebase RTDB, Google Sign-In, CDNs)
    if (url.origin !== self.location.origin) return;
    // Always fetch version.json directly from network for stale-tab auto-reload checks
    if (url.pathname.endsWith('/version.json')) return;

    const networkFetch = fetch(req)
        .then(res => {
            if (res && res.status === 200 && res.type === 'basic') {
                const copy = res.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
            }
            return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')));

    // Stale-while-revalidate for instant PWA app-shell startup
    event.respondWith(
        caches.match(req).then(cached => {
            if (cached) {
                event.waitUntil(networkFetch);
                return cached;
            }
            return networkFetch;
        })
    );
});
