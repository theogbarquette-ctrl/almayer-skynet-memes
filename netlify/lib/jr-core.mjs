// Núcleo da liberação da Jamal Revenge 4,0 por doação em SOL.
// Sem dependência do Netlify aqui: store, fetch e relógio vêm de fora, para os testes.
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

// Mesma carteira pública da página "Contribuir" (index.html, #sol-addr).
export const WALLET = '3D4U3ENnW81sQJJEuS7PQZm9h6xWdbNmMbzMDNCFCUaf';
export const PRICE_USD = 2;
export const BAR_GOAL = 1000;
const QUOTE_MS = 30 * 60e3;          // prazo mostrado ao doador
const ORDER_MS = 7 * 24 * 3600e3;    // pagamento atrasado e novo download ainda valem
const LINK_MS = 15 * 60e3;           // validade do link temporário
const TAIL = 200000;                 // lamports extras (menos de 0,0002 SOL) que tornam o valor único
const RPCS = ['https://api.mainnet.solana.com', 'https://api.mainnet-beta.solana.com'];

export class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

// ── Segredo: assinatura de tokens e HMAC dos registros ──────────────────────
const mac = (secret, domain, value) =>
  createHmac('sha256', secret).update(domain + '\0' + value).digest();
// "domain" separa os hashes: o mesmo texto em campos diferentes não gera o mesmo hash.
export const hashField = (secret, domain, value) => mac(secret, 'hash:' + domain, value).toString('hex');

export function sign(secret, payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body + '.' + mac(secret, 'token', body).toString('base64url');
}
export function unsign(secret, token, kind) {
  const [body, sig] = String(token || '').split('.');
  const given = Buffer.from(sig || '', 'base64url');
  const good = mac(secret, 'token', body || '');
  if (given.length !== good.length || !timingSafeEqual(given, good)) throw new HttpError(403, 'token', 'Pedido inválido.');
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (p.k !== kind) throw new HttpError(403, 'token', 'Pedido inválido.');
  return p;
}

// Só aceita doação quando o segredo existe E o arquivo já foi enviado ao servidor.
async function openState({ secret, store }) {
  const manifest = secret && secret.length >= 32 ? await store.get('manifest', { type: 'json' }) : null;
  if (!manifest) throw new HttpError(503, 'closed', 'A liberação da 4,0 ainda não está aberta. Não envie nada por enquanto.');
  return manifest;
}

// ── Cotação ─────────────────────────────────────────────────────────────────
const PRICES = [
  ['https://api.coinbase.com/v2/prices/SOL-USD/spot', (j) => j.data.amount],
  ['https://api.kraken.com/0/public/Ticker?pair=SOLUSD', (j) => Object.values(j.result)[0].c[0]],
];
export async function solPrice(fetchFn) {
  const got = (await Promise.all(PRICES.map(async ([url, pick]) => {
    try {
      const r = await fetchFn(url, { signal: AbortSignal.timeout(5000) });
      const n = r.ok ? Number(pick(await r.json())) : NaN;
      return n > 1 && n < 100000 ? n : null;
    } catch { return null; }
  }))).filter(Boolean);
  const off = got.length === 2 && Math.abs(got[0] - got[1]) / got[0] > 0.05;
  if (!got.length || off) throw new HttpError(502, 'price', 'Cotação do SOL indisponível. Tente de novo em instantes.');
  return got.reduce((a, b) => a + b, 0) / got.length;
}

// ── Pedido: cada um recebe um valor exato em SOL que nenhum outro recebe ────
// Isso liga o pagamento ao pedido. Assinaturas são públicas na rede: sem esse
// vínculo, qualquer pessoa copiaria a de outro doador e baixaria no lugar dele.
export async function createOrder(ctx) {
  await openState(ctx);
  const price = await solPrice(ctx.fetch);
  const base = Math.ceil((PRICE_USD / price) * 1e9);
  const iat = ctx.now();
  for (let i = 0; i < 12; i++) {
    const lamports = base + randomInt(TAIL);
    const { modified } = await ctx.store.setJSON('amt/' + lamports, { iat }, { onlyIfNew: true });
    if (!modified) continue;
    const amount = (lamports / 1e9).toFixed(9);
    return {
      order: sign(ctx.secret, { k: 'order', id: randomUUID(), l: lamports, iat }),
      amount, usd: PRICE_USD, solUsd: Number(price.toFixed(2)), wallet: WALLET,
      quoteExpires: iat + QUOTE_MS,
      pay: 'solana:' + WALLET + '?amount=' + amount + '&label=AlmayerWiki',
    };
  }
  throw new HttpError(503, 'busy', 'Muitos pedidos agora. Tente de novo em instantes.');
}

