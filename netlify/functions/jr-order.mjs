import { createOrder } from '../lib/jr-core.mjs';
import { handle, makeCtx } from '../lib/jr-http.mjs';

export default (req, context) => handle(() => createOrder(makeCtx(context)));

export const config = {
  path: '/api/jr/order',
  method: 'POST',
  rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
