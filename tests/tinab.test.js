'use strict';
// Consulta da ROSA ao Tinab: extrai _TINAB do index.html vivo, com respostas
// simuladas (nada é publicado), e roda a ponte local contra um Tinab falso.
//   node tests/tinab.test.js
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
const { spawn } = require('child_process');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const src = html.slice(html.indexOf('var _TINAB = '), html.indexOf('// ═══ fim do núcleo TINAB'));
assert(src.length > 1000, '_TINAB não encontrado');

const clock = { now: 1e12 };
class FakeDate extends Date { static now() { return clock.now; } }
const ctx = { Date: FakeDate, setTimeout: (fn, ms) => setImmediate(() => { clock.now += ms; fn(); }), clearTimeout };
vm.createContext(ctx); vm.runInContext(src, ctx);
const T = ctx._TINAB;
const plain = (x) => JSON.parse(JSON.stringify(x));
const res = (status, body) => ({ status, text: typeof body === 'string' ? body : JSON.stringify(body) });
// rota falsa: devolve as respostas em ordem (a última se repete) e guarda os pedidos
const route = (...list) => { const f = (req) => { f.calls.push(req); return Promise.resolve(list.length > 1 ? list.shift() : list[0]); }; f.calls = []; return f; };
const PAGE = 'https://tinab.tech/explorer/claim/' + 'a'.repeat(64);
const claim = (n, x) => ({ id: 1, claim: 'c', signatures: n, of: 5, signed_by: [], quorum_reached: false, page: PAGE, ...x });
const sent = (read) => res(200, { read, link: 'https://tinab.tech/segredo' });

