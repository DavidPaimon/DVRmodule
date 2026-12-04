# Plan por fases

Cada fase = rama `feature/<fase>` → validación (tests, lint, build, prueba como usuario PC+móvil) → `developer`. Seguridad auditada en las fases que tocan auth/permisos. Implementa Sonnet; revisa DVRmodule.

| Fase | Rama | Alcance | Fuente |
|---|---|---|---|
| 0 | `feature/base` | BFF (auth, sesión, pasarela), login, shell, UI kit, mapeo de las 361 funciones | ARQUITECTURA.md |
| 1 | `feature/monitoreo` | Flota en mapa, árbol de vehículos, estados en vivo, detalle de vehículo, alarmas en vivo, video en vivo (multi-canal), captura, intercom/escucha, PTZ, comandos y TTS, monitoreo por grupos, multi-seguimiento, monitor AI | 1x |
| 2 | `feature/reproduccion` | Recorrido histórico en mapa, búsqueda y reproducción de video grabado (dispositivo/servidor), descargas, evidencias | 1x |
| 3 | `feature/gestion` | CRUD: vehículos, grupos, conductores, usuarios, roles, empresas, regiones, dispositivos, SIM, licencias, certificados, seguros, mantenimiento, vencimientos, anuncios, banners | 2x |
| 4 | `feature/reportes` | Motor de reportes declarativo (catálogo → filtros, tabla, gráfica, exportación) con TODOS los reportes | 24-reportes |
| 5 | `feature/seguridad-activa` | Panel, gestión y apelación de alarmas, evidencias, análisis, retratos, tickets | 2x |
| 6 | `feature/reglas` | Reglas, asignación a vehículos, geocercas, tareas de actualización | 2x |
| 7 | `feature/sistema` | Servidores, parámetros, alarmas, mapa, registros, cuenta (contraseña, teléfono) | 2x |
| 8 | `feature/otros-modulos` | Hoja de ruta electrónica, volquetas, taxi, pantallas grandes, ayuda | 2x |
| 9 | `feature/escritorio` | Lo que solo tiene el cliente de escritorio (config remota MDVR, disco, actualización) vía web | 30 |
| 10 | `release` | E2E Playwright, auditoría completa, despliegue (Docker + nginx), promoción a `main` | — |

## Principios de implementación

- **Declarativo donde hay volumen**: reportes y CRUD se describen en catálogos (`catalog/*.ts`) y los pintan un `ReportPage` y un `CrudPage` genéricos. Así ninguna función queda sin cubrir y el diseño es uniforme.
- **Escrituras**: confirmación en acciones destructivas, anti doble envío, validación en cliente y en BFF, mensajes que dicen qué pasó y qué hacer.
- **Comandos a dispositivos** (PTZ, TTS, apagar, parámetros): siempre con confirmación y registro; nunca se prueban contra equipos reales sin orden del dueño (se prueban con CMS simulado).
- **Tiempo real**: sondeo con intervalos adaptativos y pausa cuando la pestaña no está visible; 912 vehículos → agrupación de marcadores y listas virtualizadas.
- **Módulos específicos de China** (taxi, volquetas, 809): se incluyen al final y solo se muestran si el usuario tiene el privilegio.
