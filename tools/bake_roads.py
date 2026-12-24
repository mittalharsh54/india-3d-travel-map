#!/usr/bin/env python3
"""Road distance and driving time between every pair of headline places, written to assets/roads.json.

Source: the public OSRM demo server (router.project-osrm.org), which routes on OpenStreetMap roads
(data (c) OpenStreetMap contributors, ODbL). Car profile, no traffic: its times are far too fast for Indian
roads, so the page uses only the distances and works out time from an average speed (see road() in js/trip.js).
A place that is not on a road is moved to the nearest road first; `snap` records how far in km.
Pairs with no road between them (islands) are 0.

Needs: python3 and node (to read js/places.js).   Run: python3 tools/bake_roads.py
"""
import json, os, subprocess, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = json.loads(subprocess.check_output(['node', '-e', "import('./js/places.js').then(m=>console.log(JSON.stringify(m.PLACES.map(p=>[p.id,p.lat,p.lon]))))"], cwd=ROOT))
n = len(P); km = [[0] * n for _ in range(n)]; mn = [[0] * n for _ in range(n)]; snap = [0] * n
def table(src, dst):
    idx = sorted(set(src) | set(dst)); pos = {k: i for i, k in enumerate(idx)}
    u = 'https://router.project-osrm.org/table/v1/driving/' + ';'.join(f'{P[k][2]:.5f},{P[k][1]:.5f}' for k in idx) + \
        f"?annotations=duration,distance&sources={';'.join(str(pos[k]) for k in src)}&destinations={';'.join(str(pos[k]) for k in dst)}"
    for attempt in range(5):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'india-3d-travel-map/1.0 (open-data build script)'}), timeout=60))
            if r.get('code') == 'Ok': return r
        except Exception as e: err = e
        time.sleep(2 + attempt * 3)
    raise SystemExit(f'OSRM request failed: {err}')
C = [list(range(i, min(n, i + 45))) for i in range(0, n, 45)]
for a in C:
    for b in C:
        r = table(a, b)
        for i, s in enumerate(a):
            snap[s] = round(r['sources'][i]['distance'] / 1000, 1)
            for j, d in enumerate(b):
                x, t = r['distances'][i][j], r['durations'][i][j]
                if s != d and x is not None and t is not None: km[s][d] = round(x / 1000); mn[s][d] = round(t / 60)
        time.sleep(1)
for i in range(n):   # a place that snapped to a road far away is not on the road network (islands)
    if snap[i] > 30:
        for j in range(n): km[i][j] = km[j][i] = mn[i][j] = mn[j][i] = 0
json.dump({'ids': [p[0] for p in P], 'km': km, 'min': mn, 'snap': snap, 'source': 'OSRM demo server on OpenStreetMap roads, car profile without traffic'}, open(f'{ROOT}/assets/roads.json', 'w'), separators=(',', ':'))
far = [(P[i][0], snap[i]) for i in range(n) if snap[i] > 3]
print('wrote assets/roads.json;', sum(1 for r in km for v in r if v), 'connected pairs of', n * (n - 1), '| places more than 3 km from a road:', far)
