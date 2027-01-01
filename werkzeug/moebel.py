# Alle Möbel, aus Formeln gebaut. Jede Funktion legt Teile in den Korb K: Lage im Möbel: x rechts, y oben, z nach vorn, Ursprung Mitte am Boden.
import math, numpy as np
from sdf import *
R = np.random.RandomState(7)
HOLZ, HOLZ2, HELL, ROH = (.50, .36, .26), (.34, .22, .15), (.92, .78, .60), (1.0, .95, .86)
MESS, EISEN, STAHL, WEISS, CREME = (.62, .46, .20), (.16, .15, .15), (.55, .55, .55), (.86, .84, .78), (.80, .74, .58)
SCHWARZ = (.05, .05, .05)
class Korb:
    def __init__(s): s.t = {}; s.raum = ''; s.lage = (np.eye(3), np.zeros(3), 0)
    def setzen(s, x, y, z, r, e): a = r * math.pi / 2; c, n = round(math.cos(a)), round(math.sin(a)); s.lage = (np.array([[c, 0, n], [0, 1, 0], [-n, 0, c]], float), np.array([x, y, z], float), e)
    def dazu(s, stoff, v, f, n, uv, farbe):
        M, o, e = s.lage; v = np.asarray(v, float); m = len(v); s.t.setdefault((s.raum, stoff), []).append((v @ M.T + o, np.asarray(f, int), np.asarray(n, float) @ M.T, np.asarray(uv, float), np.broadcast_to(np.asarray(farbe, float), (m, 3)).copy()))
K = Korb()
def dreh(ax, w):  # Drehmatrix
    c, s = math.cos(w), math.sin(w); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def box(m, g, stoff='holzd', farbe=HOLZ, b=.006, dreh_=None, um=None, schritt=.24, laengs=None, offen=''):
    """Kasten mit gerundeten Kanten: m Mitte, g Kantenlängen. Maserung läuft entlang der längsten Kante"""
    m, h = np.array(m, float), np.array(g, float) / 2; b = min(b, h.min() * .45); lang = int(np.argmax(h)) if laengs is None else laengs; V_, N_, U_, F_ = [], [], [], []; n0 = 0; off = R.rand(2) * 3; ecke = {}
    for a in range(3):
        for s in (1, -1):
            u, v = [(1, 2), (2, 0), (0, 1)][a]; u, v = (u, v) if s > 0 else (v, u); iu, iv = h[u] - b, h[v] - b; nu, nv = max(1, math.ceil(2 * iu / schritt)), max(1, math.ceil(2 * iv / schritt)); name = 'xyz'[a] + ('+' if s > 0 else '-')
            p = np.zeros(((nu + 1) * (nv + 1), 3)); gu, gv = np.meshgrid(np.linspace(-iu, iu, nu + 1), np.linspace(-iv, iv, nv + 1), indexing='ij'); p[:, u], p[:, v], p[:, a] = gu.ravel(), gv.ravel(), s * h[a]; nn = np.zeros_like(p); nn[:, a] = s
            la = u if (u == lang or (v != lang and h[u] >= h[v])) else v; qu = v if la == u else u; V_.append(p); N_.append(nn); U_.append(np.stack([p[:, la] + off[0], p[:, qu] + off[1] + a * .37 + s * .2], 1))
            if name not in offen:
                for i in range(nu):
                    for j in range(nv): k = n0 + i * (nv + 1) + j; F_ += [(k, k + nv + 1, k + nv + 2), (k, k + nv + 2, k + 1)]
            for eu, ku in ((-1, 0), (1, nu)):
                for ev, kv in ((-1, 0), (1, nv)): e = [0, 0, 0]; e[a] = s; e[u] = eu; e[v] = ev; ecke[(a, tuple(e))] = n0 + ku * (nv + 1) + kv
            n0 += len(p)
    V_, N_, U_ = map(np.concatenate, (V_, N_, U_))
    def dreieck(i, j, k):
        q = np.cross(V_[j] - V_[i], V_[k] - V_[i]); F_.append((i, j, k) if q @ (N_[i] + N_[j] + N_[k]) > 0 else (i, k, j))
    for a in range(3):
        for c in range(a + 1, 3):
            r_ = 3 - a - c
            for sa in (1, -1):
                for sc in (1, -1):
                    e = [0, 0, 0]; e[a], e[c] = sa, sc; k = []
                    for sr in (-1, 1): e[r_] = sr; k.append((ecke[(a, tuple(e))], ecke[(c, tuple(e))]))
                    dreieck(k[0][0], k[1][0], k[1][1]); dreieck(k[0][0], k[1][1], k[0][1])
    for x in (1, -1):
        for y in (1, -1):
            for z in (1, -1): dreieck(*[ecke[(a, (x, y, z))] for a in range(3)])
    if dreh_ is not None: D = np.array(dreh_); V_ = V_ @ D.T; N_ = N_ @ D.T
    K.dazu(stoff, V_ + m if um is None else (V_ + m - um) , F_, N_, U_, np.array(farbe) * (1 + .10 * (R.rand() - .5)))
def netz(v, f, n, stoff, farbe, mass=1.):
    """beliebiges Netz: Muster je Dreieck entlang der stärksten Achse aufgelegt"""
    v, f, n = np.asarray(v, float), np.asarray(f, int), np.asarray(n, float); farbe = np.broadcast_to(np.asarray(farbe, float), (len(v), 3)); a = np.argmax(np.abs(n[f].sum(1)), 1); schl = (f * 3 + a[:, None]).ravel(); e, neu = np.unique(schl, return_inverse=True); i, ax = e // 3, e % 3; p = v[i]
    uv = np.where((ax == 0)[:, None], p[:, [2, 1]], np.where((ax == 1)[:, None], p[:, [0, 2]], p[:, [0, 1]])) * mass; K.dazu(stoff, p, neu.reshape(-1, 3), n[i], uv, farbe[i])
def sdf(fn, lo, hi, d, ziel, stoff, farbe, mass=1.):
    v, f = flaeche(fn, lo, hi, d, ziel); n = steigung(fn, v, d * .4); netz(v, f, n, stoff, farbe(v, n) if callable(farbe) else farbe, mass)
def rohr(p, r, stoff='metall', farbe=EISEN, seiten=8, n=None): m = np.array(p, float) if n is None else kurve(p, n); v, f, nn = schlauch(m, r, seiten); netz(v, f, nn, stoff, farbe)
def rund(profil, m=(0, 0, 0), seiten=20, stoff='metall', farbe=EISEN, D=None):
    """Drehkörper um y: profil = [(Radius, Höhe)...] von unten nach oben"""
    p = np.array(profil, float); w = np.arange(seiten + 1) / seiten * math.tau; V_, N_, F_ = [], [], []
    for (r0, y0), (r1, y1) in zip(p[:-1], p[1:]):
        t = np.array([y1 - y0, r0 - r1]); t = t / (np.linalg.norm(t) + 1e-9); k = len(V_) * 2 * (seiten + 1); a = np.stack([np.cos(w) * r0, w * 0 + y0, np.sin(w) * r0], 1); b = np.stack([np.cos(w) * r1, w * 0 + y1, np.sin(w) * r1], 1); nn = np.stack([np.cos(w) * t[0], w * 0 + t[1], np.sin(w) * t[0]], 1); V_.append(np.concatenate([a, b])); N_.append(np.concatenate([nn, nn])); s = seiten + 1
        for i in range(seiten): F_ += [(k + i, k + s + i, k + s + i + 1), (k + i, k + s + i + 1, k + i + 1)]
    V_, N_ = np.concatenate(V_), np.concatenate(N_)
    if D is not None: V_, N_ = V_ @ np.array(D).T, N_ @ np.array(D).T
    netz(V_ + np.array(m), F_, N_, stoff, farbe)
