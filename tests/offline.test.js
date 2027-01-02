'use strict';
// Publicação nova chega ao cache offline sem ninguém mexer no sw.js.
//   node tests/offline.test.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('./browser');
const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/tools.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
const extra = {}; // arquivos da "publicação nova"
const server = http.createServer((q, r) => {
  const p = q.url.split('?')[0].replace(/^\/$/, '/index.html').slice(1), file = path.join(root, p);
  const known = ['index.html', 'catalog.html', 'sw.js', 'manifest.json', 'data/tools.json', ...data.pages.map((x) => x.url)].includes(p);
  if (!extra[p] && !known) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)], 'cache-control': 'max-age=600' }); r.end(extra[p] || fs.readFileSync(file));
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const U = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const page = await (await browser.newContext()).newPage();
  let bad = 0;
  const is = (name, got, want) => { const ok = got === want; if (!ok) bad++; console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ': veio ' + got + ', esperado ' + want)); };
  // O que o navegador guardou, sem passar pelo service worker. Espera até 10 s, porque a renovação é em segundo plano.
  const cached = async (url, text) => {
    for (let i = 0; i < 50; i++) {
      if (await page.evaluate(async ([u, t]) => { const r = await caches.match(u); return !!r && (await r.text()).includes(t); }, [U + url, text])) return true;
      await page.waitForTimeout(200);
    }
    return false;
  };

  await page.goto(U);
  await page.evaluate(async () => { await caches.open('almayer-wiki-v10'); await navigator.serviceWorker.ready; });
  for (const p of data.pages.filter((x) => !x.url.includes('#'))) is('primeira visita já guarda ' + p.url, await cached(p.url, '<'), true);
  is('primeira visita já guarda o catálogo', await cached('catalog.html', '<') && await cached('data/tools.json', data.tools[0].slug), true);

  // Publicação nova: uma ferramenta, uma página própria e outra versão do Arsenal. O sw.js é o mesmo.
  extra['tools/futura.html'] = '<!doctype html><title>Futura</title><p id="nova">Ferramenta futura</p>';
  extra['tools/pentest-catalog.html'] = '<!doctype html><title>Arsenal 2</title>';
  extra['data/tools.json'] = JSON.stringify({ ...data, pages: data.pages.concat({ ...data.pages.find((x) => x.id === 'waf-lab'), id: 'futura', title: 'Futura', url: 'tools/futura.html' }),
    tools: data.tools.concat({ ...data.tools[0], slug: 'nova', name: 'Nova' }) });
  await page.goto('about:blank'); await page.goto(U);
  is('uma visita guarda a página nova', await cached('tools/futura.html', 'Ferramenta futura'), true);
  is('uma visita troca a página que mudou', await cached('tools/pentest-catalog.html', 'Arsenal 2'), true);
  is('uma visita guarda o catálogo novo', await cached('data/tools.json', '"slug":"nova"'), true);

  await new Promise((r) => { server.close(r); server.closeAllConnections(); });
  await page.goto('about:blank'); await page.goto(U + 'tools/futura.html');
  is('sem rede, a página nova abre', await page.locator('#nova').count(), 1);
  const phase = data.tools[0].phases[0];
  await page.goto(U + 'catalog.html?phase=' + phase);
  await page.waitForSelector('#list li', { state: 'attached', timeout: 10e3 }).catch(() => {});
  is('sem rede, o catálogo abre com filtro no endereço', await page.locator('#list li:visible').count(), data.tools.filter((t) => t.phases.includes(phase)).length + 1);
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
