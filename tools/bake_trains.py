#!/usr/bin/env python3
"""Main railway stations near every start city and headline place, and the quickest direct train between each two of them,
written to assets/trains.json. Read by js/trip.js.

Source: DataMeet "Indian Railways data" (https://github.com/datameet/railways), stations and timetables gathered in 2016.
So the times are those of 2016: newer trains are often quicker, and some may no longer run. The page says so.
A hub stands for every station within 9 km of it (Delhi: New Delhi, Old Delhi, Hazrat Nizamuddin...).
t: for hubs i > j, one byte at i*(i-1)/2+j: quarter hours of the quickest direct train in either direction, 0 = none found.
Stations opened after 2016 are added by hand (HAND), each with one or two estimated links.

Needs: python3 and node.   Run: python3 tools/bake_trains.py [cache dir with stations.json and schedules.json]
"""
import base64, collections, json, math, os, subprocess, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/india3d-access'; os.makedirs(CACHE, exist_ok=True)
for f in ('stations.json', 'schedules.json'):
    if not os.path.exists(f'{CACHE}/{f}'): open(f'{CACHE}/{f}', 'wb').write(urllib.request.urlopen('https://raw.githubusercontent.com/datameet/railways/master/' + f, timeout=120).read())
def km(a, b, c, d):
    p = math.pi / 180; h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2; return 12742 * math.asin(math.sqrt(h))
J = json.loads(subprocess.check_output(['node', '-e', "Promise.all([import('./js/access.js'),import('./js/cities.js'),import('./js/places.js')]).then(([a,c,p])=>console.log(JSON.stringify({a:a.ACCESS,c:c.CITY_LIST.map(r=>[r[0],r[2],r[3]]),p:p.PLACES.map(p=>[p.id,p.lat,p.lon])})))"], cwd=ROOT))
names = {s[1]: s[0] for e in J['a'].values() for s in (e.get('rail'), e.get('rail2')) if s}
names.update({'ST': 'Surat', 'CSTM': 'Mumbai CSMT', 'BCT': 'Mumbai Central', 'NDLS': 'New Delhi', 'HWH': 'Howrah Junction', 'MAS': 'Chennai Central', 'SBC': 'KSR Bengaluru', 'BPL': 'Bhopal Junction', 'MAO': 'Madgaon', 'ALD': 'Prayagraj Junction', 'MGS': 'Pt. Deen Dayal Upadhyaya Junction', 'JHS': 'Virangana Lakshmibai Jhansi Junction', 'HBJ': 'Rani Kamalapati'})
HAND = [['SINA', 'Srinagar', 34.021, 74.810, 'SVDK', 3.25], ['EKNR', 'Ekta Nagar', 21.880, 73.692, 'BRC', 1.75], ['SANG', 'Sairang', 23.807, 92.657, 'SCL', 4.5], ['SANG', 'Sairang', 23.807, 92.657, 'GHY', 13], ['NHLN', 'Naharlagun', 27.10, 93.69, 'GHY', 7]]
# Katra opened in 2014, but the timetable file holds none of its trains: two well-known ones, so that Katra and Srinagar can be reached
LINK = [('SVDK', 'NDLS', 11.5), ('SVDK', 'JAT', 2)]

T = collections.defaultdict(list); halts = collections.Counter()
mins = lambda t: None if t == 'None' else int(t[:2]) * 60 + int(t[3:5])
for r in json.load(open(f'{CACHE}/schedules.json')):
    n = r['train_number']
    if n[:1] in '349' and len(n) == 5: continue   # suburban services
    if r['arrival'] != 'None' and r['arrival'] == r['departure']: continue   # passes through
    halts[r['station_code']] += 1; T[n].append((r['id'], r['station_code'], r['day'], mins(r['arrival']), mins(r['departure'])))
S = {}
for f in json.load(open(f'{CACHE}/stations.json'))['features']:
    if f.get('geometry') and f['geometry'].get('coordinates') and halts[f['properties']['code']]:
        x, y = f['geometry']['coordinates']; p = f['properties']; S[p['code']] = [names.get(p['code']) or ' '.join(w.capitalize() for w in p['name'].replace(' JN', ' Junction').split()), y, x, halts[p['code']]]
want = collections.Counter()
for code in names:
    if code in S: want[code] += 1
