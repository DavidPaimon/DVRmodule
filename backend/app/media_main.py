"""Servicio de medios (rutas /api/media/*): proceso aparte que comparte app/core con el BFF.

Arranque: uvicorn app.media_main:app  (misma SESSION_SECRET y mismo origen de cookies que el BFF).
"""
from app.main import create_app
from app.routers import health, media

app = create_app(routers=(health.router, media.router))
