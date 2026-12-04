# DVRmodule backend (BFF)

FastAPI que expone `/api/*` al frontend y habla con CMSV6. Sin base de datos.

```
uv venv .venv --python 3.14 && uv pip install --python .venv/bin/python -r requirements-dev.txt
cp .env.example .env   # definir SESSION_SECRET
.venv/bin/uvicorn app.main:app --reload
.venv/bin/pytest && .venv/bin/ruff check .
```

Endpoints: `GET /api/health`, `POST /api/auth/login|logout`, `GET /api/auth/me`, `GET|POST /api/cms/{action}`.
Todo método no GET exige `X-CSRF-Token` igual a la cookie `dvr_csrf` (login exento).
Tras un proxy inverso, el límite de intentos usa la IP del socket: configurar uvicorn con `--proxy-headers --forwarded-allow-ips`.
Los tests simulan CMSV6 con respx; nunca tocan el servidor real.
