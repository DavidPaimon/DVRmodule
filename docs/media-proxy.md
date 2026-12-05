# Proxy de medios `/api/media/*` (contrato para el frontend)

Código: `backend/app/routers/media.py`. Tests: `backend/tests/test_media.py`.

## Reglas generales
- Solo `GET`. Requiere la cookie de sesión del BFF (`credentials: 'include'`); sin ella `401 {code:"unauthenticated"}`.
  No lleva X-CSRF-Token (son lecturas y deben poder usarse en `<img>`, `<video>`, hls.js y mpegts.js).
- El `jsession` del CMS lo inyecta el servidor. **No lo envíes nunca**; ninguna respuesta lo contiene (las playlists HLS se reescriben).
- Host fijo: `cms_media_url` (o el host de `cms_base_url` si está vacío). Puertos en config: `media_stream_port=6604`, `media_lookup_port=6605`, `media_storage_port=6611`, `media_port_offset` (10000 si el CMS expone HTTPS como puerto+10000). Sin redirects. Rutas y parámetros en lista cerrada.
- Streaming sin buffer; cancelar la petición en el cliente cierra la conexión con el CMS.
- Máximo `media_max_streams_per_session` (12) streams a la vez por (jsession + sesión BFF) y `media_max_streams_total` (200) globales; si se supera: `429 too_many_streams` (+`Retry-After`). Cierra el reproductor (`destroy()`/abort) al salir de la vista.
- Errores: JSON `{code, message[, cmsResult]}`. Códigos: `invalid_input` 400, `unauthenticated`/`session_expired` 401, `not_found` 404, `payload_too_large` 413, `range_not_satisfiable` 416, `device_unavailable` 422 (lookup), `cms_error` 422, `too_many_streams` 429, `upstream_unavailable`/`upstream_invalid_response`/`upstream_too_large` 502, `upstream_timeout` 504.
- `dev` = `devIdno` (`[A-Za-z0-9_-]{1,32}`), `channel` 0-63.

