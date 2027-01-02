// Nome fixo: não precisa mudar a cada publicação. O conteúdo se renova em refresh(), a cada
// visita com rede. Mude o nome só se o formato do que é guardado mudar.
const CACHE_NAME = 'almayer-wiki';
const DATA = './data/tools.json';

const store = (cache, url, response) => response.status === 200 && !response.redirected ? cache.put(url, response) : null;

// Guarda a versão publicada de cada página, para abrir sem rede mesmo sem ter sido visitada.
// As páginas próprias das ferramentas vêm do catálogo: uma nova entra sozinha.
// no-cache: confere com o servidor, que só devolve o arquivo se ele mudou.
async function refresh(done) {
  const cache = await caches.open(CACHE_NAME);
  const get = (url) => fetch(url, { cache: 'no-cache' });
  const urls = ['./index.html', './catalog.html', './manifest.json'];
  try {
    const response = await get(DATA);
    await store(cache, DATA, response.clone());
    (await response.json()).pages.forEach((p) => { if (!p.url.includes('#')) urls.push('./' + p.url); });
  } catch (e) { /* catálogo fora do ar: renova o resto */ }
  await Promise.all(urls.filter((u) => u !== done).map((u) => get(u).then((r) => store(cache, u, r)).catch(() => {})));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.add(new Request('./index.html', { cache: 'reload' }));
    }).then(() => refresh('./index.html'))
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
  // O catálogo (data/tools.json) segue a mesma regra, para não ficar uma visita atrás da página.
  const isData = new URL(request.url).pathname.startsWith(new URL('./data/', self.location).pathname);
  if (isNavigation(request) || isData) {
    // './' e './index.html' são a mesma página: uma cópia só. As outras páginas
    // (tools/waf-lab.html) têm a própria, para não tomar o lugar da principal. Sem os
    // filtros do endereço (?phase=…), que não mudam o arquivo.
    const path = new URL(request.url).pathname;
    const key = path === new URL('./', self.location).pathname || path.endsWith('/index.html') ? './index.html' : path;
    // no-cache: confere com o servidor. Sem isso, o cache HTTP do navegador
    // devolvia a página antiga por até 10 minutos depois de cada publicação.
    const network = fetch(request, { cache: 'no-cache' });
    if (!isData) event.waitUntil(network.then(() => refresh(key)).catch(() => {}));
    event.respondWith(
      network.then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(key, copy));
        }
        return networkResponse;
      }).catch(() => {
        // offline → serve o último HTML em cache
        return caches.match(key).then((c) => c || (isData ? Response.error() : caches.match('./index.html')));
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
