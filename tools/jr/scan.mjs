// Varredura da carteira, rodada pelo GitHub Actions (.github/workflows/jr-donations.yml).
// Lê a rede Solana e grava jr.json na branch jr-data, que a página lê.
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { WALLET, checkSecret, emptyState, readDonation, record } from './core.mjs';

const RPCS = ['https://api.mainnet.solana.com', 'https://api.mainnet-beta.solana.com'];
const HEARTBEAT = 3600e3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function makeRpc(urls, fetchFn = fetch, wait = 1500) {
  return async (method, params) => {
    let last;
    for (let i = 0; i < 4; i++) {
      for (const url of urls) {
        try {
          const r = await fetchFn(url, { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000) });
          const j = await r.json();
          if (r.ok && !j.error) return j.result;
          last = 'HTTP ' + r.status;
        } catch (e) { last = e.name; }
      }
      await sleep(wait * 2 ** i);
    }
    throw new Error('RPC ' + method + ' falhou: ' + last); // sem a URL: ela pode conter chave
  };
}

// Preço do SOL no pagamento (now) e o maior da hora anterior (top), em velas de 5 min.
// Sem vela daquela hora, falha: a doação espera a próxima varredura em vez de ser recusada por um preço errado.
export async function solUsdAt(ms, fetchFn = fetch) {
  const end = Math.floor(ms / 300e3) * 300, start = end - 3600;
  const iso = (t) => new Date(t * 1000).toISOString();
  const sources = [ // nas duas, a vela tem hora em 0, máxima em 2 e fechamento em 4
    ['https://api.kraken.com/0/public/OHLC?pair=SOLUSD&interval=5&since=' + (start - 300), (j) => Object.values(j.result).find(Array.isArray)],
    ['https://api.exchange.coinbase.com/products/SOL-USD/candles?granularity=300&start=' + iso(start) + '&end=' + iso(end), (j) => j],
  ];
  for (const [url, list] of sources) {
    try {
      const rows = list(await (await fetchFn(url, { signal: AbortSignal.timeout(10000) })).json())
        .filter((r) => r[0] >= start && r[0] <= end).sort((a, b) => a[0] - b[0]);
      const now = Number(rows.at(-1)[4]), top = Math.max(...rows.map((r) => Number(r[2])));
      if (now > 1 && top >= now && top < 100000) return { now, top };
    } catch { /* tenta a próxima fonte */ }
  }
  throw new Error('Cotação do SOL indisponível');
}

// Devolve true se há algo novo a gravar. Só avança o cursor depois de ler a transação.
export async function scan(state, { secret, rpc, price, now, fileReady }) {
  const before = JSON.stringify(state);
  if (!state.cursor) {
    // Primeira vez: começa daqui, sem contar movimentos antigos da carteira.
    const [last] = await rpc('getSignaturesForAddress', [WALLET, { limit: 1, commitment: 'finalized' }]);
    state.cursor = last?.signature || 'inicio';
  } else {
    const fresh = [];
    for (let page, until = state.cursor === 'inicio' ? undefined : state.cursor; ;) {
      page = await rpc('getSignaturesForAddress',
        [WALLET, { limit: 1000, commitment: 'finalized', until, before: fresh.at(-1)?.signature }]);
      fresh.push(...page);
      if (page.length < 1000) break;
    }
    for (const s of fresh.reverse()) {
      if (!s.err) {
        const tx = await rpc('getTransaction', [s.signature, { commitment: 'finalized', encoding: 'json', maxSupportedTransactionVersion: 0 }]);
        if (!tx) break; // o RPC ainda não tem: tenta na próxima
        const d = readDonation(tx);
        if (d) record(state, secret, s.signature, d, await price(d.at));
      }
      state.cursor = s.signature;
    }
  }
  state.open = fileReady;
  if (JSON.stringify(state) === before && now - state.at < HEARTBEAT) return false;
  state.at = now; // sem sinal recente, a página para de pedir doação
  return true;
}

async function main() {
  const { JR_SECRET, SOLANA_RPC_URL, GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
  if (!JR_SECRET) { console.log('JR_SECRET não existe: doações fechadas, nada a fazer.'); return; }
  checkSecret(JR_SECRET);
  const gh = async (path, method = 'GET', body) => {
    const r = await fetch('https://api.github.com/repos/' + GITHUB_REPOSITORY + path, { method,
      headers: { authorization: 'Bearer ' + GITHUB_TOKEN, accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body) });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error('GitHub ' + method + ' ' + path + ': ' + r.status);
    return r.json();
  };
  const ref = await gh('/git/ref/heads/jr-data');
  // Blob, e não contents: o contents devolve vazio acima de 1 MB.
  const entry = ref && (await gh('/git/trees/' + ref.object.sha)).tree.find((t) => t.path === 'jr.json');
  const state = entry ? JSON.parse(Buffer.from((await gh('/git/blobs/' + entry.sha)).content, 'base64').toString()) : emptyState();
  const changed = await scan(state, {
    secret: JR_SECRET, rpc: makeRpc(SOLANA_RPC_URL ? [SOLANA_RPC_URL] : RPCS), price: solUsdAt, now: Date.now(),
    fileReady: existsSync('downloads/jamal-revenge-4.0.json') && existsSync('downloads/jamal-revenge-4.0.enc'),
  });
  if (!changed) { console.log('Nada novo.'); return; }
  const tree = await gh('/git/trees', 'POST', { tree: [{ path: 'jr.json', mode: '100644', type: 'blob', content: JSON.stringify(state) }] });
  const commit = await gh('/git/commits', 'POST', { message: 'jr: atualiza doações', tree: tree.sha, parents: ref ? [ref.object.sha] : [] });
  if (ref) await gh('/git/refs/heads/jr-data', 'PATCH', { sha: commit.sha });
  else await gh('/git/refs', 'POST', { ref: 'refs/heads/jr-data', sha: commit.sha });
  console.log('Gravado. Doações: ' + state.count);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