def kissen(m, g, farbe, stoff='stoff', prall=.5, beule=.008, d=.02, ziel=900, seed=1):
    m, g = np.array(m, float), np.array(g, float) / 2
    def fn(P): q = P - m; e = np.clip(1 - (np.abs(q[..., 0]) / g[0]) ** 4, 0, 1) * np.clip(1 - (np.abs(q[..., 2]) / g[2]) ** 4, 0, 1); h = g[1] * (1 - prall + prall * e); return np.maximum(kasten(P, m, (g[0], g[1], g[2]), min(g) * .7), (np.abs(q[..., 1]) - h) * .8) + beule * rausch3(P, 11, seed) + beule * .35 * rausch3(P, 34, seed + 1)
    sdf(fn, m - g - .04, m + g + .04, d, ziel, stoff, farbe)
def decke(m, g, farbe, hang, seed=3, d=.022, ziel=2600):
    """Zudecke: dünnes Tuch über einem Kasten, hängt an den Seiten"""
    m, g = np.array(m, float), np.array(g, float) / 2
    def fn(P): q = P - m; falt = .010 * rausch3(P * np.array([1, .35, 1]), 15, seed) + .006 * rausch3(P * np.array([1, .3, 1]), 38, seed + 2); a = kasten(P, m, g, .05) + falt; return np.maximum(a - .012, (m[1] - hang - .03 * np.sin(P[..., 0] * 9 + P[..., 2] * 7)) - P[..., 1])
    sdf(fn, m - g - .07, m + g + .07, d, ziel, 'stoff', farbe)

# ---------- Zimmer ----------
def matratze(o): kissen((0, .085, 0), (.9, .17, 1.95), lambda v, n: np.array([.56, .50, .40]) * (1 - .5 * glatt(rausch3(v, 5, 3), .2, 1.2)[:, None] * np.array([.5, .75, 1.])), prall=.25, d=.03, ziel=1600); kissen((-.05, .215, -.72), (.6, .12, .36), (.50, .46, .38), prall=.7, seed=5); decke((.12, .17, .45), (.95, .09, .95), (.20, .22, .20), .14, 9)
def bett(o):
    w = o['w']; l = 2.0
    for s in (-1, 1):  # Kopf- und Fußteil aus Eisenrohr
        h = 1.12 if s < 0 else .88; z = s * 1.03
        for x in (-w / 2 + .03, w / 2 - .03): rohr([(x, .0, z), (x, h, z)], .020, farbe=(.13, .12, .11), seiten=10); rund([(0, h + .05), (.026, h + .035), (.030, h + .018), (.022, h)][::-1], (x, 0, z), 10, 'metall', MESS)
        rohr([(-w / 2 + .03, h - .03, z), (0, h + .07, z), (w / 2 - .03, h - .03, z)], .014, farbe=(.13, .12, .11), n=14); rohr([(-w / 2 + .03, .58, z), (w / 2 - .03, .58, z)], .014, farbe=(.13, .12, .11))
        for i in range(int(w / .16)): x = -w / 2 + .03 + (i + 1) * (w - .06) / (int(w / .16) + 1); rohr([(x, .58, z), (x, h - .03 + .10 * (1 - (2 * x / w) ** 2), z)], .007, farbe=(.13, .12, .11), seiten=6)
    for x in (-w / 2 + .03, w / 2 - .03): box((x, .545, 0), (.03, .05, l + .04), 'metall', (.13, .12, .11))
    box((0, .555, 0), (w - .08, .02, l), 'holz', (.5, .42, .32)); f = [(.30, .11, .10), (.24, .27, .32), (.42, .38, .28)][int(abs(o['x'] * 3)) % 3]
    kissen((0, .655, 0), (w - .06, .18, l - .02), (.62, .57, .47), prall=.15, d=.035, ziel=1400)
    for x in ((0,) if w < 1.2 else (-w / 4, w / 4)): kissen((x + .02, .785, -.76), (.62 if w < 1.2 else .66, .13, .40), (.64, .60, .52), prall=.75, seed=int(x * 9 + 20), d=.018)
    decke((.02, .70, .30), (w + .03, .17, 1.45), f, .30, int(abs(o['x'] * 7)), ziel=4200)
def nachttisch(o): w, d, h = .46, .42, .6; korpus(w, d, h, [(1, 2)], HOLZ); tischlampe((-.08, h, -.05)) if o['x'] > 2 else None
def korpus(w, d, h, zug, farbe, fuss=.08):
    """Kasten mit Schubladen: zug = [(Spalten, Reihen)]"""
    box((0, h - .014, 0), (w, .028, d), farbe=farbe, b=.009); box((0, (h + fuss) / 2 - .014, -.008), (w - .04, h - fuss - .028, d - .05), farbe=farbe)
    for x in (-1, 1):
        for z in (-1, 1): rund([(.014, 0), (.024, fuss * .5), (.020, fuss)], (x * (w / 2 - .05), 0, z * (d / 2 - .05)), 8, 'holzd', farbe)
    sp, re = zug[0]; bw, bh = (w - .07) / sp, (h - fuss - .045) / re
    for i in range(sp):
        for j in range(re): x = -w / 2 + .035 + bw * (i + .5); y = fuss + .012 + bh * (j + .5); box((x, y, d / 2 - .030), (bw - .012, bh - .012, .022), farbe=np.array(farbe) * 1.08, b=.007); [rund([(.0, .020), (.013, .016), (.007, .0)][::-1], (x + k, y, d / 2 - .019), 8, 'metall', MESS, dreh('x', math.pi / 2)) for k in ((-bw * .28, bw * .28) if bw > .4 else (0,))]
def kommode(o):
    w, d = o['w'], o['d']; korpus(w, d, .85, [(2 if w > 1.05 else 1, 4)], HOLZ if o['e'] else HOLZ2)
    if d > .4: vase((-w * .32, .85, -.04)); buecherstapel((w * .30, .85, -.02), 3)
def vase(p): rund([(.045, 0), (.06, .05), (.065, .10), (.035, .17), (.030, .20), (.042, .225), (.036, .224), (.022, .19)], p, 16, 'glatt', (.16, .22, .26)); [rohr([(p[0], p[1] + .1, p[2]), (p[0] + .04 * math.cos(a), p[1] + .30, p[2] + .04 * math.sin(a)), (p[0] + .13 * math.cos(a), p[1] + .40 + .05 * math.sin(a * 3), p[2] + .10 * math.sin(a))], .0022, 'holz', (.25, .18, .10), 4, 6) for a in np.arange(7) * .9]
def tischlampe(p): x, y, z = p; rund([(.07, 0), (.07, .012), (.02, .03), (.014, .12), (.026, .16), (.012, .20), (.012, .26)], p, 14, 'metall', MESS); rund([(.115, .22), (.065, .38)], p, 18, 'stoff', (.58, .46, .30)); rund([(.063, .38), (.113, .22)], p, 18, 'stoff', (.5, .42, .30))
def buecherstapel(p, n):
    y = p[1]
    for i in range(n): h = .02 + .025 * R.rand(); box((p[0] + .02 * R.randn(), y + h / 2, p[2] + .01 * R.randn()), (.15 + .05 * R.rand(), h, .21), 'stoff', BUCH[R.randint(len(BUCH))], b=.003, dreh_=None); y += h