for n, la, lo in J['c'] + J['p']:
    D = sorted((km(la, lo, s[1], s[2]), c) for c, s in S.items())
    near = [(d, c) for d, c in D if d <= 15]
    if near: want[max(near, key=lambda x: S[x[1]][3] / (x[0] + 4))[1]] += 1
    big = next((c for d, c in D if S[c][3] >= 60 and d <= 200), None)
    if big: want[big] += 1
hubs = []   # the best-served first; a smaller station within 9 km of one already taken is part of it
for c in sorted(want, key=lambda c: -S[c][3]):
    if all(km(S[c][1], S[c][2], S[h][1], S[h][2]) > 9 for h in hubs): hubs.append(c)
of = {}
for c, s in S.items():
    d, h = min((km(s[1], s[2], S[h][1], S[h][2]), i) for i, h in enumerate(hubs))
    if d <= 9: of[c] = h
best = {}; skipped = 0
for n, L in T.items():
    L.sort(); at = []; day0 = 0; last = -1
    for _, c, day, a, d in L:   # minutes since the first departure day; the day column is checked against the clock
        t = a if a is not None else d
        if t is None: continue
        x = (day - 1) * 1440 + t if day else None
        if x is None or x < last: x = None
        if x is None: at = None; break
        o = d if d is not None else t; out = x + ((o - t) % 1440); at.append((c, x, out)); last = out
    if at is None: skipped += 1; continue
    V = [(of[c], a, d) for c, a, d in at if c in of]
    for i in range(len(V)):
        for j in range(i + 1, len(V)):
            if V[i][0] == V[j][0]: continue
            k = (max(V[i][0], V[j][0]), min(V[i][0], V[j][0])); m = V[j][1] - V[i][2]
            km_ = km(*S[hubs[k[0]]][1:3], *S[hubs[k[1]]][1:3])
            if m <= 0 or km_ / (m / 60) > 120: continue   # faster than any train of 2016 in a straight line: a mistake in the data
            if m < best.get(k, 1e9): best[k] = m
for code, name, la, lo, to, h in HAND:
    if code in hubs: i = hubs.index(code)
    else: hubs.append(code); S[code] = [name, la, lo, 0]; i = len(hubs) - 1
    j = hubs.index(to) if to in hubs else of[to]; best[(max(i, j), min(i, j))] = h * 60
for a, c, h in LINK:
    i, j = (hubs.index(x) if x in hubs else of[x] for x in (a, c)); k = (max(i, j), min(i, j)); best[k] = min(best.get(k, 1e9), h * 60)
n = len(hubs); b = bytearray(n * (n - 1) // 2)
for (i, j), m in best.items(): b[i * (i - 1) // 2 + j] = max(1, min(255, math.ceil(m / 15)))
CITY = {'DR': 'Mumbai'}   # a hub that is best known by its city: Dadar here stands for Mumbai Central, CSMT, Bandra and LTT too
st = [[CITY.get(c, S[c][0]), '' if c in CITY else c, round(S[c][1], 3), round(S[c][2], 3), S[c][3]] for c in hubs]
json.dump({'st': st, 't': base64.b64encode(bytes(b)).decode(), 'hand': sorted({h[0] for h in HAND}), 'year': 2016}, open(f'{ROOT}/assets/trains.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('hubs', n, '| pairs with a direct train', len(best), 'of', n * (n - 1) // 2, '| trains read', len(T), 'left out', skipped, '| bytes', os.path.getsize(f'{ROOT}/assets/trains.json'))
q = lambda a, b: best.get((max(a, b), min(a, b)))
H = {c: i for i, c in enumerate(hubs)}; h = lambda c: H.get(c, of.get(c))
for a, c in (('ST', 'BCT'), ('ST', 'NDLS'), ('ST', 'ADI'), ('NDLS', 'BCT'), ('NDLS', 'AGC'), ('NDLS', 'HWH'), ('MAS', 'NDLS'), ('MAS', 'SBC'), ('BSB', 'NDLS'), ('ST', 'BSB'), ('NDLS', 'GHY'), ('ST', 'MAO')): m = q(h(a), h(c)); print(a, c, hubs[h(a)], hubs[h(c)], m and f'{m//60} h {m%60}')
print([(s[0], s[1]) for s in st[:25]])
