import { HttpError, verifyOrder } from '../lib/jr-core.mjs';
import { handle, makeCtx } from '../lib/jr-http.mjs';

export default (req, context) => handle(async () => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') throw new HttpError(400, 'body', 'Pedido inválido.');
  return verifyOrder(makeCtx(context), body, context.ip);
});

export const config = {
  path: '/api/jr/verify',
  method: 'POST',
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
