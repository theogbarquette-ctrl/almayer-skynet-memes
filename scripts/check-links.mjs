// Verifica as URLs oficiais do catálogo de pentest (data/catalog/*.json).
// Uso: node scripts/check-links.mjs [--timeout=15000] [--concurrency=8] [--out=links-report.json]
// Classificação:
//   ok      — resposta HTTP < 400
//   blocked — 401/403/405/429 (proteção anti-bot; não falha o job)
//   broken  — erro de rede ou qualquer outro status >= 400
// Código de saída: 0 se não houver URLs quebradas; 1 caso contrário.
import fs from 'node:fs';
import path from 'node:path';
import { loadCatalog } from './catalog-lib.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([a-z-]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] === undefined ? true : m[2]] : [a, true];
}));
const TIMEOUT = Math.max(1000, Number(args.timeout || 15000));
const CONCURRENCY = Math.max(1, Number(args.concurrency || 8));
const OUT = args.out ? path.resolve(process.cwd(), String(args.out)) : null;
const UA = 'Mozilla/5.0 (compatible; AlmayerWikiLinkCheck/1.0; +https://theogbarquette-ctrl.github.io/almayer-skynet-memes/)';

const BLOCKED = new Set([401, 403, 405, 429]);
const NO_RETRY_GET = new Set([404, 410]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchOnce(url, method) {
  const headers = {
    'user-agent': UA,
    accept: 'text/html,application/xhtml+xml,application/json;q=0.8,*/*;q=0.5'
  };
  if (method === 'GET') headers.range = 'bytes=0-0';
  const res = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers });
  try { if (res.body && res.body.cancel) await res.body.cancel(); } catch (e) { /* ignora */ }
  return res.status;
}

// Erros de rede/timeout são comuns e transitórios: até 3 tentativas com backoff.
async function request(url, method) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await fetchOnce(url, method); }
    catch (e) {
      lastErr = e;
      if (attempt < 3) await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

async function probe(url) {
  let status = 0;
  let error = '';
  try {
    status = await request(url, 'HEAD');
    // Alguns servidores rejeitam HEAD (405/501/400) ou bloqueiam por método (403):
    // tenta GET antes de classificar.
    if (status >= 400 && !NO_RETRY_GET.has(status)) {
      const s2 = await request(url, 'GET');
      if (s2 < 400 || BLOCKED.has(s2)) status = s2;
    }
  } catch (e) {
    error = (e && e.name === 'TimeoutError') ? `timeout ${TIMEOUT}ms` : String(e && e.message || e);
    try {
      status = await request(url, 'GET');
      error = '';
    } catch (e2) {
      error = (e2 && e2.name === 'TimeoutError') ? `timeout ${TIMEOUT}ms` : String(e2 && e2.message || e2);
      return { url, status: 0, state: 'broken', error };
    }
  }
  if (status < 400) return { url, status, state: 'ok' };
  if (BLOCKED.has(status)) return { url, status, state: 'blocked' };
  return { url, status, state: 'broken' };
}

async function main() {
  const catalog = loadCatalog();
  const urls = [...new Set(catalog.tools.map((t) => t.url).filter(Boolean))].sort();
  console.log(`Verificando ${urls.length} URLs (concorrência ${CONCURRENCY}, timeout ${TIMEOUT}ms)…`);
  const results = new Array(urls.length);
  let next = 0;
  async function worker() {
    while (next < urls.length) {
      const i = next++;
      const r = await probe(urls[i]);
      results[i] = r;
      const mark = r.state === 'ok' ? '✓' : r.state === 'blocked' ? '⚠' : '✗';
      const code = r.status || 'ERR';
      console.log(`  ${mark} ${code} ${r.url}${r.error ? ' — ' + r.error : ''}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker));

  const ok = results.filter((r) => r.state === 'ok');
  const blocked = results.filter((r) => r.state === 'blocked');
  const broken = results.filter((r) => r.state === 'broken');
  console.log(`\nResumo: ${ok.length} ok · ${blocked.length} bloqueadas (anti-bot) · ${broken.length} quebradas`);
  if (broken.length) {
    console.log('\nURLs quebradas:');
    for (const r of broken) console.log(`  ✗ ${r.status || 'ERR'} ${r.url}${r.error ? ' — ' + r.error : ''}`);
  }
  if (OUT) {
    fs.writeFileSync(OUT, JSON.stringify({
      generatedAt: new Date().toISOString(),
      total: results.length,
      ok: ok.length,
      blocked: blocked.length,
      broken: broken.length,
      results
    }, null, 2));
    console.log(`Relatório JSON: ${OUT}`);
  }
  process.exit(broken.length ? 1 : 0);
}

main().catch((e) => {
  console.error('✗ falha inesperada na checagem de links: ' + (e && e.stack || e));
  process.exit(1);
});
