#!/usr/bin/env python3
"""Nearest airports and railway stations for every place, written to js/access.js.

Sources (open data, read from GitHub):
  airports   OurAirports (public domain): airports in India that list scheduled passenger service
  stations   DataMeet "Indian Railways data" (stations and timetables gathered in 2016): a station's size is the
             number of timetabled halts there (a train that only passes through does not count)
Distances here are straight lines; the page turns them into a rough road distance.

Needs: python3 and node (to read js/places.js).   Run: python3 tools/bake_access.py [cache dir]
"""
import csv, json, math, os, subprocess, sys, urllib.request, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/india3d-access'; os.makedirs(CACHE, exist_ok=True)
SRC = {'airports.csv': 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv',
       'stations.json': 'https://raw.githubusercontent.com/datameet/railways/master/stations.json',
       'schedules.json': 'https://raw.githubusercontent.com/datameet/railways/master/schedules.json'}
for f, u in SRC.items():
    if not os.path.exists(f'{CACHE}/{f}'): open(f'{CACHE}/{f}', 'wb').write(urllib.request.urlopen(u, timeout=120).read())
def km(a, b, c, d):
    p = math.pi / 180; h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2; return 12742 * math.asin(math.sqrt(h))
places = json.loads(subprocess.check_output(['node', '-e', "import('./js/places.js').then(m=>console.log(JSON.stringify(m.PLACES.map(p=>[p.id,p.lat,p.lon]))))"], cwd=ROOT))

air = [r for r in csv.DictReader(open(f'{CACHE}/airports.csv', encoding='utf-8')) if r['iso_country'] == 'IN' and (r['scheduled_service'] == 'yes' or r['iata_code'] == 'SSE') and r['iata_code'] != 'LTU' and r['type'] in ('large_airport', 'medium_airport', 'small_airport') and r['iata_code']]   # Solapur has flights again since June 2025, which the list does not know yet; none were found for Latur
for r in air: r['lat'], r['lon'] = float(r['latitude_deg']), float(r['longitude_deg'])

st = [f for f in json.load(open(f'{CACHE}/stations.json'))['features'] if f.get('geometry') and f['geometry'].get('coordinates')]
halts = collections.Counter()
for r in json.load(open(f'{CACHE}/schedules.json')):
    if r['train_number'][:1] in '349' and len(r['train_number']) == 5: continue   # suburban services
    if r['arrival'] == 'None' or r['departure'] == 'None' or r['arrival'] != r['departure']: halts[r['station_code']] += 1
