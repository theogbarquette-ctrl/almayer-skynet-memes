// Testes da liberação por doação, sem rede: node tests/jr-donation.test.mjs
import assert from 'node:assert/strict';
import { WALLET, createOrder, hashField, readPart, sign, stats, unsign, verifyOrder } from '../netlify/lib/jr-core.mjs';
import { fakeNet, fakeStore } from './jr-fakes.mjs';

const SECRET = 's'.repeat(40);
const SIG = (c) => c.repeat(88);
const code = (c) => (e) => e.code === c;
async function setup() {
  const store = fakeStore(), net = fakeNet(WALLET);
  await store.setJSON('manifest', { name: 'x.rar', size: 2, sha256: 'abc', parts: 1 });
  await store.setJSON('file/abc/0', 'PARTE');
  const ctx = { store, net, secret: SECRET, fetch: net.fetch, t: 1.8e12, now: () => ctx.t };
  return ctx;
}
const lam = (o) => unsign(SECRET, o.order, 'order').l;

const tests = {
  async 'fechado sem arquivo ou sem segredo'() {
    const c = await setup();
    await assert.rejects(createOrder({ ...c, secret: undefined }), code('closed'));
    c.store.m.delete('manifest');
    await assert.rejects(createOrder(c), code('closed'));
    assert.equal((await stats(c)).open, false);
  },
  async 'valor de 2 dólares, único por pedido'() {
    const c = await setup(), seen = new Set();
    for (let i = 0; i < 50; i++) {
      const l = lam(await createOrder(c)); seen.add(l);
      assert.ok(l >= 10_000_000 && l < 10_200_000);
    }
    assert.equal(seen.size, 50);
  },
  async 'cotações divergentes recusam o pedido'() {
    const c = await setup(); c.net.prices = ['200', '100'];
    await assert.rejects(createOrder(c), code('price'));
  },
  async 'pagamento certo libera, registra uma vez e permite baixar de novo'() {
    const c = await setup(), o = await createOrder(c);
    assert.equal((await verifyOrder(c, { order: o.order }, '1.2.3.4')).status, 'pending');
    c.net.pay(SIG('A'), lam(o), { at: c.t });
    const [v] = await Promise.all([0, 1, 2].map(() => verifyOrder(c, { order: o.order }, '1.2.3.4')));
    assert.equal(v.status, 'ok');
    assert.equal(await readPart(c, v.dl, '0'), 'PARTE');
    c.net.down = true;
    assert.equal((await verifyOrder(c, { order: o.order }, '9.9.9.9')).status, 'ok');
    assert.deepEqual(await stats(c), { open: true, total: 2, count: 1, goal: 1000, bar: 2, cycle: 1 });
    const dump = JSON.stringify([...c.store.m]);
    for (const raw of ['1.2.3.4', 'PAYER1', SIG('A')]) assert.ok(!dump.includes(raw), raw);
    assert.ok(dump.includes(hashField(SECRET, 'ip', '1.2.3.4')) && dump.includes(hashField(SECRET, 'user', 'PAYER1')));
  },
  async 'assinatura de outro doador não serve'() {
    const c = await setup(), a = await createOrder(c), b = await createOrder(c);
    c.net.pay(SIG('A'), lam(a), { at: c.t });
    assert.equal((await verifyOrder(c, { order: b.order, signature: SIG('A') })).status, 'pending');
  },
  async 'mesma transação não vale para dois pedidos'() {
    const c = await setup(), o = await createOrder(c);
    c.net.pay(SIG('A'), lam(o), { at: c.t });
    await verifyOrder(c, { order: o.order });
    const forged = sign(SECRET, { ...unsign(SECRET, o.order, 'order'), id: 'outro' });
    await assert.rejects(verifyOrder(c, { order: forged }), code('used'));
  },
  async 'recusa valor errado, destino errado, falha e transação antiga'() {
    for (const [d, x] of [[-1, {}], [1, {}], [0, { to: 'OUTRA' }], [0, { err: 'x' }], [0, { old: 1 }]]) {
      const c = await setup(), o = await createOrder(c);
      c.net.pay(SIG('A'), lam(o) + d, { at: x.old ? c.t - 3600e3 : c.t, ...x });
      for (const signature of ['', SIG('A')]) assert.equal((await verifyOrder(c, { order: o.order, signature })).status, 'pending');
    }
  },
  async 'tokens: adulterado, trocado e vencido'() {
    const c = await setup(), o = await createOrder(c);
    await assert.rejects(verifyOrder(c, { order: o.order.slice(0, -2) + 'xx' }), code('token'));
    await assert.rejects(verifyOrder(c, { order: null }), code('token'));
    await assert.rejects(readPart(c, o.order, '0'), code('token'));
    c.net.pay(SIG('A'), lam(o), { at: c.t });
    const v = await verifyOrder(c, { order: o.order });
    await assert.rejects(readPart(c, v.dl, '1'), code('part'));
    await assert.rejects(readPart(c, v.dl, '../0'), code('part'));
    c.t += 16 * 60e3;
    await assert.rejects(readPart(c, v.dl, '0'), code('expired'));
  },
  async 'rede fora do ar não perde o pagamento'() {
    const c = await setup(), o = await createOrder(c);
    c.net.pay(SIG('A'), lam(o), { at: c.t }); c.net.down = true;
    await assert.rejects(verifyOrder(c, { order: o.order }), code('rpc'));
    c.net.down = false;
    assert.equal((await verifyOrder(c, { order: o.order })).status, 'ok');
  },
  async 'barra reinicia em 1000 e mostra o ciclo'() {
    const c = await setup();
    for (let i = 0; i < 501; i++) await c.store.setJSON('ledger/r' + i + '.200', {});
    const s = await stats(c);
    assert.deepEqual([s.total, s.bar, s.cycle], [1002, 2, 2]);
  },
};
for (const [name, fn] of Object.entries(tests)) { await fn(); console.log('  ✓ ' + name); }
