// Leitor do mural de códigos, rodado pelo GitHub Actions (.github/workflows/codigos.yml).
// Lê o feed público de anúncios que a Deca publica na Steam e grava codigos.json na branch
// codigos-data, que a página lê. Só copia códigos escritos nos anúncios: não gera nem testa nenhum.
// O feed é conteúdo externo: daqui só saem texto puro e campos validados, nunca HTML.
import { pathToFileURL } from 'node:url';

export const FEED = 'https://store.steampowered.com/feeds/news/app/200210/';
const POST = /^https:\/\/store\.steampowered\.com\/news\/app\/200210\/view\/\d{1,25}$/;
const MAX_BYTES = 5e6, DAY = 864e5;
const NO_EXPIRY_DAYS = 60; // código sem validade informada sai do mural depois disso

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
function decode(s) {
  return s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(\w{2,8}));/gi, (m, d, h, n) => {
    if (n) return ENT[n.toLowerCase()] ?? m;
    const c = d ? Number(d) : parseInt(h, 16);
    return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ' ';
  });
}
function field(item, tag) {
  const m = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>').exec(item);
  if (!m) return '';
  const c = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(m[1]);
  return c ? c[1] : decode(m[1]);
}
const clean = (s, n) => s.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, n);
// HTML do anúncio → linhas de texto puro.
function lines(html) {
  return decode(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<(?:br|\/?(?:p|div|li|ul|ol|h\d|tr|table))\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''))
    .split('\n').map((l) => clean(l, 2000)).filter(Boolean);
}

export function parseFeed(xml) {
  const posts = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 100).map(([, it]) => ({
    title: clean(decode(field(it, 'title')), 140), url: field(it, 'link').trim().split('?')[0], at: Date.parse(field(it, 'pubDate')), lines: lines(field(it, 'description')),
  })).filter((p) => p.title && POST.test(p.url) && p.at > 0);
  // Feed vazio ou com outro formato é falha de leitura, e não "nenhum código".
  if (!posts.length) throw new Error('o feed veio sem anúncios reconhecíveis');
  return posts;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
// Data de validade (AAAA-MM-DD) escrita no texto, ou null.
export function expiry(text, at) {
  const m = /\b(?:until|till|expir\w*|valid|ends?|through|before|by)\b([\s\S]{0,60})/i.exec(text);
  if (!m) return null;
  let y, mo, d, x;
  if ((x = /\b(20\d\d)-(\d\d)-(\d\d)\b/.exec(m[1]))) [y, mo, d] = [+x[1], +x[2], +x[3]];
  else if ((x = new RegExp('\\b' + MON + '\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d\\d))?', 'i').exec(m[1]))) [y, mo, d] = [+x[3], MONTHS.indexOf(x[1].toLowerCase()) + 1, +x[2]];
  else if ((x = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MON + '(?:,?\\s+(20\\d\\d))?', 'i').exec(m[1]))) [y, mo, d] = [+x[3], MONTHS.indexOf(x[2].toLowerCase()) + 1, +x[1]];
  else return null;
  if (!y) { // sem ano: o primeiro dia assim a partir do anúncio
    y = new Date(at).getUTCFullYear();
    if (Date.UTC(y, mo - 1, d) < at - DAY) y++;
  }
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
}

