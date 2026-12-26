#!/usr/bin/env python3
"""Real terrain around every local sight, small enough to ship: assets/lt/<k>.png.

For each row of js/local.js (in file order) a 17 x 17 grid of heights over a 9.6 km square centred on the sight
(600 m between samples), read from AWS Terrain Tiles (terrarium, zoom 10, about 140 m a pixel in India). That is
coarse: it gives the real lie of the land (plain, valley, hillside, coast) and the real skyline, not the ground
underfoot. The walk-through adds fine detail of its own and says so.

Layout of one sight (293 bytes): int16 lo (metres, little endian), uint16 span (metres), then 289 bytes, row by row
from the north-west corner, each (height - lo) / span * 255. Rows of sea are clamped to -5 m, as in bake_terrain.py.
Sea and land are told apart by the tiles themselves, not by height: their sea floor comes from a bathymetry grid and
carries fractions of a metre, while their land comes from a survey in whole metres. A sample counts as open water when
most of the pixels round it are low AND fractional (or low and within two pixels of such water: harbour edges); it is
then stored at -2 m or lower. Every other sample is stored at 0.6 m or higher, however low the survey puts it, so fields
that lie below sea level (the kole lands of Thrissur, Kuttanad, old mine pits) stay land. js/gen/index.js relies on
this: where a sight's lowest stored height is -2 m or less, its samples at or below 0.3 m are sea.
A chunk file holds CHUNK consecutive sights as a grey 8-bit PNG: one sight to a row of 293 pixels, each pixel one of
those bytes (a picture only so that every file of the page is a plain media type; js/gen/index.js reads the bytes back
exactly). assets/lt/index.json holds the count, the chunk size, the file type and a checksum of the coordinates, so
the page can tell when the terrain no longer belongs to the list it has loaded.

Usage: python3 tools/bake_local_terrain.py <tile cache folder> [<local.js> [<output folder>]]
       (needs numpy, scipy, Pillow, node and curl)
Without the two optional arguments it reads js/local.js and writes assets/lt. Give both to bake the terrain of a
list kept somewhere else (a bake written with "bake_local.py --out"): the rows are read from that file and the
chunks and index.json are written to that folder.
Run it again after every new bake or clean of the list: the two are matched by row number.
"""
import hashlib, json, math, os, subprocess, sys
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, gaussian_filter, map_coordinates, uniform_filter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z, G, R, CHUNK = 10, 17, 4800, 512
N = 2 ** Z


def rows(path):
    js = ("import('node:url').then(u => import(u.pathToFileURL(process.argv[1]).href))"
          ".then(m => console.log(JSON.stringify(m.LOCAL.map(r => [r[1], r[2]]))))")
    return json.loads(subprocess.run(['node', '-e', js, path], capture_output=True, text=True, check=True).stdout)


