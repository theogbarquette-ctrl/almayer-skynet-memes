// Refaz tudo o que é gerado: o menu dentro do index.html e tools/pentest-catalog.html.
//   node scripts/build.mjs          grava
//   node scripts/build.mjs --check  só confere, e falha se algo estiver desatualizado (CI)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
let bad = false;
for (const f of ['build-menu.mjs', 'build-catalog.mjs']) {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(f, import.meta.url)), ...process.argv.slice(2)], { stdio: 'inherit' });
  if (r.status !== 0) bad = true;
}
if (bad && process.argv.includes('--check')) console.error('Para corrigir: npm run build, e inclua os arquivos alterados no commit.');
process.exit(bad ? 1 : 0);
