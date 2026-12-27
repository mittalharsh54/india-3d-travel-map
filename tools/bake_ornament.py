#!/usr/bin/env python3
"""Draws the carved stone of the walk-throughs as relief: sixteen tiles in one sheet (assets/tex/orn-c, orn-n), laid on by Kit.orn in js/kit.js.
Every tile is drawn here from circles, curves and lines; no picture of a real carving is used, and the temple figures are nobody in particular.
0 star lattice  1 round lattice  2 flower panel  3 studded door  4 lotus petals  5 scroll  6 row of figures  7 mirror work
8 medallion  9 coffers  10 elephants  11 small shrines  12 shuttered window  13 inlaid floor  14 beads and rope  15 horseshoe lattice"""
import numpy as np, math
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf
N = 1024; S = math.sin; C = math.cos; PI = math.pi
class L:                                             # one layer: a mask drawn with a pen that wraps round left and right
    def __init__(s): s.im = Image.new('L', (N * 3, N), 0); s.d = ImageDraw.Draw(s.im)
    def each(s, f):
        for k in (0, 1, 2): f(k * N)
        return s
    def el(s, x, y, a, b=None, r=0, v=255):
        b = b or a; t = np.linspace(0, 2 * PI, 40); P = [(x + a * C(q) * C(r) - b * S(q) * S(r), y + a * C(q) * S(r) + b * S(q) * C(r)) for q in t]; return s.poly(P, v)
    def poly(s, P, v=255): return s.each(lambda o: s.d.polygon([(p[0] + o, p[1]) for p in P], fill=v))
    def rect(s, x, y, w, h, v=255): return s.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], v)
    def line(s, P, w, v=255):
        s.each(lambda o: s.d.line([(p[0] + o, p[1]) for p in P], fill=v, width=int(w), joint='curve'))
        for p in (P[0], P[-1]): s.el(p[0], p[1], w / 2, None, 0, v)
        return s
    def m(s): return np.asarray(s.im)[:, N:2 * N] > 127
def bev(m, r):                                       # rounded relief r pixels in from the edge of a shape
    t = np.tile(m, (1, 3)); d = np.clip(edt(t)[:, N:2 * N] / r, 0, 1); return np.sqrt(1 - (1 - d) ** 2)
def arch(x, y, w, h, n=24, cusp=0):                  # outline of a pointed arch standing on y, w wide, h high
    P = [(x - w / 2, y)]; sp = h * .58
    for i in range(n + 1): t = i / n; a = t * PI; q = S(a); P.append((x - w / 2 * C(a) * (1 - .12 * q * (1 - abs(C(a)))), y - sp - (h - sp) * q ** .8 * (1 + .1 * (1 - abs(C(a))) ** 4) + cusp * abs(S(a * 4.5))))
    return P + [(x + w / 2, y)]
