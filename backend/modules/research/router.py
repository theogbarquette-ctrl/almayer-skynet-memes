from fastapi import APIRouter, Query
from backend.modules.research.service import ResearchEngine

router = APIRouter()

@router.get("/port-scan")
async def port_scan(target: str = Query(..., description="IP ou Domínio alvo")):
    return await ResearchEngine.scan_ports(target)

@router.get("/web-inspect")
async def web_inspect(url: str = Query(..., description="URL para inspeção profunda")):
    return await ResearchEngine.deep_web_fetch(url)

@router.get("/code-search")
async def code_search(q: str = Query(..., description="Termo ou Regex para busca no workspace")):
    return ResearchEngine.search_local_files(q)
