"""Modulo 3: load tester assincrono para rate limiting (laboratorio).

Dispara N requisicoes com concorrencia, jitter e rotacao de User-Agent,
medindo RPS, percentis de latencia, 429/403 e buckets por segundo.
"""
from __future__ import annotations

import asyncio
import random
import time

import httpx

from .guard import assert_lab_target
from . import suricata_rules

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1",
    "Mozilla/5.0 (X11; Linux x86_64) Firefox/115.0",
    "Mozilla/5.0 (iPhone; CPU iOS 17_0) Mobile/15E148",
]


def _percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    k = max(0, min(len(ordered) - 1, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return ordered[k]


async def run_load(
    url: str,
    n_requests: int = 100,
    concurrency: int = 10,
    jitter: tuple[float, float] = (0.2, 2.0),
    timeout: float = 10.0,
    method: str = "GET",
    log=None,
) -> dict:
    url = assert_lab_target(url)
    method = method.upper()
    n_requests = max(1, min(int(n_requests), 5000))
    concurrency = max(1, min(int(concurrency), 500))

    def emit(msg: str) -> None:
        if log:
            log(msg)

    emit(f"Alvo: {url} | N={n_requests} | conc={concurrency} | jitter={jitter}")
    sem = asyncio.Semaphore(concurrency)
    stats = {"total": 0, "ok": 0, "rate_limited": 0, "blocked": 0, "errors": 0}
    samples: list[dict] = []
    t0 = time.time()

    async with httpx.AsyncClient(follow_redirects=False, timeout=timeout, verify=False) as client:

        async def one(i: int) -> None:
            async with sem:
                await asyncio.sleep(random.uniform(*jitter))
                ua = random.choice(USER_AGENTS)
                started = time.perf_counter()
                status = None
                err = None
                try:
                    resp = await client.request(method, url, headers={"User-Agent": ua})
                    status = resp.status_code
                except Exception as exc:  # noqa: BLE001
                    err = f"{type(exc).__name__}: {exc}"
                latency_ms = (time.perf_counter() - started) * 1000
                ts = time.time() - t0

                stats["total"] += 1
                if err:
                    stats["errors"] += 1
                elif status == 429:
                    stats["rate_limited"] += 1
                elif status == 403:
                    stats["blocked"] += 1
                else:
                    stats["ok"] += 1

                samples.append({
                    "i": i,
                    "status": status,
                    "error": err,
                    "latency_ms": round(latency_ms, 1),
                    "ts": round(ts, 3),
                    "ua": ua,
                })
                if stats["total"] % max(1, n_requests // 20) == 0 or stats["total"] == n_requests:
                    emit(
                        f"progresso {stats['total']}/{n_requests} | ok={stats['ok']} "
                        f"429={stats['rate_limited']} 403={stats['blocked']} err={stats['errors']}"
                    )

        await asyncio.gather(*(one(i) for i in range(n_requests)))

    elapsed = max(time.time() - t0, 0.001)
    latencies = [s["latency_ms"] for s in samples if s["error"] is None]

    # Buckets por segundo (RPS e status por segundo)
    buckets: dict[int, dict] = {}
    for s in samples:
        sec = int(s["ts"])
        b = buckets.setdefault(sec, {"sec": sec, "count": 0, "ok": 0, "rate_limited": 0, "blocked": 0, "errors": 0})
        b["count"] += 1
        if s["error"]:
            b["errors"] += 1
        elif s["status"] == 429:
            b["rate_limited"] += 1
        elif s["status"] == 403:
            b["blocked"] += 1
        else:
            b["ok"] += 1

    timeline = [buckets[k] for k in sorted(buckets)]
    rps = stats["total"] / elapsed
    peak_rps = max((b["count"] for b in timeline), default=0)

    # Contexto temporal para regras 1000005 (UA rotation) e 1000004 (brute force)
    max_ua_30s = 0
    max_login_10s = 0
    for s in samples:
        window = [o for o in samples if s["ts"] - 30 <= o["ts"] <= s["ts"]]
        max_ua_30s = max(max_ua_30s, len({o["ua"] for o in window}))
        window10 = [o for o in samples if s["ts"] - 10 <= o["ts"] <= s["ts"]]
        max_login_10s = max(max_login_10s, len(window10))

    is_login_post = method == "POST" and "/login" in url
    ctx = {
        "ua_distinct_30s": max_ua_30s,
        "login_requests_10s": max_login_10s if is_login_post else 0,
    }
    rules = suricata_rules.evaluate("", context=ctx)
    rules_triggered = [r for r in rules if r["matched"]]

    alert = None
    if stats["rate_limited"] == 0 and stats["total"] > 20:
        alert = "Rate limiting NAO disparou — configuracao potencialmente vulneravel."
        emit("ALERTA: " + alert)
    elif stats["rate_limited"] > 0:
        emit(f"Rate limiting ativo: {stats['rate_limited']} respostas 429.")

    emit(
        f"Fim: {stats['total']} reqs em {elapsed:.1f}s | RPS medio={rps:.1f} "
        f"| pico={peak_rps}/s | p95={_percentile(latencies, 95):.0f}ms"
    )

    return {
        "url": url,
        "method": method,
        "stats": stats,
        "elapsed_s": round(elapsed, 2),
        "rps": round(rps, 1),
        "peak_rps": peak_rps,
        "latency_ms": {
            "p50": round(_percentile(latencies, 50), 1),
            "p95": round(_percentile(latencies, 95), 1),
            "p99": round(_percentile(latencies, 99), 1),
            "max": round(max(latencies), 1) if latencies else 0.0,
        },
        "timeline": timeline,
        "temporal_context": ctx,
        "rules_triggered": rules_triggered,
        "alert": alert,
        "samples": samples[-200:],
    }
