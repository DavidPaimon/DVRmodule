# Pendientes y huecos por fase (fuente única; lo lleva DVRmodule)

Regla: una fase no está «terminada» hasta vaciar su lista o declarar el hueco como aceptado por el dueño.

## Transversal
- [ ] Selector de vehículos compartido (empresa → grupo → vehículo): hoy cada fase usa texto/ID. Crear en `shared/ui/VehiclePicker` y sustituir en fases 5, 6.
- [ ] Helper único de fechas (hora servidor CMS ↔ local).
- [ ] Unificar helpers `cms()`, `rest()`, `gw()`, `mediaUrl()`, `downloadBlob()` en `shared/api` (fase 5 creó los suyos en `features/seguridad/api.ts`; Apoyo 1 creó `shared/api/gw.ts` y `rest.ts`).
- [ ] Añadir a la allowlist todas las `docs/acciones-pendientes-*.txt` (seguridad 23, reglas 22, sistema …).
- [ ] react-router-dom 7 (en `developer`): repetir humo en navegador tras integrar.
- [ ] Capturas PC 1366 / móvil 375 de TODAS las fases con lecturas reales (ningún subagente pudo tomarlas).
- [ ] Verificación de formatos supuestos contra el CMS real en solo lectura (script determinista por fase, GO/NO-GO).

## Fase 5 · Seguridad activa (`feature/seguridad-activa` 41468b2; 40/40 hojas, 115 tests)
- [ ] Guardar/auditar apelación y generar/manejar ticket: campos supuestos → rehacer con los formularios reales (`.analysis/mirror_auth`, `mirror2`).
- [ ] Manejo de alarmas por el gateway `user 2/124` (lote, reporte, adjunto del operador) vía `/api/gw`.
- [ ] Acciones `/report/StandardReportAlarmSuBiao_*` y `/report/alarm_appeal/*` → pasar a `/api/rest`.
- [ ] Evidencias: conectar `mediaUrl()` al proxy real de medios.
- [ ] Tipos de alarma sin traducción («Alarma tipo N») → completar catálogo con `lang_es`/`lang_en`.
- [ ] Informes diario/semanal/mensual personalizados (hoy son lista por periodo); puntaje de retratos: validar contra datos reales.

## Fase 6 · Reglas (`feature/reglas` 077ad05; 58/58 tipos, 249 tests)
- [ ] Pestañas no implementadas: tareas de parámetros (`paramTaskController`, `paramCommandController`, `paramTaskReportController`), actualización remota (`remoteUpgradeTaskController`, `remoteUpgradeLogController`), tareas OM, SuBiao, InspectMaintain, CheckPostRules (`check_post_info`), MessageRules, showPic → vía `/api/rest`.
- [ ] Asignar vehículos a tareas de actualización; borrado por lote; plantillas reales.
- [ ] Formatos supuestos: `param` de geocerca, `jingDu/weiDu`, `mapType`, respuestas de `getAssignVehicles`, `findUpgrade`.
- [ ] Listado de reglas con paginación en servidor (hoy `rp=200`).
- [ ] Fechas de tareas a hora local; editor Leaflet probado en navegador real.

## Fase 7 · Sistema — en curso
## Fases 1-2 · Monitoreo/Reproducción — en curso (Apoyo 1)
## Fases 3-4 · Gestión/Reportes — en curso (Apoyo 2)

## Infra (`feature/infra` 73ec940) — sin verificar en vivo (no hay Docker en el entorno)
- [ ] `docker compose config`, build de imágenes, `nginx -t`, actionlint: correr en CI o en una máquina con Docker.
- [ ] `frontend/vite.config.ts`: proxy por `VITE_PROXY_TARGET`.
- [ ] `media` debe exponer `/api/health`; backend debe leer `REDIS_URL` (lo trae `feature/pasarela-rest`).
- [ ] CSP con `style-src 'unsafe-inline'`: evaluar nonce/hash.

## Pendiente de encargar
- Fase 8 (otros módulos: análisis 26, 27), fase 9 (escritorio: análisis 30), fase 10 (integración, e2e, auditoría final, `main`).
- Segunda pasada («b») de cada fase para cerrar los huecos de arriba.