// ── Solana ──────────────────────────────────────────────────────────────────
async function rpc(ctx, method, params) {
  for (const url of ctx.rpcUrl ? [ctx.rpcUrl] : RPCS) {
    try {
      const r = await ctx.fetch(url, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000),
      });
      const j = await r.json();
      if (r.ok && !j.error) return j.result;
    } catch { /* tenta o próximo */ }
  }
  throw new HttpError(502, 'rpc', 'A rede Solana não respondeu. Seu pagamento não se perde: verifique de novo em instantes.');
}

// Devolve quem pagou se a transação finalizada entregou exatamente o valor do pedido.
async function matchPayment(ctx, signature, order) {
  const tx = await rpc(ctx, 'getTransaction', [signature,
    { commitment: 'finalized', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]);
  if (!tx || !tx.meta || tx.meta.err) return null;
  if (!tx.blockTime || tx.blockTime * 1000 < order.iat - 60e3) return null;
  const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey || k);
  const i = keys.indexOf(WALLET);
  if (i < 0 || tx.meta.postBalances[i] - tx.meta.preBalances[i] !== order.l) return null;
  return { signature, payer: keys[0] };
}

async function findPayment(ctx, order, signature) {
  if (signature) return matchPayment(ctx, signature, order);
  const list = await rpc(ctx, 'getSignaturesForAddress', [WALLET, { limit: 40, commitment: 'finalized' }]);
  const recent = list.filter((s) => !s.err && s.blockTime * 1000 >= order.iat - 60e3).slice(0, 12);
  for (const s of recent) {
    const hit = await matchPayment(ctx, s.signature, order);
    if (hit) return hit;
  }
  return null;
}

// ── Verificação, registro e link temporário ─────────────────────────────────
export async function verifyOrder(ctx, { order: token, signature }, ip) {
  const manifest = await openState(ctx);
  const order = unsign(ctx.secret, token, 'order');
  if (ctx.now() > order.iat + ORDER_MS) throw new HttpError(410, 'expired', 'Este pedido tem mais de 7 dias. Crie outro.');
  signature = String(signature || '').trim();
  if (signature && !/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature)) throw new HttpError(400, 'signature', 'Assinatura de transação inválida.');

  const { store, secret } = ctx;
  if (!(await store.get('paid/' + order.id, { type: 'json' }))) {
    const pay = await findPayment(ctx, order, signature);
    if (!pay) return { status: 'pending' };

    const sigKey = 'claim/' + hashField(secret, 'sig', pay.signature);
    const fresh = { rid: randomUUID(), order: order.id, cents: PRICE_USD * 100, at: ctx.now() };
    const { modified } = await store.setJSON(sigKey, fresh, { onlyIfNew: true });
    const claim = modified ? fresh : await store.get(sigKey, { type: 'json' });
    if (claim.order !== order.id) throw new HttpError(409, 'used', 'Esta transação já foi usada em outro pedido.');

    // Hashes em registros separados, ligados só pelo id aleatório. Repetir é
    // seguro: se algo cair no meio, a próxima verificação regrava as mesmas chaves.
    await Promise.all([
      store.setJSON('ip/' + claim.rid, { h: hashField(secret, 'ip', ip || '') }),
      store.setJSON('user/' + claim.rid, { h: hashField(secret, 'user', pay.payer) }),
      store.setJSON('ledger/' + claim.rid + '.' + claim.cents, {}),
    ]);
    await store.setJSON('paid/' + order.id, { rid: claim.rid });
  }
  const expires = ctx.now() + LINK_MS;
  const { name, size, sha256, parts } = manifest;
  return { status: 'ok', name, size, sha256, parts, expires, dl: sign(secret, { k: 'dl', v: sha256, exp: expires }) };
}

export async function readPart(ctx, token, index) {
  const manifest = await openState(ctx);
  const t = unsign(ctx.secret, token, 'dl');
  if (ctx.now() > t.exp || t.v !== manifest.sha256) throw new HttpError(410, 'expired', 'Link expirado. Verifique de novo para gerar outro.');
  const i = Number(index);
  if (!/^\d+$/.test(index || '') || i >= manifest.parts) throw new HttpError(404, 'part', 'Parte inexistente.');
  const body = await ctx.store.get('file/' + manifest.sha256 + '/' + i, { type: 'stream' });
  if (!body) throw new HttpError(404, 'part', 'Parte inexistente.');
  return body;
}

// O total é somado dos registros, sem contador: não há corrida nem número solto.
export async function stats(ctx) {
  const { blobs } = await ctx.store.list({ prefix: 'ledger/' });
  const cents = blobs.reduce((a, b) => a + Number(b.key.split('.').pop()), 0);
  const total = Math.floor(cents / 100);
  const open = await openState(ctx).then(() => true, () => false);
  return { open, total, count: blobs.length, goal: BAR_GOAL, bar: total % BAR_GOAL, cycle: Math.floor(total / BAR_GOAL) + 1 };
}
