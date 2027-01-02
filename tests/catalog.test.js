'use strict';
// Testes do catálogo de pentest (data/catalog/*.json + página gerada).
//   node tests/catalog.test.js
let failures = 0;
const fail = (m) => { failures++; console.log('  \u2717 ' + m); };
const ok = (m) => console.log('  \u2713 ' + m);

(async () => {
  const lib = await import('../scripts/catalog-lib.mjs');

  console.log('── Catálogo 1: schema e integridade ──');
  const catalog = lib.loadCatalog();
  const errors = lib.validateCatalog(catalog);
  if (errors.length) errors.forEach((e) => fail(e));
  else ok(`${catalog.tools.length} ferramentas em ${catalog.categories.length} categoria(s), schema válido`);

  const stats = lib.catalogStats(catalog);
  if (stats.tools >= 1) ok(`${stats.categories} categoria(s), ${stats.tools} ferramenta(s)`);
  else fail('catálogo vazio');

  console.log('\n── Catálogo 2: ferramentas web precisam de link oficial ou local ──');
  const badWeb = catalog.tools.filter((t) => t.platforms.includes('browser') && !t.url && !t.local);
  if (badWeb.length) fail('sem link: ' + badWeb.map((t) => t.slug).join(', '));
  else ok('todos os itens de navegador têm link');

  console.log('\n── Catálogo 3: modo CLI exige comando de instalação ──');
  const badCli = catalog.tools.filter((t) => t.mode === 'cli' && !t.install);
  if (badCli.length) fail('sem install: ' + badCli.map((t) => t.slug).join(', '));
  else ok('todo item CLI tem instalação documentada');

  console.log('\n── Catálogo 4: modos válidos ──');
  const badMode = catalog.tools.filter((t) => !lib.MODES[t.mode]);
  if (badMode.length) fail('modo inválido: ' + badMode.map((t) => t.slug).join(', '));
  else ok('modos válidos: ' + Object.keys(lib.MODES).join(', '));

  console.log('\n── Catálogo 5: página gerada (tools/pentest-catalog.html) ──');
  const fs = require('fs');
  const path = require('path');
  const root = path.join(__dirname, '..');
  const pagePath = path.join(root, 'tools', 'pentest-catalog.html');
  if (!fs.existsSync(pagePath)) {
    fail('tools/pentest-catalog.html não existe — rode: node scripts/build-catalog.mjs');
  } else {
    const html = fs.readFileSync(pagePath, 'utf8');
    const m = html.match(/<script id="catalog-data" type="application\/json">\s*([\s\S]*?)\s*<\/script>/);
    if (!m) {
      fail('bloco catalog-data ausente na página gerada');
    } else {
      let data = null;
      try { data = JSON.parse(m[1]); } catch (e) { fail('catalog-data não é JSON válido: ' + e.message); }
      if (data) {
        if (data.tools.length !== catalog.tools.length) fail(`página tem ${data.tools.length} ferramentas, catálogo tem ${catalog.tools.length}`);
        else ok(`página embute as ${data.tools.length} ferramentas do catálogo`);
        const missing = catalog.tools.filter((t) => !data.tools.some((d) => d.slug === t.slug));
        if (missing.length) fail('ausentes na página: ' + missing.map((t) => t.slug).join(', '));
        else ok('todos os slugs do catálogo estão na página');
      }
    }
    for (const id of ['id="q"', 'id="alvo"', 'id="f-phase"', 'id="f-cat"', 'id="f-plat"', 'id="f-mode"', 'id="grid"', 'id="copy-all"']) {
      if (!html.includes(id)) fail('página sem o controle ' + id);
    }
    if (!html.includes("#tool/")) fail('página sem suporte a deep link #tool/<slug>');
    else ok('busca, filtros e deep link presentes');
    for (const frag of ['data-copy-tool', 'data-copy=', 'subCmd', '<mark>']) {
      if (!html.includes(frag)) fail('página sem o recurso de command builder: ' + frag);
    }
    if (html.includes('data-copy-tool') && html.includes('subCmd')) ok('command builder (substituição de <alvo> e cópia em lote) presente');
    const inline = html.match(/<script>\s*([\s\S]*?)\s*<\/script>\s*<\/body>/);
    if (!inline) {
      fail('script inline da página não encontrado');
    } else {
      const vm = require('vm');
      try { new vm.Script(inline[1]); ok('script inline da página com sintaxe válida'); }
      catch (e) { fail('script inline com erro de sintaxe: ' + e.message); }
    }
    if (/<script[^>]+src=/i.test(html)) fail('página deve ser autocontida (sem <script src=…>)');
    else ok('página autocontida (sem dependências externas de script)');
  }
  const { execFileSync } = require('child_process');
  try {
    execFileSync(process.execPath, [path.join(root, 'scripts', 'build-catalog.mjs'), '--check'], { stdio: 'pipe' });
    ok('página gerada está atualizada (build-catalog --check)');
  } catch (e) {
    fail('tools/pentest-catalog.html desatualizado — rode: node scripts/build-catalog.mjs');
  }

  console.log('\n── Catálogo 6: integração com a SPA ──');
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  if (!indexHtml.includes("tools/pentest-catalog.html")) fail('EXTERNAL do index.html não aponta para tools/pentest-catalog.html');
  else ok('catálogo listado em EXTERNAL no index.html');

  console.log('\n── Catálogo 7: cobertura mínima ──');
  const MIN_TOTAL = 200;
  const MIN_PER_CAT = 8;
  if (catalog.tools.length < MIN_TOTAL) fail(`catálogo com ${catalog.tools.length} ferramentas (mínimo ${MIN_TOTAL})`);
  else ok(`${catalog.tools.length} ferramentas (mínimo ${MIN_TOTAL})`);
  const coveredPhases = new Set();
  catalog.tools.forEach((t) => t.phases.forEach((p) => coveredPhases.add(p)));
  const missingPhases = Object.keys(lib.PHASES).filter((p) => !coveredPhases.has(p));
  if (missingPhases.length) fail('fases sem ferramentas: ' + missingPhases.join(', '));
  else ok(`todas as ${Object.keys(lib.PHASES).length} fases do engajamento cobertas`);
  const catIds = new Set(catalog.categories.map((c) => c.id));
  const toolCats = new Set(catalog.tools.map((t) => t.category));
  const emptyCats = [...catIds].filter((id) => !toolCats.has(id));
  if (emptyCats.length) fail('categorias sem ferramentas: ' + emptyCats.join(', '));
  const smallCats = catalog.categories
    .map((c) => [c.id, catalog.tools.filter((t) => t.category === c.id).length])
    .filter(([, n]) => n < MIN_PER_CAT);
  if (smallCats.length) fail('categorias abaixo do mínimo: ' + smallCats.map(([id, n]) => `${id}=${n}`).join(', '));
  else if (!emptyCats.length) ok(`todas as ${catalog.categories.length} categorias com ao menos ${MIN_PER_CAT} ferramentas`);
  const restrictedCats = catalog.categories.filter((c) => c.restricted);
  if (!restrictedCats.length) fail('nenhuma categoria marcada como restricted');
  else ok('categorias de uso restrito: ' + restrictedCats.map((c) => c.id).join(', '));
  const phRe = /<\s*(?:[a-z0-9_.-]+\.)?alvo\s*>/i;
  const withAlvo = catalog.tools.filter((t) => t.cheatsheet.some((c) => phRe.test(c.cmd))).length;
  if (withAlvo < 20) fail(`poucas ferramentas com placeholder <alvo>: ${withAlvo}`);
  else ok(`${withAlvo} ferramentas com placeholder <alvo> para o command builder`);

  console.log('\n' + (failures ? `\u2717 ${failures} falha(s)` : '\u2713 todos os testes do catálogo ok'));
  process.exit(failures ? 1 : 0);
})();
