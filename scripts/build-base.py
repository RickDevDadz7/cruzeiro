#!/usr/bin/env python3
"""Gera data/cities/base.json (Camada Base: todos os municípios da Austrália, LGAs).

Uso:  bash scripts/baixar-dados.sh data-raw && python3 scripts/build-base.py data-raw
Só biblioteca padrão. Nada é inventado: campo sem dado fica null e baixa a completude.
"""
import csv, json, math, sys, datetime, os

RAW = sys.argv[1] if len(sys.argv) > 1 else 'data-raw'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'cities', 'base.json')
HOJE = datetime.date.today().isoformat()
ESTADOS = {'1': 'New South Wales', '2': 'Victoria', '3': 'Queensland', '4': 'South Australia', '5': 'Western Australia',
           '6': 'Tasmania', '7': 'Northern Territory', '8': 'Australian Capital Territory', '9': 'Outros territórios'}
SIGLAS = {'1': 'NSW', '2': 'VIC', '3': 'QLD', '4': 'SA', '5': 'WA', '6': 'TAS', '7': 'NT', '8': 'ACT', '9': 'OT'}
# município que só mudou de nome/código entre 2021 e 2025 (mesma área): usa os dados de 2021 do código antigo
ALIAS_2021 = {'24700': '25250'}  # Merri-bek = antiga Moreland (Melbourne), renomeada em 2022
UNI_FORA = {'Northern Territory University'}  # fundida na Charles Darwin University em 2003


