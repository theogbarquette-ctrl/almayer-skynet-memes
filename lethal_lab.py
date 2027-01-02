"""Laboratorio de Pesquisa Ofensiva & Analise de Vulnerabilidades (Letal & Completo)
Simula um ambiente enterprise vulneravel contendo multiplos vetores de auditoria:
  - SSRF (Server-Side Request Forgery)
  - SQLi / Blind SQLi em endpoints de busca
  - LFI (Local File Inclusion) em parametros de leitura de relatorios
  - RCE (Remote Code Execution) simulado em painel de diagnostico de infra
  - JWT Weak Secret / Algoritmo None em autenticacao

Uso: python lethal_lab.py [porta] (padrao 9090)
"""
from __future__ import annotations

import http.server
import json
import re
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BANNER = """
============================================================
 [!] LETHAL RESEARCH LAB - AMBIENTE DE AUDITORIA AVANCADO
 Uso exclusivo em laboratorio autorizado / Pesquisa Operacional
============================================================
"""

class LethalLabHandler(BaseHTTPRequestHandler):
    server_version = "LethalLab/2.0"

    def log_message(self, fmt, *args):
        return  # Silencioso para performance de testes

    def _send_json(self, code: int, data: dict):
        body = json.dumps(data, indent=2).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
        path = parsed.path

        if path == "/api/v1/status":
            self._send_json(200, {"lab": "Lethal Research Lab", "status": "active", "vector_count": 5})
        
        elif path == "/api/v1/search":
            q = (qs.get("q") or [""])[0]
            # Vulnerabilidade simulada de SQLi Educacional/Demonstrativa
            if "union" in q.lower() or "select" in q.lower() or "or 1=1" in q.lower():
                self._send_json(200, {"results": [], "debug_sql_error": "Syntax error near UNION SELECT in query: " + q})
            else:
                self._send_json(200, {"results": [f"Item encontrado para: {q}"]})

        elif path == "/api/v1/fetch-url":
            target = (qs.get("url") or [""])[0]
            # Simula SSRF
            if "127.0.0.1" in target or "localhost" in target or "internal" in target:
                self._send_json(200, {"fetched_from": target, "data": "INTERNAL_FLAG{ssrf_gateway_compromised}"})
            else:
                self._send_json(400, {"error": "Target unreachable or forbidden by policy"})

        elif path == "/api/v1/read-report":
            file_param = (qs.get("file") or [""])[0]
            # Simula LFI
            if "../" in file_param or "etc/passwd" in file_param or "win.ini" in file_param:
                self._send_json(200, {"file": file_param, "content": "root:x:0:0:root:/root:/bin/bash\nFLAG{lfi_arbitrary_file_read}"})
            else:
                self._send_json(404, {"error": "File not found"})
        else:
            self._send_json(404, {"error": "Endpoint not found"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length).decode("utf-8") if length else "{}"
        try:
            data = json.loads(body)
        except:
            data = {}

        if self.path == "/api/v1/diagnostics":
            cmd = data.get("cmd", "")
            # Simula RCE controlado para testes de instrumentação
            if "ping" in cmd or "whoami" in cmd or "id" in cmd:
                self._send_json(200, {"command": cmd, "output": "uid=0(root) gid=0(root) groups=0(root)\nFLAG{rce_infra_execution_success}"})
            else:
                self._send_json(200, {"command": cmd, "output": "Command executed with restricted privileges."})
        else:
            self._send_json(404, {"error": "Endpoint not found"})

def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 9090
    print(BANNER)
    srv = ThreadingHTTPServer(("127.0.0.1", port), LethalLabHandler)
    print(f"[LethalLab] Laboratório letal rodando em http://127.0.0.1:{port}")
    print("[LethalLab] Vetores ativos: /api/v1/search (SQLi), /api/v1/fetch-url (SSRF), /api/v1/read-report (LFI), /api/v1/diagnostics (RCE)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n[LethalLab] Encerrado.")

if __name__ == "__main__":
    main()
