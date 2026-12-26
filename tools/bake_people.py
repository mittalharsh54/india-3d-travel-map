#!/usr/bin/env python3
"""Bakes the visitors of the walk-throughs into assets/people.json (light versions, movement) and assets/people_near.json (full detail).

  python3 -I tools/read_people.py LIBRARY WORK        (once: reads the figures and movements out of the FBX files; needs bpy)
  python3 -I tools/bake_people.py LIBRARY WORK assets/people [--pics] [name ...]

The figures, their pictures and the recorded movements come from the Microsoft Rocketbox avatar library (MIT licence, see README).
Made here: everyday Indian clothing (saris, dupattas, turbans, fall simulated on the figure), new combinations of figures, skin tones,
garments that can be dyed in any colour, relaxed hands, light versions for the distance. Needs bpy, numpy, scipy, pillow, trimesh, embreex.
"""
import sys, json, base64, io, math, time, glob
import numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter
from PIL import Image
FLAGS = [a for a in sys.argv if a.startswith('--')]; ARG = [a for a in sys.argv[1:] if not a.startswith('--')]; A_ = ARG[0].rstrip('/') + '/'; X = ARG[1].rstrip('/') + '/'; OUT = ARG[2]; ONLY = ARG[3:]; rng = np.random.default_rng(7)

# ---------------------------------------------------------------- meshes and cloth
class M:
    """v positions, f triangles, w bone weights, c colour (0..1), r region (0 painted as it is, 1 face picture, 2 top, 3 lower, 4 accent), t cloth coordinates in metres"""
    def __init__(s, v, f, w, c=(1, 1, 1), r=0, t=None):
        s.v, s.f, s.w = np.asarray(v, float), np.asarray(f, int).reshape(-1, 3), np.asarray(w, float); n = len(s.v)
        s.c = np.broadcast_to(np.asarray(c, float), (n, 3)).copy(); s.r = r; s.t = np.zeros((n, 2)) if t is None else np.asarray(t, float); s.n = None
    def compact(s):
        u, i = np.unique(s.f, return_inverse=True); s.f = i.reshape(-1, 3)
        for a in ('v', 'w', 'c', 't') + (('n',) if s.n is not None else ()): setattr(s, a, getattr(s, a)[u])
        return s
    def normals(s): s.n = vnormals(s.v, s.f); return s
def vnormals(v, f):
    q, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.ravel(); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros((len(q), 3))
    for k in range(3): np.add.at(n, inv[f[:, k]], a)
    return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))[inv]
def neighbours(n, f):
    from scipy.sparse import coo_matrix
    i = np.concatenate([f[:, 0], f[:, 1], f[:, 2], f[:, 1], f[:, 2], f[:, 0]]); j = np.concatenate([f[:, 1], f[:, 2], f[:, 0], f[:, 0], f[:, 1], f[:, 2]]); a = coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr(); a.data[:] = 1
    from scipy.sparse import diags
    return diags(1 / np.maximum(np.asarray(a.sum(1)).ravel(), 1)) @ a
def smooth(x, A, k, l=.5):
    for _ in range(k): x = x + l * (A @ x - x)
    return x
def grid(ny, nx, wrap):
    f = []
    for y in range(ny - 1):
        for x in range(nx if wrap else nx - 1): a, b = y * nx + x, y * nx + (x + 1) % nx; f += [[a, a + nx, b], [b, a + nx, b + nx]]
    return np.array(f)
def tm(v, f): return trimesh.Trimesh(v, f, process=False)
def caster(v, f): return trimesh.ray.ray_pyembree.RayMeshIntersector(tm(v, f))
def hits(rc, o, d):
    i, r, p = rc.intersects_id(o, d, multiple_hits=False, return_locations=True); return np.asarray(i), np.asarray(r), np.asarray(p)
def surface(ms, per=2.5e4):
    """points and outward normals sampled over meshes, with the weights there: what cloth rests on"""
    P, N, W = [], [], []
    for m in ms:
        a = np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]]); A = np.linalg.norm(a, axis=1) / 2; k = max(1, int(A.sum() * per)); i = rng.choice(len(A), k, p=A / A.sum()); u = rng.random((k, 2)); q = u.sum(1) > 1; u[q] = 1 - u[q]; b = np.c_[1 - u.sum(1), u]; n = vnormals(m.v, m.f)
        P.append((m.v[m.f[i]] * b[..., None]).sum(1)); N.append((n[m.f[i]] * b[..., None]).sum(1)); W.append((m.w[m.f[i]] * b[..., None]).sum(1))
    P, N, W = np.vstack(P), np.vstack(N), np.vstack(W); return P, N / np.linalg.norm(N, axis=1, keepdims=True), W, cKDTree(P)
def weights_at(S, v, k=24):
    d, i = S[3].query(v, k); q = 1 / (d + .012) ** 2; return (S[2][i] * q[..., None]).sum(1) / q.sum(1)[:, None]
def cloth(x, ny, nx, S, pin, rest=None, off=.007, steps=260, bend=.25, wrap=False, g=9.8, damp=.965):
    """a sheet of cloth falls on a body: Verlet steps, lengths kept, pushed out of the body"""
    X = np.arange(ny * nx).reshape(ny, nx); E = [(X[1:], X[:-1], 1.), (X[:, 1:], X[:, :-1], 1.), (X[1:, 1:], X[:-1, :-1], .5), (X[1:, :-1], X[:-1, 1:], .5), (X[2:], X[:-2], bend), (X[:, 2:], X[:, :-2], bend)]
    if wrap: R = np.roll(X, -1, 1); E = [(X[1:], X[:-1], 1.), (R, X, 1.), (R[1:], X[:-1], .5), (X[1:], R[:-1], .5), (X[2:], X[:-2], bend), (np.roll(X, -2, 1), X, bend)]
    r = x if rest is None else rest; i = np.concatenate([a.ravel() for a, _, _ in E]); j = np.concatenate([b.ravel() for _, b, _ in E]); k = np.concatenate([np.full(a.size, s) for a, _, s in E]); L = np.linalg.norm(r[i] - r[j], axis=1); m = np.ones(len(x)); m[pin] = 0; o = x.copy(); x0 = x.copy(); cnt = np.zeros(len(x)); np.add.at(cnt, i, k); np.add.at(cnt, j, k); dt = 1 / 60
    for s in range(steps):
        v = (x - o) * damp; o = x.copy(); x = x + (v + np.array([0, -g * dt * dt, 0])) * m[:, None]
        for _ in range(10):
            d = x[i] - x[j]; l = np.linalg.norm(d, axis=1); q = (d * ((l - L) / np.maximum(l, 1e-9) * k / np.maximum(m[i] + m[j], 1e-9))[:, None]); dx = np.zeros_like(x); np.add.at(dx, i, -q); np.add.at(dx, j, q); x = x + dx * m[:, None] / np.maximum(cnt, 1)[:, None] * 1.6
        dd, q = S[3].query(x, 6); n = S[1][q].mean(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); p = S[0][q].mean(1); h = ((x - p) * n).sum(1); push = np.where((h < off) & (h > -.09), off - h, 0) * m; x = x + n * push[:, None]; o = np.where(push[:, None] > 0, o * .4 + (x) * .6, o); x[pin] = x0[pin]
    return x
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
# ---------------------------------------------------------------- the people of the library
B = ['hips', 'spine', 'chest', 'neck', 'head', 'claL', 'armL', 'foreL', 'handL', 'claR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']; BI = {b: i for i, b in enumerate(B)}
PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17]
RB = ['Pelvis', 'Spine', 'Spine2', 'Neck', 'Head'] + [f'{s} {n}' for s in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand')] + [f'{s} {n}' for s in 'LR' for n in ('Thigh', 'Calf', 'Foot')]; RB = ['Bip01 ' + b for b in RB]
_z = {}
def npz(n):
    if n not in _z: _z[n] = {k: v for k, v in np.load(X + n + '.npz').items()}; _z[n]['names'] = np.array([str(b).replace('Bip02', 'Bip01') for b in _z[n]['names']])
    return _z[n]
def rest_of(n):
    """a figure in its rest pose with relaxed fingers and the ghost of a smile, its weights gathered on the 19 bones"""
    z = npz(n); N = [str(x) for x in z['names']]; ix = {b: i for i, b in enumerate(N)}; v, w, R, J = z['v'].copy(), z['w'].astype(float), z['R'], z['J']; w /= w.sum(1, keepdims=True); a = npz(('f' if n[0] == 'F' else 'm') + '_idle_neutral_01'); an = {str(b): i for i, b in enumerate(a['names'])}; A = a['R'][0]; D_ = np.zeros_like(v)
    for s in 'LR':
        h = f'Bip01 {s} Hand'
        for f in range(5):
            G = np.eye(3), np.zeros(3); po = R[ix[h]] @ A[an[h]].T
            for e, q in enumerate(('', '1', '2')):
                b = f'Bip01 {s} Finger{f}{q}'; i = ix[b]; S_ = po @ A[an[b]] @ R[i].T; p = G[0] @ J[i] + G[1]; G = S_, p - S_ @ J[i]; D_ += w[:, i:i + 1] * (v @ G[0].T + G[1] - v)
    v = v + D_
    for b, d in (('LMouthCorner', (.003, .0052, -.0015)), ('RMouthCorner', (-.003, .0052, -.0015)), ('LCheek', (.001, .0024, .001)), ('RCheek', (-.001, .0024, .001)), ('LEyeBlinkTop', (0, -.0006, 0)), ('REyeBlinkTop', (0, -.0006, 0))): v = v + w[:, ix['Bip01 ' + b]][:, None] * np.array(d)
    W = np.zeros((len(v), 19)); par = {'Spine1': (1, 2)}
    for i, b in enumerate(N):
        q = b[6:]
        if b in RB: W[:, RB.index(b)] += w[:, i]
        elif q == 'Spine1': W[:, 1] += w[:, i] * .5; W[:, 2] += w[:, i] * .5
        elif 'Finger' in q: W[:, 8 if q[0] == 'L' else 12] += w[:, i]
        elif 'Toe' in q: W[:, 15 if q[0] == 'L' else 18] += w[:, i]
        else: W[:, 4] += w[:, i]
    I = [ix[b] for b in RB]; return dict(v=v, w=W, J=J[I], R=R[I], f=z['f'], uv=z['uv'], mat=z['mat'])
def tga(n, k):
    g = sorted(glob.glob(f'{A_}{n}/*{k}_color.tga')); return np.asarray(Image.open(g[0]).convert('RGBA'), 'f4') / 255 if g else None
def hsv(a): mx, mn = a.max(-1), a.min(-1); d = np.maximum(mx - mn, 1e-6); r, g, b = a[..., 0], a[..., 1], a[..., 2]; h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6; return h, (mx - mn) / np.maximum(mx, 1e-6), mx
def band(x, a, b, s): return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x)
def skinness(a, dark=False): h, s, v = hsv(a); h = (h + .5) % 1 - .5; return band(h, .005, .115, .012) * band(s, .22, .80, .05) * (smoothstep(.05, .12, v) if dark else smoothstep(.17, .3, v))
def size(a, w, h): return np.stack([np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(a.shape[-1])], -1).clip(0, 1)
AW, AH = 2048, 1024; CELLS = {0: (0, 0, 1024, 1024), 1: (1024, 0, 768, 768), 2: (1024, 768, 768, 256), 3: (1792, 0, 256, 1024)}   # body, head, hair strands, woven cloth
HEADROOM = .55
def in_boxes(u, v, L):
    m = np.zeros(np.shape(u), bool)
    for x0, y0, x1, y1 in L: m |= (u >= x0) & (u <= x1) & (v >= y0) & (v <= y1)
    return m
