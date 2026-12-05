// Etiquetas en español de las banderas posicionales del CMS (cadena 0/1; el ORDEN es el contrato con el servidor, no reordenar).
// Fuente de posiciones: docs/analisis/23-server-management.md, «Catálogo de banderas».
export const FLAG_LABELS: Record<string, string[]> = {
  configFunctionDataReport: [
    'Seguridad con IA', 'Gestión con IA', 'Taxi inteligente', 'Volquetas inteligentes', 'Menú de negocio 809', 'Vehículo oficial', 'Educación en seguridad',
    'Cálculo de seguridad', 'Informe de posicionamiento de vehículos', 'Análisis epidemiológico', 'Plataforma de ciudad', 'Bus escolar inteligente', 'Bus escolar',
  ],
  cloudDisplayManagement: [
    'Pantalla de nube inteligente', 'Pantalla de nube de seguridad', 'Pantalla de supervisión', 'Pantalla de nube de taxi', 'Pantalla de nube de volquetas',
    'Flujo hacia la pantalla grande', 'Pantalla de operación', 'Pantalla de seguridad', 'Pantalla de volquetas (nueva)', 'Pantalla de operación 3D',
    'Pantalla de seguridad 3D', 'Pantalla epidemiológica', 'Operación de taxi', 'Ingresos de taxi', 'Pantalla grande combinada',
  ],
  kanbanManagement: ['Panel de IA', 'Panel de datos', 'Panel de control diario', 'Panel de supervisión', 'Tablero de taxi'],
  safeManagement: [
    'Atención de seguridad activa', 'Análisis de atención de alarmas', 'Consulta de falsos positivos', 'Análisis de falsos positivos', 'Informe integral de alarmas clave',
    'Informe de análisis epidemiológico', 'Informe de identificación del conductor', 'Evidencia de seguridad activa', 'Análisis de alarmas', 'Programa de fallos de terminal',
    'Retrato de riesgo de seguridad activa', 'Informe de seguridad', 'Informe de operación personalizado', 'Informe de operación de control de riesgo inteligente',
    'Informe de monitoreo de la empresa', 'Informes de monitoreo',
  ],
  historyBack: ['Recorrido de seguridad'],
  operaManagement: [
    'Información de conductores', 'Gestión de traspasos', 'Transferir a la empresa matriz', 'Línea de valla', 'Informe de interrupción', 'Información de regiones', 'Tarjeta SIM',
    'Tarjeta IC', 'Licencias de conducir', 'Certificados de transporte', 'Licencia de circulación en línea', 'Aseguradora', 'Gestión de mantenimiento', 'Gestión de accidentes',
    'Gestión de infracciones', 'Suscripciones por correo', 'Gestión de plataforma', 'Gestión de banners', 'Avisos y anuncios', 'Recordatorio de vencimientos', 'Grupo de menús personalizados',
    'Uso común', 'Comprobante de instalación (Zhejiang)', 'Gestión de zonas clave', 'Gestión de mantenimiento (2)', 'Informe de instalación (Wuxi)',
  ],
  commonManagementStd: [
    'Ocultar el código de verificación al iniciar sesión', 'Ocultar el código de verificación complejo al iniciar sesión', 'Verificar el inicio de sesión de la API',
    'Exigir verificación por SMS al cambiar la contraseña', 'Permitir modificar el número de celular', 'Deshabilitar el inicio de sesión desde la app',
    'La placa y el nombre de usuario son el mismo', 'Configuración del directorio de navegación', 'Mostrar el estado de inspección del vehículo', 'Desactivar columnas fijas en tablas',
    'Mostrar reglas de exceso de velocidad en carretera', 'Clasificación de alarmas de plataforma', 'Reprocesamiento de alarmas repetidas', 'Limpiar alarmas en tiempo real ya atendidas',
    'Configuración del envío de alarmas por WeChat empresarial', 'Ocultar datos personales del conductor', 'Ocultar parte del texto de los mensajes de texto',
    'Ocultar el intercambio global de puntos, líneas y áreas', 'Permitir el monitor de vehículos por vencer', 'Filtrar por empresa autorizada a usuarios comunes',
    'Los usuarios comunes no pueden modificar información del vehículo', 'Eliminación de archivos multimedia del servidor', 'Modificación del kilometraje diario', 'Líneas en operación',
    'Kilometraje por análisis de GPS', 'Función estándar de Sichuan', 'Alta automática del conductor al pasar la tarjeta', 'Mostrar el nombre de la empresa en la página de informes',
    'Recordatorios frecuentes de inspección', 'Marca de agua superpuesta', 'Habilitar geocodificación a medida', 'La app deshabilita la escucha del intercomunicador',
    'Habilitar la vinculación de reglas con empresas', '809 de Fujian', 'Distribución de vehículos en tiempo real', 'Modificar el consumo de combustible', '809 de Shanghái',
    'Código de verificación por celular al iniciar sesión', 'Límite de velocidad máxima y tiempo de conducción con fatiga', 'Reproducción de video en vivo con Wasm',
    'Permisos de canales de vista previa', 'Agregar la configuración de pantalla de más alto nivel', 'Atención de alarmas en la plataforma superior', 'Habilitar fórmulas de Excel',
    'Autorización automática del robot de WeChat al agregar un vehículo', 'Validación de sesión de medios', 'Número de sesión de descarga', 'Incluir alarmas por nivel',
    'Mostrar falsas alarmas', 'Habilitar el uso compartido global de vehículos coincidentes',
  ],
  vehicleDataReport: [
    'Informe de conducción', 'Kilometraje', 'Detalle de kilometraje', 'Comportamiento de conducción', 'Velocidad de seguimiento', 'Detalle de rastreo', 'Conducción nocturna',
    'Informe de viajes', 'Resumen de trabajo del vehículo', 'Exceso de velocidad mensual', 'Detalle de exceso de velocidad en recta y curva', 'Conducción anormal', 'Informe de conductores',
    'Informe de dispositivos', 'Informe ADAS', 'Detalle de viajes', 'Informe de estacionamiento', 'Detalle de vehículos en tránsito', 'Resumen de vehículos en tránsito', 'Detalle de información enviada',
  ],
  otherDataReport: [
    'En línea y fuera de línea', 'Multimedia', 'Informe de texto, imagen, audio y video', 'Consulta de datos', 'Análisis de posicionamiento', 'Comportamiento de usuarios', 'Informe de envíos',
    'Seguimiento de tres días', 'Análisis estadístico', 'MAC de equipos', 'Alarmas', 'Estadísticas preparadas por la policía', 'Estadísticas', 'Consulta', 'Resumen de conducción del vehículo',
    'Identificación de tarjetas de identificación', 'Registro de altas de terminales', 'Informe de infracciones de vehículos',
  ],
  ledgerReport: [
    'Datos de operación (Jibiao)', 'Registro de monitoreo (Jibiao)', 'Reporte de infracciones de la empresa (Jibiao)', 'Libro de monitoreo (estándar de Shanghái)', 'Libro de monitoreo (Zhanjiang)',
    'Informe de monitoreo (Chuanbiao)', 'Informe de monitoreo (etiqueta negra)', 'Umbral de exceso de velocidad', 'Libro común', 'Libro de monitoreo dinámico', 'Informe de monitoreo 24 horas',
    'Informe de monitoreo (Fujian)', 'Libro de monitoreo (Guangdong)', 'Gestión de evaluación (Beijing)', 'Libro de monitoreo (Guangxi)', 'Libro de monitoreo (Xinjiang)', 'Libro de monitoreo (Anhui)',
  ],
  vehicleSupervisionReport: [
    'Exceso de velocidad por clase', 'Evaluación de exceso de velocidad por departamento', 'Análisis de puntos ciegos', 'Infracciones', 'Detalle de deriva de terminales', 'Nivel de conducción con fatiga',
    'Control conjunto en red', 'Vencimiento del embargo', 'Parada y prohibición', 'Informe de alarmas por nivel', 'Nivel de desplazamiento sin conexión', 'Nivel de operación de madrugada',
  ],
  electricFenceReport: ['Geocerca', 'Estadísticas de viajes', 'Alarma de puntos de ruta'],
  sensorDataReport: [
    'Combustible', 'Detalle del seguimiento de aceite', 'Carga', 'Temperatura', 'Presión de neumáticos', 'Nivel de agua', 'Adelante y atrás', 'Cerraduras electrónicas',
    'Estadísticas de pasajeros', 'Sensor G', 'OBD', 'Alarma de entradas y salidas', 'Alarma de puerta magnética', 'Estadísticas de pasajeros (2)',
  ],
  regulatoryAssessmentReport: [
    'Control de supervisión', 'Empresas de control conjunto en red', 'Estadísticas conjuntas en red', 'Evaluación de supervisión conjunta', 'Análisis estadístico de alarmas',
    'Análisis de atención de alarmas de la empresa', 'Puntuación de gestión de operación', 'Revisión puntual de empresas y vehículos', 'Estadísticas de seguridad activa',
    'Evaluación de supervisión dinámica', 'Registro de supervisión de la plataforma superior', 'Informes regulatorios (plataforma de ciudad)',
  ],
  operationFaultReport: ['Fallas', 'Alarmas de video', 'Medios almacenados', 'Actualización de dispositivos', 'Informe de reparación', 'Alarma de GPS interrumpido', 'Alarmas falsas y positivas'],
  safeConfigDataReport: [
    'Comprobar la seguridad de la contraseña de la cuenta', 'Bloquear el inicio de sesión tras varios fallos', 'La interfaz de inicio de sesión no muestra la API',
    'Cifrar con AES la contraseña de inicio de sesión', 'Habilitar la política de seguridad de contenido (CSP)', 'Prohibir el acceso a la API', 'Deshabilitar el acceso a la API',
    'El inicio de sesión de la API solo admite POST', 'Desactivar la gestión de registros', 'Habilitar cabeceras de respuesta de seguridad', 'Cifrar la contraseña en el inicio de sesión de la API',
    'Habilitar CORS (dominio cruzado)',
  ],
  dirtyManagement: ['Elevador abierto (juicio de volquetas)', 'Cubierta abierta (juicio de volquetas)'],
}
