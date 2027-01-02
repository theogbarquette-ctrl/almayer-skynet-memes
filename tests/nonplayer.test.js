'use strict';
// Rotas da ponte Nonplayer: extrai _NONPLAYER do index.html vivo e roda com
// fetch/localStorage falsos e relógio controlado.
//   node tests/nonplayer.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const file = process.env.NP_INDEX || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const start = html.indexOf('var _NONPLAYER = (function() {');
const end = html.indexOf('\n})();', start) + 6;
assert(start > 0 && end > start, '_NONPLAYER não encontrado');
const src = html.slice(start, end);

function load(fetchImpl, store) {
  const lines = [];
  const clock = { now: 1e12 };
  class FakeDate extends Date { static now() { return clock.now; } }
  const els = { 'np-log': { textContent: '', insertAdjacentHTML: (_, t) => lines.push(t.trim()) }, 'np-status': { style: {} } };
  const ls = Object.assign({ np_token: 't' }, store);
  const calls = [];
  const ctx = {
    console, Promise, JSON, Math, Object, AbortController, URL, clearTimeout, clearInterval,
    Date: FakeDate,
    // esperas longas passam na hora, avançando o relógio; timeouts de rede não disparam
    setTimeout: (fn, ms) => { if (ms >= 8000) return 0; return setImmediate(() => { clock.now += ms; fn(); }); },
    setInterval: () => 1,
    document: { getElementById: (id) => els[id] || null },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
    navigator: {},
    location: { origin: 'https://site' },
    addEventListener: () => {},
    postMessage: () => {},
    fetch: (url, init) => { calls.push(init.method + ' ' + url); return fetchImpl(url, init); },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { np: ctx._NONPLAYER, ls, lines, calls, clock, els, count: (t) => lines.filter((l) => l.includes(t)).length };
}
const reply = (status, obj) => Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(obj)) });
const tool = (data, isError) => reply(200, { jsonrpc: '2.0', id: 1, result: { isError: !!isError, content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data) }] } });
const down = () => Promise.reject(new TypeError('Failed to fetch'));
const signal = (n) => ({ title: 's' + n, body: 'b' });
const rpc = (init) => JSON.parse(init.body);
// servidor falso: responde ping e delega tools/call
const server = (onTool) => (u, i) => { const m = rpc(i); return m.method === 'ping' ? reply(200, { jsonrpc: '2.0', id: 1, result: {} }) : onTool(m.params.name, m.params.arguments); };
const SAVED = { np_route: 'local:8765' };

