import { stats } from '../lib/jr-core.mjs';
import { handle, makeCtx } from '../lib/jr-http.mjs';

// Público e só leitura. O CORS deixa a cópia no GitHub Pages mostrar a mesma barra.
export default (req, context) => handle(async () => Response.json(await stats(makeCtx(context)), {
  headers: {
    'access-control-allow-origin': '*',
    'cache-control': 'public, max-age=0, must-revalidate',
    'netlify-cdn-cache-control': 'public, s-maxage=30, stale-while-revalidate=60',
  },
}));

export const config = { path: '/api/jr/stats', method: 'GET' };