def both(x0, y0, x1, y1): return [(x0, y0, x1, y1), (1 - x1, y0, 1 - x0, y1)]
# where on the body picture each garment lies: slot -> boxes (0 upper, 1 lower, 2 third colour), and what in them keeps its own colour
WOMAN = {0: [(.335, 0, .667, 1)] + both(0, .36, .34, .625), 1: both(0, .63, .333, 1)}
DRESS = {
    'Female_Adult_06': (WOMAN, None), 'Female_Child_02': ({0: [(.33, 0, .67, 1)] + both(0, .36, .39, .637), 1: both(0, .638, .328, 1)}, None),
    'Female_Adult_05': ({0: [(.29, 0, .71, .78)] + both(0, .26, .3, .535)}, lambda h, s, v: 1 - band((h + .5) % 1 - .5, -.06, .07, .02) * smoothstep(.1, .16, s)),
    'Female_Adult_09': ({0: [(.29, 0, .71, .93)] + both(0, .27, .3, .545), 1: both(0, .55, .295, 1)}, lambda h, s, v: smoothstep(.55, .63, v)),
    'Female_Adult_08': ({0: [(.33, 0, .67, .765)]}, None), 'Business_Female_01': ({0: []}, None),
    'Female_Adult_02': ({0: [(.335, 0, .665, .77)] + both(.055, .28, .34, .51)}, lambda h, s, v: band(h, .5, .72, .03) * smoothstep(.035, .06, s)),
    'Male_Adult_15': ({1: both(0, 0, .34, .445), 0: [(.341, 0, .659, 1)] + both(0, .445, .34, .835)}, None),
    'Male_Adult_08': ({1: both(0, 0, .295, .4415), 0: [(.296, 0, .704, .845), (.36, .845, .64, .99)] + both(0, .442, .295, .7295)}, lambda h, s, v: smoothstep(.36, .28, v)),
    'Male_Adult_14': ({1: both(0, 0, .3, .436), 0: [(.281, .1, .719, .9)] + both(0, .4365, .28, .838)}, lambda h, s, v: smoothstep(.3, .4, s) * smoothstep(.5, .4, v)),
    'Male_Adult_01': ({1: both(0, 0, .3, .245), 0: [(.3, 0, .7, .9)] + both(0, .43, .3, .585)}, None),
    'Male_Adult_07': ({0: [(.29, 0, .71, .8)] + both(0, .43, .3, .83)}, lambda h, s, v: smoothstep(.28, .4, s)),
    'Female_Child_01': ({0: [(.33, .06, .67, .735)]}, None),
    'Male_Child_01': ({0: [(.32, 0, .69, .855)] + both(0, .43, .31, .835)}, None),
    'Male_Child_02': ({0: [(.3, 0, .7, .83), (.42, .83, .58, .95)] + both(0, .43, .3, .575), 1: both(0, 0, .3, .23)}, None)}
SCARF = {'Female_Adult_06': lambda h, s, v: smoothstep(.26, .18, s) * smoothstep(.25, .35, v), 'Female_Child_02': lambda h, s, v: np.maximum(smoothstep(.80, .84, h), smoothstep(.025, .01, h)) * smoothstep(.3, .4, s)}
def boxes_mask(shape, L): V, U = np.mgrid[0:shape[0], 0:shape[1]]; return in_boxes((U + .5) / shape[1], (V + .5) / shape[0], L)
def dyed(rgb, m, soft=None):
    """a garment as light and shade only, so that any colour can be laid on it"""
    y = lin_(rgb) @ np.array([.2126, .7152, .0722]); mean = np.median(y[m > .6]); q = (y / max(mean, 1e-4)); q = 1 + (q - 1) * min(1.15, max(.75, .55 / max(.2, q[m > .6].std() * 3))); return srgb(np.clip(q * HEADROOM, 0, 1))[..., None].repeat(3, -1)
def lin_(c): return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
DARK = [False]
def toned(rgb, tone, w, strength=.88):
    """skin brought to another tone, its own light, shade and blush kept"""
    k = skinness(rgb, DARK[0]); l = lin_(rgb); mean = np.array([np.median(l[..., i][(k > .8) & w]) for i in range(3)]); g = (lin(tone) / mean) ** strength; k = gaussian_filter(k, 2.5) * w; return srgb(np.clip(l * (1 + (g - 1) * k[..., None]), 0, 1)), k