NAMES = {'AADR': 'Amb Andaura', 'OSN': 'Osian', 'GAMI': 'Gogamedi', 'JMKR': 'Jwalamukhi Road', 'UMD': 'Dharashiv', 'KOP': 'Kolhapur', 'BTI': 'Bathinda Junction', 'CHKB': 'Pathankot Cantt', 'CSTM': 'Mumbai CSMT', 'NZM': 'Hazrat Nizamuddin', 'DLI': 'Old Delhi', 'NDLS': 'New Delhi', 'HWH': 'Howrah Junction', 'SDAH': 'Sealdah', 'MAS': 'Chennai Central', 'SBC': 'KSR Bengaluru', 'BSB': 'Varanasi Junction', 'UAM': 'Udagamandalam (Ooty)', 'CAPE': 'Kanyakumari', 'KYQ': 'Kamakhya', 'NJP': 'New Jalpaiguri', 'TPTY': 'Tirupati', 'ERS': 'Ernakulam Junction', 'JAT': 'Jammu Tawi', 'SVDK': 'Shri Mata Vaishno Devi Katra', 'ALLP': 'Alappuzha', 'KCG': 'Kacheguda', 'HYB': 'Hyderabad Deccan', 'SC': 'Secunderabad Junction', 'MAO': 'Madgaon', 'COR': 'Chittaurgarh Junction', 'AII': 'Ajmer Junction', 'SML': 'Shimla', 'KLK': 'Kalka', 'UMB': 'Ambala Cantt', 'AWB': 'Aurangabad', 'BPL': 'Bhopal Junction', 'GAYA': 'Gaya Junction', 'AGC': 'Agra Cantt', 'AF': 'Agra Fort', 'JP': 'Jaipur Junction', 'TVC': 'Thiruvananthapuram Central', 'PURI': 'Puri', 'BBS': 'Bhubaneswar', 'GHY': 'Guwahati', 'DMV': 'Dimapur', 'VSKP': 'Visakhapatnam', 'CBE': 'Coimbatore Junction', 'MDU': 'Madurai Junction', 'RMM': 'Rameswaram', 'ADI': 'Ahmedabad Junction', 'BRC': 'Vadodara Junction', 'RJT': 'Rajkot Junction', 'JU': 'Jodhpur Junction', 'UDZ': 'Udaipur City', 'CDG': 'Chandigarh', 'ASR': 'Amritsar Junction', 'HW': 'Haridwar Junction', 'DDN': 'Dehradun', 'KGM': 'Kathgodam', 'RMR': 'Ramnagar', 'LKO': 'Lucknow Charbagh', 'PNBE': 'Patna Junction', 'RNC': 'Ranchi', 'JBP': 'Jabalpur', 'UMR': 'Umaria', 'G': 'Gondia Junction', 'HPT': 'Hosapete Junction', 'MYS': 'Mysuru Junction', 'UBL': 'Hubballi Junction', 'BJP': 'Vijayapura', 'BDM': 'Badami', 'MAQ': 'Mangaluru Central', 'CAN': 'Kannur', 'CLT': 'Kozhikode', 'TJ': 'Thanjavur Junction', 'PDY': 'Puducherry', 'KOAA': 'Kolkata', 'SWM': 'Sawai Madhopur Junction', 'ABR': 'Abu Road', 'JSM': 'Jaisalmer', 'BHUJ': 'Bhuj', 'DWK': 'Dwarka', 'SMNH': 'Somnath', 'VRL': 'Veraval', 'KURJ': 'Khajuraho', 'JHS': 'Jhansi Junction', 'GWL': 'Gwalior Junction', 'UJN': 'Ujjain Junction', 'INDB': 'Indore Junction', 'SNSI': 'Sainagar Shirdi', 'KPG': 'Kopargaon', 'JL': 'Jalgaon Junction', 'PUNE': 'Pune Junction', 'STR': 'Satara', 'KQN': 'Kodaikanal Road', 'DJ': 'Darjeeling', 'AY': 'Ayodhya', 'RKSH': 'Rishikesh', 'UHP': 'Udhampur', 'PTK': 'Pathankot Junction', 'RNY': 'Rangiya Junction', 'KOJ': 'Kokrajhar', 'JTTN': 'Jorhat Town', 'MXN': 'Mariani Junction', 'AGTL': 'Agartala', 'JDB': 'Jagdalpur', 'R': 'Raipur Junction', 'SRNT': 'Sarnath', 'BCY': 'Varanasi City', 'CNO': 'Canacona', 'KRMI': 'Karmali', 'GOK': 'Gokarna Road', 'VAK': 'Varkala Sivagiri', 'CNGR': 'Chengannur', 'KTYM': 'Kottayam', 'AWY': 'Aluva', 'HBJ': 'Rani Kamlapati (Habibganj)', 'FD': 'Ayodhya Cantt (Faizabad)', 'RMR': 'Ramnagar'}
# Stations opened after the dataset was gathered, added by hand with approximate positions: [code, name, lat, lon]
EXTRA = [['SINA', 'Srinagar (line to Katra opened 2025)', 34.021, 74.810], ['EKNR', 'Ekta Nagar (opened 2021)', 21.880, 73.692], ['SANG', 'Sairang (opened 2025)', 23.807, 92.657], ['NHLN', 'Naharlagun (opened 2014)', 27.10, 93.69]]
FORCE = {'srinagar': 'SINA', 'gulmarg': 'SINA', 'statueunity': 'EKNR', 'reiek': 'SANG', 'vaishno': 'SVDK', 'corbett': 'RMR', 'murudeshwar': 'MRDW', 'pahalgam': 'SINA', 'sonamarg': 'SINA', 'dalhousie': 'CHKB', 'kasol': 'CHKB', 'dawki': 'GHY', 'pelling': 'NJP', 'ziro': 'NHLN', 'chintpurni': 'AADR', 'saputara': 'NK'}
S = []
for f in st:
    x, y = f['geometry']['coordinates']; p = f['properties']
    S.append({'name': NAMES.get(p['code']) or ' '.join(w.capitalize() for w in p['name'].replace(' JN', ' Junction').replace(' Jn', ' Junction').split()), 'code': p['code'], 'lat': y, 'lon': x, 'n': halts[p['code']]})
