import importlib
import pkgutil
from fastapi import FastAPI
from backend import modules

def load_plugins(app: FastAPI):
    """Varre o pacote modules e registra automaticamente os routers de cada plugin."""
    try:
        for _, module_name, is_pkg in pkgutil.iter_modules(modules.__path__, modules.__name__ + "."):
            if is_pkg:
                try:
                    router_module = importlib.import_module(f"{module_name}.router")
                    if hasattr(router_module, "router"):
                        prefix = f"/api/{module_name.split('.')[-1]}"
                        app.include_router(router_module.router, prefix=prefix, tags=[module_name.split('.')[-1]])
                        print(f"[PluginLoader] Módulo carregado com sucesso: {module_name}")
                except Exception as e:
                    print(f"[PluginLoader] Erro ao carregar o módulo {module_name}: {e}")
    except Exception as e:
        print(f"[PluginLoader] Diretório de módulos não encontrado ou vazio: {e}")