BUCH = [(.24, .05, .045), (.06, .10, .07), (.06, .08, .15), (.28, .20, .09), (.13, .09, .06), (.30, .27, .20), (.09, .05, .09)]
def schrank(o):
    w, d, h = o['w'], .6, 2.1; box((0, h - .03, .01), (w + .05, .06, d + .03), farbe=HOLZ2, b=.016); box((0, h / 2 - .02, -.02), (w, h - .1, d - .06), farbe=HOLZ2); box((0, .05, 0), (w + .02, .10, d), farbe=HOLZ2, b=.01)
    for s in (-1, 1):
        x = s * w / 4; box((x, 1.07, d / 2 - .035), (w / 2 - .012, 1.88, .026), farbe=HOLZ2, schritt=.085)
        for y, q in ((.58, .78), (1.50, .86)): box((x, y, d / 2 - .018), (w / 2 - .17, q, .012), farbe=np.array(HOLZ2) * 1.25, b=.008); [box((x + a * (w / 2 - .15) / 2, y, d / 2 - .016), (.016, q + .03, .022), farbe=HOLZ2) for a in (-1, 1)]; [box((x, y + a * (q + .01) / 2, d / 2 - .016), (w / 2 - .14, .016, .022), farbe=HOLZ2) for a in (-1, 1)]
        rund([(.010, 0), (.006, .012), (.014, .022), (.012, .03), (0, .034)], (s * .035, 1.02, d / 2 - .022), 10, 'metall', MESS, dreh('x', math.pi / 2))
def regal(o):
    w, d, h = o['w'], .40, 1.85; voll = o['voll']; f = (.62, .52, .40)
    for x in (-w / 2 + .025, w / 2 - .025):
        for z in (-d / 2 + .025, d / 2 - .025): box((x, h / 2, z), (.045, h, .045), 'holz', f, schritt=.3)
    for k, y in enumerate((.16, .58, 1.00, 1.42, 1.80)):
        box((0, y, 0), (w, .024, d), 'holz', f); x = -w / 2 + .09
        if y > 1.7 and voll != 'kram': continue
        while x < w / 2 - .12:
            if y == 1.00 and abs(x + .2) < .24 or R.rand() < .18: x += .16; continue
            if voll == 'glas' and R.rand() < .85:
                r = .040 + .012 * R.rand(); hh = .11 + .07 * R.rand(); inh = [(.20, .07, .03), (.16, .15, .05), (.08, .05, .04), (.28, .20, .08)][R.randint(4)]
                for z in ((-.09, .06) if R.rand() < .6 else (-.03,)): rund([(0, .0), (r, .004), (r, hh), (r * .8, hh + .018)], (x + .012 * R.randn(), y + .012, z), 12, 'glatt', inh); rund([(r * .86, hh + .012), (r * .86, hh + .03), (0, hh + .032)], (x, y + .012, z), 12, 'metall', (.34, .30, .24))
                x += r * 2 + .03
            elif voll == 'spiel' and R.rand() < .5: c = [(.45, .08, .06), (.10, .20, .34), (.55, .42, .12)][R.randint(3)]; a = .07 + .05 * R.rand(); box((x + a / 2, y + .012 + a / 2, .02), (a, a, a), 'metall', c); x += a + .05
            elif R.rand() < .4: a, hh = .18 + .14 * R.rand(), .12 + .13 * R.rand(); karton((x + a / 2, y + .012, 0), (a, hh, .26)); x += a + .04
            elif R.rand() < .5: r = .05 + .03 * R.rand(); hh = .12 + .08 * R.rand(); rund([(0, 0), (r, .002), (r, hh), (r * .94, hh + .006), (0, hh + .006)], (x + r, y + .012, .01), 14, 'metall', [(.30, .10, .07), (.16, .22, .20), (.34, .32, .28)][R.randint(3)]); x += 2 * r + .04
            else: buecherstapel((x + .09, y + .012, 0), R.randint(2, 5)); x += .24
def karton(m, g):
    x, y, z = m; w, h, d = g; f = np.array([.46, .34, .21]) * (.8 + .3 * R.rand()); box((x, y + h / 2, z), g, 'pappe', f, b=.003); box((x, y + h + .001, z), (.045, .003, d * .98), 'pappe', f * 1.25, b=.001)
def kiste(o):
    w = o['w']
    if R.rand() < .45: karton((0, 0, 0), (w, w * .62, w * .8)); karton((w * .08, w * .62, -.02), (w * .7, w * .34, w * .55)); return
    h = .5; box((0, .03, 0), (w - .03, .02, w - .03), 'holz', HELL)
    for i in range(4):
        y = .065 + i * .115
        for s in (-1, 1): box((0, y, s * (w / 2 - .011)), (w, .105, .018), 'holz', HELL, b=.003); box((s * (w / 2 - .011), y, 0), (.018, .105, w - .045), 'holz', HELL, b=.003)
    for x in (-1, 1):
        for z in (-1, 1): box((x * (w / 2 - .05), h / 2, z * (w / 2 + .005)), (.07, h, .016), 'holz', HELL, b=.003)
    for i in range(5): box((0, h + .008, -w / 2 + (i + .5) * w / 5), (w, .018, w / 5 - .008), 'holz', HELL, b=.003)
def tisch(o):
    w, d = o['w'], o['d']; f = HOLZ if o['e'] >= 0 else (.55, .44, .33); box((0, .762, 0), (w, .032, d), 'holzd', f, b=.008)
    for s in (-1, 1): box((0, .70, s * (d / 2 - .06)), (w - .14, .09, .022), farbe=f); box((s * (w / 2 - .06), .70, 0), (.022, .09, d - .14), farbe=f)
    for x in (-1, 1):
        for z in (-1, 1): box((x * (w / 2 - .06), .375, z * (d / 2 - .06)), (.056, .75, .056), farbe=f, schritt=.3)
    if o['e'] == 0: rund([(0, .0), (.07, .002), (.125, .018), (.122, .021), (.066, .006), (0, .006)], (-.30, .779, .12), 24, 'glatt', WEISS); rund([(.030, 0), (.040, .03), (.042, .085), (.038, .085), (.034, .03), (0, .01)], (-.10, .779, -.2), 16, 'glatt', (.5, .18, .12)); rund([(0, .0), (.07, .002), (.125, .018), (.122, .021), (.066, .006), (0, .006)], (.38, .779, -.10), 24, 'glatt', WEISS); rohr([(-.14, .783, .05), (-.13, .783, .22)], .004, 'metall', STAHL, 5)
