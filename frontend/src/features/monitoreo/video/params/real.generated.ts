// GENERADO por gen-real.mjs desde el espejo autenticado (deviceParamConfig*.js + lang_es.js). No editar a mano.
export interface RealSelect { id: string; options: Array<{ label: string; value: number }> }
export interface RealMulti { id: string; bits: string[] }

/** Opciones de los selects (valor = lo que se ENVÍA; el código real suma 1 a algunos). Clave = clave de vehi_data. */
export const SELECTS_808: Record<string, RealSelect> = {
 "32": {
  "id": "LocationReportingStrategy",
  "options": [
   {
    "label": "RPT temporizado",
    "value": 0
   },
   {
    "label": "Distancia RPT",
    "value": 1
   },
   {
    "label": "RPT cronometrado y de distancia",
    "value": 2
   }
  ]
 },
 "33": {
  "id": "LocationReportingSolution",
  "options": [
   {
    "label": "Según el estado de ACC",
    "value": 0
   },
   {
    "label": "Según el estado de inicio de sesión y el estado de ACC",
    "value": 1
   }
  ]
 },
 "69": {
  "id": "enableEettings",
  "options": [
   {
    "label": "Respuesta automática",
    "value": 0
   },
   {
    "label": "(ACC) -ON: Respuesta automática / OFF: Respuesta manual",
    "value": 1
   }
  ]
 },
 "112": {
  "id": "ImageVideoQuality",
  "options": [
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   }
  ]
 },
 "132": {
  "id": "licensePlateType",
  "options": [
   {
    "label": "Tarjeta Azul",
    "value": 1
   },
   {
    "label": "Tarjeta Amarilla",
    "value": 2
   },
   {
    "label": "Tarjeta Negra",
    "value": 3
   },
   {
    "label": "Tarjeta Blanca",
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
    "value": 7
   },
   {
    "label": "Amarillo agrícola",
    "value": 8
   },
   {
    "label": "Tarjeta Verde Agro",
    "value": 9
   },
   {
    "label": "Amarillo verde",
    "value": 10
   },
   {
    "label": "Tarjeta verde gradual",
    "value": 11
   },
   {
    "label": "Otro",
    "value": 12
   }
  ]
 },
 "145": {
  "id": "paramPTZBaud",
  "options": [
   {
    "label": "4800",
    "value": 0
   },
   {
    "label": "9600",
    "value": 1
   },
   {
    "label": "19200",
    "value": 2
   },
   {
    "label": "38400",
    "value": 3
   },
   {
    "label": "57600",
    "value": 4
   },
   {
    "label": "115200",
    "value": 5
   }
  ]
 },
 "146": {
  "id": "dataOutputFrequency",
  "options": [
   {
    "label": "500ms",
    "value": 0
   },
   {
    "label": "1000ms",
    "value": 1
   },
   {
    "label": "2000ms",
    "value": 2
   },
   {
    "label": "3000ms",
    "value": 3
   },
   {
    "label": "4000ms",
    "value": 4
   }
  ]
 },
 "P117.P1": {
  "id": "streamCodingMode",
  "options": [
   {
    "label": "0:CBRTasa de bits fija",
    "value": 0
   },
   {
    "label": "1:VBRTasa de bits variable",
    "value": 1
   },
   {
    "label": "2:ABRTasa de bits promedio",
    "value": 2
   },
   {
    "label": "Personalizar",
    "value": 3
   }
  ]
 },
 "P117.P6": {
  "id": "storeStreamEncodingMode",
  "options": [
   {
    "label": "0:CBRTasa de bits fija",
    "value": 0
   },
   {
    "label": "1:VBRTasa de bits variable",
    "value": 1
   },
   {
    "label": "2:ABRTasa de bits promedio",
    "value": 2
   },
   {
    "label": "Personalizar",
    "value": 3
   }
  ]
 },
 "P117.P2": {
  "id": "streamResolution",
  "options": [
   {
    "label": "QCIF",
    "value": 0
   },
   {
    "label": "CIF",
    "value": 1
   },
   {
    "label": "WCIF",
    "value": 2
   },
   {
    "label": "D1",
    "value": 3
   },
   {
    "label": "WD1",
    "value": 4
   },
   {
    "label": "720P",
    "value": 5
   },
   {
    "label": "1080P",
    "value": 6
   },
   {
    "label": "Personalizar",
    "value": 7
   }
  ]
 },
 "P117.P7": {
  "id": "storageStreamResolution",
  "options": [
   {
    "label": "QCIF",
    "value": 0
   },
   {
    "label": "CIF",
    "value": 1
   },
   {
    "label": "WCIF",
    "value": 2
   },
   {
    "label": "D1",
    "value": 3
   },
   {
    "label": "WD1",
    "value": 4
   },
   {
    "label": "720P",
    "value": 5
   },
   {
    "label": "1080P",
    "value": 6
   },
   {
    "label": "Personalizar",
    "value": 7
   }
  ]
 },
 "P117.P4": {
  "id": "streamingTargetFrameRate",
  "options": [
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   },
   {
    "label": "11",
    "value": 11
   },
   {
    "label": "12",
    "value": 12
   },
   {
    "label": "13",
    "value": 13
   },
   {
    "label": "14",
    "value": 14
   },
   {
    "label": "15",
    "value": 15
   },
   {
    "label": "16",
    "value": 16
   },
   {
    "label": "17",
    "value": 17
   },
   {
    "label": "18",
    "value": 18
   },
   {
    "label": "19",
    "value": 19
   },
   {
    "label": "20",
    "value": 20
   },
   {
    "label": "21",
    "value": 21
   },
   {
    "label": "22",
    "value": 22
   },
   {
    "label": "23",
    "value": 23
   },
   {
    "label": "24",
    "value": 24
   },
   {
    "label": "25",
    "value": 25
   },
   {
    "label": "26",
    "value": 26
   },
   {
    "label": "27",
    "value": 27
   },
   {
    "label": "28",
    "value": 28
   },
   {
    "label": "29",
    "value": 29
   },
   {
    "label": "30",
    "value": 30
   },
   {
    "label": "31",
    "value": 31
   },
   {
    "label": "32",
    "value": 32
   },
   {
    "label": "33",
    "value": 33
   },
   {
    "label": "34",
    "value": 34
   },
   {
    "label": "35",
    "value": 35
   },
   {
    "label": "36",
    "value": 36
   },
   {
    "label": "37",
    "value": 37
   },
   {
    "label": "38",
    "value": 38
   },
   {
    "label": "39",
    "value": 39
   },
   {
    "label": "40",
    "value": 40
   },
   {
    "label": "41",
    "value": 41
   },
   {
    "label": "42",
    "value": 42
   },
   {
    "label": "43",
    "value": 43
   },
   {
    "label": "44",
    "value": 44
   },
   {
    "label": "45",
    "value": 45
   },
   {
    "label": "46",
    "value": 46
   },
   {
    "label": "47",
    "value": 47
   },
   {
    "label": "48",
    "value": 48
   },
   {
    "label": "49",
    "value": 49
   },
   {
    "label": "50",
    "value": 50
   },
   {
    "label": "51",
    "value": 51
   },
   {
    "label": "52",
    "value": 52
   },
   {
    "label": "53",
    "value": 53
   },
   {
    "label": "54",
    "value": 54
   },
   {
    "label": "55",
    "value": 55
   },
   {
    "label": "56",
    "value": 56
   },
   {
    "label": "57",
    "value": 57
   },
   {
    "label": "58",
    "value": 58
   },
   {
    "label": "59",
    "value": 59
   },
   {
    "label": "60",
    "value": 60
   },
   {
    "label": "61",
    "value": 61
   },
   {
    "label": "62",
    "value": 62
   },
   {
    "label": "63",
    "value": 63
   },
   {
    "label": "64",
    "value": 64
   },
   {
    "label": "65",
    "value": 65
   },
   {
    "label": "66",
    "value": 66
   },
   {
    "label": "67",
    "value": 67
   },
   {
    "label": "68",
    "value": 68
   },
   {
    "label": "69",
    "value": 69
   },
   {
    "label": "70",
    "value": 70
   },
   {
    "label": "71",
    "value": 71
   },
   {
    "label": "72",
    "value": 72
   },
   {
    "label": "73",
    "value": 73
   },
   {
    "label": "74",
    "value": 74
   },
   {
    "label": "75",
    "value": 75
   },
   {
    "label": "76",
    "value": 76
   },
   {
    "label": "77",
    "value": 77
   },
   {
    "label": "78",
    "value": 78
   },
   {
    "label": "79",
    "value": 79
   },
   {
    "label": "80",
    "value": 80
   },
   {
    "label": "81",
    "value": 81
   },
   {
    "label": "82",
    "value": 82
   },
   {
    "label": "83",
    "value": 83
   },
   {
    "label": "84",
    "value": 84
   },
   {
    "label": "85",
    "value": 85
   },
   {
    "label": "86",
    "value": 86
   },
   {
    "label": "87",
    "value": 87
   },
   {
    "label": "88",
    "value": 88
   },
   {
    "label": "89",
    "value": 89
   },
   {
    "label": "90",
    "value": 90
   },
   {
    "label": "91",
    "value": 91
   },
   {
    "label": "92",
    "value": 92
   },
   {
    "label": "93",
    "value": 93
   },
   {
    "label": "94",
    "value": 94
   },
   {
    "label": "95",
    "value": 95
   },
   {
    "label": "96",
    "value": 96
   },
   {
    "label": "97",
    "value": 97
   },
   {
    "label": "98",
    "value": 98
   },
   {
    "label": "99",
    "value": 99
   },
   {
    "label": "100",
    "value": 100
   },
   {
    "label": "101",
    "value": 101
   },
   {
    "label": "102",
    "value": 102
   },
   {
    "label": "103",
    "value": 103
   },
   {
    "label": "104",
    "value": 104
   },
   {
    "label": "105",
    "value": 105
   },
   {
    "label": "106",
    "value": 106
   },
   {
    "label": "107",
    "value": 107
   },
   {
    "label": "108",
    "value": 108
   },
   {
    "label": "109",
    "value": 109
   },
   {
    "label": "110",
    "value": 110
   },
   {
    "label": "111",
    "value": 111
   },
   {
    "label": "112",
    "value": 112
   },
   {
    "label": "113",
    "value": 113
   },
   {
    "label": "114",
    "value": 114
   },
   {
    "label": "115",
    "value": 115
   },
   {
    "label": "116",
    "value": 116
   },
   {
    "label": "117",
    "value": 117
   },
   {
    "label": "118",
    "value": 118
   },
   {
    "label": "119",
    "value": 119
   },
   {
    "label": "120",
    "value": 120
   }
  ]
 },
 "P117.P9": {
  "id": "storageStreamTargetFrameRate",
  "options": [
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   },
   {
    "label": "11",
    "value": 11
   },
   {
    "label": "12",
    "value": 12
   },
   {
    "label": "13",
    "value": 13
   },
   {
    "label": "14",
    "value": 14
   },
   {
    "label": "15",
    "value": 15
   },
   {
    "label": "16",
    "value": 16
   },
   {
    "label": "17",
    "value": 17
   },
   {
    "label": "18",
    "value": 18
   },
   {
    "label": "19",
    "value": 19
   },
   {
    "label": "20",
    "value": 20
   },
   {
    "label": "21",
    "value": 21
   },
   {
    "label": "22",
    "value": 22
   },
   {
    "label": "23",
    "value": 23
   },
   {
    "label": "24",
    "value": 24
   },
   {
    "label": "25",
    "value": 25
   },
   {
    "label": "26",
    "value": 26
   },
   {
    "label": "27",
    "value": 27
   },
   {
    "label": "28",
    "value": 28
   },
   {
    "label": "29",
    "value": 29
   },
   {
    "label": "30",
    "value": 30
   },
   {
    "label": "31",
    "value": 31
   },
   {
    "label": "32",
    "value": 32
   },
   {
    "label": "33",
    "value": 33
   },
   {
    "label": "34",
    "value": 34
   },
   {
    "label": "35",
    "value": 35
   },
   {
    "label": "36",
    "value": 36
   },
   {
    "label": "37",
    "value": 37
   },
   {
    "label": "38",
    "value": 38
   },
   {
    "label": "39",
    "value": 39
   },
   {
    "label": "40",
    "value": 40
   },
   {
    "label": "41",
    "value": 41
   },
   {
    "label": "42",
    "value": 42
   },
   {
    "label": "43",
    "value": 43
   },
   {
    "label": "44",
    "value": 44
   },
   {
    "label": "45",
    "value": 45
   },
   {
    "label": "46",
    "value": 46
   },
   {
    "label": "47",
    "value": 47
   },
   {
    "label": "48",
    "value": 48
   },
   {
    "label": "49",
    "value": 49
   },
   {
    "label": "50",
    "value": 50
   },
   {
    "label": "51",
    "value": 51
   },
   {
    "label": "52",
    "value": 52
   },
   {
    "label": "53",
    "value": 53
   },
   {
    "label": "54",
    "value": 54
   },
   {
    "label": "55",
    "value": 55
   },
   {
    "label": "56",
    "value": 56
   },
   {
    "label": "57",
    "value": 57
   },
   {
    "label": "58",
    "value": 58
   },
   {
    "label": "59",
    "value": 59
   },
   {
    "label": "60",
    "value": 60
   },
   {
    "label": "61",
    "value": 61
   },
   {
    "label": "62",
    "value": 62
   },
   {
    "label": "63",
    "value": 63
   },
   {
    "label": "64",
    "value": 64
   },
   {
    "label": "65",
    "value": 65
   },
   {
    "label": "66",
    "value": 66
   },
   {
    "label": "67",
    "value": 67
   },
   {
    "label": "68",
    "value": 68
   },
   {
    "label": "69",
    "value": 69
   },
   {
    "label": "70",
    "value": 70
   },
   {
    "label": "71",
    "value": 71
   },
   {
    "label": "72",
    "value": 72
   },
   {
    "label": "73",
    "value": 73
   },
   {
    "label": "74",
    "value": 74
   },
   {
    "label": "75",
    "value": 75
   },
   {
    "label": "76",
    "value": 76
   },
   {
    "label": "77",
    "value": 77
   },
   {
    "label": "78",
    "value": 78
   },
   {
    "label": "79",
    "value": 79
   },
   {
    "label": "80",
    "value": 80
   },
   {
    "label": "81",
    "value": 81
   },
   {
    "label": "82",
    "value": 82
   },
   {
    "label": "83",
    "value": 83
   },
   {
    "label": "84",
    "value": 84
   },
   {
    "label": "85",
    "value": 85
   },
   {
    "label": "86",
    "value": 86
   },
   {
    "label": "87",
    "value": 87
   },
   {
    "label": "88",
    "value": 88
   },
   {
    "label": "89",
    "value": 89
   },
   {
    "label": "90",
    "value": 90
   },
   {
    "label": "91",
    "value": 91
   },
   {
    "label": "92",
    "value": 92
   },
   {
    "label": "93",
    "value": 93
   },
   {
    "label": "94",
    "value": 94
   },
   {
    "label": "95",
    "value": 95
   },
   {
    "label": "96",
    "value": 96
   },
   {
    "label": "97",
    "value": 97
   },
   {
    "label": "98",
    "value": 98
   },
   {
    "label": "99",
    "value": 99
   },
   {
    "label": "100",
    "value": 100
   },
   {
    "label": "101",
    "value": 101
   },
   {
    "label": "102",
    "value": 102
   },
   {
    "label": "103",
    "value": 103
   },
   {
    "label": "104",
    "value": 104
   },
   {
    "label": "105",
    "value": 105
   },
   {
    "label": "106",
    "value": 106
   },
   {
    "label": "107",
    "value": 107
   },
   {
    "label": "108",
    "value": 108
   },
   {
    "label": "109",
    "value": 109
   },
   {
    "label": "110",
    "value": 110
   },
   {
    "label": "111",
    "value": 111
   },
   {
    "label": "112",
    "value": 112
   },
   {
    "label": "113",
    "value": 113
   },
   {
    "label": "114",
    "value": 114
   },
   {
    "label": "115",
    "value": 115
   },
   {
    "label": "116",
    "value": 116
   },
   {
    "label": "117",
    "value": 117
   },
   {
    "label": "118",
    "value": 118
   },
   {
    "label": "119",
    "value": 119
   },
   {
    "label": "120",
    "value": 120
   }
  ]
 },
 "P118.P1": {
  "id": "audioVideoChannelsNumber",
  "options": [
   {
    "label": "0",
    "value": 0
   },
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   },
   {
    "label": "11",
    "value": 11
   },
   {
    "label": "12",
    "value": 12
   },
   {
    "label": "13",
    "value": 13
   },
   {
    "label": "14",
    "value": 14
   },
   {
    "label": "15",
    "value": 15
   },
   {
    "label": "16",
    "value": 16
   }
  ]
 },
 "P118.P2": {
  "id": "audioChannelsNumber",
  "options": [
   {
    "label": "0",
    "value": 0
   },
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   },
   {
    "label": "11",
    "value": 11
   },
   {
    "label": "12",
    "value": 12
   },
   {
    "label": "13",
    "value": 13
   },
   {
    "label": "14",
    "value": 14
   },
   {
    "label": "15",
    "value": 15
   },
   {
    "label": "16",
    "value": 16
   }
  ]
 },
 "P118.P3": {
  "id": "videoChannelsNumber_1",
  "options": [
   {
    "label": "0",
    "value": 0
   },
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   },
   {
    "label": "11",
    "value": 11
   },
   {
    "label": "12",
    "value": 12
   },
   {
    "label": "13",
    "value": 13
   },
   {
    "label": "14",
    "value": 14
   },
   {
    "label": "15",
    "value": 15
   },
   {
    "label": "16",
    "value": 16
   }
  ]
 },
 "P119.P1": {
  "id": "videoChannelsNumber_2",
  "options": [
   {
    "label": "0",
    "value": 0
   },
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   },
   {
    "label": "11",
    "value": 11
   },
   {
    "label": "12",
    "value": 12
   },
   {
    "label": "13",
    "value": 13
   },
   {
    "label": "14",
    "value": 14
   },
   {
    "label": "15",
    "value": 15
   },
   {
    "label": "16",
    "value": 16
   }
  ]
 }
}
export const SELECTS_905: Record<string, RealSelect> = {
 "32": {
  "id": "LocationReportingStrategy",
  "options": [
   {
    "label": "RPT temporizado",
    "value": 0
   },
   {
    "label": "Distancia RPT",
    "value": 1
   },
   {
    "label": "RPT cronometrado y de distancia",
    "value": 2
   }
  ]
 },
 "33": {
  "id": "LocationReportingSolution",
  "options": [
   {
    "label": "Según el estado de ACC",
    "value": 0
   },
   {
    "label": "Según el estado del camión pesado y vacío",
    "value": 1
   },
   {
    "label": "Según el estado de inicio de sesión y el estado de ACC",
    "value": 2
   },
   {
    "label": "Según el estado de inicio de sesión y el estado de vehículos pesados ​​y vacíos",
    "value": 3
   }
  ]
 },
 "69": {
  "id": "ISU_callAnsweringStrategy",
  "options": [
   {
    "label": "Respuesta automática",
    "value": 0
   },
   {
    "label": "(ACC) -ON: Respuesta automática / OFF: Respuesta manual",
    "value": 1
   }
  ]
 },
 "75": {
  "id": "ISU_voiceAnnounceVolumeControl",
  "options": [
   {
    "label": "0",
    "value": 0
   },
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   }
  ]
 },
 "112": {
  "id": "ImageVideoQuality",
  "options": [
   {
    "label": "1",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   },
   {
    "label": "6",
    "value": 6
   },
   {
    "label": "7",
    "value": 7
   },
   {
    "label": "8",
    "value": 8
   },
   {
    "label": "9",
    "value": 9
   },
   {
    "label": "10",
    "value": 10
   }
  ]
 },
 "119": {
  "id": "TimedPhotoMode",
  "options": [
   {
    "label": "No habilitar",
    "value": 0
   },
   {
    "label": "Viaje completo",
    "value": 1
   },
   {
    "label": "Bajo carga pesada",
    "value": 2
   }
  ]
 },
 "121": {
  "id": "TimerPhotoResolution",
  "options": [
   {
    "label": "320*240",
    "value": 0
   },
   {
    "label": "640*480",
    "value": 1
   },
   {
    "label": "800*600",
    "value": 2
   },
   {
    "label": "1024*768",
    "value": 3
   },
   {
    "label": "1280*960",
    "value": 4
   },
   {
    "label": "1920*1080",
    "value": 5
   }
  ]
 },
 "160": {
  "id": "ISU_RecordingMode",
  "options": [
   {
    "label": "Grabación completa",
    "value": 1
   },
   {
    "label": "Grabación en el flop",
    "value": 2
   }
  ]
 },
 "176": {
  "id": "VideoServerProtocolMode",
  "options": [
   {
    "label": "TCP",
    "value": 0
   },
   {
    "label": "UDP",
    "value": 1
   }
  ]
 },
 "200": {
  "id": "VideoDetectionSensitivity",
  "options": [
   {
    "label": "1(Más sensible)",
    "value": 1
   },
   {
    "label": "2",
    "value": 2
   },
   {
    "label": "3",
    "value": 3
   },
   {
    "label": "4",
    "value": 4
   },
   {
    "label": "5",
    "value": 5
   }
  ]
 }
}

