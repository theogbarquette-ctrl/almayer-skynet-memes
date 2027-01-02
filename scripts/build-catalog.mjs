// Gera tools/pentest-catalog.html a partir de data/catalog/*.json.
// Uso: node scripts/build-catalog.mjs [--check]
//   --check  não grava; falha (exit 1) se a página gerada estiver desatualizada.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, PHASES, PLATFORMS, MODES, loadCatalog, validateCatalog } from './catalog-lib.mjs';

const OUT_FILE = path.join(ROOT, 'tools', 'pentest-catalog.html');

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Caminho relativo de tools/pentest-catalog.html para o link "local".
function localHref(local) {
  if (!local) return '';
  if (local.startsWith('#')) return '../index.html' + local;
  return '../' + local;
}

function buildData() {
  const catalog = loadCatalog();
  const errors = validateCatalog(catalog);
  if (errors.length) {
    console.error('Catálogo inválido — corrija antes de gerar a página:');
    for (const e of errors) console.error('  ✗ ' + e);
    process.exit(1);
  }
  const categories = catalog.categories.map((c) => ({
    id: c.id,
    label: c.label,
    icon: c.icon,
    phase: c.phase,
    restricted: !!c.restricted
  }));
  const tools = catalog.tools
    .map((t) => ({
      slug: t.slug,
      name: t.name,
      summary: t.summary,
      phases: t.phases,
      platforms: t.platforms,
      mode: t.mode,
      url: t.url,
      localHref: localHref(t.local),
      install: t.install || '',
      tags: t.tags,
      cheatsheet: t.cheatsheet,
      category: t.category
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return { categories, tools, phases: PHASES, platforms: PLATFORMS, modes: MODES };
}

const STYLE = `
:root{
  --bg:#0a0f1c; --panel:#111a2e; --panel-2:#0e1626; --line:#1e2c47;
  --txt:#dce6f7; --muted:#8aa0c2; --accent:#4f8cff; --accent-2:#7c5cff;
  --ok:#22c55e; --bad:#ef4444; --warn:#f59e0b; --info:#38bdf8;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--bg);color:var(--txt);
  font:14px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,sans-serif}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:1280px;margin:0 auto;padding:18px 18px 70px}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:12px}
.logo{width:38px;height:38px;border-radius:10px;background:linear-gradient(135deg,var(--accent),var(--accent-2));
  display:grid;place-items:center;font-weight:800;font-size:15px;color:#fff}
h1{font-size:18px;margin:0;letter-spacing:.2px}
.sub{color:var(--muted);font-size:12px;margin-top:2px}
.back{margin-left:auto;font-size:12px;border:1px solid var(--line);background:var(--panel-2);
  padding:6px 10px;border-radius:999px;white-space:nowrap}
.notice{border:1px solid rgba(245,158,11,.35);background:rgba(245,158,11,.08);color:#fcd34d;
  border-radius:10px;padding:9px 12px;font-size:12.5px;margin:0 0 14px}
.filters{display:grid;grid-template-columns:1.25fr 1.25fr repeat(4,1fr) auto;gap:10px;align-items:end;
  background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:12px}
label{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);margin-bottom:5px}
input,select{width:100%;background:var(--panel-2);border:1px solid var(--line);color:var(--txt);
  border-radius:8px;padding:9px 10px;font:inherit;font-size:13px;outline:none}
input:focus,select:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(79,140,255,.15)}
button{cursor:pointer;border:0;border-radius:9px;padding:9px 14px;font:inherit;font-weight:700;font-size:13px;
  background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff;transition:.15s}
button:hover{filter:brightness(1.08)}
button.ghost{background:var(--panel-2);border:1px solid var(--line);color:var(--txt);font-weight:600}
.count{color:var(--muted);font-size:12px;margin:0 0 12px}
.count b{color:var(--txt)}
.toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}
.toolbar .count{margin:0}
.toolbar button{padding:6px 12px;font-size:12px}
button:disabled{opacity:.45;cursor:not-allowed;filter:none}
mark{background:rgba(79,140,255,.28);color:#dbeafe;border-radius:3px;padding:0 2px}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(360px,1fr))}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;
  display:flex;flex-direction:column;gap:9px;scroll-margin-top:14px}
.card.hl{border-color:var(--accent);box-shadow:0 0 0 2px rgba(79,140,255,.3)}
.card h2{font-size:15px;margin:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.card h2 .anchor{color:var(--muted);font-size:12px;font-weight:400}
.card p{margin:0;font-size:12.5px;color:#b9c8e2}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{font-size:10.5px;text-transform:uppercase;letter-spacing:.4px;padding:2px 7px;border-radius:999px;
  border:1px solid var(--line);background:var(--panel-2);color:var(--muted)}
.chip.phase{color:#93c5fd;border-color:#2b4b86}
.chip.cat{color:#c4b5fd;border-color:#4c3a8f}
.chip.restricted{color:#fca5a5;border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.1)}
.chip.mode{color:#86efac;border-color:rgba(34,197,94,.4)}
.tags{display:flex;gap:5px;flex-wrap:wrap;font-size:11px;color:#6f86a8}
.tags span::before{content:'#'}
.cmds{display:flex;flex-direction:column;gap:6px}
.cmd{background:#070b14;border:1px solid var(--line);border-radius:9px;padding:8px 10px}
.cmd .t{font-size:11px;color:var(--muted);margin-bottom:4px;display:flex;justify-content:space-between;gap:8px}
.cmd .t button{padding:2px 8px;font-size:10.5px;border-radius:6px;font-weight:600}
.cmd code{display:block;font:12px/1.5 ui-monospace,Consolas,monospace;color:#9fb3d1;white-space:pre-wrap;word-break:break-word}
.install code{display:block;background:#070b14;border:1px solid var(--line);border-radius:8px;padding:7px 9px;
  font:11.5px/1.45 ui-monospace,Consolas,monospace;color:#9fb3d1;white-space:pre-wrap;word-break:break-word}
.links{display:flex;gap:12px;flex-wrap:wrap;align-items:center;font-size:12px;margin-top:auto;padding-top:4px}
.links button{padding:4px 10px;font-size:11.5px}
.empty{color:var(--muted);text-align:center;padding:40px 10px;border:1px dashed var(--line);border-radius:12px}
footer{color:var(--muted);font-size:11.5px;margin-top:24px;text-align:center}
@media(max-width:820px){.filters{grid-template-columns:1fr 1fr}.grid{grid-template-columns:1fr}}
`.trim();

const CLIENT_SCRIPT = `
(function(){
  var DATA = JSON.parse(document.getElementById('catalog-data').textContent);
  var TOOLS = DATA.tools, CATS = DATA.categories, PHASES = DATA.phases, PLATFORMS = DATA.platforms, MODES = DATA.modes;
  var CAT_BY_ID = {}; CATS.forEach(function(c){ CAT_BY_ID[c.id] = c; });
  var grid = document.getElementById('grid');
  var count = document.getElementById('count');
  var state = { q: '', phase: '', cat: '', plat: '', mode: '', alvo: '' };
  var visible = [];
  var norm = function(s){ return String(s).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); };
  var esc = function(s){ return String(s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); };

  // Command builder: substitui <alvo> (e <ns.alvo>) pelo alvo informado.
  var PH_RE = /<\\s*(?:[a-z0-9_.-]+\\.)?alvo\\s*>/gi;
  var cleanAlvo = function(s){ return String(s || '').replace(/[\\r\\n\\t]+/g, ' ').trim(); };
  function subCmd(raw){
    if (!state.alvo) return raw;
    return raw.replace(PH_RE, function(){ return state.alvo; });
  }
  function cmdHtml(raw){
    var text = subCmd(raw);
    var html = esc(text);
    if (state.alvo && new RegExp(PH_RE.source, 'i').test(raw)) {
      var e = esc(state.alvo);
      if (e) html = html.split(e).join('<mark>' + e + '</mark>');
    }
    return { text: text, html: html };
  }

  function matches(t){
    if (state.phase && t.phases.indexOf(state.phase) < 0) return false;
    if (state.cat && t.category !== state.cat) return false;
    if (state.plat && t.platforms.indexOf(state.plat) < 0) return false;
    if (state.mode && t.mode !== state.mode) return false;
    if (state.q) {
      var hay = norm([t.name, t.summary, t.slug, t.tags.join(' '), t.cheatsheet.map(function(c){ return c.title + ' ' + c.cmd; }).join(' ')].join(' '));
      var words = norm(state.q).split(/\\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false;
    }
    return true;
  }

  function cardHtml(t){
    var cat = CAT_BY_ID[t.category] || { label: t.category, icon: '', restricted: false };
    var h = [];
    h.push('<article class="card" id="tool-' + esc(t.slug) + '" data-slug="' + esc(t.slug) + '">');
    h.push('<h2>' + esc(t.name) + '<a class="anchor" href="#tool/' + encodeURIComponent(t.slug) + '" title="Link direto para esta ferramenta">#</a></h2>');
    h.push('<div class="chips">');
    h.push('<span class="chip cat">' + esc(cat.icon) + ' ' + esc(cat.label) + '</span>');
    if (cat.restricted) h.push('<span class="chip restricted">uso restrito</span>');
    t.phases.forEach(function(p){ h.push('<span class="chip phase">' + esc(PHASES[p] || p) + '</span>'); });
    t.platforms.forEach(function(p){ h.push('<span class="chip">' + esc(p) + '</span>'); });
    h.push('<span class="chip mode">' + esc(MODES[t.mode] || t.mode) + '</span>');
    h.push('</div>');
    h.push('<p>' + esc(t.summary) + '</p>');
    h.push('<div class="tags">' + t.tags.map(function(g){ return '<span>' + esc(g) + '</span>'; }).join('') + '</div>');
    if (t.install) h.push('<div class="install"><code>' + esc(t.install) + '</code></div>');
    if (t.cheatsheet.length) {
      h.push('<div class="cmds">');
      t.cheatsheet.forEach(function(c){
        var r = cmdHtml(c.cmd);
        h.push('<div class="cmd"><div class="t"><span>' + esc(c.title) + '</span><button type="button" class="ghost" data-copy="' + esc(r.text) + '">copiar</button></div><code>' + r.html + '</code></div>');
      });
      h.push('</div>');
    }
    h.push('<div class="links">');
    h.push('<a href="' + esc(t.url) + '" target="_blank" rel="noopener">Site oficial ↗</a>');
    if (t.localHref) h.push('<a href="' + esc(t.localHref) + '">Abrir no AlmayerWiki</a>');
    if (t.cheatsheet.length) h.push('<button type="button" class="ghost" data-copy-tool="' + esc(t.slug) + '">copiar comandos</button>');
    h.push('</div>');
    h.push('</article>');
    return h.join('');
  }

  function render(){
    var list = TOOLS.filter(matches);
    visible = list;
    var copyAll = document.getElementById('copy-all');
    if (copyAll) copyAll.disabled = !list.length;
    count.innerHTML = '<b>' + list.length + '</b> de ' + TOOLS.length + ' ferramentas';
    if (!list.length) {
      grid.innerHTML = '<div class="empty">Nenhuma ferramenta corresponde aos filtros. <button type="button" class="ghost" id="reset-inline">Limpar filtros</button></div>';
      var b = document.getElementById('reset-inline');
      if (b) b.addEventListener('click', reset);
      return;
    }
    grid.innerHTML = list.map(cardHtml).join('');
  }

  function reset(){
    state = { q: '', phase: '', cat: '', plat: '', mode: '', alvo: '' };
    document.getElementById('q').value = '';
    document.getElementById('alvo').value = '';
    ['phase','cat','plat','mode'].forEach(function(k){ document.getElementById('f-' + k).value = ''; });
    render();
  }

  function focusTool(slug){
    if (!slug) return;
    var el = document.getElementById('tool-' + slug);
    if (!el) { reset(); el = document.getElementById('tool-' + slug); }
    if (!el) return;
    document.querySelectorAll('.card.hl').forEach(function(c){ c.classList.remove('hl'); });
    el.classList.add('hl');
    el.scrollIntoView({ block: 'start' });
  }

  function fillSelect(id, entries){
    var sel = document.getElementById(id);
    entries.forEach(function(e){
      var o = document.createElement('option');
      o.value = e[0]; o.textContent = e[1];
      sel.appendChild(o);
    });
  }

  fillSelect('f-phase', Object.keys(PHASES).map(function(k){ return [k, PHASES[k]]; }));
  fillSelect('f-cat', CATS.map(function(c){ return [c.id, c.icon + ' ' + c.label]; }));
  fillSelect('f-plat', PLATFORMS.map(function(p){ return [p, p]; }));
  fillSelect('f-mode', Object.keys(MODES).map(function(k){ return [k, MODES[k]]; }));

  var q = document.getElementById('q');
  q.addEventListener('input', function(){ state.q = q.value.trim(); render(); });
  var alvoInput = document.getElementById('alvo');
  var alvoTimer = null;
  alvoInput.addEventListener('input', function(){
    clearTimeout(alvoTimer);
    alvoTimer = setTimeout(function(){ state.alvo = cleanAlvo(alvoInput.value); render(); }, 120);
  });
  ['phase','cat','plat','mode'].forEach(function(k){
    var sel = document.getElementById('f-' + k);
    sel.addEventListener('change', function(){ state[k] = sel.value; render(); });
  });
  document.getElementById('clear').addEventListener('click', reset);

  function flash(btn, msg){
    if (!btn) return;
    if (!btn.getAttribute('data-orig')) btn.setAttribute('data-orig', btn.textContent);
    btn.textContent = msg;
    clearTimeout(btn._ft);
    btn._ft = setTimeout(function(){ btn.textContent = btn.getAttribute('data-orig'); }, 1300);
  }
  function copyText(text, btn, msg){
    var done = function(){ flash(btn, msg || 'copiado'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function toolBySlug(slug){
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].slug === slug) return TOOLS[i];
    return null;
  }
  function toolCommands(t){
    return t.cheatsheet.map(function(c){ return subCmd(c.cmd); }).join('\\n');
  }

  grid.addEventListener('click', function(ev){
    if (!ev.target.closest) return;
    var btn = ev.target.closest('button[data-copy]');
    if (btn) { copyText(btn.getAttribute('data-copy'), btn, 'copiado'); return; }
    var bulk = ev.target.closest('button[data-copy-tool]');
    if (bulk) {
      var tool = toolBySlug(bulk.getAttribute('data-copy-tool'));
      if (tool && tool.cheatsheet.length) copyText(toolCommands(tool), bulk, 'copiados');
    }
  });

  document.getElementById('copy-all').addEventListener('click', function(){
    var btn = this;
    var blocks = [];
    visible.forEach(function(t){
      if (t.cheatsheet.length) blocks.push('# ' + t.name + '\\n' + toolCommands(t));
    });
    if (!blocks.length) { flash(btn, 'nada para copiar'); return; }
    copyText(blocks.join('\\n\\n'), btn, 'copiados ' + blocks.length);
  });
  function fallbackCopy(text){
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  window.addEventListener('hashchange', function(){
    if (location.hash.indexOf('#tool/') === 0) focusTool(decodeURIComponent(location.hash.slice(6)));
  });

  render();
  if (location.hash.indexOf('#tool/') === 0) focusTool(decodeURIComponent(location.hash.slice(6)));
})();
`.trim();

export function generateHtml() {
  const data = buildData();
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  const total = data.tools.length;
  const restricted = data.tools.filter((t) => (data.categories.find((c) => c.id === t.category) || {}).restricted).length;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Arsenal de Pentest — Catálogo de Ferramentas</title>
<meta name="description" content="Catálogo de ${total} ferramentas de pentest por fase do engajamento: recon, scanning, web, credenciais, rede, exploração, pós-exploração, cloud, mobile, forense, ICS, cripto, wireless, engenharia social e relato.">
<style>
${STYLE}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="logo">PT</div>
    <div>
      <h1>Arsenal de Pentest</h1>
      <div class="sub">${total} ferramentas · ${data.categories.length} categorias · ${Object.keys(PHASES).length} fases do engajamento${restricted ? ' · ' + restricted + ' de uso restrito' : ''}</div>
    </div>
    <a class="back" href="../index.html">← AlmayerWiki</a>
  </header>

  <p class="notice">⚠ Uso exclusivamente autorizado: teste apenas sistemas próprios ou com autorização escrita (escopo assinado). As ferramentas de terceiros são referenciadas por link oficial — nenhum binário é hospedado aqui. Preencha o campo <b>Alvo</b> para substituir <code>&lt;alvo&gt;</code> nos comandos antes de copiar.</p>

  <div class="filters">
    <div>
      <label for="q">Busca</label>
      <input id="q" type="search" placeholder="nome, tag, comando, descrição…" autocomplete="off">
    </div>
    <div>
      <label for="alvo">Alvo (&lt;alvo&gt;)</label>
      <input id="alvo" type="text" placeholder="10.10.10.10 ou https://app.exemplo.com" autocomplete="off" spellcheck="false">
    </div>
    <div>
      <label for="f-phase">Fase</label>
      <select id="f-phase"><option value="">Todas</option></select>
    </div>
    <div>
      <label for="f-cat">Categoria</label>
      <select id="f-cat"><option value="">Todas</option></select>
    </div>
    <div>
      <label for="f-plat">Plataforma</label>
      <select id="f-plat"><option value="">Todas</option></select>
    </div>
    <div>
      <label for="f-mode">Modo</label>
      <select id="f-mode"><option value="">Todos</option></select>
    </div>
    <div><button type="button" class="ghost" id="clear">Limpar</button></div>
  </div>

  <div class="toolbar">
    <p class="count" id="count"></p>
    <button type="button" class="ghost" id="copy-all">Copiar comandos visíveis</button>
  </div>
  <div class="grid" id="grid"></div>

  <noscript><p class="empty">Ative o JavaScript para buscar e filtrar o catálogo. Os dados também estão em <code>data/catalog/*.json</code> no repositório.</p></noscript>

  <footer>Gerado por <code>scripts/build-catalog.mjs</code> a partir de <code>data/catalog/*.json</code> — não edite este HTML à mão.</footer>
</div>
<script id="catalog-data" type="application/json">
${json}
</script>
<script>
${CLIENT_SCRIPT}
</script>
</body>
</html>
`;
}

function main() {
  const check = process.argv.includes('--check');
  const html = generateHtml();
  const current = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, 'utf8').replace(/\r\n/g, '\n') : '';
  if (check) {
    if (current !== html) {
      console.error('✗ tools/pentest-catalog.html desatualizado — rode: node scripts/build-catalog.mjs');
      process.exit(1);
    }
    console.log('✓ tools/pentest-catalog.html atualizado');
    return;
  }
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, html);
  console.log('✓ gerado tools/pentest-catalog.html (' + Math.round(html.length / 1024) + ' KB)');
}

main();
