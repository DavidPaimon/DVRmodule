#!/usr/bin/env python3
"""Genera frontend/src/features/reportes/catalog.generated.ts.

Fuentes (solo lectura):
  - docs/analisis/00-menu-servidor.txt y docs/analisis/24-reportes.md (en este repo)
  - .analysis/mirror (espejo de las páginas y JS de CMSV6), .analysis/lang_es.js y
    .analysis/tools/report_table.py  -> en el repo principal (ignorado por git).
    Ruta: variable de entorno DVR_ROOT (por defecto /home/paimon/Proyectos/DVRmodule).
  - frontend/src/features/navigation/labels.dict.ts (etiquetas del menú en español)
  - frontend/scripts/report-overrides.json (correcciones manuales: etiquetas, columnas, parámetros)

Uso: python3 scripts/gen-report-catalog.py   (desde frontend/)
No editar el archivo generado a mano: usar report-overrides.json.
"""
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
ROOT = os.environ.get('DVR_ROOT', '/home/paimon/Proyectos/DVRmodule')
MIRROR = ROOT + '/.analysis/mirror'
MIRROR_AUTH = ROOT + '/.analysis/mirror_auth'  # re-espejo con sesión (archivos que antes daban 404)
ROOTS = [MIRROR, MIRROR_AUTH]
ALLOWED_REST = set(open(os.path.join(HERE, '..', '..', 'backend', 'app', 'core', 'allowed_rest_prefixes.txt'), encoding='utf8').read().split())
REST_PATH_RE = re.compile(r'[A-Za-z][A-Za-z0-9_]*(/[A-Za-z0-9_]+)*(/[A-Za-z0-9_]+(\.action)?)')  # misma regla que backend/app/core/allowed_rest.py
WRITE_RE = re.compile(r'(^|/|_)(save|update|delete|insert|add|remove|merge|audit|autoSave)', re.I)
OUT = os.path.join(HERE, '..', 'src', 'features', 'reportes', 'catalog.generated.ts')

spec = importlib.util.spec_from_file_location('report_table', ROOT + '/.analysis/tools/report_table.py')
rt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rt)
LANG = rt.lang


def rd(p):
    try:
        return open(p, encoding='utf8', errors='ignore').read()
    except OSError:
        return ''


# ---------------------------------------------------------------- menú (copia del repo)
entries = []
stack = []
for line in open(REPO + '/docs/analisis/00-menu-servidor.txt', encoding='utf8'):
    m = re.match(r'^(\s*)- (\S+) \| ([^|]*)\| ([^|]*)\| privi=(.*)$', line.rstrip('\n'))
    if not m:
        continue
    d = len(m.group(1)) // 2
    stack = stack[:d] + [m.group(2)]
    entries.append(dict(depth=d, name=m.group(2), title=m.group(3).strip(), url=m.group(4).strip(),
                        privi=m.group(5).strip(), path=list(stack)))
for i, e in enumerate(entries):
    e['leaf'] = i + 1 >= len(entries) or entries[i + 1]['depth'] <= e['depth']

labels_ts = rd(REPO + '/frontend/src/features/navigation/labels.dict.ts')
LABELS = {k: v for k, v in re.findall(r'^\s*"([^"]+)":\s*"((?:[^"\\]|\\.)*)",?$', labels_ts, re.M)}
OVR = json.load(open(HERE + '/report-overrides.json', encoding='utf8'))
REPORT_LABELS = OVR.get('labels', {})
COLS_ES = OVR.get('columns', {})          # clave de campo -> etiqueta
PER = OVR.get('reports', {})              # name -> parches parciales

REPORT_ROOTS = {'tongji', 'dirtTruck', 'wisdomCar', 'safety'}
CHINA_ROOTS = {'dirtTruck', 'wisdomCar'}
REPORT_DIRS = ('StatisticalReports/', 'safeStatisticalReports/', 'wisdomCarManagement/',
               'DirtTruckManagement/', 'SupervisionReportChengWei/')

