#!/usr/bin/env python3
"""Turns photographed surfaces (Poly Haven, CC0) into the two small pictures js/kit.js lays on walls, floors, soil and rock.
usage: bake_surfaces.py <name> <colour picture> <height picture> [relief] [flatten 0..1]
assets/tex/<name>-c-<px>.webp  the colour divided by its own average: square root of (ratio / 2.5)
assets/tex/<name>-n-<px>.webp  slope across, slope up, height"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
name, col, disp = sys.argv[1:4]; relief = float(sys.argv[4]) if len(sys.argv) > 4 else .22; flat = float(sys.argv[5]) if len(sys.argv) > 5 else .8
def load(f):
    im = Image.open(f); a = np.asarray(im).astype(np.float64); return a / (65535 if a.max() > 255 else 255)
def size(a, px): return np.stack([np.asarray(Image.fromarray(a[..., i].astype(np.float32), 'F').resize((px, px), Image.LANCZOS)) for i in range(a.shape[2])], -1)
C, H = load(col)[..., :3], load(disp); H = H if H.ndim == 2 else H[..., 0]
for px in (1024, 512):
    c = size(C, px); c = np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4); h = size(H[..., None], px)[..., 0]
    lum = c @ np.array([.2126, .7152, .0722]); low = gaussian_filter(lum, px / 9, mode='wrap')   # large light and dark patches would show the tiling
    r = lum / (low ** flat * lum.mean() ** (1 - flat)); r /= r.mean(); tint = c / np.maximum(lum, 1e-4)[..., None]; tint /= tint.reshape(-1, 3).mean(0); tint = np.clip(tint, .6, 1.6) ** .6
    q = np.sqrt(np.clip(r[..., None] * tint / 2.5, 0, 1)); Image.fromarray((q * 255 + .5).astype(np.uint8)).save(f'assets/tex/{name}-c-{px}.webp', quality=62 if px > 600 else 58, method=6)
    h = h - gaussian_filter(h, px / 7, mode='wrap'); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)); s = np.sqrt((gx ** 2 + gy ** 2).mean()); lo, hi = np.percentile(h, [2, 98])
    n = np.stack([np.clip(-gx / s * relief, -1, 1) * .5 + .5, np.clip(-gy / s * relief, -1, 1) * .5 + .5, np.clip((h - lo) / (hi - lo), 0, 1)], -1); Image.fromarray((n * 255 + .5).astype(np.uint8)).save(f'assets/tex/{name}-n-{px}.webp', quality=62 if px > 600 else 58, method=6)
