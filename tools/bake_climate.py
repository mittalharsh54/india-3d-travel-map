#!/usr/bin/env python3
"""Monthly climate averages for every place, written to js/climate.js.

Sources (all open, no key needed):
  temperature, humidity  NASA POWER, MERRA-2 reanalysis monthly series, averaged here over 1991-2020 (0.5 x 0.625 degree grid). CC BY 4.0
  rainfall               NASA POWER, GPM IMERG 2001-2020 climatology (0.1 degree grid, nearest cell). CC BY 4.0
  station check          NOAA GHCN-Daily, Indian stations with a full 1991-2020 temperature record (public domain)
Method. The temperature grid is coarse (about 50 km), so each place is brought to its own altitude: the four surrounding
grid values are reduced to sea level at 6.5 C per km, interpolated, and raised to the place's height. The grid's own ground
heights are recovered from its surface and sea-level pressure. The result is then nudged by the difference between the same
calculation and the measured normals at the nearest weather stations (inverse-distance weights, fading with distance and
with height difference). The script prints the leave-one-out error of that method at the stations.

Needs: python3, numpy, numcodecs, and node (to read js/places.js).   Run: python3 tools/bake_climate.py [cache dir]
"""
import json, os, sys, subprocess, urllib.request, collections, concurrent.futures as cf
import numpy as np, numcodecs
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = 'https://nasa-power.s3.amazonaws.com/'
MERRA = 'merra2/temporal/power_merra2_monthly_temporal_utc.zarr'
CLIM = 'merra2/temporal/power_merra2_climatology_temporal_utc.zarr'
GHCN = 'https://noaa-ghcn-pds.s3.amazonaws.com/'
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/india3d-climate'; os.makedirs(CACHE + '/st', exist_ok=True)
IMERG = 'imerg/temporal/power_imerg_climatology_temporal_utc.zarr'
LAPSE = 6.5  # C per km

def get(url):
    err = None
    for _ in range(3):
        try: return urllib.request.urlopen(url, timeout=60).read()
        except Exception as e: err = e
    raise err