# ---------------------------------------------------------------- despachadores (doc 24)
doc24 = rd(REPO + '/docs/analisis/24-reportes.md')
disp = {}  # name -> [targets]
cur_dir = ''
for line in doc24.split('## Despachadores')[-1].splitlines():
    h = re.match(r'^### (?:(\w+)/)?(\w+\.html)', line)
    if h:
        cur_dir = h.group(1) or 'StatisticalReports'
        continue
    m = re.match(r'^- \w+=\S+ → (.+?)  ← menú: .*\(([^()]+)\)\s*$', line)
    if m and cur_dir:
        tg = [t.strip() for t in m.group(1).split(', ') if t.strip().endswith(tuple('0123456789')) or '.html' in t]
        disp[m.group(2)] = [(cur_dir, t) for t in tg]


def resolve_page(base_dir, target):
    t = target.split('?')[0]
    for root in ROOTS:
        if t.startswith('/808gps/'):
            p = root + t
        elif '/' in t:
            p = root + '/808gps/' + t
        else:
            p = root + '/808gps/' + base_dir + '/' + t
        if os.path.isfile(p):
            return p
    return None


def query_of(url):
    q = url.split('?', 1)[1] if '?' in url else ''
    return dict(x.split('=', 1) for x in q.split('&') if '=' in x)


# ---------------------------------------------------------------- análisis de página
def lang_label(expr):
    m = re.search(r'lang\.(\w+)', expr)
    if m:
        return LANG.get(m.group(1), m.group(1))
    m = re.search(r'[\'"]([^\'"]+)[\'"]', expr)
    return m.group(1) if m else ''


def columns_of(src):
    cols, seen = [], set()
    for blk in re.findall(r'\{([^{}]*)\}', src):
        if 'display' not in blk or re.search(r'pid:|pclass:|combox|bgicon', blk):
            continue
        n = re.search(r'\bname:\s*[\'"](\w+)[\'"]', blk)
        d = re.search(r'\bdisplay:\s*([^,\n]+)', blk)
        if not (n and d) or not re.search(r'\bwidth:|\balign:', blk):
            continue
        if re.search(r'\bhide:\s*true', blk) or n.group(1) in ('index', 'operator', 'type', 'selecttime', 'vehiIdnos', 'queryIdnos'):
            continue
        if n.group(1) in seen:
            continue
        seen.add(n.group(1))
        cols.append({'key': n.group(1), 'label': lang_label(d.group(1))})
    for m in re.finditer(r'field:\s*[\'"](\w+)[\'"][^{}]*?title:\s*([^,}\n]+)', src):
        if m.group(1) not in seen and m.group(1) not in ('index', 'operator'):
            seen.add(m.group(1))
            cols.append({'key': m.group(1), 'label': lang_label(m.group(2))})
    return cols



LOCAL_DIRS = ('StatisticalReports', 'safeStatisticalReports', 'wisdomCarManagement', 'DirtTruckManagement',
              'SupervisionReportChengWei', 'EvidenceManagement')


def page_scripts(html_path):
    """Scripts propios de la página (rutas absolutas o relativas), sin librerías generales."""
    out = []
    base = os.path.dirname(html_path)
    for src in re.findall(r'<script[^>]+src="([^"]+)"', rd(html_path)):
        src = src.split('?')[0]
        cands = [os.path.normpath(os.path.join(base, src))] if not src.startswith('/') else []
        for root in ROOTS:
            cands.append(root + src if src.startswith('/808gps/') else root + '/808gps' + src)
        p = next((c for c in cands if os.path.isfile(c)), None)
        if not p:
            continue
        rel = next((os.path.relpath(p, r + '/808gps') for r in ROOTS if p.startswith(r + '/808gps/')), '')
        if rel.split('/')[0] in LOCAL_DIRS and os.path.basename(p) not in ('search_option.js', 'public.js', 'alarmManager.js', 'alarmTreeSelect.js'):
            out.append(p)
    return out


