"""Alvo de laboratorio: simula um WAF ingenuo baseado em regex.

Serve para demonstrar/validar o dashboard localmente (sem tocar em nada externo).
Modelo de defesa simulado (propositalmente fraco):
  - decodifica URL apenas 1x
  - regex case-sensitive
  - nao remove comentarios /**/
  - nao decodifica %uXXXX
Logo: raw e url simples sao bloqueados; double_url, mixed_case, comment, unicode
passam -> exatamente os gaps que a aba 01 deve revelar.

Uso: python lab_target.py [porta]   (padrao 8080)
"""
from __future__ import annotations

import re
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BLOCK_RE = re.compile(r"('\s*(?:or|union|select|drop|and)\b)|(@@version)", re.IGNORECASE)
WAF_SIGNATURE = "naive-regex-waf/1.0 (url-decode 1x, case-sensitive)"

REQUESTS: list[dict] = []


class Handler(BaseHTTPRequestHandler):
    server_version = "LabTarget/1.0"

    def log_message(self, fmt, *args):  # silencioso
        return

    def _send(self, code: int, body: str) -> None:
        raw = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("X-WAF", WAF_SIGNATURE)
        self.end_headers()
        self.wfile.write(raw)

    def _waf_check(self, value: str) -> bool:
        """Retorna True se deve bloquear. Fracamente: 1 decode, case-sensitive."""
        decoded_once = urllib.parse.unquote(value)
        REQUESTS.append({"value": value, "decoded_once": decoded_once})
        del REQUESTS[:-500]
        # sem /i: mistura de caixa escapa; sem strip de /**/: comentario escapa
        return bool(re.search(r"('\s*(?:OR|UNION|SELECT|DROP|AND)\b)|@@version", decoded_once))

    def do_GET(self):  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
        value = (qs.get("q") or [""])[0]
        if parsed.path.startswith("/search"):
            if self._waf_check(value):
                self._send(403, "blocked by " + WAF_SIGNATURE)
            else:
                self._send(200, "search ok")
            return
        self._send(200, "lab target up")

    def do_POST(self):  # noqa: N802
        length = int(self.headers.get("Content-Length") or 0)
        if length:
            self.rfile.read(length)
        if self.path.startswith("/login"):
            self._send(401, "invalid credentials")
            return
        self._send(200, "ok")


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"[lab_target] WAF simulado em http://127.0.0.1:{port} (Ctrl+C para sair)")
    print(f"[lab_target] endpoints: GET /search?q=...  |  POST /login")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n[lab_target] encerrado")


if __name__ == "__main__":
    main()
