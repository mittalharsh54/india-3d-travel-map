#!/usr/bin/env python3
"""The cities a trip can start from, written to js/cities.js.

Rule: a city is listed when
  - GeoNames gives it 100,000 people or more AND Wikidata knows it as a town: either the Wikidata item that
    carries the same GeoNames number is a city, a town, a municipality or a settlement (not a neighbourhood, a
    suburb or a constituency, and not a bare unnamed stub), or, failing that, Wikidata lists a city or town
    of that name within 20 km. GeoNames alone is not enough: it lists the quarters of the big cities as places of
    their own, and files the figure of a whole district under a village here and there. Or
  - it is the capital of a present-day state or union territory (Wikidata), or
  - it has an airport that lists scheduled passenger flights (OurAirports); such a town is in the list even
    when it is small, under the name the airport table gives it.
A name is the English label of Wikidata where GeoNames knows that spelling too, and the GeoNames name without
accent marks otherwise. For every city the nearest airport with scheduled flights is worked
out as a straight line; the page turns that into a rough road distance. The state comes from the outlines in
assets/india.json (the same rule as for the sights), and "hill country" from the headline hill places within 25 km.

Sources and licences
  GeoNames   populated places with their population, CC BY 4.0, https://www.geonames.org/  (read from the
             geonamescache package on PyPI, which bundles the cities15000 table)
  Wikidata   towns of India and state capitals, CC0, https://www.wikidata.org/
  OurAirports airports, public domain, https://ourairports.com/data/

Needs: python3 with pip, node, curl.   Run: python3 tools/bake_cities.py [cache dir]
"""
import csv, glob, json, math, os, re, subprocess, sys, time, unicodedata, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/india3d-cities'; os.makedirs(CACHE, exist_ok=True)
UA = 'india-3d-travel-map/1.0 (open-data build script)'
MIN_POP, NEAR, OWN = 100000, 20, 30   # NEAR: km within which a Wikidata town of the same name confirms a GeoNames city; OWN: an airport this close is the city's own
WD = 'https://query.wikidata.org/sparql'
TOWN = 'wd:Q515 wd:Q1549591 wd:Q3957 wd:Q58339518 wd:Q18918041 wd:Q6936225 wd:Q105074756 wd:Q6958514 wd:Q112684326 wd:Q16830604 wd:Q2393184 wd:Q11271835 wd:Q51929311 wd:Q200250 wd:Q174844 wd:Q15284 wd:Q1074523 wd:Q65241205'
# city, big city, town, town in India, municipality of West Bengal, Municipal Corporation (India), municipal corporation of West Bengal, Municipal council (India),
# municipality of India, census town of India, hill station, state capital, largest city, metropolis, megacity, municipality, planned community, new town

def get(url, out, query=None):
    if os.path.exists(out) and os.path.getsize(out) > 200: return
    cmd = ['curl', '-s', '--fail', '--max-time', '120', '-A', UA, '-o', out] + (['-H', 'Accept: application/sparql-results+json', '--data-urlencode', 'query=' + query, '-X', 'POST'] if query else []) + [url]
    for wait in (0, 10, 30):
        time.sleep(wait)
        if subprocess.run(cmd).returncode == 0 and os.path.getsize(out) > 200: return
    sys.exit('could not download ' + url)

def km(a, b, c, d):
    p = math.pi / 180; h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2; return 12742 * math.asin(math.sqrt(h))
plain = lambda s: ''.join(ch for ch in unicodedata.normalize('NFD', s) if not unicodedata.combining(ch))
norm = lambda s: re.sub(r'[^a-z]', '', plain(s).lower())
def point(v):
    m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', v); return (float(m.group(2)), float(m.group(1))) if m else None
tidy = lambda s: re.sub(r',\s*[A-Z][A-Za-z ]+$', '', s).strip()   # "Deoria, Uttar Pradesh" -> "Deoria"

# ---- airports with scheduled flights ----
get('https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv', f'{CACHE}/airports.csv')
AIR = []
for r in csv.DictReader(open(f'{CACHE}/airports.csv', encoding='utf-8')):
    if r['iso_country'] != 'IN' or r['scheduled_service'] != 'yes' or r['type'] not in ('large_airport', 'medium_airport', 'small_airport') or not r['iata_code']: continue
    name = re.sub(r'\s+', ' ', r['name']).strip(); town = re.sub(r'\s*\(.*?\)', '', r['municipality']).strip() or re.sub(r'\s*(International )?Airport.*$', '', name).strip()
    AIR.append({'name': name, 'code': r['iata_code'], 'town': town, 'lat': float(r['latitude_deg']), 'lon': float(r['longitude_deg'])})

# ---- GeoNames: Indian places of MIN_POP people or more ----
if not glob.glob(f'{CACHE}/geonamescache-*.whl'):
    if subprocess.run([sys.executable, '-m', 'pip', 'download', '-q', '--no-deps', '-d', CACHE, 'geonamescache==3.0.2']).returncode: sys.exit('could not download the geonamescache package')
