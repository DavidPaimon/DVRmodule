.PHONY: dev test lint build up down audit
COMPOSE := docker compose -f deploy/docker-compose.yml --env-file deploy/.env

dev:        ## entorno local con recarga (Docker)
	docker compose -f deploy/docker-compose.dev.yml up --build
test:
	cd backend && .venv/bin/pytest -q
	cd frontend && npm test
lint:
	cd backend && .venv/bin/ruff check .
	cd frontend && npm run lint
build:      ## imagenes de produccion (sin publicar)
	$(COMPOSE) build
up:
	$(COMPOSE) up -d
down:
	$(COMPOSE) down
audit:
	cd backend && .venv/bin/pip-audit -r requirements.txt
	cd frontend && npm audit --omit=dev
