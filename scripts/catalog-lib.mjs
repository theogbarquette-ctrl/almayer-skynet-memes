// Núcleo do catálogo de pentest: carrega, valida e expõe a taxonomia.
// Fonte única de verdade: data/catalog/<categoria>.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CATALOG_DIR = path.join(ROOT, 'data', 'catalog');

// Fases de um engajamento de pentest (ordem de execução).
export const PHASES = {
  recon: 'Reconhecimento',
  scanning: 'Scanning / Enum',
  web: 'Web',
  credentials: 'Credenciais',
  network: 'Rede / Pivot',
  exploitation: 'Exploração',
  postexploit: 'Pós-exploração',
  cloud: 'Cloud / Container',
  mobile: 'Mobile',
  forensics: 'Forense / IR',
  ics: 'ICS / OT',
  crypto: 'Cripto / Encoding',
  wireless: 'Wireless / RF',
  social: 'Engenharia Social',
  reporting: 'Relato / Gestão'
};

export const PLATFORMS = ['linux', 'windows', 'mac', 'browser', 'cloud', 'hardware'];

export const MODES = {
  cli: 'CLI',
  browser: 'No navegador',
  reference: 'Referência'
};

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const ID_RE = /^[a-z][a-z0-9-]*$/;
const URL_RE = /^https:\/\/[^\s]+$/;
// Local: âncora da SPA (#cyberchef) ou arquivo do próprio site (tools/… ou index.html#…).
const LOCAL_RE = /^(#[a-z0-9_-]+|(?:tools|index\.html|extension)[^\s]*)$/i;

export function loadCatalog(dir = CATALOG_DIR) {
  if (!fs.existsSync(dir)) return { categories: [], tools: [] };
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const categories = [];
  const tools = [];
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const cat = { ...data, file };
    categories.push(cat);
    for (const tool of data.tools || []) {
      tools.push({ ...tool, category: data.id });
    }
  }
  return { categories, tools };
}

function checkString(errors, where, value, min, max) {
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(`${where}: campo obrigatório ausente`);
    return;
  }
  const len = value.trim().length;
  if (min != null && len < min) errors.push(`${where}: texto curto demais (${len} < ${min})`);
  if (max != null && len > max) errors.push(`${where}: texto longo demais (${len} > ${max})`);
}

export function validateCatalog({ categories, tools }) {
  const errors = [];
  const seenCat = new Set();
  const seenSlug = new Set();

  for (const cat of categories) {
    const where = `categoria ${cat.id || cat.file}`;
    if (!ID_RE.test(cat.id || '')) errors.push(`${where}: id inválido`);
    if (seenCat.has(cat.id)) errors.push(`${where}: id duplicado`);
    seenCat.add(cat.id);
    if (cat.file && cat.file !== `${cat.id}.json`) errors.push(`${where}: arquivo deveria ser ${cat.id}.json`);
    checkString(errors, where, cat.label, 2, 60);
    checkString(errors, where, cat.icon, 1, 4);
    if (!(cat.phase in PHASES)) errors.push(`${where}: phase desconhecida "${cat.phase}"`);
    if (cat.restricted != null && typeof cat.restricted !== 'boolean') errors.push(`${where}: restricted deve ser booleano`);
    if (!Array.isArray(cat.tools) || !cat.tools.length) errors.push(`${where}: sem ferramentas`);
  }

  for (const tool of tools) {
    const where = `ferramenta ${tool.slug || '(sem slug)'}`;
    if (!SLUG_RE.test(tool.slug || '')) errors.push(`${where}: slug inválido (use kebab-case)`);
    if (seenSlug.has(tool.slug)) errors.push(`${where}: slug duplicado`);
    seenSlug.add(tool.slug);
    checkString(errors, where, tool.name, 2, 50);
    checkString(errors, where, tool.summary, 12, 160);
    if (!MODES[tool.mode]) errors.push(`${where}: mode inválido "${tool.mode}"`);
    if (!Array.isArray(tool.phases) || !tool.phases.length) {
      errors.push(`${where}: informe ao menos uma fase`);
    } else {
      for (const p of tool.phases) if (!(p in PHASES)) errors.push(`${where}: fase desconhecida "${p}"`);
    }
    if (!Array.isArray(tool.platforms) || !tool.platforms.length) {
      errors.push(`${where}: informe ao menos uma plataforma`);
    } else {
      for (const p of tool.platforms) if (!PLATFORMS.includes(p)) errors.push(`${where}: plataforma inválida "${p}"`);
    }
    if (typeof tool.url !== 'string' || !URL_RE.test(tool.url)) errors.push(`${where}: url oficial inválida`);
    if (tool.local != null && (typeof tool.local !== 'string' || !LOCAL_RE.test(tool.local))) {
      errors.push(`${where}: local inválido "${tool.local}"`);
    }
    if (!Array.isArray(tool.tags) || !tool.tags.length) errors.push(`${where}: informe tags`);
    else for (const t of tool.tags) if (typeof t !== 'string' || t !== t.toLowerCase()) errors.push(`${where}: tag deve ser minúscula ("${t}")`);
    if (tool.mode === 'cli') checkString(errors, where, tool.install, 2, 160);
    if (tool.install != null && typeof tool.install !== 'string') errors.push(`${where}: install deve ser texto`);
    if (!Array.isArray(tool.cheatsheet) || !tool.cheatsheet.length) {
      errors.push(`${where}: cheatsheet vazio`);
    } else {
      tool.cheatsheet.forEach((c, i) => {
        checkString(errors, `${where} cheatsheet[${i}]`, c.title, 3, 80);
        checkString(errors, `${where} cheatsheet[${i}]`, c.cmd, 2, 400);
      });
    }
  }

  return errors;
}

export function catalogStats({ categories, tools }) {
  const byPhase = {};
  for (const p of Object.keys(PHASES)) byPhase[p] = tools.filter((t) => t.phases.includes(p)).length;
  const byCategory = {};
  for (const c of categories) byCategory[c.id] = (c.tools || []).length;
  return {
    categories: categories.length,
    tools: tools.length,
    restricted: categories.filter((c) => c.restricted).reduce((n, c) => n + (c.tools || []).length, 0),
    byPhase,
    byCategory
  };
}
