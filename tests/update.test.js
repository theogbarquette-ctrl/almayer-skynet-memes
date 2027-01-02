'use strict';
// Visita antiga seguida de nova publicação, com o cache HTTP de 10 minutos do GitHub Pages.
//   node tests/update.test.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = process.env.SW_FILE || path.join(root, 'sw.js');
let version = 1;
const server = http.createServer((q, r) => {
  const p = q.url.split('?')[0].replace('/index.html', '/');
  const body = p === '/' ? html.replace('<body>', '<body data-v="' + version + '">') : p === '/sw.js' ? fs.readFileSync(sw) : null;
  if (body === null) { r.writeHead(404); return r.end(); }
  const tag = '"' + version + '"', h = { 'cache-control': 'max-age=600', etag: tag, 'last-modified': new Date(1.79e12 + version * 60e3).toUTCString(),
    'content-type': p === '/' ? 'text/html; charset=utf-8' : 'text/javascript' };
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); }
  r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : body);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const U = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] }), ctx = await browser.newContext();
  // Sem ctx.route: ele desliga o cache HTTP, que é justamente o que se testa aqui.
  let bad = 0;
  const is = (name, got, want) => { const ok = got === want; if (!ok) bad++; console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ': veio ' + got + ', esperado ' + want)); };
  const v = (p) => p.evaluate(() => document.body.dataset.v);
  const open = async () => { const p = await ctx.newPage(); const res = await p.goto(U, { waitUntil: 'load' }); p.first = /data-v="(\d+)"/.exec(await res.text())[1]; return p; };
  const back = (p) => p.evaluate(() => { window.dispatchEvent(new Event('pageshow')); });
  const settle = (p) => p.waitForTimeout(1500);

  const a = await open();
  await a.evaluate(async () => { await navigator.serviceWorker.ready; localStorage.setItem('meu_dado', 'fica'); });
  await a.close();
  const b = await open(); // já controlada pelo service worker
  version = 2;
  // Lida da resposta, antes de a própria página poder se recarregar.
  const c = await open();
  is('nova visita logo após publicar já traz a versão nova', c.first, '2');
  await c.close();
  if (process.env.SW_FILE) { await browser.close(); server.close(); process.exit(bad ? 1 : 0); }

  // Aba que ficou aberta: o relógio anda para passar do intervalo mínimo entre conferências.
  const later = (p) => p.evaluate(() => { const n = Date.now; Date.now = () => n() + 120e3; });
  await later(b); await back(b); await settle(b);
  is('aba aberta e sem uso recarrega sozinha', await v(b), '2');
  is('dados salvos continuam', await b.evaluate(() => localStorage.getItem('meu_dado')), 'fica');
  version = 3;
  await b.evaluate(() => document.dispatchEvent(new Event('input', { bubbles: true })));
  await later(b); await back(b); await settle(b);
  is('aba em uso não recarrega sozinha', await v(b), '2');
  is('aba em uso mostra o aviso', await b.evaluate(() => !!document.getElementById('site-novo')), true);
  await b.click('#site-novo button'); await settle(b);
  is('botão do aviso atualiza', await v(b), '3');
  is('sem aviso na versão atual', await b.evaluate(() => !!document.getElementById('site-novo')), false);
  await new Promise((r) => { server.close(r); server.closeAllConnections(); });
  await b.reload().catch(() => {});
  is('sem rede, abre a última versão salva', await v(b), '3');
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
