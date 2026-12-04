import ipaddress

from fastapi import Request

Network = ipaddress.IPv4Network | ipaddress.IPv6Network


def parse_networks(proxies: list[str]) -> list[Network]:
    return [ipaddress.ip_network(p, strict=False) for p in proxies]


def _addr(raw: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    try:
        return ipaddress.ip_address(raw.strip())
    except ValueError:
        return None


def client_ip(request: Request) -> str:
    """IP del socket; X-Forwarded-For solo si el par directo es un proxy de confianza."""
    peer = request.client.host if request.client else "-"
    trusted: list[Network] = request.app.state.trusted_proxies
    peer_addr = _addr(peer)
    if not trusted or peer_addr is None or not any(peer_addr in n for n in trusted):
        return peer
    chain = request.headers.get("x-forwarded-for", "").split(",")
    for raw in reversed(chain):
        addr = _addr(raw)
        if addr is None:
            return peer
        if not any(addr in n for n in trusted):
            return str(addr)
    return peer
