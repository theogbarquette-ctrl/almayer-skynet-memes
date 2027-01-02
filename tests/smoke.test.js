'use strict';
// Smoke test headless (T-2): carrega o index.html num navegador real, dispara
// TODAS as ferramentas e falha se alguma lançar erro em runtime. Também valida
// o launcher FLAB (descoberta + busca por nome). Requer `playwright`.
//   node tests/smoke.test.js
const path = require('path');
const { pathToFileURL } = require('url');

const { chromium } = require('./browser');

const INDEX = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

(async () => {
  let failures = 0;
  const fail = (m) => { failures++; console.log('  \u2717 ' + m); };
  const ok = (m) => console.log('  \u2713 ' + m);

  const browser = await chromium.launch();
  // Os botões de copiar usam a área de transferência, que o navegador sem janela nega por padrão.
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();

  const loadErrors = [];
  const clickErrors = [];
  let phase = 'load', current = '';
  const noTarget = [];
  page.on('console', (m) => { if (m.text().startsWith('catalogo: ')) noTarget.push(m.text()); });
  page.on('pageerror', (e) => { if (phase === 'load') loadErrors.push(String(e.message)); else clickErrors.push(current + ': ' + e.message); });

  // Offline/determinístico: bloqueia qualquer recurso externo (ex.: fontes).
  // No contexto, e não só na página: vale também para as janelas que os botões abrem.
  await context.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));

  await page.goto(INDEX, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const orphans = noTarget.slice();

  console.log('── Smoke 1: carga sem erros ──');
  if (loadErrors.length) loadErrors.slice(0, 8).forEach((e) => fail('erro na carga: ' + e));
  else ok('página carregou sem pageerror');

  // Marca cada botão de ferramenta para clicar por seletor estável.
  const tools = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('[id^="page-"]').forEach((pg) => {
      const pid = pg.id.slice(5); let i = 0;
      pg.querySelectorAll('[onclick]').forEach((el) => {
        const oc = el.getAttribute('onclick') || '';
        if (/^\s*(showArticle|toggleSection)\b/.test(oc)) return;
        const txt = (el.textContent || el.value || '').replace(/\s+/g, ' ').trim();
        if (!txt) return;
        el.setAttribute('data-smoke', pid + '-' + (i++));
        out.push({ page: pid, id: pid + '-' + (i - 1), call: oc.slice(0, 60) });
      });
    });
    return out;
  });

  console.log('\n── Smoke 2: executar todas as ferramentas (' + tools.length + ') ──');
  phase = 'click';
  // Abre a página da ferramenta e dispara o clique no próprio botão, mesmo nos que começam ocultos.
  const notRun = [];
  for (const t of tools) {
    current = t.page + ' ' + t.call;
    const ran = await page.evaluate(({ page, id }) => {
      if (!document.getElementById('page-' + page).classList.contains('active')) showArticle(page);
      const el = document.querySelector('[data-smoke="' + id + '"]');
      let hit = false;
      if (!el) return false;
      el.disabled = false;
      el.addEventListener('click', () => { hit = true; }, { once: true });
      el.click();
      return hit;
    }, t);
    if (!ran) notRun.push(current);
    await page.waitForTimeout(15);
  }
  await page.waitForTimeout(1000);
  if (notRun.length) fail(notRun.length + ' ferramentas não receberam o clique: ' + notRun.slice(0, 8).join(', '));
  if (tools.length < 400) fail('só ' + tools.length + ' ferramentas encontradas (esperado ≥ 400)');
  if (clickErrors.length) {
    const uniq = [...new Set(clickErrors)];
    uniq.slice(0, 12).forEach((e) => fail('erro ao executar ferramenta: ' + e));
  } else {
    ok((tools.length - notRun.length) + ' ferramentas executadas, 0 erros de runtime');
  }

  console.log('\n── Smoke 3: launcher FLAB (descoberta + busca) ──');
  const flab = await page.evaluate(() => {
    const r = {};
    try { FLAB.open(); r.total = document.querySelectorAll('.flab-item').length; } catch (e) { r.err = e.message; }
    function count(term) { FLAB.render(term); return document.querySelectorAll('.flab-item .flab-txt').length; }
    r.sqlmap = count('sqlmap'); r.hydra = count('hydra'); r.nikto = count('nikto');
    return r;
  });
  if (flab.err) fail('FLAB não abriu: ' + flab.err);
  else if (!(flab.total >= 300)) fail('FLAB listou poucos comandos: ' + flab.total + ' (esperado ≥ 300)');
  else ok('FLAB abriu com ' + flab.total + ' comandos');
  ['sqlmap', 'hydra', 'nikto'].forEach((k) => { if (!(flab[k] >= 1)) fail('busca "' + k + '" não achou nada'); });
  if (flab.sqlmap >= 1 && flab.hydra >= 1 && flab.nikto >= 1) ok('busca por nome ok (sqlmap/hydra/nikto)');

  console.log('\n── Smoke 4: índice e menu lateral com todas as ferramentas ──');
  const before = clickErrors.length;
  // Página que não existe no código, com um título e um data-tool: simula uma ferramenta futura.
  await page.route(INDEX + '?nova', async (r) => {
    const html = require('fs').readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const at = html.indexOf('<div class="article-page" id="page-evasion"');
    if (at < 0) return r.abort();
    await r.fulfill({ contentType: 'text/html; charset=utf-8', body: html.slice(0, at) +
      '<div class="article-page" id="page-futura"><div class="page-title">Futura</div><h3>Ferramenta A</h3><button data-tool="Ferramenta B">x</button></div>' + html.slice(at) });
  });
  await page.goto(INDEX + '?nova', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const menu = await page.evaluate(async () => {
    const articles = ['main', 'almayer', 'mother', 'skynet', 'xenos', 'marines', 'roteiro', 'ares', 'search', 'history', 'contribute'];
    const labels = (sel) => Array.from(document.querySelectorAll(sel)).map((a) => a.getAttribute('href') + ' ' + a.textContent);
    const r = { empty: [], bad: [], side: labels('#sidebar .sb-tools a'), index: labels('.ti-card a:not(.ti-head)'),
      ext: labels('#sidebar .sidebar-section a[target="_blank"]'), extIndex: labels('.ti-card a.ti-head[target="_blank"]') };
    document.querySelectorAll('.article-page').forEach((pg) => {
      const id = pg.id.slice(5);
      if (!articles.includes(id) && !document.querySelector('#sidebar .sb-tools a[href="#' + id + '"]')) r.empty.push(id);
    });
    for (const a of document.querySelectorAll('#sidebar .sb-tools a')) {
      // Links de arquivo próprio abrem em nova aba; não navegam nesta página.
      if (!a.getAttribute('href').startsWith('#')) continue;
      a.click();
      const on = Array.from(document.querySelectorAll('.article-page.active')).map((p) => p.id).join();
      if (on !== 'page-' + a.getAttribute('href').slice(1)) r.bad.push(a.textContent);
    }
    return r;
  });
  if (menu.empty.length) fail('página sem ferramenta no menu (use título ou data-tool): ' + menu.empty.join(', '));
  if (menu.bad.length) fail('item do menu não abre a página: ' + menu.bad.join(', '));
  if (menu.side.slice().sort().join('\n') !== menu.index.slice().sort().join('\n')) fail('menu e índice diferentes');
  if (!menu.side.some((t) => t.startsWith('#codigos ')) || !menu.index.some((t) => t.startsWith('#codigos '))) fail('mural de códigos fora do menu ou do índice');
  // O mural fica logo abaixo da Jamal Revenge, no menu e no índice.
  const order = await page.evaluate(() => ['#sidebar .sidebar-link:not(.indent)', '.ti-card > .ti-head'].map((sel) => {
    const ids = Array.from(document.querySelectorAll(sel)).map((a) => (a.getAttribute('onclick') || a.getAttribute('href') || '').replace(/^.*showArticle\('|'\).*$|^#/g, ''));
    return ids[ids.indexOf('jamalrevenge') + 1];
  }));
  if (order.join() !== 'codigos,codigos') fail('mural fora do lugar, abaixo da Jamal Revenge: ' + order.join());
  ['#futura Ferramenta A', '#futura Ferramenta B'].forEach((t) => { if (!menu.side.includes(t)) fail('página nova não entrou no menu: ' + t); });
  // O menu e data/tools.json têm de dizer a mesma coisa.
  const catalog = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'data', 'tools.json'), 'utf8'));
  const known = new Set(catalog.tools.filter((t) => t.page).map((t) => '#' + t.page + ' ' + (t.icon ? t.icon + ' ' : '') + t.name));
  const extra = menu.side.filter((t) => t.startsWith('#') && !t.startsWith('#futura ') && !known.has(t));
  if (extra.length) fail('ferramenta fora do catálogo (cadastre em data/tools.json e rode node scripts/build-menu.mjs): ' + extra.join(', '));
  if (orphans.length) fail('catálogo aponta para título que não existe: ' + orphans.join(', '));
  if (menu.side.length !== catalog.tools.filter((t) => t.page).length + 2) fail('menu com ' + menu.side.length + ' itens, catálogo com ' + catalog.tools.length);
  if (clickErrors.length > before) fail('erro ao usar o menu: ' + clickErrors[before]);
  // Operações que vivem numa lista suspensa (CyberChef) têm de ser encontráveis pelo nome.
  ['Atbash', 'FNV-1a', 'Alfabeto fonético'].forEach((t) => {
    if (!menu.side.some((x) => x.includes(t))) fail('operação de dropdown fora do menu: ' + t);
    if (!menu.index.some((x) => x.includes(t))) fail('operação de dropdown fora do índice: ' + t);
  });
  // Ferramentas em arquivo próprio: têm de estar no menu e no índice, apontando para o arquivo.
  if (!menu.ext.some((t) => t.includes('tools/waf-lab.html'))) fail('WAF lab fora do menu lateral');
  if (!menu.extIndex.some((t) => t.includes('tools/waf-lab.html'))) fail('WAF lab fora do índice');
  ok('menu lateral com ' + (menu.side.length + menu.ext.length) + ' itens conferidos (' + menu.ext.length + ' em arquivo próprio)');

  await browser.close();
  console.log('\n' + (failures ? ('\u2717 ' + failures + ' falha(s)') : '\u2713 smoke test passou'));
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('✗ smoke test quebrou:', e); process.exit(1); });
