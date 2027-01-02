// Testes da liberação por doação, sem rede: node tests/jr-donation.test.mjs
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, hkdfSync } from 'node:crypto';
import { SYSTEM, WALLET, decryptFile, emptyState, encryptFile, fileKey, hashField, readDonation, seal, unlockId } from '../tools/jr/core.mjs';
import { makeRpc, scan, solUsdAt } from '../tools/jr/scan.mjs';

const S = 'ab'.repeat(32), T = 1.8e12;
const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58 = (b) => { let n = BigInt('0x' + b.toString('hex')), o = ''; while (n) { o = A[Number(n % 58n)] + o; n /= 58n; } for (const x of b) { if (x) break; o = '1' + o; } return o; };
function donor() { const k = createECDH('prime256v1'); return { k, ref: b58(k.generateKeys().subarray(1, 33)) }; }
function open(d, box) {
  const key = Buffer.from(hkdfSync('sha256', d.k.computeSecret(Buffer.from(box.e, 'base64')), 'almayer-jr', 'seal', 32));
  const c = Buffer.from(box.c, 'base64');
  const x = createDecipheriv('aes-256-gcm', key, Buffer.from(box.i, 'base64')).setAuthTag(c.subarray(-16));
  return Buffer.concat([x.update(c.subarray(0, -16)), x.final()]);
}
function payment(lamports, ref, { err = null, to = WALLET } = {}) {
  const accounts = ref ? [0, 1, 2] : [0, 1];
  return { blockTime: T / 1000, meta: { err, preBalances: [9e9, 5, 0, 1], postBalances: [9e9 - lamports, 5 + lamports, 0, 1] },
    transaction: { message: { accountKeys: ['PAYER1', to, ref || 'X', SYSTEM], instructions: [{ programIdIndex: 3, accounts, data: '' }] } } };
}
function chain() {
  const list = [], txs = new Map();
  return { txs, add(sig, tx) { list.unshift({ signature: sig, err: tx?.meta.err ?? null }); txs.set(sig, tx); },
    async rpc(m, [p, o]) {
      if (m === 'getTransaction') return txs.get(p) ?? null;
      const from = o.before ? list.findIndex((x) => x.signature === o.before) + 1 : 0;
      const to = o.until ? list.findIndex((x) => x.signature === o.until) : list.length;
      return list.slice(from, Math.min(to, from + o.limit));
    } };
}
const run = (st, c, o = {}) => scan(st, { secret: S, rpc: c.rpc, price: async () => ({ now: 200, top: 200 }), now: T, fileReady: true, ...o });

const tests = {
  async 'arquivo criptografado volta igual, e só com o segredo certo'() {
    const d = Buffer.from('conteúdo'), e = encryptFile(S, d);
    assert.deepEqual(decryptFile(S, e), d);
    assert.throws(() => decryptFile('cd'.repeat(32), e));
  },
  async 'doação libera só para quem pagou e entra no total uma vez'() {
    const c = chain(), st = emptyState(), me = donor(), other = donor();
    c.add('antiga', payment(5e9, donor().ref));
    await run(st, c);
    assert.equal(st.count, 0);
    c.add('s1', payment(10_000_000, me.ref));
    assert.equal(await run(st, c), true);
    assert.equal(await run(st, c), false);
    assert.deepEqual([st.cents, st.count, st.open], [200, 1, true]);
    const box = st.unlock[unlockId(me.ref)];
    assert.deepEqual(open(me, box), fileKey(S));
    assert.throws(() => open(other, box));
    const dump = JSON.stringify({ ...st, cursor: 0 });
    for (const raw of ['PAYER1', '"s1"', S, fileKey(S).toString('hex'), fileKey(S).toString('base64')]) assert.ok(!dump.includes(raw));
    assert.equal(st.users[0].h, hashField(S, 'user', 'PAYER1'));
    assert.equal(st.users[0].id, st.donations[0].id);
  },
  async 'funciona para muitas chaves (ambas as paridades de y)'() {
    for (let i = 0; i < 40; i++) { const d = donor(); assert.deepEqual(open(d, seal(S, d.ref)), fileKey(S)); }
  },
  async 'ignora transferência comum, falha, outro destino e chave inválida'() {
    assert.equal(readDonation(payment(1e9, null)), null);
    assert.equal(readDonation(payment(1e9, donor().ref, { err: {} })), null);
    assert.equal(readDonation(payment(1e9, donor().ref, { to: 'OUTRA' })), null);
    assert.equal(seal(S, 'curta'), null);
    assert.equal(seal(S, '0OIl'), null);
  },
  async 'menos de 2 dólares não libera nem conta; quem pagou o QR passa se o SOL cair'() {
    const c = chain(), st = emptyState(), low = donor(), ok = donor(), near = donor();
    await run(st, c);
    c.add('a', payment(5_000_000, low.ref)); c.add('b', payment(9_100_000, ok.ref)); c.add('c', payment(9_089_000, near.ref));
    await run(st, c, { price: async () => ({ now: 200, top: 220 }) }); // cotado a 220, caiu para 200
    assert.deepEqual(st.unlock[unlockId(low.ref)], { low: 1.1 });
    assert.deepEqual(st.unlock[unlockId(near.ref)], { low: 1.99 });
    assert.ok(st.unlock[unlockId(ok.ref)].c);
    assert.equal(st.cents, 182);
  },
  async 'transação ainda indisponível não é pulada'() {
    const c = chain(), st = emptyState(), d = donor();
    await run(st, c);
    c.add('a', null); await run(st, c);
    assert.equal(st.count, 0);
    c.txs.set('a', payment(10_000_000, d.ref)); await run(st, c);
    assert.equal(st.count, 1);
  },
  async 'mais de mil transações entre varreduras'() {
    const c = chain(), st = emptyState(); c.add('z', payment(1, null)); await run(st, c);
    for (let i = 0; i < 1200; i++) c.add('n' + i, payment(10_000_000, i % 600 ? null : donor().ref));
    await run(st, c);
    assert.deepEqual([st.count, st.cursor], [2, 'n1199']);
  },
  async 'sem o arquivo publicado fica fechado; sinal de vida a cada hora'() {
    const c = chain(), st = emptyState();
    await run(st, c, { fileReady: false });
    assert.equal(st.open, false);
    assert.equal(await run(st, c, { fileReady: false, now: T + 3601e3 }), true);
  },
  async 'RPC que falha não avança; preço vem da hora do pagamento'() {
    await assert.rejects(makeRpc(['https://x'], async () => { throw new Error('k'); }, 0)('m', []), /RPC m falhou/);
    const t = Math.floor(T / 300e3) * 300;
    const kraken = [[t - 3900, '0', '999', '0', '9'], [t - 3600, '0', '160', '0', '155'], [t, '0', '151', '0', '150'], [t + 300, '0', '999', '0', '9']];
    const old = Math.floor((T - 9e9) / 300e3) * 300, coinbase = [[old, 90, 100, 95, 99], [old - 300, 90, 105, 95, 104]];
    const f = async (u) => ({ json: async () => (u.includes('kraken') ? { result: { SOLUSD: kraken } } : coinbase) });
    assert.deepEqual(await solUsdAt(T, f), { now: 150, top: 160 });
    assert.deepEqual(await solUsdAt(T - 9e9, f), { now: 99, top: 105 });
    await assert.rejects(solUsdAt(T - 99e9, f), /indisponível/);
  },
};
for (const [name, fn] of Object.entries(tests)) { await fn(); console.log('  ✓ ' + name); }
