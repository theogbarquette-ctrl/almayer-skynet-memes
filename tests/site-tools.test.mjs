// Invariantes do catálogo de ferramentas (estáticos, sem navegador).
//   node tests/site-tools.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { validate, label, PHASES } from '../scripts/tools-schema.mjs';
import { apply, block } from '../scripts/build-menu.mjs';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const data = JSON.parse(read('data/tools.json')), html = read('index.html');
let failures = 0;
const check = (name, ok, extra) => { if (!ok) failures++; console.log((ok ? '  ✓ ' : '  ✗ ') + name + (!ok && extra ? ': ' + extra : '')); };

console.log('── Catálogo 1: schema ──');
const errors = validate(data);
check(data.tools.length + ' ferramentas e ' + data.pages.length + ' páginas válidas', !errors.length, errors.slice(0, 8).join(' | '));

console.log('\n── Catálogo 2: o validador recusa erros ──');
const breaks = {
  'slug repetido': (d) => { d.tools[1].slug = d.tools[0].slug; },
  'slug inválido': (d) => { d.tools[0].slug = 'Com Espaço'; },
  'fase não permitida': (d) => { d.tools[0].phases = ['inventada']; },
  'fase nova na lista': (d) => { d.phases.inventada = 'Inventada'; },
  'categoria desconhecida': (d) => { d.tools[0].category = 'inventada'; },
  'plataforma vazia': (d) => { d.tools[0].platforms = []; },
  'url com javascript:': (d) => { d.tools[0].url = 'javascript:alert(1)'; },
  'status sem data': (d) => { d.tools[0].status = 'online'; delete d.tools[0].lastChecked; },
  'data impossível': (d) => { d.tools[0].status = 'online'; d.tools[0].lastChecked = '2027-02-30'; },
  'campo desconhecido': (d) => { d.tools[0].binario = 'x.exe'; },
  'página desconhecida': (d) => { d.tools[0].page = 'inventada'; },
};
for (const [name, fn] of Object.entries(breaks)) { const d = structuredClone(data); fn(d); check(name, validate(d).length > 0, 'passou'); }

console.log('\n── Catálogo 3: menu e índice gerados do JSON ──');
check('bloco do index.html em dia', apply(html, data) === html, 'rode node scripts/build-menu.mjs');
const built = vm.runInNewContext(block(data) + ';CATALOG', {});
const inSite = data.tools.filter((t) => t.page);
const listed = built.flatMap((p) => [...p.main, ...p.minor].map(([l, s, u]) => p.id + ' ' + s + ' ' + l + ' ' + (u || data.pages.find((x) => x.id === p.id).url))).sort().join('\n');
check('toda ferramenta do site está no bloco, uma vez', listed === inSite.map((t) => t.page + ' ' + t.slug + ' ' + label(t) + ' ' + t.url).sort().join('\n'));
// Piso: as 298 migradas na Fase 0 as 5 entradas do Arsenal e as 10 da Bancada. Baixe só ao retirar uma ferramenta de propósito.
check('nenhuma ferramenta perdida (' + inSite.length + ' no site)', inSite.length >= 313);
const gone = data.pages.filter((p) => p.url.startsWith('index.html#') ? !html.includes('id="page-' + p.id + '"') || p.url !== 'index.html#' + p.id : !existsSync(new URL(p.url, root)));
check('toda página do catálogo existe', !gone.length, gone.map((p) => p.id).join(', '));
const d = structuredClone(data); d.tools[0].name = '</script><b>';
check('nome não fecha o <script>', !block(d).includes('</script>'));

console.log('\n── Catálogo 4: cobertura e classificação ──');
const empty = PHASES.filter((f) => !data.tools.some((t) => t.phases.includes(f)));
check('toda fase tem ferramenta', !empty.length, empty.join(', '));
const restrito = ['tools', 'forensics', 'forensics2', 'ics', 'aar', 'jamalrevenge', 'source'];
check('RESTRITO mantido', restrito.every((id) => /^RESTRITO/.test(data.pages.find((p) => p.id === id)?.classification || '')));

console.log('\n' + (failures ? '✗ ' + failures + ' falha(s)' : '✓ catálogo ok'));
process.exit(failures ? 1 : 0);