def grid(lat, lon):
    o = np.linspace(-R, R, G)
    e, s = np.meshgrid(o, o)
    la = lat - s / 111320
    lo = lon + e / (111320 * math.cos(math.radians(lat)))
    return (lo + 180) / 360 * N, (1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * N


def main():
    if not 2 <= len(sys.argv) <= 4:
        sys.exit(__doc__)
    cache = sys.argv[1]
    os.makedirs(cache, exist_ok=True)
    local = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else f'{ROOT}/js/local.js'
    out = os.path.abspath(sys.argv[3]) if len(sys.argv) > 3 else f'{ROOT}/assets/lt'
    os.makedirs(out, exist_ok=True)
    P = rows(local)
    grids = [grid(a, b) for a, b in P]
    need = set()
    for x, y in grids:
        need |= {(i, j) for i in range(int(x.min()), int(x.max()) + 1) for j in range(int(y.min()), int(y.max()) + 1)}

    def get(t):
        f = f'{cache}/{Z}_{t[0]}_{t[1]}.png'
        if not os.path.exists(f) or os.path.getsize(f) < 100:
            subprocess.run(['curl', '-sf', '--retry', '4', '-o', f, f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png'])
        return os.path.exists(f) and os.path.getsize(f) >= 100
    with ThreadPoolExecutor(16) as ex:
        ok = sum(ex.map(get, sorted(need)))
    print(len(P), 'sights,', len(need), 'tiles, fetched', ok, flush=True)
    if ok < len(need):
        sys.exit('some tiles are missing: run again')

    tiles = OrderedDict()

    def tile(i, j):
        k = (i, j)
        if k in tiles:
            tiles.move_to_end(k)
            return tiles[k]
        a = np.asarray(Image.open(f'{cache}/{Z}_{i}_{j}.png').convert('RGB')).astype(np.float32)
        tiles[k] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        if len(tiles) > 300:
            tiles.popitem(last=False)
        return tiles[k]

    order = sorted(range(len(P)), key=lambda n: (int(grids[n][0].min()), int(grids[n][1].min())))   # neighbours share tiles
    packed = [None] * len(P)
    nwet = ndry = 0
    for n in order:
        x, y = grids[n]
        x0, x1, y0, y1 = int(x.min()), int(x.max()), int(y.min()), int(y.max())
        m = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
        for i in range(x0, x1 + 1):
            for j in range(y0, y1 + 1):
                m[(j - y0) * 256:(j - y0 + 1) * 256, (i - x0) * 256:(i - x0 + 1) * 256] = tile(i, j)
        at = [(y - y0) * 256 - .5, (x - x0) * 256 - .5]
        h = map_coordinates(gaussian_filter(m, 1.5), at, order=1, mode='nearest')   # 'nearest': a sample half a pixel outside the mosaic takes the edge value, not 0 m
        low, wet = m <= .3, None
        if low.any():   # see the note on sea and land at the top of this file
            sea = low & (m != np.floor(m))
            water = sea | (low & binary_dilation(sea, iterations=2)) if sea.any() else sea
            wet = map_coordinates(uniform_filter(water.astype(np.float32), 3), at, order=0, mode='nearest') >= .5
            nwet += int(wet.any())
            ndry += int(not wet.any() and bool((h <= .3).any()))
            h = np.where(wet, np.minimum(h, -2), np.maximum(h, .6))
        h = np.maximum(h, -5)
        lo = int(math.floor(float(h.min())))
        span = max(1, int(math.ceil(float(h.max()) - lo)))
        q = np.clip(np.round((h - lo) / span * 255), 0, 255).astype(np.uint8)
        if wet is not None and lo <= 0:   # rounding to a byte must not move a sample across the 0.3 m line that the page reads as the shore
            k = min(254, int(math.floor((.3 - lo) / span * 255)))
            q = np.where(wet, np.minimum(q.astype(np.int16), k), np.maximum(q.astype(np.int16), k + 1)).astype(np.uint8)
        packed[n] = np.array([lo], '<i2').tobytes() + np.array([min(span, 65535)], '<u2').tobytes() + q.tobytes()
    size = 4 + G * G
    for old in os.listdir(out):
        if old.endswith('.bin') or old.endswith('.png'):
            os.remove(f'{out}/{old}')
    key = hashlib.sha256(json.dumps(P, separators=(',', ':')).encode()).hexdigest()[:16]
    for k in range(0, len(P), CHUNK):
        part = packed[k:k + CHUNK]          # not "rows": that is the function above, and a local of that name hides it in all of main()
        # the file name carries the checksum of the list, so a browser can never pair the files of an older bake with a newer list
        Image.frombytes('L', (size, len(part)), b''.join(part)).save(f'{out}/{k // CHUNK}-{CHUNK}.{key}.png', optimize=True)
    json.dump({'count': len(P), 'chunk': CHUNK, 'grid': G, 'half': R, 'bytes': size, 'ext': 'png', 'coords': key, 'keyed': 1,
               'source': 'Terrain Tiles on AWS (terrarium, zoom 10), 600 m between samples'}, open(f'{out}/index.json', 'w'), separators=(',', ':'))
    spans = sorted(int.from_bytes(p[2:4], 'little') for p in packed)
    print('chunks', math.ceil(len(P) / CHUNK), 'bytes', sum(map(len, packed)), 'span of heights: median', spans[len(spans) // 2], 'm, largest', spans[-1], 'm', flush=True)
    print('sights with open water in their square:', nwet, '| sights whose low ground is land, not water:', ndry, flush=True)


main()
