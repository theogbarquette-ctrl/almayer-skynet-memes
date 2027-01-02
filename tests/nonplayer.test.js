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
    setTimeout: (fn, ms) => { if (ms === 8000) return 0; return setImmediate(() => { clock.now += ms; fn(); }); },
    setInterval: () => 1,
    document: { getElementById: (id) => els[id] || null },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
    navigator: {},
    fetch: (url, init) => { calls.push(init.method + ' ' + url); return fetchImpl(url, init); },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { np: ctx._NONPLAYER, lines, calls, clock, els, count: (t) => lines.filter((l) => l.includes(t)).length };
}
const reply = (status, obj) => Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(obj)) });
const tool = (data, isError) => reply(200, { jsonrpc: '2.0', id: 1, result: { isError: !!isError, content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data) }] } });
const down = () => Promise.reject(new TypeError('Failed to fetch'));
const signal = (n) => ({ title: 's' + n, body: 'b' });
const rpc = (init) => JSON.parse(init.body);
// servidor falso: responde ping e delega tools/call
const server = (onTool) => (u, i) => { const m = rpc(i); return m.method === 'ping' ? reply(200, { jsonrpc: '2.0', id: 1, result: {} }) : onTool(m.params.name, m.params.arguments); };
const SAVED = { np_route: '1' };

const tests = {
  'sem rota: 4 entregas na fila geram 1 detecção, não 20': async () => {
    const t = load(down);
    await Promise.all([1, 2, 3, 4].map((n) => t.np._deliverAllSerial(signal(n))));
    assert.strictEqual(t.count('detectando melhor rota'), 1);
    assert.strictEqual(t.els['np-status'].textContent, 'SEM ROTA');
  },
  'volta a testar depois da pausa e quando o usuário pede': async () => {
    let up = false;
    const t = load((u, i) => (up ? server()(u, i) : down()));
    assert.strictEqual(await t.np.detectRoute(), -1);
    up = true;
    assert.strictEqual(await t.np.detectRoute(), -1);
    t.clock.now += 31000;
    assert.strictEqual(await t.np.detectRoute(), 1);
    up = false; t.np.resetRoute(); await t.np.detectRoute();
    up = true; t.np.resetRoute();
    assert.strictEqual(await t.np.detectRoute(), 1);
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
  'run: run_id sai do texto e vai para finish_run': async () => {
    const seen = [];
    const t = load(server((name, args) => { seen.push([name, args]); return tool(name === 'start_run' ? 'Run `r_abc1` started.' : 'ok'); }), Object.assign({ np_forms: '["run"]' }, SAVED));
    const res = await t.np._deliverAll(signal(1));
    assert.strictEqual(res[0].ok, true);
    assert.strictEqual(seen[1][1].run_id, 'r_abc1');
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
  'ping passa mas a escrita cai: repete uma vez só; com timeout, nenhuma': async () => {
    let n = 0;
    await load(server(() => { n++; return down(); }), SAVED).np.sendMessage('a');
    assert.strictEqual(n, 2);
    n = 0;
    await load(server(() => { n++; return Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })); }), SAVED).np.sendMessage('a');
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
