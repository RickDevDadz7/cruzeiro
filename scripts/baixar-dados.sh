#!/usr/bin/env bash
# Baixa os dados abertos usados pela Camada Base (cidades). Uso: bash scripts/baixar-dados.sh [pasta]
# Fontes: ABS Data API (Australian Bureau of Statistics, CC BY 4.0) e Wikidata (CC0).
set -euo pipefail
D="${1:-data-raw}"; mkdir -p "$D"
ABS='https://data.api.abs.gov.au/rest/data'
H='Accept: application/vnd.sdmx.data+csv;labels=both'
HC='Accept: application/vnd.sdmx.data+csv'
UA='cruzeiro-data-build/0.1 (offline planner app)'
get() { curl -sS --fail --retry 3 --max-time 300 "$@"; }

# população estimada (ERP) por município, 30/06/2025, fronteiras 2025
get -H "$H" "$ABS/ERP_LGA2025/all?startPeriod=2025" -o "$D/ERP_LGA2025.csv"
# Censo 2021: medianas (aluguel, renda, idade)
get -H "$H" "$ABS/C21_G02_LGA/all" -o "$D/C21_G02_LGA.csv"
# Censo 2021: total de pessoas, nascidos fora (G01) e nascidos no Brasil (G09, código 8203)
get -H "$HC" "$ABS/C21_G01_LGA/3.P_1+B_O+L_O..LGA2021." -o "$D/g01.csv"
get -H "$HC" "$ABS/C21_G09_LGA/3.8203+_T._T..LGA2021." -o "$D/g09.csv"
# Data by Region (ABS_REGIONAL_LGA2021): área, desemprego, salário mediano, aluguel, nascidos fora, transporte
get -H "$HC" "$ABS/ABS_REGIONAL_LGA2021/LAND+LF_4+INCOME_2+INCOME_4+RENT_4+CENSUS_13+CENSUS_30+CENSUS_33+WORK_TRAV_10+WORK_TRAV_12+WORK_TRAV_23...A?startPeriod=2016" -o "$D/reg.csv"

wd() { get -G 'https://query.wikidata.org/sparql' -H "User-Agent: $UA" -H 'Accept: text/csv' --data-urlencode "query=$1" -o "$D/$2"; }
# coordenadas de cada município (ID da geografia estatística australiana 2021)
wd 'SELECT ?item ?id ?coord WHERE { ?item wdt:P10112 ?id . OPTIONAL{?item wdt:P625 ?coord} FILTER(STRSTARTS(?id,"LGA")) }' wd_lga.csv
# aeroportos com 1 milhão+ de passageiros por ano
wd 'SELECT ?a ?aLabel ?iata ?coord (MAX(?p) AS ?pax) WHERE { ?a wdt:P31/wdt:P279* wd:Q1248784; wdt:P17 wd:Q408; wdt:P625 ?coord; wdt:P238 ?iata. ?a wdt:P3872 ?p. SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } GROUP BY ?a ?aLabel ?iata ?coord HAVING(MAX(?p) >= 1000000)' wd_air.csv
# universidades (campi com coordenadas)
wd 'SELECT DISTINCT ?u ?uLabel ?coord WHERE { ?u wdt:P31/wdt:P279* wd:Q3918; wdt:P17 wd:Q408; wdt:P625 ?coord. ?u rdfs:label ?l. FILTER(LANG(?l)="en" && CONTAINS(?l,"University")) FILTER NOT EXISTS {?u wdt:P576 ?end} SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }' wd_uni.csv
echo "ok: $D"