const tests = {
  'monta uma decisão ou até três alternativas'() {
    assert.deepEqual(plain(T.build(' ROSA ', ['A', '', ''], 'w')), { payload: { name: 'ROSA', claim: 'A', why: 'w' } });
    assert.deepEqual(plain(T.build('R', ['A', '', 'C'], 'w')).payload.claims, [{ claim: 'A', why: 'w' }, { claim: 'C', why: 'w' }]);
  },
  'recusa vazio, repetido, longo, links e dados pessoais'() {
    for (const [n, c, w] of [['R', [''], 'w'], ['', ['A'], 'w'], ['R', ['A'], ' '], ['R', ['A', 'A'], 'w'], ['R', ['x'.repeat(186)], 'w'], ['R', ['A'], 'x'.repeat(4001)],
      ['R', ['A'], 'veja https://x.y'], ['R', ['A'], 'site exemplo.com.br'], ['R', ['A'], 'fulano@empresa.local'], ['R', ['A'], 'ligue (11) 91234-5678'], ['R', ['A'], 'cpf 123.456.789-09']])
      assert(T.build(n, c, w).error, JSON.stringify([n, c, w]).slice(0, 80));
    assert(T.build('R', ['Usar node.js'], 'até 2026-12-31, custa 10.000 por mês').payload);
  },
  'a prévia mostra tudo o que vai no envio'() {
    const p = T.build('Nome', ['Alfa', 'Beta'], 'Contexto').payload, d = T.describe(p);
    for (const s of ['Nome', 'Alfa', 'Beta', 'Contexto']) assert(d.includes(s));
  },
  'lê as alternativas escritas no chat'() {
    assert.deepEqual(plain(T.parseChat('Rosa, tinab: ficar ou sair')), ['ficar', 'sair']);
    assert.deepEqual(plain(T.parseChat('o que é tinab?')), []);
  },
  async 'envia uma vez só e aceita apenas ids do endereço do Tinab'() {
    const ok = route(sent('https://tinab.tech/api/v1/ask/12,13?wait=50'));
    assert.deepEqual(plain(await T.send(ok, { a: 1 })), { ids: '12,13' });
    for (const read of ['https://mau.test/api/v1/ask/1', 'https://tinab.tech/api/v1/ask/1/../x', undefined]) assert.match((await T.send(route(sent(read)), {})).error, /Não reenvie/);
  },
  async 'falha de envio diz se algo pode ter sido publicado, sem repetir'() {
    for (const [r, re] of [[res(0, ''), /Não sei se o texto chegou/], [res(502, '<html>'), /Não sei se/], [res(503, { not_sent: true }), /Nada foi enviado/], [res(429, {}), /esperar/], [res(400, { hint: 'too long' }), /recusou.*too long/]]) {
      const f = route(r); assert.match((await T.send(f, {})).error, re); assert.equal(f.calls.length, 1);
    }
  },
  async 'não dá resultado enquanto os agentes leem'() {
    const f = route(res(200, { still_reading: true, claims: [claim(0)] }), res(0, ''), res(200, { still_reading: false, claims: [claim(6)] }));
    let waits = 0; const r = await T.read(f, '12', () => waits++);
    assert.equal(r.claims[0].signatures, 6); assert.equal(waits, 2); assert(f.calls.every((c) => c.ids === '12' && !c.body));
  },
  async 'a espera tem limite, e serviço fora do ar também'() {
    const t0 = clock.now;
    assert.match((await T.read(route(res(200, { still_reading: true, claims: [claim(0)] })), '1', () => {})).error, /5 minutos/);
    assert(clock.now - t0 < 310000);
    const off = route(res(502, '')); assert.match((await T.read(off, '1', () => {})).error, /fora do ar/); assert.equal(off.calls.length, 3);
    assert.match((await T.read(route(res(404, {})), '1', () => {})).error, /404/);
    assert.match((await T.read(route(res(200, '<html>')), '1', () => {})).error, /formato/);
  },
  'limpa o que vem de fora'() {
    const c = T.parseRead({ still_reading: false, claims: [claim('<b>', { page: 'javascript:alert(1)', signed_by: [{ name: 'a\u202eb', why: 'x'.repeat(9999) }, null] })] }).claims[0];
    assert.equal(c.page, ''); assert.equal(c.signatures, null); assert.equal(c.by[0].name, 'a b'); assert.equal(c.by[0].why.length, 600);
    assert.equal(T.parseRead({ still_reading: false, claims: [claim(1)] }).claims[0].page, PAGE);
  },
  'o resumo trata diferença pequena como empate'() {
    const s = (...n) => T.summary(n.map((x) => ({ signatures: x })));
    assert.match(s(7), /^7 dos dez/); assert.match(s(6, 4), /empate/); assert.match(s(2, 8), /alternativa 2 teve mais/); assert.match(s(0, 0), /Ninguém/); assert.match(s(null), /ilegível/);
  },
  async 'a ponte só atende o site e só fala com /ask'() {
    const got = [];
    const fake = http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => { got.push(q.method + ' ' + q.url + ' ' + b); r.end('{"ok":1}'); }); });
    await new Promise((ok) => fake.listen(0, '127.0.0.1', ok));
    const probe = http.createServer(); await new Promise((ok) => probe.listen(0, '127.0.0.1', ok));
    const port = probe.address().port; await new Promise((ok) => probe.close(ok));
    const py = spawn(process.platform === 'win32' ? 'python' : 'python3', [path.join(__dirname, '..', 'tools', 'nonplayer_bridge.py')],
      { env: { ...process.env, NP_PORT: port, TINAB_URL: `http://127.0.0.1:${fake.address().port}/ask`, no_proxy: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      await new Promise((ok, no) => { py.stdout.once('data', ok); py.once('error', no); py.once('exit', () => no(new Error('a ponte não abriu'))); });
      const call = (method, p, body, origin = 'https://theogbarquette-ctrl.github.io') => new Promise((ok, no) => {
        const q = http.request({ host: '127.0.0.1', port, method, path: p, headers: origin ? { Origin: origin } : {} }, (r) => { let b = ''; r.on('data', (d) => { b += d; }).on('end', () => ok([r.statusCode, b])); });
        q.on('error', no); q.end(body);
      });
      assert.deepEqual(await call('GET', '/tinab'), [200, '{"tinab": true}']);
      assert.equal((await call('POST', '/tinab/ask', '{"x":1}'))[0], 200);
      assert.equal((await call('GET', '/tinab/ask/12,13'))[0], 200);
      assert.equal((await call('POST', '/tinab/ask', '{}', 'https://outro.test'))[0], 403);
      assert.equal((await call('POST', '/tinab/ask', '{}', null))[0], 403);
      for (const p of ['/tinab/ask/1/../../items', '/tinab/ask/abc', '/tinab/items']) assert.equal((await call('GET', p))[0], 404);
      assert.deepEqual(got, ['POST /ask {"x":1}', 'GET /ask/12,13?wait=20 ']);
    } finally { py.removeAllListeners('exit'); py.kill(); fake.close(); }
  },
};
(async () => {
  let bad = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('  ✓ ' + name); } catch (e) { bad++; console.log('  ✗ ' + name + '\n    ' + (e.stack || e)); }
  }
  console.log(bad ? bad + ' falha(s)' : 'Tinab: ' + Object.keys(tests).length + ' testes ok');
  process.exit(bad ? 1 : 0);
})();