def rd(nome):
    with open(os.path.join(RAW, nome), newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def code(s):
    return str(s).split(':')[0].strip()


def num(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None


def km(a, b):
    (la1, lo1), (la2, lo2) = a, b
    p = math.pi / 180
    h = math.sin((la2 - la1) * p / 2) ** 2 + math.cos(la1 * p) * math.cos(la2 * p) * math.sin((lo2 - lo1) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def point(s):  # "Point(lon lat)"
    if not s or not s.startswith('Point('):
        return None
    lon, lat = s[6:-1].split()
    return float(lat), float(lon)


# ---------- população 2025 (lista de municípios = fronteiras 2025)
lgas = {}
for r in rd('ERP_LGA2025.csv'):
    if not r['REGION_TYPE: Region Type'].startswith('LGA') or r['TIME_PERIOD: Time Period'] != '2025':
        continue
    c, nome = r['REGION: Region'].split(': ', 1)
    if c == '89399':
        nome = 'Canberra (ACT)'  # o ACT não tem municípios: o "Unincorporated ACT" é praticamente Canberra
    elif c[1:] in ('9399', '9499', '9799'):
        continue  # "sem endereço", "migratório", "não incorporado": não são cidades
    if 'Unincorp' in nome or 'No usual address' in nome or 'Migratory' in nome:
        continue
    lgas[c] = {'code': c, 'nome': nome, 'uf': c[0], 'pop': int(float(r['OBS_VALUE']))}

# ---------- Data by Region (LGA 2021): pega o ano mais recente de cada medida (e 2016 do transporte, antes da pandemia)
reg = {}
for r in rd('reg.csv'):
    v = num(r['OBS_VALUE'])
    if v is None:
        continue
    reg.setdefault(r['LGA_2021'], {}).setdefault(r['MEASURE'], {})[r['TIME_PERIOD']] = v


def last(c, m):
    d = reg.get(c, {}).get(m)
    if not d:
        return None, None
    y = max(d)
    return d[y], y


def at(c, m, y):
    return reg.get(c, {}).get(m, {}).get(y)


# ---------- Censo 2021
g02 = {}
for r in rd('C21_G02_LGA.csv'):
    g02.setdefault(code(r['REGION: Region']), {})[code(r['MEDAVG: Median/Average'])] = num(r['OBS_VALUE'])
g01 = {}
for r in rd('g01.csv'):
    g01.setdefault(r['REGION'], {})[r['PCHAR']] = num(r['OBS_VALUE'])
g09 = {}
for r in rd('g09.csv'):
    g09.setdefault(r['REGION'], {})[r['BPLP']] = num(r['OBS_VALUE'])

# ---------- Wikidata: coordenadas, aeroportos, universidades
coord = {'89399': (-35.2931, 149.1269)}  # Canberra (Wikidata Q3114): o ACT não tem LGA com coordenada
for r in rd('wd_lga.csv'):
    p = point(r.get('coord'))
    if p and r['id'].startswith('LGA'):
        coord.setdefault(r['id'][3:], p)
aeros = [(r['iata'], point(r['coord']), num(r['pax'])) for r in rd('wd_air.csv') if point(r['coord'])]
unis = [(r['uLabel'], point(r['coord'])) for r in rd('wd_uni.csv') if point(r['coord']) and r['uLabel'] not in UNI_FORA]

stats = {'sem_2021': 0, 'sem_coord': 0}
for c25, x in lgas.items():
    c = ALIAS_2021.get(c25, c25)
    # o código 2025 é igual ao de 2021 na grande maioria; se mudou, os dados de 2021 ficam null (não chuta)
    tem21 = c in reg or c in g02
    if not tem21:
        stats['sem_2021'] += 1
    land, _ = last(c, 'LAND')
    x['area_km2'] = round(land / 100, 1) if land else None
    x['dens'] = round(x['pop'] / x['area_km2'], 1) if x['area_km2'] else None
    p = coord.get(c) or coord.get(c25)
    if not p:
        stats['sem_coord'] += 1
    x['lat'], x['lon'] = (round(p[0], 4), round(p[1], 4)) if p else (None, None)
    v, _ = last(c, 'RENT_4')
    x['aluguel_sem'] = v if v is not None else (g02.get(c, {}).get('6'))
    v, y = last(c, 'INCOME_2')
    x['salario_ano'] = v
    x['salario_ano_ref'] = y
    x['renda_casa_sem'] = g02.get(c, {}).get('4')
    x['idade_med'] = g02.get(c, {}).get('1')
    x['desemprego'] = at(c, 'LF_4', '2021')
    x['nasc_fora_pct'] = at(c, 'CENSUS_13', '2021')
    x['nao_cidadao_pct'] = at(c, 'CENSUS_30', '2021')
    x['outra_lingua_pct'] = at(c, 'CENSUS_33', '2021')
    tot = g01.get(c, {}).get('P_1')
    br = g09.get(c, {}).get('8203')
    x['br_n'] = int(br) if br is not None else None
    x['br_mil'] = round(1000 * br / tot, 2) if br is not None and tot else None
    # transporte público para ir ao trabalho: Censo 2016 (o de 2021 caiu no lockdown de NSW/VIC/ACT)
    pt, ida = at(c, 'WORK_TRAV_23', '2016'), (at(c, 'WORK_TRAV_10', '2016') or 0) + (at(c, 'WORK_TRAV_12', '2016') or 0)
    x['transp_pct'] = round(100 * pt / ida, 1) if pt is not None and ida else None
    x['uf_sigla'] = SIGLAS.get(x['uf'])

# ---------- distâncias (linha reta)
grandes = [x for x in lgas.values() if x['pop'] >= 100000 and x['lat'] is not None]
for x in lgas.values():
    if x['lat'] is None:
        for k in ('gc_nome', 'gc_km', 'aero_iata', 'aero_km', 'uni_km', 'uni_25km', 'uni_nome'):
            x[k] = None
        continue
    me = (x['lat'], x['lon'])
    if x['pop'] >= 100000:
        x['gc_nome'], x['gc_km'] = x['nome'], 0
    else:
        g = min(grandes, key=lambda y: km(me, (y['lat'], y['lon'])))
        x['gc_nome'], x['gc_km'] = g['nome'], round(km(me, (g['lat'], g['lon'])))
    a = min(aeros, key=lambda y: km(me, y[1]))
    x['aero_iata'], x['aero_km'] = a[0], round(km(me, a[1]))
    d = sorted((km(me, u[1]), u[0]) for u in unis)
    x['uni_km'], x['uni_nome'] = round(d[0][0], 1), d[0][1]
    x['uni_25km'] = len({n for k, n in d if k <= 25})

FIELDS = ['code', 'nome', 'uf', 'pop', 'area_km2', 'dens', 'lat', 'lon', 'gc_nome', 'gc_km', 'aero_iata', 'aero_km', 'uni_km', 'uni_nome', 'uni_25km',
          'aluguel_sem', 'salario_ano', 'renda_casa_sem', 'idade_med', 'desemprego', 'nasc_fora_pct', 'nao_cidadao_pct', 'outra_lingua_pct', 'br_n', 'br_mil', 'transp_pct', 'completeness']
# campos que contam na completude (os "centrais" para decidir)
CORE = ['pop', 'area_km2', 'lat', 'gc_km', 'aero_km', 'uni_km', 'aluguel_sem', 'salario_ano', 'desemprego', 'nasc_fora_pct', 'br_mil', 'transp_pct', 'outra_lingua_pct']
PLANNED = CORE + ['clima', 'seguranca', 'quarto_compartilhado', 'vagas_area']  # pedidos, ainda sem dado aberto conferido
for x in lgas.values():
    x['completeness'] = round(100 * sum(x.get(k) is not None for k in CORE) / len(PLANNED))

M = lambda sid, conf='high', **kw: {'source_id': sid, 'retrieved_at': HOJE, 'confidence': conf, 'estimated': kw.pop('estimated', False), **kw}
meta = {
    'code': M('abs-erp-lga', unit='código LGA 2025 (ASGS)'), 'nome': M('abs-erp-lga'), 'uf': M('abs-erp-lga', notes='1 NSW, 2 VIC, 3 QLD, 4 SA, 5 WA, 6 TAS, 7 NT, 8 ACT'),
    'pop': M('abs-erp-lga', unit='habitantes', notes='população estimada em 30/06/2025 (ERP)'),
    'area_km2': M('abs-regional', unit='km²', notes='área de terra 2021'), 'dens': M('abs-regional', unit='hab/km²', estimated=True, notes='calculado: pop 2025 / área'),
    'lat': M('wikidata', 'medium', notes='coordenada do município no Wikidata (ligada pelo código ASGS 2021, P10112)'), 'lon': M('wikidata', 'medium'),
    'gc_nome': M('abs-erp-lga', 'medium', estimated=True, notes='calculado: município de 100 mil+ hab mais perto, em linha reta'),
    'gc_km': M('abs-erp-lga', 'medium', unit='km', estimated=True, notes='linha reta entre as coordenadas (não é estrada)'),
    'aero_iata': M('wikidata', 'medium', estimated=True, notes='aeroportos com 1 milhão+ de passageiros por ano no Wikidata'),
    'aero_km': M('wikidata', 'medium', unit='km', estimated=True, notes='linha reta'),
    'uni_km': M('wikidata', 'medium', unit='km', estimated=True, notes='universidade mais perto (sede/campi com coordenada no Wikidata; campi menores podem faltar)'),
    'uni_nome': M('wikidata', 'medium', estimated=True), 'uni_25km': M('wikidata', 'medium', estimated=True, notes='universidades diferentes a até 25 km'),
    'aluguel_sem': M('abs-regional', unit='AUD por semana', notes='aluguel mediano pago por domicílio (casa ou apê inteiro), Censo 2021. Aluguel de hoje é mais alto.'),
    'salario_ano': M('abs-regional', unit='AUD por ano', notes='renda mediana de empregado (dados do imposto de renda, ano fiscal até 30/06/2023)'),
    'renda_casa_sem': M('abs-census-g02', unit='AUD por semana', notes='renda mediana do domicílio, Censo 2021'),
    'idade_med': M('abs-census-g02', unit='anos', notes='Censo 2021'),
    'desemprego': M('abs-regional', unit='%', notes='Censo 2021 (agosto de 2021)'),
    'nasc_fora_pct': M('abs-regional', unit='%', notes='nascidos fora da Austrália, Censo 2021'),
    'nao_cidadao_pct': M('abs-regional', unit='%', notes='não cidadãos australianos, Censo 2021'),
    'outra_lingua_pct': M('abs-regional', unit='%', notes='falam outra língua em casa, Censo 2021'),
    'br_n': M('abs-census-g09', unit='pessoas', notes='nascidos no Brasil que moravam lá no Censo 2021 (não conta filhos nascidos na Austrália nem quem chegou depois)'),
    'br_mil': M('abs-census-g09', unit='por mil hab', estimated=True, notes='calculado: nascidos no Brasil / população do Censo 2021 × 1000'),
    'transp_pct': M('abs-regional', unit='%', estimated=True, notes='calculado: quem foi trabalhar usando trem, bonde, ônibus ou balsa / quem se deslocou, Censo 2016 (o de 2021 foi no lockdown)'),
    'completeness': M('cruzeiro', estimated=True, unit='%', notes=f'campos centrais presentes / {len(PLANNED)} campos planejados'),
}
rows = sorted(lgas.values(), key=lambda x: -x['pop'])
out = {
    'schema': 'base-cities/1', 'generated_at': HOJE, 'note': 'Gerado por scripts/build-base.py. Não editar à mão.',
    'titulo_fonte': 'ABS — Estimated Resident Population by LGA (30/06/2025), Censo 2021 e Data by Region; Wikidata',
    'campos_planejados': PLANNED, 'estados': ESTADOS, 'siglas': SIGLAS,
    'fields': FIELDS, 'field_meta': meta,
    'rows': [[x.get(f) for f in FIELDS] for x in rows],
    'stats': {**stats, 'municipios': len(rows)},
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print(f'{len(rows)} municípios · sem dado 2021: {stats["sem_2021"]} · sem coordenada: {stats["sem_coord"]} · {os.path.getsize(OUT) // 1024} KB')
