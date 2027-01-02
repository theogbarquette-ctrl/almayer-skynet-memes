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

  console.log('\n' + (failures ? `\u2717 ${failures} falha(s)` : '\u2713 todos os testes do catálogo ok'));
  process.exit(failures ? 1 : 0);
})();
