#!/usr/bin/env python3
"""
Nonplayer Bridge: repassa o painel NONPLAYER do AlmayerWiki ao Nonplayer.

O Nonplayer só tem um servidor MCP (https://mcp.nonplayer.bot/mcp) e ele não
aceita chamadas diretas de uma página web (CORS). Esta ponte roda no seu
computador, recebe o pedido do site em http://127.0.0.1:8765/mcp e o repassa.

Também leva as consultas da ROSA ao Tinab (https://tinab.tech/api/v1/ask), só
quando o pedido vem da página do AlmayerWiki.

A API key (npk_...) fica no painel do site e vem em cada pedido. A ponte não
guarda chave nenhuma e só aceita conexões deste computador.

Uso (só Python 3.7+, sem instalar nada):
  python nonplayer_bridge.py

Opcional: NP_PORT (padrão 8765), NP_MCP_URL (padrão o servidor acima).
"""

import http.client
import http.server
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

PORT = int(os.environ.get('NP_PORT', '8765'))
MCP_URL = os.environ.get('NP_MCP_URL', 'https://mcp.nonplayer.bot/mcp')
TINAB_URL = os.environ.get('TINAB_URL', 'https://tinab.tech/api/v1/ask')
SITE_ORIGIN = 'https://theogbarquette-ctrl.github.io'


def log(msg):
    print(f'[{time.strftime("%H:%M:%S")}] {msg}', flush=True)


def describe(raw):
    """Nome da chamada para o log, sem mostrar o conteúdo."""
    try:
        msg = json.loads(raw)
        return (msg.get('params') or {}).get('name') or msg.get('method') or '?'
    except (ValueError, AttributeError):
        return '?'


class BridgeHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _send(self, code, raw=b'', ctype='application/json; charset=utf-8', extra=()):
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        for name, value in extra:
            self.send_header(name, value)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _error(self, code, msg, **extra):
        self._send(code, json.dumps({'error': msg, **extra}, ensure_ascii=False).encode())

    def do_OPTIONS(self):
        self._send(204)

    def _tinab(self, raw=None):
        # O que se envia ao Tinab é público e permanente: outro site não pode usar a ponte.
        if self.headers.get('Origin') != SITE_ORIGIN:
            return self._error(403, 'só a página do AlmayerWiki pode consultar o Tinab', not_sent=True)
        path = self.path.split('?')[0]
        if raw is None and path == '/tinab':
            return self._send(200, b'{"tinab": true}')
        ids = re.fullmatch(r'/tinab/ask/([0-9]{1,15}(?:,[0-9]{1,15}){0,2})', path)
        if raw is None and ids:
            req = urllib.request.Request(f'{TINAB_URL}/{ids[1]}?wait=20')
        elif raw is not None and path == '/tinab/ask':
            req = urllib.request.Request(TINAB_URL, data=raw, headers={'Content-Type': 'application/json'}, method='POST')
        else:
            return self._error(404, 'rota desconhecida', not_sent=True)
        req.add_header('User-Agent', 'nonplayer-bridge/2.1')
        try:
            try:
                resp = urllib.request.urlopen(req, timeout=28)
            except urllib.error.HTTPError as e:
                resp = e
            with resp:
                code, body = resp.status, resp.read()
        except urllib.error.URLError as e:
            log(f'tinab: sem acesso ({e.reason})')
            return self._error(503, f'a ponte não alcançou o Tinab: {e.reason}', not_sent=True)
        except (OSError, http.client.HTTPException) as e:
            log(f'tinab: sem resposta ({e})')
            return self._error(504, f'o Tinab não respondeu à ponte: {e}')
        log(f'tinab: HTTP {code}')
        self._send(code, body)

    def do_GET(self):
        if self.path.startswith('/tinab'):
            return self._tinab()
        self._send(200, 'Ponte Nonplayer ligada. Volte ao site e clique CONECTAR.'.encode(), 'text/plain; charset=utf-8')

    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if self.path.startswith('/tinab'):
            return self._tinab(raw)
        if self.path.split('?')[0] != '/mcp':
            return self._error(404, 'use POST /mcp')
        headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json, text/event-stream',
            'User-Agent': 'nonplayer-bridge/2.0',
        }
        if self.headers.get('Authorization'):
            headers['Authorization'] = self.headers['Authorization']
        name = describe(raw)
        req = urllib.request.Request(MCP_URL, data=raw, headers=headers, method='POST')
        try:
            try:
                resp = urllib.request.urlopen(req, timeout=30)
            except urllib.error.HTTPError as e:
                resp = e
            with resp:
                code, body = resp.status, resp.read()
                ctype = resp.headers.get('Content-Type', 'application/json')
                retry = resp.headers.get('Retry-After')
        except urllib.error.URLError as e:
            # falhou antes de o pedido chegar: o site pode reenviar sem duplicar
            log(f'{name}: sem acesso ao Nonplayer ({e.reason})')
            return self._error(503, f'a ponte não alcançou o Nonplayer: {e.reason}', not_sent=True)
        except (OSError, http.client.HTTPException) as e:
            log(f'{name}: o Nonplayer não respondeu ({e})')
            return self._error(504, f'o Nonplayer não respondeu à ponte: {e}')
        log(f'{name}: HTTP {code}')
        self._send(code, body, ctype, [('Retry-After', retry)] if retry else [])


# Uma thread por conexão: o Chrome abre conexões ociosas de antemão, e com uma
# thread só elas travavam a ponte.
class BridgeServer(http.server.ThreadingHTTPServer):
    daemon_threads = True


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(errors='replace')
    try:
        server = BridgeServer(('127.0.0.1', PORT), BridgeHandler)
    except OSError as e:
        sys.exit(f'Não consegui abrir a porta {PORT} ({e}). A ponte já está aberta em outra janela?')
    print(f'Ponte Nonplayer ligada em http://127.0.0.1:{PORT}')
    print('Deixe esta janela aberta, volte ao site e clique CONECTAR. Ctrl+C para parar.\n', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        log('Ponte encerrada.')


if __name__ == '__main__':
    main()
