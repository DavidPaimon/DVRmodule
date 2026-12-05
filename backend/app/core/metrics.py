from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest

CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8"
BUCKETS = (0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20)


class Metrics:
    """Registro propio por app; las etiquetas son plantillas de ruta (cardinalidad acotada)."""

    def __init__(self) -> None:
        self.registry = CollectorRegistry()
        self.requests = Counter(
            "dvr_http_requests_total", "Peticiones HTTP", ["method", "route", "status"],
            registry=self.registry,
        )
        self.latency = Histogram(
            "dvr_http_request_seconds", "Latencia HTTP", ["method", "route"],
            buckets=BUCKETS, registry=self.registry,
        )
        self.upstream = Counter(
            "dvr_upstream_requests_total", "Llamadas a upstream", ["upstream", "outcome"],
            registry=self.registry,
        )
        self.upstream_latency = Histogram(
            "dvr_upstream_seconds", "Latencia upstream", ["upstream"],
            buckets=BUCKETS, registry=self.registry,
        )

    def observe_request(self, method: str, route: str, status: int, seconds: float) -> None:
        self.requests.labels(method, route, str(status)).inc()
        self.latency.labels(method, route).observe(seconds)

    def observe_upstream(self, upstream: str, outcome: str, seconds: float) -> None:
        self.upstream.labels(upstream, outcome).inc()
        self.upstream_latency.labels(upstream).observe(seconds)

    def render(self) -> bytes:
        return generate_latest(self.registry)
