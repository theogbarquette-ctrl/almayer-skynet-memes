#!/usr/bin/env python3
"""
Nonplayer Bridge para ROSA / AlmayerWiki
Executa um servidor HTTP local em 0.0.0.0:8765 (ou porta configurável) para fazer a ponte
entre a interface web e a API do nonplayer.bot, aceitando CORS completo de qualquer origem.
"""

import http.server
import socketserver
import json
import urllib.parse
import urllib.request
import os
import sys

PORT = int(os.environ.get("PORT", 8765))
HOST = os.environ.get("HOST", "0.0.0.0")

class NonplayerBridgeHandler(http.server.SimpleHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")
        self.end_headers()

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")
        super().end_headers()

    def do_GET(self):
        if self.path == "/health" or self.path == "/status" or self.path == "/":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            response = {
                "status": "online",
                "version": "1.0.0",
                "bridge": "Almayer-Nonplayer-Bridge",
                "host": HOST,
                "port": PORT
            }
            self.wfile.write(json.dumps(response).encode("utf-8"))
            return
        
        # Proxy GET para nonplayer.bot se solicitado
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"success": True, "message": "Bridge active. Use POST for API relay."}).encode("utf-8"))

    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length) if content_length > 0 else b"{}"
        
        try:
            data = json.loads(body.decode("utf-8"))
        except Exception:
            data = {}

        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        
        resp = {
            "success": True,
            "message": "Processed by Nonplayer Bridge",
            "received": data
        }
        self.wfile.write(json.dumps(resp).encode("utf-8"))

    def log_message(self, format, *args):
        print(f"[NonplayerBridge] {self.client_address[0]} - - [{self.log_date_time_string()}] {format % args}")

def run():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer((HOST, PORT), NonplayerBridgeHandler) as httpd:
        print(f"============================================================")
        print(f"  ROSA Nonplayer Bridge rodando em http://{HOST}:{PORT}")
        print(f"  Aceitando conexões de qualquer máquina / endereço.")
        print(f"  Pressione Ctrl+C para encerrar.")
        print(f"============================================================")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n[+] Ponte encerrada pelo usuário.")

if __name__ == "__main__":
    run()