// Código de criador dá comissão em compra, e não é código de resgate.
const OTHER = /\b(creator|referral|discount|coupon|source|error|qr|zip|cheat)[\s-]+codes?\b/i;
const TOPIC = /\b(?:redeem\w*|promo(?:tional)?|gift|bonus|free)\b/i;
const NOT_CODE = /^(?:COMING|SOON|BELOW|ABOVE|HERE|EXPIRED|INSIDE|WILL|THIS|THAT|YOUR|FROM|WITH|ONLY|FREE|REWARDS?|CODES?|TBA)$/;
const CODE = /\bcodes?\b(\s*(?::|=|\bis\b)\s*|\s+)(["“'‘`]?)([A-Z0-9](?:[A-Z0-9-]{2,22})[A-Z0-9])(?![A-Za-z0-9-])(\s+[A-Z]{2,}\b)?/gi;

export function extract(posts) {
  const codes = [], mentions = [], seen = new Set();
  for (const p of posts) {
    let found = false, cited = false;
    p.lines.forEach((line, i) => {
      if (!/\bcodes?\b/i.test(line) || OTHER.test(line) || !TOPIC.test(line)) return;
      cited = true;
      for (const m of line.matchAll(CODE)) {
        const [, sep, quote, code, shout] = m;
        if (code !== code.toUpperCase() || NOT_CODE.test(code)) continue;
        // Sem número, só vale o que o texto destaca como código; frase em maiúsculas não conta.
        if (!/\d/.test(code) && (!/[A-Z]/.test(code) || !(quote || /\S/.test(sep)) || (shout && !quote))) continue;
        found = true;
        if (seen.has(code)) continue;
        seen.add(code);
        const near = line.slice(m.index) + ' ' + (p.lines[i + 1] && !/\bcode\b/i.test(p.lines[i + 1]) ? p.lines[i + 1] : '');
        const r = /\b(?:for|to (?:get|receive|claim|unlock)|and (?:get|receive))\s+([^.!?\n]{3,120})/i.exec(line.slice(m.index + m[0].length - (shout || '').length));
        const reward = r ? clean(r[1].replace(/[\s,(]*\b(?:until|till|before|by|valid|expir\w*|through)\b.*$/i, ''), 120) : '';
        codes.push({ code, reward: reward || null, expires: expiry(near, p.at), title: p.title, url: p.url, at: p.at });
      }
    });
    if (cited && !found) mentions.push({ title: p.title, url: p.url, at: p.at });
  }
  return { codes, mentions };
}

// A validade vai até o fim do dia em qualquer fuso das Américas.
export function active(c, now) {
  return c.expires ? now < Date.parse(c.expires) + 1.5 * DAY : now - c.at < NO_EXPIRY_DAYS * DAY;
}

export function update(old, xml, now) {
  const posts = parseFeed(xml), { codes, mentions } = extract(posts);
  const inFeed = new Set(posts.map((p) => p.url)), have = new Set(codes.map((c) => c.code));
  // O feed só traz os anúncios recentes: código ainda válido de anúncio que já saiu dele continua.
  const kept = (old?.codes || []).filter((c) => !inFeed.has(c.url) && !have.has(c.code));
  const last = posts.reduce((a, b) => (b.at > a.at ? b : a));
  return {
    v: 1, checkedAt: now, failedAt: null, posts: posts.length, latest: { title: last.title, url: last.url, at: last.at },
    codes: codes.concat(kept).filter((c) => active(c, now)).sort((a, b) => b.at - a.at).slice(0, 50),
    mentions: mentions.filter((m) => now - m.at < NO_EXPIRY_DAYS * DAY).slice(0, 10),
  };
}
// Falhou: a última lista boa fica como está, e a página avisa.
export const failed = (old, now) => ({ ...(old || { v: 1, checkedAt: null, posts: 0, latest: null, codes: [], mentions: [] }), failedAt: now });

export async function download(fetchFn = fetch) {
  const r = await fetchFn(FEED, { headers: { accept: 'application/rss+xml, application/xml', 'user-agent': 'mural-codigos/1.0' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('a fonte respondeu HTTP ' + r.status);
  if (new URL(r.url || FEED).hostname !== 'store.steampowered.com') throw new Error('a fonte redirecionou para outro site');
  const xml = await r.text();
  if (xml.length > MAX_BYTES) throw new Error('resposta grande demais');
  return xml;
}

async function main() {
  if (process.argv.includes('--conferir')) { // lê a fonte real e mostra o resultado, sem gravar
    console.log(JSON.stringify(update(null, await download(), Date.now()), null, 2));
    return;
  }
  const { GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
  const gh = async (path, method = 'GET', body) => {
    const r = await fetch('https://api.github.com/repos/' + GITHUB_REPOSITORY + path, { method,
      headers: { authorization: 'Bearer ' + GITHUB_TOKEN, accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body) });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error('GitHub ' + method + ' ' + path + ': ' + r.status);
    return r.json();
  };
  const ref = await gh('/git/ref/heads/codigos-data');
  const entry = ref && (await gh('/git/trees/' + ref.object.sha)).tree.find((t) => t.path === 'codigos.json');
  const old = entry ? JSON.parse(Buffer.from((await gh('/git/blobs/' + entry.sha)).content, 'base64').toString()) : null;
  let state;
  try { state = update(old, await download(), Date.now()); } catch (e) {
    console.log('::warning::Leitura falhou, lista anterior mantida: ' + clean(String(e.message), 200));
    state = failed(old, Date.now());
  }
  const tree = await gh('/git/trees', 'POST', { tree: [{ path: 'codigos.json', mode: '100644', type: 'blob', content: JSON.stringify(state) }] });
  const commit = await gh('/git/commits', 'POST', { message: 'codigos: atualiza o mural', tree: tree.sha, parents: ref ? [ref.object.sha] : [] });
  if (ref) await gh('/git/refs/heads/codigos-data', 'PATCH', { sha: commit.sha });
  else await gh('/git/refs', 'POST', { ref: 'refs/heads/codigos-data', sha: commit.sha });
  console.log('Gravado. Códigos válidos: ' + state.codes.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