GN = [c for c in json.loads(zipfile.ZipFile(glob.glob(f'{CACHE}/geonamescache-*.whl')[0]).read('geonamescache/data/cities15000.json')).values() if c['countrycode'] == 'IN' and c['population'] >= MIN_POP]

# ---- Wikidata: the towns of India, and the capitals of the states ----
get(WD, f'{CACHE}/towns.json', 'SELECT ?c ?l ?co ?gn ?links WHERE { VALUES ?t { %s } ?c wdt:P17 wd:Q668; wdt:P31 ?t; wdt:P625 ?co; wikibase:sitelinks ?links; rdfs:label ?l. FILTER(LANG(?l) = "en") OPTIONAL { ?c wdt:P1566 ?gn } }' % TOWN)
W = {}
for b in json.load(open(f'{CACHE}/towns.json', encoding='utf-8'))['results']['bindings']:
    q = b['c']['value'].rsplit('/', 1)[1]; ll = point(b['co']['value'])
    if not ll or re.match(r'^Q\d+$', b['l']['value']): continue
    w = W.setdefault(q, {'q': q, 'n': tidy(b['l']['value']), 'll': ll, 'links': int(b['links']['value']), 'gn': set()})
    if 'gn' in b: w['gn'].add(b['gn']['value'])
get(WD, f'{CACHE}/capitals.json', 'SELECT ?s ?sLabel ?cap ?capLabel ?co WHERE { VALUES ?t { wd:Q12443800 wd:Q467745 } ?s wdt:P31 ?t; wdt:P36 ?cap. FILTER NOT EXISTS { ?s wdt:P576 ?end } ?cap wdt:P625 ?co. SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }')
CAP = {}
for b in json.load(open(f'{CACHE}/capitals.json', encoding='utf-8'))['results']['bindings']:
    q = b['cap']['value'].rsplit('/', 1)[1]; ll = point(b['co']['value'])
    if ll and not re.match(r'^Q\d+$', b['capLabel']['value']): CAP.setdefault(q, {'q': q, 'n': tidy(b['capLabel']['value']), 'll': ll, 'of': b['sLabel']['value']})

# what Wikidata says the item with the same GeoNames number is
ids = [str(g['geonameid']) for g in GN]; LINK = {}
for i in range(0, len(ids), 180):
    out = f'{CACHE}/linked-{i}.json'
    get(WD, out, 'SELECT ?gn ?c ?l ?links (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?types) WHERE { VALUES ?gn { ' + ' '.join(f'"{x}"' for x in ids[i:i + 180]) + ' } ?c wdt:P1566 ?gn; wikibase:sitelinks ?links. OPTIONAL { ?c rdfs:label ?l. FILTER(LANG(?l) = "en") } OPTIONAL { ?c wdt:P31 ?t. ?t rdfs:label ?tl. FILTER(LANG(?tl) = "en") } } GROUP BY ?gn ?c ?l ?links')
    for b in json.load(open(out, encoding='utf-8'))['results']['bindings']:
        LINK.setdefault(b['gn']['value'], []).append({'q': b['c']['value'].rsplit('/', 1)[1], 'n': tidy(b.get('l', {}).get('value', '')), 'links': int(b['links']['value']), 'types': b.get('types', {}).get('value', '')})
    time.sleep(1)
BARE = re.compile(r'^(human settlement|village in India)(\|(human settlement|village in India))*$')
TOWNISH = re.compile(r'city|town|municipal|human settlement|village in India|hill station|capital|metropolis|urban area|cantonment', re.I)   # "village in India": Wikidata files Sirsa and Danapur so

# ---- a GeoNames city counts when Wikidata knows it as a town ----
C, dropped, used = [], [], set()
for g in sorted(GN, key=lambda g: -g['population']):
    first = norm(g['name']); names = {first} | {norm(a) for a in g.get('alternatenames', []) if a and re.match(r'^[\x20-\x7e\u00c0-\u024f]+$', a)}; names.discard('')
    linked = [w for w in LINK.get(str(g['geonameid']), []) if TOWNISH.search(w['types']) and not (BARE.match(w['types']) and (not w['n'] or w['links'] < 3))]   # a bare, unnamed item that hardly any Wikipedia writes about confirms nothing
    if not linked: linked = [w for w in W.values() if norm(w['n']) in names and km(g['latitude'], g['longitude'], *w['ll']) <= NEAR]   # no usable item carries the number: a town of that name close by
    if not linked: dropped.append(f"{plain(g['name'])} {g['population']:,}"); continue
    w = max(linked, key=lambda w: (norm(w['n']) == first, norm(w['n']) in names, w['links']))
    if w['q'] in used: continue   # a second GeoNames entry for one town (a cantonment, an industrial township)
    used.add(w['q']); C.append({'n': w['n'] if w['n'] and norm(w['n']) in names else plain(g['name']), 'lat': round(g['latitude'], 4), 'lon': round(g['longitude'], 4), 'pop': g['population']})
