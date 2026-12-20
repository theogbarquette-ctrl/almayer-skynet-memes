'use strict';
// Smoke test headless (T-2): carrega o index.html num navegador real, dispara
// TODAS as ferramentas e falha se alguma lançar erro em runtime. Também valida
// o launcher FLAB (descoberta + busca por nome). Requer `playwright`.
//   node tests/smoke.test.js
const path = require('path');
const { pathToFileURL } = require('url');

let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('✗ playwright não instalado — rode `npm install && npx playwright install chromium`'); process.exit(2); }

const INDEX = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

(async () => {
  let failures = 0;
  const fail = (m) => { failures++; console.log('  \u2717 ' + m); };
  const ok = (m) => console.log('  \u2713 ' + m);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });

  const loadErrors = [];
  const clickErrors = [];
  let phase = 'load';
  page.on('pageerror', (e) => { (phase === 'load' ? loadErrors : clickErrors).push(String(e.message)); });

  // Offline/determinístico: bloqueia qualquer recurso externo (ex.: fontes).
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));

  await page.goto(INDEX, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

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
        out.push('[data-smoke="' + pid + '-' + (i - 1) + '"]');
      });
    });
    return out;
  });

  console.log('\n── Smoke 2: executar todas as ferramentas (' + tools.length + ') ──');
  phase = 'click';
  for (const sel of tools) {
    try { await page.click(sel, { timeout: 1500, force: true, noWaitAfter: true }); } catch (e) { /* botão coberto/oculto: ok */ }
    await page.waitForTimeout(25);
  }
  await page.waitForTimeout(600);
  if (clickErrors.length) {
    const uniq = [...new Set(clickErrors)];
    uniq.slice(0, 12).forEach((e) => fail('erro ao executar ferramenta: ' + e));
  } else {
    ok(tools.length + ' ferramentas executadas, 0 erros de runtime');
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

  await browser.close();
  console.log('\n' + (failures ? ('\u2717 ' + failures + ' falha(s)') : '\u2713 smoke test passou'));
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('✗ smoke test quebrou:', e); process.exit(1); });
