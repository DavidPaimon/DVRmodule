from app.config import Settings
from app.core.base import build_base_app

# El proxy de medios real llega en otra rama; por ahora solo expone /api/health.
app = build_base_app(Settings(), title="DVRmodule media")  # type: ignore[call-arg]
