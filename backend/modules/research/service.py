import asyncio
import socket
import re
from pathlib import Path
import httpx

class ResearchEngine:
    
    @staticmethod
    async def scan_ports(target: str, ports: list[int] = [21, 22, 80, 443, 8080, 3000]):
        """Executa varredura rápida de portas TCP no alvo especificado."""
        results = {}
        for port in ports:
            coro = asyncio.open_connection(target, port)
            try:
                reader, writer = await asyncio.wait_for(coro, timeout=1.0)
                results[port] = "ABERTO"
                writer.close()
                await writer.wait_closed()
            except (asyncio.TimeoutError, socket.gaierror, ConnectionRefusedError):
                results[port] = "FECHADO"
        return {"target": target, "scan_results": results}

    @staticmethod
    async def deep_web_fetch(url: str):
        """Coleta metadados, cabeçalhos e trechos textuais de um alvo web para análise."""
        async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
            try:
                response = await client.get(url)
                return {
                    "url": url,
                    "status_code": response.status_code,
                    "headers": dict(response.headers),
                    "content_snippet": response.text[:1000]
                }
            except Exception as e:
                return {"url": url, "error": str(e)}

    @staticmethod
    def search_local_files(query: str, root_dir: str = "."):
        """Pesquisa por padrões de texto (Regex) em arquivos locais do workspace."""
        matches = []
        path = Path(root_dir)
        pattern = re.compile(query, re.IGNORECASE)
        
        for file_path in path.rglob("*"):
            if file_path.is_file() and not any(p in file_path.parts for p in ['.git', '__pycache__', 'node_modules', 'frontend']):
                try:
                    content = file_path.read_text(encoding='utf-8', errors='ignore')
                    for line_num, line in enumerate(content.splitlines(), 1):
                        if pattern.search(line):
                            matches.append({
                                "file": str(file_path),
                                "line": line_num,
                                "content": line.strip()
                            })
                except Exception:
                    continue
        return {"query": query, "total_matches": len(matches), "matches": matches[:50]}
