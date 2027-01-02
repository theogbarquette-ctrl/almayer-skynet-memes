"""Guarda de escopo: o laboratorio so aceita alvos privados/localhost.

Qualquer URL publica e recusada, salvo se o host estiver em LAB_ALLOW_HOSTS.
Isso evita que o painel seja usado como plataforma de ataque contra terceiros.
"""
from __future__ import annotations

import ipaddress
import os
import socket
from urllib.parse import urlparse


class LabTargetError(ValueError):
    """Alvo fora do escopo de laboratorio."""


def _env_allow_hosts() -> set[str]:
    raw = os.environ.get("LAB_ALLOW_HOSTS", "")
    return {h.strip().lower() for h in raw.split(",") if h.strip()}


def _is_lab_ip(ip: ipaddress._BaseAddress) -> bool:
    return bool(
        ip.is_loopback
        or ip.is_private
        or ip.is_link_local
        or ip.is_unspecified
    )


def assert_lab_target(url: str) -> str:
    """Valida e devolve a URL normalizada; levanta LabTargetError se fora do lab."""
    if not url or not url.strip():
        raise LabTargetError("URL vazia")
    url = url.strip()
    if "://" not in url:
        url = "http://" + url
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise LabTargetError("Apenas http/https sao permitidos")
    host = (parsed.hostname or "").lower()
    if not host:
        raise LabTargetError("Host ausente na URL")

    if host in ("localhost", "127.0.0.1", "::1"):
        return url
    if host in _env_allow_hosts():
        return url

    # Resolve e valida todos os IPs: bloqueia DNS rebinding para IP publico
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise LabTargetError(f"Host nao resolvivel: {host} ({exc})") from exc

    ips = {info[4][0] for info in infos}
    for raw_ip in ips:
        ip = ipaddress.ip_address(raw_ip.split("%")[0])
        if not _is_lab_ip(ip):
            raise LabTargetError(
                f"Alvo fora do laboratorio: {host} -> {ip}. "
                "Use localhost/rede privada ou defina LAB_ALLOW_HOSTS."
            )
    return url


def describe_scope() -> dict:
    return {
        "allowed": ["localhost", "127.0.0.1", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "169.254.0.0/16"],
        "extra_hosts": sorted(_env_allow_hosts()),
        "note": "Somente alvos de laboratorio. Requisicoes a IPs publicos sao bloqueadas.",
    }