caps = 0
for c in CAP.values():
    if c['q'] in used or any(norm(x['n']) == norm(c['n']) and km(x['lat'], x['lon'], *c['ll']) <= NEAR for x in C): continue
    used.add(c['q']); C.append({'n': c['n'], 'lat': round(c['ll'][0], 4), 'lon': round(c['ll'][1], 4), 'pop': 0}); caps += 1
if len(C) < 350: sys.exit(f'only {len(C)} cities came back: a download or the matching rule is broken')

# ---- states and hill country (the page's own rules) ----
pts = [[c['lat'], c['lon']] for c in C] + [[a['lat'], a['lon']] for a in AIR]
js = """const fs=require('fs');const geo=JSON.parse(fs.readFileSync('assets/india.json','utf8'));Promise.all([import('./js/gen/index.js'),import('./js/places.js')]).then(([G,P])=>{
const hills=P.PLACES.filter(p=>p.cat==='mountain'),r=Math.PI/180,d=(a,b,c,e)=>12742*Math.asin(Math.sqrt(Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((e-b)*r/2)**2));
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(p=>[G.stateAt(geo.states,p[0],p[1]),hills.some(h=>d(p[0],p[1],h.lat,h.lon)<=25)?1:0])))})"""
ST = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, input=json.dumps(pts), capture_output=True, text=True, check=True).stdout)
for c, s in zip(C, ST): c['st'], c['hill'] = s
for a, s in zip(AIR, ST[len(C):]): a['st'], a['hill'] = s
for c in C:   # on the Ganga, where the simplified outline runs a little south of the town
    if c['n'] == 'Buxar': c['st'] = 'Bihar'
outside = [c['n'] for c in C if not c['st']]; C = [c for c in C if c['st']]   # a point outside every outline is not in India as this map draws it

# one entry for a name inside a state (the larger), and the state added to a name that two states share
best = {}
for c in sorted(C, key=lambda c: -c['pop']): best.setdefault((norm(c['n']), c['st']), c)
C = list(best.values()); seen = {}
for c in C: seen.setdefault(norm(c['n']), []).append(c)
for group in seen.values():
    if len(group) > 1:
        for c in group: c['n'] = f"{c['n']}, {c['st']}"

def nearest(lat, lon):
    a = min(AIR, key=lambda a: km(lat, lon, a['lat'], a['lon'])); return a, round(km(lat, lon, a['lat'], a['lon']))
rows = []
for c in C:
    a, d = nearest(c['lat'], c['lon']); rows.append([c['n'], c['st'], c['lat'], c['lon'], a['code'], a['town'], d, c['hill']])
added = 0   # towns with an airport of their own that are not in the list yet: named as the airport table names them
for a in AIR:
    if any(km(a['lat'], a['lon'], r[2], r[3]) <= OWN for r in rows): continue
    n = a['town'] if norm(a['town']) and norm(a['town']) in norm(a['name']) else f"{a['town']} ({a['name']})"
    if any(norm(r[0]) == norm(n) for r in rows): n = f"{n}, {a['st']}"
    rows.append([n, a['st'], round(a['lat'], 4), round(a['lon'], 4), a['code'], a['town'], 0, a['hill'] + 2]); added += 1
rows.sort(key=lambda r: (r[1], plain(r[0]).lower()))
names = [r[0] for r in rows]
if len(set(names)) != len(names): sys.exit('two entries share a name: ' + ', '.join(sorted({n for n in names if names.count(n) > 1})))

head = f"""// Cities a trip can start from. Written by tools/bake_cities.py: do not edit by hand.
// Each row: [name, state, lat, lon, IATA code of the nearest airport with scheduled flights, that airport's town, straight-line km to it, flags]
// flags: 1 = hill country (a headline hill place within 25 km), 2 = the entry is an airport's own town, placed at the airport.
// Listed: places GeoNames gives {MIN_POP:,} people or more that Wikidata also knows as a town; the capitals of the states and union territories; towns with scheduled flights.
export const CITY_SOURCE = {{ people: ['GeoNames', 'https://www.geonames.org/', 'CC BY 4.0'], names: ['Wikidata', 'https://www.wikidata.org/', 'CC0'], air: ['OurAirports', 'https://ourairports.com/data/', 'public domain'], count: {len(rows)}, minPeople: {MIN_POP}, ownAirportKm: {OWN} }};
export const CITY_LIST = [
"""
open(os.path.join(ROOT, 'js', 'cities.js'), 'w', encoding='utf-8').write(head + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n];\n')
print(f'{len(rows)} start cities: {len(C) - caps} of {len(GN)} GeoNames cities confirmed, {caps} more capitals, {added} more airport towns; {len(set(r[1] for r in rows))} states and territories; {sum(1 for r in rows if r[6] > OWN)} have no scheduled airport within {OWN} km')
print(f'{len(dropped)} GeoNames entries that Wikidata does not know as a town:', '; '.join(dropped))
if outside: print('outside the map outlines:', ', '.join(outside))
print('farthest from an airport:', '; '.join(f'{r[0]} {r[6]} km to {r[5]}' for r in sorted(rows, key=lambda r: -r[6])[:6]))
