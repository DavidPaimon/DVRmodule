/** Nombre de cada grupo del árbol de permisos del CMS (por `name` del grupo). */
export const GROUP_LABELS: Record<string, string> = {
  safetyBoardManagement: 'Paneles',
  safetyMonitorManagement: 'Monitor de seguridad con IA',
  safetyManagement: 'Seguridad activa',
  report: 'Reportes',
  operationManagement: 'Gestión',
  dirtTruckManagement: 'Volquetas (escombros)',
  wisdomCarManagement: 'Taxi',
  wisdomscreen: 'Pantallas grandes',
  mymap: 'Mapas',
  teminal: 'Control de terminales',
  alarm: 'Alarmas',
  avmonitor: 'Audio y video',
  playBack: 'Reproducción',
  rule: 'Reglas',
  system: 'Sistema',
}

/** Nombre en español de cada permiso, por identificador del CMS (`5-N` = tipo de regla). */
export const PRIVILEGE_LABELS: Record<string, string> = {
  // Paneles
  '161': 'Panel operativo diario', '162': 'Panel de IA', '163': 'Panel de taxis', '165': 'Panel de datos', '166': 'Panel de supervisión', '556': 'Panel de volquetas',
  '18': 'Monitor de seguridad con IA',
  // Seguridad activa
  '151': 'Evidencias de seguridad activa', '154': 'Identificación de conductor (reporte)', '152': 'Análisis de seguridad activa', '153': 'Gestión de alarmas de seguridad',
  '155': 'Retrato de riesgo de seguridad', '156': 'Reporte de seguridad', '853': 'Reporte operativo personalizado', '158': 'Apelación de alarmas', '159': 'Auditoría de alarmas',
  // Reportes
  '213': 'Estacionamiento', '211': 'Kilometraje', '22': 'Comportamiento de conducción', '275': 'Conductores', '24': 'Conexión (en línea y fuera de línea)', '224': 'Multimedia',
  '23': 'Consulta de datos', '268': 'Análisis de posicionamiento', '237': 'Comportamiento de usuarios', '29': 'Alarmas', '2005': 'Consulta de alarmas clave',
  '284': 'Control conjunto de red', '1021': 'Procesamiento de alarmas clave', '1022': 'Procesamiento de exceso de velocidad', '215': 'Geocercas', '217': 'Combustible',
  '676': 'Carga', '243': 'Temperatura', '850': 'Marcha adelante y atrás', '265': 'Pasajeros', '950': 'Sensor de gravedad (G)', '233': 'Alarmas de entradas y salidas', '234': 'Alarma magnética de puerta',
  // Gestión
  '36': 'Consultar vehículos', '48': 'Modificar vehículos', '47': 'Agregar vehículos', '49': 'Quitar vehículos', '644': 'Importar y modificar por lotes', '643': 'Agregar vehículos de carga',
  '38': 'Grupos (flotas)', '37': 'Conductores', '33': 'Usuarios', '32': 'Roles', '31': 'Empresas', '42': 'Regiones', '35': 'Dispositivos', '34': 'Tarjetas SIM',
  '319': 'Licencias de circulación', '318': 'Certificados de transporte', '39': 'Seguros', '321': 'Reparaciones', '310': 'Vencimientos', '903': 'Anuncios',
  '909': 'Funciones comunes', '646': 'Modificar el fin de servicio', '888': 'Mantenimiento programado',
  // Volquetas
  '557': 'Información básica', '551': 'Gestión de la ciudad', '552': 'Reporte de operación', '553': 'Reporte de viajes', '554': 'Reporte de infracciones', '559': 'Gestión de obras',
  '558': 'Proceso de aprobación', '561': 'Aprobación de obras', '562': 'Gestión de certificados de vehículo', '560': 'Lista negra de vehículos', '1017': 'Descarga de permisos de transporte',
  // Taxi
  '601': 'Sistema de gestión', '602': 'Reporte de operación', '6004': 'Estadísticas de operación', '603': 'Reporte de pedidos', '604': 'Regulación del sector', '645': 'Estadísticas de alarmas',
  '6003': 'Gestión multimedia', '605': 'Calidad del servicio', '6001': 'Estadísticas de consultas', '606': 'Índice de evaluación de conductores', '619': 'Índice de evaluación de empresas',
  '632': 'Crédito de conductores', '633': 'Reputación de empresas', '634': 'Alerta de crédito anormal de conductores', '635': 'Alerta de crédito anormal de empresas',
  '636': 'Publicación de información de crédito', '6002': 'Gestión de infracciones de empresas', '637': 'Estadísticas de consulta de reputación', '609': 'Gestión de integridad',
  '610': 'Auditoría dinámica', '638': 'Gestión del servicio de taxi en circulación', '642': 'Gestión de traspasos', '640': 'Monitoreo de pedidos',
  // Pantallas grandes
  '19': 'Pantalla inteligente en la nube', '20': 'Pantalla de seguridad en la nube', '164': 'Pantalla de taxis en la nube', '167': 'Pantalla de supervisión', '168': 'Pantalla de volquetas en la nube',
  '169': 'Enviar a pantalla grande', '170': 'Pantalla de operación', '171': 'Pantalla de seguridad (nueva)', '172': 'Pantalla de volquetas (nueva)', '173': 'Pantalla de operación 3D',
  '174': 'Pantalla de seguridad 3D', '176': 'Operación de taxis', '177': 'Ingresos de taxis', '178': 'Pantalla combinada',
  // Mapas
  '613': 'Monitoreo en mapa', '611': 'Mis mapas',
  // Terminales
  '651': 'Configurar parámetros', '652': 'Ver dispositivo', '682': 'Actualización automática', '653': 'Actualización remota', '654': 'Configurar redes', '655': 'Configurar sensor de movimiento',
  '659': 'Otros controles (cortar combustible o energía)', '657': 'Control de Wi-Fi', '658': 'Configurar aceite', '656': 'Enviar mensajes', '660': 'Configurar nivel de agua', '2050': 'Control de medidor',
  // Alarmas
  '661': 'Vincular alarmas', '662': 'Protección de alarmas', '680': 'Manejo de alarmas', '681': 'Ventana emergente de alarmas',
  // Audio y video
  '621': 'Video', '630': 'Video por turnos', '622': 'Reproducción de sonido', '623': 'Intercomunicador', '624': 'Escucha de audio', '625': 'Captura de imagen', '626': 'Control PTZ',
  '627': 'Video en vivo', '628': 'Luces encendidas o apagadas', '629': 'Usar transmisión',
  // Reproducción
  '631': 'Recorrido', '641': 'Reproducir', '831': 'Recorrido de seguridad',
  // Reglas
  '5': 'Configurar reglas', '677': 'Agregar reglas', '683': 'Tareas de configuración de parámetros', '684': 'Tarea de actualización automática', '685': 'Tarea de actualización remota',
  '5-1': 'Regla de fatiga', '5-41': 'Conducción por fatiga (alarma única)', '5-42': 'Tiempo máximo diario de marcha', '5-4': 'Límite de velocidad por zona', '5-11': 'Exceso del límite de velocidad',
  '5-14': 'Aceleración brusca en carretera', '5-5': 'Conducción nocturna', '5-39': 'Alarma por exceso de velocidad', '5-40': 'Alarma por exceso de velocidad nocturno', '5-15': 'Posicionamiento anormal',
  '5-55': 'Alarma de exceso de kilometraje', '5-56': 'Botón de emergencia', '5-31': 'Detección de adelantamiento', '5-19': 'Anomalía de ACC', '5-25': 'Cámara en negro',
  '5-6': 'Tiempo máximo de estacionamiento', '5-20': 'Anomalía en el reporte de ubicación', '5-21': 'Desconexión prolongada', '5-17': 'Reconocimiento de identidad', '5-22': 'Verificación dinámica',
  '5-2': 'Prohibido entrar', '5-3': 'Prohibido salir', '5-7': 'Desvío de ruta', '5-12': 'Puntos clave', '5-28': 'Alarma agregada', '5-29': 'Puntos críticos', '5-49': 'Alerta en zonas no clave',
  '5-34': 'Puntos de paso', '5-36': 'Operación fuera de la región', '5-52': 'Alarma de colisión', '5-50': 'Subir y bajar de forma ilegal', '5-13': 'Vinculación de alarmas', '5-16': 'Alarma de nivel 2',
  '5-24': 'Recordatorio de manejo de alarmas', '5-32': 'Protección de alarmas', '5-33': 'Falsos positivos', '5-43': 'Riesgo de tres niveles', '5-44': 'Manejo clasificado de infracciones',
  '5-53': 'Alarmas frecuentes', '5-9': 'Grabación programada', '5-8': 'Fotos programadas', '5-10': 'Descarga por Wi-Fi', '5-30': 'Mensajes de voz programados', '5-37': 'Publicación de información personalizada',
  '5-18': 'Carretera temporal', '5-23': 'Accesorios', '5-38': 'Aviso de vencimiento', '5-51': 'Recordatorio de vencimiento', '5-54': 'Prohibir operación', '5-57': 'Estadística de pasajeros',
  // Sistema
  '663': 'Configuración del sistema', '664': 'Configuración de video', '998': 'Menú de negocio 809', '997': 'Enlace 809',
}

export const privilegeLabel = (id: string, fallback?: string): string => PRIVILEGE_LABELS[id] ?? (fallback && !/[㐀-鿿]/.test(fallback) ? fallback : `Permiso ${id}`)