def stuhl(o):
    f = HOLZ2; a = (lambda p: p)
    if o.get('kipp'): M0, o0, e0 = K.lage; K.lage = (M0 @ dreh('x', math.pi / 2) , o0 + np.array([0, .215, 0]) + M0 @ np.array([0, 0, .25]), e0)
    for x in (-1, 1): box((x * .18, .225, .18), (.036, .45, .036), farbe=f); box((x * .18, .46, -.19), (.036, .92, .036), farbe=f, schritt=.3); box((x * .18, .20, 0), (.02, .028, .36), farbe=f)
    box((0, .455, .0), (.42, .030, .41), farbe=f, b=.012); box((0, .88, -.19), (.36, .10, .022), farbe=f); box((0, .64, -.19), (.36, .05, .018), farbe=f); [box((x, .76, -.19), (.03, .20, .014), farbe=f) for x in (-.09, 0, .09)]; box((0, .22, .18), (.34, .028, .02), farbe=f)
def teppich(o):
    w, d = o['w'], o['d']; F = [((.26, .045, .035), (.30, .22, .12), (.05, .06, .09)), ((.10, .15, .12), (.34, .27, .16), (.20, .05, .04)), ((.10, .11, .18), (.33, .27, .18), (.24, .07, .05))][o['farbe']]; nx, nz = int(w / .035), int(d / .035); x, z = np.meshgrid(np.linspace(-w / 2, w / 2, nx + 1), np.linspace(-d / 2, d / 2, nz + 1), indexing='ij'); rnd = np.minimum(w / 2 - np.abs(x), d / 2 - np.abs(z)); P = np.stack([x, x * 0, z], -1); well = .007 * glatt(rausch3(P, 2.6, 4), .4, 1.6) ; y = .006 + well + .003 * np.sin(x * 40) * (rnd < .05)
    a = np.array(F[0])[None, None] * np.ones((nx + 1, nz + 1, 1)); r1 = (rnd > .06) & (rnd < .22); a[r1] = F[2]; mu = (np.sin(x * 42) * np.sin(z * 42) > .25) & r1; a[mu] = F[1]; s = np.abs(((rnd - .045) / .022)) < .5; a[s] = F[1]; s = np.abs(((rnd - .235) / .022)) < .5; a[s] = F[1]
    med = np.abs(x) / (w * .30) + np.abs(z) / (d * .30); a[(rnd > .25) & (med < 1)] = F[2]; a[(rnd > .25) & (np.abs(med - 1) < .07)] = F[1]; a[(med < .55)] = F[0]; a[(np.abs(med - .55) < .07)] = F[1]; blu = (np.sin(x * 21 + np.cos(z * 21) * 1.5) * np.cos(z * 21) > .62) & (rnd > .26) & (med > 1.05); a[blu] = F[1]
    a = a * (1 - .5 * glatt(rausch3(P, 3.3, 8), .1, 1.4))[..., None] + .02 * glatt(rausch3(P, 3.3, 8), .1, 1.4)[..., None]; v = np.stack([x, y, z], -1).reshape(-1, 3); q = np.arange((nx + 1) * (nz + 1)).reshape(nx + 1, nz + 1); i, j, k, l = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel(); f = np.concatenate([np.stack([i, j, k], 1), np.stack([i, k, l], 1)]); gx, gz = np.gradient(y, .035); n = norm(np.stack([-gx, y * 0 + 1, -gz], -1)).reshape(-1, 3); K.dazu('stoff', v, f, n, v[:, [0, 2]] * 1.4, a.reshape(-1, 3))
def bild(o):
    w, h, y = .42, .54, 1.55; t = R.randint(3); box((0, y, .012), (w, h, .016), 'pappe', [(.16, .13, .09), (.10, .11, .10), (.20, .17, .12)][t], b=.002)
    for s in (-1, 1): box((s * w / 2, y, .016), (.045, h + .045, .030), farbe=HOLZ2, b=.009); box((0, y + s * h / 2, .016), (w + .045, .045, .030), farbe=HOLZ2, b=.009)
    box((0, y, .021), (w - .12, h - .14, .004), 'pappe', (.38, .33, .24), b=.001); fn = lambda P: ellipse(P, V(0, y + .05, .022), V(.062, .085, .008)); sdf(fn, V(-.08, y - .05, .01), V(.08, y + .15, .035), .006, 160, 'pappe', (.20, .16, .11)); fn = lambda P: np.maximum(ellipse(P, V(0, y - .19, .022), V(.145, .165, .007)), y - .195 - P[..., 1]); sdf(fn, V(-.16, y - .2, .01), V(.16, y, .035), .008, 160, 'pappe', (.055, .050, .045))
def spiegel(o):
    y = 1.5; w, h = .5, .7; box((0, y, .012), (w, h, .012), 'spiegel', (.30, .33, .33), b=.002)
    for s in (-1, 1): box((s * w / 2, y, .014), (.05, h + .05, .028), farbe=HOLZ2 if o['e'] == 0 else MESS, b=.01); box((0, y + s * h / 2, .014), (w + .05, .05, .028), farbe=HOLZ2 if o['e'] == 0 else MESS, b=.01)
def standuhr(o):
    box((0, .18, 0), (.46, .36, .32), farbe=HOLZ2, b=.01); box((0, .96, 0), (.34, 1.24, .25), farbe=HOLZ2); box((0, 1.80, 0), (.46, .48, .32), farbe=HOLZ2, b=.01); box((0, 2.06, 0), (.52, .05, .36), farbe=HOLZ2, b=.014); box((0, .96, .128), (.20, .98, .006), 'glatt', (.03, .03, .03), b=.002); rohr([(0, 1.44, .136), (0, .80, .136)], .005, 'metall', MESS, 6); rund([(0, 0), (.055, .004), (.055, .010), (0, .016)], (0, .78, .134), 20, 'metall', MESS, dreh('x', math.pi / 2)); rund([(0, 0), (.16, .0), (.16, .008), (0, .010)], (0, 1.80, .160), 28, 'glatt', (.66, .60, .45), dreh('x', math.pi / 2)); rund([(.155, .0), (.175, .012), (.165, .02), (.152, .008)], (0, 1.80, .160), 28, 'metall', MESS, dreh('x', math.pi / 2))
    for w, l, b in ((.9, .09, .012), (-1.7, .13, .008)): box((math.sin(w) * l / 2, 1.80 + math.cos(w) * l / 2, .174), (b, l, .003), 'metall', SCHWARZ, b=.001, dreh_=dreh('z', -w))
    for i in range(12): w = i * math.tau / 12; box((math.sin(w) * .135, 1.80 + math.cos(w) * .135, .171), (.007, .024, .002), 'metall', SCHWARZ, b=.0005, dreh_=dreh('z', -w))
def sofa(o, w=None, farbe=(.20, .235, .17)):
    w = w or o['w']; box((0, .17, 0), (w - .06, .16, .80), 'stoff', np.array(farbe) * .8, b=.03); n = 3 if w > 1.5 else 1; bw = (w - .34) / n
    for i in range(n): x = -w / 2 + .17 + bw * (i + .5); kissen((x, .36, .07), (bw - .01, .20, .70), farbe, prall=.35, seed=i + 3, beule=.006); kissen((x, .64, -.27), (bw - .02, .44, .22), farbe, prall=.2, seed=i + 8, beule=.008)
    box((0, .50, -.38), (w - .1, .62, .12), 'stoff', farbe, b=.05)
    for s in (-1, 1): sdf(lambda P: verb(kasten(P, V(s * (w / 2 - .09), .33, .02), (.075, .24, .40), .03), kapsel(P, V(s * (w / 2 - .09), .56, -.34), V(s * (w / 2 - .09), .56, .36), .088), .05) + .003 * rausch3(P, 14, 5), V(s * (w / 2 - .09) - .12, .06, -.46), V(s * (w / 2 - .09) + .12, .68, .48), .02, 1200, 'stoff', farbe); [rund([(.016, 0), (.026, .09)], (s * (w / 2 - .1), 0, z), 8, 'holzd', HOLZ2) for z in (-.33, .33)]
