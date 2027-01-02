from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.core.plugin_loader import load_plugins

app = FastAPI(
    title="Almayer-Skynet-Memes Core",
    description="Plataforma de Gestão de Operações de Rede e Automação de Infraestrutura",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Carrega todos os plugins de infraestrutura de forma dinâmica
load_plugins(app)

@app.get("/health")
async def health_check():
    return {"status": "operational", "platform": "Almayer-Skynet-Memes Core"}
