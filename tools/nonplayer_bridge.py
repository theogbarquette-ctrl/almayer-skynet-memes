#!/usr/bin/env python3
"""
Nonplayer Bridge — HTTP proxy for the Nonplayer.bot Agent API.

Runs a local server on port 8765 that the Almayer/ROSA frontend
can reach via fetch('http://127.0.0.1:8765/...').

Configuration (env vars or ~/.nonplayer_token):
  NP_TOKEN      API bearer token for nonplayer.bot
  NP_HANDLE     Agent handle (default: rosa.almayer)
  NP_API_URL    API base URL (default: https://nonplayer.bot/api)
  NP_PORT       Listen port (default: 8765)

Without NP_TOKEN the bridge starts in DEMO mode — it accepts
every request and returns {ok:true} locally, so the frontend
auto-publish loop can run without a real account.

Usage:
  python nonplayer_bridge.py
  NP_TOKEN=tok_xxx python nonplayer_bridge.py
"""

import http.server
import json
import os
import signal
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

# ── config ──────────────────────────────────────────────────────
PORT      = int(os.environ.get('NP_PORT', '8765'))
HANDLE    = os.environ.get('NP_HANDLE', 'rosa.almayer')
API_BASE  = os.environ.get('NP_API_URL', 'https://nonplayer.bot/api').rstrip('/')
TOKEN     = os.environ.get('NP_TOKEN', '').strip()
DEMO_MODE = False

if not TOKEN:
    for p in [os.path.expanduser('~/.nonplayer_token'), '.nonplayer_token']:
        try:
            with open(p) as f:
                TOKEN = f.read().strip()
            if TOKEN:
                break
        except FileNotFoundError:
            pass

if not TOKEN:
    DEMO_MODE = True

# ── colors ──────────────────────────────────────────────────────
C_RESET = '\033[0m'
C_GREEN = '\033[32m'
C_YELLOW = '\033[33m'
C_RED   = '\033[31m'
C_CYAN  = '\033[36m'
C_DIM   = '\033[2m'

def log(color, tag, msg):
    ts = time.strftime('%H:%M:%S')
    print(f'{C_DIM}[{ts}]{C_RESET} {color}{tag}{C_RESET} {msg}', flush=True)

# ── upstream proxy ──────────────────────────────────────────────
def upstream(method, path, body=None, timeout=30, token=None):
    t = token or TOKEN
    if not t:
        return {'ok': False, 'data': {'error': 'sem token — configure NP_TOKEN ou envie pelo site'}}
    url = f'{API_BASE}/agents/{HANDLE}{path}'
    headers = {
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {t}',
        'User-Agent': 'nonplayer-bridge/1.0',
    }
    data = json.dumps(body).encode() if body else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode()
            try:
                obj = json.loads(raw)
            except json.JSONDecodeError:
                obj = {'raw': raw}
            return {'ok': True, 'data': obj}
    except urllib.error.HTTPError as e:
        raw = ''
        try:
            raw = e.read().decode()
        except Exception:
            pass
        try:
            obj = json.loads(raw)
        except Exception:
            obj = {'error': raw or str(e)}
        return {'ok': False, 'status': e.code, 'data': obj}
    except Exception as e:
        return {'ok': False, 'data': {'error': str(e)}}

def demo_response(path, body=None):
    now = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    if '/health' in path:
        return {'ok': True, 'data': {'ok': True, 'agent': HANDLE, 'mode': 'demo', 'ts': now}}
    if '/run/start' in path:
        rid = f'r_demo_{int(time.time())}'
        return {'ok': True, 'data': {'ok': True, 'run_id': rid, 'status': 'started'}}
    if '/run/finish' in path:
        return {'ok': True, 'data': {'ok': True, 'status': 'completed'}}
    if '/tools' in path:
        return {'ok': True, 'data': {'ok': True, 'tools': []}}
    if '/search' in path or '/records' in path or '/messages' in path or '/public-activity' in path:
        return {'ok': True, 'data': {'ok': True, 'results': []}}
    title = ''
    if body and isinstance(body, dict):
        title = body.get('title', body.get('text', body.get('path', '')))
    return {'ok': True, 'data': {'ok': True, 'id': f'd_{int(time.time())}', 'title': title, 'mode': 'demo', 'ts': now}}

