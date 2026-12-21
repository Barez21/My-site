"""Procedurálně namaluje vánoční jedli z jednotlivých větví, větviček a jehliček.

Výstup: průhledný obrázek 1200 x 1400 px, který odpovídá souřadnicím 600 x 700 v aplikaci
(vrchol stromu 300/75, spodní větve kolem y = 595, šířka podle funkce halfW ve fx.js).
"""
import math
import random
import sys

import cairocffi as cairo

W, H = 1200, 1400
OUT = sys.argv[1] if len(sys.argv) > 1 else "tree.png"
SNOW = False  # pokojový stromek bez sněhu
rng = random.Random(20261224)


def half_w(Y):
    """Poloviční šířka koruny v px (stejný tvar jako halfW ve fx.js, jen v dvojnásobném měřítku)."""
    y = Y / 2
    v = 34 + (y - 100) / 492 * 246 if y >= 100 else 34 * (y - 75) / 25
    return max(0.0, v) * 2


APEX, BASE = 150, 1188


def crown_w(Y):
    """Šířka koruny pro kreslení: dole jako half_w, nahoře plynule do štíhlé špičky."""
    taper = max(0.0, Y - APEX + 6) * .5
    return min(half_w(Y), taper)
LIGHT = (-0.55, -0.55, 0.63)  # světlo zleva shora zepředu
ln = math.sqrt(sum(v * v for v in LIGHT))
LIGHT = tuple(v / ln for v in LIGHT)


def hsv(h, s, v):
    h = (h % 360) / 60
    i = int(h)
    f = h - i
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    return [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)][i % 6]


# paleta jehličí: 24 odstínů od stínu po světlé mladé výhonky
PALETTE = []
for k in range(24):
    b = k / 23
    PALETTE.append(hsv(156 - 36 * b ** 1.6, 0.68 - 0.18 * b, 0.04 + 0.5 * b ** 1.05))


surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
c = cairo.Context(surf)
c.set_line_cap(cairo.LINE_CAP_ROUND)

# ---- kmen ----
g = cairo.LinearGradient(572, 0, 628, 0)
g.add_color_stop_rgb(0, .22, .13, .07)
g.add_color_stop_rgb(.45, .45, .28, .15)
g.add_color_stop_rgb(1, .17, .10, .05)
c.set_source(g)
c.move_to(584, APEX + 40)
c.line_to(616, APEX + 40)
c.line_to(632, 1300)
c.line_to(568, 1300)
c.close_path()
c.fill()
for _ in range(60):  # kůra
    x = rng.uniform(574, 626)
    y = rng.uniform(1120, 1295)
    c.set_source_rgba(.1, .06, .03, .5)
    c.set_line_width(rng.uniform(1, 2.2))
    c.move_to(x, y)
    c.line_to(x + rng.uniform(-2, 2), y + rng.uniform(8, 22))
    c.stroke()

# ---- tmavé nitro koruny (hloubka mezi větvemi) ----
c.move_to(600, APEX + 30)
for Y in range(APEX + 30, BASE - 40, 8):
    c.line_to(600 + crown_w(Y) * .78, Y)
for Y in range(BASE - 40, APEX + 30, -8):
    c.line_to(600 - crown_w(Y) * .78, Y)
c.close_path()
c.set_source_rgb(.025, .07, .045)
c.fill()

# ---- větve ----
branches = []
y = APEX + 14
while y < BASE - 30:
    hw = crown_w(y + 40)
    n = 4 + int(hw / 34)
    base_ang = rng.uniform(0, math.tau)
    for k in range(n):
        th = base_ang + math.tau * k / n + rng.uniform(-.25, .25)
        R = crown_w(y + 40) * rng.uniform(.9, 1.07) + 6
        droop = R * rng.uniform(.14, .26)
        branches.append((math.sin(th), th, y, R, droop))
    y += 11 + (y - APEX) / (BASE - APEX) * 33 + rng.uniform(-2, 2)
branches.sort(key=lambda b: b[0])  # zadní větve první


def branch_point(th, y0, R, droop, t):
    r = R * t
    d = droop * (.35 + .65 * abs(math.cos(th)))
    yy = y0 + d * t * t - .06 * R * t * (1 - t)
    x3, z3 = r * math.cos(th), r * math.sin(th)
    return 600 + x3, yy + z3 * .07, z3


def shade(th, t, z):
    nx, ny, nz = math.cos(th) * .8, -.45, math.sin(th) * .8
    d = max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
    b = .25 + .75 * d
    b *= .32 + .68 * (max(-1, min(1, z)) / 2 + .5) ** 1.1     # vzadu tma
    b *= .55 + .45 * min(1, t * 1.6)          # u kmene tma
    return b


