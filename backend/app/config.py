from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    cms_base_url: str
    cms_media_url: str = ""
    session_secret: str = Field(min_length=16)
    cookie_secure: bool = True
    allowed_origins: list[str] = []
    session_ttl_seconds: int = 8 * 3600
    cms_timeout_seconds: float = 20.0
    max_request_body_bytes: int = 1_048_576
    max_upstream_json_bytes: int = 20 * 1024 * 1024
    me_cache_ttl_seconds: int = 300
    login_max_attempts: int = 5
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
