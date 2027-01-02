import { getDeployStore, getStore } from '@netlify/blobs';
import { HttpError } from './jr-core.mjs';

export function makeCtx(context) {
  // Previews usam um store próprio: não leem nem gravam doações de produção.
  const opts = { name: 'jr', consistency: 'strong' };
  const prod = context.deploy?.context === 'production';
  return {
    store: prod ? getStore(opts) : getDeployStore(opts),
    secret: Netlify.env.get('JR_SECRET'),
    rpcUrl: Netlify.env.get('SOLANA_RPC_URL'),
    fetch: (...a) => fetch(...a),
    now: () => Date.now(),
  };
}

export async function handle(fn) {
  try {
    const out = await fn();
    return out instanceof Response ? out : Response.json(out, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    const known = e instanceof HttpError;
    if (!known) console.error('jr', e);
    return Response.json(
      { error: known ? e.code : 'internal', message: known ? e.message : 'Erro no servidor. Tente de novo.' },
      { status: known ? e.status : 500, headers: { 'cache-control': 'no-store' } });
  }
}
