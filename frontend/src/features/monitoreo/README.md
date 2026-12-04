# features/monitoreo: núcleo de Monitoreo

Datos de flota en vivo, árbol, mapa, detalle, tabla y la pantalla `weizhi`. Otras features lo importan; no editan su código.
Fuentes: `docs/analisis/10`, `12` y `13` (estado/polling).

```ts
import { useMonitorVehicles, VehicleTree, VehicleTreeSelect, FleetMap } from '../monitoreo'   // API pública (index.ts)
import { registerLocationSlot } from '../monitoreo/location/slots'                             // ligero: sin Leaflet
```

## Datos

| Export | Qué hace |
|---|---|
| `useFleet()` | Lista empresa → grupo → vehículo (`getUserVehicleExForIndex`, ~1,7 MB). Se recarga cada 10 min. |
| `useVehicleStatuses({intervalSec=10, gpsIntervalSec=60, poll=true})` | `statusEx` (todos, `*`) cada 10 s y `refreshGpsStatus` cada 60 s. Mapa `devIdno → DeviceStatus`. Devuelve también `refreshGps(devIdnos)` para refresco inmediato. |
| `useMonitorVehicles(opts)` | Fusión flota + estado: `{vehicles: MonitorVehicle[], teams, isLoading, isError, error, refetchFleet, statusError, statusUpdatedAt, refreshGps}`. Es el hook que casi todo consumidor necesita. |
| `useMonitorStore` | zustand: `selectedId`, `followId`, `filters` compartidos por árbol, mapa, tabla y detalle de `weizhi`. |
| `useAddress(lat, lng, known)` | Dirección (la de `ps` o geocodificación inversa con caché, 3 en paralelo, sin reintento 10 s). |
| `normalizeFleet`, `normalizeStatuses`, `deriveLive`, `toMonitorVehicles` | Normalizadores puros (tolerantes a nulos y campos ausentes). |
| `filterVehicles`, `computeCounters`, `DEFAULT_FILTERS` | Filtros (texto, estado, ACC, equipo con descendientes) y contadores del pie de CMSV6. |

Sondeo: `shared/lib/useAdaptiveInterval` (pausa con pestaña oculta, retroceso ante fallos, se detiene en 401). Si varios componentes montan los hooks a la vez, solo uno sondea (líder); el resto lee la caché. `poll: false` fuerza solo lectura.

`MonitorVehicle = Vehicle & { live: LiveStatus }`. `live.state`: `offline | invalid (sin GPS) | alarm | moving | idle (parado con ACC) | parked`, con las reglas de `getVehicleIcon` (análisis 12, 4.3). `live.alarms` son alarmas de ESTADO (exceso de velocidad, sobrecarga, servicio vencido, inhabilitado), no eventos de la bandeja de alarmas.

## Componentes

- `<VehicleTree />`: árbol virtualizado con búsqueda, filtros (estado, ACC, empresa/grupo) y contadores. Props: `selectedId`, `onSelect(vehicle)`; con `checkedIds` + `onCheckedChange(ids)` pasa a selección múltiple; `filters`/`onFiltersChange` para controlarlo; `vehicles`/`teams` para dar datos propios; `poll`.
- `<VehicleTreeSelect label value onChange multiple minSelected />`: campo que abre el árbol en un diálogo (confirma con Aceptar; en modo simple un clic confirma). `value` son `Vehicle.id`; el estado en vivo sale de `Vehicle.devIdnos`.
- `<FleetMap vehicles selectedId onSelect followId onFollowChange layers topLeft ref />`: Leaflet + OSM, agrupación, forma + texto por estado (flecha en movimiento, rombo ACC, cuadrado P, triángulo alarma, círculo punteado sin GPS, círculo tachado fuera de línea), centrar, seguir, capas (`availableLayers({mapShield, offline, google})`). `ref`: `fitAll()`, `centerOn(id)`, `invalidateSize()`. Necesita un contenedor con alto.
- `<VehicleDetail vehicle onClose extraTabs actions />`: pestañas Estado y Datos (+ `extraTabs`).
- `<StatusTable vehicles ... />`: columnas de `monitorStatus`, orden, paginación, columnas a elección (localStorage) y CSV.
- `<FleetCounters vehicles />`, `<StateGlyph state />`, `<StateBadge state />`, `<VehicleFilterBar />`.

## Extender `weizhi` sin editarlo (`location/slots.ts`)

```ts
// features/alarmas/registry.ts (se carga al arrancar) o un módulo que ese registry importe
import { registerLocationSlot } from '../monitoreo/location/slots'
registerLocationSlot('bottomTabs',   { id: 'alarmas', label: 'Alarmas', order: 10, render: (ctx) => <AlarmasPanel vehicles={ctx.vehicles} /> }) // reemplaza el placeholder
registerLocationSlot('detailTabs',   { id: 'video', label: 'Video', render: (vehicle, ctx) => <VideoTab vehicle={vehicle} /> })
registerLocationSlot('detailActions',{ id: 'cmd', render: (vehicle) => <Button>Comandos</Button> })
registerLocationSlot('mapOverlays',  { id: 'x', render: (ctx) => <MiBoton /> })
```
Un `id` repetido reemplaza al anterior (el placeholder se registra como valor por defecto y cede ante cualquier registro, sin importar el orden de carga). `registerLocationSlot` devuelve la función para quitarlo. Dentro de un slot, `useLocationContext()` da `{vehicles (filtrados), allVehicles, selected, select, isMobile}`. También se puede pasar `slots` como prop a `LocationPage`.

## Mocks

`__mocks__/handlers.ts` exporta `monitoreoHandlers({size=120, seed, latencyMs})` (flota de ejemplo que se mueve en cada sondeo). Pruebas: `server.use(...monitoreoHandlers())` (si sobrescribes un endpoint, pon tu handler antes). `dev:mock`: en `src/mocks/handlers.ts` añade `import { monitoreoHandlers } from '../features/monitoreo/__mocks__/handlers'` y `...monitoreoHandlers()` al arreglo `handlers`. `__mocks__/testing.ts`: `stubLayout()` para listas virtualizadas en jsdom y `stubMatchMedia()`.

## Contrato con el CMS (lecturas por GET a la pasarela)

`StandardLoginAction_getUserVehicleExForIndex?toMap=10` · `StandardPositionAction_statusEx?toMap=10&loadAll=1&json={"devIdnos":"*"}` · `StandardPositionAction_refreshGpsStatus?convert=1&toMap=10&json=...` · `StandardReportAlarmAction_analysisLocation?latlng=lat,lng`. La forma de `status[]` y `infos[]` se deduce del código de CMSV6 (no se verificó en vivo): los normalizadores toleran campos ausentes.
