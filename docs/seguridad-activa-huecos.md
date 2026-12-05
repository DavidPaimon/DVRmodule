# Seguridad activa: huecos abiertos tras la pasada 5b

Cerrados con el espejo autenticado y el análisis 42: apelación (crear, segunda apelación, auditar), tickets (generar, corregir, manejar), manejo por `gw user 2/124`, informes personalizados, catálogo de tipos.

Abiertos:
- **Subidas multipart** (adjuntos de apelación, comprobantes de ticket, adjunto del operador): la pasarela solo acepta form o JSON (`read_client_request`, 415). Hay que admitir multipart para `WebuploaderAction_ajaxAttachAllFileUploadEx`, `WebuploaderAction_uploadImgV1Ex` y `StandardReportAlarmAction_uploadAlarmHandlingFileuq`.
- **Cuerpo de los POST a `/api/rest`**: el front envía JSON; los endpoints Spring de `/report/alarm_appeal/*` y `/report/StandardReportAlarmSuBiao_*` del CMS reciben formularios. Confirmar la conversión en la pasarela.
- `maxSize` de adjuntos de apelación: unidad del plugin no visible (se asume KB, 500 MB).
- **Visor de adjuntos del apelante y limpieza de subidas** (`clearUselessPicturesEx` pide un hash no visible): no implementados.
- **Datos de estado (`bins`)**: `parsingBinFile` exige `pathdown`, que lleva el `jsession`; no se pasa por el navegador.
- **Informes personalizados**: el PDF se genera sin las imágenes de las gráficas (`nomalImage`/`safeImage` vacías); la selección de contenido por región (2 y 11) no se ofrece.
- Imprimir ticket, `loadTickeFileDetail` y `base/clearQueryCache` (prefijo `base` fuera de la lista REST).
- `HmHandle` (repetir procesamiento) e `isPolice`: sin fuente en `/api/auth/me`.
- Nombres de tipos de alarma sin traducción oficial (1249, 1428, 1433, 1436-1438, 1446) salen como «<grupo> (código N)».
