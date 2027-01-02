// Servidor do chat do AlmayerWiki, no Cloudflare Workers (plano gratuito).
//   /chat       WebSocket da sala única, guardada num Durable Object
//   /tinab...   repasse ao Tinab, que não libera CORS: só publica ou lê uma consulta
// Só a página do site é atendida. Fora do navegador o cabeçalho Origin pode ser
// forjado, por isso os limites por IP valem sempre. Do IP fica só um hash com sal.
import { DurableObject } from 'cloudflare:workers';

const TINAB = 'https://tinab.tech/api/v1/ask';
const DAY = 86400000;
const KEEP_MSGS = 200, KEEP_MS = 30 * DAY, BAN_MS = 7 * DAY;
const MAX_TEXT = 500, MAX_ROSA = 800, MAX_ONLINE = 200, MAX_PER_IP = 6;
const TINAB_PER_IP_HOUR = 3, TINAB_PER_DAY = 40;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const cors = { 'Access-Control-Allow-Origin': env.SITE_ORIGIN, 'Vary': 'Origin', 'Cache-Control': 'no-store' };
    const json = (status, obj) => Response.json(obj, { status, headers: cors });
    if (origin !== env.SITE_ORIGIN) return json(403, { error: 'só a página do AlmayerWiki pode usar este servidor', not_sent: true });
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
    }
    const path = new URL(request.url).pathname;
    const room = env.ROOM.get(env.ROOM.idFromName('sala'));
    const ip = request.headers.get('CF-Connecting-IP') || '?';

    if (path === '/chat') return request.headers.get('Upgrade') === 'websocket' ? room.fetch(request) : json(426, { error: 'use WebSocket' });
    if (path === '/tinab' && request.method === 'GET') return json(200, { tinab: true });

    const ids = /^\/tinab\/ask\/(\d{1,15}(?:,\d{1,15}){0,2})$/.exec(path);
    let url, init = { headers: { 'User-Agent': 'almayer-chat/1.0' }, redirect: 'manual', signal: AbortSignal.timeout(28000) };
    if (request.method === 'GET' && ids) {
      if (!await room.quota(ip, 'read')) return json(429, { error: 'limite de leituras', quota: true });
      url = `${env.TINAB_URL || TINAB}/${ids[1]}?wait=20`;
    } else if (request.method === 'POST' && path === '/tinab/ask') {
      const body = question(await request.text());
      if (!body) return json(400, { error: 'consulta inválida', not_sent: true });
      if (!await room.quota(ip, 'ask')) return json(429, { error: 'limite de consultas do site', quota: true, not_sent: true });
      url = env.TINAB_URL || TINAB;
      init = { ...init, method: 'POST', body, headers: { ...init.headers, 'Content-Type': 'application/json' } };
    } else return json(404, { error: 'rota desconhecida', not_sent: true });
    try {
      const r = await fetch(url, init);
      return new Response(await r.text(), { status: r.status >= 300 && r.status < 400 ? 502 : r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
    } catch { return json(504, { error: 'o Tinab não respondeu' }); }
  },
};

// Só repassa os campos conhecidos, no tamanho que o Tinab aceita.
function question(raw) {
  let j; try { j = JSON.parse(raw); } catch { return null; }
  const str = (v, max) => typeof v === 'string' && v.trim() && v.length <= max;
  const ok = (c) => c && str(c.claim, 185) && str(c.why, 4000);
  const pick = (c) => ({ claim: c.claim, why: c.why });
  if (!j || !str(j.name, 40)) return null;
  if (Array.isArray(j.claims)) return j.claims.length > 1 && j.claims.length <= 3 && j.claims.every(ok) ? JSON.stringify({ name: j.name, claims: j.claims.map(pick) }) : null;
  return ok(j) ? JSON.stringify({ name: j.name, ...pick(j) }) : null;
}