S = [r for r in S if r['code'] not in [e[0] for e in EXTRA]] + [{'name': n, 'code': c, 'lat': la, 'lon': lo, 'n': 0, 'hand': 1} for c, n, la, lo in EXTRA]

out = {}
for pid, lat, lon in places:
    a = sorted(air, key=lambda r: km(lat, lon, r['lat'], r['lon'])); a1 = a[0]; big = next((r for r in a if r['type'] == 'large_airport'), None)
    d1 = km(lat, lon, a1['lat'], a1['lon']); db = km(lat, lon, big['lat'], big['lon']) if big else 1e9
    if big and big is not a1 and db <= d1 + 15: a1, big = big, None   # a major airport almost as near is the one people use
    port = lambda r: [r['name'].split(' / ')[0].split(',')[0], r['iata_code'], r['municipality'], round(r['lat'], 3), round(r['lon'], 3), round(km(lat, lon, r['lat'], r['lon']))]
    e = {'air': port(a1)}
    if big and big is not a1 and pid != 'tanot': e['air2'] = port(big)   # the next one from Tanot is over 500 km away
    for r in S: r['d'] = km(lat, lon, r['lat'], r['lon'])
    near = sorted((r for r in S if r['n'] >= 6), key=lambda r: r['d']); R = max(30, near[0]['d'] * 1.25)
    s1 = max((r for r in near if r['d'] <= R), key=lambda r: r['n'] / (r['d'] + 5) ** 2); main = next((r for r in near if r['n'] >= 60), None)
    if pid in FORCE: s1 = next((r for r in S if r['code'] == FORCE[pid]), s1)
    stn = lambda r: [r['name'], r['code'], round(r['lat'], 3), round(r['lon'], 3), round(r['d']), r['n']] + ([1] if r.get('hand') else [])
    if s1['d'] <= 200:
        e['rail'] = stn(s1)
        if main and main is not s1 and s1['n'] < 60 and main['d'] <= 400: e['rail2'] = stn(main)
    out[pid] = e
head = '''// Nearest airports and railway stations for each place. Written by tools/bake_access.py: do not edit by hand.
// air: nearest airport that lists scheduled flights [name, IATA code, town, lat, lon, straight-line km]; air2: nearest large airport, when different.
// rail: the best-served station close by [name, code, lat, lon, straight-line km, timetabled halts]; rail2: nearest station with 60 or more halts, when the first is a small one.
// A seventh value of 1 marks a station added by hand because it opened after the dataset was gathered. No rail entry: no railway within 200 km.
// Airports: OurAirports (public domain). Stations and timetables: DataMeet Indian Railways data, gathered in 2016, so newer lines and stations are missing.
export const ACCESS_SOURCE = { air: ['OurAirports', 'https://ourairports.com/data/'], rail: ['DataMeet Indian Railways data (2016)', 'https://github.com/datameet/railways'] };
export const ACCESS = {
'''
open(f'{ROOT}/js/access.js', 'w', encoding='utf-8').write(head + ''.join(f'  {k}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))},\n' for k, v in out.items()) + '};\n')
print('wrote js/access.js for', len(out), 'places;', len(air), 'airports,', len(S), 'stations')
