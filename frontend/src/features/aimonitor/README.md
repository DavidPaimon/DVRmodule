# features/aimonitor: Monitor AI (`safety_monitor`)

Fuente: `docs/analisis/15-safety-monitor.md`.

## Cola de alarmas (importante)
CMSV6 entrega las alarmas con un POST al «user server» (`/66/11`) que **consume** una cola del servidor: cada alarma se entrega una sola vez.
- Todo acceso está aislado en `alarmSource.ts` (`AlarmSource`). La pantalla solo recibe una fuente por inyección (`<SafetyMonitorPage source={...} />`).
- Por defecto la fuente está **apagada** (`disabledAlarmSource`): la pantalla funciona (riesgos, ajustes, rankings) pero no lee la cola. Se enciende con `VITE_ALARM_FEED=server`, que usa `POST /api/alarms/feed` del BFF (**pendiente de crear**: debe leer `/66/11` con el `jsession` y la IP del user server, que el cliente no tiene).
- Pruebas y `dev:mock`: `createMemoryAlarmSource(lotes)`, sin red. El mock de `/api/alarms/feed` cuenta llamadas para delatar cualquier lectura accidental.
- Si otra pantalla (alarmas de `weizhi`) también necesita la cola, debe compartir esta fuente: la cola se lee una sola vez y se reparte.

## Motor
`engine.ts` es puro (probado): parea inicio/fin por `guid`, aplica escudo y tipos habilitados, cuenta adjuntos `638/688`, ajusta riesgo con `113/70` y `113/71`, decide sonido y limita a 50 vehículos. El almacén (`store.ts`) solo lo envuelve.

## Escrituras (solo con confirmación o «Guardar»; probadas con MSW)
`saveAlarmShield`, `saveAlarmWinEnable`, `saveAlarmSoundEnable`, `saveAlarmHandle` (los parámetros viajan en `json=`, como `jsonPost` de CMSV6).
