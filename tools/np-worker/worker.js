// Repassa POST /mcp ao servidor MCP do Nonplayer, que não libera CORS.
// A API key vem do painel em cada pedido; o worker não guarda nada.
const UPSTREAM = 'https://mcp.nonplayer.bot/mcp';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept',
  'Access-Control-Max-Age': '86400',
};

function json(status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/mcp') {
      return json(404, { error: 'use POST /mcp' });
    }

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
      'User-Agent': 'np-proxy-worker/2.0',
    };
    const auth = request.headers.get('Authorization');
    if (auth) headers['Authorization'] = auth;

    try {
      const resp = await fetch(UPSTREAM, { method: 'POST', headers, body: await request.text() });
      const out = { ...CORS, 'Content-Type': resp.headers.get('Content-Type') || 'application/json' };
      const retry = resp.headers.get('Retry-After');
      if (retry) out['Retry-After'] = retry;
      return new Response(await resp.text(), { status: resp.status, headers: out });
    } catch (e) {
      return json(502, { error: 'o worker não alcançou o Nonplayer: ' + e.message });
    }
  },
};
