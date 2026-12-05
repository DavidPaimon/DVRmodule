"""Servicio de medios (rutas /api/media/*): proceso aparte que comparte app/core con el BFF.

Arranque: uvicorn app.media_main:app  (misma SESSION_SECRET y mismo origen de cookies que el BFF).
Health y métricas los monta build_base_app.
"""
from app.main import create_app
from app.routers import media

app = create_app(routers=(media.router,))
