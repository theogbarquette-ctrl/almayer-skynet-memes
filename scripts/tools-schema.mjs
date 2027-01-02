// Schema de data/tools.json. validate(data) devolve a lista de erros (vazia = válido).
//
// Campos de uma ferramenta:
//   slug, name, phases, category, platforms, url   obrigatórios
//   page        página do site onde ela vive; com page, entra no menu e no índice
//   icon, minor emoji do rótulo; minor = fica em "Mais N utilidades" no índice
//   mode        como funciona hoje (ver "modes"); ausente = ainda não classificado
//   status, lastChecked   só quando alguém conferiu; "online" = abre no lugar certo do site
//   install, cheatsheet [{title, cmd}], tags, license   opcionais
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TOOL_KEYS = ['slug', 'name', 'icon', 'page', 'minor', 'phases', 'category', 'platforms', 'mode', 'url', 'install',
  'cheatsheet', 'tags', 'status', 'lastChecked', 'license'];
const PAGE_KEYS = ['id', 'title', 'category', 'url', 'classification'];
export const PHASES = ['recon', 'scanning', 'web', 'senhas', 'rede-ad', 'exploit', 'c2-pos', 'cloud', 'mobile', 'forense',
  'ics', 'cripto', 'relato', 'engenharia-social'];

const isText = (v) => typeof v === 'string' && v.trim() === v && v !== '';
// Endereço do próprio site (relativo) ou https. Nada de javascript:, http: ou //outro.
const isUrl = (v) => isText(v) && (/^https:\/\/[^\s/]+/.test(v) || /^(index\.html#[a-z0-9-]+|tools\/[\w-]+\.html(#[a-z0-9-]+)?)$/.test(v));
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

export const label = (t) => (t.icon ? t.icon + ' ' : '') + t.name;

export function validate(data) {
  const errors = [];
  const err = (where, what) => errors.push(where + ': ' + what);
  for (const k of ['phases', 'categories', 'platforms', 'modes', 'statuses']) {
    if (!data[k] || typeof data[k] !== 'object' || Array.isArray(data[k])) err(k, 'lista de nomes ausente');
  }
  for (const k of ['pages', 'tools']) if (!Array.isArray(data[k])) err(k, 'lista ausente');
  if (errors.length) return errors;
  if (Object.keys(data.phases).join() !== PHASES.join()) err('phases', 'diferente das fases permitidas: ' + PHASES.join(', '));

  const known = (map, v) => typeof v === 'string' && Object.hasOwn(map, v);
  const pages = new Set();
  for (const p of data.pages) {
    const w = 'página ' + p.id;
    for (const k of Object.keys(p)) if (!PAGE_KEYS.includes(k)) err(w, 'campo desconhecido ' + k);
    if (!SLUG.test(p.id || '')) err(w, 'id inválido');
    if (pages.has(p.id)) err(w, 'id repetido');
    pages.add(p.id);
    if (!isText(p.title)) err(w, 'sem título');
    if (!isUrl(p.url)) err(w, 'url inválida');
    if (!known(data.categories, p.category)) err(w, 'categoria desconhecida ' + p.category);
  }

  const slugs = new Set(), labels = new Set();
  for (const t of data.tools) {
    const w = 'ferramenta ' + (t.slug || t.name || '?');
    for (const k of Object.keys(t)) if (!TOOL_KEYS.includes(k)) err(w, 'campo desconhecido ' + k);
    if (!SLUG.test(t.slug || '')) err(w, 'slug inválido');
    if (slugs.has(t.slug)) err(w, 'slug repetido');
    slugs.add(t.slug);
    if (!isText(t.name)) err(w, 'sem nome');
    if (!isUrl(t.url)) err(w, 'url inválida');
    if (!known(data.categories, t.category)) err(w, 'categoria desconhecida ' + t.category);
    for (const [field, map, min] of [['phases', data.phases, 0], ['platforms', data.platforms, 1]]) {
      const v = t[field];
      if (!Array.isArray(v) || v.length < min) { err(w, field + ' ausente'); continue; }
      if (new Set(v).size !== v.length) err(w, field + ' com valor repetido');
      v.filter((x) => !known(map, x)).forEach((x) => err(w, field + ' não permitido: ' + x));
    }
    if (t.page === undefined) {
      if (Array.isArray(t.phases) && !t.phases.length) err(w, 'ferramenta de fora do site precisa de fase');
    } else {
      if (!pages.has(t.page)) err(w, 'página desconhecida ' + t.page);
      const l = t.page + ' ' + label(t);
      if (labels.has(l)) err(w, 'nome repetido na mesma página');
      labels.add(l);
    }
    if (t.mode !== undefined && !known(data.modes, t.mode)) err(w, 'mode desconhecido ' + t.mode);
    if (t.status !== undefined && !known(data.statuses, t.status)) err(w, 'status desconhecido ' + t.status);
    if ((t.status === undefined) !== (t.lastChecked === undefined)) err(w, 'status e lastChecked andam juntos');
    if (t.lastChecked !== undefined && !isDate(t.lastChecked)) err(w, 'lastChecked não é uma data AAAA-MM-DD');
    for (const k of ['icon', 'install', 'license']) if (t[k] !== undefined && !isText(t[k])) err(w, k + ' vazio');
    if (t.minor !== undefined && t.minor !== true) err(w, 'minor só aceita true');
    if (t.tags !== undefined && !(Array.isArray(t.tags) && t.tags.every((x) => SLUG.test(x)))) err(w, 'tags inválidas');
    if (t.cheatsheet !== undefined && !(Array.isArray(t.cheatsheet) && t.cheatsheet.every((c) => c && isText(c.title) && isText(c.cmd)))) err(w, 'cheatsheet inválida');
  }
  return errors;
}
