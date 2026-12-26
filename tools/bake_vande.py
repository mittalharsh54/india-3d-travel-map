#!/usr/bin/env python3
"""Adds the Vande Bharat trains to assets/trains.json. Run it after tools/bake_trains.py:   python3 tools/bake_vande.py

data/vande_bharat.json holds the travel times from end to end in Wikipedia's table of services (CC BY-SA 4.0), read in
December 2026. Written as 'vb': [hub, hub, minutes], for the services whose two ends are both main stations of the planner.
The stops between the ends are not in the table, so a journey to one of them still uses the older timetable."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = json.load(open(f'{ROOT}/assets/trains.json', encoding='utf-8')); V = json.load(open(f'{ROOT}/data/vande_bharat.json', encoding='utf-8'))
hub = {s[1] or s[0]: i for i, s in enumerate(T['st'])}
# a terminus that the planner counts as part of a bigger station of the same city
SAME = dict(BCT='Mumbai', CSTM='Mumbai', HBJ='BPL', NZM='NDLS', ANVT='NDLS', DLI='NDLS', SBI='ADI', MS='MAS', KCG='SC', YPR='SBC', BNC='SBC', SMVB='SBC', MAQ='MAJN', GTNR='LKO', DGHR='JSME', BSBS='BSB', PPTA='PNBE', AJNI='NGP')
best = {}; left = []
for a, b, m, name in V['trains']:
    i, j = (hub.get(SAME.get(x, x)) for x in (a, b))
    if i is None or j is None or i == j: left.append(name); continue
    k = (max(i, j), min(i, j)); best[k] = min(best.get(k, 9999), m)
T['vb'] = [[i, j, m] for (i, j), m in sorted(best.items())]
json.dump(T, open(f'{ROOT}/assets/trains.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(T['vb']), 'pairs of stations; left out, an end is not a main station of the planner:', ', '.join(left) or 'none')
