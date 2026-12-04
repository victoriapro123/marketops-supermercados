const CACHE = 'marketops-e3-integrado-v2';
const FILES = ['/index.html', '/css/encargado.css', '/css/styles.css', '/css/admin.css',
    '/js/admin.js', '/js/encargado-api.js', '/pages/admin.html', '/pages/encargado.html',
    '/pages/reporte-falla.html', '/pages/historial-local.html', '/pages/tecnico.html',
    '/pages/detalle-sucursal.html', '/pages/historial-incidencias.html', '/css/tecnico.css',
    '/js/tecnico-api.js', '/pwa/register.js', '/pwa/manifest.webmanifest',
    '/pwa/icons/icon-192.png', '/pwa/icons/icon-512.png', '/favicon.svg'];
self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
    self.skipWaiting();
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('marketops-') && key !== CACHE).map(key => caches.delete(key)))));
    self.clients.claim();
});
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
    event.respondWith(fetch(event.request).catch(async () =>
        await caches.match(event.request, { ignoreSearch: true }) || new Response('Sin conexión.', { status: 503 })));
});