def region(store, var, i0, i1, j0, j1):
    """Read rows i0..i1 and columns j0..j1 of one variable (all time steps)."""
    a = json.loads(get(f'{B}{store}/{var}/.zarray')); ch = a['chunks']; sep = a.get('dimension_separator') or '.'
    comp = numcodecs.get_codec(a['compressor']); fl = [numcodecs.get_codec(f) for f in (a.get('filters') or [])]
    out = np.full((a['shape'][0], i1 - i0, j1 - j0), np.nan, 'f4')
    jobs = [(ci, cj) for ci in range(i0 // ch[1], (i1 - 1) // ch[1] + 1) for cj in range(j0 // ch[2], (j1 - 1) // ch[2] + 1)]
    def one(j):
        d = comp.decode(get(f'{B}{store}/{var}/0{sep}{j[0]}{sep}{j[1]}'))
        for f in reversed(fl): d = f.decode(d)
        return j, np.frombuffer(d, a['dtype']).reshape(ch)
    with cf.ThreadPoolExecutor(8) as ex:
        for (ci, cj), d in ex.map(one, jobs):
            y0, x0 = ci * ch[1], cj * ch[2]; ya, yb, xa, xb = max(y0, i0), min(y0 + ch[1], i1), max(x0, j0), min(x0 + ch[2], j1)
            out[:, ya - i0:yb - i0, xa - j0:xb - j0] = d[:, ya - y0:yb - y0, xa - x0:xb - x0]
    return out

places = json.loads(subprocess.check_output(['node', '-e', "import('./js/places.js').then(m=>console.log(JSON.stringify(m.PLACES.map(p=>[p.id,p.lat,p.lon]))))"], cwd=ROOT))
site = json.load(open(f'{ROOT}/assets/terrain.json'))
i0, i1, j0, j1 = 190, 258, 393, 448   # MERRA-2 rows and columns covering India (lat = -90 + .5 i, lon = -180 + .625 j)
norm = {}
for v in ['T2M_MAX_AVG', 'T2M_MIN_AVG', 'RH2M']:
    d = region(MERRA, v, i0, i1, j0, j1); norm[v] = d[120:480].reshape(30, 12, *d.shape[1:]).mean(0)   # Jan 1991 .. Dec 2020
ps, slp, tk = [region(CLIM, v, i0, i1, j0, j1)[12] for v in ('PS', 'SLP', 'T2M')]; tk = tk + 273.15; zc = np.zeros_like(ps)
for _ in range(8): zc = 287.05 * (tk + .0065 * zc / 2) / 9.80665 * np.log(slp / ps)   # ground height of each grid cell, m

def grid(lat, lon, z):
    """Altitude-adjusted grid value at a point: (highs, lows, humidity, interpolated grid height)."""
    fi, fj = (lat + 90) / .5 - i0, (lon + 180) / .625 - j0; i, j = int(fi), int(fj); u, v = fi - i, fj - j
    w = [(i, j, (1 - u) * (1 - v)), (i, j + 1, (1 - u) * v), (i + 1, j, u * (1 - v)), (i + 1, j + 1, u * v)]
    f = lambda k: sum((norm[k][:, a, b] + LAPSE * zc[a, b] / 1000) * c for a, b, c in w) - LAPSE * z / 1000
    return f('T2M_MAX_AVG'), f('T2M_MIN_AVG'), sum(norm['RH2M'][:, a, b] * c for a, b, c in w), sum(zc[a, b] * c for a, b, c in w)

# ---- weather stations: measured 1991-2020 normals ----
def fetch(name):
    f = f'{CACHE}/{name.replace("/", "_")}'
    if not os.path.exists(f) or os.path.getsize(f) < 1000: open(f, 'wb').write(get(GHCN + name))
    return f
inv = collections.defaultdict(dict)
for l in open(fetch('ghcnd-inventory.txt')):
    if l.startswith('IN'): p = l.split(); inv[p[0]][p[3]] = (int(p[4]), int(p[5]))
meta = {l[:11]: (float(l[12:20]), float(l[21:30]), float(l[31:37]), l[41:71].strip()) for l in open(fetch('ghcnd-stations.txt')) if l.startswith('IN')}
ids = [k for k, v in inv.items() if 'TMAX' in v and 'TMIN' in v and v['TMAX'][0] <= 2001 and v['TMAX'][1] >= 2010]
with cf.ThreadPoolExecutor(16) as ex: files = list(ex.map(lambda k: fetch(f'csv/by_station/{k}.csv'), ids))
ST = []
for k, f in zip(ids, files):
    acc = {'TMAX': collections.defaultdict(list), 'TMIN': collections.defaultdict(list)}
    with open(f) as fh:
        next(fh)
        for l in fh:
            p = l.split(',')
            if p[2] in acc and p[5] == '' and '1991' <= p[1][:4] <= '2020': acc[p[2]][(p[1][:4], int(p[1][4:6]))].append(int(p[3]))
    nm = {}
    for e in acc:   # a month counts when 18 days were reported, a normal when 12 such years exist
        nm[e] = [[np.mean(v) / 10 for (y, mo), v in acc[e].items() if mo == m and len(v) >= 18] for m in range(1, 13)]
    if all(len(x) >= 12 for e in nm for x in nm[e]):
        la, lo, al, name = meta[k]; hi, lw, _, _ = grid(la, lo, al)
        ST.append((la, lo, al, name, hi - np.array([np.mean(x) for x in nm['TMAX']]), lw - np.array([np.mean(x) for x in nm['TMIN']])))
SP = np.array([s[:3] for s in ST]); RH_, RL_ = np.array([s[4] for s in ST]), np.array([s[5] for s in ST])
def nudge(lat, lon, z, skip=-1):
    d = np.hypot((SP[:, 0] - lat) * 111, (SP[:, 1] - lon) * 111 * np.cos(np.radians(lat)))
    if skip >= 0: d[skip] = 1e9
    idx = np.argsort(d)[:4]; w = 1 / (d[idx] + 20) ** 2 * np.exp(-np.abs(SP[idx, 2] - z) / 1000); k = np.exp(-d[idx].min() / 600) * min(1, w.sum() / (1 / (d[idx] + 20) ** 2).sum() * 1.6)
    return (RH_[idx] * w[:, None]).sum(0) / w.sum() * k, (RL_[idx] * w[:, None]).sum(0) / w.sum() * k, float(d[idx].min()), ST[int(idx[0])]
eh = np.array([RH_[a] - nudge(*SP[a], skip=a)[0] for a in range(len(ST))]); el = np.array([RL_[a] - nudge(*SP[a], skip=a)[1] for a in range(len(ST))])
CHECK = {'stations': len(ST), 'hi': round(float(np.sqrt((eh ** 2).mean())), 1), 'lo': round(float(np.sqrt((el ** 2).mean())), 1), 'raw_hi': round(float(np.sqrt((RH_ ** 2).mean())), 1), 'raw_lo': round(float(np.sqrt((RL_ ** 2).mean())), 1)}
print('stations', len(ST), '| typical error before the station nudge: highs', CHECK['raw_hi'], 'lows', CHECK['raw_lo'], '| after (leave-one-out): highs', CHECK['hi'], 'lows', CHECK['lo'])

a0, a1, b0, b1 = 955, 1285, 2465, 2790   # IMERG rows and columns (lat = -89.95 + .1 i, lon = -179.95 + .1 j)
rain = region(IMERG, 'IMERG_PRECTOT', a0, a1, b0, b1)[:12]   # mm a day
days = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
out = {}
for pid, lat, lon in places:
    z = float(site.get(pid, [0, 0, 0])[1]); hi, lw, rh, zg = grid(lat, lon, z); bh, bl, dist, near = nudge(lat, lon, z)
    r = rain[:, int(round((lat + 89.95) / .1)) - a0, int(round((lon + 179.95) / .1)) - b0]
    q = 'a' if dist < 40 and abs(near[2] - z) < 200 else 'c' if z >= 1000 or abs(zg - z) > 400 else 'b'   # a: weather station close by, c: hill country, where the grid is a rough guide
    out[pid] = {'alt': int(round(max(z, 0))), 'q': q, 'hi': [round(float(x), 1) for x in hi - bh], 'lo': [round(float(x), 1) for x in lw - bl],
                'rain': [int(round(float(x) * d)) for x, d in zip(r, days)], 'rh': [int(round(float(x))) for x in rh]}
    if q == 'a': out[pid]['st'] = near[3].title()
head = '''// Monthly climate averages for each place. Written by tools/bake_climate.py: do not edit by hand.
// hi, lo: average daily high and low in C, 1991-2020. NASA POWER (MERRA-2 reanalysis, about 50 km grid) brought to the place's altitude
//         at 6.5 C per km and nudged towards measured normals at the nearest weather stations (NOAA GHCN-Daily).
// rain: average monthly total in mm, 2001-2020. NASA POWER (GPM IMERG satellite estimate, about 10 km grid).   rh: average relative humidity, %.
// alt: height of the place in metres.   q: a = a weather station is close by (st names it), b = estimate, c = rough estimate for hill country (at the few hill stations
//         with records, winter nights ran 4 to 5 C warmer than this method gives).
export const CLIMATE_SOURCE = { name: 'NASA POWER (MERRA-2, GPM IMERG), CC BY 4.0, checked against NOAA GHCN-Daily stations', url: 'https://power.larc.nasa.gov/', temp: '1991-2020', rain: '2001-2020', check: ''' + json.dumps(CHECK) + ''' };
export const CLIMATE = {
'''
open(f'{ROOT}/js/climate.js', 'w').write(head + ''.join(f'  {k}: {json.dumps(v, separators=(",", ":"))},\n' for k, v in out.items()) + '};\n')
print('wrote js/climate.js for', len(out), 'places')