def add_needles(bins, x, y, dx, dy, length, b, tipness, dens=2.7, w=1.0):
    """Jehličí podél úsečky (x,y)->(x+dx*length, ...) na obě strany."""
    steps = max(1, int(length / dens))
    for s in range(steps):
        u = s / steps
        px, py = x + dx * length * u, y + dy * length * u
        for side in (-1, 1):
            a = math.radians(rng.uniform(32, 62)) * side
            ca, sa = math.cos(a), math.sin(a)
            nx, ny = dx * ca - dy * sa, dx * sa + dy * ca
            ny += .25  # jehličí mírně převislé
            nl = rng.uniform(7, 11.5) * w
            bb = b * rng.uniform(.75, 1.2) + tipness * .28 * u
            bb += (.12 if side < 0 else -.05) * b       # horní/dolní strana
            idx = max(0, min(23, int(bb * 23)))
            bins[idx].append((px, py, px + nx * nl, py + ny * nl))


def stroke_bins(bins, width):
    for idx, segs in enumerate(bins):
        if not segs:
            continue
        r, gg, bl = PALETTE[idx]
        c.set_source_rgb(r, gg, bl)
        c.set_line_width(width)
        for (a, b2, cc, d) in segs:
            c.move_to(a, b2)
            c.line_to(cc, d)
        c.stroke()


for (z, th, y0, R, droop) in branches:
    bins = [[] for _ in PALETTE]
    snow = []
    foreshort = .5 + .5 * abs(math.cos(th))
    N = 26
    pts = [branch_point(th, y0, R, droop, i / N) for i in range(N + 1)]
    # hlavní větev
    for i in range(N):
        x0, yA, _ = pts[i]
        x1, yB, zz = pts[i + 1]
        seg = math.hypot(x1 - x0, yB - yA) or 1
        dx, dy = (x1 - x0) / seg, (yB - yA) / seg
        t = i / N
        b = shade(th, t, z)
        add_needles(bins, x0, yA, dx, dy, seg, b, 1 if t > .82 else 0)
        # větvičky: směr počítaný ve 3D (podél větve + do strany + dolů), pak promítnutý
        if t > .1:
            bx, bz = math.cos(th), math.sin(th)          # směr větve
            px, pz = -math.sin(th), math.cos(th)         # vodorovně kolmo
            for side in (-1, 1):
                if rng.random() < .18:
                    continue
                a = math.radians(rng.uniform(40, 70))
                d3 = (bx * math.cos(a) + side * px * math.sin(a), .28 + rng.uniform(-.08, .12), bz * math.cos(a) + side * pz * math.sin(a))
                sx, sy = d3[0], d3[1] + d3[2] * .07
                sl = math.hypot(sx, sy) or 1
                L3 = (20 + 58 * (1 - t) ** .75) * rng.uniform(.6, 1.05) * (.6 + R / 1200)
                Ls = L3 * sl
                if Ls < 4:
                    continue
                tx, ty = sx / sl, sy / sl
                zt = z + d3[2] * .3
                bt = shade(th + side * a * .6, t, zt)
                mx, my = x0 + tx * Ls * .55, yA + ty * Ls * .55
                add_needles(bins, x0, yA, tx, ty, Ls * .55, bt * .95, 0, 2.5, .9)
                ty2 = ty + .22
                tl2 = math.hypot(tx, ty2)
                add_needles(bins, mx, my, tx / tl2, ty2 / tl2, Ls * .45, bt, 1, 2.5, .85)
                if z > -.2 and t > .5 and rng.random() < .22:
                    snow.append((x0 + tx * 3, yA - 3, mx, my - 3, bt))
        if z > -.1 and .55 < t < .95 and abs(dx) > .45 and rng.random() < .35:
            snow.append((x0, yA - 3, x1, yB - 3, b))
    # dřevo větve (jen kousek u kmene je vidět)
    c.set_source_rgba(.18, .11, .06, .8)
    c.set_line_width(3.2)
    c.move_to(pts[0][0], pts[0][1])
    for p in pts[1:8]:
        c.line_to(p[0], p[1])
    c.stroke()
    stroke_bins(bins, 1.55)
    # sníh na horní straně
    for (a, b2, cc, d, bb) in (snow if SNOW else []):
        c.set_source_rgba(.55, .63, .72, .55)
        c.set_line_width(rng.uniform(4, 6))
        c.move_to(a, b2 + 2)
        c.line_to(cc, d + 2)
        c.stroke()
        c.set_source_rgba(.95, .97, 1, .92)
        c.set_line_width(rng.uniform(2.5, 4.5))
        c.move_to(a, b2)
        c.line_to(cc, d)
        c.stroke()

# ---- špička: vzpřímený výhonek hustě obrostlý jehličím ----
bins = [[] for _ in PALETTE]
c.set_source_rgb(.2, .12, .06)
c.set_line_width(3)
c.move_to(600, APEX - 26)
c.line_to(600, APEX + 60)
c.stroke()
for k in range(3):
    add_needles(bins, 600 + (k - 1) * 1.5, APEX - 24, 0, 1, 86, .78 + k * .05, 1, 1.6, .85)
for side in (-1, 1):
    for k in range(7):
        yy = APEX - 14 + k * 11
        L = 10 + k * 4.5
        add_needles(bins, 600, yy, side * .78, -.15 + k * .07, L, .7 + .1 * rng.random(), 1, 1.9, .8)
stroke_bins(bins, 1.5)

surf.write_to_png(OUT)
print("hotovo", OUT, len(branches), "větví")
