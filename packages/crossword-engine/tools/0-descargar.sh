#!/usr/bin/env bash
# Baja las fuentes a dl/. Wikidata admite pocas consultas a la vez: van por tandas.
set -euo pipefail
mkdir -p dl
curl -sf -o dl/es.jsonl.gz https://kaikki.org/eswiktionary/raw-wiktextract-data.jsonl.gz
curl -sf -o dl/freq.txt https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_full.txt
q() { curl -sf -m 58 -H 'Accept: text/csv' -A 'crossword-bank-builder/1.0' --data-urlencode "query=$2" https://query.wikidata.org/sparql -o "dl/wd_$1.csv"; }
rel() { q "$1" "SELECT DISTINCT ?l ?a ?n WHERE { ?p wdt:P31 wd:$2; wikibase:sitelinks ?n. FILTER(?n>$4) ?p rdfs:label ?l FILTER(lang(?l)='es') ?p wdt:$3/rdfs:label ?a FILTER(lang(?a)='es') }"; }
q paises "SELECT ?l ?cap ?cont ?cur ?n WHERE { ?p wdt:P31 wd:Q3624078; rdfs:label ?l; wikibase:sitelinks ?n. FILTER(lang(?l)='es') OPTIONAL{?p wdt:P36/rdfs:label ?cap FILTER(lang(?cap)='es')} OPTIONAL{?p wdt:P30/rdfs:label ?cont FILTER(lang(?cont)='es')} OPTIONAL{?p wdt:P38/rdfs:label ?cur FILTER(lang(?cur)='es')} }" &
q peliculas "SELECT ?l ?d ?y ?n WHERE { ?p wdt:P31 wd:Q11424; wikibase:sitelinks ?n. FILTER(?n>45) ?p rdfs:label ?l FILTER(lang(?l)='es') ?p wdt:P57/rdfs:label ?d FILTER(lang(?d)='es') ?p wdt:P577 ?y }" &
q ciudades "SELECT ?l ?c ?n WHERE { ?p wdt:P31/wdt:P279? wd:Q515; wikibase:sitelinks ?n. FILTER(?n>90) ?p rdfs:label ?l FILTER(lang(?l)='es') ?p wdt:P17/rdfs:label ?c FILTER(lang(?c)='es') }" &
wait
q elementos "SELECT ?l ?s ?z ?n WHERE { ?p wdt:P31 wd:Q11344; wdt:P246 ?s; wdt:P1086 ?z; rdfs:label ?l; wikibase:sitelinks ?n FILTER(lang(?l)='es') }" &
q gente "SELECT ?l ?o ?n WHERE { ?p wdt:P31 wd:Q5; wikibase:sitelinks ?n. FILTER(?n>75) ?p rdfs:label ?l FILTER(lang(?l)='es') ?p schema:description ?o FILTER(lang(?o)='es') }" &
rel libros Q7725634 P50 35 &
wait
rel cuadros Q3305213 P170 18 & rel canciones Q134556 P175 25 & rel series Q5398426 P495 40 & rel juegos Q7889 P178 30 & wait
rel clubes Q476028 P115 45 & rel rios Q4022 P17 55 & rel islas Q23442 P17 50 & rel albumes Q482994 P175 25 & wait
rel bandas Q215380 P495 50 & rel empresas Q4830453 P17 55 & rel montanas Q8502 P17 40 & wait
