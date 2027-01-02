// Gera, dentro do index.html, a lista que monta o menu lateral e o índice, a partir de data/tools.json.
//   node scripts/build-menu.mjs          valida o JSON e grava o bloco
//   node scripts/build-menu.mjs --check  valida e falha se o bloco estiver desatualizado (CI)
// A página catalog.html não precisa ser gerada: ela lê o JSON direto.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validate, label } from './tools-schema.mjs';

const START = '  // catalogo:inicio (gerado por scripts/build-menu.mjs; edite data/tools.json)\n';
const END = '  // catalogo:fim\n';

// Uma linha por página: [rótulo, slug] de cada ferramenta, e o endereço quando ele não é o da página. Só entra o que vive no site (tem page).
export function block(data) {
  const lines = data.pages.map((p) => {
    const own = data.tools.filter((t) => t.page === p.id);
    const pick = (minor) => own.filter((t) => !!t.minor === minor).map((t) => [label(t), t.slug, ...(t.url === p.url ? [] : [t.url])]);
    const out = { id: p.id, title: p.title };
    if (!p.url.startsWith('index.html#')) out.url = p.url;
    // "<" escapado: o bloco fica dentro de um <script>.
    return '    ' + JSON.stringify({ ...out, main: pick(false), minor: pick(true) }).replace(/</g, '\\u003c');
  });
  return START + '  var CATALOG = [\n' + lines.join(',\n') + '\n  ];\n' + END;
}

export function apply(html, data) {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a || html.indexOf(START, a + 1) >= 0) throw new Error('marcadores catalogo:inicio/fim não encontrados no index.html');
  return html.slice(0, a) + block(data) + html.slice(b + END.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('../', import.meta.url);
  const data = JSON.parse(readFileSync(new URL('data/tools.json', root), 'utf8'));
  const errors = validate(data);
  if (errors.length) { errors.forEach((e) => console.error('✗ ' + e)); process.exit(1); }
  const file = new URL('index.html', root), html = readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), next = apply(html, data);
  const total = data.tools.length + ' ferramentas em ' + data.pages.length + ' páginas';
  if (html === next) console.log('✓ catálogo em dia: ' + total);
  else if (process.argv.includes('--check')) { console.error('✗ index.html desatualizado: rode node scripts/build-menu.mjs'); process.exit(1); }
  else { writeFileSync(file, next); console.log('✓ index.html gerado: ' + total); }
}
