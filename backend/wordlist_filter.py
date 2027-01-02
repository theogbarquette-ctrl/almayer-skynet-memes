"""Modulo 2: filtro estatistico de wordlist por previsibilidade humana.

Pontua cada senha por probabilidade de uso corporativo (seeds, estacoes+ano,
padroes de teclado, leetspeak previsivel, sufixo de policy) e devolve o top-N
com o motivo de cada ponto. Uso defensivo: priorizar o que auditar/bloquear.
"""
from __future__ import annotations

import re

KEYBOARD_PATTERNS = [
    "qwerty", "asdf", "zxcv", "1234", "qazwsx",
    "!@#$", "0987", "poiu",
]

CORPORATE_SEEDS = [
    "welcome", "password", "admin", "changeme",
    "summer", "winter", "spring", "fall",
    "monday", "friday",
]

_SEASON_YEAR = re.compile(
    r"(summer|winter|spring|fall|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\d{2,4}"
)
_POLICY_SUFFIX = re.compile(r"[!@#]\d*$")
_LEET_MAP = str.maketrans({"@": "a", "3": "e", "0": "o", "$": "s", "1": "i", "5": "s", "7": "t"})

# Mitigacoes correspondentes (defesa)
MITIGATIONS = {
    "empresa": "Rejeitar senhas que contenham o nome da empresa (identity seeding).",
    "estacao_ano": "Rejeitar estacao/mes + ano (summer2024) - altissima previsibilidade.",
    "seed_corporativo": "Bloquear seeds corporativos e derivacoes por leetspeak.",
    "teclado": "Bloquear sequencias de teclado (qwerty/asdf/1234) e giros de tecla.",
    "leetspeak": "Normalizar leetspeak antes de checar a lista de senhas banidas.",
    "sufixo_policy": "Nao aceitar sufixo trivial (!, @, #, 1) para satisfazer policy.",
    "tamanho_minimo": "Recusar exatamente o minimo do policy (8 chars) sem entropia extra.",
}

WEIGHTS = {
    "empresa": 5,
    "estacao_ano": 4,
    "seed_corporativo": 3,
    "teclado": 2,
    "leetspeak": 3,
    "sufixo_policy": 2,
    "tamanho_minimo": 1,
}


def _deleet(pwd: str) -> str:
    return pwd.lower().translate(_LEET_MAP)


def score_password(pwd: str, company: str = "") -> tuple[int, list[str]]:
    """Devolve (score, reasons) - reasons sao as chaves de MITIGATIONS."""
    score = 0
    reasons: list[str] = []
    low = pwd.lower()
    deleet = _deleet(pwd)

    if company and company.lower() in low:
        score += WEIGHTS["empresa"]
        reasons.append("empresa")

    if _SEASON_YEAR.search(low):
        score += WEIGHTS["estacao_ano"]
        reasons.append("estacao_ano")

    if any(seed in low for seed in CORPORATE_SEEDS):
        score += WEIGHTS["seed_corporativo"]
        reasons.append("seed_corporativo")

    if any(pat in low for pat in KEYBOARD_PATTERNS):
        score += WEIGHTS["teclado"]
        reasons.append("teclado")

    if any(seed in deleet for seed in CORPORATE_SEEDS) and not any(seed in low for seed in CORPORATE_SEEDS):
        score += WEIGHTS["leetspeak"]
        reasons.append("leetspeak")

    if _POLICY_SUFFIX.search(pwd):
        score += WEIGHTS["sufixo_policy"]
        reasons.append("sufixo_policy")

    if len(pwd) == 8:
        score += WEIGHTS["tamanho_minimo"]
        reasons.append("tamanho_minimo")

    return score, reasons


def filter_wordlist(
    lines: list[str],
    company: str = "",
    top_n: int = 100,
    min_len: int = 6,
) -> dict:
    """Filtra e ordena a wordlist por score de previsibilidade."""
    scored: list[dict] = []
    seen: set[str] = set()
    total = 0
    for raw in lines:
        pwd = (raw or "").strip()
        if not pwd:
            continue
        total += 1
        if len(pwd) < min_len or pwd in seen:
            continue
        seen.add(pwd)
        score, reasons = score_password(pwd, company)
        scored.append({"password": pwd, "score": score, "reasons": reasons})

    scored.sort(key=lambda x: (-x["score"], x["password"]))
    top = scored[:top_n]

    histogram: dict[str, int] = {}
    for item in top:
        for r in item["reasons"]:
            histogram[r] = histogram.get(r, 0) + 1
        if not item["reasons"]:
            histogram["sem_padrao"] = histogram.get("sem_padrao", 0) + 1

    return {
        "total_input": total,
        "unique": len(seen),
        "returned": len(top),
        "top": top,
        "histogram": histogram,
        "mitigations": MITIGATIONS,
        "weights": WEIGHTS,
    }


def catalog() -> dict:
    return {
        "keyboard_patterns": KEYBOARD_PATTERNS,
        "corporate_seeds": CORPORATE_SEEDS,
        "weights": WEIGHTS,
        "mitigations": MITIGATIONS,
    }
