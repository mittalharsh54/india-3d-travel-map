#!/usr/bin/env python3
"""Small pictures for the lists of places, 144 x 108 each, packed into sheets of 25: assets/thumbs/s/<k>.jpg, and js/thumbs.js,
which tells the page where each place sits. (One file for each place would break the hosted page's limit of 512 files.)
A place's picture is its first real photo when one is bundled (the first picture js/photos.js lists for it), otherwise the 3D model view.
In a sheet every picture sits in a cell of 160 x 112 with its own edge repeated around it (8 px left and right, 2 px above and
below): cells then start on the 16 px blocks of the JPEG, and nothing of a neighbour can show at an edge at any display size.
The order is the order of js/places.js: bake again after adding or reordering places."""
import os, re
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VW, VH, PX, PY, COLS, ROWS = 144, 108, 8, 2, 5, 5
CW, CH, PER = VW + 2 * PX, VH + 2 * PY, COLS * ROWS
ids = re.findall(r"^P\('([a-z0-9]+)'", open(f'{ROOT}/js/places.js', encoding='utf-8').read(), re.M)
pos = {k: int(v) for k, v in re.findall(r'^\s*"([a-z0-9]+)": \{[^\n]*?"pics":\[\{"f":"[^"]+","w":\d+,"h":\d+,"pos":(\d+)', open(f'{ROOT}/js/photos.js', encoding='utf-8').read().split('export const PHOTO_CANDIDATES')[0], re.M)}   # which part of a tall picture must stay
first = dict(re.findall(r'^\s*"([a-z0-9]+)": \{[^\n]*?"pics":\[\{"f":"([^"]+)"', open(f'{ROOT}/js/photos.js', encoding='utf-8').read().split('export const PHOTO_CANDIDATES')[0], re.M))
cells, real = {}, 0
for i in ids:
    src = next((p for p in (f'{ROOT}/{first.get(i, "-")}', f'{ROOT}/assets/thumbs/{i}.jpg') if os.path.exists(p)), None)
    if not src: print('no picture for', i); continue
    real += 'photos' in src; im = Image.open(src).convert('RGB'); w, h = im.size; t = 4 / 3
    if w / h > t: x = int((w - h * t) / 2); im = im.crop((x, 0, w - x, h))
    else: y = int((h - w / t) * pos.get(i, 40) / 100); im = im.crop((0, y, w, y + int(w / t)))
    cells[i] = np.pad(np.asarray(im.resize((VW, VH), Image.LANCZOS)), ((PY, PY), (PX, PX), (0, 0)), mode='edge')
have = [i for i in ids if i in cells]
out = f'{ROOT}/assets/thumbs/s'; os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if re.fullmatch(r'\d+\.jpg', f): os.remove(f'{out}/{f}')
total = 0
for k in range(0, len(have), PER):
    sheet = np.full((ROWS * CH, COLS * CW, 3), 232, np.uint8)
    for j, i in enumerate(have[k:k + PER]): r, c = divmod(j, COLS); sheet[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = cells[i]
    f = f'{out}/{k // PER}.jpg'; Image.fromarray(sheet).save(f, quality=76, optimize=True, progressive=True, subsampling='4:2:0'); total += os.path.getsize(f)
with open(f'{ROOT}/js/thumbs.js', 'w', encoding='utf-8') as f:
    f.write("// Written by tools/bake_small.py: where each place's small picture sits in the sheets assets/thumbs/s/<k>.jpg.\n"
            "// A sheet holds `per` pictures in `cols` columns and `rows` rows; a cell is cw x ch px and shows vw x vh of it, starting px, py in from its corner.\n"
            f"export const SHEET = {{ per: {PER}, cols: {COLS}, rows: {ROWS}, cw: {CW}, ch: {CH}, vw: {VW}, vh: {VH}, px: {PX}, py: {PY}, ids: '{' '.join(have)}'.split(' ') }};\n")
print(f'wrote {len(have)} small pictures ({real} from real photos) in {-(-len(have) // PER)} sheets, {total // 1024} KiB, and js/thumbs.js')
