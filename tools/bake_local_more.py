#!/usr/bin/env python3
"""Builds js/local_more.js from data/nearby_extra.json: the well-known sights that js/local.js lacks, better scores,
names and descriptions for some that it has, and the sights shown first beside each headline place. The land of the added sights is kept in the same file, one 293 byte row a sight as in assets/lt.

usage:  python3 tools/bake_local_more.py <folder for elevation tiles>      needs numpy, scipy, Pillow and node"""
import base64, glob, json, os, re, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) != 2:
    sys.exit(__doc__)
D = json.load(open(f'{ROOT}/data/nearby_extra.json', encoding='utf-8'))
js = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
with tempfile.TemporaryDirectory() as t:
    open(f'{t}/package.json', 'w').write('{"type":"module"}')
    open(f'{t}/local.js', 'w', encoding='utf-8').write(f'export const LOCAL = {js(D["add"])};')
    subprocess.run([sys.executable, f'{ROOT}/tools/bake_local_terrain.py', os.path.abspath(sys.argv[1]), f'{t}/local.js', f'{t}/lt'], check=True)
    land = b''.join(Image.open(f).tobytes() for f in sorted(glob.glob(f'{t}/lt/*.png'), key=lambda f: int(re.split('[.-]', os.path.basename(f))[0])))
assert len(land) == 293 * len(D['add'])
with open(f'{ROOT}/js/local_more.js', 'w', encoding='utf-8') as f:
    f.write('// Built by tools/bake_local_more.py from data/nearby_extra.json: do not edit by hand. The rows are laid out as in js/local.js.\n')
    f.write('export const ADD = [\n' + ',\n'.join(map(js, D['add'])) + '\n];\n')
    for a, b in (('CHANGE', 'change'), ('HIDE', 'hide'), ('PICKS', 'picks')):
        f.write(f'export const {a} = {js(D[b])};\n')
    f.write(f'export const LAND = "{base64.b64encode(land).decode()}";\n')
print(len(D['add']), 'sights added,', os.path.getsize(f'{ROOT}/js/local_more.js'), 'bytes')
