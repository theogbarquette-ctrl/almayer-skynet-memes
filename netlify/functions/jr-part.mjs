import { readPart } from '../lib/jr-core.mjs';
import { handle, makeCtx } from '../lib/jr-http.mjs';

// Uma função devolve no máximo 20 MB, e o .rar tem 44 MB: ele sai em partes de 4 MB.
export default (req, context) => handle(async () => {
  const q = new URL(req.url).searchParams;
  const body = await readPart(makeCtx(context), q.get('t'), q.get('i'));
  return new Response(body, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, no-store' } });
});

// Sem rateLimit: o plano grátis só permite duas regras, e aqui o token já é exigido.
export const config = {
  path: '/api/jr/part',
  method: 'GET',
};
