"""Servidor WebSocket de Chat Global e Sala entre Visitantes
Permite a comunicacao em tempo real entre multiplos visitantes conectados ao ecossistema.
Uso: python chat_server.py [porta] (padrao 8087)
"""
from __future__ import annotations

import asyncio
import json
import websockets

CONNECTED_CLIENTS: set[websockets.WebSocketServerProtocol] = set()

async def register(websocket):
    CONNECTED_CLIENTS.add(websocket)
    print(f"[ChatServer] Novo visitante conectado: {websocket.remote_address}")
    await broadcast_user_count()

async def unregister(websocket):
    CONNECTED_CLIENTS.remove(websocket)
    print(f"[ChatServer] Visitante desconectado: {websocket.remote_address}")
    await broadcast_user_count()

async def broadcast_user_count():
    if not CONNECTED_CLIENTS:
        return
    message = json.dumps({
        "type": "system",
        "content": f"Visitantes online na sala: {len(CONNECTED_CLIENTS)}"
    })
    await asyncio.gather(*[client.send(message) for client in CONNECTED_CLIENTS])

async def chat_handler(websocket):
    await register(websocket)
    try:
        async for message in websocket:
            try:
                data = json.loads(message)
                sender = data.get("sender", "Visitante Anônimo")
                text = data.get("text", "")
                
                payload = json.dumps({
                    "type": "chat",
                    "sender": sender,
                    "text": text
                })
                
                # Transmite para todos os visitantes da sala
                if CONNECTED_CLIENTS:
                    await asyncio.gather(*[client.send(payload) for client in CONNECTED_CLIENTS])
            except Exception as e:
                print(f"[ChatServer] Erro ao processar mensagem: {e}")
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        await unregister(websocket)

async def main():
    port = 8087
    server = await websockets.serve(chat_handler, "127.0.0.1", port)
    print(f"[ChatServer] Sala entre visitantes ativa em ws://127.0.0.1:{port}")
    await server.wait_closed()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n[ChatServer] Sala encerrada.")