def analyze_page(path):
    html = rd(path)
    js = page_scripts(path)
    src = html + '\n' + '\n'.join(rd(j) for j in js)
    a = {'cols': columns_of(src)}
    EXC = re.compile(r'Excel|Export|Csv|Pdf|getEditAuthority|Config|loadCompany|getUserVehicle|saveAlarmHandle|rocessing|getGateSto|Authority|Language|loadDriverList|loadUserCompanys|getDirtTruckPage', re.I)
    ACT = r'[\'"]/?(?:report/|808gps/)?(\w*Stan\w+_\w+)\.action(\?[^\'"]*)?[\'"]'
    ep, extra = None, {}
    for pat in (r'newOption\.action\s*=\s*' + ACT, r'flexigrid\(\{[^}]*?url:\s*' + ACT, r'\burl:\s*' + ACT, r'\.action\s*=\s*' + ACT, r'\baction\s*=\s*' + ACT):
        for lit in re.finditer(pat, src, re.S):
            if not EXC.search(lit.group(1)):
                ep = lit.group(1)
                qs = (lit.group(2) or '?')[1:]
                extra = dict(x.split('=', 1) for x in qs.split('&') if '=' in x and not x.endswith('=') and not x.startswith('toMap'))
                break
        if ep:
            break
    rest = re.search(r'(?:url|action|Action)\s*[:=]\s*[\'"](/(?!js/|808gps/)[A-Za-z][\w/]*/[\w/]+)[\'"]', src)
    a['rest'] = rest.group(1) if rest and not ep else None
    STD = {'json', 'begintime', 'endtime', 'selCompanyId', 'vehicleType', 'toMap', 'sortname', 'sortorder', 'page', 'rp',
           'vehiIds', 'objectType', 'month', 'day', 'hasGps', 'days', 'selCompanyLeave'}
    for nm in re.findall(r"name:\s*'(\w+)'\s*,\s*value:", src):
        if nm not in STD and nm not in extra:
            extra[nm] = '0' if re.search(r'(Time|Mile|Length|Count|Value|Speed|Days|Num)$', nm) else ''
    a['endpoint'] = ep
    a['extra'] = extra
    em = re.search(r'(?:exportAction|reportForm\.action)\s*=\s*' + ACT, src)
    a['export'] = em.group(1) if em else None
    if not a['export']:
        ex = re.findall(r'(\w*Stan\w+_\w*(?:[Ee]xport|Excel|Csv|Pdf)\w*)\.action', src)
        a['export'] = ex[0] if ex else None
    ot = re.search(r'newOption\.objectType\s*=\s*(\d+)', src)
    a['new_obj'] = ot.group(1) if ot else None
    tm = re.search(r'newOption\.timeMode\s*=\s*(\d+)', src)
    a['time_mode'] = tm.group(1) if tm else None
    a['week'] = bool(re.search(r'newOption\.isWeekMode\s*=\s*true', src))
    a['max_days'] = 7 if (a['week'] or re.search(r'getQuery(?:2)?DataNew\(\s*true', src)) else None
    a['month'] = bool(re.search(r'smallTime\s*=\s*true|getQuery2DataNew', src)) or a['time_mode'] == '3' or bool(re.search(r"new searchOption\(\s*[^,)]*,[^,)]*,[^,)]*,\s*true", src))
    a['time'] = bool(re.search(r'longTime\s*=\s*true|new searchOption\(\s*[^,)]*,\s*true', src)) or a['time_mode'] == '1'
    a['no_date'] = bool(re.search(r'isNotDateCheck\s*=\s*true', src)) or ('begintime' not in html and 'begintime' not in src)
    a['charts'] = bool(re.search(r'echarts|Highcharts|highcharts', src, re.I))
    keys = re.findall(r'requireParam\.(vehiIdnos|companyIds|vehiIds|userIds|driverIds|devIdnos)', src)
    a['select'] = keys[0] if keys else None
    if not keys and a['new_obj']:
        keys = [{'1': 'vehiIdnos', '2': 'companyIds', '3': 'userIds'}.get(a['new_obj'], 'vehiIdnos')]
    a['select'] = keys[0] if keys else None
    a['driver_dialog'] = 'DriverDialog' in src or 'type=selDriver' in src
    a['company_dialog'] = 'CompanyDialog' in src or 'type=selCompany' in src
    a['pager'] = 'usePager' in src
    # Consulta paginada estándar (flexigrid o searchOption): POST de formulario con page/rp y los parámetros de la página.
    a['grid'] = bool(re.search(r'flexigrid\(|newOption\.action\s*=', src))
    a['src'] = src
    return a


SELECT_KIND = {'vehiIdnos': 'vehicle', 'vehiIds': 'vehicle', 'companyIds': 'company', 'userIds': 'user',
               'driverIds': 'driver', 'devIdnos': 'device'}