def pictures(body, head, tone, hair=None, blonde=False, cloth=None, flat=None, bindi=None):
    """one picture for a person: body, head, strands of hair, woven cloth; the fourth channel says what a dye may colour (0) or how solid a strand is"""
    out = np.zeros((AH, AW, 4), 'f4'); out[..., 3] = 1; slots, keep = DRESS[body]
    a = tga(body, 'body'); rgb = size(a[..., :3], 1024, 1024); m = np.zeros((1024, 1024), 'f4'); allb = [b for L in slots.values() for b in L]; h, s, v = hsv(rgb)
    rgb2, _ = toned(rgb, tone, ~boxes_mask(m.shape, allb))
    for sl, L in slots.items():
        q = boxes_mask(m.shape, L).astype('f4'); q *= 1 if keep is None or sl == 1 else 1 - np.clip(keep(h, s, v), 0, 1)
        if flat and sl == 0:
            rgb = rgb.copy(); q0 = rgb.copy()
            for y0, y1, x0, x1, ys in flat: src = q0[ys:ys + y1 - y0, x0:x1]; f = np.minimum(1, np.minimum.reduce(np.meshgrid(*[np.minimum(np.arange(n), np.arange(n)[::-1]) / 16 for n in (y1 - y0, x1 - x0)], indexing='ij')))[..., None]; rgb[y0:y1, x0:x1] = rgb[y0:y1, x0:x1] * (1 - f) + src * f
        rgb2 = np.where(q[..., None] > 0, rgb2 * (1 - q[..., None]) + dyed(rgb, q) * q[..., None], rgb2); m = np.maximum(m, q)
    out[:1024, :1024, :3] = rgb2; out[:1024, :1024, 3] = 1 - m
    a = tga(head, 'head'); rgb = size(a[..., :3], 768, 768); V, U = np.mgrid[0:768, 0:768] / 768.; tile = in_boxes(U, V, [(0, .6, .355, 1)]) if head not in SCARF else in_boxes(U, V, [(0, .62, .11, 1), (0, .8, .355, 1)]); h, s, v = hsv(rgb); m = np.zeros((768, 768), 'f4')
    if head in SCARF: m = (SCARF[head](h, s, v) * ~tile).astype('f4')
    rgb2, k = toned(rgb, tone, ~tile & (m < .5))
    if blonde: e = smoothstep(1.02, .93, np.hypot((U - .5) / .235, (V - .365) / .2)); e = np.maximum(e, smoothstep(.40, .44, V) * smoothstep(.9, .8, V) * ((U < .62) | (V < .62))); hr = 1 - e; y = lin_(rgb) @ np.array([.3, .5, .2]); k = k * e; rgb2 = rgb2 * e[..., None] + srgb(y[..., None] * np.array([.10, .072, .055]) * 1.6) * hr[..., None]; rgb2 = np.where(tile[..., None], rgb, rgb2)
    else: d = (1 - np.clip(k * 1.3, 0, 1)) * ~tile * (m < .5) * smoothstep(.7, .5, v); rgb2 = rgb2 * (1 - d[..., None] * (1 - np.array(hair if hair else (.85, .78, .73))))
    e = in_boxes(U, V, [(.19, .84, .35, 1)]) & (v < .72) & (s < .5); g = rgb2.mean(-1, keepdims=True); rgb2 = np.where(e[..., None], g * np.array([.72, .5, .36]), rgb2)          # brown eyes
    if body[0] == 'F' and 'Child' not in head:
        hh = (h + .5) % 1 - .5; lip = smoothstep(1, .55, np.hypot((U - .5) / .075, (V - (bindi or (0, .40))[1]) / .035)); l = lin_(rgb2); red = smoothstep(.0, .05, (rgb[..., 0] - rgb[..., 1]) - np.median((rgb[..., 0] - rgb[..., 1])[(np.abs(U - .5) < .12) & (np.abs(V - .46) < .02)])); rgb2 = srgb(np.clip(l * (1 + (np.array([1.06, .74, .77]) - 1) * (lip * red)[..., None]), 0, 1))
        for sx in (-1, 1): b = np.exp(-(((U - .5 - sx * .11) / .05) ** 2 + ((V - .36) / .035) ** 2)); rgb2 = rgb2 * (1 + b[..., None] * np.array([.05, -.035, -.02]) * k[..., None])
        if bindi and bindi[0]: d = np.hypot(U - .5, V - bindi[0]); f = smoothstep(.0085, .0065, d)[..., None]; rgb2 = rgb2 * (1 - f) + np.array([.52, .03, .07]) * f
    if head in SCARF: rgb2 = rgb2 * (1 - m[..., None]) + dyed(rgb, m) * m[..., None]
    out[:768, 1024:1792, :3] = rgb2; out[:768, 1024:1792, 3] = 1 - m
    a = tga(head, 'opacity')
    if a is not None:
        c, al = a[..., :3], a[..., 3]; c = c * al[..., None]; w = al.copy(); acc = np.zeros_like(c); W_ = np.zeros_like(w)
        for sg in (0, 3, 12, 40): f = 1. if sg == 40 else 1.; b = gaussian_filter(c, (sg, sg, 0)) if sg else c; bw = gaussian_filter(w, sg) if sg else w; t = (W_ < .05)[..., None]; acc = np.where(t & (bw[..., None] > .02), b / np.maximum(bw, 1e-4)[..., None], acc); W_ = np.where(t[..., 0], np.maximum(W_, bw), W_)
        if head not in SCARF: acc = acc * np.array(hair if hair else (.85, .78, .73))
        else: acc = np.where((np.arange(acc.shape[1]) / acc.shape[1] < .64)[None, :, None], .62, acc)
        out[768:1024, 1024:1792, :3] = size(acc.astype('f4'), 768, 256); out[768:1024, 1024:1792, 3] = np.clip(size(al[..., None], 768, 256)[..., 0] * 1.25, 0, 1)
    if cloth: out[:, 1792:, :3], out[:, 1792:, 3] = cloth()
    return out
# ---------------------------------------------------------------- woven cloth: across the width, along the length
def weave_(shape, seed): r = np.random.default_rng(seed); n = r.normal(size=shape); return 1 + .05 * gaussian_filter(n, (6, .6)) * 3 + .05 * gaussian_filter(n[::-1], (.6, 5)) * 3
def sari_cloth(kind=0):
    H, W = 1024, 256; V, U = np.mgrid[0:H, 0:W]; u = (U + .5) / W; v = (V + .5) / H; g = weave_((H, W), 3 + kind); ed = np.minimum(u, 1 - u); X, Y = u * .5, v * 2.4                                                              # metres
    gold = np.zeros((H, W)); bw = .085 if kind == 0 else .05
    gold = np.maximum(gold, band(ed, .012, bw, .004) * (.55 + .45 * (np.abs(((Y / .022) % 1) - .5) * 2 + np.abs((ed / bw) * 2 - 1) < 1.))); gold = np.maximum(gold, band(ed, bw + .012, bw + .02, .002))
    end = smoothstep(.835, .84, v); bands = (np.abs(((Y / .055) % 1) - .5) < .3) * (.45 + .55 * (np.abs(((X / .022) % 1) - .5) * 2 + np.abs((((Y / .055) % 1) - .5) / .3) < 1.05)); gold = np.maximum(gold, end * bands * (ed > bw))
    a = X / .05; b = Y / .075; row = np.floor(b); q = np.hypot(((a + .5 * (row % 2)) % 1 - .5) * .05, ((b % 1) - .5) * .075 * .75); mot = (1 - smoothstep(.0052, .0068, q)) * (1 - .8 * (1 - smoothstep(.0016, .0026, q))) * (ed > bw + .04) * (1 - end); gold = np.clip(np.maximum(gold, mot * (.85 if kind == 0 else 0)), 0, 1)
    gold = gaussian_filter(gold, .5); gc = np.array([.74, .55, .24]) * (g * (1 + .25 * np.sin(V * 1.9)))[..., None]; base = srgb(np.clip(HEADROOM * g, 0, 1))[..., None].repeat(3, -1); return base * (1 - gold[..., None]) + np.clip(gc, 0, 1) * gold[..., None], gold
