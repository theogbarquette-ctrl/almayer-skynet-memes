'use strict';
// Verifica a sintaxe de cada bloco <script> inline do index.html.
// Não executa o código — apenas compila (vm.Script lança em erro de sintaxe).
//   node tests/check-scripts.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const htmlPath = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// captura o conteúdo de cada <script ...> ... </script> (ignora os com src=)
const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let m, idx = 0, failures = 0, checked = 0;
while ((m = re.exec(html)) !== null) {
  const attrs = m[1] || '';
  const body = m[2] || '';
  idx++;
  if (/\bsrc\s*=/.test(attrs)) continue;        // bloco externo, sem corpo
  if (!body.trim()) continue;                   // vazio
  checked++;
  try {
    new vm.Script(body, { filename: 'script-block-' + idx + '.js' });
    console.log('  \u2713 bloco #' + idx + ' ok (' + body.length + ' bytes)');
  } catch (e) {
    failures++;
    console.log('  \u2717 bloco #' + idx + ': ' + e.message);
  }
}

console.log('\n' + checked + ' bloco(s) verificado(s), ' + failures + ' com erro.');
process.exit(failures ? 1 : 0);
