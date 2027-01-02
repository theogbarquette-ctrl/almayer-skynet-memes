// Store e rede Solana falsos, usados pelos testes da doação.
export function fakeStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
    async setJSON(k, v, o = {}) {
      if (o.onlyIfNew && m.has(k)) return { modified: false };
      m.set(k, v); return { modified: true };
    },
    async list({ prefix }) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}

export function fakeNet(wallet) {
  const txs = new Map();
  const net = {
    txs, down: false, prices: ['200.00', '200.00'],
    pay(signature, lamports, { at, err = null, to = wallet, payer = 'PAYER1' }) {
      txs.set(signature, { blockTime: Math.floor(at / 1000), meta: { err, preBalances: [9e9, 5], postBalances: [9e9 - lamports, 5 + lamports] },
        transaction: { message: { accountKeys: [{ pubkey: payer }, { pubkey: to }] } } });
    },
    async fetch(url, init) {
      const json = (j) => ({ ok: true, json: async () => j });
      if (url.includes('coinbase')) return json({ data: { amount: net.prices[0] } });
      if (url.includes('kraken')) return json({ result: { SOLUSD: { c: [net.prices[1]] } } });
      if (net.down) throw new Error('offline');
      const { method, params } = JSON.parse(init.body);
      if (method === 'getTransaction') return json({ result: txs.get(params[0]) || null });
      return json({ result: [...txs].reverse().map(([signature, t]) => ({ signature, err: t.meta.err, blockTime: t.blockTime })) });
    },
  };
  return net;
}