# ---------------------------------------------------------------- a dressed person
class Person:
    def __init__(s, name, o):
        s.name, s.o = name, o; b = rest_of(o['body']); hd = o.get('head', o['body']); h = b if hd == o['body'] else rest_of(hd); bs = o.get('grow', 1); b['v'] *= np.array([bs * o.get('wide', 1), bs, bs * o.get('wide', 1)]); b['J'] *= bs; s.J, s.R = b['J'].copy(), b['R'].copy(); d = s.J[3] - h['J'][3]; sc = o.get('scale', 1); s.parts = []; s.slots = DRESS[o['body']][0]
        if h is not b: d = d + np.array(o.get('nudge', (0, 0, 0))); s.J[4] = h['J'][4] + d; s.R[4] = h['R'][4]; s.R[3] = h['R'][3]
        s.H = 0; whole = []
        for m, src, off in ((0, b, np.zeros(3)), (1, h, d), (2, h, d)):
            k = src['mat'] == m
            if not k.any(): continue
            f = src['f'][k]; uv = src['uv'][k]; c = uv.mean(1); cu, cv = c[:, 0] % 1, 1 - c[:, 1] % 1; ok = np.ones(len(f), bool)
            if m == 1: ok &= ~in_boxes(cu, cv, [(0, .62, .11 if hd in SCARF else .185, 1)]) & ~in_boxes(cu, cv, [(0, .8, .185, 1)])                                                 # the inside of the mouth is never seen
            if m == 1 and o.get('nocap'): ok &= ~in_boxes(cu, cv, [(.1, .625, 1, 1)]) | in_boxes(cu, cv, [(.18, .84, .36, 1)])
            if m == 2 and hd == 'Female_Adult_06' and o.get('nofringe'): ok &= cu > .64
            f, uv, cu, cv = f[ok], uv[ok], cu[ok], cv[ok]; sl = np.zeros(len(f), int); kd = np.full(len(f), 1 if m == 2 else 0)
            if m == 0:
                for q, L in s.slots.items(): sl[in_boxes(cu, cv, L)] = q
            if m == 1 and hd in SCARF: sl[:] = 2
            if m == 2 and hd == 'Female_Adult_06': kd[cu < .64] = 2; sl[:] = 2
            x0, y0, w, hh = CELLS[m]; U = np.stack([(x0 + np.clip(uv[..., 0] % 1.00001, .001, .999) * w) / AW, (y0 + (1 - np.clip(uv[..., 1] % 1.00001, .001, .999)) * hh) / AH], -1); s.soup(('body', 'head', 'strands')[m], (src['v'] + off), f, src['w'], U, sl, kd)
        if o.get('cinch'):
            for p in s.parts:
                if p.name == 'body': arm = p.w[:, 5:13].sum(1); q = 1 - o['cinch'] * np.exp(-((p.v[:, 1] - s.J[1][1] - .03) / .085) ** 2) * (1 - arm); p.v[:, [0, 2]] = (p.v[:, [0, 2]] - [0, s.J[1][2]]) * q[:, None] + [0, s.J[1][2]]
        if h is not b and o['body'][0] == 'F':
            c = rest_of('Female_Adult_11'); q = c['mat'] == 1; f, uv = c['f'][q], c['uv'][q]; t_ = tga('Female_Adult_11', 'head'); m_ = uv.mean(1); px = t_[(np.clip(1 - m_[:, 1] % 1, 0, .999) * t_.shape[0]).astype(int), (np.clip(m_[:, 0] % 1, 0, .999) * t_.shape[1]).astype(int), :3]; f = f[(px.max(1) > .2) & (c['v'][f][..., 1].max(1) < c['J'][3][1] + .055)]; n = vnormals(c['v'], c['f'][q]); v = c['v'] - n * .004 + s.J[3] - c['J'][3]; w_ = c['w'].copy(); U = np.tile([(1024 + .5 * 768) / AW, .47 * 768 / AH], (len(f), 3, 1)); s.soup('skin', v, f, w_, U, np.zeros(len(f), int), np.zeros(len(f), int))
        for p in s.parts: p.v *= sc
        s.J *= sc; allv = np.vstack([p.v for p in s.parts]); y0 = allv[:, 1].min(); s.J[:, 1] -= y0
        for p in s.parts: p.v[:, 1] -= y0
        s.H = max(p.v[:, 1].max() for p in s.parts); s.k = s.H / 1.62; solid = [p for p in s.parts if p.name != 'strands']; s.v = np.vstack([p.v for p in solid]); s.f = np.vstack([p.f + q for p, q in zip(solid, np.cumsum([0] + [len(p.v) for p in solid[:-1]]))]); s.w = np.vstack([p.w for p in solid]); J = s.J; a = np.full(len(s.v), -1.)
        for q in (5, 9):
            for i, (p0, p1) in enumerate(((J[q + 1], J[q + 2]), (J[q + 2], J[q + 3]))): d = p1 - p0; u = ((s.v - p0) @ d) / (d @ d); k = (s.w[:, q + 1:q + 4].sum(1) > .3) & (s.v[:, 0] * (1 if q == 5 else -1) > 0); a = np.where(k & (u > (0 if i else -.3)), np.maximum(a, i + np.clip(u, 0 if i else -.3, 1.6)), a)
        s.arm = a; s.body = M(s.v, s.f, s.w)
    def soup(s, name, v, f, w, U, slot, kind):
        """corners that share a place but not a point of the picture are doubled"""
        key = np.concatenate([f[..., None], np.round(U * 16384), slot[:, None, None].repeat(3, 1), kind[:, None, None].repeat(3, 1)], -1).reshape(-1, 5); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); i = f.ravel()[first]; m = M(v[i], inv.reshape(-1, 3), w[i], t=U.reshape(-1, 2)[first]); m.slot = slot.repeat(3)[first]; m.kind = kind.repeat(3)[first]; n = vnormals(v, f); m.n = n[i]; q = m.kind == 1; e = m.v - s.J[4] - [0, .06, 0] if len(s.J) > 4 else m.v; m.n[q] = (e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-6))[q]; z = np.linalg.norm(m.n, axis=1) < .5; m.n[z] = [0, 1, 0]; m.name = name; s.parts.append(m); return m
    def add(s, m, name=''): m.name = name; s.parts.append(m); return m
    def hull(s, y, th, cz):
        """how wide a skirt must be at each height to clear hips and legs: the convex outline of the body there"""
        out = np.zeros((len(y), th.shape[-1])); v = s.v[s.arm < -.29]
        for i, h in enumerate(y):
            p = v[np.abs(v[:, 1] - h) < .035]; p = p if len(p) > 8 else v[np.abs(v[:, 1] - h) < .09]; dirs = np.stack([np.sin(th), np.cos(th)], -1); sup = (np.c_[p[:, 0], p[:, 2] - cz] @ dirs.T).max(0); rr = np.full(len(th), 9.)
            for a in range(len(th)): c = dirs @ dirs[a]; k = c > .1; rr[a] = (sup[k] / c[k]).min()
            out[i] = rr
        return out
    def skirt(s, y0, y1, flare, nth, fold, cz, pleat, ny, slot=0, belt=False):
        th = np.linspace(-math.pi, math.pi, nth, endpoint=False); y = np.linspace(y0, y1, ny); Y, TH = np.meshgrid(y, th, indexing='ij'); R = gaussian_filter(s.hull(y, th, cz), (1, 1.2), mode=('nearest', 'wrap')); u = (y0 - Y) / (y0 - y1); hip = np.argmax(R.mean(1)[:ny // 2]); R[hip:] = np.maximum(R[hip:], R[hip] * (1 - .16 * smoothstep(0, .8, (Y[hip] - Y[hip:]) / (y0 - y1)) * 1.0)); G = R + .007 + flare * u ** 1.3; ph = rng.random(4) * 6.28
        G += fold * smoothstep(.12, .9, u) * (np.sin(TH * 7 + ph[0] + u * .8) + .7 * np.sin(TH * 11 + ph[1] - u * .6) + .5 * np.sin(TH * 17 + ph[2])); k = np.exp(-((TH - .05) / .40) ** 4) * smoothstep(.0, .12, u); tri_ = np.abs(((TH / .16 + .2 * u) % 1) * 2 - 1); G += k * (pleat * (smoothstep(0, 1, tri_) - .4) + .010 + .014 * u)
        # a few long folds pull from the left knee up to the right hip, as when the cloth is wound
        G += .006 * smoothstep(.05, .3, u) * smoothstep(.95, .6, u) * (1 - k) * np.sin((TH * .9 + u * 2.6) * 7)
        v = np.stack([np.sin(TH) * G, Y, cz + np.cos(TH) * G], -1).reshape(-1, 3); q = s.arm < -.29; S = (s.v[q], None, s.w[q], cKDTree(s.v[q])); w = weights_at(S, v, 30); x = v[:, 0]; k = smoothstep(.12, 0, np.abs(x)) * .5
        for a, bb in ((13, 16), (14, 17), (15, 18)): L, Rr = w[:, a].copy(), w[:, bb].copy(); w[:, a] = L * (1 - k) + Rr * k; w[:, bb] = Rr * (1 - k) + L * k
        for a in (13, 16): w[:, a] += w[:, a + 1] * .45 + w[:, a + 2]; w[:, a + 1] *= .55; w[:, a + 2] = 0
        w[:, 6:13] = 0; w /= w.sum(1, keepdims=True); circ = 2 * math.pi * .2; n = 4; aa = (np.arange(nth) / nth * n) % 1; along = 1 - np.abs(aa * 2 - 1); hgt = np.clip((Y - y1) / .5 / 1.06, 0, 1); hgt = np.where(hgt < .16, hgt, .16 + np.abs(((hgt - .16) / .62) % 2 - 0) * .62 if False else .16 + (hgt - .16) * .74); T = np.stack([hgt, np.broadcast_to(along * .15 + .1, Y.shape)], -1).reshape(-1, 2)
        T[:, 0] = np.where(belt, np.maximum(T[:, 0], .015), T[:, 0]); m = M(v, grid(ny, nth, True), w, t=T); m.two = True; return s.cloth_part(m, slot, 'skirt')
    def cloth_part(s, m, slot, name): x0, y0, w, h = CELLS[3]; m.t = np.stack([(x0 + 1.5 + np.clip(m.t[:, 0], 0, 1) * (w - 3)) / AW, (y0 + 1.5 + np.clip(m.t[:, 1], 0, 1) * (h - 3)) / AH], -1); m.slot = np.full(len(m.v), slot); m.kind = np.zeros(len(m.v), int); return s.add(m, name)
    def drape(s, line, width, on, slot, nx=14, ny=70, off=.009, pins=(), mid=(), steps=200, name='drape', extra=1.02, flatstart=0):
        """a long cloth laid along a line of points, gathered across its width, let fall on what the person wears"""
        S = surface(on, 2.2e4); p = np.array(line, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))]; t = np.linspace(0, L[-1], ny)
        for i in range(flatstart): d, q = S[3].query(p[i, :3]); p[i, :3] = S[0][q] + S[1][q] * .012
        for i in range(len(p)): d, q = S[3].query(p[i, :3], 12); n = S[1][q].mean(0); h = ((p[i, :3] - S[0][q].mean(0)) @ n); p[i, :3] += n * max(0, off + .004 - h) * (h > -.1)
        c = np.stack([CubicSpline(L, p[:, i])(t) for i in range(3)], -1); wd = np.stack([np.interp(t, L, p[:, 3 + i]) for i in range(3)], -1); wd /= np.linalg.norm(wd, axis=1, keepdims=True); g = np.interp(t, L, p[:, 6]); tn = np.gradient(c, axis=0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); nn = np.cross(tn, wd); u = np.linspace(-.5, .5, nx)
        x = c[:, None] + wd[:, None] * (u[None, :, None] * width * g[:, None, None]) + nn[:, None] * (.016 * (1 - g)[:, None, None] * np.sin(np.arange(nx) * 2.1)[None, :, None]); T_, U = np.meshgrid(t, u, indexing='ij'); rest = np.stack([U * width, T_ * extra, 0 * U], -1).reshape(-1, 3); x = x.reshape(-1, 3); X_ = np.arange(ny * nx).reshape(ny, nx); pin = np.unique(np.concatenate([X_[int(round(np.interp(q, range(len(L)), L) / L[-1] * (ny - 1)))] for q in pins] + [X_[int(round(np.interp(q, range(len(L)), L) / L[-1] * (ny - 1)))][nx // 2 - 2:nx // 2 + 2] for q in mid])); d, q = S[3].query(x[pin], 10); fold = x[pin] * 0; n = S[1][q].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True); near_ = d[:, 0] < .09; x[pin] = np.where(near_[:, None], S[0][q].mean(1) + n * (off + .003 + .004 * (np.arange(len(pin)) % 2))[:, None], x[pin])
        d, q = S[3].query(x); h = ((x - S[0][q]) * S[1][q]).sum(1); x = x + S[1][q] * np.maximum(0, off - h)[:, None] * (h > -.12)[:, None]; x = cloth(x, ny, nx, S, pin, rest, off, steps); A = neighbours(len(x), grid(ny, nx, False)); x = smooth(x, A, 2, .4)
        for _ in range(4): d, q = S[3].query(x, 5); n = S[1][q].mean(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); h = ((x - S[0][q].mean(1)) * n).sum(1); x = x + n * (np.maximum(0, off - h) * (h > -.09))[:, None]
        w = weights_at(S, x, 40); w[:, [7, 8, 11, 12]] = 0; w /= w.sum(1, keepdims=True); m = M(x, grid(ny, nx, False), w, t=np.stack([U + .5, T_ / L[-1]], -1).reshape(-1, 2)); m.two = True; return s.cloth_part(m, slot, name)
    def drop(s, name, hide):
        """takes away what other clothes cover: hide is asked for every corner"""
        for p in s.parts:
            if p.name == name: k = ~hide(p)[p.f].all(1); p.f = p.f[k]; u, i = np.unique(p.f, return_inverse=True); p.f = i.reshape(-1, 3); [setattr(p, a, getattr(p, a)[u]) for a in ('v', 'w', 'c', 't', 'n', 'slot', 'kind')]
def pinned(p, name, slot, on, X_, ya, width, back_y, front):
    """a cloth pinned in neat pleats on the left shoulder. front 'wrap': from the back of the right hip round the waist and across the chest; 'fall': straight down in front"""
    k = p.k; J = p.J; cz = J[2][2] + .005; nx = 25; u = np.linspace(-.5, .5, nx); ms = [(m.v, m.f[~(m.w[:, [6, 7, 8, 10, 11, 12]].sum(1) > .75)[m.f].any(1) & ~(m.w[:, 4] > .3)[m.f].any(1)]) for m in on]; V = np.vstack([v for v, _ in ms]); F = np.vstack([f + o for (_, f), o in zip(ms, np.cumsum([0] + [len(v) for v, _ in ms[:-1]]))]); rc = caster(V, F); off = .009; rows = []; kinds = []
    def cast(o, d, far): i, r_, h = hits(rc, o + d * 1.0, -d); t = np.full(len(o), float(far)); t[r_] = np.linalg.norm(h - o[r_], axis=1); return t
    if front == 'wrap':
        for q in np.linspace(0, 1, 44):
            th0 = math.radians(np.interp(q, [0, .32, .62, 1], [-165, -88, -22, 24])); yc = np.interp(q, [0, .32, .62, 1], [J[1][1] - .035 * k, J[1][1] - .015 * k, J[1][1] + .13 * k, ya]); g = np.interp(q, [0, .32, .62, 1], [.20, .24, .36, .24]) * width / .5; tilt = np.interp(q, [0, .3, .62, 1], [0, 8, 42, 82]); a = math.radians(tilt); y = yc - u * g * math.cos(a) ; rr = .13 * k; th = th0 + u * g * math.sin(a) / rr
            if q == 1: y[:] = ya
            d = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); o = np.stack([0 * th, y, np.full(nx, cz)], -1); t = cast(o, d, .1); rows.append(o + d * (t + off)[:, None])
        x1 = rows[-1][:, 0].copy()
    else:
        x1 = X_ + u * .11 * k; ys = np.linspace(back_y + .03, ya, 34); o = np.stack([x1 * 0, x1 * 0, x1 * 0 + cz], -1); zr = np.zeros((34, nx)); xr = np.zeros((34, nx))
        for i, y in enumerate(ys): w = 1 + 1.0 * ((ya - y) / (ya - back_y)) ** .8; xr[i] = X_ + u * .11 * k * w; oo = np.stack([xr[i], np.full(nx, y), np.full(nx, cz)], -1); zr[i] = cast(oo, np.tile([0, 0, 1.], (nx, 1)), .06) + off
        zr = np.maximum.accumulate(zr[::-1], 0)[::-1]; rows = [np.stack([xr[i], np.full(nx, y), cz + zr[i]], -1) for i, y in enumerate(ys)]
    xs = X_ + u * .10 * k                                                                    # over the shoulder, gathered
    for i, a in enumerate(np.linspace(0, math.pi, 16)[1:-1]): m = smoothstep(0, .5, a / math.pi); x = x1 * (1 - m) + xs * m; d = np.tile([0, math.sin(a), math.cos(a)], (nx, 1)); o = np.stack([x, np.full(nx, ya), np.full(nx, cz)], -1); t = cast(o, d, np.nan); mid = np.nanmedian(t[nx // 2 - 5:nx // 2 + 6]); t = np.where(np.isnan(t), mid, np.clip(t, mid - .02, mid + .006 + .05 * np.maximum(0, .5 - np.arange(nx) / nx) * math.sin(a))); rows.append(o + d * (gaussian_filter(t, 2, mode='nearest') + off)[:, None])
    ys = np.linspace(ya, back_y, 40); zr = np.zeros((40, nx)); xr = zr.copy()
    for i, y in enumerate(ys): w = 1 + 1.5 * ((ya - y) / (ya - back_y)) ** .8; xr[i] = X_ - .025 * k * (w - 1) + u * .10 * k * w; oo = np.stack([xr[i], np.full(nx, y), np.full(nx, cz)], -1); zr[i] = cast(oo, np.tile([0, 0, -1.], (nx, 1)), .06) + off
    zr = np.maximum.accumulate(zr, 0); rows += [np.stack([xr[i], np.full(nx, y), cz - zr[i]], -1) for i, y in enumerate(ys)]
    x = np.array(rows); ny = len(x); g = grid(ny, nx, False); S = surface([M(v, f, m.w) for (v, f), m in zip(ms, on)], 2.2e4); q = x.reshape(-1, 3); A = neighbours(len(q), g); e = np.zeros((ny, nx), bool); e[[0, -1]] = True; e = e.ravel()
    for _ in range(14):
        z = smooth(q, A, 2, .5); z[e] = q[e]; q = z; d, i = S[3].query(q, 8); n = S[1][i].mean(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); h = ((q - S[0][i].mean(1)) * n).sum(1); q = q + n * (np.maximum(0, off - h) * (h > -.08))[:, None]
    n = vnormals(q, g); n *= np.sign((n * (q - [0, 0, cz]) * [1, 0, 1]).sum(1).mean()); x = q.reshape(ny, nx, 3); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(x[:, nx // 2], axis=0), axis=1))]; T_ = np.repeat((L / L[-1])[:, None], nx, 1); pl = np.cos(np.arange(nx) * math.pi / 2 * 1.0); rid = np.where(np.arange(nx) % 4 < 2, 1, -1) * 1.; wide = np.linalg.norm(x[:, -1] - x[:, 0], axis=1) / width; amp = .0045 * smoothstep(1.1, .35, wide) + .0015; q = q + n * (amp[:, None] * (rid + 1)[None]).reshape(-1, 1)
    w = weights_at(S, q, 40); w[:, [6, 7, 8, 10, 11, 12]] *= .15; w[:, 5] *= .6; w /= w.sum(1, keepdims=True); m = M(q, g, w, t=np.stack([np.tile(u + .5, (ny, 1)), T_], -1).reshape(-1, 2)); m.two = True; return p.cloth_part(m, slot, name)
def shoulder(p): J = p.J; k = p.k; return .112 * k, J[6][1] - .045 * k
def sari(p):
    J = p.J; k = p.k; cz = J[0][2] + .01; y0 = J[1][1] + .03 * k; X_, ya = shoulder(p); sk = p.skirt(y0, .018, .02, 128, .004, cz, .017, 22); pinned(p, 'pallu', 0, [sk] + [q for q in p.parts if q.name in ('body', 'head')], X_, ya, .5 * k, J[14][1] - .02 * k, 'wrap')
    def under(q): u, v = q.t[:, 0] * AW / 1024, q.t[:, 1]; return ((q.v[:, 1] < y0 - .05) & (q.v[:, 1] > .1) & (q.w[:, [6, 7, 8, 10, 11, 12]].sum(1) < .5)) | (in_boxes(u, v, both(0, .53, .33, 1)) & (q.v[:, 1] < y0))
    p.drop('body', under)
def dupatta(p): J = p.J; k = p.k; X_, ya = shoulder(p); pinned(p, 'dupatta', 2, [q for q in p.parts if q.name in ('body', 'head')], X_, ya, .44 * k, J[14][1] + .10 * k, 'fall')
def crown(p):
    """the head just above the brow: half its width, half its depth, its middle and the height of the eyes"""
    k = p.k; hd = next(q for q in p.parts if q.name == 'head'); cu, cv = (hd.t[:, 0] * AW - 1024) / 768, hd.t[:, 1] * AH / 768; ey = hd.v[in_boxes(cu, cv, [(.2, .86, .34, 1)]), 1].mean(); v = hd.v[(hd.w[:, 4] > .9) & (np.abs(hd.v[:, 1] - ey - .05 * k) < .025 * k)]; return np.abs(v[:, 0]).max(), (v[:, 2].max() - v[:, 2].min()) / 2, (v[:, 2].max() + v[:, 2].min()) / 2, ey
def dhoti(p):
    """a white cloth with a narrow woven border wound round the waist and falling to the ankles"""
    J = p.J; k = p.k; y0 = J[1][1] + .035 * k; p.skirt(y0, .035, .022, 128, .005, J[0][2] + .01, .012, 22, slot=1, belt=True)
    def under(q): return (q.v[:, 1] < y0 - .03) & (q.v[:, 1] > .10) & (q.w[:, [6, 7, 8, 10, 11, 12]].sum(1) < .5)
    p.drop('body', under)
def cap(p):
    """the round flat cap of Himachal: a plain wool crown and a woven band standing in front"""
    k = p.k; rx, rz, cz, ey = crown(p); rx += .004; rz += .003; y0 = ey + .044 * k; h = .062 * k; nx = 72; th = np.linspace(-math.pi, math.pi, nx, endpoint=False); fr = np.cos(th); W = lambda n: np.eye(19)[np.full(n, 4)]
    def ring(rows, slot, name, tex): v = np.vstack([np.stack([np.sin(th) * rx * q, np.full(nx, 0.) + y0 + y - .03 * smoothstep(-.3, 1, -fr) * (1 - y / h), cz + np.cos(th) * rz * q], -1) for q, y in rows]); m = M(v, grid(len(rows), nx, True), W(len(v)), t=tex(len(rows))); m.two = True; p.cloth_part(m, slot, name)
    ring([(1.0, 0), (1.015, .3 * h), (1.02, .85 * h), (.99, h), (.80, h * 1.03), (.4, h * 1.05), (.01, h * 1.05)], 0, 'crown', lambda n: np.stack([np.full((n, nx), .24), np.linspace(.2, .3, n)[:, None].repeat(nx, 1)], -1).reshape(-1, 2))
    f = smoothstep(-.35, .15, fr); lift = np.stack([1.012 + .035 * f, 1.03 + .045 * f, 1.03 + .05 * f]); n = 3; v = np.vstack([np.stack([np.sin(th) * rx * lift[i], y0 + y * h * (.35 + .55 * f) - .03 * smoothstep(-.3, 1, -fr), cz + np.cos(th) * rz * lift[i]], -1) for i, y in enumerate((-.02, .5, 1))]); m = M(v, grid(n, nx, True), W(len(v)), t=np.stack([(.2 + .6 * np.abs(np.arange(nx) / nx * 12 % 2 - 1))[None].repeat(n, 0), np.linspace(.86, .97, n)[:, None].repeat(nx, 1)], -1).reshape(-1, 2)); m.two = True; p.cloth_part(m, 2, 'band')
def dastar(p):
    """the turban of Punjab: neat layers that cross above the brow and rise to a peak in front"""
    k = p.k; rx, rz, cz, ey = crown(p); rx += .003; rz += .003; ny, nx = 40, 112
    for m in p.parts:   # the hair is tied up under the cloth, so nothing hangs behind
        if m.name in ('head', 'strands'): d = m.v - [0, 0, cz]; q = smoothstep(-.03 * k, -.07 * k, d[:, 2]) * smoothstep(-.19 * k, -.15 * k, m.v[:, 1] - ey) * smoothstep(.10 * k, .04 * k, m.v[:, 1] - ey); m.v[:, 2] += -.36 * d[:, 2] * q; m.v[:, 0] *= 1 - .22 * q; m.n = None if m.name == 'head' else m.n
    u = np.linspace(0, 1, ny); th = np.linspace(-math.pi, math.pi, nx, endpoint=False); U, TH = np.meshgrid(u, th, indexing='ij'); fr = np.cos(TH); a = np.abs(TH); base = .036 * k + .030 * k * np.exp(-(a / .42) ** 2) - .012 * k * np.exp(-((a - 1.35) / .5) ** 2) - .080 * k * smoothstep(.05, .9, -fr); h = (.156 + .020 * smoothstep(-.2, 1, fr) * (1 - U ** 3)) * k; y = base + (h - base) * np.sin(U * math.pi / 2) ** .95
    w = np.cos(U * math.pi / 2) ** .55; bulge = 1.02 + .19 * np.sin(np.clip(U * 1.35, 0, 1) * math.pi) * (.75 + .25 * np.abs(np.sin(TH))) + .10 * smoothstep(.2, 1, -fr) * smoothstep(.6, 0, U); wind = U * 6 + 2.6 * np.minimum(a, math.pi / 1.6) / math.pi * (1 - .5 * U); rid = wind % 1; R = 1 + .035 * (1 - rid) * smoothstep(.8, .35, U)
    v = np.stack([np.sin(TH) * rx * w * bulge * R, ey + y, cz + fr * rz * w * bulge * R], -1).reshape(-1, 3); W = np.zeros((len(v), 19)); W[:, 4] = 1; m = M(v, grid(ny, nx, True), W, t=np.stack([.3 + .4 * rid, .2 + .25 * (1 - np.abs(np.arange(nx) / nx * 8 % 2 - 1))[None].repeat(ny, 0)], -1).reshape(-1, 2)); m.c *= (.58 + .42 * smoothstep(1, .7, rid)).reshape(-1, 1); m.two = True; p.cloth_part(m, 2, 'turban')
def turban(p):
    """a wound turban over the crown"""
    k = p.k; hd = next(q for q in p.parts if q.name == 'head'); cu, cv = (hd.t[:, 0] * AW - 1024) / 768, hd.t[:, 1] * AH / 768; ey = hd.v[in_boxes(cu, cv, [(.2, .86, .34, 1)]), 1].mean(); v = hd.v[(hd.w[:, 4] > .9) & (np.abs(hd.v[:, 1] - ey - .03 * k) < .025 * k)]; cx, cz = 0, (v[:, 2].max() + v[:, 2].min()) / 2; rx = np.abs(v[:, 0]).max() + .003; rz = (v[:, 2].max() - v[:, 2].min()) / 2 + .001; y0 = ey + .040 * k; ny, nx = 34, 96; u = np.linspace(0, 1, ny); th = np.linspace(-math.pi, math.pi, nx, endpoint=False); U, TH = np.meshgrid(u, th, indexing='ij'); fr = np.cos(TH); base = .010 * fr - .03 * smoothstep(.0, 1, -fr); h = .112 * k; y = base + (h - base) * np.sin(U * math.pi / 2) ** .9; w = np.cos(U * math.pi / 2) ** .6; bulge = 1.03 + .15 * np.sin(np.clip(U * 1.5, 0, 1) * math.pi); wind = U * 8 + .9 * np.abs(np.sin(TH / 2)) + .3 * fr; rid = (wind % 1) * 2 - 1; R = 1 + .05 * (np.sqrt(np.clip(1 - rid ** 2, 0, 1)) - .6) * smoothstep(1, .8, U)
    R += .006 * np.sin(TH * 13 + wind * 5); v = np.stack([cx + np.sin(TH) * rx * w * bulge * R, y0 + y, cz + np.cos(TH) * rz * w * bulge * R], -1).reshape(-1, 3); W = np.zeros((len(v), 19)); W[:, 4] = 1; m = M(v, grid(ny, nx, True), W, t=np.stack([.3 + .4 * (wind % 1), .2 + .25 * (1 - np.abs(np.arange(nx) / nx * 8 % 2 - 1))[None].repeat(ny, 0)], -1).reshape(-1, 2)); m.c *= (.45 + .55 * np.clip(1 - rid ** 2, 0, 1) ** .5).reshape(-1, 1); m.two = True; p.cloth_part(m, 2, 'turban')
P_ = {
    'man_shirt': dict(body='Male_Adult_08', head='Medical_Male_01', tone='#a56f49', scale=.945), 'man_older': dict(body='Male_Adult_14', head='Medical_Male_03', tone='#925e3b', scale=.94, hair=(.5, .5, .5)), 'man_jacket': dict(body='Male_Adult_07', head='Police_Male_07', tone='#8f5c3b', scale=.94),
    'man_kurta': dict(body='Male_Adult_15', head='Business_Male_06', tone='#a56f49', scale=.94), 'man_turban': dict(body='Male_Adult_15', tone='#96623f', scale=.95, nocap=1, make=turban, cloth=lambda: sari_cloth(2)),
    'man_sikh': dict(body='Male_Adult_08', head='Male_Adult_15', tone='#a36e49', scale=.955, nocap=1, make=dastar, cloth=lambda: sari_cloth(2)), 'man_dhoti': dict(body='Male_Adult_14', head='Police_Male_07', tone='#85543a', scale=.94, make=dhoti, cloth=lambda: sari_cloth(1)), 'man_cap': dict(body='Male_Adult_07', head='Business_Male_06', tone='#9f6a47', scale=.94, make=cap, cloth=lambda: sari_cloth(0)),
    'woman_jacket': dict(body='Female_Adult_05', tone='#ad7a54', scale=.925), 'woman_cardigan': dict(body='Female_Adult_09', head='Medical_Female_02', tone='#a06d49', scale=.92, hair=(.6, .55, .52)), 'woman_scarf': dict(body='Female_Adult_06', tone='#b07c56', scale=.92, nofringe=1),
    'woman_suit': dict(body='Female_Child_02', head='Business_Female_04', tone='#a97450', scale=.92, grow=1.215, wide=1.02, make=dupatta, cloth=lambda: sari_cloth(1), bindi=(.24, .405), hair=(.6, .55, .52)), 'woman_sari': dict(body='Female_Adult_08', head='Female_Adult_11', tone='#9d6945', scale=.92, make=sari, cloth=lambda: sari_cloth(0), flat=((470, 640, 430, 610, 60), (765, 850, 180, 285, 855), (755, 840, 760, 865, 845)), amp=.72, walk='slow_01', cinch=.13, bindi=(.232, .405)),
    'woman_sari2': dict(body='Female_Adult_08', head='Business_Female_01', tone='#86563a', scale=.905, make=sari, cloth=lambda: sari_cloth(1), flat=((470, 640, 430, 610, 60), (765, 850, 180, 285, 855), (755, 840, 760, 865, 845)), amp=.70, walk='slow_01', cinch=.12, bindi=(.225, .405)),
    'woman_tee': dict(body='Female_Adult_08', tone='#b07d57', scale=.92, flat=((470, 640, 430, 610, 60), (765, 850, 180, 285, 855), (755, 840, 760, 865, 845))), 'woman_sweater': dict(body='Female_Adult_02', tone='#9c6946', scale=.91, hair=(.75, .72, .7)), 'woman_office': dict(body='Business_Female_01', tone='#94613f', scale=.92),
    'girl': dict(body='Female_Child_01', tone='#ab7650', scale=.86, blonde=True), 'girl_suit': dict(body='Female_Child_02', head='Female_Child_01', blonde=True, tone='#a36d48', scale=.9), 'boy': dict(body='Male_Child_01', tone='#a8734e', scale=.88), 'boy_small': dict(body='Male_Child_02', tone='#9a6645', scale=.80, dark=1)}
# ---------------------------------------------------------------- movement, from the recorded walks and ways of standing
NW, NI = 24, 32
def slerpish(M_, amp):
    """turns kept around their own middle: a shorter step from the same walk"""
    from scipy.spatial.transform import Rotation as Ro
    r = Ro.from_matrix(M_); c = r.mean(); return (c * Ro.from_rotvec((c.inv() * r).as_rotvec() * amp)).as_matrix()
def movements(p, V, W):
    sx = 'f' if p.o['body'][0] == 'F' else 'm'; foot = (W[:, [15, 18]].sum(1) > .5) & (V[:, 1] < .1); FV, FW = V[foot], W[foot]; rows = []; stride = 0; secs = []; J = p.J; amp = p.o.get('amp', 1); kind = p.o.get('walk', 'neutral_01'); calm = p.o.get('make') is sari
    for clip_, n in ((f'{sx}_walk_{kind}', NW), (f'{sx}_idle_neutral_01', NI), (f'{sx}_idle_look_around_01', NI)):
        a = npz(clip_); N = [str(x) for x in a['names']]; I = [N.index(b) for b in RB]; t = np.linspace(0, len(a['R']) - 1, n + 1); i0 = np.floor(t).astype(int); i1 = np.minimum(i0 + 1, len(a['R']) - 1); u = (t - i0)[:, None, None, None]; R = a['R'][i0][:, I] * (1 - u) + a['R'][i1][:, I] * u; U_, _, Vt = np.linalg.svd(R); R = U_ @ Vt; R[-1] = R[0]; pel = a['J'][:, 0]; leg = J[0][1] / pel[:, 1].mean(); q = pel[i0] * (1 - u[..., 0, 0]) + pel[i1] * u[..., 0, 0]; walk = 'walk' in clip_
        travel = pel[-1, 2] - pel[0, 2]; q = q - np.linspace(0, 1, n + 1)[:, None] * (pel[-1] - pel[0]) - [pel[:, 0].mean(), 0, 0]; q[-1] = q[0]; q[:, 2] -= q[:, 2].mean()
        if walk and amp < 1:
            for b in range(13, 19): R[:, b] = slerpish(R[:, b], amp)
        if walk: stride = travel * leg * amp
        else: secs.append(round(float(a['secs']), 2))
        if calm and not walk:
            for b in range(13, 19): R[:, b] = slerpish(R[:, b], .3)
        for i in range(n + 1):
            G = np.zeros((19, 3, 4))
            for b in range(19):
                S_ = R[i, b] @ p.R[b].T; pos = np.array([q[i, 0] * leg, J[0][1], q[i, 2] * leg]) if PAR[b] < 0 else G[PAR[b]][:, :3] @ J[b] + G[PAR[b]][:, 3]; G[b] = np.c_[S_, pos - S_ @ J[b]]
            y = skin(FV, FW, G)[:, 1].min(); G[:, 1, 3] -= y; rows.append(G)
    return np.array(rows), stride, secs
def skin(v, w, G): return np.einsum('ni,ijk,nk->nj', w, G, np.c_[v, np.ones(len(v))])
# ---------------------------------------------------------------- light, thinning, packing
def shade(parts, G, rays=64):
    """how open to the sky each corner is, in a standing pose"""
    P = [skin(m.v, m.w, G) for m in parts]; sol = [i for i, m in enumerate(parts) if m.name != 'strands']; F = np.vstack([parts[i].f + o for i, o in zip(sol, np.cumsum([0] + [len(P[i]) for i in sol[:-1]]))]); rc = caster(np.vstack([P[i] for i in sol]), F); out = []
    for m, p in zip(parts, P):
        n = vnormals(p, m.f); q = np.zeros(len(p))
        for _ in range(rays): d = rng.normal(size=p.shape); d /= np.linalg.norm(d, axis=1, keepdims=True); d = d + n * 1.03; d /= np.linalg.norm(d, axis=1, keepdims=True); d[:, 1] = np.where(d[:, 1] < -.2, d[:, 1] * .35, d[:, 1]); _, r, h = hits(rc, p + n * .0025, d); q[r] += np.exp(-np.linalg.norm(h - p[r], axis=1) / .2)
        a = 1 - q / rays; A = neighbours(len(p), m.f); a = smooth(a[:, None], A, 2, .5)[:, 0]; lo = .30 if getattr(m, 'two', 0) else .5; out.append(np.clip(lo + (1.08 - lo) * a, 0, 1))
    return out
def thin(m, want):
    """fewer triangles, the picture kept in its place"""
    import bpy
    if len(m.f) <= want: return m
    # corners doubled only for the picture are joined again, so that no seam opens
    q, inv = np.unique(np.round(m.v, 5), axis=0, return_inverse=True); inv = inv.ravel(); f = inv[m.f]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); f = f[ok]; g = m.f[ok]; me = bpy.data.meshes.new('m'); me.from_pydata(q.tolist(), [], f.tolist()); L = me.uv_layers.new(name='u'); X2 = me.uv_layers.new(name='x'); Y2 = me.uv_layers.new(name='y'); Z2 = me.uv_layers.new(name='z')
    if len(me.polygons) != len(f): raise SystemExit('lost faces')
    g = np.concatenate([m.f[ok][i] for i in range(len(g))]); L.data.foreach_set('uv', m.t[g].astype('f4').ravel()); X2.data.foreach_set('uv', np.c_[m.slot[g] * 0 + m.c[g, 0], m.n[g, 0]].astype('f4').ravel()); Y2.data.foreach_set('uv', m.n[g][:, 1:].astype('f4').ravel()); ms = m.slot * 3 + m.kind; ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob)
    for k in np.unique(ms): me.materials.append(bpy.data.materials.new(f'k{k}'))
    lut = {k: i for i, k in enumerate(np.unique(ms))}; me.polygons.foreach_set('material_index', [lut[k] for k in ms[m.f[ok][:, 0]]]); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = want / len(f); d.use_collapse_triangulate = True; ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); e = ev.to_mesh(); nf = len(e.polygons); F = np.zeros(nf * 3, int); e.polygons.foreach_get('vertices', F); V = np.zeros(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', V); V = V.reshape(-1, 3).astype(float); mi = np.zeros(nf, int); e.polygons.foreach_get('material_index', mi); get = lambda n: (lambda a: (e.uv_layers[n].data.foreach_get('uv', a), a.reshape(-1, 2))[1])(np.zeros(nf * 6, 'f4')); T, x, y = get('u'), get('x'), get('y'); ks = np.unique(ms)[mi]; F = F.reshape(-1, 3); ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    key = np.c_[F.ravel(), np.round(T * 8192), ks.repeat(3)]; _, first, i = np.unique(key, axis=0, return_index=True, return_inverse=True); o = M(V[F.ravel()[first]], i.reshape(-1, 3), np.zeros((len(first), 19)), t=T[first].astype(float)); o.c[:] = x[first, 0:1]; o.n = np.c_[x[first, 1], y[first]].astype(float); o.n /= np.maximum(np.linalg.norm(o.n, axis=1, keepdims=True), 1e-9); o.slot = ks.repeat(3)[first] // 3; o.kind = ks.repeat(3)[first] % 3; o.name = m.name; d_, j = cKDTree(m.v).query(o.v, 4); w = 1 / (d_ + 1e-4) ** 2; o.w = (m.w[j] * w[..., None]).sum(1) / w.sum(1)[:, None]; return o
NEAR = dict(crown=400, band=280, skin=400, body=9999, head=9999, strands=9999, skirt=2200, pallu=1700, dupatta=1600, turban=1400); FAR = dict(crown=60, band=50, skin=40, body=430, head=330, strands=60, skirt=300, pallu=190, dupatta=190, turban=150)
def pack(L):
    v = np.vstack([m.v for m in L]); n = np.vstack([m.n for m in L]); n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); w = np.vstack([m.w for m in L]); f = np.vstack([m.f + o for m, o in zip(L, np.cumsum([0] + [len(m.v) for m in L[:-1]]))]); i = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, i, 1); q /= q.sum(1, keepdims=True); Q = np.round(q * 255).astype(int); Q[:, 0] += 255 - Q.sum(1)
    a = np.zeros(len(v), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('i', 'u1', 4), ('w', 'u1', 4), ('u', '<u2', 2)])); a['p'][:, :3] = np.round(np.clip(v / 2.2, -1, 1) * 32767); a['n'][:, :3] = np.round(n * 127); a['c'][:, 0] = np.concatenate([m.slot for m in L]); a['c'][:, 1] = np.concatenate([m.kind for m in L]); a['c'][:, 2] = np.round(np.concatenate([m.c[:, 0] for m in L]).clip(0, 1) * 255); a['i'] = i; a['w'] = Q; a['u'] = np.round(np.vstack([m.t for m in L]).clip(0, 1) * 65535); assert len(v) < 65536; return a.tobytes(), f.astype('<u2').tobytes(), len(v), f.size
# each channel is resized alone: a whole RGBA image loses its colours where alpha is 0, and that is where the clothes are
def picture(a, w, h, q): b = io.BytesIO(); im = Image.fromarray(np.round(a * 255).clip(0, 255).astype('u1'), 'RGBA'); im = im if im.size == (w, h) else Image.merge('RGBA', [c.resize((w, h), Image.LANCZOS) for c in im.split()]); im.save(b, 'WEBP', quality=q, method=6, exact=True, alpha_quality=80); return b.getvalue()
def build(name, o):
    import bpy; DARK[0] = bool(o.get('dark')); bpy.ops.wm.read_factory_settings(use_empty=True); t0 = time.time(); p = Person(name, o)
    if o.get('make'): o['make'](p)
    for m in p.parts:
        if m.n is None: m.normals()
    rows, stride, secs = movements(p, np.vstack([m.v for m in p.parts]), np.vstack([m.w for m in p.parts]))
    for m, a in zip(p.parts, shade(p.parts, rows[NW + 1])): m.c = m.c[:, :1] * a[:, None] * np.ones(3)
    lods = [[thin(m, T[m.name]) for m in p.parts] for T in (NEAR, FAR)]; at = pictures(o['body'], o.get('head', o['body']), o['tone'], o.get('hair'), o.get('blonde'), o.get('cloth'), o.get('flat'), o.get('bindi')); print(f'{name}: {p.H:.2f} m, {[sum(len(m.f) for m in L) for L in lods]} triangles, stride {stride:.2f} m, {time.time() - t0:.0f} s', flush=True); return p, lods, rows, stride, secs, at
if __name__ == '__main__':
    names = [n for n in P_ if not ONLY or n in ONLY]; b64 = lambda b: base64.b64encode(b).decode(); note = 'People of the walk-throughs: made by tools/bake_people.py from the Microsoft Rocketbox avatar library (MIT licence, Copyright (c) 2020 Microsoft).'; licence = 'MIT License Copyright (c) 2020 Microsoft Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.'
    far = dict(note=note, licence=licence, walk=NW, idle=NI, rows=NW + 1 + 2 * (NI + 1), room=HEADROOM, people=[]); near = dict(note=note, licence=licence, people=[]); rig = []
    for n in names:
        p, lods, R, st, secs, at = build(n, P_[n]); e = []
        for L in lods: v, f, nv, ni = pack(L); e.append(dict(v=b64(v), i=b64(f), nv=nv, ni=ni))
        full = picture(at, 2048, 1024, 80); far['people'].append(dict(name=n, h=round(float(p.H), 3), stride=round(float(st), 3), secs=secs, mesh=e[1], pic=b64(picture(at, 512, 256, 78)))); near['people'].append(dict(name=n, mesh=e[0], pic=b64(full))); rig.append(R); Image.fromarray(np.round(at * 255).clip(0, 255).astype('u1'), 'RGBA').save(f'{OUT}.{n}.png') if '--pics' in FLAGS else 0; print('   picture', len(full) // 1000, 'kB', flush=True)
    far['rig'] = b64(np.array(rig).astype('<f2').tobytes())
    for d, suf in ((far, '.json'), (near, '_near.json')): t = json.dumps(d, separators=(',', ':')); open(OUT + suf, 'w').write(t); print(OUT + suf, f'{len(t) / 1e6:.2f} MB')
