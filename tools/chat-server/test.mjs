// Servidor do chat rodando de verdade (workerd, via miniflare), com um Tinab falso.
//   cd tools/chat-server && npm ci && npm test
import assert from 'node:assert/strict';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const SITE = 'https://site.test', got = [];
const fake = http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => { got.push(`${q.method} ${q.url} ${b}`); r.end('{"ok":1}'); }); });
await new Promise((ok) => fake.listen(0, '127.0.0.1', ok));
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true, scriptPath: fileURLToPath(new URL('worker.js', import.meta.url)), compatibilityDate: '2026-09-01',
  durableObjects: { ROOM: { className: 'Room', useSQLite: true } },
  bindings: { SITE_ORIGIN: SITE, ADMIN_KEY: 'chave-secreta', TINAB_URL: `http://127.0.0.1:${fake.address().port}/ask` },
}));
const call = (path, { method = 'GET', body, origin = SITE, ip = '1.1.1.1', headers = {} } = {}) =>
  mf.dispatchFetch('https://chat.test' + path, { method, body, headers: { ...(origin && { Origin: origin }), 'CF-Connecting-IP': ip, ...headers } });
const key = (c) => c.repeat(32);

async function join(k, name, ip = '1.1.1.1', extra = {}) {
  const r = await call('/chat', { ip, headers: { Upgrade: 'websocket' } });
  if (!r.webSocket) return { status: r.status };
  const ws = r.webSocket, log = [], c = { ws, log };
  ws.addEventListener('message', (e) => log.push(JSON.parse(e.data)));
  ws.addEventListener('close', (e) => { c.closed = e.code; });
  ws.accept();
  c.send = (o) => ws.send(JSON.stringify(o));
  c.wait = async (t, n = 1) => {
    for (let i = 0; i < 150; i++) { const l = log.filter((x) => x.t === t); if (l.length >= n) return l[n - 1]; await new Promise((ok) => setTimeout(ok, 20)); }
    throw new Error(`${name}: não chegou ${t} #${n}; veio ${JSON.stringify(log).slice(0, 400)}`);
  };
  c.send({ t: 'hello', key: k, name, color: '#112233', ...extra });
  return c;
}
const tick = (ms = 150) => new Promise((ok) => setTimeout(ok, ms));
let ana, bia;

