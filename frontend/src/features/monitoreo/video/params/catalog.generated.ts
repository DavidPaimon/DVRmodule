// GENERADO por scripts/gen-param-catalog.mjs desde docs/analisis/14 (9.5 y 9.6). No editar a mano: node scripts/gen-param-catalog.mjs.
import type { ParamTab } from './types'

export const PARAMS_808: ParamTab[] = [
  {
    "index": 0,
    "title": "Configuración de dispositivos",
    "groups": [
      {
        "id": "paramRegistration",
        "title": "Configuración de parámetros de registro",
        "fields": [
          {
            "id": "provincialId",
            "label": "ID provincial",
            "key": "129",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "cityId",
            "label": "ID de ciudad",
            "key": "130",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "schCarnum",
            "label": "Placa",
            "key": "131",
            "kind": "input",
            "maxLength": 9,
            "hint": "Nº de placa (clave `param_plate_number` sin traducir)"
          },
          {
            "id": "licensePlateType",
            "label": "Color de Placa",
            "key": "132",
            "kind": "select",
            "options": [
              {
                "label": "Azul",
                "value": 1
              },
              {
                "label": "Amarilla",
                "value": 2
              },
              {
                "label": "Negra",
                "value": 3
              },
              {
                "label": "Blanca",
                "value": 4
              },
              {
                "label": "Verde",
                "value": 5
              },
              {
                "label": "Amarillo verde",
                "value": 6
              },
              {
                "label": "Amarillo agrícola",
                "value": 8
              },
              {
                "label": "Amarillo agrícola (2)",
                "value": 91
              },
              {
                "label": "Verde agrícola",
                "value": 92
              },
              {
                "label": "Amarillo verde (2)",
                "value": 93
              },
              {
                "label": "Verde gradual",
                "value": 94
              },
              {
                "label": "Otro",
                "value": 9
              }
            ]
          }
        ]
      },
      {
        "id": "paramTerminalLinkSettings",
        "title": "Configuración de parámetros de enlace de terminal",
        "fields": [
          {
            "id": "heartbeatTransmissionInterval",
            "label": "Intervalo de transmisión de latido del terminal",
            "key": "1",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "TCPMessageResponseTimeout",
            "label": "TCP Tiempo de espera de respuesta de mensaje",
            "key": "2",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "TCPNumberRetransmissions",
            "label": "TCP Nº de retransmisiones de mensajes",
            "key": "3",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999
          },
          {
            "id": "UDPMessageResponseTimeout",
            "label": "UDP Tiempo de espera de respuesta de mensaje",
            "key": "4",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "UDPNumberRetransmissions",
            "label": "UDP Nº de retransmisiones de mensajes",
            "key": "5",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999
          },
          {
            "id": "SMSMessageResponseTimeout",
            "label": "SMS Tiempo de espera de respuesta de mensaje",
            "key": "6",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "SMSNumberRetransmissions",
            "label": "SMS Nº de retransmisiones de mensajes",
            "key": "7",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999
          }
        ]
      }
    ]
  },
  {
    "index": 1,
    "title": "Configuración de llamada / monitorización",
    "groups": [
      {
        "id": "paramRestrictionSettings",
        "title": "Configuración de parámetros de límite de llamadas",
        "fields": [
          {
            "id": "enableEettings",
            "label": "Método de respuesta",
            "key": "69",
            "kind": "select",
            "options": [
              {
                "label": "Respuesta automática",
                "value": 0
              },
              {
                "label": "ACC encendido: automática; apagado: manual",
                "value": 1
              }
            ]
          },
          {
            "id": "MaximumCallTime",
            "label": "Tiempo máximo de llamada por llamada",
            "key": "70",
            "kind": "input",
            "maxLength": 10,
            "hint": "(seg.) (0 no puede llamar, 4294967295 no está limitado)"
          },
          {
            "id": "MaximumMonthlyCallTime",
            "label": "Tiempo máximo de llamada mensual",
            "key": "71",
            "kind": "input",
            "maxLength": 10,
            "hint": "(seg.) (0 no puede llamar, 4294967295 no está limitado)"
          },
          {
            "id": "SMSNumber",
            "label": "N.º de SMS privilegiado de la plataforma de supervisión",
            "key": "73",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "MonitorPhoneNumbers",
            "label": "Supervisar el número de teléfono",
            "key": "72",
            "kind": "input",
            "maxLength": 31,
            "hint": "(Entero menor que 32 bits)"
          }
        ]
      },
      {
        "id": "ImageParameterSetting",
        "title": "Configuración de parámetros de imagen",
        "fields": [
          {
            "id": "ImageVideoQuality",
            "label": "Calidad de imagen / video",
            "key": "112",
            "kind": "select",
            "hint": "(1 mejor)"
          },
          {
            "id": "brightness",
            "label": "Brillo",
            "key": "113",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 255
          },
          {
            "id": "contrastRatio",
            "label": "Relación de contraste",
            "key": "114",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 127
          },
          {
            "id": "saturation",
            "label": "Saturación",
            "key": "115",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 127
          },
          {
            "id": "chroma",
            "label": "Chroma",
            "key": "116",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 255
          }
        ]
      },
      {
        "id": "telNumberSetting",
        "title": "Ajustes de parámetros de número de teléfono relevante",
        "fields": [
          {
            "id": "phoneMonitoringPlatform",
            "label": "TEL Nº. de la plataforma de monitoreo",
            "key": "64",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "phoneFactorySetting",
            "label": "Restaurar la configuración de fábrica TEL Nº.",
            "key": "66",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "TextAlarmNumber",
            "label": "No de alarma de texto SMS de terminal de aceptación",
            "key": "68",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "phoneMonitoringPlatformSMS",
            "label": "SMS TEL Nº. de la plataforma de monitoreo",
            "key": "67",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "ResetPhoneNumber",
            "label": "Restablecer el número de teléfono",
            "key": "65",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          }
        ]
      }
    ]
  },
  {
    "index": 2,
    "title": "Vehiculo",
    "groups": [
      {
        "id": "driveTimeSettings",
        "title": "Longitud Set mientras conduce",
        "fields": [
          {
            "id": "maxSpeed",
            "label": "Velocidad máxima",
            "key": "85",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0-255 KM / H)"
          },
          {
            "id": "overSpeedTime",
            "label": "Duracion de Velocidad",
            "key": "86",
            "kind": "input",
            "maxLength": 3,
            "hint": "(seg.)"
          },
          {
            "id": "liChengNum",
            "label": "Lectura de Odometro",
            "key": "128",
            "kind": "input",
            "maxLength": 9,
            "hint": "(1/10 KM)"
          },
          {
            "id": "totalDriveTime",
            "label": "Tiempo total de Conduccion",
            "key": "88",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "continueDriveTime",
            "label": "Tiempo continuo de Conduccion",
            "key": "87",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "maxParkTime",
            "label": "Tiempo Maximo de Parqueo",
            "key": "90",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "minRestTime",
            "label": "Tiempo minimo de Descanso",
            "key": "89",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "OverspeedWarningDifference",
            "label": "Diferencia de advertencia de exceso de velocidad",
            "key": "91",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0.1Km)"
          },
          {
            "id": "FatigueDrivingWarningDifference",
            "label": "Diferencia de advertencia de conducción por fatiga",
            "key": "92",
            "kind": "input",
            "maxLength": 9,
            "hint": "(segundo)"
          }
        ]
      },
      {
        "id": "LocationReportingSettings",
        "title": "Configuración de informes de ubicación",
        "fields": [
          {
            "id": "LocationReportingStrategy",
            "label": "Estrategia de informes de ubicación",
            "key": "32",
            "kind": "select"
          },
          {
            "id": "LocationReportingSolution",
            "label": "Solución de informes de ubicación",
            "key": "33",
            "kind": "select"
          }
        ]
      },
      {
        "id": "intervalSettings",
        "title": "Parametros Intervalo de reportaje",
        "fields": [
          {
            "id": "sleepInterval",
            "label": "Intervalo de Sueño",
            "key": "39",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "urgentAlarmInterval",
            "label": "Intervalo Alarma de Emergencia",
            "key": "40",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "defaultInterval",
            "label": "Intervalo Predeterminado",
            "key": "41",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          },
          {
            "id": "notLoggedInterval",
            "label": "Intervalo Conductor no Ingresado",
            "key": "34",
            "kind": "input",
            "maxLength": 9,
            "hint": "(seg.)"
          }
        ]
      },
      {
        "id": "distanceSettings",
        "title": "Configura Intervalo de reportaje por distancia",
        "fields": [
          {
            "id": "sleepDistance",
            "label": "Intervalo de dormir x distancia",
            "key": "46",
            "kind": "input",
            "maxLength": 9,
            "hint": "(meter)"
          },
          {
            "id": "urgentAlarmDistance",
            "label": "Intervalo de Alarma Emergencia x Distancia",
            "key": "47",
            "kind": "input",
            "maxLength": 9,
            "hint": "(meter)"
          },
          {
            "id": "defaultDistance",
            "label": "Intervalo de Distancia Predeterminado",
            "key": "44",
            "kind": "input",
            "maxLength": 9,
            "hint": "(meter)"
          },
          {
            "id": "notLoggedDistance",
            "label": "Intervalo de distancia del controlador no registrado",
            "key": "45",
            "kind": "input",
            "maxLength": 9,
            "hint": "(meter)"
          },
          {
            "id": "inflectionAngle",
            "label": "Relleno de inflexión de ángulo de biografía",
            "key": "48",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0-179 grados)"
          }
        ]
      }
    ]
  },
  {
    "index": 3,
    "title": "Configuración del servidor",
    "groups": [
      {
        "id": "ServerParameterSettings",
        "title": "Configuración de los parámetros del servidor",
        "fields": [
          {
            "id": "ServerAPN",
            "label": "APN del servidor primario, punto de acceso telefónico de comunicación inalámbrica",
            "key": "16",
            "kind": "input",
            "maxLength": 30
          },
          {
            "id": "WirelessCallUsername",
            "label": "Nombre de usuario de acceso telefónico a comunicación inalámbrica del servidor primario",
            "key": "17",
            "kind": "input",
            "maxLength": 30
          },
          {
            "id": "WirelessCallPsw",
            "label": "Contraseña de marcado de comunicación inalámbrica del servidor primario",
            "key": "18",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "PrimaryServerAddress",
            "label": "Dirección del servidor primario (ip o nombre de dominio)",
            "key": "19",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "BackupServerAPN",
            "label": "APN del servidor de respaldo, punto de acceso telefónico de comunicación inalámbrica",
            "key": "20",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "BackupWirelessCallUsername",
            "label": "Nombre de usuario de acceso telefónico de comunicación inalámbrica del servidor de respaldo",
            "key": "21",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "BackupWirelessCallPsw",
            "label": "Contraseña de marcado de comunicación inalámbrica del servidor de respaldo",
            "key": "22",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "BackupPrimaryServerAddress",
            "label": "Dirección del servidor de respaldo (ip o nombre de dominio)",
            "key": "23",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "ServerTCPPort",
            "label": "Puerto TCP del servidor",
            "key": "24",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "ServerUDPPort",
            "label": "Puerto UDP del servidor",
            "key": "25",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          }
        ]
      },
      {
        "id": "ICCertification",
        "title": "Certificación de tarjeta IC",
        "fields": [
          {
            "id": "ICCertificationServerIP",
            "label": "Tarjeta de transporte por carretera Autenticación de tarjeta IC Dirección IP o nombre de dominio del servidor maestro",
            "key": "26",
            "kind": "input",
            "maxLength": 255
          },
          {
            "id": "ICCertificationTCPPort",
            "label": "Puerto TCP del servidor principal de autenticación de la tarjeta IC de la tarjeta de transporte por carretera",
            "key": "27",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "ICCertificationUDPPort",
            "label": "Puerto UDP del servidor principal de autenticación de la tarjeta IC de la tarjeta de transporte por carretera",
            "key": "28",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "ICCertificationBackupServerIP",
            "label": "Dirección IP o nombre de dominio del servidor de respaldo de autenticación de tarjeta IC de permiso de transporte por carretera",
            "key": "29",
            "kind": "input",
            "maxLength": 255
          }
        ]
      }
    ]
  },
  {
    "index": 4,
    "title": "Configuración del servidor secundario",
    "groups": [
      {
        "id": "secondaryServerParameterSettings",
        "title": "Configuración de los parámetros del servidor",
        "fields": [
          {
            "id": "secondaryServerAPN",
            "label": "APN del servidor secundario, punto de acceso telefónico de comunicación inalámbrica",
            "key": "35",
            "kind": "input"
          },
          {
            "id": "secondaryWirelessCallUsername",
            "label": "Nombre de usuario de acceso telefónico a la comunicación inalámbrica del servidor secundario",
            "key": "36",
            "kind": "input"
          },
          {
            "id": "secondaryWirelessCallPsw",
            "label": "Contraseña de marcado de comunicación inalámbrica del servidor secundario",
            "key": "37",
            "kind": "input"
          },
          {
            "id": "secondaryPrimaryServerAddress",
            "label": "Dirección del servidor secundario (ip o nombre de dominio)",
            "key": "38",
            "kind": "input"
          }
        ]
      }
    ]
  },
  {
    "index": 5,
    "title": "Sistema de alarma",
    "groups": [
      {
        "id": "ElectronicFenceSetting",
        "title": "Configuración de valla electrónica",
        "fields": [
          {
            "id": "ElectronicFenceRadius",
            "label": "Radio de valla electrónica",
            "key": "49",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535,
            "hint": "(meter)"
          }
        ]
      },
      {
        "id": "CollisionAlarmParameterSetting",
        "title": "Configuración de parámetros de alarma de colisión",
        "fields": [
          {
            "id": "RolloverAngle",
            "label": "Ángulo de vuelco",
            "key": "94",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 255,
            "hint": "Grados"
          }
        ]
      }
    ]
  },
  {
    "index": 7,
    "title": "Configuración GNSS",
    "groups": [
      {
        "id": "dataUpload",
        "title": "Carga de datos",
        "fields": [
          {
            "id": "dataUploadSettings",
            "label": "Configuración de carga de datos",
            "key": "149",
            "kind": "input",
            "maxLength": 9,
            "hint": "(segundo)"
          },
          {
            "id": "paramPTZBaud",
            "label": "Velocidad en baudios",
            "key": "145",
            "kind": "select"
          },
          {
            "id": "dataOutputFrequency",
            "label": "Frecuencia de salida de datos",
            "key": "146",
            "kind": "select"
          },
          {
            "id": "dataAcquisitionFrequency",
            "label": "Frecuencia de adquisición de datos",
            "key": "147",
            "kind": "input",
            "maxLength": 9,
            "hint": "La unidad son segundos, el valor predeterminado es 1"
          }
        ]
      }
    ]
  },
  {
    "index": 8,
    "title": "Configuración bus CAN",
    "groups": [
      {
        "id": "timeIntervalSetting",
        "title": "Intervalo de tiempo Setting (en)",
        "fields": [
          {
            "id": "CAN1AcquisitionInterval",
            "label": "CAN CAN CAN Bus Canal 1 Intervalo de adquisición",
            "key": "256",
            "kind": "input",
            "min": 0,
            "max": 2147483647,
            "hint": "(Milisegundo) (ms)"
          },
          {
            "id": "CAN1UploadInterval",
            "label": "CAN CAN CAN Bus Canal 1 Intervalo de carga",
            "key": "257",
            "kind": "input",
            "hint": "0 significa que no hay colección"
          },
          {
            "id": "CAN2AcquisitionInterval",
            "label": "CAN CAN Bus Canal 2 Intervalo de adquisición",
            "key": "258",
            "kind": "input",
            "min": 0,
            "max": 65535,
            "hint": "Segundos (s)"
          },
          {
            "id": "CAN2UploadInterval",
            "label": "CAN CAN Bus Canal 2 Intervalo de carga",
            "key": "259",
            "kind": "input",
            "hint": "0 significa que no se carga"
          }
        ]
      }
    ]
  },
  {
    "index": 9,
    "title": "Video Param",
    "groups": [
      {
        "id": "realTimeStream",
        "title": "Configuración de parámetros de flujo en tiempo real",
        "fields": [
          {
            "id": "streamCodingMode",
            "label": "Modo de codificación de flujo en tiempo real",
            "key": "P117.P1",
            "kind": "select"
          },
          {
            "id": "streamResolution",
            "label": "Resolución de flujo en tiempo real",
            "key": "P117.P2",
            "kind": "select",
            "maxLength": 9
          },
          {
            "id": "streamKeyframeInterval",
            "label": "Intervalo de fotogramas clave de transmisión en tiempo real",
            "key": "P117.P3",
            "kind": "input",
            "maxLength": 4,
            "min": 1,
            "max": 1000
          },
          {
            "id": "streamingTargetFrameRate",
            "label": "Velocidad de fotogramas objetivo de transmisión en tiempo real",
            "key": "P117.P4",
            "kind": "select"
          },
          {
            "id": "streamTargetBitRate",
            "label": "Tasa de bits objetivo de transmisión en tiempo real",
            "key": "P117.P5",
            "kind": "input",
            "maxLength": 9,
            "hint": "(kbps）"
          }
        ]
      },
      {
        "id": "StorageStream",
        "title": "Configuración de parámetros de flujo de almacenamiento",
        "fields": [
          {
            "id": "storeStreamEncodingMode",
            "label": "Modo de codificación de secuencia de almacenamiento",
            "key": "P117.P6",
            "kind": "select"
          },
          {
            "id": "storageStreamResolution",
            "label": "Resolución de flujo de almacenamiento",
            "key": "P117.P7",
            "kind": "select"
          },
          {
            "id": "storageStreamKeyframeInterval",
            "label": "Intervalo de fotogramas clave de secuencia de almacenamiento",
            "key": "P117.P8",
            "kind": "input",
            "maxLength": 4,
            "min": 1,
            "max": 1000
          },
          {
            "id": "storageStreamTargetFrameRate",
            "label": "Velocidad de cuadros de destino de la secuencia de almacenamiento",
            "key": "P117.P9",
            "kind": "select"
          },
          {
            "id": "storageStreamTargetBitRate",
            "label": "Velocidad de bits de destino de la secuencia de almacenamiento",
            "key": "P117.P10",
            "kind": "input",
            "maxLength": 9,
            "hint": "(kbps)"
          }
        ]
      }
    ]
  },
  {
    "index": 10,
    "title": "Lista de canales de audio y video",
    "groups": [
      {
        "id": "AudioVideoChannelParameterConfig",
        "title": "Configuración de parámetros de canal de audio y video",
        "fields": [
          {
            "id": "audioVideoChannelsNumber",
            "label": "Nº total de canales de audio y video",
            "key": "P118.P1",
            "kind": "select"
          }
        ]
      },
      {
        "id": "AudioChannelParameterConfig",
        "title": "Configuración de parámetros del canal de audio",
        "fields": [
          {
            "id": "audioChannelsNumber",
            "label": "Nº total de canales de audio",
            "key": "P118.P2",
            "kind": "select"
          }
        ]
      },
      {
        "id": "videoChannelParameterConfig",
        "title": "Configuración de parámetros del canal de video",
        "fields": [
          {
            "id": "videoChannelsNumber_1",
            "label": "Nº total de canales de video",
            "key": "P118.P3",
            "kind": "select"
          }
        ]
      }
    ]
  },
  {
    "index": 11,
    "title": "Otros parámetros",
    "groups": [
      {
        "id": "SpecialAlarmPercentage",
        "title": "La grabación de alarma especial ocupa el porcentaje de umbral de almacenamiento de la memoria principal",
        "fields": [
          {
            "id": "StorageThreshold",
            "label": "Umbral de almacenamiento",
            "key": "P121.P1",
            "kind": "input",
            "maxLength": 2,
            "hint": "La grabación de alarma especial ocupa el porcentaje de umbral de almacenamiento de la memoria principal"
          },
          {
            "id": "alarmSpeedTime",
            "label": "Duration (en)",
            "key": "P121.P2",
            "kind": "input",
            "maxLength": 3,
            "hint": "Valor 1 ~ 99, valor predeterminado 20"
          },
          {
            "id": "StartTime",
            "label": "Hora de inicio",
            "key": "P121.P3",
            "kind": "input",
            "maxLength": 3,
            "hint": "0~255"
          }
        ]
      },
      {
        "id": "IndividualVideoChannelConfig",
        "title": "Configuración de parámetros de canal de video individual",
        "fields": [
          {
            "id": "videoChannelsNumber_2",
            "label": "Nº total de canales de video",
            "key": "P119.P1",
            "kind": "select"
          }
        ]
      }
    ]
  },
  {
    "index": 12,
    "title": "Despertar (Configuración de despertar)",
    "groups": [
      {
        "id": "ImageAnalysisAlarmParameterSetting",
        "title": "Configuración de parámetros de alarma de análisis de imagen",
        "fields": [
          {
            "id": "VehicleLoadCapacity",
            "label": "Capacidad de carga del vehículo",
            "key": "P123.P1",
            "kind": "input",
            "maxLength": 15,
            "min": 0,
            "max": 255,
            "hint": "Los pasajeros transportan a los pasajeros para determinar el número de pasajeros, y cuando los resultados del análisis de video exceden, se genera una alarma."
          },
          {
            "id": "FatigueThreshold",
            "label": "Umbral de fatiga",
            "key": "P123.P2",
            "kind": "input",
            "maxLength": 15,
            "min": 0,
            "max": 255,
            "hint": "Umbral de alarma de conducción de fatiga de análisis de video, cuando ocurre una alarma"
          }
        ]
      }
    ]
  },
  {
    "index": 13,
    "title": "Active Safety Parameters (en)",
    "groups": [
      {
        "id": "safetyModeSetting",
        "title": "Active Safety Parameters (en)",
        "fields": [
          {
            "id": "roadNetworkDiagram",
            "label": "Road Network Diagram Basic Info (en)",
            "key": "65283",
            "kind": "textarea",
            "maxLength": 255
          },
          {
            "id": "loadBasicInformation",
            "label": "Load Basic Info (en)",
            "key": "65284",
            "kind": "textarea",
            "maxLength": 255
          }
        ]
      }
    ]
  }
]

