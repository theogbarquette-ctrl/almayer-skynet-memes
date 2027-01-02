"""Gerenciador de jobs assincronos com log em tempo real (polling pelo painel)."""
from __future__ import annotations

import asyncio
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable


@dataclass
class Job:
    id: str
    kind: str
    status: str = "queued"
    logs: list[dict] = field(default_factory=list)
    result: Any = None
    error: str | None = None
    created: float = field(default_factory=time.time)
    started: float | None = None
    finished: float | None = None
    task: asyncio.Task | None = None

    def emit(self, msg: str, level: str = "info") -> None:
        self.logs.append({
            "ts": round(time.time() - self.created, 3),
            "level": level,
            "msg": str(msg)[:2000],
        })

    def snapshot(self, max_logs: int = 400) -> dict:
        elapsed = (self.finished or time.time()) - (self.started or self.created)
        return {
            "id": self.id,
            "kind": self.kind,
            "status": self.status,
            "logs": self.logs[-max_logs:],
            "result": self.result if self.status in ("done", "error", "cancelled") else None,
            "error": self.error,
            "elapsed_s": round(max(elapsed, 0.0), 2),
        }


class JobManager:
    def __init__(self, keep: int = 60, ttl_s: float = 3600.0):
        self._jobs: dict[str, Job] = {}
        self._keep = keep
        self._ttl = ttl_s

    def _gc(self) -> None:
        now = time.time()
        done = [
            j for j in self._jobs.values()
            if j.status in ("done", "error", "cancelled")
        ]
        done.sort(key=lambda j: j.finished or j.created)
        while len(done) > self._keep:
            old = done.pop(0)
            self._jobs.pop(old.id, None)
        for j in done:
            if j.finished and now - j.finished > self._ttl:
                self._jobs.pop(j.id, None)

    def start(
        self,
        kind: str,
        factory: Callable[["Job"], Awaitable[Any]],
    ) -> Job:
        self._gc()
        job = Job(id=uuid.uuid4().hex[:12], kind=kind)
        self._jobs[job.id] = job
        job.emit(f"job {job.id} criado ({kind})")

        async def runner() -> None:
            job.status = "running"
            job.started = time.time()
            try:
                job.result = await factory(job)
                job.status = "done"
                job.emit("job concluido")
            except asyncio.CancelledError:
                job.status = "cancelled"
                job.emit("job cancelado", "warn")
                raise
            except Exception as exc:  # noqa: BLE001
                job.status = "error"
                job.error = f"{type(exc).__name__}: {exc}"
                job.emit(f"ERRO: {job.error}", "error")
            finally:
                job.finished = time.time()

        try:
            loop = asyncio.get_running_loop()
        except RuntimeError as exc:
            raise RuntimeError(
                "JobManager.start exige um event loop ativo (endpoint async)"
            ) from exc

        job.task = loop.create_task(runner())
        return job

    def get(self, job_id: str) -> Job | None:
        return self._jobs.get(job_id)

    def cancel(self, job_id: str) -> bool:
        job = self._jobs.get(job_id)
        if job and job.task and not job.task.done():
            job.task.cancel()
            return True
        return False

    def list_recent(self, limit: int = 20) -> list[dict]:
        jobs = sorted(self._jobs.values(), key=lambda j: j.created, reverse=True)[:limit]
        return [
            {
                "id": j.id,
                "kind": j.kind,
                "status": j.status,
                "created": round(j.created, 3),
                "elapsed_s": round(((j.finished or time.time()) - j.created), 2),
            }
            for j in jobs
        ]


manager = JobManager()