## Autorización y límites
- **Autorización:** la decide el CMS por `jsession`; el BFF no añade permisos. Todo usuario del BFF con la misma cuenta del CMS ve exactamente lo mismo.
- `path` (download/image/alarm-image): charset cerrado (sin `%` ni `:`; se admite `\` porque los FPATH reales son `\gStorage\STOMEDIA\...`), sin `..`, sin `//` ni `\\` iniciales y con extensión de medios (`.picfile[-off-len] .jpg .jpeg .png .gif .bmp .webp .mp4 .avi .mkv .mov .flv .wav .mp3 .aac .h264 .264 .ts`); si no, `400`. `playback` solo valida charset y `..`.
- `/image` y `/alarm-image`: `Content-Type` solo `jpeg|png|gif|bmp|webp` (si no, `image/jpeg`) y `Content-Security-Policy: sandbox; default-src 'none'`.
- `lookup` y `live?check=true`: caché de 8 s por (sesión BFF, dev, canal, avType) (`media_lookup_cache_ttl_seconds`) y límite de `media_lookup_rate_per_minute` (30) consultas reales/min por sesión -> `429 rate_limited`.
- Descarga que supera el límite sin `content-length`: se aborta la conexión (no se trunca en silencio). `Range`: un solo rango. `q` de HLS: solo claves `x t ts id sid seq start end expires sign token key stream`.
- **Despliegue:** cupo de streams, caché y rate limit viven en memoria del proceso: `media_main` debe correr con **un solo worker** (o migrarlos a Redis) para que los topes sean reales.

## WebSocket-FLV: decisión
No se proxea WebSocket. El mismo flujo FLV del CMS (`/3/3`, `/3/5`) se sirve por **HTTP-FLV chunked**, que `mpegts.js` consume con `type:'flv', isLive:true` (fetch stream). Evita cookies/CSRF/Origin en WS y una dependencia nueva. Fuera de alcance (hueco): interfono (PCM por WS, requiere WS bidireccional) y PTT.

## Vivo
1. `GET /api/media/live?devIdno=&channel=0&stream=1&format=hls|flv[&check=true]` -> `{ "url": "/api/media/hls/playlist?devIdno=..&channel=..&stream=..", "type": "hls" }` (o `/api/media/flv?...`, `type:"flv"`). `stream`: 0 principal, 1 sub. Con `check=true` (defecto) hace el lookup `/3/1`; dispositivo fuera de línea/sin soporte -> `422 device_unavailable` (`cmsResult`, p. ej. 45). `check=false` omite el lookup.
2. Reproducir `url` (relativa al origen):
   - `hls` -> hls.js (`loadSource(url)`; los segmentos vienen reescritos a `/api/media/hls/file?path=..&q=..`, mismo origen).
   - `flv` -> `mpegts.createPlayer({type:'flv', isLive:true, url})`.
- `GET /api/media/lookup?devIdno=&channel=&avType=1|2` -> `{available:true}` o `422 device_unavailable`. (No expone IPs internas.)
- `GET /api/media/hls/playlist?devIdno&channel&stream` -> playlist `application/vnd.apple.mpegurl` reescrita (sin jsession).
- `GET /api/media/hls/file?path=/hls/..&q=` -> segmento/subplaylist (`.ts .m3u8 .m4s .mp4 .aac .key`, solo bajo `/hls/`). Lo usa solo la playlist reescrita.
- `GET /api/media/flv?devIdno&channel&stream&avType=1` -> flujo FLV continuo (`video/x-flv`). **Escucha**: `avType=2&channel=<n|-1>` (`-1` -> 98), sin `stream`.

## Reproducción de grabaciones
`GET /api/media/playback?devIdno&file=<ruta>&loc=1&svr=0&chn=0&beg=<s>&end=<s>&playBeg=<ms>&playEnd=<ms>&playChn=<"0,1">&iframe=0`
-> FLV por HTTP (`/3/5?DownType=5`), admite `Range` (206 + `Content-Range`). Los valores salen de `files[]` (`loc`, `svr`, `chn`, `beg`, `end`, `file`). `playBeg/playEnd` en ms desde inicio de archivo; usa mpegts.js con `isLive:false`. Si el CMS responde JSON de error -> `422 cms_error`/`401 session_expired`.

Búsqueda: `GET /api/media/files?devIdno&year=<2 dígitos>&mon&day&beg=0&end=86399&loc=1&chn=-1&fileAttr=2&recType=-1&arm1=0&arm2=0[&yearEnd&monEnd&dayEnd][&jt1078=true]` -> JSON del CMS tal cual (`{result:0, files:[...]}`); `fileAttr` 1 foto, 2 vídeo, 4 log, 5 audio; `jt1078=true` usa `DownType=8`. `result != 0` -> `422 cms_error`.

## Descargas
`GET /api/media/download?devIdno&path=<FPATH>&length=<FLENGTH>&offset=0&mtype=1&name=<nombre>[&storage=true]` -> `Content-Disposition: attachment`, admite `Range`, tope `media_max_download_bytes` (2 GB). `storage=true` usa el servidor 6611 (si no, 6604). Úsalo como `href`/`window.location` (misma sesión). `path/length/offset` vienen del registro del archivo (`file`, `len`, `off`). Descarga por tareas de JT1078 queda fuera.

## Imágenes
- `GET /api/media/image?devIdno&path&length&offset=0&mtype=1&name=x.jpg` -> imagen capturada (servidor de almacenamiento 6611, `/3/5?Type=3`), `Content-Type: image/*` (se fuerza `image/jpeg` si el CMS no lo da), tope 20 MB. Para `<img src>`.
- `GET /api/media/alarm-image?path&length&offset=0&name` -> imagen/adjunto de alarma vía web del CMS (`MobileAction_imageName`); `path` se envía una vez, el servidor aplica la doble codificación que exige el CMS. Para `<img src>`.

## No expuesto (a propósito)
Borrado de archivos (`/3/64`), comandos a dispositivo, PTT/interfono, `alarmEvidence`/`queryDownloadServer` (siguen yendo por `/api/cms/*`).

## Huecos
Forma real de las respuestas `/3/1` y `/3/5` (files[]) inferida de los análisis, tratada de forma defensiva; nombre exacto de ruta HLS (`/hls/1_{dev}_{chn}_{stream}.m3u8`) y soporte HLS del servidor sin probar en vivo (alternativa: `format=flv`). Cupo de streams en memoria por proceso (un solo worker).
