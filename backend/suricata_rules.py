"""Modulo 4: regras de deteccao (Suricata) + emulacao em Python.

As regras sao as do laboratorio (sids 1000001-1000005) mais uma regra
canonica de normalizacao (sid 9000001) que mostra como fechar os gaps.
A emulacao permite que o painel diga, para cada payload x encoding,
quais assinaturas disparariam.
"""
from __future__ import annotations

import re
import urllib.parse

RULES: list[dict] = [
    {
        "sid": 1000001,
        "msg": "SQLi Double URL Encoded",
        "category": "sql-injection",
        "severity": "high",
        "kind": "content",
        "rule": (
            'alert http any any -> any any (\n'
            '  msg:"SQLi Double URL Encoded";\n'
            '  flow:to_server,established;\n'
            '  content:"%25"; content:"27"; distance:0;\n'
            '  content:"OR"; nocase; distance:0; within:20;\n'
            '  sid:1000001; rev:1;\n'
            ')'
        ),
        "detects": "Double URL encoding (%2527) de aspas seguida de OR/AND.",
    },
    {
        "sid": 1000002,
        "msg": "SQLi UNION via Comment Bypass",
        "category": "sql-injection",
        "severity": "critical",
        "kind": "pcre",
        "rule": (
            'alert http any any -> any any (\n'
            '  msg:"SQLi UNION via Comment Bypass";\n'
            '  flow:to_server,established;\n'
            '  pcre:"/(?:UN|%55%4e)(?:\\/\\*.*?\\*\\/|%2f%2a.*?%2a%2f)*(?:ION|%49%4f%4e)/i";\n'
            '  sid:1000002; rev:1;\n'
            ')'
        ),
        "detects": "UNION SELECT com comentarios inline (/**/) ou percent-encoding de letras.",
    },
    {
        "sid": 1000003,
        "msg": "SQLi Mixed Case Evasion",
        "category": "sql-injection",
        "severity": "high",
        "kind": "pcre",
        "rule": (
            'alert http any any -> any any (\n'
            '  msg:"SQLi Mixed Case Evasion";\n'
            '  flow:to_server,established;\n'
            '  pcre:"/(?i)(?:%27|\')\\s*(?:or|and|union|select|drop|insert|update|delete)\\b/";\n'
            '  sid:1000003; rev:1;\n'
            ')'
        ),
        "detects": "Aspas (literal ou %27) seguida de palavra-chave SQL em qualquer caixa.",
    },
    {
        "sid": 1000004,
        "msg": "Brute Force Login Attempt",
        "category": "credential-abuse",
        "severity": "high",
        "kind": "threshold",
        "rule": (
            'alert http any any -> any any (\n'
            '  msg:"Brute Force Login Attempt";\n'
            '  flow:to_server,established;\n'
            '  content:"POST"; http_method;\n'
            '  content:"/login"; http_uri;\n'
            '  threshold:type threshold, track by_src, count 5, seconds 10;\n'
            '  sid:1000004; rev:1;\n'
            ')'
        ),
        "detects": ">5 POST /login por origem em 10s (exige agregacao temporal).",
    },
    {
        "sid": 1000005,
        "msg": "User-Agent Rotation Detected",
        "category": "evasion",
        "severity": "medium",
        "kind": "threshold",
        "rule": (
            'alert http any any -> any any (\n'
            '  msg:"User-Agent Rotation Detected";\n'
            '  flow:to_server,established;\n'
            '  threshold:type threshold, track by_src, count 3, seconds 30;\n'
            '  xbits:set,ua_rotation,track ip_src,expire 60;\n'
            '  sid:1000005; rev:1;\n'
            ')'
        ),
        "detects": ">3 User-Agents distintos do mesmo IP em 30s (rotacao de UA).",
    },
    {
        "sid": 9000001,
        "msg": "SQLi Normalized (pos-normalizacao canonica)",
        "category": "sql-injection",
        "severity": "critical",
        "kind": "recommended",
        "rule": (
            'alert http any any -> any any (\n'
            '  msg:"SQLi Normalized (encoding-agnostic)";\n'
            '  flow:to_server,established;\n'
            '  # normalizacao: unicode-decode -> url-decode recursivo -> remover /*..*/\n'
            '  #                -> casefold -> match\n'
            '  pcre:"/(?:%27|\')\\s*|\\b(?:or|and|union|select|drop|insert|update|delete)\\b/i";\n'
            '  sid:9000001; rev:1;\n'
            ')'
        ),
        "detects": "Recomendada: aplica normalizacao completa antes do match (pega qualquer encoding).",
    },
]

