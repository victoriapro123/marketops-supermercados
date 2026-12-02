const CACHE = 'marketops-encargado-e3-v1';
self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/index.html', '/encargado.css', '/encargado-api.js', '/favicon.svg'])));
    self.skipWaiting();
});
self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key.startsWith('marketops')).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    // Nunca guardar respuestas privadas ni solicitudes que modifican informacion.
    if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
    if (event.request.mode === 'navigate') {
        event.respondWith(fetch(event.request).catch(() => caches.match('/index.html')));
    } else if (['/encargado.css', '/encargado-api.js', '/favicon.svg'].includes(url.pathname)) {
        event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    }
});
