import ipaddress
import logging
import re
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ACTION_RE = re.compile(r"[A-Za-z0-9]+(?:Action|Acction|SuBiao)_[A-Za-z0-9_]+")
ORIGIN_RE = re.compile(r"https?://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:\d{1,5})?")
REST_PREFIX_RE = re.compile(r"[A-Za-z][A-Za-z0-9_-]*")
GW_TRIPLET_RE = re.compile(r"(gateway|user|storage|login)/\d{1,4}/\d{1,6}")
HOST_RE = re.compile(r"[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?")
PORT_MAP_RE = re.compile(r"\d{1,5}:\d{1,5}(;\d{1,5}:\d{1,5})*")
REDIS_SCHEMES = ("redis", "rediss", "unix")
PLACEHOLDER_MARK = "cambia-esto"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    cms_base_url: str
    cms_media_url: str = ""
    session_secret: str = Field(min_length=32)
    session_secret_previous: str = ""
    cookie_secure: bool = True
    session_cookie_name: str = "dvr_session"
    csrf_cookie_name: str = "dvr_csrf"
    allowed_origins: list[str] = []
    extra_allowed_actions: list[str] = []
    session_ttl_seconds: int = 8 * 3600
    session_idle_seconds: int = 2 * 3600
    cms_timeout_seconds: float = 20.0
    max_request_body_bytes: int = 1_048_576
    max_auth_body_bytes: int = 8 * 1024
    max_upload_bytes: int = Field(default=10 * 1024 * 1024, ge=1024)
    max_upload_parts: int = Field(default=10, ge=1, le=100)
    default_body_encoding: Literal["form", "json", "json-field"] = "form"
    max_upstream_json_bytes: int = 20 * 1024 * 1024
    me_cache_ttl_seconds: int = 300
    login_max_attempts: int = 5
    login_max_attempts_per_account: int = 10
    login_window_seconds: int = 300
    media_stream_port: int = 6604
    media_lookup_port: int = 6605
    media_storage_port: int = 6611
    media_port_offset: int = 0  # 10000 si el CMS expone HTTPS como puerto+10000
    media_max_streams_per_session: int = 12
    media_max_download_bytes: int = 2 * 1024 * 1024 * 1024
    media_max_image_bytes: int = 20 * 1024 * 1024
    media_max_streams_total: int = 200
    media_lookup_cache_ttl_seconds: float = 8.0
    media_lookup_rate_per_minute: int = 30
    redis_url: str = ""
    store_timeout_seconds: float = Field(default=1.0, gt=0, le=30)
    servers_cache_ttl_seconds: int = Field(default=60, ge=1, le=3600)
    extra_allowed_rest_prefixes: list[str] = []
    extra_allowed_gw: list[str] = []
    cms_allowed_hosts: list[str] = []
    cms_gw_scheme: str = "http"
    cms_gw_body_content_type: str = "application/x-www-form-urlencoded; charset=UTF-8"
    cms_https_port_map: str = ""
    trusted_proxies: list[str] = []
    log_level: str = "INFO"
    metrics_enabled: bool = True
    ready_timeout_seconds: float = Field(default=2.0, gt=0, le=30)

    @field_validator("session_secret", "session_secret_previous")
    @classmethod
    def _strong_secret(cls, value: str) -> str:
        for secret in filter(None, (s.strip() for s in value.split(","))):
            if PLACEHOLDER_MARK in secret.lower():
                raise ValueError("SESSION_SECRET es el valor de ejemplo; genera uno aleatorio")
            if len(secret) < 32:
                raise ValueError("los secretos de sesión requieren al menos 32 caracteres")
        return value

    @field_validator("allowed_origins")
    @classmethod
    def _valid_origins(cls, value: list[str]) -> list[str]:
        for origin in value:
            if not ORIGIN_RE.fullmatch(origin):
                raise ValueError(f"ALLOWED_ORIGINS inválido: {origin!r}")
        return value

    @field_validator("extra_allowed_actions")
    @classmethod
    def _valid_actions(cls, value: list[str]) -> list[str]:
        for action in value:
            if not ACTION_RE.fullmatch(action):
                raise ValueError(f"EXTRA_ALLOWED_ACTIONS inválido: {action!r}")
        return value

    @field_validator("extra_allowed_rest_prefixes")
    @classmethod
    def _valid_rest_prefixes(cls, value: list[str]) -> list[str]:
        for prefix in value:
            if not REST_PREFIX_RE.fullmatch(prefix):
                raise ValueError(f"EXTRA_ALLOWED_REST_PREFIXES inválido: {prefix!r}")
        return value

    @field_validator("extra_allowed_gw")
    @classmethod
    def _valid_gw(cls, value: list[str]) -> list[str]:
        for triplet in value:
            if not GW_TRIPLET_RE.fullmatch(triplet):
                raise ValueError(f"EXTRA_ALLOWED_GW inválido (destino/grupo/código): {triplet!r}")
        return value

    @field_validator("cms_allowed_hosts")
    @classmethod
    def _valid_hosts(cls, value: list[str]) -> list[str]:
        for host in value:
            if not HOST_RE.fullmatch(host):
                raise ValueError(f"CMS_ALLOWED_HOSTS inválido: {host!r}")
        return [h.lower() for h in value]

    @field_validator("cms_base_url")
    @classmethod
    def _valid_cms_url(cls, value: str) -> str:
        parts = urlsplit(value)
        if parts.scheme not in ("http", "https") or not parts.hostname:
            raise ValueError("CMS_BASE_URL debe ser http(s)://host[:puerto]")
        return value

    @field_validator("redis_url")
    @classmethod
    def _valid_redis(cls, value: str) -> str:
        if value and urlsplit(value).scheme not in REDIS_SCHEMES:
            raise ValueError("REDIS_URL debe empezar por redis://, rediss:// o unix://")
        return value

    @field_validator("cms_gw_scheme")
    @classmethod
    def _valid_scheme(cls, value: str) -> str:
        if value not in ("http", "https"):
            raise ValueError("CMS_GW_SCHEME debe ser http o https")
        return value

    @field_validator("cms_https_port_map")
    @classmethod
    def _valid_port_map(cls, value: str) -> str:
        if not value:
            return value
        if not PORT_MAP_RE.fullmatch(value):
            raise ValueError('CMS_HTTPS_PORT_MAP debe ser "6603:16603;6604:16604"')
        if any(not 0 < int(p) < 65536 for p in re.split(r"[:;]", value)):
            raise ValueError("CMS_HTTPS_PORT_MAP con puerto fuera de rango")
        return value

    @field_validator("trusted_proxies")
    @classmethod
    def _valid_proxies(cls, value: list[str]) -> list[str]:
        for proxy in value:
            try:
                ipaddress.ip_network(proxy, strict=False)
            except ValueError:
                raise ValueError(f"TRUSTED_PROXIES inválido: {proxy!r}") from None
        return value

    @field_validator("log_level")
    @classmethod
    def _valid_level(cls, value: str) -> str:
        level = value.upper()
        if level not in logging.getLevelNamesMapping() or level == "NOTSET":
            raise ValueError("LOG_LEVEL inválido")
        return level

    @property
    def cms_host(self) -> str:
        return (urlsplit(self.cms_base_url).hostname or "").lower()

    @property
    def gw_allowed_hosts(self) -> frozenset[str]:
        return frozenset(self.cms_allowed_hosts or [self.cms_host])

    @property
    def https_port_map(self) -> dict[int, int]:
        pairs = (p.split(":") for p in self.cms_https_port_map.split(";") if p)
        return {int(a): int(b) for a, b in pairs}

    @property
    def secrets(self) -> list[str]:
        previous = [s.strip() for s in self.session_secret_previous.split(",") if s.strip()]
        return [self.session_secret, *previous]

    def _cookie_name(self, name: str) -> str:
        return f"__Host-{name}" if self.cookie_secure and not name.startswith("__Host-") else name

    @property
    def session_cookie(self) -> str:
        return self._cookie_name(self.session_cookie_name)

    @property
    def csrf_cookie(self) -> str:
        return self._cookie_name(self.csrf_cookie_name)