_RULE_BY_SID = {r["sid"]: r for r in RULES}

_RE_UNION_COMMENT = re.compile(
    r"(?:un|%55%4e)(?:/\*.*?\*/|%2f%2a.*?%2a%2f)*(?:ion|%49%4f%4e)",
    re.IGNORECASE,
)
_RE_DOUBLE_OR = re.compile(r"%2527.{0,20}?(?:or|and)\b", re.IGNORECASE)
_RE_MIXED_SQLI = re.compile(
    r"(?:%27|')\s*(?:or|and|union|select|drop|insert|update|delete)\b",
    re.IGNORECASE,
)
_RE_SQLI_NORMALIZED = re.compile(
    r"(?:'|%27)\s*(?:or|and|union|select|drop|insert|update|delete)\b"
    r"|union\s+select|drop\s+table|@@version",
    re.IGNORECASE,
)


def _normalize(value: str) -> str:
    """Normalizacao canonica: unicode -> url recursivo -> comentarios -> casefold."""
    value = re.sub(r"%u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), value)
    for _ in range(5):
        nxt = urllib.parse.unquote(value)
        if nxt == value:
            break
        value = nxt
    value = re.sub(r"/\*.*?\*/", "", value, flags=re.DOTALL)
    return value.casefold()


def _hit(sid: int, matched: bool, reason: str, extra: dict | None = None) -> dict:
    rule = _RULE_BY_SID[sid]
    out = {
        "sid": sid,
        "msg": rule["msg"],
        "category": rule["category"],
        "severity": rule["severity"],
        "kind": rule["kind"],
        "matched": matched,
        "reason": reason,
    }
    if extra:
        out.update(extra)
    return out


def evaluate(value: str, *, method: str = "GET", uri: str = "", context: dict | None = None) -> list[dict]:
    """Avalia uma entrada (valor ja codificado) contra todas as regras.

    context permite informar dados temporais, ex.:
      {"login_requests_10s": 6, "ua_distinct_30s": 4, "ua": "..."}
    """
    ctx = context or {}
    out: list[dict] = [
        _hit(
            1000001,
            bool(_RE_DOUBLE_OR.search(value)),
            "casa %2527 seguido de OR/AND em ate 20 chars",
        ),
        _hit(
            1000002,
            bool(_RE_UNION_COMMENT.search(value)),
            "casa UN/ION com comentarios ou %55%4e/%49%4f%4e",
        ),
        _hit(
            1000003,
            bool(_RE_MIXED_SQLI.search(value)),
            "casa aspas + palavra-chave SQL (case-insensitive)",
        ),
    ]

    login_10s = int(ctx.get("login_requests_10s", 0))
    out.append(
        _hit(
            1000004,
            login_10s > 5,
            f"POST /login em 10s = {login_10s} (limit 5)"
            if login_10s
            else "requer agregacao temporal (nao avaliado isoladamente)",
        )
    )
    ua_n = int(ctx.get("ua_distinct_30s", 0))
    out.append(
        _hit(
            1000005,
            ua_n > 3,
            f"UAs distintos em 30s = {ua_n} (limit 3)"
            if ua_n
            else "requer agregacao temporal (nao avaliado isoladamente)",
        )
    )

    normalized = _normalize(value)
    out.append(
        _hit(
            9000001,
            bool(_RE_SQLI_NORMALIZED.search(normalized)),
            f"apos normalizacao: {normalized[:60]!r}",
            {"normalized": normalized},
        )
    )
    return out


def catalog() -> list[dict]:
    return [dict(r) for r in RULES]


def triggered_sids(value: str, **ctx) -> list[int]:
    return [r["sid"] for r in evaluate(value, **ctx) if r["matched"]]
