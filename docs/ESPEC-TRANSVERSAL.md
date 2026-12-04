# Especificación transversal (aplica a todas las fases)

Fuente funcional de cada fase: `docs/analisis/NN-*.md`. Este documento fija lo común para que todas las pantallas se sientan una sola aplicación.

## 1. Estructura y aislamiento entre fases

- Cada fase vive en `frontend/src/features/<feature>/` y se publica con `registry.ts` (`export default FeatureEntry[]`; `names` = `name` de la hoja del menú CMSV6 o `section:<id>` para la portada). Ver `frontend/src/app/featureRegistry.ts`.
- No se editan archivos compartidos existentes (`shared/`, `app/`, `navigation/`, `shell/`). Lo compartido nuevo va en archivos nuevos y se declara en el cierre.
- Acciones CMS nuevas → añadir a `backend/app/core/allowed_actions.txt` (una por línea, orden alfabético).
- Backend: solo routers nuevos; nada de lógica de negocio duplicada del CMS.

## 2. Patrones de pantalla (elegir uno, no inventar)

| Patrón | Uso | Composición |
|---|---|---|
| Lista + detalle | catálogos y bandejas (alarmas, evidencias, reglas) | filtros arriba (colapsan a drawer en móvil), tabla → tarjetas en móvil, detalle en panel lateral (PC) o pantalla completa (móvil) |
| CRUD | altas/ediciones | `CrudPage` declarativo (fase 3); formulario en diálogo, 2 columnas en PC, 1 en móvil |
| Reporte | consultas con rango de fechas | `ReportPage` declarativo (fase 4) |
| Configuración | parámetros de servidor/reglas | secciones con título, un «Guardar» por sección, aviso de cambios sin guardar |
| Mapa | flota, geocercas, recorridos | mapa a todo el alto, paneles flotantes en PC y bottom-sheet en móvil |
| Tablero | paneles | máximo 6 indicadores visibles, gráficas con leyenda y tabla alternativa |

## 3. Reglas de UX

- Verbos concretos en botones («Guardar regla», «Asignar a vehículos»), nunca «Aceptar/OK».
- Cada pantalla resuelve su tarea principal sin ayuda; lo avanzado va plegado en «Más opciones».
- Filtros recuerdan el último valor por pantalla (localStorage, sin datos sensibles). Rango de fechas por defecto: hoy; máximo el que permita el CMS (indicarlo).
- Selector de vehículos único y reutilizable (empresa → grupo → vehículo, búsqueda por placa/ID, selección múltiple con contador).
- Estados obligatorios: vacío (qué hacer), cargando (skeleton), error (qué pasó + reintentar), sin permiso, sesión vencida (redirige conservando la ruta).
- Estado nunca solo por color: icono o texto siempre.
- Sin MAYÚSCULAS sostenidas, sin cajas anidadas, un solo color de acento, táctiles ≥ 44 px, sin scroll horizontal de página.
- Español neutro y correcto; no copiar las traducciones automáticas del CMS.
- Fechas en hora local del navegador con formato `dd/mm/aaaa hh:mm`; el CMS trabaja en hora del servidor: convertir en un único helper.

## 4. Escrituras y comandos

- Anti doble envío (botón deshabilitado + una sola petición), validación en cliente antes de enviar, mensaje de éxito que dice qué cambió, refresco de la lista.
- Destructivas (borrar, desasignar, reiniciar): diálogo de confirmación que nombra el objeto afectado.
- Comandos a dispositivos (PTZ, TTS, parámetros, reinicio, actualización): confirmación + indicar a cuántos equipos afecta + resultado por equipo.
- Errores del CMS (`cms_error`): mostrar mensaje útil propio; el texto del CMS solo como detalle.

## 5. Seguridad en el cliente

- Nunca mostrar ni registrar: hashes de contraseña, `jsession`, claves SMTP/AccessKey/mapas que devuelva el CMS (enmascarar `••••` con opción «Cambiar»).
- Nada de `dangerouslySetInnerHTML`; contenido HTML del CMS (anuncios, ayuda) se sanea.
- Descargas por `fetch` + blob (el token CSRF va en cabecera), nunca por navegación directa a `/api/cms/*`.
- Permisos: ocultar lo que el usuario no puede hacer según `privileges` de `/api/auth/me`; el CMS sigue siendo la autoridad.

## 6. Rendimiento

- 912 vehículos: listas virtualizadas, clustering en mapa, paginación en servidor siempre que el CMS la ofrezca.
- Sondeos con intervalo adaptativo y pausa con la pestaña oculta; cancelar peticiones al salir de la pantalla.
- Carga diferida por ruta; librerías pesadas (mapa, video, gráficas) solo donde se usan.

## 7. Pruebas mínimas por fase

- Vitest + MSW: motor/patrón de la fase, cada flujo de escritura (éxito, validación, error CMS, doble clic), estados vacíos/errores.
- Lint y build verdes. Capturas PC 1366 y móvil 375 con lecturas reales.
- Contra el CMS real solo lecturas. Escrituras, borrados y comandos: solo con mocks.
- Lo no verificado se declara en el cierre.

## 8. Módulos específicos de China

Taxi (`wisdomCar`), escombros (`dirtTruck`), ChengWei/809, policía: se implementan al final con los patrones Lista/Reporte/CRUD y solo se muestran si el usuario tiene el privilegio. Las maquetas sin datos del CMS (p. ej. `Industry_data_analysis`) no se clonan.
