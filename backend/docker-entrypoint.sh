#!/bin/sh
# SERVICE=api|media. Workers por WEB_CONCURRENCY. FORWARDED_ALLOW_IPS: IPs del proxy (en prod, la red interna).
set -eu
case "${SERVICE:-api}" in
  api)   APP="app.main:app" ;;
  media) APP="app.media_main:app" ;;
  *) echo "SERVICE invalido: ${SERVICE} (api|media)" >&2; exit 64 ;;
esac
exec uvicorn "$APP" --host 0.0.0.0 --port "${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" --proxy-headers \
  --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-127.0.0.1}" \
  --no-server-header "$@"
