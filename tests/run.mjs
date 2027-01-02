// Acha e roda os testes desta pasta. Arquivo novo *.test.js ou *.test.mjs entra sozinho no CI.
//   node tests/run.mjs unit   sem navegador
//   node tests/run.mjs e2e    com navegador (os que usam tests/browser.js)
import { readdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const LIMIT = 5 * 60e3; // teste travado vira falha
const kind = process.argv[2];
if (kind !== 'unit' && kind !== 'e2e') { console.error('uso: node tests/run.mjs unit|e2e'); process.exit(2); }

const dir = new URL('./', import.meta.url);
const all = readdirSync(dir).filter((f) => /\.test\.m?js$/.test(f)).sort();
const source = (f) => readFileSync(new URL(f, dir), 'utf8');
const loads = (f, mod) => new RegExp('(?:require\\(|from |import\\()\\s*[\'"]' + mod).test(source(f));
const direct = all.filter((f) => loads(f, 'playwright'));
if (direct.length) { console.error('✗ use ./browser.js no lugar de playwright em: ' + direct.join(', ')); process.exit(1); }
const files = kind === 'e2e' ? all.filter((f) => loads(f, '\\./browser')) : ['check-scripts.js', ...all.filter((f) => !loads(f, '\\./browser'))];
if (!files.length) { console.error('✗ nenhum teste encontrado'); process.exit(1); }

if (kind === 'e2e') {
  // Sem navegador, para aqui com uma mensagem só.
  try {
    const browser = await createRequire(import.meta.url)('./browser.js').chromium.launch();
    console.log('Navegador: ' + browser.version());
    await browser.close();
  } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
}

const run = (file) => new Promise((done) => {
  const start = Date.now(), out = [];
  const child = spawn(process.execPath, [fileURLToPath(new URL(file, dir))]);
  const timer = setTimeout(() => { out.push('\n✗ passou de ' + LIMIT / 60e3 + ' minutos\n'); child.kill('SIGKILL'); }, LIMIT);
  child.stdout.on('data', (d) => out.push(d)); child.stderr.on('data', (d) => out.push(d));
  child.on('close', (code) => { clearTimeout(timer); done({ file, ok: code === 0, text: out.map(String).join(''), s: ((Date.now() - start) / 1000).toFixed(1) }); });
});

const ci = !!process.env.GITHUB_ACTIONS, failed = [];
const report = (r) => {
  const title = (r.ok ? '✓ ' : '✗ ') + r.file + ' (' + r.s + ' s)';
  console.log(ci && r.ok ? '::group::' + title : '\n══ ' + title);
  console.log(r.text.trimEnd());
  if (ci && r.ok) console.log('::endgroup::');
  if (!r.ok) { failed.push(r.file); if (ci) console.log('::error file=tests/' + r.file + '::' + r.file + ' falhou'); }
};
// Os de navegador medem tempo: um por vez.
if (kind === 'e2e') for (const f of files) report(await run(f));
else (await Promise.all(files.map(run))).forEach(report);
console.log('\n' + (failed.length ? '✗ falhou: ' + failed.join(', ') : '✓ ' + files.length + ' arquivos de teste passaram'));
process.exit(failed.length ? 1 : 0);