const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
// tira controles e marcas que invertem a direção do texto
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, max);
const nameKey = (n) => n.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
const RESERVED = /^(rosa|sistema|admin|administrador|moderador|tinab)$/;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.hits = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS msgs (id TEXT PRIMARY KEY, ts INTEGER, uid TEXT, body TEXT, votes TEXT);
      CREATE INDEX IF NOT EXISTS msgs_ts ON msgs (ts);
      CREATE TABLE IF NOT EXISTS names (k TEXT PRIMARY KEY, uid TEXT, seen INTEGER);
      CREATE TABLE IF NOT EXISTS bans (k TEXT PRIMARY KEY, until INTEGER);
      CREATE TABLE IF NOT EXISTS asks (ts INTEGER, ip TEXT);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);`);
    this.sql.exec('INSERT OR IGNORE INTO meta VALUES (?, ?)', 'salt', crypto.randomUUID());
    this.salt = this.sql.exec("SELECT v FROM meta WHERE k = 'salt'").one().v;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  // até max eventos por janela; na memória, porque sala parada não tem o que limitar
  hit(key, max, ms) {
    const now = Date.now(), list = (this.hits.get(key) || []).filter((t) => t > now - ms);
    const ok = list.length < max;
    if (ok) list.push(now);
    if (this.hits.size > 5000) this.hits.clear();
    this.hits.set(key, list);
    return ok;
  }

  async quota(ip, kind) {
    const h = await hex(this.salt + ip), now = Date.now();
    if (kind === 'read') return this.hit('r' + h, 120, 3600000);
    this.sql.exec('DELETE FROM asks WHERE ts < ?', now - DAY);
    const n = this.sql.exec('SELECT COUNT(*) AS d, COALESCE(SUM(ip = ? AND ts > ?), 0) AS h FROM asks', h, now - 3600000).one();
    if (n.d >= TINAB_PER_DAY || n.h >= TINAB_PER_IP_HOUR || this.banned(h)) return false;
    this.sql.exec('INSERT INTO asks VALUES (?, ?)', now, h);
    await this.wake();
    return true;
  }

  banned(...keys) {
    return keys.some((k) => this.sql.exec('SELECT 1 FROM bans WHERE k = ? AND until > ?', k, Date.now()).toArray().length);
  }

  async wake() { if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + DAY); }
  prune() {
    const now = Date.now();
    this.sql.exec('DELETE FROM msgs WHERE ts < ?', now - KEEP_MS);
    this.sql.exec('DELETE FROM msgs WHERE id IN (SELECT id FROM msgs ORDER BY ts DESC LIMIT -1 OFFSET ?)', KEEP_MSGS);
    this.sql.exec('DELETE FROM names WHERE seen < ?', now - KEEP_MS);
    this.sql.exec('DELETE FROM bans WHERE until < ?', now);
    this.sql.exec('DELETE FROM asks WHERE ts < ?', now - DAY);
  }
  async alarm() {
    this.prune();
    if (this.sql.exec('SELECT (SELECT COUNT(*) FROM msgs) + (SELECT COUNT(*) FROM names) + (SELECT COUNT(*) FROM bans) + (SELECT COUNT(*) FROM asks) AS n').one().n) await this.wake();
  }

  async fetch(request) {
    const ip = await hex(this.salt + (request.headers.get('CF-Connecting-IP') || '?'));
    const all = this.ctx.getWebSockets();
    if (this.banned(ip)) return new Response('bloqueado', { status: 403 });
    if (all.length >= MAX_ONLINE || this.ctx.getWebSockets(ip).length >= MAX_PER_IP || !this.hit('c' + ip, 30, 60000)) return new Response('cheio', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [ip]);
    server.serializeAttachment({ ip });
    return new Response(null, { status: 101, webSocket: client });
  }

  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch {} }
  all(obj) { const s = JSON.stringify(obj); for (const ws of this.ctx.getWebSockets()) if (ws.deserializeAttachment()?.uid) try { ws.send(s); } catch {} }
  online(except) { this.all({ t: 'online', n: new Set(this.ctx.getWebSockets().filter((w) => w !== except).map((w) => w.deserializeAttachment()?.uid).filter(Boolean)).size }); }
  view(row) { return { id: row.id, ts: row.ts, ...JSON.parse(row.body), upvotes: JSON.parse(row.votes) }; }

  async webSocketMessage(ws, raw) {
    const me = ws.deserializeAttachment() || {};
    const err = (code, text) => this.send(ws, { t: 'err', code, text });
    if (typeof raw !== 'string' || raw.length > 4000) return err('big', 'Mensagem grande demais.');
    if (!this.hit('f' + me.ip, 40, 10000)) return err('slow', 'Calma, marine: muitas ações seguidas.');
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') return this.hello(ws, me, d, err);
    if (!me.uid) return err('hello', 'Entre com um perfil primeiro.');

    if (d.t === 'say') {
      const text = clean(d.text, d.rosa ? MAX_ROSA : MAX_TEXT);
      if (!text) return;
      if (!this.hit('s' + me.uid, 6, 10000) || !this.hit('s' + me.ip, 12, 10000)) return err('slow', 'Calma, marine: espere alguns segundos.');
      if (!this.hit('d' + me.uid + text, 1, 30000)) return err('dup', 'Você acabou de mandar essa mensagem.');
      const body = d.rosa ? { userId: 'rosa', name: 'ROSA', color: '#ff79c6', text, isRosa: true, via: me.name }
        : { userId: me.uid, name: me.name, color: me.color, text, rank: me.rank };
      const row = { id: 'm_' + crypto.randomUUID().replaceAll('-', ''), ts: Date.now(), body: JSON.stringify(body), votes: '[]' };
      this.sql.exec('INSERT INTO msgs VALUES (?, ?, ?, ?, ?)', row.id, row.ts, me.uid, row.body, row.votes);
      this.sql.exec('UPDATE names SET seen = ? WHERE uid = ?', row.ts, me.uid);
      this.prune();
      await this.wake();
      return this.all({ t: 'msg', m: this.view(row) });
    }
    if (d.t === 'forget') {   // excluir o perfil apaga o que a pessoa deixou aqui
      this.drop(this.sql.exec('SELECT id FROM msgs WHERE uid = ?', me.uid).toArray());
      this.sql.exec('DELETE FROM names WHERE uid = ?', me.uid);
      for (const r of this.sql.exec('SELECT id, votes FROM msgs WHERE votes LIKE ?', `%${me.uid}%`).toArray()) this.setVotes(r.id, JSON.parse(r.votes).filter((u) => u !== me.uid));
      return ws.close(1000, 'perfil excluído');
    }
    if (d.t === 'admin') {
      if (!this.hit('a' + me.ip, 5, 600000)) return err('admin', 'Muitas tentativas. Espere dez minutos.');
      if (!this.env.ADMIN_KEY || await hex(String(d.key)) !== await hex(this.env.ADMIN_KEY)) return err('admin', 'Chave de moderação errada.');
      ws.serializeAttachment({ ...me, admin: true });
      return this.send(ws, { t: 'admin' });
    }

    const row = this.sql.exec('SELECT * FROM msgs WHERE id = ?', String(d.id)).toArray()[0];
    if (!row) return;
    if (d.t === 'vote') {
      const v = JSON.parse(row.votes), had = v.includes(me.uid);
      return this.setVotes(row.id, had ? v.filter((u) => u !== me.uid) : [...v, me.uid]);
    }
    if (d.t === 'del' && (row.uid === me.uid || me.admin)) return this.drop([row]);
    if (d.t === 'ban' && me.admin && row.uid !== me.uid) {
      const until = Date.now() + BAN_MS, keys = new Set([row.uid]);
      const socks = this.ctx.getWebSockets().filter((w) => w.deserializeAttachment()?.uid === row.uid);
      for (const w of socks) keys.add(w.deserializeAttachment().ip);
      for (const k of keys) this.sql.exec('INSERT OR REPLACE INTO bans VALUES (?, ?)', k, until);
      this.drop(this.sql.exec('SELECT id FROM msgs WHERE uid = ?', row.uid).toArray());
      for (const w of socks) w.close(4003, 'bloqueado');
    }
  }

  async hello(ws, me, d, err) {
    if (typeof d.key !== 'string' || !/^[0-9a-f]{32,64}$/.test(d.key)) return err('hello', 'Perfil inválido.');
    // o id público sai do segredo: conhecer o id de alguém não deixa falar por essa pessoa
    const uid = 'u_' + (await hex('uid:' + d.key)).slice(0, 20);
    if (this.banned(uid, me.ip)) return ws.close(4003, 'bloqueado');
    const name = clean(d.name, 20).normalize('NFC'), k = nameKey(name), now = Date.now();
    if (name.length < 3 || k.length < 2 || !/^[\p{Script=Latin}\p{N} ._-]+$/u.test(name)) return err('name', 'Use um nome de 3 a 20 letras ou números.');
    if (RESERVED.test(k)) return err('name', 'Esse nome é reservado. Escolha outro.');
    const owner = this.sql.exec('SELECT uid FROM names WHERE k = ? AND seen > ?', k, now - KEEP_MS).toArray()[0];
    if (owner && owner.uid !== uid) return err('name', 'Esse nome já é de outra pessoa. Escolha outro.');
    if (!owner && !this.hit('n' + me.ip, 10, 3600000)) return err('name', 'Muitas trocas de nome. Espere um pouco.');
    this.sql.exec('DELETE FROM names WHERE uid = ? OR k = ?', uid, k);
    this.sql.exec('INSERT INTO names VALUES (?, ?, ?)', k, uid, now);
    await this.wake();
    const r = d.rank && typeof d.rank === 'object' ? d.rank : null, part = (v, n) => clean(v, n).replace(/[<>&"']/g, '');
    const rank = r && r.abbr ? { abbr: part(r.abbr, 8), usmc: part(r.usmc, 60), grade: part(r.grade, 10), role: part(r.role, 80) } : null;
    ws.serializeAttachment({ ip: me.ip, admin: me.uid === uid && !!me.admin, uid, name, color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#50fa7b', rank });
    const rows = this.sql.exec('SELECT * FROM msgs WHERE ts > ? ORDER BY ts DESC LIMIT ?', now - KEEP_MS, KEEP_MSGS).toArray();
    this.send(ws, { t: 'welcome', uid, msgs: rows.map((x) => this.view(x)) });
    this.online();
  }

  setVotes(id, v) { this.sql.exec('UPDATE msgs SET votes = ? WHERE id = ?', JSON.stringify(v), id); this.all({ t: 'vote', id, upvotes: v }); }
  drop(rows) {
    if (!rows.length) return;
    for (const r of rows) this.sql.exec('DELETE FROM msgs WHERE id = ?', r.id);
    this.all({ t: 'del', ids: rows.map((r) => r.id) });
  }
  webSocketClose(ws) { try { ws.close(); } catch {} this.online(ws); }
  webSocketError(ws) { this.online(ws); }
}
