'use strict';
// catalog.html num navegador real: busca, filtros, links diretos e dados sempre novos.
//   node tests/catalog-page.test.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/tools.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
let extra = 0;
const server = http.createServer((q, r) => {
  const p = q.url.split('?')[0].replace(/\/$/, '/index.html');
  if (!['/index.html', '/catalog.html', '/sw.js', '/data/tools.json', '/tools/waf-lab.html'].includes(p)) { r.writeHead(404); return r.end(); }
  let body = fs.readFileSync(path.join(root, p));
  if (p === '/data/tools.json' && extra) body = JSON.stringify({ ...data, tools: data.tools.concat({ ...data.tools[0], slug: 'nova', name: 'Nova' }) });
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)], 'cache-control': 'max-age=600' }); r.end(body);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const U = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const ctx = await browser.newContext(), page = await ctx.newPage();
  let bad = 0;
  const is = (name, got, want) => { const ok = got === want; if (!ok) bad++; console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ': veio ' + got + ', esperado ' + want)); };
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const open = async (u) => { await page.goto('about:blank'); await page.goto(U + u); await page.waitForSelector('#list li', { state: 'attached' }); };
  const shown = () => page.locator('#list li:visible').count();
  const total = data.tools.length, by = (f) => data.tools.filter(f).length;

  await open('catalog.html');
  is('lista completa', await shown(), total);
  await page.fill('#q', 'vigenere');
  is('busca sem acento acha Vigenère', await page.locator('#list li:visible').innerText().then((t) => t.includes('Vigenère')), true);
  await page.click('button[type=reset]');
  await page.waitForFunction((n) => document.querySelectorAll('#list li:not([hidden])').length === n, total);
  await page.selectOption('#phase', 'ics');
  is('filtro por fase', await shown(), by((t) => t.phases.includes('ics')));
  await page.selectOption('#phase', 'web');
  await page.selectOption('#category', 'web-attack');
  is('fase e categoria juntas', await shown(), by((t) => t.phases.includes('web') && t.category === 'web-attack'));
  await page.reload(); await page.waitForSelector('#list li', { state: 'attached' });
  is('filtros ficam no endereço', await shown(), by((t) => t.phases.includes('web') && t.category === 'web-attack'));
  await open('catalog.html?platform=windows');
  is('filtro por plataforma', await shown(), by((t) => t.platforms.includes('windows')));
  await open('catalog.html?phase=inventada');
  is('filtro inválido mostra tudo', await shown(), total);

  await open('catalog.html?phase=ics#tool/sqlmap');
  is('link direto abre a ficha, mesmo fora do filtro', await page.locator('details[open] .name').innerText(), '💉 SQLmap — Auto SQLi');
  await page.click('details[open] .go');
  await page.waitForFunction(() => document.querySelector('.article-page.active')?.id === 'page-web');
  is('"Abrir ferramenta" abre a página dela', true, true);

  // Todo slug do site tem de abrir a página certa.
  const wrong = await page.evaluate(async (tools) => {
    const out = [];
    for (const [slug, id] of tools) {
      location.hash = '#tool/' + slug;
      await new Promise((r) => setTimeout(r, 5));
      if (document.querySelector('.article-page.active').id !== 'page-' + id) out.push(slug);
    }
    return out;
  }, data.tools.filter((t) => t.url.startsWith('index.html#')).map((t) => [t.slug, t.page]));
  is('todo link direto abre a página certa', wrong.join(), '');

  // Com o service worker no controle, catálogo novo aparece já na primeira visita.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await open('catalog.html');
  is('service worker no controle', await page.evaluate(() => !!navigator.serviceWorker.controller), true);
  extra = 1;
  await open('catalog.html');
  is('ferramenta nova aparece sem ficar uma visita atrás', await shown(), total + 1);
  await new Promise((r) => { server.close(r); server.closeAllConnections(); });
  await open('catalog.html');
  is('sem rede, abre o último catálogo salvo', await shown(), total + 1);
  is('sem erros de script', errors.join(' | '), '');
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