H = np.zeros((16, N, N)); A = np.ones((16, N, N, 3)); X, Y = np.meshgrid(np.arange(N), np.arange(N))
def dark(i, m, v): A[i][m] = np.array(v if hasattr(v, '__len__') else (v,) * 3)
def curve(p, q, r, n=20): return [((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * q[0] + t * t * r[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * q[1] + t * t * r[1]) for t in np.linspace(0, 1, n)]
def flower(l, x, y, r, n=6, a0=0): [l.el(x + C(a0 + k * 2 * PI / n) * r * .6, y + S(a0 + k * 2 * PI / n) * r * .6, r * .46, r * .27, a0 + k * 2 * PI / n) for k in range(n)]; return l
def lattice(i, m, r): H[i] = bev(m, r) * .8; dark(i, ~m, .14)
def framed(l, w=54): l.rect(0, 0, N, w).rect(0, N - w, N, w).rect(0, 0, w, N).rect(N - w, 0, w, N); return l
# 0: three families of lines make stars and hexagons
s = N / 4; l = L()
for k in range(-14, 22):
    y = (k + .5) * s / 2; l.line([(-N, y), (2 * N, y)], 21); dx = 1.1547 * s / 2 * (N / (round(N / (1.1547 * s / 2)) * 1.1547 * s / 2))
    for g in (1, -1): l.line([(k * dx, 0), (k * dx + g * N / 1.7320508 * (dx / (1.1547 * s / 2)), N)], 21)
lattice(0, framed(l, 40).m(), 10)
l = L()
for i in range(6):
    for j in range(6): x, y = (i + .5) * N / 6, (j + .5) * N / 6; l.el(x, y, N / 12 + 11); l.el(x, y, N / 12 - 9, v=0)
for i in range(6):
    for j in range(6): x, y = (i + .5) * N / 6, (j + .5) * N / 6; flower(l, x, y, 58, 8); l.line([(x - 80, y), (x + 80, y)], 11); l.line([(x, y - 80), (x, y + 80)], 11)
lattice(1, framed(l, 34).m(), 9)
# 2: a flowering plant in an arched frame
f = framed(L(), 40).m(); g = L().poly(arch(512, 900, 760, 800)).m(); g2 = L().poly(arch(512, 900, 690, 760)).m(); H[2] = np.maximum(bev(f, 14) * .7, bev(~g, 12) * .5) + bev(g & ~g2, 14) * .35
st = L(); fl = L(); lf = L(); st.line([(512, 860), (512, 250)], 15); lf.poly([(430, 880), (594, 880), (560, 820), (464, 820)])
for k, (y0, dx, y1, r) in enumerate([(800, 235, 700, 48), (700, 250, 520, 60), (590, 200, 380, 56), (480, 110, 290, 44)]):
    for g in (1, -1): st.line(curve((512, y0), (512 + g * dx * .8, y0 - 10), (512 + g * dx, y1)), 11); flower(fl, 512 + g * dx, y1, r, 6, .3); [lf.el(512 + g * dx * t, y0 - (y0 - y1) * t * t - 26 * w, 34, 13, g * (-.7 + w * .9)) for t, w in ((.35, 1), (.55, -1), (.75, 1))]
flower(fl, 512, 215, 78, 8); H[2] = np.maximum(H[2], np.maximum(bev(st.m(), 7) * .45, np.maximum(bev(lf.m(), 10) * .5, bev(fl.m(), 13) * .75)))
for q in ((250, 60), (774, 60)): pass
sp = L(); [flower(sp, x, 150, 74, 7, .4) for x in (150, 874)]; [sp.line(curve((x, 230), (x, 330), (x + g * 40, 390)), 10) for x, g in ((120, 1), (904, -1))]; H[2] = np.maximum(H[2], bev(sp.m(), 10) * .7 * 1.0 + .3 * bev(sp.m(), 10))
# 3: two leaves, panels, studs, a ring
l = L(); p = L(); sd = L()
for q in (0, 1):
    x0 = 36 + q * 482; l.rect(x0, 30, 470, 964)
    for j in range(5): p.rect(x0 + 46, 74 + j * 182, 378, 142); [sd.el(x0 + 22 + a * 71, 52 + j * 182, 13) for a in range(7)]
    [sd.el(x0 + 22 + a * 71, 962, 13) for a in range(7)]; [flower(sd, x0 + 235, 145 + j * 182, 44, 8) for j in range(5)]
ring = L().el(470, 512, 34).el(554, 512, 34).m() & ~L().el(470, 512, 21).el(554, 512, 21).m(); H[3] = bev(l.m(), 12) * .5 - bev(p.m(), 16) * .22 + bev(sd.m(), 12) * .5 + bev(ring, 6) * .5
gr = gf(np.random.default_rng(2).normal(size=(N, N)), (60, 1.6), mode='wrap'); gr /= gr.std(); A[3] *= (1 + .09 * gr)[..., None]; dark(3, ~l.m(), .2); A[3][sd.m() | ring] *= np.array([1.5, 1.35, 1.0])
# 4: lotus petals over a bead row
for lay, (n, o, a) in enumerate(((8, .5, .5), (8, 0, .9))):
    l = L(); W = lambda t: 74 * S(PI * min(1, .16 + .84 * t)) ** .7 if t < .62 else 74 * S(PI * (.16 + .84 * .62)) ** .7 * (1 - ((t - .62) / .38) ** 1.7); [l.poly([(cx + W(t), 800 - 640 * t) for t in np.linspace(0, 1, 24)] + [(cx - W(t), 800 - 640 * t) for t in np.linspace(1, 0, 24)]) for cx in [(k + o + .5) * N / n for k in range(n)]]; m = l.m(); H[4] = np.maximum(H[4], bev(m, 34) * a)
rd = L(); [rd.line([((k + .5) * N / 8, 760), ((k + .5) * N / 8, 330)], 9) for k in range(8)]; H[4] += bev(rd.m(), 5) * .14
l = L(); [l.el((k + .5) * N / 16, 890, 25) for k in range(16)]; H[4] = np.maximum(H[4], bev(l.m(), 25) * .8); H[4] = np.maximum(H[4], bev(L().rect(-N, 0, 3 * N, 90).rect(-N, 950, 3 * N, 74).m(), 14) * .9)
# 5: a running scroll of leaves
l = L(); f = L(); P = [(x, 512 + 190 * S(x / N * 4 * PI)) for x in range(-40, N + 41, 8)]; l.line(P, 24)
for k in range(4):
    cx = (k + .5) * N / 4; g = 1 if k % 2 == 0 else -1; cy = 512 - g * 40; T = [(cx + (150 - 34 * t) * C(-g * (t * 1.6 + PI / 2) + (0)), cy + g * 60 + (150 - 34 * t) * S(-g * (t * 1.6 + PI / 2)) * .9) for t in np.linspace(0, 3.6, 50)]; l.line(T, 18); flower(f, cx, cy + g * 60, 62, 7, k)
    for a in range(7): t = a / 7 * 2 * PI; f.el(cx + 205 * C(t), cy + g * 50 + 185 * S(t), 40, 17, t + 1.0)
e = L().rect(-N, 0, 3 * N, 84).rect(-N, N - 84, 3 * N, 84).m(); H[5] = np.maximum(np.maximum(bev(l.m(), 12) * .7, bev(f.m(), 15) * .6), bev(e, 16) * .9)
# 6: dancers and guardians under small arches, all dressed in long folded cloth, with crowns and ornaments
def figure(l, b, x, y, s, k):
    g = 1 if k % 2 else -1; q = lambda a, c: (x + g * a * s, y + c * s)
    l.el(*q(0, -300), 34 * s, 42 * s); l.poly([q(-34, -322), q(34, -322), q(20, -372), q(6, -420), q(-6, -420), q(-20, -372)])   # head, tall crown
    l.poly([q(-15, -264), q(15, -264), q(18, -230), q(-18, -230)]); l.poly([q(-62, -238), q(62, -238), q(48, -170), q(30 + 8, -118), q(-30 + 8, -118), q(-48, -170)])   # neck, body in a fitted bodice
    l.poly([q(-34, -124), q(50, -124), q(70, -70), q(78, 40), q(96, 168), q(-60, 168), q(-54, 30), q(-52, -60)])   # long skirt or dhoti, hip to one side
    A1 = [[q(-58, -224), q(-104, -168), q(-70, -96)], [q(58, -224), q(108, -238), q(112, -316)]] if k % 3 else [[q(-58, -224), q(-108, -200), q(-96, -292)], [q(58, -224), q(104, -164), q(52, -136)]]
    for a in A1: l.line(a, 25 * s); l.el(*a[-1], 17 * s)
    l.el(*q(-30, 176), 34 * s, 13 * s); l.el(*q(66, 176), 34 * s, 13 * s)
    for t in range(-3, 5): b.line([q(8 + t * 12, -100), q(16 + t * 19, 158)], 6 * s)                                    # folds
    for r, yy in ((44, -120), (50, -96)): b.line([q(8 - r, yy), q(8, yy + 16), q(8 + r, yy)], 8 * s)                        # girdle
    b.line([q(-26, -240), q(0, -204), q(26, -240)], 8 * s); b.line([q(-52, -232), q(20, -150), q(40, -122)], 9 * s); [b.el(*q(a, -296), 6 * s) for a in (-34, 34)]
l = L(); b = L(); w = 5; pl = L(); ar = L()
for k in range(w): cx = (k + .5) * N / w; figure(l, b, cx, 740, 1.02, k); ar.poly(arch(cx, 940, 186, 760))
for k in range(w): cx = k * N / w; pl.rect(cx - 17, 230, 34, 710).rect(cx - 30, 890, 60, 50).rect(cx - 30, 226, 60, 34)
m = l.m(); aa = ar.m(); H[6] = np.where(aa, 0, .42) + bev(pl.m(), 12) * .5; H[6] = np.maximum(H[6], bev(m, 30) * .95 - bev(b.m(), 5) * .12 * m); H[6] = np.maximum(H[6], bev(L().rect(-N, 0, 3 * N, 66).rect(-N, 940, 3 * N, 84).m(), 14))
# 7: small mirrors set in plaster
mir = L(); fr = L()
for i in range(4):
    for j in range(4):
        x, y = (i + .5) * 256, (j + .5) * 256; mir.el(x, y, 40)
        for a in range(8): t = a * PI / 4; mir.el(x + 82 * C(t), y + 82 * S(t), 33, 15, t)
        for a, bb in ((-128, -128),): mir.poly([(x + a, y + bb - 46), (x + a + 46, y + bb), (x + a, y + bb + 46), (x + a - 46, y + bb)])
mm = mir.m(); mm = mm | np.roll(mm, N // 2, 0) & False; H[7] = (1 - mm) * .5 + bev(~mm, 8) * .3; A[7][mm] = (2.2, 2.25, 2.3); MIR = mm
# 8: medallion
l = framed(L(), 46); f = L(); flower(f, 512, 512, 330, 12); flower(f, 512, 512, 200, 8, .2); r1 = L().el(512, 512, 400).m() & ~L().el(512, 512, 362).m(); H[8] = np.maximum(bev(l.m(), 16) * .8, bev(r1, 12) * .8); H[8] = np.maximum(H[8], bev(f.m(), 22) * .6); H[8] = np.maximum(H[8], bev(L().el(512, 512, 70).m(), 50)); f = L()
[flower(f, x, y, 80, 6, .5) for x in (140, 884) for y in (140, 884)]; H[8] = np.maximum(H[8], bev(f.m(), 14) * .6)
# 9: coffers
u = np.abs((X / 256) % 1 - .5) * 2; v = np.abs((Y / 256) % 1 - .5) * 2; k = np.maximum(u, v); H[9] = np.floor(np.clip(k, .28, .94) * 4.4) / 4.4; f = L(); [flower(f, (i + .5) * 256, (j + .5) * 256, 54, 8) for i in range(4) for j in range(4)]; H[9] = np.maximum(H[9], bev(f.m(), 14) * .62)
# 10: elephants walking
l = L(); b = L()
for k in range(3):
    o = k * N / 3 + 20; l.el(o + 150, 520, 122, 118).el(o + 60, 440, 66, 70); [l.rect(o + a, 560, 46, 230) for a in (44, 110, 178, 226)]; l.line([(o + 14, 470), (o - 14, 600), (o + 4, 730), (o + 34, 740)], 32); l.line([(o + 262, 470), (o + 284, 600)], 13); l.poly([(o + 84, 420), (o + 220, 420), (o + 200, 330), (o + 104, 330)]); l.el(o + 152, 290, 30, 40); l.line([(o + 26, 520), (o - 24, 560)], 12)
    b.el(o + 92, 452, 34, 52); [b.line([(o + 90, y), (o + 214, y)], 7) for y in (440, 470)]; [b.line([(o + a, 440), (o + a, 640)], 7) for a in (108, 152, 196)]
m = l.m(); H[10] = np.maximum(bev(m, 34) * .85 + bev(b.m(), 8) * .13 * m, bev(L().rect(-N, 0, 3 * N, 80).rect(-N, 800, 3 * N, 70).rect(-N, 944, 3 * N, 80).m(), 15) * .9); l = L(); [l.el((i + .5) * 64, 907, 25) for i in range(16)]; [l.el((i + .5) * 128, 160, 44, 30) for i in range(8)]; H[10] = np.maximum(H[10], bev(l.m(), 20) * .7)
# 11: a row of small shrines, as on the storeys of a southern tower
l = L(); b = L(); rf = L(); n2 = L()
for k in range(3):
    cx = (k + .5) * N / 3; l.rect(cx - 126, 470, 252, 470); n2.poly(arch(cx, 910, 136, 370)); rf.poly([(cx - 150, 470), (cx + 150, 470), (cx + 134, 420), (cx + 118, 300), (cx + 60, 210), (cx, 180), (cx - 60, 210), (cx - 118, 300), (cx - 134, 420)]); rf.line([(cx, 190), (cx, 96)], 20); rf.el(cx, 130, 25); [b.rect(cx + g * 104 - 15, 500, 30, 420) for g in (1, -1)]; b.el(cx, 330, 66); b.el(cx, 330, 40, v=0)
f = L(); g = L(); [figure(f, g, (k + .5) * N / 3, 820, .66, k + 1) for k in range(3)]; q = n2.m(); H[11] = bev(l.m(), 14) * .5 * ~q + bev(rf.m(), 40) * .85 + bev(b.m(), 10) * .25; H[11] = np.maximum(H[11], bev(f.m(), 20) * .7 * q); H[11] = np.maximum(H[11], bev(L().rect(-N, 940, 3 * N, 84).m(), 16) * .95)
# 12: a window with shutters under an arched head
o = L().rect(120, 90, 784, 880).m(); i_ = L().rect(176, 150, 672, 790).m(); l = L(); [l.rect(190 + q * 330, 400 + j * 37, 312, 25) for q in (0, 1) for j in range(14)]; h = L().poly(arch(512, 372, 620, 206)).m(); fr = L().rect(496, 390, 32, 550).rect(176, 372, 672, 24).m(); jl = L(); [jl.line([(512, 372), (512 + 420 * C(-a), 372 + 420 * S(-a))], 11) for a in np.linspace(.0, PI, 11)]
H[12] = bev(o & ~i_, 18) + bev(l.m(), 9) * .4 + bev(fr, 9) * .55 + bev(jl.m() & h, 5) * .4 + bev(i_ & ~h & (Y < 372), 10) * .5 + bev(~o, 6) * .25; dark(12, h & ~jl.m(), .13); dark(12, i_ & (Y > 396) & ~l.m() & ~fr, .3); A[12][l.m() | fr] *= np.array([.62, .5, .4])
# 13: inlay of eight-pointed stars
l = L(); b = L()
for i in range(5):
    for j in range(-1, 5): x, y = i * 256, j * 256 + 256; [l.poly([(x + 112 * C(a + t * PI / 2), y + 112 * S(a + t * PI / 2)) for t in range(4)]) for a in (0, PI / 4)]; b.el(x, y, 44); x += 128; y += 128; l.poly([(x + 44, y), (x, y + 44), (x - 44, y), (x, y - 44)])
m = l.m(); H[13] = .5 - .25 * (edt(m) < 5) * m; A[13][m] = (.52, .42, .36); A[13][b.m()] = (1.25, 1.18, 1.05)
# 14: beads, rope
l = L(); [l.el((k + .5) * 128, 250, 56) for k in range(8)]; r = np.where((Y > 420) & (Y < 700), np.abs(((X + (Y - 420) * .9) / 85.333) % 1 - .5) * 2, 0); H[14] = np.maximum(bev(l.m(), 56), np.sqrt(np.clip(1 - r ** 2, 0, 1)) * np.sqrt(np.clip(1 - ((Y - 560) / 140) ** 2, 0, 1)) * ((Y > 420) & (Y < 700))); H[14] = np.maximum(H[14], bev(L().rect(-N, 0, 3 * N, 150).rect(-N, 760, 3 * N, 264).m(), 24) * .9)
# 15: the horseshoe net of a northern spire
l = L(); h = L()
for j in range(-1, 6):
    for i in range(4): x = (i + .5 * (j % 2)) * 256 + 128; y = j * 204.8 + 150; l.el(x, y, 118); h.el(x, y + 18, 62); l.line([(x, y - 100), (x, y - 160)], 20); l.poly([(x - 128, y + 104), (x + 128, y + 104), (x + 70, y + 40), (x - 70, y + 40)])
m = l.m() & ~h.m(); H[15] = bev(m, 24) * .85; dark(15, h.m(), .5)
# ---- the sheet ----
for i in range(16):
    h = gf(H[i], 1.6, mode='wrap'); cav = np.clip((gf(H[i], 22, mode='wrap') - h) * 1.5, 0, .5); edge = np.clip((h - gf(H[i], 9, mode='wrap')) * .9, 0, .25); A[i] *= (1 - cav + edge)[..., None]; H[i] = h   # dirt gathers in the hollows, edges are worn bright
for px in (2048, 1024):
    c = px // 4; ca = np.zeros((px, px, 3)); na = np.zeros((px, px, 3))
    for i in range(16):
        y, x = i // 4 * c, i % 4 * c; R = lambda a: np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((c, c), Image.BOX)); ca[y:y + c, x:x + c] = np.stack([R(A[i][..., k]) for k in range(3)], -1); h = R(H[i]) * c; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; gy[0] = gy[-1] = 0
        k = .032; mask = R(MIR.astype(float)) if i == 7 else None; na[y:y + c, x:x + c] = np.stack([np.clip(-gx * k, -1, 1) * .5 + .5, np.clip(-gy * k, -1, 1) * .5 + .5, np.clip(R(H[i]), 0, 1) if mask is None else mask], -1)
    Image.fromarray((np.sqrt(np.clip(ca / 2.5, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'assets/tex/orn-c-{px}.webp', quality=74, method=6); Image.fromarray((na * 255 + .5).astype(np.uint8)).save(f'assets/tex/orn-n-{px}.webp', quality=78, method=6)
