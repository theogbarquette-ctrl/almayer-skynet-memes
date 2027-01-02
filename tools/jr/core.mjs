// Jamal Revenge 4,0 por doação: regras, sem rede nem disco, para os testes.
//
// O .rar fica público, mas criptografado. O navegador de quem doa cria um par de
// chaves P-256 e manda a chave pública dentro do pagamento (campo "reference" do
// Solana Pay). O GitHub Actions lê a doação na rede e publica a chave do arquivo
// trancada para aquela chave pública: só aquele navegador consegue abrir.
import { createCipheriv, createDecipheriv, createECDH, createHash, createHmac, hkdfSync, randomBytes, randomUUID } from 'node:crypto';

export const WALLET = '3D4U3ENnW81sQJJEuS7PQZm9h6xWdbNmMbzMDNCFCUaf'; // a mesma da página "Contribuir"
export const SYSTEM = '11111111111111111111111111111111';
export const MIN_USD = 2; // vale o maior preço do SOL durante a validade do pedido; ver record()

const A58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58decode(s) {
  let n = 0n;
  for (const c of s) { const i = A58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  const hex = n.toString(16);
  const body = n ? Buffer.from(hex.length % 2 ? '0' + hex : hex, 'hex') : Buffer.alloc(0);
  return Buffer.concat([Buffer.alloc(/^1*/.exec(s)[0].length), body]);
}

// ── Segredo único (JR_SECRET): dele saem a chave do arquivo e a dos hashes ──
const derive = (secret, label) => Buffer.from(hkdfSync('sha256', secret, 'almayer-jr', label, 32));
export function checkSecret(secret) {
  if (!/^[0-9a-f]{64}$/.test(secret || '')) throw new Error('JR_SECRET precisa ter 64 caracteres hexadecimais.');
  return secret;
}
export const fileKey = (secret) => derive(secret, 'file');
// HMAC, e não SHA-256 puro: sem o segredo, ninguém testa palpites contra o hash.
export const hashField = (secret, field, value) =>
  createHmac('sha256', derive(secret, 'hash:' + field)).update(value).digest('hex');

export function encryptFile(secret, data) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', fileKey(secret), iv);
  return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]);
}
export function decryptFile(secret, enc) {
  const d = createDecipheriv('aes-256-gcm', fileKey(secret), enc.subarray(0, 12)).setAuthTag(enc.subarray(-16));
  return Buffer.concat([d.update(enc.subarray(12, -16)), d.final()]);
}

// Tranca a chave do arquivo para a chave pública do doador (só a coordenada x,
// 32 bytes, o tamanho de um endereço Solana). null se não for um ponto da curva.
export function seal(secret, reference) {
  const x = b58decode(reference);
  if (!x || x.length !== 32) return null;
  const me = createECDH('prime256v1');
  const pub = me.generateKeys();
  let shared;
  try { shared = me.computeSecret(Buffer.concat([Buffer.from([2]), x])); } catch { return null; }
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', Buffer.from(hkdfSync('sha256', shared, 'almayer-jr', 'seal', 32)), iv);
  const ct = Buffer.concat([c.update(fileKey(secret)), c.final(), c.getAuthTag()]);
  return { e: pub.toString('base64'), i: iv.toString('base64'), c: ct.toString('base64') };
}
export const unlockId = (reference) => createHash('sha256').update(reference).digest('hex');

// Lê uma transação finalizada. Só conta transferência de SOL para a carteira com
// a chave do doador junto (feita pela página); o resto devolve null.
export function readDonation(tx) {
  if (!tx?.meta || tx.meta.err || !tx.blockTime) return null;
  const { accountKeys, instructions } = tx.transaction.message;
  const loaded = tx.meta.loadedAddresses || { writable: [], readonly: [] };
  const keys = [...accountKeys, ...loaded.writable, ...loaded.readonly];
  const w = keys.indexOf(WALLET);
  const lamports = w < 0 ? 0 : tx.meta.postBalances[w] - tx.meta.preBalances[w];
  if (lamports <= 0) return null;
  const ix = instructions.find((i) => keys[i.programIdIndex] === SYSTEM && i.accounts[1] === w && i.accounts.length > 2);
  return ix ? { lamports, reference: keys[ix.accounts[2]], payer: keys[ix.accounts[0]], at: tx.blockTime * 1000 } : null;
}

export const emptyState = () => ({ v: 1, open: false, at: 0, cursor: null, cents: 0, count: 0, donations: [], users: [], unlock: {} });

// Registra uma doação. Hash da transação e da carteira ficam em listas separadas,
// ligadas só por um id aleatório. price.top é o maior preço do SOL na hora antes do
// pagamento: quem paga a quantia do QR passa mesmo se o SOL cair depois da cotação,
// e uma quantia que não valia 2 dólares em nenhum momento dessa hora não passa.
export function record(state, secret, signature, d, price) {
  const h = hashField(secret, 'tx', signature);
  if (state.donations.some((x) => x.h === h)) return;
  const sol = d.lamports / 1e9;
  const uid = unlockId(d.reference);
  if (sol * price.top < MIN_USD) {
    // Não conta nem libera, mas a página avisa quem pagou.
    state.unlock[uid] ??= { low: Math.floor(sol * price.top * 100) / 100 };
    return;
  }
  const box = seal(secret, d.reference);
  if (!box) return;
  const id = randomUUID();
  const cents = Math.round(sol * price.now * 100);
  state.donations.push({ id, h, cents });
  state.users.push({ id, h: hashField(secret, 'user', d.payer) });
  state.users.sort((a, b) => (a.h < b.h ? -1 : 1)); // a ordem não revela o par
  state.cents += cents;
  state.count += 1;
  state.unlock[uid] = box;
}
