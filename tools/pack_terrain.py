#!/usr/bin/env python3
"""Packs the terrain tiles of the places into a few files, because the hosted page may hold at most 512 files.
data/terrain/<id>.png (97 x 97, written by bake_terrain.py)  ->  assets/terrain/<k>.png: eight places stacked top to bottom, in the
order of assets/terrain.json, so that neighbouring places share a file. Each entry of assets/terrain.json gains the file and the row:
"id": [lowest metres, metres at the centre, highest metres, file, row]. Every packed row is read back and compared with its tile."""
import os, re, sys, json
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G, PER = 97, 8
src, out, mf = f'{ROOT}/data/terrain', f'{ROOT}/assets/terrain', f'{ROOT}/assets/terrain.json'
meta = json.load(open(mf)); ids = list(meta)
missing = [i for i in ids if not os.path.exists(f'{src}/{i}.png')]
if missing: sys.exit(f'no tile in data/terrain for: {" ".join(missing)}')
tile = lambda i: np.asarray(Image.open(f'{src}/{i}.png').convert('RGB'))
os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if re.fullmatch(r'\d+\.png', f): os.remove(f'{out}/{f}')
total = 0
for k in range(0, len(ids), PER):
    part = ids[k:k + PER]; a = np.concatenate([tile(i) for i in part]); assert a.shape == (G * len(part), G, 3), a.shape
    f = f'{out}/{k // PER}.png'; Image.fromarray(a).save(f, optimize=True); total += os.path.getsize(f)
    back = np.asarray(Image.open(f).convert('RGB'))
    for j, i in enumerate(part):
        assert (back[j * G:(j + 1) * G] == tile(i)).all(), i
        meta[i] = meta[i][:3] + [k // PER, j]
json.dump(meta, open(mf, 'w'), separators=(',', ':'))
print(f'packed {len(ids)} tiles into {-(-len(ids) // PER)} files, {total // 1024} KiB; every row read back equal to its tile')
