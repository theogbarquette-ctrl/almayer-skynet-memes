'use strict';
// Testes de INVARIANTES do index.html (estáticos, sem navegador).
// Pega regressões que o check de sintaxe não vê: botões "mortos" (onclick →
// função inexistente), IDs de elemento duplicados, páginas faltando e a
// integridade da suíte de ferramentas / launcher (FLAB).
//   node tests/invariants.test.js
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let failures = 0;
const fail = (m) => { failures++; console.log('  \u2717 ' + m); };
const ok = (m) => console.log('  \u2713 ' + m);

// Concatena o conteúdo de todos os <script> inline (onde vivem as funções).
let scripts = '';
html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs, body) => {
  if (!/\bsrc\s*=/.test(attrs)) scripts += '\n' + body;
  return m;
});

// Conjunto de nomes "definidos" no JS: function X, var/let/const X=, window.X=, X:function (métodos globais)
const defined = new Set();
let dm;
const defPatterns = [
  /function\s+([A-Za-z_$][\w$]*)\s*\(/g,
  /(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=/g,
  /window\.([A-Za-z_$][\w$]*)\s*=/g,
];
for (const re of defPatterns) while ((dm = re.exec(scripts)) !== null) defined.add(dm[1]);

// ── 1) Todo onclick com chamada direta fn(...) tem a função definida ──────────
console.log('── Invariante 1: onclick → função existe (sem botões mortos) ──');
const IGNORE = new Set(['showArticle', 'toggleSection', 'document', 'window', 'this', 'event', 'alert', 'confirm', 'open', 'print']);
const onclicks = [];
let om;
const ocRe = /\son(?:click|change|input|submit)\s*=\s*"([^"]+)"/gi;
while ((om = ocRe.exec(html)) !== null) onclicks.push(om[1]);
const missing = {};
let checked = 0;
for (const handler of onclicks) {
  const m = /^\s*([A-Za-z_$][\w$]*)\s*\(/.exec(handler);   // só chamadas diretas fn( ; obj.metodo( não casa
  if (!m) continue;
  const fn = m[1];
  if (IGNORE.has(fn)) continue;
  checked++;
  if (!defined.has(fn)) missing[fn] = (missing[fn] || 0) + 1;
}
if (Object.keys(missing).length) {
  for (const fn in missing) fail('onclick chama função inexistente: ' + fn + ' (x' + missing[fn] + ')');
} else {
  ok(checked + ' handlers verificados, todas as funções existem');
}

// ── 2) Sem IDs de elemento duplicados (ignora seletores dentro do CSS) ────────
console.log('\n── Invariante 2: sem IDs de elemento duplicados ──');
const idCount = {};
let im;
const idRe = /<[^>!]*\sid="([^"]+)"/g;        // só id="" em TAGS (<...>), não em CSS [id="..."]
while ((im = idRe.exec(html)) !== null) idCount[im[1]] = (idCount[im[1]] || 0) + 1;
const dups = Object.keys(idCount).filter((k) => idCount[k] > 1);
if (dups.length) dups.forEach((d) => fail('ID duplicado: ' + d + ' (x' + idCount[d] + ')'));
else ok(Object.keys(idCount).length + ' IDs únicos');

// ── 3) Integridade da suíte: páginas e ferramentas em número saudável ─────────
console.log('\n── Invariante 3: integridade da suíte / FLAB ──');
const pageIds = new Set();
let pm;
const pageRe = /<[^>]*\sid="page-([a-z0-9_-]+)"/g;
while ((pm = pageRe.exec(html)) !== null) pageIds.add(pm[1]);
if (pageIds.size >= 40) ok(pageIds.size + ' páginas (page-*)'); else fail('poucas páginas: ' + pageIds.size + ' (esperado ≥ 40)');

// ferramentas = handlers de ação (não navegação) — é o que o FLAB descobre
const toolHandlers = onclicks.filter((h) => !/^\s*(showArticle|toggleSection)\b/.test(h) && /^\s*[A-Za-z_$]/.test(h)).length;
if (toolHandlers >= 250) ok(toolHandlers + ' botões de ação (ferramentas)'); else fail('poucas ferramentas: ' + toolHandlers + ' (esperado ≥ 250)');

// ── 4) Ferramentas-chave presentes (busca por nome no FLAB depende disso) ─────
console.log('\n── Invariante 4: ferramentas-chave definidas ──');
const KEY = ['sqlmapRun', 'niktoScan', 'hydraRun', 'hashcatRun', 'nmapRun', 'johnRun', 'gobusterRun', 'mimiRun', 'havocCmd', 'steghideRun'];
const keyMissing = KEY.filter((k) => !defined.has(k));
if (keyMissing.length) fail('ferramentas-chave ausentes: ' + keyMissing.join(', '));
else ok(KEY.length + ' ferramentas-chave presentes (sqlmap, hydra, nikto, …)');

// ── 5) FLAB presente ──────────────────────────────────────────────────────────
if (/id\s*=\s*'flab-fab'|id="flab-fab"/.test(html) && /window\.FLAB\s*=/.test(scripts)) ok('launcher FLAB presente');
else fail('launcher FLAB ausente (#flab-fab / window.FLAB)');

console.log('\n' + (failures ? ('\u2717 ' + failures + ' falha(s)') : '\u2713 todos os invariantes ok'));
process.exit(failures ? 1 : 0);