def sessel(o): sofa(o, .88, (.26, .12, .075) if o['x'] < 6 else (.22, .24, .17))
def couchtisch(o):
    box((0, .435, 0), (1.1, .03, .6), farbe=HOLZ, b=.01); box((0, .15, 0), (.96, .02, .46), farbe=HOLZ)
    for x in (-1, 1):
        for z in (-1, 1): box((x * .48, .21, z * .23), (.05, .42, .05), farbe=HOLZ)
    buecherstapel((-.32, .45, .06), 3); rund([(.0, 0), (.055, .003), (.075, .03), (.071, .03), (.05, .010), (0, .008)], (.34, .45, -.1), 18, 'glatt', (.10, .08, .07))
def fernseher(o):
    korpus(1.0, .45, .48, [(2, 1)], HOLZ2); box((0, .765, -.02), (.70, .54, .40), farbe=HOLZ, b=.014); box((-.075, .775, .185), (.50, .42, .012), 'metall', (.06, .06, .06), b=.02); sdf(lambda P: np.maximum(np.linalg.norm(P - V(-.075, .775, -.55), axis=-1) - .775, kasten(P, V(-.075, .775, .2), (.215, .175, .06), .045)), V(-.31, .58, .13), V(.16, .97, .25), .012, 700, 'glatt', (.035, .045, .042))
    for y in (.93, .85): rund([(.024, 0), (.022, .018), (0, .02)], (.265, y, .182), 14, 'metall', MESS, dreh('x', math.pi / 2))
    for i in range(7): box((.265, .74 - i * .022, .185), (.09, .007, .006), 'metall', SCHWARZ, b=.001)
    for s in (-1, 1): rohr([(0, 1.03, -.1), (s * .28, 1.45, -.14)], .003, 'metall', STAHL, 5)
def buecher(o):
    w, d, h = o['w'], .32, 2.15; f = HOLZ2; box((0, h / 2, -d / 2 + .006), (w, h, .012), farbe=f); [box((x, h / 2, 0), (.028, h, d), farbe=f, schritt=.3) for x in (-w / 2, 0, w / 2)]; box((0, h, .008), (w + .06, .05, d + .04), farbe=f, b=.014)
    for k in range(6):
        y = .07 + k * .345; box((0, y, 0), (w, .024, d - .01), farbe=f)
        if k == 5: break
        for a, b in ((-w / 2 + .02, -.02), (.02, w / 2 - .02)):
            x = a
            while x < b - .03:
                t, hh = .018 + .030 * R.rand() ** 1.5, .19 + .10 * R.rand()
                if R.rand() < .06: x += .05 + .10 * R.rand(); continue
                if x + t > b: break
                box((x + t / 2, y + .012 + hh / 2, .02 + .012 * R.randn()), (t - .001, hh, .17 + .03 * R.rand()), 'stoff', np.array(BUCH[R.randint(len(BUCH))]) * (.7 + .6 * R.rand()), b=.003, schritt=.5); x += t
def schreibtisch(o):
    w, d = 1.5, .75; box((0, .765, 0), (w, .034, d), farbe=HOLZ2, b=.01); box((0, .784, .03), (.62, .004, .42), 'stoff', (.05, .09, .06), b=.001)
    for s in (-1, 1):
        box((s * (w / 2 - .21), .40, -.01), (.38, .70, d - .06), farbe=HOLZ2)
        for j in range(3): box((s * (w / 2 - .21), .17 + j * .225, d / 2 - .035), (.34, .205, .02), farbe=np.array(HOLZ2) * 1.15); rund([(.007, 0), (.013, .016), (0, .02)], (s * (w / 2 - .21), .17 + j * .225, d / 2 - .026), 8, 'metall', MESS, dreh('x', math.pi / 2))
    tischlampe((-.55, .782, -.18)); buecherstapel((.52, .782, -.15), 4); [box((.0 + .05 * i, .788 + .0015 * i, .02 + .03 * i), (.21, .0012, .297), 'pappe', (.72, .66, .52), b=.0004, dreh_=dreh('y', .3 - .25 * i)) for i in range(3)]
def haustuer(o):  # steht im Rahmen der Außenwand, Vorderseite zeigt in die Diele; das Schloss und die Bretter macht das Spiel
    w, h = 1.02, 2.12; f = (.20, .27, .22)
    box((0, h / 2, .06), (w, h, .055), 'holzd', f, b=.004, schritt=.075)
    for y, q in ((.50, .62), (1.30, .72), (1.87, .22)):
        for s in (-1, 1): box((s * .235, y, .090), (.36, q, .014), 'holzd', np.array(f) * 1.2, b=.007)
    for s in (-1, 1): box((s * (w / 2 + .055), h / 2 + .03, .10), (.11, h + .10, .12), 'holzd', HOLZ2, b=.01)
    box((0, h + .055, .10), (w + .22, .11, .12), 'holzd', HOLZ2, b=.01); box((.42, 1.05, .094), (.055, .24, .010), 'metall', MESS, b=.003); rohr([(.42, 1.09, .09), (.42, 1.09, .145), (.30, 1.085, .145)], .010, 'metall', MESS, 8)
def truhe_(o): pass
def naehmaschine(o):
    K.lage = (K.lage[0], K.lage[1] + np.array([0, .778, 0]), K.lage[2]); f = (.045, .045, .05); box((0, .02, 0), (.42, .04, .20), 'holzd', HOLZ2, b=.006); sdf(lambda P: verb(verb(kapsel(P, V(.13, .05, 0), V(.12, .24, 0), .038, .034), kapsel(P, V(.12, .25, 0), V(-.13, .245, 0), .034, .026), .04), kapsel(P, V(-.135, .24, 0), V(-.135, .13, 0), .028, .020), .02), V(-.19, .03, -.06), V(.19, .31, .06), .008, 1600, 'glatt', f); rund([(.05, -.008), (.066, -.006), (.066, .006), (.05, .008)], (.19, .245, 0), 18, 'metall', STAHL, dreh('z', math.pi / 2)); rohr([(-.135, .14, 0), (-.135, .045, 0)], .003, 'metall', STAHL, 5); rund([(.014, 0), (.014, .035), (0, .036)], (.03, .285, 0), 10, 'stoff', (.4, .07, .05))
