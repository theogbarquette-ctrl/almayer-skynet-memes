const UPSTREAM = 'https://nonplayer.bot/api/agents';

function cors(h) {
  h = h || {};
  h['Access-Control-Allow-Origin']  = '*';
  h['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
  h['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
  h['Access-Control-Max-Age']       = '86400';
  return h;
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors() });
    }

    const url = new URL(request.url);
    const target = UPSTREAM + url.pathname + url.search;

    const fwd = {};
    const auth = request.headers.get('Authorization');
    if (auth) fwd['Authorization'] = auth;
    const ct = request.headers.get('Content-Type');
    if (ct) fwd['Content-Type'] = ct;
    fwd['User-Agent'] = 'np-proxy-worker/1.0';

    const init = { method: request.method, headers: fwd };
    if (['POST','PUT','PATCH'].includes(request.method)) {
      init.body = await request.text();
    }

    try {
      const resp = await fetch(target, init);
      const body = await resp.text();
      return new Response(body, {
        status: resp.status,
        headers: cors({ 'Content-Type': resp.headers.get('Content-Type') || 'application/json' }),
      });
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: e.message }), {
        status: 502,
        headers: cors({ 'Content-Type': 'application/json' }),
      });
    }
  },
};