def view_label(obj):
    return {'1': 'Por vehículo', '2': 'Por conductor o empresa', '0': 'General', '3': 'Vista 3', '7': 'Vista 7'}.get(obj, f'Vista {obj}')


FIX = [('Controlador', 'Conductor'), ('controlador', 'conductor'), ('Finalizo', 'Fin'), ('Posicion', 'Posición'), ('Vehiculo', 'vehículo'), ('vehiculo', 'vehículo'),
       ('Descripcion', 'Descripción'), ('Telefono', 'Teléfono'), ('Duracion', 'Duración'), ('Direccion', 'Dirección'), ('Numero', 'Número'), ('Informacion', 'Información'),
       ('Nº.', ''), ('Nº', ''), ('Indice', 'N.º'), ('Operador', 'Operador')]


def humanize(key):
    w = re.sub(r'([a-z0-9])([A-Z])', r'\1 \2', key.replace('_', ' ')).strip().lower()
    return w[:1].upper() + w[1:]


def polish_title(t):
    t = re.sub(r'\s*\b(RPT|Rpt)\b', '', t).replace('Millaje', 'Kilometraje').replace('millaje', 'kilometraje')
    return re.sub(r'\s+', ' ', t).strip()


def polish(label):
    for a, b in FIX:
        label = label.replace(a, b)
    label = re.sub(r'\s+', ' ', re.sub(r'\bRPT\b|\bRpt\b', '', label)).strip()
    # Frase en minúsculas salvo siglas y la primera letra (las traducciones automáticas vienen en Title Case)
    words = label.split(' ')
    out = [w if (i == 0 or w.isupper() or any(ch.isdigit() for ch in w) or w in ('GPS', 'ACC', 'SIM', 'IO')) else w.lower() for i, w in enumerate(words)]
    r = ' '.join(out)
    return r[:1].upper() + r[1:]


def clean_cols(cols):
    out = []
    for c in cols:
        lab = COLS_ES.get(c['key']) or polish(c['label']) or humanize(c['key'])
        out.append({'key': c['key'], 'label': lab})
    return out