def schaukelpferd(o):
    f = (.56, .48, .36); H = lambda P: np.minimum(verb(verb(verb(ellipse(P, V(0, .52, 0), V(.27, .13, .115)), kapsel(P, V(.20, .56, 0), V(.33, .80, 0), .085, .060), .08), kapsel(P, V(.32, .80, 0), V(.45, .70, 0), .060, .042), .05), kapsel(P, V(.31, .86, .03), V(.30, .91, .035), .014, .006), .01), np.minimum(np.minimum(kapsel(P, V(.17, .46, .07), V(.30, .12, .12), .038, .024), kapsel(P, V(.17, .46, -.07), V(.30, .12, -.12), .038, .024)), np.minimum(kapsel(P, V(-.17, .46, .07), V(-.30, .12, .12), .042, .024), kapsel(P, V(-.17, .46, -.07), V(-.30, .12, -.12), .042, .024))))
    sdf(H, V(-.36, .08, -.17), V(.52, .95, .17), .016, 3000, 'holz', lambda v, n: np.array(f) * (1 - .6 * glatt(rausch3(v, 14, 3), .3, 1.)[:, None]) * np.where((np.hypot(v[:, 0] - .375, v[:, 1] - .79) < .016)[:, None], .05, 1))
    for s in (-1, 1): rohr([(-.50, .17, s * .135), (-.25, .055, s * .135), (.05, .02, s * .135), (.32, .055, s * .135), (.58, .18, s * .135)], .018, 'holz', (.42, .07, .05), 8, 18)
    box((0, .645, 0), (.24, .03, .20), 'stoff', (.34, .05, .04), b=.012); [rohr([(.26 - .01 * i, .90 - i * .045, 0), (.20 - i * .012, .87 - i * .05, .02 * math.sin(i * 3)), (.17, .78 - i * .05, .03 * math.sin(i * 2))], .012, 'stoff', (.12, .08, .05), 5, 7) for i in range(6)]
# ---------- Küche und Bad ----------
def kuechenzeile(o):
    w = o['w']; d = .6; f = (.58, .60, .50); box((0, .48, -.02), (w, .80, d - .06), 'metall', f); box((0, .05, -.05), (w - .02, .10, d - .12), 'metall', (.12, .12, .11)); n = 4
    sx = .30  # Becken ausgespart
    for x0, x1 in ((-w / 2, sx - .27), (sx + .27, w / 2)): box(((x0 + x1) / 2, .90, 0), (x1 - x0, .04, d + .02), 'holzd', (.42, .36, .30), b=.008)
    for z in (-1, 1): box((sx, .90, z * .265), (.54, .04, .09), 'holzd', (.42, .36, .30), b=.008)
    for i in range(n): x = -w / 2 + w / n * (i + .5); box((x, .42, d / 2 - .045), (w / n - .012, .60, .020), 'metall', f, b=.005); box((x, .79, d / 2 - .045), (w / n - .012, .12, .020), 'metall', f, b=.005); [rohr([(x - .05, y, d / 2 - .03), (x - .05, y, d / 2 - .008), (x + .05, y, d / 2 - .008), (x + .05, y, d / 2 - .03)], .005, 'metall', STAHL, 6) for y in (.68, .79)]
    sdf(lambda P: np.maximum(np.abs(kasten(P, V(sx, .93, 0), (.25, .17, .205), .05)) - .006, P[..., 1] - .925), V(sx - .28, .74, -.24), V(sx + .28, .94, .24), .012, 1500, 'glatt', WEISS); rohr([(sx, .92, -.255), (sx, 1.12, -.255), (sx, 1.20, -.20), (sx, 1.18, -.11), (sx, 1.13, -.10)], .011, 'metall', STAHL, 8, 20); [rund([(.02, 0), (.022, .03), (.006, .04)], (sx + s * .1, .92, -.255), 10, 'metall', STAHL) for s in (-1, 1)]
    [rund([(0, .0), (.07, .002), (.125, .018), (.122, .021), (.066, .006), (0, .006)], (.85, .92 + i * .012, -.02), 22, 'glatt', WEISS) for i in range(5)]; box((-.35, .935, -.1), (.30, .025, .22), 'holz', (.55, .42, .3), b=.005); sdf(lambda P: np.maximum(kasten(P, V(-.33, .953, -.1), (.10, .004, .016 + 0), .001), 0 * P[..., 0] - 1), V(-.45, .94, -.13), V(-.2, .97, -.07), .004, 200, 'metall', STAHL); rohr([(-.23, .955, -.1), (-.12, .955, -.1)], .010, 'holzd', HOLZ2, 8)
def herd(o):
    box((0, .46, -.01), (.60, .84, .58), 'metall', WEISS, b=.012); box((0, .90, 0), (.61, .03, .61), 'metall', (.07, .07, .07), b=.008); box((0, .40, .290), (.50, .42, .022), 'metall', WEISS, b=.012); box((0, .42, .303), (.34, .22, .004), 'glatt', SCHWARZ, b=.001); rohr([(-.2, .655, .30), (-.2, .655, .325), (.2, .655, .325), (.2, .655, .30)], .008, 'metall', STAHL, 6)
    for x in (-.14, .14):
        for z in (-.13, .13): rund([(.085, .0), (.085, .010), (.06, .012), (0, .010)], (x, .915, z), 18, 'metall', (.04, .04, .04))
    for i in range(5): rund([(.02, 0), (.017, .02), (0, .022)], (-.2 + i * .1, .80, .282), 10, 'metall', SCHWARZ, dreh('x', math.pi / 2))
    rund([(0, .0), (.10, .002), (.105, .02), (.10, .13), (.104, .134), (.096, .13), (.094, .02), (0, .012)], (-.14, .928, -.13), 20, 'metall', (.22, .05, .04))
def haengeschrank(o):
    w = o['w']; f = (.58, .60, .50); box((0, 1.80, 0), (w, .62, .32), 'metall', f); [box((s * w / 4, 1.80, .165), (w / 2 - .01, .60, .018), 'metall', f, b=.005) for s in (-1, 1)]; [rund([(.008, 0), (.013, .018), (0, .022)], (s * .05, 1.58, .175), 8, 'metall', STAHL, dreh('x', math.pi / 2)) for s in (-1, 1)]
def kuehlschrank(o):
    sdf(lambda P: kasten(P, V(0, .84, -.01), (.32, .78, .29), .05), V(-.35, .03, -.33), V(.35, 1.65, .31), .03, 1600, 'metall', WEISS); sdf(lambda P: kasten(P, V(0, .84, .285), (.315, .745, .035), .03), V(-.34, .07, .24), V(.34, 1.62, .34), .02, 1600, 'metall', WEISS); rohr([(-.25, 1.02, .315), (-.25, 1.03, .355), (-.25, 1.25, .355), (-.25, 1.26, .315)], .012, 'metall', STAHL, 8); [box((x, .03, z), (.05, .06, .05), 'metall', SCHWARZ) for x in (-.26, .26) for z in (-.24, .24)]; box((.12, 1.40, .322), (.14, .03, .004), 'metall', STAHL, b=.001)
