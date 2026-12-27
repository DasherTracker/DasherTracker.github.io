const CACHE_NAME = 'dasher-tracker-v7.1.0';
const APP_SHELL = [
    './',
    './index.html',
    './styles.css?v=7.1.0',
    './script.js?v=7.1.0',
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

self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    // Bypass external origins (Google Apps Script, Google Sheets, Firebase RTDB, Google Sign-In, CDNs)
    if (url.origin !== self.location.origin) return;
    // Always fetch version.json directly from network for stale-tab auto-reload checks
    if (url.pathname.endsWith('/version.json')) return;

    const isNavigation = req.mode === 'navigate'
        || url.pathname === '/'
        || url.pathname.endsWith('/index.html');

    const networkFetch = fetch(req)
        .then(res => {
            if (res && res.status === 200 && res.type === 'basic') {
                const copy = res.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
            }
            return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')));

    // Network-first for HTML navigations so users never get pinned to an older version
    if (isNavigation) {
        event.respondWith(networkFetch);
        return;
    }

    // Stale-while-revalidate for versioned static assets and icons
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