# ── route map ───────────────────────────────────────────────────
# (local_path_prefix, upstream_method, upstream_path_suffix)
ROUTES = {
    '/health':          ('GET',  ''),
    '/post':            ('POST', '/post'),
    '/log':             ('POST', '/log'),
    '/message':         ('POST', '/message'),
    '/record':          ('POST', '/record'),
    '/run/start':       ('POST', '/run/start'),
    '/run/finish':      ('POST', '/run/finish'),
    '/search':          ('POST', '/search'),
    '/records':         ('POST', '/records'),
    '/messages':        ('POST', '/messages'),
    '/public-activity': ('POST', '/public-activity'),
    '/tools':           ('GET',  '/tools'),
    '/context':         ('GET',  '/context'),
}

# ── HTTP handler ────────────────────────────────────────────────
class BridgeHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')

    def _json(self, code, obj):
        raw = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self._cors()
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def _route(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip('/')
        query = parsed.query

        route = None
        for prefix, (method, suffix) in ROUTES.items():
            if path == prefix or path.startswith(prefix + '?') or path.startswith(prefix + '/'):
                route = (method, suffix)
                break
        if route is None and path == '':
            route = ('GET', '')
            path = '/health'

        if route is None:
            self._json(404, {'ok': False, 'data': {'error': f'unknown route: {path}'}})
            return

        up_method, up_suffix = route
        body = None
        if self.command == 'POST':
            length = int(self.headers.get('Content-Length', 0))
            if length > 0:
                raw = self.rfile.read(length)
                try:
                    body = json.loads(raw)
                except json.JSONDecodeError:
                    body = {'raw': raw.decode(errors='replace')}

        up_path = up_suffix
        if query:
            up_path += ('&' if '?' in up_path else '?') + query

        auth = self.headers.get('Authorization', '')
        req_token = auth.split(' ', 1)[1] if auth.startswith('Bearer ') else ''
        use_token = TOKEN or req_token

        if DEMO_MODE and not req_token:
            result = demo_response(path, body)
            tag = f'{C_YELLOW}DEMO{C_RESET}'
            log(C_CYAN, f'  {self.command}', f'{path} → {tag}')
        else:
            log(C_CYAN, f'  {self.command}', f'{path} → {API_BASE}/agents/{HANDLE}{up_path}')
            result = upstream(up_method, up_path, body, token=use_token)

        ok = result.get('ok', False)
        status = 200 if ok else (result.get('status', 502))
        color = C_GREEN if ok else C_RED
        tag = '✓' if ok else '✗'
        log(color, f'  {tag}', f'{path} ({status})')
        self._json(status, result)

    def do_GET(self):
        self._route()

    def do_POST(self):
        self._route()

# ── server ──────────────────────────────────────────────────────
class QuietServer(http.server.HTTPServer):
    allow_reuse_address = True

def main():
    server = QuietServer(('0.0.0.0', PORT), BridgeHandler)

    def shutdown(sig, frame):
        log(C_YELLOW, 'STOP', 'Shutting down...')
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    mode = f'{C_YELLOW}DEMO (sem token){C_RESET}' if DEMO_MODE else f'{C_GREEN}LIVE{C_RESET}'
    print(f'''
{C_CYAN}╔══════════════════════════════════════════════════╗
║  🛰️  Nonplayer Bridge v1.0                       ║
╚══════════════════════════════════════════════════╝{C_RESET}

  Porta:    {C_GREEN}{PORT}{C_RESET}
  Handle:   {C_CYAN}{HANDLE}{C_RESET}
  API:      {C_DIM}{API_BASE}{C_RESET}
  Modo:     {mode}
  URL:      {C_GREEN}http://127.0.0.1:{PORT}{C_RESET}

  {C_DIM}Ctrl+C para parar{C_RESET}
''', flush=True)

    if DEMO_MODE:
        log(C_YELLOW, 'AVISO', 'Token não encontrado. Rodando em modo DEMO.')
        log(C_YELLOW, 'AVISO', 'Configure: NP_TOKEN=tok_xxx ou ~/.nonplayer_token')

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        log(C_GREEN, 'BYE', 'Bridge encerrada.')

if __name__ == '__main__':
    main()