def wanne(o):
    au = lambda P, k: np.linalg.norm(np.maximum(np.abs(P[..., [0, 2]]) - np.array([.48, .0]), 0), axis=-1) - k
    def fn(P):
        y = P[..., 1]; k = .27 + .10 * glatt(y, .12, .58); d = np.abs(au(P, k)) - .012; d = np.maximum(np.minimum(d, np.maximum(au(P, k), np.abs(y - .155) - .014)), np.maximum(y - .60, .13 - y)); q = np.maximum(au(P, .37), -(au(P, .36))); rand = np.hypot(au(P, .382), y - .595) - .022; return np.minimum(d, rand)
    sdf(fn, V(-.90, .1, -.43), V(.90, .64, .43), .018, 5200, 'glatt', lambda v, n: np.array(WEISS) * (1 - .55 * (glatt(.30 - v[:, 1], 0, .15) * glatt(rausch3(v, 9, 3), -.3, 1.2))[:, None] * np.array([.6, .85, 1.]))); [sdf(lambda P: verb(ellipse(P, V(x, .11, z), V(.035, .07, .035)), ellipse(P, V(x * 1.03, .025, z * 1.12), V(.045, .025, .05)), .03), V(x - .1, -.002, z - .1), V(x + .1, .19, z + .1), .012, 300, 'metall', EISEN) for x in (-.55, .55) for z in (-.23, .23)]
    rohr([(-.80, .0, 0), (-.80, .72, 0), (-.78, .80, 0), (-.68, .80, 0), (-.66, .74, 0)], .012, 'metall', MESS, 8, 20); [rohr([(-.80, .70, s * .02), (-.80, .70, s * .09)], .011, 'metall', MESS, 8) for s in (-1, 1)]
def toilette(o):
    def fn(P): y, z = P[..., 1], P[..., 2]; q = np.hypot(P[..., 0], np.maximum(np.abs(z - .10) - .07, 0)); k = .105 + .075 * glatt(y, .16, .38); d = np.maximum(q - k, np.maximum(y - .40, -y)); innen = np.maximum(q - .135 * glatt(y, .16, .34), .18 - y); return np.maximum(verb(d, np.maximum(q - .125, np.abs(y - .02) - .02), .05), -innen)
    sdf(fn, V(-.21, -.002, -.20), V(.21, .42, .38), .013, 2600, 'glatt', WEISS); sdf(lambda P: np.maximum(np.maximum(np.hypot(P[..., 0], np.maximum(np.abs(P[..., 2] - .10) - .07, 0)) - .190, .120 - np.hypot(P[..., 0], np.maximum(np.abs(P[..., 2] - .10) - .07, 0))), np.abs(P[..., 1] - .412) - .012), V(-.21, .39, -.20), V(.21, .44, .38), .009, 1100, 'holzd', HOLZ2); box((0, .60, -.245), (.42, .36, .17), 'glatt', WEISS, b=.03); box((0, .79, -.245), (.44, .03, .19), 'glatt', WEISS, b=.012); rohr([(.16, .70, -.16), (.16, .70, -.13), (.09, .69, -.13)], .007, 'metall', STAHL, 6)
def waschbecken(o):
    def fn(P): y = P[..., 1]; a = kasten(P, V(0, .80, .02), (.30, .08, .22), .05); i = ellipse(P, V(0, .90, .04), V(.22, .14, .145)); return np.maximum(a, -i)
    sdf(fn, V(-.33, .70, -.22), V(.33, .90, .27), .013, 2600, 'glatt', WEISS); rund([(.11, 0), (.10, .03), (.065, .15), (.06, .6), (.09, .74)], (0, 0, -.04), 18, 'glatt', WEISS); [rohr([(x, .87, -.14), (x, .95, -.14), (x, .97, -.10), (x, .955, -.06)], .009, 'metall', STAHL, 8, 12) for x in (-.13, .13)]; box((.22, .885, .1), (.07, .022, .045), 'glatt', (.5, .42, .28), b=.009)
# ---------- Keller ----------
def eimer(o): rund([(0, .004), (.105, .006), (.14, .29), (.147, .295), (.138, .29), (.10, .02), (0, .018)], (0, 0, 0), 20, 'metall', (.42, .43, .43)); rohr([(-.14, .28, 0), (-.10, .17, .13), (.0, .12, .17), (.10, .17, .13), (.14, .28, 0)], .004, 'metall', STAHL, 5, 16)
def kohle(o):
    sdf(lambda P: np.maximum(P[..., 1] - .48 * np.exp(-((P[..., 0] / .55) ** 2 + ((P[..., 2] + .25) / .48) ** 2)) + .02 * rausch3(P, 20, 4) + .012 * rausch3(P, 55, 6), -P[..., 1] - .01), V(-.84, -.012, -.74), V(.95, .6, .66), .028, 5200, 'kohle', (.05, .05, .055))
    for _ in range(46): a = R.rand() * 6.28; r = .55 + .45 * R.rand(); p = (math.cos(a) * r * .8, .025, -.12 + math.sin(a) * r * .7); g = .03 + .05 * R.rand(); box((p[0], g * .4, max(p[2], -.68)), (g * 1.3, g, g), 'kohle', (.055, .055, .06), b=.012, dreh_=dreh('y', R.rand() * 3) @ dreh('x', R.rand() * .6), schritt=1)
def waschmaschine(o): box((0, .455, 0), (.60, .83, .60), 'metall', WEISS, b=.015); rund([(.20, 0), (.21, .02), (.175, .035), (.165, .02)], (0, .43, .298), 28, 'metall', STAHL, dreh('x', math.pi / 2)); rund([(.17, .012), (.10, -.03), (0, -.05)][::-1], (0, .43, .305), 24, 'glatt', (.03, .035, .04), dreh('x', math.pi / 2)); box((0, .80, .302), (.56, .10, .012), 'metall', (.35, .35, .33), b=.004); rund([(.03, 0), (.026, .025), (0, .028)], (.20, .80, .306), 14, 'metall', SCHWARZ, dreh('x', math.pi / 2)); rohr([(.2, .8, -.29), (.22, 1.3, -.33)], .012, 'metall', EISEN, 7)
def trog(o):
    sdf(lambda P: np.maximum(np.maximum(kasten(P, V(0, .70, 0), (.43, .17, .27), .03), -kasten(P, V(0, .78, 0), (.38, .20, .22), .05)), P[..., 1] - .86), V(-.46, .5, -.30), V(.46, .88, .30), .016, 2200, 'glatt', (.62, .60, .54)); [box((x, .27, z), (.05, .54, .05), 'metall', EISEN) for x in (-.36, .36) for z in (-.2, .2)]; rohr([(0, 1.05, -.30), (0, 1.05, -.16), (0, .98, -.14)], .012, 'metall', MESS, 8, 12)
def schacht(o):
    K.lage = (K.lage[0], K.lage[1], K.lage[2]); h = 2.6 if o['e'] >= 0 else 2.35
    if o.get('auslass'): box((0, 1.95, 0), (.62, .80, .62), 'metall', (.44, .45, .44), b=.006); box((0, 1.53, .06), (.66, .05, .66), 'metall', (.35, .35, .34)); return
    box((0, h / 2, 0), (.70, h, .70), 'putz', (.78, .74, .68), b=.004)
    if o.get('klappe'): box((0, 1.0, .355), (.56, .64, .030), 'holzd', HOLZ2, b=.006); box((0, 1.0, .372), (.44, .52, .020), 'holzd', np.array(HOLZ2) * 1.2, b=.006); rohr([(-.08, 1.20, .38), (-.08, 1.20, .41), (.08, 1.20, .41), (.08, 1.20, .38)], .008, 'metall', MESS, 7)
def korb(o):
    for i in range(15): y = .02 + i * .027; r = .17 + .035 * (i / 14); w = np.linspace(0, math.tau, 29); rohr(np.stack([np.cos(w) * (r + .006 * np.sin(w * 7 + i * math.pi)), w * 0 + y, np.sin(w) * (r + .006 * np.sin(w * 7 + i * math.pi))], 1), .010, 'holz', (.58, .42, .25), 5)
    kissen((0, .38, 0), (.36, .14, .36), (.52, .50, .46), prall=.8, beule=.03, seed=12)