reports = []
unresolved = []
for idx, e in enumerate(entries):
    if not e['leaf'] or e['path'][0] not in REPORT_ROOTS or not e['url']:
        continue
    if not e['url'].startswith(REPORT_DIRS):
        continue
    root = e['path'][0]
    q = query_of(e['url'])
    base_dir = e['url'].split('/')[0]
    pages = []  # (view id, path, objectType)
    if e['name'] in disp:
        for d, t in disp[e['name']]:
            p = resolve_page(d, t)
            pages.append((query_of(t).get('objectType', '1'), p, t))
    else:
        p = resolve_page(base_dir, e['url'].split('?')[0] + ('?' + e['url'].split('?', 1)[1] if '?' in e['url'] else ''))
        if p is None:
            p = resolve_page('', e['url'])
        pages.append((q.get('objectType', '1'), p, e['url']))
    views = []
    for obj, p, t in pages:
        if not p:
            continue
        a = analyze_page(p)
        a['obj'] = obj
        a['target'] = t
        views.append(a)
    label = REPORT_LABELS.get(e['name']) or polish_title(LABELS.get(e['name']) or e['title'] or e['name'])
    titles = {x['name']: x['title'] for x in entries}
    gl = lambda n: OVR.get('groups', {}).get(polish_title(REPORT_LABELS.get(n) or LABELS.get(n) or titles.get(n) or n)) or polish_title(REPORT_LABELS.get(n) or LABELS.get(n) or titles.get(n) or n)
    group = [gl(n) for n in e['path'][:-1] if n != 'tongji']
    if root != 'tongji':
        group = [gl(root)] + [g for g in group[1:]] if group else [gl(root)]
    entry = {
        'name': e['name'], 'label': label, 'root': root, 'group': group,
        'china': root in CHINA_ROOTS or 'chengwei' in e['name'].lower() or 'ChengWei' in e['url'],
        'privi': int(e['privi']) if e['privi'].isdigit() else None,
        'page': e['url'].split('?')[0],
    }
    vs = []
    seen_v = set()
    for a in views:
        key = (a['endpoint'], a['obj'], a['target'])
        if key in seen_v:
            continue
        seen_v.add(key)
        v = {
            'id': a['obj'], 'label': view_label(a['obj']),
            'endpoint': a['endpoint'], 'extra': a['extra'], 'export': a['export'],
            'columns': clean_cols(a['cols']),
        }
        sel = SELECT_KIND.get(a['select'] or '', None)
        if a['driver_dialog'] and not sel:
            sel = 'driver'
        if a['company_dialog'] and not sel:
            sel = 'company'
        v['select'] = sel or ('company' if a['obj'] == '2' and len(views) > 1 else 'vehicle')
        v['selectKey'] = a['select'] or {'vehicle': 'vehiIdnos', 'company': 'companyIds', 'driver': 'driverIds', 'user': 'userIds', 'device': 'devIdnos'}[v['select']]
        v['dates'] = 'none' if a['no_date'] else ('month' if a['month'] else ('datetime' if a['time'] else 'date'))
        v['maxDays'] = a['max_days']
        v['chart'] = a['charts']
        v['pager'] = a['pager']
        if a['rest']:
            v['rest'] = a['rest']
        ok = re.compile(r'[A-Za-z0-9]+Action_[A-Za-z0-9_]+')  # misma regla que la pasarela (backend/app/config.py)
        if v['endpoint'] and not ok.fullmatch(v['endpoint']):
            v['rest'], v['endpoint'] = v['endpoint'], None
        if v['export'] and not ok.fullmatch(v['export']):
            v['export'] = None
        if v.get('rest'):
            raw = v['rest']
            if raw.startswith('/'):
                full = raw.lstrip('/')
            else:
                m = re.search(r'[\'"]/(report/' + re.escape(raw) + r'\.action)', a['src'])
                full = m.group(1) if m else None
            reason = None
            if not full or not REST_PATH_RE.fullmatch(full):
                reason = 'La ruta del servicio no se pudo verificar en el espejo.'
            elif full.split('/')[0] not in ALLOWED_REST:
                reason = 'El servicio está fuera de los permitidos por la pasarela.'
            elif WRITE_RE.search(full):
                reason = 'El servicio escribe datos y no es una consulta.'
            elif 'alarm_appeal' in full:
                reason = 'Requiere la pantalla de apelaciones (alta y revisión), que aún no está hecha.'
            elif not a['grid']:
                reason = 'Su consulta no usa el listado paginado estándar y sus parámetros no están verificados.'
            elif not v['columns']:
                reason = 'Sus columnas no están verificadas en el espejo.'
            v['rest'] = full or raw
            if reason:
                v['restBlocked'] = reason
        vs.append(v)
    if not vs:
        vs.append({'id': '1', 'label': 'Por vehículo', 'endpoint': None, 'extra': {}, 'export': None, 'columns': [], 'select': 'vehicle',
                   'selectKey': 'vehiIdnos', 'dates': 'date', 'maxDays': None, 'chart': False, 'pager': False})
    patch = PER.get(e['name'], {})
    entry['views'] = vs
    entry['kind'] = 'report' if any(v['endpoint'] or (v.get('rest') and not v.get('restBlocked')) for v in vs) else 'pending'
    if entry['kind'] == 'pending':
        unresolved.append(e['name'])
    for k, v in patch.items():
        if k == 'viewPatch':
            for vi, vp in zip(entry['views'], v):
                vi.update(vp)
        else:
            entry[k] = v
    reports.append(entry)

# marcas: lógica dedicada
SPECIAL = OVR.get('special', {})
for r in reports:
    if r['name'] in SPECIAL:
        r['special'] = SPECIAL[r['name']]

os.makedirs(os.path.dirname(OUT), exist_ok=True)
menu_count = len(reports)
with open(OUT, 'w', encoding='utf8') as f:
    f.write('// Generado por scripts/gen-report-catalog.py; no editar a mano (usar scripts/report-overrides.json).\n')
    f.write("import type { ReportDef } from './types'\n\n")
    f.write(f'export const MENU_REPORT_COUNT = {menu_count}\n\n')
    f.write('export const REPORTS: ReportDef[] = [\n' + ',\n'.join(' ' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in reports) + ',\n]\n')
print(f'{menu_count} reportes; sin consulta detectable: {len(unresolved)}', file=sys.stderr)
if unresolved:
    print(', '.join(unresolved), file=sys.stderr)