const tests = {
  async 'só atende a página do site'() {
    for (const origin of [null, 'https://outro.test']) assert.equal((await call('/tinab', { origin })).status, 403);
    assert.equal((await call('/chat', { origin: 'https://outro.test', headers: { Upgrade: 'websocket' } })).status, 403);
    const r = await call('/tinab/ask', { method: 'OPTIONS' });
    assert.equal(r.status, 204); assert.equal(r.headers.get('Access-Control-Allow-Origin'), SITE);
  },
  async 'uma pessoa vê o que a outra escreve, e quem chega depois também'() {
    ana = await join(key('a'), 'Ana', '1.1.1.1', { rank: { abbr: 'PFC"<', usmc: 'x' } }); await ana.wait('welcome');
    bia = await join(key('b'), 'Bia', '2.2.2.2'); await bia.wait('welcome'); await ana.wait('online', 2);
    ana.send({ t: 'say', text: 'oi\u202e <b>' });
    const { m } = await bia.wait('msg');
    assert.equal(m.text, 'oi <b>'); assert.equal(m.name, 'Ana'); assert.equal(m.rank.abbr, 'PFC'); assert.match(m.id, /^m_[0-9a-f]{32}$/);
    const ceu = await join(key('c'), 'Ceu', '3.3.3.3'); assert.equal((await ceu.wait('welcome')).msgs[0].text, 'oi <b>'); ceu.ws.close();
  },
  async 'ninguém toma o nome nem a identidade de outra pessoa'() {
    for (const n of ['ANA', 'A.n-a', 'Rosa', 'r o s a', 'Sistema', 'Аna', '<img>', 'ab']) {
      const x = await join(key('d'), n, '4.4.4.' + n.length); assert.equal((await x.wait('err')).code, 'name', n); x.ws.close();
    }
    const u = (await bia.wait('msg')).m.userId, x = await join(u, 'Falsa', '4.4.5.1'); assert.equal((await x.wait('err')).code, 'hello'); x.ws.close();
  },
  async 'a fala da ROSA mostra quem a chamou'() {
    ana.send({ t: 'say', text: 'resposta', rosa: true });
    const { m } = await bia.wait('msg', 2); assert.equal(m.userId, 'rosa'); assert.equal(m.via, 'Ana'); assert(m.isRosa);
  },
  async 'votar alterna, e só o dono apaga'() {
    const id = (await bia.wait('msg')).m.id;
    bia.send({ t: 'vote', id }); assert.equal((await ana.wait('vote')).upvotes.length, 1);
    bia.send({ t: 'vote', id }); assert.equal((await ana.wait('vote', 2)).upvotes.length, 0);
    bia.send({ t: 'del', id }); await tick(); assert(!ana.log.some((x) => x.t === 'del'));
    ana.send({ t: 'del', id }); assert.deepEqual((await bia.wait('del')).ids, [id]);
  },
  async 'limita repetição e enxurrada'() {
    bia.send({ t: 'say', text: 'igual' }); bia.send({ t: 'say', text: 'igual' }); assert.equal((await bia.wait('err')).code, 'dup');
    for (let i = 0; i < 8; i++) bia.send({ t: 'say', text: 'n' + i });
    assert.equal((await bia.wait('err', 2)).code, 'slow');
    assert(bia.log.filter((x) => x.t === 'msg' && x.m.name === 'Bia').length <= 6);
    const many = []; for (let i = 0; i < 7; i++) many.push(await join(key('e'), 'Eva', '5.5.5.5'));
    assert.equal(many[6].status, 429); many.forEach((x) => x.ws?.close());
  },
  async 'moderação exige a chave, apaga e bloqueia'() {
    const id = bia.log.find((x) => x.t === 'msg' && x.m.name === 'Bia').m.id;
    ana.send({ t: 'ban', id }); ana.send({ t: 'admin', key: 'errada' }); assert.equal((await ana.wait('err')).code, 'admin');
    await tick(); assert(!bia.closed);
    ana.send({ t: 'admin', key: 'chave-secreta' }); await ana.wait('admin'); ana.send({ t: 'ban', id }); await ana.wait('del', 2); await tick();
    assert.equal(bia.closed, 4003); assert.equal((await join(key('f'), 'Outra', '2.2.2.2')).status, 403);
    const again = await join(key('b'), 'Bia', '9.9.9.9'); await tick(); assert.equal(again.closed, 4003);
  },
  async 'excluir o perfil apaga as mensagens e libera o nome'() {
    ana.send({ t: 'forget' }); await tick();
    const x = await join(key('1'), 'Ana', '6.6.6.6'), w = await x.wait('welcome'); assert.equal(w.msgs.length, 0); x.ws.close();
  },
  async 'Tinab: repassa só o formato certo, com limite por pessoa'() {
    const post = (b, ip = '7.7.7.7') => call('/tinab/ask', { method: 'POST', body: JSON.stringify(b), ip });
    for (const b of [{}, { name: 'R', claim: 'x' }, { name: 'R', claims: [{ claim: 'a', why: 'b' }] }, { name: 'R', claim: 'x'.repeat(186), why: 'w' }]) assert.equal((await post(b)).status, 400);
    for (const p of ['/tinab/ask/abc', '/tinab/items', '/tinab/ask/1/../../items']) assert.equal((await call(p)).status, 404);
    assert.equal(got.length, 0);
    for (let i = 0; i < 3; i++) assert.equal((await post({ name: 'R', claim: 'a', why: 'b', extra: 'fora' })).status, 200);
    const r = await post({ name: 'R', claim: 'a', why: 'b' }); assert.equal(r.status, 429); assert.equal((await r.json()).quota, true);
    assert.equal((await call('/tinab/ask/12,13')).status, 200);
    assert.equal(got[0], 'POST /ask {"name":"R","claim":"a","why":"b"}'); assert.equal(got.at(-1), 'GET /ask/12,13?wait=20 '); assert.equal(got.length, 4);
  },
};
let bad = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('  ✓ ' + name); } catch (e) { bad++; console.log('  ✗ ' + name + '\n    ' + (e.stack || e)); }
}
await mf.dispose(); fake.close();
console.log(bad ? bad + ' falha(s)' : `Chat: ${Object.keys(tests).length} testes ok`);
process.exit(bad ? 1 : 0);
