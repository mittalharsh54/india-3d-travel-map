#!/usr/bin/env python3
"""Small pictures for the list of places: assets/thumbs/s/<id>.jpg, 144 x 108.
Uses the first real photo of a place when one is bundled (the first picture js/photos.js lists for it), otherwise the 3D model view."""
import os, re, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ids = re.findall(r"^P\('([a-z0-9]+)'", open(f'{ROOT}/js/places.js', encoding='utf-8').read(), re.M)
first = dict(re.findall(r'^\s*"([a-z0-9]+)": \{[^\n]*?"pics":\[\{"f":"([^"]+)"', open(f'{ROOT}/js/photos.js', encoding='utf-8').read().split('export const PHOTO_CANDIDATES')[0], re.M))
os.makedirs(f'{ROOT}/assets/thumbs/s', exist_ok=True); n = real = 0
for i in ids:
    src = next((p for p in (f'{ROOT}/{first.get(i, "-")}', f'{ROOT}/assets/thumbs/{i}.jpg') if os.path.exists(p)), None)
    if not src: print('no picture for', i); continue
    real += 'photos' in src; im = Image.open(src).convert('RGB'); w, h = im.size; t = 4 / 3
    if w / h > t: x = int((w - h * t) / 2); im = im.crop((x, 0, w - x, h))
    else: y = int((h - w / t) * .4); im = im.crop((0, y, w, y + int(w / t)))
    im.resize((144, 108), Image.LANCZOS).save(f'{ROOT}/assets/thumbs/s/{i}.jpg', quality=74, optimize=True); n += 1
print(f'wrote {n} small pictures, {real} from real photos')