/** Campos de varias casillas: máscara de bits (casilla i = bit i, la primera es el bit 0). */
export const MULTIS_808: Record<string, RealMulti> = {
 "80": {
  "id": "AlarmMaskWord",
  "bits": [
   "Emergencia",
   "Alarma de exceso de velocidad",
   "Conducir por fatiga",
   "Alerta temprana",
   "Fallo del módulo GNSS",
   "Antena GNSS perdida o cortada",
   "Cortocircuito de antena GNSS",
   "Subtensión de alimentación principal",
   "Fallo del suministro principal",
   "LCD o falla de pantalla",
   "Fallo del módulo TTS«Alarm»",
   "Mal funcionamiento de la cámara«Alarm»",
   "Fallo del módulo de la tarjeta IC de permiso de transporte por carretera",
   "Advertencia de exceso de velocidad",
   "Advertencia de conducción por fatiga",
   "Conducción irregular",
   "Advertencia de presión de los neumáticos",
   "Alarma anormal de zona ciega de giro a la derecha",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Alarma fuera del área",
   "Fuera de línea",
   "Carreteras y falta de tiempo o demasiado largo",
   "Desviación de ruta",
   "Fallo de VSS",
   "Excepción de combustible",
   "Vehículos robados(A través de disuasión de robo de vehículos)",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Alarma de vuelco de colisión",
   "Advertencia de vuelco"
  ]
 },
 "81": {
  "id": "documentSMSSwitch",
  "bits": [
   "Emergencia",
   "Alarma de exceso de velocidad",
   "Conducir por fatiga",
   "Alerta temprana",
   "Fallo del módulo GNSS",
   "Antena GNSS perdida o cortada",
   "Cortocircuito de antena GNSS",
   "Subtensión de alimentación principal",
   "Fallo del suministro principal",
   "LCD o falla de pantalla",
   "Fallo del módulo TTS«Alarm»",
   "Mal funcionamiento de la cámara«Alarm»",
   "Fallo del módulo de la tarjeta IC de permiso de transporte por carretera",
   "Advertencia de exceso de velocidad",
   "Advertencia de conducción por fatiga",
   "Conducción irregular",
   "Advertencia de presión de los neumáticos",
   "Alarma anormal de zona ciega de giro a la derecha",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Alarma fuera del área",
   "Fuera de línea",
   "Carreteras y falta de tiempo o demasiado largo",
   "Desviación de ruta",
   "Fallo de VSS",
   "Excepción de combustible",
   "Vehículos robados(A través de disuasión de robo de vehículos)",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Alarma de vuelco de colisión",
   "Advertencia de vuelco"
  ]
 },
 "82": {
  "id": "AlarmShootingSwitch",
  "bits": [
   "Emergencia",
   "Alarma de exceso de velocidad",
   "Conducir por fatiga",
   "Alerta temprana",
   "Fallo del módulo GNSS",
   "Antena GNSS perdida o cortada",
   "Cortocircuito de antena GNSS",
   "Subtensión de alimentación principal",
   "Fallo del suministro principal",
   "LCD o falla de pantalla",
   "Fallo del módulo TTS«Alarm»",
   "Mal funcionamiento de la cámara«Alarm»",
   "Fallo del módulo de la tarjeta IC de permiso de transporte por carretera",
   "Advertencia de exceso de velocidad",
   "Advertencia de conducción por fatiga",
   "Conducción irregular",
   "Advertencia de presión de los neumáticos",
   "Alarma anormal de zona ciega de giro a la derecha",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Alarma fuera del área",
   "Fuera de línea",
   "Carreteras y falta de tiempo o demasiado largo",
   "Desviación de ruta",
   "Fallo de VSS",
   "Excepción de combustible",
   "Vehículos robados(A través de disuasión de robo de vehículos)",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Alarma de vuelco de colisión",
   "Advertencia de vuelco"
  ]
 },
 "83": {
  "id": "AlarmShootingStorageMark",
  "bits": [
   "Emergencia",
   "Alarma de exceso de velocidad",
   "Conducir por fatiga",
   "Alerta temprana",
   "Fallo del módulo GNSS",
   "Antena GNSS perdida o cortada",
   "Cortocircuito de antena GNSS",
   "Subtensión de alimentación principal",
   "Fallo del suministro principal",
   "LCD o falla de pantalla",
   "Fallo del módulo TTS«Alarm»",
   "Mal funcionamiento de la cámara«Alarm»",
   "Fallo del módulo de la tarjeta IC de permiso de transporte por carretera",
   "Advertencia de exceso de velocidad",
   "Advertencia de conducción por fatiga",
   "Conducción irregular",
   "Advertencia de presión de los neumáticos",
   "Alarma anormal de zona ciega de giro a la derecha",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Alarma fuera del área",
   "Fuera de línea",
   "Carreteras y falta de tiempo o demasiado largo",
   "Desviación de ruta",
   "Fallo de VSS",
   "Excepción de combustible",
   "Vehículos robados(A través de disuasión de robo de vehículos)",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Alarma de vuelco de colisión",
   "Advertencia de vuelco"
  ]
 },
 "84": {
  "id": "KeySign",
  "bits": [
   "Emergencia",
   "Alarma de exceso de velocidad",
   "Conducir por fatiga",
   "Alerta temprana",
   "Fallo del módulo GNSS",
   "Antena GNSS perdida o cortada",
   "Cortocircuito de antena GNSS",
   "Subtensión de alimentación principal",
   "Fallo del suministro principal",
   "LCD o falla de pantalla",
   "Fallo del módulo TTS«Alarm»",
   "Mal funcionamiento de la cámara«Alarm»",
   "Fallo del módulo de la tarjeta IC de permiso de transporte por carretera",
   "Advertencia de exceso de velocidad",
   "Advertencia de conducción por fatiga",
   "Conducción irregular",
   "Advertencia de presión de los neumáticos",
   "Alarma anormal de zona ciega de giro a la derecha",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Alarma fuera del área",
   "Fuera de línea",
   "Carreteras y falta de tiempo o demasiado largo",
   "Desviación de ruta",
   "Fallo de VSS",
   "Excepción de combustible",
   "Vehículos robados(A través de disuasión de robo de vehículos)",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Alarma de vuelco de colisión",
   "Advertencia de vuelco"
  ]
 },
 "100": {
  "id": "TimedPhotoStorage",
  "bits": [
   "CH1",
   "CH2",
   "CH3",
   "CH4",
   "CH5"
  ]
 },
 "101": {
  "id": "distancePhotoStorage",
  "bits": [
   "CH1",
   "CH2",
   "CH3",
   "CH4",
   "CH5"
  ]
 },
 "122": {
  "id": "MaskWordFlag",
  "bits": [
   "Alarma de pérdida de video",
   "Alarma de cámara cubierta",
   "Alarma de falla de celda de memoria",
   "Fallo de otro equipo de video",
   "Alarma de sobrepoblación de bus",
   "Conducción anormal",
   "Umbral de grabación"
  ]
 },
 "144": {
  "id": "GNSSPositioningMode",
  "bits": [
   "Habilitar la orientación por GPS",
   "Habilitar el posicionamiento de Beidou",
   "Habilitar posicionamiento GLONASS",
   "Habilitar posicionamiento Galileo"
  ]
 },
 "P117.P11": {
  "id": "OSDSubtitleOverlaySettings",
  "bits": [
   "Fecha+Tiempo",
   "Placa",
   "Número de canal lógico",
   "Longitude/Latitude",
   "Velocidad récord de viaje",
   "Posicionamiento por satélite Velocidad",
   "Tiempo continuo de Conduccion"
  ]
 },
 "P124.P2": {
  "id": "ConditionalWakeUp",
  "bits": [
   "Emergencia",
   "Alarma de vuelco de colisión",
   "Apertura del vehículo"
  ]
 },
 "P124.P1": {
  "id": "Wake_mode",
  "bits": [
   "Despertar condicional",
   "Despertar programado",
   "Activación manual"
  ]
 },
 "P124.P3": {
  "id": "TimedWakeUp",
  "bits": [
   "Lunes",
   "Martes",
   "Miércoles",
   "Jueves",
   "Viernes",
   "Sábado",
   "Domingo"
  ]
 },
 "P124.P4": {
  "id": "customizeTimeWake",
  "bits": [
   "Personalizar Tiempo Despertar1",
   "Personalizar Tiempo Despertar2",
   "Personalizar Tiempo Despertar3",
   "Personalizar Tiempo Despertar4"
  ]
 }
}
export const MULTIS_905: Record<string, RealMulti> = {
 "80": {
  "id": "AlarmMaskWord",
  "bits": [
   "Emergencia",
   "Alerta temprana",
   "Fallo del módulo de posicionamiento del satélite",
   "Antena de posicionamiento satelital faltante o cortada",
   "Cortocircuito de la antena de posicionamiento del satélite",
   "Subtensión de alimentación principal de ISU",
   "Apagado principal de ISU",
   "El cristal líquido (LCD) muestra una falla en la ISU",
   "Fallo del módulo de síntesis de voz",
   "Mal funcionamiento de la cámara",
   "Fallo del dispositivo de cálculo de impuestos",
   "Fallo del evaluador de servicios (fila delantera y trasera)",
   "Fallo en la pantalla de publicidad LED",
   "Fallo en la pantalla de cristal líquido (LCD)",
   "Fallo del módulo de acceso de seguridad",
   "Fallo de la luz del techo del vehículo de crucero",
   "Alarma de exceso de velocidad",
   "Tiempo de espera de conducción continuo",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Área / Ruta de acceso",
   "Tiempo de conducción insuficiente / demasiado largo",
   "Camino prohibido",
   "Mal funcionamiento del sensor de velocidad del vehículo",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Excepción de almacenamiento de ISU",
   "Fallo del dispositivo de grabación",
   "El reloj en tiempo real del dispositivo de medición excede el rango de error especificado"
  ]
 },
 "81": {
  "id": "documentSMSSwitch",
  "bits": [
   "Emergencia",
   "Alerta temprana",
   "Fallo del módulo de posicionamiento del satélite",
   "Antena de posicionamiento satelital faltante o cortada",
   "Cortocircuito de la antena de posicionamiento del satélite",
   "Subtensión de alimentación principal de ISU",
   "Apagado principal de ISU",
   "El cristal líquido (LCD) muestra una falla en la ISU",
   "Fallo del módulo de síntesis de voz",
   "Mal funcionamiento de la cámara",
   "Fallo del dispositivo de cálculo de impuestos",
   "Fallo del evaluador de servicios (fila delantera y trasera)",
   "Fallo en la pantalla de publicidad LED",
   "Fallo en la pantalla de cristal líquido (LCD)",
   "Fallo del módulo de acceso de seguridad",
   "Fallo de la luz del techo del vehículo de crucero",
   "Alarma de exceso de velocidad",
   "Tiempo de espera de conducción continuo",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Área / Ruta de acceso",
   "Tiempo de conducción insuficiente / demasiado largo",
   "Camino prohibido",
   "Mal funcionamiento del sensor de velocidad del vehículo",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Excepción de almacenamiento de ISU",
   "Fallo del dispositivo de grabación",
   "El reloj en tiempo real del dispositivo de medición excede el rango de error especificado"
  ]
 },
 "82": {
  "id": "AlarmShootingSwitch",
  "bits": [
   "Emergencia",
   "Alerta temprana",
   "Fallo del módulo de posicionamiento del satélite",
   "Antena de posicionamiento satelital faltante o cortada",
   "Cortocircuito de la antena de posicionamiento del satélite",
   "Subtensión de alimentación principal de ISU",
   "Apagado principal de ISU",
   "El cristal líquido (LCD) muestra una falla en la ISU",
   "Fallo del módulo de síntesis de voz",
   "Mal funcionamiento de la cámara",
   "Fallo del dispositivo de cálculo de impuestos",
   "Fallo del evaluador de servicios (fila delantera y trasera)",
   "Fallo en la pantalla de publicidad LED",
   "Fallo en la pantalla de cristal líquido (LCD)",
   "Fallo del módulo de acceso de seguridad",
   "Fallo de la luz del techo del vehículo de crucero",
   "Alarma de exceso de velocidad",
   "Tiempo de espera de conducción continuo",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Área / Ruta de acceso",
   "Tiempo de conducción insuficiente / demasiado largo",
   "Camino prohibido",
   "Mal funcionamiento del sensor de velocidad del vehículo",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Excepción de almacenamiento de ISU",
   "Fallo del dispositivo de grabación",
   "El reloj en tiempo real del dispositivo de medición excede el rango de error especificado"
  ]
 },
 "83": {
  "id": "AlarmShootingStorageMark",
  "bits": [
   "Emergencia",
   "Alerta temprana",
   "Fallo del módulo de posicionamiento del satélite",
   "Antena de posicionamiento satelital faltante o cortada",
   "Cortocircuito de la antena de posicionamiento del satélite",
   "Subtensión de alimentación principal de ISU",
   "Apagado principal de ISU",
   "El cristal líquido (LCD) muestra una falla en la ISU",
   "Fallo del módulo de síntesis de voz",
   "Mal funcionamiento de la cámara",
   "Fallo del dispositivo de cálculo de impuestos",
   "Fallo del evaluador de servicios (fila delantera y trasera)",
   "Fallo en la pantalla de publicidad LED",
   "Fallo en la pantalla de cristal líquido (LCD)",
   "Fallo del módulo de acceso de seguridad",
   "Fallo de la luz del techo del vehículo de crucero",
   "Alarma de exceso de velocidad",
   "Tiempo de espera de conducción continuo",
   "Se agotó el tiempo de conducción acumulativo del día",
   "Alarma de estacionamiento de horas extras",
   "Área / Ruta de acceso",
   "Tiempo de conducción insuficiente / demasiado largo",
   "Camino prohibido",
   "Mal funcionamiento del sensor de velocidad del vehículo",
   "Alarma de incendio ilegal",
   "Alarma de desplazamiento ilegal",
   "Excepción de almacenamiento de ISU",
   "Fallo del dispositivo de grabación",
   "El reloj en tiempo real del dispositivo de medición excede el rango de error especificado"
  ]
 },
 "117": {
  "id": "PhotoStorageStrategy",
  "bits": [
   "Tomar fotos cuando cambie el estado de ACC",
   "Tomar fotos cuando el conductor inicie sesión y realice el check out",
   "Tome fotos cuando esté en el camión pesado",
   "Tomar fotos en el auto vacío",
   "Imágenes de sincronización",
   "Identificar fotos de conductores exitosos",
   "Tomar fotos de la conducción por fatiga",
   "Tomando fotografías conduciendo distraído",
   "Tomar fotos fumando mientras conduce",
   "Tomar fotos llamando mientras conduce",
   "Foto de alarma de exceso de velocidad"
  ]
 },
 "118": {
  "id": "PhotoUploadStrategy",
  "bits": [
   "Tomar fotos cuando cambie el estado de ACC",
   "Tomar fotos cuando el conductor inicie sesión y realice el check out",
   "Tome fotos cuando esté en el camión pesado",
   "Tomar fotos en el auto vacío",
   "Imágenes de sincronización",
   "Identificar fotos de conductores exitosos",
   "Tomar fotos de la conducción por fatiga",
   "Tomando fotografías conduciendo distraído",
   "Tomar fotos fumando mientras conduce",
   "Tomar fotos llamando mientras conduce",
   "Foto de alarma de exceso de velocidad"
  ]
 },
 "201": {
  "id": "SpecialAlarmVideoLockControlWord",
  "bits": [
   "El coche de crucero no funciona en la mesa / Tour en coche de red con pasajeros",
   "El reconocimiento facial del conductor no coincide con la alarma",
   "Alarma de fatiga fisiológica",
   "Alarma de conducción distraída",
   "Alarma de fumar de conducción",
   "Alarma de llamada de conducción",
   "Alarma de exceso de velocidad"
  ]
 }
}