const tests = {
  'sem rota: nada se perde, e a fila não repete a detecção a cada volta': async () => {
    const t = load(down);
    [1, 2, 3, 4].forEach((n) => t.np.enqueue(signal(n)));
    for (let i = 0; i < 5; i++) await t.np._qTick();
    assert.strictEqual(t.np._qLoad().length, 4);
    assert.strictEqual(t.count('detectando melhor rota'), 1);
    assert.strictEqual(t.els['np-status'].textContent, 'SEM ROTA');
  },
  'a fila sobrevive a recarregar a página e é entregue quando a rota volta': async () => {
    const a = load(down);
    a.np.enqueue(signal(1)); await a.np._qTick();
    const seen = [];
    const b = load(server((n) => { seen.push(n); return tool('Run `r_1` ok'); }), a.ls);
    await b.np.queueRetry();
    assert.strictEqual(b.np._qLoad().length, 0);
    assert.deepStrictEqual(seen, ['write_record', 'publish_document', 'log_activity', 'send_message', 'write_record', 'start_run', 'finish_run']);
  },
  'queda no meio: o que já saiu não sai de novo, e o documento mantém o caminho': async () => {
    const seen = []; let broken = true;
    const t = load(server((n, a) => { seen.push([n, a]); return broken && n === 'start_run' ? reply(503, { error: 'x', not_sent: true }) : tool('Run `r_1` ok'); }), SAVED);
    t.np.enqueue(signal(1)); await t.np._qTick();
    assert.deepStrictEqual(Array.from(t.np._qLoad()[0].todo), ['run']);
    broken = false; await t.np.queueRetry();
    assert.strictEqual(t.np._qLoad().length, 0);
    assert.strictEqual(seen.filter((s) => s[0] === 'send_message').length, 1);
    assert.strictEqual(seen.filter((s) => s[0] === 'publish_document').length, 1);
  },
  'mensagem com resposta perdida não é reenviada; as outras partes seguem': async () => {
    const seen = [];
    const t = load(server((n) => { seen.push(n); return n === 'send_message' ? down() : tool('Run `r_1` ok'); }), SAVED);
    t.np.enqueue(signal(1)); await t.np._qTick(); await t.np.queueRetry();
    assert.strictEqual(seen.filter((n) => n === 'send_message').length, 1);
    assert.strictEqual(t.np._qLoad().length, 0);
    assert.strictEqual(t.count('se perdeu'), 1);
  },
  'aba fechada durante o envio da mensagem: também não reenvia': async () => {
    const seen = [];
    const t = load(server((n) => { seen.push(n); return tool('ok'); }), Object.assign({ np_forms: '["message"]' }, SAVED));
    t.np.enqueue(signal(1));
    const q = JSON.parse(t.ls.np_queue); q[0].flight = 'message'; t.ls.np_queue = JSON.stringify(q);
    await t.np._qTick();
    assert.deepStrictEqual(seen, []);
    assert.strictEqual(t.np._qLoad().length, 0);
  },
  'mensagem que com certeza não chegou é reenviada': async () => {
    let n = 0;
    const t = load(server(() => (++n === 1 ? reply(503, { error: 'x', not_sent: true }) : tool('ok'))), Object.assign({ np_forms: '["message"]' }, SAVED));
    t.np.enqueue(signal(1)); await t.np._qTick();
    assert.strictEqual(t.np._qLoad().length, 1);
    await t.np.queueRetry();
    assert.strictEqual(n, 2); assert.strictEqual(t.np._qLoad().length, 0);
  },
  'chave recusada segura a fila até o usuário agir': async () => {
    let n = 0, good = false;
    const t = load(server(() => { n++; return good ? tool('ok') : reply(401, {}); }), Object.assign({ np_forms: '["message"]' }, SAVED));
    t.np.enqueue(signal(1));
    for (let i = 0; i < 4; i++) { await t.np._qTick(); t.clock.now += 3600000; }
    assert.strictEqual(n, 1); assert.strictEqual(t.np._qLoad().length, 1);
    good = true; await t.np.queueRetry();
    assert.strictEqual(t.np._qLoad().length, 0);
  },
  '429 segura a fila pelo tempo pedido, sem descartar': async () => {
    let n = 0;
    const t = load(server(() => (++n === 1 ? tool({ code: 'rate_limited', retry_after_seconds: 90 }, true) : tool('ok'))), Object.assign({ np_forms: '["message"]' }, SAVED));
    t.np.enqueue(signal(1)); await t.np._qTick();
    t.clock.now += 60000; await t.np._qTick();
    assert.strictEqual(n, 1);
    t.clock.now += 60000; await t.np._qTick();
    assert.strictEqual(n, 2); assert.strictEqual(t.np._qLoad().length, 0);
  },
  'parte recusada pelo Nonplayer para após 4 tentativas e fica visível': async () => {
    let n = 0;
    const t = load(server(() => { n++; return tool({ code: 'validation_failed', message: 'x' }, true); }), Object.assign({ np_forms: '["message"]' }, SAVED));
    t.np.enqueue(signal(1));
    for (let i = 0; i < 8; i++) { await t.np._qTick(); t.clock.now += 3600000; }
    assert.strictEqual(n, 4);
    assert.deepStrictEqual(Array.from(t.np._qLoad()[0].dead), ['message']);
  },
  'entregas respeitam 30s de intervalo': async () => {
    const t = load(server(() => tool('ok')), Object.assign({ np_forms: '["message"]' }, SAVED));
    t.np.enqueue(signal(1)); t.np.enqueue(signal(2));
    await t.np._qTick(); await t.np._qTick();
    assert.strictEqual(t.np._qLoad().length, 1);
    t.clock.now += 30001; await t.np._qTick();
    assert.strictEqual(t.np._qLoad().length, 0);
  },
  'volta a testar depois da pausa e quando o usuário pede': async () => {
    let up = false;
    const t = load((u, i) => (up ? server()(u, i) : down()));
    assert.strictEqual(await t.np.detectRoute(), -1);
    up = true;
    assert.strictEqual(await t.np.detectRoute(), -1);
    t.clock.now += 31000;
    assert.strictEqual(await t.np.detectRoute(), 2);
    up = false; t.np.resetRoute(); await t.np.detectRoute();
    up = true; t.np.resetRoute();
    assert.strictEqual(await t.np.detectRoute(), 2);
  },
  'página HTML com HTTP 200 não conta como rota nem como sucesso': async () => {
    const t = load(() => Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('<!doctype html>') }));
    assert.strictEqual(await t.np.detectRoute(), -1);
  },
  'post grava o documento e publica, com o agente em cada chamada': async () => {
    const seen = [];
    const t = load(server((name, args) => { seen.push([name, args]); return tool({ path: args.path }); }), SAVED);
    const r = await t.np.post('Olá, Mundo!', 'corpo');
    assert.strictEqual(r.ok, true);
    assert.deepStrictEqual(seen.map((s) => s[0]), ['write_record', 'publish_document']);
    assert(seen.every((s) => s[1].agent === 'rosa.almayer'));
    assert(/^documents\/ola-mundo-[a-z0-9]+$/.test(seen[0][1].path));
    assert.strictEqual(seen[0][1].path, seen[1][1].path);
  },
  'erro de ferramenta (HTTP 200 + isError) e API key inválida aparecem como falha': async () => {
    const t = load(server(() => tool({ code: 'validation_failed', message: 'falta title' }, true)), SAVED);
    const r = await t.np.record('a/b', 'c');
    assert.strictEqual(r.ok, false); assert.strictEqual(r.data.error, 'falta title');
    const k = load(server(() => reply(401, { error: 'invalid_token' })), SAVED);
    assert(/API key/.test((await k.np.ping()).data.error));
  },
  'rate_limited ativa a pausa com o tempo pedido': async () => {
    const t = load(server(() => tool({ code: 'rate_limited', message: 'x', retry_after_seconds: 90 }, true)), SAVED);
    assert.strictEqual((await t.np.sendMessage('a')).status, 429);
    assert(t.np._rlRemain() >= 90000);
  },
  'rota cai na chamada: documento repete uma vez, mensagem nenhuma': async () => {
    let n = 0;
    await load(server(() => { n++; return down(); }), SAVED).np.record('a/b', 'c');
    assert.strictEqual(n, 2);
    n = 0;
    await load(server(() => { n++; return down(); }), SAVED).np.sendMessage('a');
    assert.strictEqual(n, 1);
  },
};

(async () => {
  let failures = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('  ✓ ' + name); }
    catch (e) { failures++; console.log('  ✗ ' + name + ': ' + e.message); }
  }
  console.log('\n' + Object.keys(tests).length + ' teste(s), ' + failures + ' falha(s).');
  process.exit(failures ? 1 : 0);
})();
