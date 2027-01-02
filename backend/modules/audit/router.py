from fastapi import APIRouter, Query, HTTPException, Body
from typing import Optional, List
from backend.load_tester import run_load
from backend.wordlist_filter import filter_wordlist
from backend.waf_resilience import ENCODERS, PAYLOADS_BASE
from backend.suricata_rules import RULES, emulate_detection
from backend.guard import assert_lab_target, describe_scope, LabTargetError
from backend.jobs import JobManager

router = APIRouter()
jobs = JobManager()

@router.get("/scope")
async def get_scope():
    return describe_scope()

@router.get("/suricata/rules")
async def list_rules():
    return {"rules": RULES}

@router.post("/suricata/emulate")
async def emulate_payload(payload: str = Body(..., embed=True)):
    return emulate_detection(payload)

@router.post("/wordlist/filter")
async def filter_words(
    words: List[str] = Body(...),
    company: str = Body(""),
    top_n: int = Body(100),
    min_len: int = Body(6)
):
    return filter_wordlist(words, company=company, top_n=top_n, min_len=min_len)

@router.post("/load-test/start")
async def start_load_test(
    url: str = Body(...),
    n_requests: int = Body(100),
    concurrency: int = Body(10),
    method: str = Body("GET")
):
    try:
        target = assert_lab_target(url)
    except LabTargetError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    job = jobs.start(
        kind="load_test",
        factory=lambda j: run_load(
            url=target,
            n_requests=n_requests,
            concurrency=concurrency,
            method=method,
            log=lambda msg: j.emit(msg)
        )
    )
    return {"job_id": job.id, "status": "started"}

@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    job = jobs._jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job nao encontrado")
    return job.snapshot()