def leine(o):
    rohr([(-2.1, 1.98, 0), (0, 1.93, 0), (2.1, 1.98, 0)], .003, 'stoff', (.5, .48, .42), 4, 12)
    for x, w, h, f in ((-1.0, .8, .95, (.62, .60, .55)), (.15, .6, .7, (.40, .16, .13)), (1.1, .9, 1.05, (.60, .57, .50))):
        nx, ny = int(w / .04), int(h / .05); u, v = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1), indexing='ij'); X_ = x + (u - .5) * w; Y_ = 1.93 - v * h; Z_ = .035 * np.sin(u * 17 + x) * v ** .6 + .02 * np.sin(u * 7 + v * 3); P = np.stack([X_, Y_, Z_], -1); n = norm(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))); q = np.arange(u.size).reshape(u.shape); i, j, k, l = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel(); t = np.concatenate([np.stack([i, j, k], 1), np.stack([i, k, l], 1)]); c = np.array(f)[None] * (1 - .5 * glatt(rausch3(P.reshape(-1, 3), 6, 4), .3, 1.3))[:, None]; uv = np.stack([u * w, v * h], -1).reshape(-1, 2); K.dazu('stoff', P.reshape(-1, 3), t, n.reshape(-1, 3), uv, c); K.dazu('stoff', P.reshape(-1, 3) - n.reshape(-1, 3) * .002, t[:, ::-1], -n.reshape(-1, 3), uv, c)
def kessel(o):
    rund([(.0, .10), (.42, .10), (.45, .14), (.45, 1.40), (.42, 1.50), (.25, 1.66), (.10, 1.70), (.10, 2.36)], (0, 0, 0), 28, 'metall', (.24, .16, .12)); [rund([(.452, y), (.465, y + .01), (.465, y + .04), (.452, y + .05)], (0, 0, 0), 28, 'metall', EISEN) for y in (.18, .78, 1.34)]; box((0, .62, .45), (.36, .34, .05), 'metall', EISEN, b=.012); rund([(0, .0), (.11, .002), (.12, .02), (.09, .035), (0, .04)], (0, 1.10, .445), 20, 'metall', MESS, dreh('x', math.pi / 2)); rund([(.095, .030), (0, .042)], (0, 1.10, .445), 20, 'glatt', (.7, .66, .55), dreh('x', math.pi / 2)); [box((x, .05, z), (.10, .12, .10), 'metall', EISEN) for x in (-.28, .28) for z in (-.28, .28)]
    for i in range(5): box((-.11 + i * .055, .62, .478), (.022, .20, .008), 'glut', (1., .30, .06), b=.002)
    rohr([(-.40, .45, -.1), (-.62, .45, -.1), (-.68, .52, -.1), (-.68, 1.9, -.1), (-.68, 2.1, -.05), (-.68, 2.16, .2), (-.68, 2.16, 3.4)], .030, 'metall', (.30, .25, .20), 10, 40); rohr([(.40, .35, 0), (.60, .35, .02), (.64, .5, .02), (.64, 2.1, .02), (.64, 2.18, .3), (.64, 2.18, 3.6)], .022, 'metall', (.42, .22, .12), 8, 34); rund([(.05, -.01), (.06, 0), (.05, .01)], (-.68, 1.25, -.06), 14, 'metall', (.5, .07, .05), dreh('x', math.pi / 2))
def tank(o): sdf(lambda P: kasten(P, V(0, .86, 0), (.88, .70, .42), .16), V(-.92, .12, -.46), V(.92, 1.6, .46), .04, 2400, 'metall', (.22, .26, .22)); [box((x, .09, 0), (.08, .18, .7), 'metall', EISEN) for x in (-.6, .6)]; rohr([(.5, 1.5, 0), (.5, 2.0, 0), (.5, 2.25, -.2)], .025, 'metall', EISEN, 8, 12); rund([(.07, 1.55), (.07, 1.59), (0, 1.6)], (-.3, 0, 0), 14, 'metall', EISEN)
def sicherungskasten(o): box((0, 1.5, -.02), (.46, .60, .06), 'metall', (.33, .35, .33), b=.008); box((0, 1.5, .012), (.40, .54, .012), 'metall', (.10, .10, .10), b=.002); [rund([(.026, 0), (.024, .022), (.012, .03), (0, .03)], (-.13 + i * .087, 1.64, .018), 12, 'glatt', (.66, .62, .52), dreh('x', math.pi / 2)) for i in range(4)]; rohr([(0, 1.8, -.02), (0, 2.34, -.02)], .016, 'metall', EISEN, 8); rohr([(.1, 1.8, -.02), (.1, 2.34, -.02)], .011, 'metall', EISEN, 8)
def rohre(o): rohr([(.25, 2.18, .1), (.25, 2.18, 4.85)], .035, 'metall', (.28, .25, .22), 9); rohr([(.40, 2.22, .1), (.40, 2.22, 4.85)], .020, 'metall', (.40, .21, .12), 8)
def werkbank(o):
    w, d = o['w'], .74; f = (.62, .48, .34); [box((0, .87, -d / 2 + d / 4 * (i + .5)), (w, .06, d / 4 - .004), 'holz', f, b=.005) for i in range(4)]
    for x in (-1, 1):
        for z in (-1, 1): box((x * (w / 2 - .08), .42, z * (d / 2 - .08)), (.09, .84, .09), 'holz', f)
        box((x * (w / 2 - .08), .24, 0), (.05, .09, d - .2), 'holz', f)
    box((0, .26, 0), (w - .1, .025, d - .1), 'holz', f); box((0, 1.45, -d / 2 + .012), (w - .2, .75, .016), 'holz', (.5, .42, .33)); box((w / 2 - .30, .955, .22), (.10, .11, .16), 'metall', (.14, .17, .19), b=.01); box((w / 2 - .30, 1.0, .33), (.13, .07, .03), 'metall', (.14, .17, .19)); rohr([(w / 2 - .30, .95, .34), (w / 2 - .30, .95, .44)], .012, 'metall', STAHL, 8); rohr([(w / 2 - .38, .95, .44), (w / 2 - .22, .95, .44)], .006, 'metall', STAHL, 6)
    for i, (l, k) in enumerate(((.28, 0), (.22, 1), (.30, 0), (.25, 2), (.20, 1))):  # Werkzeug an der Wand
        x = -w / 2 + .35 + i * .28; y = 1.66; z = -d / 2 + .035; rohr([(x, y, z), (x, y - l, z)], .011, 'holz' if k != 1 else 'metall', (.55, .30, .16) if k != 1 else STAHL, 7); box((x, y - (0 if k == 0 else l), z), ((.11, .03, .028) if k == 0 else (.045, .055, .012) if k == 1 else (.03, .24, .006)), 'metall', STAHL, b=.004)
    karton((-.5, .275, 0), (.4, .25, .35)); rund([(0, 0), (.07, .002), (.07, .15), (0, .154)], (-.75, .9, -.2), 14, 'metall', (.16, .22, .24))
def truhe(o): pass
def safe(o): pass
