const CACHE_NAME = 'almayer-wiki-v9';
const ASSETS_TO_CACHE = [
  './',
  './index.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// É uma navegação (pedido do HTML da página)?
function isNavigation(request) {
  return request.mode === 'navigate' ||
    (request.method === 'GET' && (request.headers.get('accept') || '').indexOf('text/html') !== -1);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  // Só intercepta same-origin. Requests externos (ex.: ponte Nonplayer em
  // http://127.0.0.1:8765/health?live=1) precisam ir direto à rede: cachear
  // esse GET fazia o ping devolver "Conectado" de cache antigo enquanto os
  // POSTs falhavam com "Failed to fetch" por a ponte estar offline/bloqueada.
  if (new URL(request.url).origin !== self.location.origin) return;
  // Arquivo da 4,0: 44 MB, e o par .json/.enc precisa ser da mesma versão. Sem cache.
  if (new URL(request.url).pathname.includes('/downloads/jamal-revenge-4.0.')) return;

  // ── HTML/navegação: NETWORK-FIRST ──────────────────────────────────────────
  // Busca a versão mais nova na rede; cai no cache só quando offline. Isso
  // elimina o "uma visita atrás" — uma atualização aparece já no próximo load.
  if (isNavigation(request)) {
    event.respondWith(
      fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
        }
        return networkResponse;
      }).catch(() => {
        // offline → serve o último HTML em cache
        return caches.match(request).then((c) => c || caches.match('./index.html'));
      })
    );
    return;
  }

  // ── Demais recursos: STALE-WHILE-REVALIDATE ────────────────────────────────
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const networkFetch = fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return networkResponse;
      }).catch(() => cachedResponse);
      return cachedResponse || networkFetch;
    })
  );
});
