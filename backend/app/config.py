import re

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ACTION_RE = re.compile(r"[A-Za-z0-9]+Action_[A-Za-z0-9_]+")
ORIGIN_RE = re.compile(r"https?://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:\d{1,5})?")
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
    max_upstream_json_bytes: int = 20 * 1024 * 1024
    me_cache_ttl_seconds: int = 300
    login_max_attempts: int = 5
    login_max_attempts_per_account: int = 10
    login_window_seconds: int = 300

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