export const PARAMS_905: ParamTab[] = [
  {
    "index": 0,
    "title": "Configuración de dispositivos",
    "groups": [
      {
        "id": "paramRegistration",
        "title": "Configuración de parámetros de registro",
        "fields": [
          {
            "id": "provincialId",
            "label": "ID provincial",
            "key": "129",
            "kind": "input",
            "maxLength": 3,
            "min": 1,
            "max": 255
          },
          {
            "id": "cityId",
            "label": "ID de ciudad",
            "key": "130",
            "kind": "input",
            "maxLength": 3,
            "min": 1,
            "max": 255
          },
          {
            "id": "schCarnum",
            "label": "Placa",
            "key": "148",
            "kind": "input",
            "maxLength": 9,
            "hint": "(Menos de 10 bits) Eliminar abreviaturas de provincia"
          }
        ]
      },
      {
        "id": "paramTerminalLinkSettings",
        "title": "Configuración de parámetros de enlace de terminal",
        "fields": [
          {
            "id": "ISUheartbeatTransmissionInterval",
            "label": "Intervalo de envío de latido de ISU",
            "key": "1",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "TCPMessageResponseTimeout",
            "label": "TCP Tiempo de espera de respuesta de mensaje",
            "key": "2",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "TCPNumberRetransmissions",
            "label": "TCP Nº de retransmisiones de mensajes",
            "key": "3",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999
          },
          {
            "id": "SMSMessageResponseTimeout",
            "label": "SMS Tiempo de espera de respuesta de mensaje",
            "key": "4",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999,
            "hint": "(segundo)"
          },
          {
            "id": "SMSNumberRetransmissions",
            "label": "SMS Nº de retransmisiones de mensajes",
            "key": "5",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 999999
          },
          {
            "id": "ISU_RecordingMode",
            "label": "Modo de grabación ISU",
            "key": "160",
            "kind": "select"
          },
          {
            "id": "MaximumRecordingFile",
            "label": "Longitud máxima del archivo de grabación ISU",
            "key": "161",
            "kind": "input",
            "maxLength": 3,
            "hint": "(1~255 Minuto )"
          },
          {
            "id": "LCD_heartbeatInterval",
            "label": "Intervalo de latidos de LCD",
            "key": "162",
            "kind": "input",
            "maxLength": 2,
            "hint": "(1~60 Segundos )"
          },
          {
            "id": "LED_heartbeatInterval",
            "label": "Intervalo de latidos del LED",
            "key": "163",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0~255 Segundos )"
          }
        ]
      },
      {
        "id": "vehicleTaxi",
        "title": "Taxi",
        "fields": [
          {
            "id": "LimitsNumberTimesMeteringDevice",
            "label": "Límites en el número de veces que funciona el dispositivo de medición",
            "key": "144",
            "kind": "input",
            "maxLength": 4,
            "min": 0,
            "max": 9999,
            "hint": ";0 No significa restricciones"
          },
          {
            "id": "TimeLimitOfMeteringDevice",
            "label": "Límite de tiempo del dispositivo de medición",
            "key": "145",
            "kind": "input",
            "maxLength": 10,
            "hint": "(YYYYMMDDhh);0000000000 No significa restricciones"
          },
          {
            "id": "TaxiBusinessOperationLicenseNumber",
            "label": "Número de licencia de operación comercial de taxis",
            "key": "146",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "TaxiBusinessAbbreviation",
            "label": "Abreviatura del negocio de taxis",
            "key": "147",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "changeShiftsDirectionList",
            "label": "Cambiar lista de dirección de turnos",
            "key": "149",
            "kind": "input",
            "maxLength": 32,
            "hint": "Separado por un punto y coma, hasta 20 bytes en la dirección de cada ubicación"
          },
          {
            "id": "FrameNumber",
            "label": "Frame No.",
            "key": "150",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "licensePlateType",
            "label": "Color de Vehiculo",
            "key": "151",
            "kind": "select",
            "maxLength": 32,
            "options": [
              {
                "label": "Azul",
                "value": 1
              },
              {
                "label": "Amarilla",
                "value": 2
              },
              {
                "label": "Negra",
                "value": 3
              },
              {
                "label": "Blanca",
                "value": 4
              },
              {
                "label": "Verde",
                "value": 5
              },
              {
                "label": "Amarillo verde",
                "value": 6
              },
              {
                "label": "Amarillo agrícola",
                "value": 8
              },
              {
                "label": "Amarillo agrícola (2)",
                "value": 91
              },
              {
                "label": "Verde agrícola",
                "value": 92
              },
              {
                "label": "Amarillo verde (2)",
                "value": 93
              },
              {
                "label": "Verde gradual",
                "value": 94
              },
              {
                "label": "Otro",
                "value": 9
              }
            ]
          },
          {
            "id": "UniqueNumberOfMeteringDevice",
            "label": "Número único de dispositivo de medición",
            "key": "152",
            "kind": "input",
            "maxLength": 10
          }
        ]
      }
    ]
  },
  {
    "index": 1,
    "title": "Configuración de llamada / monitorización",
    "groups": [
      {
        "id": "paramRestrictionSettings",
        "title": "Configuración de parámetros de límite de llamadas",
        "fields": [
          {
            "id": "ISU_callAnsweringStrategy",
            "label": "Estrategia de respuesta de llamadas de ISU",
            "key": "69",
            "kind": "select"
          },
          {
            "id": "MaximumCallTime",
            "label": "Tiempo máximo de llamada por llamada",
            "key": "70",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "MaximumMonthlyCallTime",
            "label": "Tiempo máximo de llamada mensual",
            "key": "71",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "PhoneCornetLength",
            "label": "Longitud de la corneta del teléfono",
            "key": "72",
            "kind": "input",
            "maxLength": 5
          },
          {
            "id": "MonitorPhoneNumbers",
            "label": "Supervisar el número de teléfono",
            "key": "73",
            "kind": "input",
            "maxLength": 31,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "ISU_deviceMaintenancePassword",
            "label": "Contraseña de mantenimiento del dispositivo ISU",
            "key": "74",
            "kind": "input",
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "ISU_voiceAnnounceVolumeControl",
            "label": "Control de volumen de anuncio de voz de ISU",
            "key": "75",
            "kind": "select"
          },
          {
            "id": "TelecallServiceCenterCustomerServicePhone",
            "label": "Telecall Service Center Customer Service Phone",
            "key": "76",
            "kind": "input",
            "hint": "(Entero menor que 32 bits)"
          }
        ]
      },
      {
        "id": "ImageParameterSetting",
        "title": "Configuración de parámetros de imagen",
        "fields": [
          {
            "id": "ImageVideoQuality",
            "label": "Calidad de imagen / video",
            "key": "112",
            "kind": "select",
            "hint": "(1 mejor)"
          },
          {
            "id": "brightness",
            "label": "Brillo",
            "key": "113",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 255
          },
          {
            "id": "contrastRatio",
            "label": "Relación de contraste",
            "key": "114",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 127
          },
          {
            "id": "saturation",
            "label": "Saturación",
            "key": "115",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 127
          },
          {
            "id": "chroma",
            "label": "Chroma",
            "key": "116",
            "kind": "input",
            "maxLength": 3,
            "min": 0,
            "max": 255
          }
        ]
      },
      {
        "id": "telNumberSetting",
        "title": "Ajustes de parámetros de número de teléfono relevante",
        "fields": [
          {
            "id": "phoneMonitoringPlatform",
            "label": "TEL Nº. de la plataforma de monitoreo",
            "key": "64",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "phoneFactorySetting",
            "label": "Restaurar la configuración de fábrica TEL Nº.",
            "key": "66",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "TextAlarmNumber",
            "label": "Recibir número de alarma de texto SMS de ISU",
            "key": "68",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "phoneMonitoringPlatformSMS",
            "label": "SMS TEL Nº. de la plataforma de monitoreo",
            "key": "67",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          },
          {
            "id": "ResetPhoneNumber",
            "label": "Restablecer el número de teléfono",
            "key": "65",
            "kind": "input",
            "maxLength": 32,
            "hint": "(Entero menor que 32 bits)"
          }
        ]
      }
    ]
  },
  {
    "index": 2,
    "title": "Vehiculo",
    "groups": [
      {
        "id": "driveTimeSettings",
        "title": "Longitud Set mientras conduce",
        "fields": [
          {
            "id": "maxSpeed",
            "label": "Velocidad máxima",
            "key": "85",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0-255 KM / H)"
          },
          {
            "id": "overSpeedTime",
            "label": "Duracion de Velocidad",
            "key": "86",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0-255 seg.)"
          },
          {
            "id": "continueDriveTime",
            "label": "Umbral de tiempo de conducción continuo",
            "key": "87",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "minRestTime",
            "label": "Tiempo minimo de Descanso",
            "key": "88",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "maxParkTime",
            "label": "Tiempo Maximo de Parqueo",
            "key": "89",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "totalDriveTime",
            "label": "Umbral de tiempo de conducción acumulado para el día",
            "key": "90",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "liChengNum",
            "label": "Lectura de Odometro",
            "key": "128",
            "kind": "input",
            "maxLength": 9,
            "hint": "(1/10 KM)"
          },
          {
            "id": "OverspeedWarningDifference",
            "label": "Diferencia de advertencia de exceso de velocidad",
            "key": "91",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535,
            "hint": "(seg.)"
          },
          {
            "id": "DynamicCheckInterval",
            "label": "Intervalo de verificación dinámica",
            "key": "92",
            "kind": "input",
            "maxLength": 3,
            "hint": "30-255 (minutos); 0: no habilitar"
          }
        ]
      },
      {
        "id": "LocationReportingSettings",
        "title": "Configuración de informes de ubicación",
        "fields": [
          {
            "id": "LocationReportingStrategy",
            "label": "Estrategia de informes de ubicación",
            "key": "32",
            "kind": "select"
          },
          {
            "id": "LocationReportingSolution",
            "label": "Solución de informes de ubicación",
            "key": "33",
            "kind": "select"
          }
        ]
      },
      {
        "id": "intervalSettings",
        "title": "Parametros Intervalo de reportaje",
        "fields": [
          {
            "id": "notLoggedInterval",
            "label": "Intervalo de informes no registrados",
            "key": "34",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "ACC_OFF_ReportingInterval",
            "label": "ACC OFF Intervalo de informe",
            "key": "35",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "ACC_ON_ReportingInterval",
            "label": "ACC ON Intervalo de informes",
            "key": "36",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "EmptyCarReportingInterval",
            "label": "Intervalo de informes de vehículos vacíos",
            "key": "37",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "HeavyTruckReportingInterval",
            "label": "Intervalo de notificación de camiones pesados",
            "key": "38",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "paramSleepInterval",
            "label": "Intervalo de Sueño",
            "key": "39",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "paramUrgentAlarmInterval",
            "label": "Intervalo Alarma de Emergencia",
            "key": "40",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "TimeSleepModeAfterOFF",
            "label": "Tiempo para ingresar al modo de suspensión después de ACC OFF",
            "key": "175",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "sleepAfter_ACC_OFF",
            "label": "Tiempo para dormir después de ACC OFF",
            "key": "49",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          },
          {
            "id": "shutdownAfter_ACC_OFF",
            "label": "Tiempo para entrar en apagado después de ACC OFF",
            "key": "50",
            "kind": "input",
            "maxLength": 5,
            "hint": "(seg.)"
          }
        ]
      },
      {
        "id": "distanceSettings",
        "title": "Configura Intervalo de reportaje por distancia",
        "fields": [
          {
            "id": "notLoggedDistance",
            "label": "Intervalo de distancia de notificación no registrado",
            "key": "41",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "ACC_OFF_ReportFistanceInterval",
            "label": "ACC OFF Informe Intervalo de distancia",
            "key": "42",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "ACC_ON_ReportFistanceInterval",
            "label": "ACC ON Informe Intervalo de distancia",
            "key": "43",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "EmptyCarReportingFistanceInterval",
            "label": "Intervalo de distancia de notificación de vehículo vacío",
            "key": "44",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "HeavyCarReportingFistanceInterval",
            "label": "Intervalo de distancia de notificación de vehículos pesados",
            "key": "45",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "paramSleepDistance",
            "label": "Intervalo de dormir x distancia",
            "key": "46",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "paramUrgentAlarmDistance",
            "label": "Intervalo de Alarma Emergencia x Distancia",
            "key": "47",
            "kind": "input",
            "maxLength": 5,
            "hint": "(meter)"
          },
          {
            "id": "paramInflectionAngle",
            "label": "Relleno de inflexión de ángulo de biografía",
            "key": "48",
            "kind": "input",
            "maxLength": 3,
            "hint": "(0-179 grados)"
          }
        ]
      }
    ]
  },
  {
    "index": 3,
    "title": "Configuración del servidor",
    "groups": [
      {
        "id": "ServerParameterSettings",
        "title": "Configuración de los parámetros del servidor",
        "fields": [
          {
            "id": "MPServerAPN",
            "label": "Plataforma de monitoreo APN del servidor primario, punto de acceso telefónico de comunicación inalámbrica",
            "key": "16",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "MPWirelessCallUsername",
            "label": "Plataforma de monitoreo Nombre de usuario de acceso telefónico a comunicación inalámbrica del servidor primario",
            "key": "17",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "MPWirelessCallPsw",
            "label": "Plataforma de monitoreo Contraseña de marcado de comunicación inalámbrica del servidor primario",
            "key": "18",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "MPPrimaryServerAddress",
            "label": "Plataforma de monitoreo Dirección del servidor primario (ip o nombre de dominio)",
            "key": "19",
            "kind": "input"
          },
          {
            "id": "MPBackupServerAPN",
            "label": "Plataforma de monitoreo APN del servidor de respaldo, punto de acceso telefónico de comunicación inalámbrica",
            "key": "20",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "MPBackupWirelessCallUsername",
            "label": "Plataforma de monitoreo Nombre de usuario de acceso telefónico de comunicación inalámbrica del servidor de respaldo",
            "key": "21",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "MPBackupWirelessCallPsw",
            "label": "Plataforma de monitoreo Contraseña de marcado de comunicación inalámbrica del servidor de respaldo",
            "key": "22",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "MPBackupPrimaryServerAddress",
            "label": "Plataforma de monitoreo Dirección del servidor de respaldo (ip o nombre de dominio)",
            "key": "23",
            "kind": "input"
          },
          {
            "id": "MPMasterServerTCPPort",
            "label": "Plataforma de monitoreo Puerto TCP del servidor maestro",
            "key": "24",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "MPBackUpServerTCPPort",
            "label": "Plataforma de monitoreo Puerto TCP del servidor de respaldo",
            "key": "25",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "CardPrimaryServerAddress",
            "label": "Pase de una tarjeta Dirección del servidor primario (ip o nombre de dominio)",
            "key": "26",
            "kind": "input"
          },
          {
            "id": "CardMasterServerTCPPort",
            "label": "Pase de una tarjeta Puerto TCP del servidor maestro",
            "key": "27",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          },
          {
            "id": "CardBackupPrimaryServerAddress",
            "label": "Pase de una tarjeta Dirección del servidor de respaldo (ip o nombre de dominio)",
            "key": "28",
            "kind": "input"
          },
          {
            "id": "CardBackUpServerTCPPort",
            "label": "Pase de una tarjeta Puerto TCP del servidor de respaldo",
            "key": "29",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          }
        ]
      },
      {
        "id": "VideoServerParameterSettings",
        "title": "Configuración de los parámetros del servidor de vídeo",
        "fields": [
          {
            "id": "VideoServerProtocolMode",
            "label": "Modo de protocolo del servidor de vídeo",
            "key": "176",
            "kind": "select"
          },
          {
            "id": "VideoServerAPN",
            "label": "Servidor de video APN, punto de acceso telefónico de comunicación inalámbrica",
            "key": "177",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "VideoServerWirelessVommunicationUsername",
            "label": "Nombre de usuario de acceso telefónico de comunicación inalámbrica del servidor de vídeo",
            "key": "178",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "VideoServerWirelessCommunicationPassword",
            "label": "Contraseña de marcado de comunicación inalámbrica del servidor de vídeo",
            "key": "179",
            "kind": "input",
            "maxLength": 32
          },
          {
            "id": "VideoServerAddress",
            "label": "Dirección del servidor de vídeo, IP o nombre de dominio",
            "key": "180",
            "kind": "input"
          },
          {
            "id": "VideoServerPort",
            "label": "Puerto del servidor de vídeo",
            "key": "181",
            "kind": "input",
            "maxLength": 5,
            "min": 0,
            "max": 65535
          }
        ]
      }
    ]
  },
  {
    "index": 4,
    "title": "Configuración del servidor secundario",
    "groups": [
      {
        "id": "CallParametersSetting",
        "title": "Configuración de parámetros de llamada",
        "fields": [
          {
            "id": "FuelSurcharge",
            "label": "Recargo por combustible",
            "key": "240",
            "kind": "input",
            "maxLength": 4,
            "hint": "Formato: xxx.x yuan, 0 no está habilitado"
          },
          {
            "id": "FuelSurchargeData",
            "label": "Fecha de vigencia del recargo por combustible",
            "key": "241",
            "kind": "input",
            "maxLength": 8,
            "hint": "El formato es AAAAMMDD (las banderas 0 no están habilitadas)"
          },
          {
            "id": "FixedCallFee",
            "label": "Tarifa de llamada fija",
            "key": "242",
            "kind": "input",
            "maxLength": 4,
            "hint": "Formato: xxx.x yuan, 0 no está habilitado"
          },
          {
            "id": "EffectiveDateOfFixedCall",
            "label": "Fecha efectiva de la llamada fija",
            "key": "243",
            "kind": "input",
            "maxLength": 8,
            "hint": "El formato es AAAAMMDD (las banderas 0 no están habilitadas)"
          }
        ]
      },
      {
        "id": "extraInformationSetting",
        "title": "INFO adicional. Configuración",
        "fields": [
          {
            "id": "EmptyTurnIntoHeavy",
            "label": "Información adicional sobre el mensaje de voz vacío para convertir en pesado",
            "key": "256",
            "kind": "textarea",
            "maxLength": 100
          },
          {
            "id": "HeavyTurnIntoEmpty",
            "label": "Información adicional de aviso de voz vacío para convertir pesado",
            "key": "257",
            "kind": "textarea",
            "maxLength": 100
          },
          {
            "id": "VoiceReminderAfterServiceEvaluation",
            "label": "Recordatorio de voz después de la evaluación del servicio",
            "key": "258",
            "kind": "textarea",
            "maxLength": 100
          }
        ]
      }
    ]
  },
  {
    "index": 5,
    "title": "Sistema de alarma",
    "groups": [
      {
        "id": "alermParameters",
        "title": "Parámetro de alarma",
        "fields": [
          {
            "id": "VideoLatchTimeBeforeKeyEventAlarm",
            "label": "Tiempo de bloqueo del video antes de la alarma de evento clave",
            "key": "196",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 65535,
            "hint": "(seg.)"
          },
          {
            "id": "VideoLatchAfterAlarm",
            "label": "Duración del bloqueo del video después de la alarma de evento crítico",
            "key": "197",
            "kind": "input",
            "maxLength": 6,
            "min": 0,
            "max": 65535,
            "hint": "(seg.)"
          },
          {
            "id": "KeyEventVideoRetentionTime",
            "label": "Tiempo de retención del video del evento clave",
            "key": "198",
            "kind": "input",
            "maxLength": 6,
            "hint": "(0~65535 Hora )"
          },
          {
            "id": "FaceRecognitionThreshold",
            "label": "Umbral de reconocimiento facial",
            "key": "199",
            "kind": "input",
            "maxLength": 3,
            "min": 1,
            "max": 100
          },
          {
            "id": "VideoDetectionSensitivity",
            "label": "Sensibilidad de detección de video",
            "key": "200",
            "kind": "select"
          }
        ]
      }
    ]
  },
  {
    "index": 6,
    "title": "Configuración de fotos",
    "groups": [
      {
        "id": "ruleTimingPictureSpan",
        "title": "Imágenes de sincronización",
        "fields": [
          {
            "id": "TimedPhotoMode",
            "label": "Modo de foto temporizada",
            "key": "119",
            "kind": "select"
          },
          {
            "id": "TimeLapsePhotoInterval",
            "label": "Intervalo de fotos de lapso de tiempo",
            "key": "120",
            "kind": "input",
            "maxLength": 6,
            "hint": "(segundo)"
          },
          {
            "id": "TimerPhotoResolution",
            "label": "Resolución de la foto del temporizador",
            "key": "121",
            "kind": "select"
          }
        ]
      }
    ]
  }
]
