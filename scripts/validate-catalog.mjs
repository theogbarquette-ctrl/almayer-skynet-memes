// Valida data/catalog/*.json e imprime um resumo de cobertura.
//   node scripts/validate-catalog.mjs
import { loadCatalog, validateCatalog, catalogStats, PHASES } from './catalog-lib.mjs';

const catalog = loadCatalog();
const errors = validateCatalog(catalog);
const stats = catalogStats(catalog);

console.log(`Categorias: ${stats.categories} | Ferramentas: ${stats.tools} | Restritas: ${stats.restricted}`);
for (const [phase, count] of Object.entries(stats.byPhase)) {
  console.log(`  ${phase.padEnd(12)} ${String(count).padStart(3)}  ${PHASES[phase]}`);
}

if (errors.length) {
  console.error(`\n${errors.length} erro(s) de validação:`);
  for (const e of errors) console.error('  ✗ ' + e);
  process.exit(1);
}

console.log('\n✓ catálogo válido');
