# Baut Hand, Beine, Litze und Kleinteile aus Formeln (nur Rechnen, keine fremden Modelle).
# python werkzeug/formen.py -- assets [hand beine litze dinge wunde]
# Format je Datei: 4 Byte Kopflänge, Kopf (JSON: n, dreiecke, knochen), dann Ort f32x3, Normale i8x4, Farbe u8x4 (rgb linear->sRGB, a = Schatten),
#                  Stoff u8x4 (Rauheit, Metall, Leuchten, 0), Knochen u8x4, Gewicht u8x4, Dreiecke u32
import sys, json, math, os
import numpy as np, bpy
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
AUS = sys.argv[sys.argv.index('--') + 1]; NUR = sys.argv[sys.argv.index('--') + 2:]; R = np.random.RandomState(5)
V = lambda *a: np.array(a, float)
def norm(a): return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)
def glatt(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)

# ---------- Abstandsfunktionen ----------
def kapsel(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb; ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ellipse(p, m, r): q = (p - m) / r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / r, axis=-1); return k0 * (k0 - 1) / (k1 + 1e-9)
def kasten(p, m, b, r=0): q = np.abs(p - m) - (np.array(b) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def verb(a, b, k): h = np.clip(k - np.abs(a - b), 0, None) / k; return np.minimum(a, b) - h * h * k * .25
def rausch3(p, f, seed=0):
    r = np.random.RandomState(seed); a = 0
    for i in range(7): w = norm(r.randn(3)) * f * (0.6 + 0.8 * r.rand()); a = a + np.sin(p @ w + r.rand() * 6.28)
    return a / 3.2
def flaeche(sdf, lo, hi, d, ziel, ganz=False):
    """Formel -> Dreiecksnetz, auf 'ziel' Dreiecke vereinfacht"""
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / d).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * d for i in range(3)]; w = np.empty(n, np.float32)
    for i, x in enumerate(ax[0]):
        g = np.stack(np.meshgrid([x], ax[1], ax[2], indexing='ij'), -1)[0]; w[i] = sdf(g)
    v, f, _, _ = marching_cubes(w, 0, spacing=(d, d, d)); v = v + lo; f = f[:, ::-1]
    e = v[f]; vol = np.einsum('ij,ij->i', e[:, 0], np.cross(e[:, 1], e[:, 2])).sum(); f = f if vol > 0 else f[:, ::-1]
    if ganz:  # lose Splitter weg
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        _, l = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (len(v),) * 2)); f = f[l[f[:, 0]] == np.bincount(l).argmax()]; b = np.unique(f); neu = np.zeros(len(v), int); neu[b] = np.arange(len(b)); v, f = v[b], neu[f]
    if len(f) > ziel:
        me = bpy.data.meshes.new('x'); me.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('x', me); bpy.context.scene.collection.objects.link(o)
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ziel / len(f); q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q.calc_loop_triangles()
        v = np.array([x.co[:] for x in q.vertices]); f = np.array([t.vertices[:] for t in q.loop_triangles]); bpy.data.objects.remove(o)
    return v, f
def steigung(sdf, v, e=4e-4):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float); return norm(sum(sdf(v + q * e)[..., None] * q for q in k))

# ---------- Sammeln und Schreiben ----------
class Form:
    def __init__(s, gelenke): s.g = gelenke; s.namen = list(gelenke); s.t = []; s.n = 0
    def dazu(s, v, f, n, farbe, kette, rauh=.6, metall=0., glut=0., weich=.3):
        v = np.asarray(v, float); m = len(v); a = lambda x, k=None: np.broadcast_to(np.asarray(x, float), (m,) if k is None else (m, k)).copy()
        J, W = s.binden(v, kette, weich); s.t.append((v, np.asarray(f) + s.n, n, a(farbe, 3), a(rauh), a(metall), a(glut), J, W)); s.n += m
    def binden(s, v, kette, weich):
        """kette = [(Knochen, Anfang, Ende)...]: jeder Punkt folgt dem nächsten Abschnitt, an den Gelenken weich gemischt"""
        if isinstance(kette, str): J = np.zeros((len(v), 4), int); J[:, 0] = s.namen.index(kette); W = np.zeros((len(v), 4)); W[:, 0] = 1; return J, W
        D = []; T = []
        for _, a, b in kette: ab = b - a; t = ((v - a) @ ab) / (ab @ ab); T.append(t); D.append(np.linalg.norm(v - a - np.clip(t, 0, 1)[:, None] * ab, axis=1))
        k = np.argmin(np.array(D), 0); t = np.array(T)[k, np.arange(len(v))]; ids = np.array([s.namen.index(q[0]) for q in kette]); J = np.zeros((len(v), 4), int); W = np.zeros((len(v), 4))
        nach = glatt(t, 1 - weich, 1 + weich) * (k < len(kette) - 1); vor = (1 - glatt(t, -weich, weich)) * (k > 0)
        J[:, 0] = ids[k]; J[:, 1] = ids[np.minimum(k + 1, len(ids) - 1)]; J[:, 2] = ids[np.maximum(k - 1, 0)]; W[:, 1] = nach; W[:, 2] = vor; W[:, 0] = np.clip(1 - nach - vor, 0, 1); W /= W.sum(1, keepdims=True); return J, W
    def schreiben(s, name, weite=.05, dunkel=1.0):
        z = [np.concatenate([t[i] for t in s.t]) for i in range(9)]; v, f, n, c, ra, me, gl, J, W = z
        # Schatten aus der Dichte der Nachbarn
        baum = cKDTree(v); idx = R.permutation(len(v))[:min(len(v), 60000)]; k = min(64, len(v)); d, nb = baum.query(v, k=k, distance_upper_bound=weite); ok = np.isfinite(d); nb = np.where(ok, nb, 0)
        r = v[nb] - v[:, None]; fl = np.einsum('ijk,ik->ij', r, n) / (np.where(ok, d, 1) + 1e-6); a = (np.clip(fl - .12, 0, 1) * ok * (1 - np.where(ok, d, weite) / weite)).sum(1) / np.maximum(ok.sum(1), 8); ao = np.clip(1 - a * 3.4 * dunkel, .12, 1)
        srgb = np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); u8 = lambda x: (np.clip(x, 0, 1) * 255).round().astype(np.uint8)
        kopf = json.dumps({'n': len(v), 'dreiecke': len(f), 'knochen': [{'name': q, 'eltern': e, 'ort': [round(float(x), 5) for x in o]} for q, (e, o) in s.g.items()]}).encode(); kopf += b' ' * (-(len(kopf) + 4) % 4)
        Wi = (W * 255).round().astype(int); Wi[:, 0] += 255 - Wi.sum(1)
        with open(f'{AUS}/{name}.form', 'wb') as h:
            h.write(np.uint32(len(kopf)).tobytes() + kopf + v.astype('<f4').tobytes() + np.concatenate([n * 127, n[:, :1] * 0], 1).round().astype(np.int8).tobytes() + u8(np.concatenate([srgb, ao[:, None]], 1)).tobytes()
                    + u8(np.stack([ra, me, gl, gl * 0], 1)).tobytes() + J.astype(np.uint8).tobytes() + Wi.astype(np.uint8).tobytes() + f.astype('<u4').tobytes())
        print(name, len(v), 'Punkte', len(f), 'Dreiecke', os.path.getsize(f'{AUS}/{name}.form') // 1024, 'KB', 'von', v.min(0).round(2), 'bis', v.max(0).round(2))

def kurve(pkte, n):
    """Catmull-Rom durch die Punkte, gleichmäßig verteilt"""
    p = np.array(pkte, float); p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); o = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]; a, b, c, d = p[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    o = np.concatenate(o + [p[-2:-1]]); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]); s = np.linspace(0, l[-1], n); return np.stack([np.interp(s, l, o[:, k]) for k in range(3)], 1)
def rahmen(m):
    t = norm(np.gradient(m, axis=0)); a = np.cross(t[0], V(0, 0, 1) if abs(t[0][2]) < .9 else V(1, 0, 0)); a /= np.linalg.norm(a); A = [a]
    for i in range(1, len(m)): a = A[-1] - t[i] * (A[-1] @ t[i]); A.append(a / (np.linalg.norm(a) + 1e-9))
    A = np.array(A); return t, A, np.cross(t, A)
def schlauch(m, r, seiten=6):
    """Rohr entlang der Mittellinie m, mit geschlossenen Enden"""
    t, a, b = rahmen(m); r = np.broadcast_to(r, (len(m),)); w = np.arange(seiten) / seiten * math.tau
    n = a[:, None] * np.cos(w)[None, :, None] + b[:, None] * np.sin(w)[None, :, None]; v = (m[:, None] + n * r[:, None, None]).reshape(-1, 3); f = []
    for i in range(len(m) - 1):
        for j in range(seiten): q, z = i * seiten + j, i * seiten + (j + 1) % seiten; f += [(q, z, z + seiten), (q, z + seiten, q + seiten)]
    k = len(v); v = np.concatenate([v, [m[0] - t[0] * r[0] * .5, m[-1] + t[-1] * r[-1] * .5]]); L = (len(m) - 1) * seiten
    for j in range(seiten): z = (j + 1) % seiten; f += [(k, z, j), (k + 1, L + j, L + z)]
    return v, np.array(f), np.concatenate([n.reshape(-1, 3), [-t[0], t[-1]]])

# ================= Hand: rechte Hand, Finger +Y, Handrücken +Z, Daumen -X, Handgelenk im Ursprung =================
FINGER = {'zeige': (V(-.029, .092, .001), (.043, .026, .021), .0092, -.10), 'mittel': (V(-.008, .097, .003), (.048, .030, .022), .0095, -.015), 'ring': (V(.013, .092, .001), (.044, .028, .022), .0089, .06), 'klein': (V(.031, .081, -.003), (.034, .020, .019), .0078, .16)}
def hand():
    g = {'arm': (None, V(0, 0, 0)), 'hand': ('arm', V(0, 0, 0))}; ketten = {}
    for n, (o, l, r, sp) in FINGER.items():
        d = norm(V(sp, 1, -.10)); p = o; e = 'hand'; ketten[n] = [('hand', V(o[0] * .45, .02, 0), o)]
        for i, L in enumerate(l): q = p + d * L; g[f'{n}{i}'] = (e, p); ketten[n].append((f'{n}{i}', p, q)); e = f'{n}{i}'; p = q; d = norm(d + V(0, 0, -.07))
    p = V(-.021, .022, -.008); e = 'hand'; ketten['daumen'] = []
    for i, (L, d) in enumerate(((.044, V(-.74, .62, -.28)), (.033, V(-.52, .82, -.24)), (.026, V(-.40, .90, -.20)))): q = p + norm(d) * L; g[f'daumen{i}'] = (e, p); ketten['daumen'].append((f'daumen{i}', p, q)); e = f'daumen{i}'; p = q
    def ein_finger(P, n):
        k = ketten[n]; r = FINGER[n][2] if n != 'daumen' else .0112; k = k[1:] if n != 'daumen' else k; s = None
        for i, (_, a, b) in enumerate(k):
            r0, r1 = r * (1.10 - .11 * i), r * (1.00 - .11 * i); c = kapsel(P, a, b, r0, r1); s = c if s is None else verb(s, c, .005)
            if i: s = verb(s, np.linalg.norm(P - a - V(0, 0, r * .12), axis=-1) - r0 * .97, .008)   # Gelenk
            s = verb(s, ellipse(P, (a + b) / 2 - V(0, 0, r * .34), V(r * .82, np.linalg.norm(b - a) * .46, r * .74)), .007) # Polster
        a, b = k[-1][1:]; d = norm(b - a); m = b - d * r * .35 + V(0, 0, r * .72); u = norm(np.cross(d, V(0, 0, 1))); q = P - m
        lx, ly = q @ u, q @ d; hz = q[..., 2] + lx ** 2 * 45 + np.clip(ly, 0, 1) ** 2 * 42 - r * .07
        rand_ = (np.abs(lx / (r * .66)) ** 3.2 + np.abs(ly / (r * .80)) ** 3.2) ** (1 / 3.2) - 1; nagel = np.maximum(rand_ * r * .66, np.abs(hz) - .0013)
        # Nagelbett leicht eingesenkt, Platte liegt gewölbt darin, Falz rundum
        s = s + .0007 * np.exp(-(rand_ / .09) ** 2) * (q[..., 2] > -.002) * (np.linalg.norm(q, axis=-1) < r * 1.9); s = np.minimum(s, np.maximum(rand_ * r * .66, np.abs(hz - .0002) - .0007)); return s, nagel
    knoechel = [o for o, *_ in FINGER.values()]
    def rumpf(P):
        s = None
        for i, (n, (o, *_)) in enumerate(FINGER.items()): c = kapsel(P, V(o[0] * .50, .004, -.002), o - V(0, .002, .003), .0135, .0118 if i < 3 else .0108); s = c if s is None else verb(s, c, .012)
        s = verb(s, ellipse(P, V(-.021, .036, -.012), V(.019, .030, .0145)), .014); s = verb(s, ellipse(P, V(.024, .036, -.011), V(.014, .034, .012)), .012)
        for o in knoechel: s = verb(s, np.linalg.norm(P - o - V(0, -.002, .0045), axis=-1) - .0072, .008); s = verb(s, kapsel(P, V(o[0] * .3, .02, .0085), o + V(0, -.012, .0082), .0016, .0022), .008)
        for ad in ([V(-.016, .004, .0125), V(-.012, .030, .0150), V(-.018, .058, .0140), V(-.019, .084, .0115)], [V(-.012, .030, .0150), V(.000, .050, .0155), V(.002, .078, .0135)], [V(.016, .000, .0115), V(.014, .026, .0140), V(.022, .052, .0125), V(.022, .080, .0100)], [V(.014, .026, .0140), V(.004, .040, .0150)]):
            for a_, b_ in zip(ad[:-1], ad[1:]): s = verb(s, kapsel(P, a_ - V(0, 0, .0022), b_ - V(0, 0, .0022), .0013), .0055)
        q = P * V(1, 1, 1.32); return verb(s, kapsel(q, V(0, -.10, -.001), V(0, .006, -.001), .0275, .0265), .016)
    def haut(P):
        s = rumpf(P)
        for n in ['zeige', 'mittel', 'ring', 'klein']: s = verb(s, ein_finger(P, n)[0], .0042)
        s = verb(s, ein_finger(P, 'daumen')[0], .011)
        falten = 0
        for n, k in ketten.items():
            for i, (_, a, b) in enumerate(k):
                if i == 0: continue
                d = norm(b - a); t = (P - a) @ d; nah = np.exp(-(np.linalg.norm(P - a, axis=-1) / .012) ** 4); ob_ = glatt(P[..., 2] - a[2], -.001, .004); welle = t + .0009 * np.sin(P[..., 0] * 700 + i); falten = falten + nah * (ob_ * np.exp(-((np.mod(welle + .006, .0024) - .0012) / .00045) ** 2) * np.exp(-(t / .0042) ** 2) * .0007 + (1 - ob_) * (np.exp(-(welle / .0006) ** 2) + .6 * np.exp(-((welle - .0024) / .0005) ** 2)) * .0008)
        inn = glatt(-P[..., 2], .003, .008); x = P[..., 0]; y = P[..., 1]
        for y0, k, kr, x0, x1 in ((.070, .22, 5., -.020, .036), (.056, -.02, 5., -.032, .024)): falten = falten + np.exp(-((y - y0 - x * k - kr * x * x) / .0015) ** 2) * inn * glatt(x, x0, x0 + .014) * (1 - glatt(x, x1 - .016, x1)) * .0006
        falten = falten + np.exp(-((np.hypot(x + .034, (y - .030) * .8) - .030) / .0015) ** 2) * inn * glatt(x, -.024, -.012) * glatt(y, .004, .02) * (1 - glatt(y, .045, .06)) * .0006
        for y0 in (-.004, -.0085): falten = falten + np.exp(-((y - y0 - 3 * x * x) / .0011) ** 2) * inn * .0003
        falten = falten - .00022 * rausch3(P, 330, 12) * glatt(P[..., 2], 0, .006) * .5
        return s + falten
    v, f = flaeche(haut, (-.095, -.09, -.05), (.06, .205, .035), .0008, 26000); n = steigung(haut, v); F = Form(g)
    nagel = np.min([ein_finger(v, k)[1] for k in ketten], 0)
    c = np.tile(V(.47, .245, .155), (len(v), 1)); innen = glatt(-n[:, 2], .1, .8); c = c * (1 - innen[:, None]) + V(.56, .29, .20) * innen[:, None]
    rot = np.zeros(len(v))
    for k in ketten.values():
        for i, (_, a, b) in enumerate(k): rot = np.maximum(rot, np.exp(-(np.linalg.norm(v - (a if i or k[0][0] != 'hand' else b) - V(0, 0, .006), axis=1) / .0085) ** 2))
        rot = np.maximum(rot, .8 * np.exp(-(np.linalg.norm(v - k[-1][2], axis=1) / .012) ** 2))
    c *= 1 - rot[:, None] * V(.02, .30, .30); c *= (1 + .07 * rausch3(v, 160, 3) + .05 * rausch3(v, 420, 4))[:, None]
    schmutz = glatt(rausch3(v, 95, 8), .35, 1.1) * .4; c *= (1 - schmutz * .75)[:, None]
    na = glatt(-nagel, -.0003, .0003) * (n[:, 2] > .2); c = c * (1 - na[:, None]) + V(.56, .315, .235) * na[:, None]; saum = np.exp(-(nagel / .0007) ** 2); c *= (1 - .55 * saum)[:, None]
    for k in ketten.values():  # heller Nagelrand, Dreck darunter
        d_ = norm(k[-1][2] - k[-1][1]); r_ = np.linalg.norm(k[-1][2] - k[-1][1]) * 0 + (.0112 if k[0][0] == 'daumen0' else .0088); vorn = glatt((v - k[-1][2]) @ d_, r_ * .36, r_ * .44) * na * (np.linalg.norm(v - k[-1][2], axis=1) < .014); c = c * (1 - .8 * vorn[:, None]) + .8 * V(.46, .36, .26) * vorn[:, None]
    ad = np.exp(-((rausch3(v * V(1, .35, 1), 190, 21)) / .10) ** 2) * glatt(n[:, 2], .3, .9) * (v[:, 1] < .09) * .16; c = c * (1 - ad[:, None]) + V(.25, .20, .19) * ad[:, None]
    ganz = [('arm', V(0, -.3, 0), V(0, -.005, 0)), ('hand', V(0, -.005, 0), V(0, .09, 0))]
    # nächster Finger bestimmt die Kette
    d = np.array([ein_finger(v, k)[0] if k != 'x' else 0 for k in ketten]); naechst = np.argmin(d, 0); dmin = d.min(0); wahl = np.where((dmin < .0028) & (v[:, 1] > .012), naechst, 9)
    J = np.zeros((len(v), 4), int); W = np.zeros((len(v), 4)); namen = list(ketten)
    for q in range(10):
        m = wahl == q
        if q > 4 and q != 9 or not m.any(): continue
        J[m], W[m] = F.binden(v[m], ganz if q == 9 else (ketten[namen[q]] if q < 4 else [('hand', V(0, .0, 0), g['daumen0'][1])] + ketten['daumen']), .22)
    # Gewichte über die Nachbarn glätten
    B = np.zeros((len(v), len(g))); np.add.at(B, (np.arange(len(v))[:, None], J), W); d, nb = cKDTree(v).query(v, k=14); ok = d < .0065
    # nur mit Nachbarn mischen, die in dieselbe Richtung zeigen (Finger kleben sonst aneinander)
    ok &= np.einsum('ijk,ik->ij', n[nb], n) > .35
    for _ in range(3): B = (B[nb] * ok[..., None]).sum(1) / ok.sum(1)[:, None]
    J = np.argsort(-B, 1)[:, :4]; W = np.take_along_axis(B, J, 1); W /= W.sum(1, keepdims=True)
    F.dazu(v, f, n, c, 'hand', rauh=.56 - na * .26 + schmutz * .2); t = list(F.t[-1]); t[7], t[8] = J, W; F.t[-1] = tuple(t)
    # Ärmel: Arbeitsjacke mit Bündchen und Falten
    def aermel(P):
        y = P[..., 1]; q = P * V(1, 1, 1.14); weg = (-y - .052); r = .0375 + .012 * glatt(weg, .02, .30) + .0026 * np.sin(y * 150 + 2.2 * np.sin(np.arctan2(P[..., 2], P[..., 0]) + y * 11)) * glatt(weg, .035, .07) * (1 - .5 * glatt(weg, .12, .3))
        b = (weg > -.004) & (weg < .036); r = np.where(b, .0355 + .0009 * np.sin(np.arctan2(P[..., 2], P[..., 0]) * 44), r); rr = np.hypot(q[..., 0], q[..., 2]); r = r + .0010 * rausch3(P, 90, 6)
        return np.maximum(np.maximum(np.abs(rr - r) - .0024, y + .050), -.50 - y)
    v, f = flaeche(aermel, (-.065, -.51, -.06), (.065, -.045, .06), .0021, 4200); n = steigung(aermel, v, 1e-3); y = v[:, 1]; b = y > -.090
    c = np.where(b[:, None], V(.018, .019, .022), V(.040, .050, .046)) * (1 + .22 * rausch3(v, 210, 7) + .16 * rausch3(v, 40, 9))[:, None]; naht = np.exp(-((y + .096) / .0016) ** 2); c = c * (1 - .5 * naht[:, None]); inn = np.einsum('ij,ij->i', n[:, [0, 2]], v[:, [0, 2]]) < 0; c[inn] *= .25
    g['ellbogen'] = ('arm', V(0, -.25, 0)); F.namen.append('ellbogen'); F.dazu(v, f, n, c, [('arm', V(0, 0, 0), V(0, -.25, 0)), ('ellbogen', V(0, -.25, 0), V(0, -.51, 0))], rauh=.92, weich=.5); F.schreiben('hand', .016, .8)

# ================= Beine: Jackensaum, Arbeitshose, Stiefel. Blick nach -Z, y oben, Füße auf 0 =================
def beine():
    g = {'becken': (None, V(0, .95, 0))}
    for s, x in (('L', -1), ('R', 1)): g['schenkel' + s] = ('becken', V(.095 * x, .92, 0)); g['wade' + s] = ('schenkel' + s, V(.10 * x, .49, -.01)); g['fuss' + s] = ('wade' + s, V(.105 * x, .09, .02))
    F = Form(g)
    for s, x in (('L', -1), ('R', 1)):
        H, K, A = g['schenkel' + s][1], g['wade' + s][1], g['fuss' + s][1]; kette = [('schenkel' + s, H, K), ('wade' + s, K, A), ('fuss' + s, A, A + V(.01 * x, -.05, -.17))]
        def hose(P):
            y = P[..., 1]; d = verb(kapsel(P, H, K, .087, .064), kapsel(P, K, A + V(0, .03, 0), .063, .056), .04); d = verb(d, ellipse(P, K + V(0, .0, -.018), V(.058, .075, .058)), .03)
            w = np.arctan2(P[..., 2] - .0, P[..., 0] - K[0]); f = .0042 * np.sin(y * 95 + 2.6 * np.sin(w * 1.0 + y * 9)) * (np.exp(-((y - .50) / .08) ** 2) + 1.25 * np.exp(-((y - .15) / .075) ** 2) + .4 * np.exp(-((y - .84) / .07) ** 2)); return np.maximum(d + f + .0016 * rausch3(P, 60, 2), .105 - y)
        v, f = flaeche(hose, H + V(-.12, -.85, -.12), H + V(.12, .10, .12), .0052, 3000); n = steigung(hose, v, 2e-3)
        c = V(.036, .042, .056) * (1 + .20 * rausch3(v, 70, 4) + .16 * rausch3(v, 260, 5))[:, None]; knie = np.exp(-(np.linalg.norm(v - K - V(0, .01, -.05), axis=1) / .06) ** 2); c = c + knie[:, None] * V(.035, .032, .028); naht = np.exp(-((np.abs(np.arctan2(v[:, 2] - .0, (v[:, 0] - K[0]) * x))) / .035) ** 2); c *= (1 - .4 * naht)[:, None]; c = c + (glatt(.26 - v[:, 1], 0, .16) * .5)[:, None] * V(.05, .042, .03); F.dazu(v, f, n, c, kette, .93, weich=.2)
        def stiefel(P):
            q = P - V(A[0] + .008 * x, 0, 0); y, z = q[..., 1], q[..., 2]; br = .041 + .009 * np.exp(-((z + .125) / .06) ** 2); qq = q / np.stack([br / .046, y * 0 + 1, y * 0 + 1], -1)
            d = verb(kapsel(qq, V(0, .058, .035), V(0, .050, -.135), .046, .042), kapsel(q, V(0, .08, .025), V(0, .20, .022), .050, .053), .05); d = verb(d, ellipse(qq, V(0, .060, -.140), V(.044, .038, .055)), .02)
            zunge = np.exp(-((z + .035 - (y - .10) * .55) / .055) ** 2) * (y > .07); d = d + .0022 * np.sin((y * .8 - z) * 230) * zunge * (np.abs(q[..., 0]) < .024) - .003 * np.exp(-((y - .195) / .008) ** 2)
            so = np.maximum(np.maximum(np.abs(y - .013) - .013, 0), 0); sohle = np.maximum(np.minimum(kapsel(q * V(1, 0, 1), V(0, 0, .035), V(0, 0, -.135), .050, .053), 1), np.abs(y - .0135) - .0135 + .0025 * (np.sin(z * 260) > 0) * (y < .008)); return np.maximum(verb(np.maximum(d, .02 - y), sohle, .003), -np.minimum(np.linalg.norm(q[..., [0, 2]] - V(0, .022), axis=-1) - .044, 1) - (y < .19) * 9)
        v, f = flaeche(stiefel, V(A[0] - .075, -.004, -.21), V(A[0] + .075, .235, .10), .0036, 3600); n = steigung(stiefel, v, 1.5e-3); q = v - V(A[0] + .008 * x, 0, 0)
        c = V(.050, .027, .016) * (1 + .22 * rausch3(v, 80, 14) + .18 * rausch3(v, 300, 15))[:, None]; c = np.where((v[:, 1] < .029)[:, None], V(.014, .013, .012), c); kappe = glatt(rausch3(v, 130, 11) + 1.6 * np.exp(-((v[:, 2] + .18) / .04) ** 2), 1.1, 1.8); c = c + kappe[:, None] * V(.05, .04, .032) * (v[:, 1] > .03)[:, None]
        band = np.exp(-(((q[:, 1] * .8 - q[:, 2]) * 230 % math.tau - 4.71) / .9) ** 2) * (np.abs(q[:, 0]) < .023) * (v[:, 1] > .085) * (v[:, 2] < .0); c = c * (1 - band[:, None]) + V(.17, .13, .08) * band[:, None]; c *= (1 - .4 * glatt(.05 - v[:, 1], 0, .05))[:, None]; F.dazu(v, f, n, c, 'fuss' + s, .56 + kappe * .25)
    def jacke(P):
        y = P[..., 1]; q = P * V(1, 1, 1.32); r = .152 + .016 * np.exp(-((y - .90) / .05) ** 2); d = np.maximum(np.hypot(q[..., 0], q[..., 2]) - r - .010 * glatt(y, 1.0, 1.25), np.abs(y - 1.04) - .19); w = np.arctan2(P[..., 2], P[..., 0]); d = d + .005 * np.sin(y * 60 + 2 * np.sin(w * 2)) + .003 * rausch3(P, 40, 3)
        spalt = np.exp(-(P[..., 0] / .004) ** 2) * (P[..., 2] < 0) * .006; innen = np.maximum(np.hypot(q[..., 0], q[..., 2]) - r + .012, y - .90); return np.maximum(verb(d + spalt, d + .01, .005), -innen)
    v, f = flaeche(jacke, (-.21, .83, -.17), (.21, 1.25, .17), .0055, 3000); n = steigung(jacke, v, 2e-3); c = V(.040, .050, .046) * (1 + .18 * rausch3(v, 60, 7) + .18 * rausch3(v, 240, 9))[:, None]; c *= (1 - .6 * np.exp(-(v[:, 0] / .006) ** 2) * (v[:, 2] < 0) - .4 * np.exp(-((v[:, 1] - .872) / .004) ** 2))[:, None]; F.dazu(v, f, n, c, 'becken', .93); F.schreiben('beine', .05, .8)

# ================= Litze: Wesen aus Kabelbündeln mit halber Blechmaske. Blick nach +Z =================
KABEL = [(V(.014, .014, .016), .40), (V(.030, .031, .034), .16), (V(.17, .012, .010), .17), (V(.022, .085, .080), .08), (V(.24, .15, .03), .07), (V(.085, .080, .072), .07), (V(.26, .10, .035), .05)]
def kabelfarbe():
    a = R.rand() * sum(k[1] for k in KABEL)
    for i, (c, w) in enumerate(KABEL):
        a -= w
        if a <= 0: return c * (.75 + .5 * R.rand()), (.42 if i < 6 else .32), (0. if i < 6 else .85)
    return KABEL[0][0], .42, 0.
def litze():
    g = {'huefte': (None, V(0, 1.10, 0)), 'bauch': ('huefte', V(0, 1.24, -.01)), 'brust': ('bauch', V(0, 1.44, -.04)), 'hals': ('brust', V(0, 1.72, -.03)), 'kopf': ('hals', V(0, 1.85, .02)), 'kiefer': ('kopf', V(0, 1.885, .02))}
    for s, x in (('L', 1), ('R', -1)):
        g['arm' + s] = ('brust', V(.185 * x, 1.63, -.035)); g['elle' + s] = ('arm' + s, V(.285 * x, 1.25, -.075)); g['hand' + s] = ('elle' + s, V(.335 * x, .87, .035))
        for i in range(4): g[f'finger{s}{i}'] = ('hand' + s, V((.335 + (i - 1.5) * .012 * 1) * x, .80, .05 + (i - 1.5) * -.022))
        g['bein' + s] = ('huefte', V(.085 * x, 1.06, 0)); g['wade' + s] = ('bein' + s, V(.125 * x, .57, .05)); g['fuss' + s] = ('wade' + s, V(.135 * x, .09, -.03))
    F = Form(g); O = {k: v[1] for k, v in g.items()}
    def buendel(pkte, kette, zahl, radius, dick=(.0062, .0125), dreh=5., schritte=34, wild=.35, seiten=6, weich=.18):
        """Kabel, die sich um eine Mittellinie winden; radius(s) = Dicke des Bündels"""
        m = kurve(pkte, schritte); t, a, b = rahmen(m); s = np.linspace(0, 1, schritte)
        for i in range(zahl):
            r = dick[0] + (dick[1] - dick[0]) * R.rand() ** 1.6; w = i * 2.39996 + s * dreh * (1 if R.rand() < .82 else -1) * (.7 + .6 * R.rand()) + .5 * np.sin(s * 9 * R.rand() + R.rand() * 6); q = np.sqrt((i + .5) / zahl); q = max(q, .45) if zahl > 5 else q
            rad = radius(s) * q * (1 + wild * .45 * np.sin(s * (5 + 9 * R.rand()) + 6.28 * R.rand())); p = m + a * (np.cos(w) * rad)[:, None] + b * (np.sin(w) * rad)[:, None]; v, f, n = schlauch(p, r, seiten); c, ra, me = kabelfarbe()
            F.dazu(v, f, n, c * (1 + .15 * rausch3(v, 60, i))[:, None], kette, ra + .12 * R.rand(), me, weich=weich)
    def schlaufe(a, b, aus, kette, zahl, streu, dick=.007):
        for _ in range(zahl): m = (a + b) / 2 + aus * (.6 + .8 * R.rand()) + R.randn(3) * streu; v, f, n = schlauch(kurve([a + R.randn(3) * streu * .4, a * .7 + m * .3 + R.randn(3) * streu * .4, m, b * .7 + m * .3 + R.randn(3) * streu * .4, b + R.randn(3) * streu * .4], 20), dick * (.7 + .6 * R.rand()), 5); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c, kette, ra, me)
    def ende(a, richtung, l, kette, n_=1):
        """loses Kabelende mit blanker Kupferspitze"""
        for _ in range(n_):
            p = [a]; d = norm(richtung + R.randn(3) * .35)
            for _ in range(4): d = norm(d + V(0, -.42, 0) + R.randn(3) * .28); p.append(p[-1] + d * l / 4)
            k = kurve(p, 16); r = .0045 + .003 * R.rand(); c, ra, me = kabelfarbe(); v, f, n = schlauch(k[:14], r, 5); F.dazu(v, f, n, c, kette, ra, me)
            for _ in range(3): q = kurve([k[13], k[14] + R.randn(3) * .004, k[15] + R.randn(3) * .010], 5); v, f, n = schlauch(q, .0011, 3); F.dazu(v, f, n, V(.55, .20, .07), kette, .3, .9)
    # Rumpf: enge Taille, weiter Brustkorb aus Bögen mit Hohlraum
    rumpf = [('huefte', V(0, 1.0, 0), O['bauch']), ('bauch', O['bauch'], O['brust']), ('brust', O['brust'], O['hals'])]
    buendel([V(0, 1.05, 0), O['bauch'], O['brust'], V(0, 1.62, -.045), O['hals']], rumpf, 15, lambda s: .072 - .022 * np.exp(-((s - .32) / .14) ** 2) - .03 * glatt(s, .5, .8), dreh=6, schritte=40)
    buendel([V(-.10, 1.06, 0), V(0, 1.10, .012), V(.10, 1.06, 0)], 'huefte', 13, lambda s: .058 + 0 * s, dreh=5, schritte=22)
    buendel([V(-.20, 1.63, -.035), V(-.08, 1.675, -.05), V(.08, 1.675, -.05), V(.20, 1.63, -.035)], 'brust', 14, lambda s: .050 + .012 * np.cos(s * 6.28), dreh=7, schritte=30)
    for i in range(9):  # Rippen
        y = 1.335 + i * .037; w = .118 + .042 * math.sin((i + 1.2) / 9.5 * 3.0); tief = .105 + .03 * math.sin(i / 8 * 3.1)
        for x in (1, -1):
            for k in range(2):
                off = R.randn(3) * .007; auf = V(.02 * x, y - .035 + R.randn() * .008, tief - .01) if i > 1 else V(.045 * x, y - .05, tief * .7); p = kurve([V(.015 * x, y + .03, -.085), V(w * x * .8, y + .025, -.075), V(w * x, y, .0), V(w * x * .72, y - .025, tief * .8), auf] + off, 20); v, f, n = schlauch(p, .0105 - .003 * k * R.rand(), 6); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c, [('bauch', O['bauch'], O['brust']), ('brust', O['brust'], O['hals'])], ra, me)
    # Herz: trübe Glasbirne im Brustkorb
    def birne(P): return verb(ellipse(P, V(0, 1.50, .032), V(.041, .050, .041)), kapsel(P, V(0, 1.54, .030), V(0, 1.575, .02), .019, .017), .02)
    v, f = flaeche(birne, (-.06, 1.42, -.03), (.06, 1.61, .09), .004, 900); n = steigung(birne, v, 1e-3); sockel = v[:, 1] > 1.548; F.dazu(v, f, n, np.where(sockel[:, None], V(.22, .17, .10), V(1, .42, .12)), 'brust', np.where(sockel, .4, .2), np.where(sockel, .9, 0), np.where(sockel, 0, .55 + .45 * np.exp(-((v[:, 1] - 1.50) / .022) ** 2)))
    # Glieder
    for s, x in (('L', 1), ('R', -1)):
        A, E, H = O['arm' + s], O['elle' + s], O['hand' + s]; ka = [('arm' + s, A, E), ('elle' + s, E, H), ('hand' + s, H, H + V(.01 * x, -.09, .02))]
        buendel([A + V(-.05 * x, .02, 0), A, (A + E) / 2 + V(.012 * x, 0, -.012), E, (E + H) / 2 + V(.008 * x, 0, .006), H, H + V(.004 * x, -.07, .014)], ka, 15, lambda s: .040 - .010 * glatt(s, .3, .9) + .013 * np.exp(-((s - .10) / .07) ** 2) + .010 * np.exp(-((s - .53) / .05) ** 2) - .008 * np.exp(-((s - .88) / .06) ** 2), dreh=9, schritte=48)
        schlaufe(A + V(0, .02, 0), A * .55 + E * .45, V(.075 * x, .02, .01), ka, 3, .02); schlaufe(A * .3 + E * .7, E * .6 + H * .4, V(.055 * x, .0, -.05), ka, 4, .016); ende(E + V(.02 * x, -.03, -.02), V(x, -.4, -.4), .22, ka, 3); ende(H + V(.01 * x, .10, 0), V(x, -.3, .2), .16, ka, 2)
        for i in range(4):  # lange Finger mit Stahlhaken
            b = O[f'finger{s}{i}']; z = b[2] - .05; k = [('hand' + s, H, b), (f'finger{s}{i}', b, b + V(.02 * x, -.30, 0))]; l = (.225, .27, .255, .20)[i]
            m = kurve([H + V(0, .0, 0), b, b + V(.026 * x, -.36 * l, z * .5 + .010), b + V(.030 * x, -.72 * l, z * .7 + .026), b + V(.012 * x, -l, z * .8 + .046)], 26); t, a, bb = rahmen(m)
            for j in range(4): w = j * 1.571 + np.linspace(0, 8, 26); r = .0072 * (1 - .4 * np.linspace(0, 1, 26)); v, f, n = schlauch(m[:22] + (a * np.cos(w)[:, None] + bb * np.sin(w)[:, None])[:22] * r[:22, None], .0052, 5); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c, k, ra, me)
            for q in (9, 15): v, f, n = schlauch(m[q:q + 3], .0125 - (q - 9) * .0002, 7); F.dazu(v, f, n, V(.20, .13, .06), k, .38, .9)
            sp = m[21]; d = norm(m[25] - m[20]); h = kurve([sp - d * .012, sp + d * .02, sp + d * .05 + V(-.010 * x, 0, .006), sp + d * .072 + V(-.030 * x, .004, .012)], 12); v, f, n = schlauch(h, np.linspace(.0075, .0008, 12), 7); F.dazu(v, f, n, V(.30, .29, .27), k, .28, .95)
        def gelenk(P0, achse, r_, br, kn):  # Scharnier: zwei Scheiben, Bolzen, Laschen nach oben und unten
            for sx in (1, -1):
                m_ = P0 + V(br * sx, 0, 0); fn = lambda P: np.minimum(np.maximum(np.linalg.norm((P - m_)[..., 1:], axis=-1) - r_, np.abs(P[..., 0] - m_[0]) - .0035), np.minimum(np.maximum(np.linalg.norm((P - m_)[..., 1:], axis=-1) - r_ * .38, np.abs(P[..., 0] - m_[0] - .004 * sx) - .006), np.minimum(kasten(P, m_ + V(-.001 * sx, r_ * 1.7, 0), (.0028, r_ * 1.3, r_ * .42), .002), kasten(P, m_ + V(-.001 * sx, -r_ * 1.7, 0), (.0028, r_ * 1.3, r_ * .42), .002)))) - .0006
                v, f = flaeche(fn, m_ - V(.014, r_ * 3.2, r_ * 1.2), m_ + V(.014, r_ * 3.2, r_ * 1.2), .0026, 1100); n = steigung(fn, v, 9e-4); ab = glatt(rausch3(v, 120, 71) + .5 * rausch3(v, 330, 72), .0, .9); F.dazu(v, f, n, V(.20, .195, .185) * (1 - ab[:, None]) + V(.13, .060, .028) * ab[:, None], kn, .34 + .5 * ab, .92 - .75 * ab, weich=.02)
        def band(m_, kn, r_, h_, farbe):  # Isolierband, mehrfach gewickelt
            i0, i1 = kn; t, a, b = rahmen(m_); w = np.linspace(0, math.tau * 3.2, 90); k_ = np.linspace(i0, i1, 90); ip = lambda z_: np.stack([np.interp(k_, np.arange(len(m_)), z_[:, q]) for q in range(3)], 1); mm, aa, bb = ip(m_), ip(a), ip(b); ri = aa * np.cos(w)[:, None] + bb * np.sin(w)[:, None]; tt = norm(ip(t)); v0 = mm + ri * (r_ + .0016 * np.sin(w * 2.3))[:, None]; v = np.concatenate([v0 - tt * h_, v0 + tt * h_]); n = np.concatenate([ri, ri]); f = []
            for i in range(89): f += [(i, i + 1, i + 91), (i, i + 91, i + 90)]
            e_ = v[np.array(f)]; f = np.array(f); f = f if (np.cross(e_[0, 1] - e_[0, 0], e_[0, 2] - e_[0, 0]) @ n[0]) > 0 else f[:, ::-1]; return v, f, n, farbe * (1 + .2 * rausch3(v, 120, 4))[:, None]
        gelenk(E + V(0, 0, .004), 0, .021, .038, ka)
        for i0, r_ in ((8, .046), (35, .038)): v, f, n, c = band(kurve([A, (A + E) / 2 + V(.012 * x, 0, -.012), E, (E + H) / 2 + V(.008 * x, 0, .006), H], 48), (i0, i0 + 2), r_, .011, V(.020, .020, .023)); F.dazu(v, f, n, c, ka, .38)
        B, K, A = O['bein' + s], O['wade' + s], O['fuss' + s]; kb = [('bein' + s, B, K), ('wade' + s, K, A), ('fuss' + s, A, A + V(.02 * x, -.04, .16))]
        buendel([B + V(-.02 * x, .05, 0), B, (B + K) / 2 + V(.010 * x, 0, .012), K, (K + A) / 2 + V(0, 0, -.022), A], kb, 18, lambda s, eng=.010 * (s == 'R'): .056 - .020 * glatt(s, .15, .95) - eng * glatt(s, .74, .88) + .010 * np.exp(-((s - .5) / .05) ** 2) + .010 * np.exp(-((s - .72) / .08) ** 2), dreh=9, schritte=46)
        gelenk(K + V(0, 0, .002), 0, .027, .050, kb)
        for i0, r_ in ((7, .058), (34, .050)): v, f, n, c = band(kurve([B, (B + K) / 2 + V(.010 * x, 0, .012), K, (K + A) / 2 + V(0, 0, -.022), A], 46), (i0, i0 + 2), r_, .013, V(.020, .020, .023) if i0 < 20 else V(.16, .15, .13)); F.dazu(v, f, n, c, kb, .42)
        schlaufe(B * .7 + K * .3, K * .8 + A * .2, V(.05 * x, 0, .035), kb, 4, .02); ende(K + V(.02 * x, -.05, -.03), V(x * .6, -.4, -.8), .24, kb, 3); ende(A + V(0, .17, -.05), V(x * .3, -.1, -1), .15, kb, 2)
        if s == 'R':  # ein Fuß steckt noch im alten Blechschuh
            A0 = V(A[0] - .004, 0, 0)
            def laib(q):  # Leisten: Ferse, Spann, runde flache Kappe
                d = verb(kapsel(q, V(0, .060, -.040), V(0, .052, .07), .046, .043), ellipse(q, V(-.006, .052, .185), V(.066, .047, .098)), .05); return verb(d, kapsel(q, V(0, .105, -.010), V(0, .062, .125), .037, .034), .045)
            def umriss(q): return laib(np.stack([q[..., 0], q[..., 1] * 0 + .046, q[..., 2]], -1))
            def schuh(P):
                q = P - A0; x_, y, z = q[..., 0], q[..., 1], q[..., 2]; w = np.arctan2(x_, z + .028)
                d = verb(laib(q), kapsel(q, V(0, .090, -.028), V(0, .150, -.030), .0585, .0600), .025)
                spann = np.exp(-((z - .085) / .045) ** 2) * (y > .055); d = d - .0022 * np.sin((z + y * .7) * 190 + 2.5 * np.sin(x_ * 45)) * spann - .0012 * rausch3(P, 62, 2)
                d = d + .0026 * np.exp(-((z - .135 - 3.5 * x_ ** 2) / .0022) ** 2) - .0014 * (z > .135 + 3.5 * x_ ** 2)     # Kappe aufgesetzt, Naht
                d = d + .0022 * np.exp(-((z + .012 + .35 * (y - .06)) / .0022) ** 2) * (y < .115) + .006 * np.exp(-(np.linalg.norm(q - V(.035, .088, .215), axis=-1) / .022) ** 2)
                u = umriss(q); d = np.maximum(d, .024 - y); d = np.maximum(d, y - .158 - .006 * np.sin(w * 3 + 1))
                innen = np.maximum(np.hypot(x_, z + .030) - .0535, .085 - y); schlitz = np.maximum(np.maximum(np.abs(x_) - .008 - .06 * np.clip(y - .09, 0, 1), .078 - y), np.maximum(-z, z - .048)); d = np.maximum(d, -innen); zunge = np.maximum(np.maximum(laib(q - V(0, .002, 0)), np.abs(x_) - .020), .05 - y); d = np.maximum(d, -np.maximum(schlitz, -(laib(q) + .010)))
                maul = np.exp(-((z - .262) / .045) ** 2) * .010 * glatt(z, .18, .24)        # die Sohle löst sich vorn
                rahmen_ = np.maximum(u - .0075, np.abs(y - .0235) - .0035); sohle = np.maximum(u - .0065, np.abs(y + maul - .0125) - .0075); absatz = np.maximum(np.maximum(u - .0055, z - .010), np.abs(y - .011) - .0110)
                return np.minimum(np.minimum(d, rahmen_ - .0006), np.minimum(sohle - .0006 + .0 * y, absatz))
            v, f = flaeche(schuh, V(A[0] - .09, -.008, -.110), V(A[0] + .08, .172, .302), .0026, 14000); n = steigung(schuh, v, 9e-4); q = v - A0; x_, y, z = q.T; kap = (z > .135 + 3.5 * x_ ** 2) & (y > .0275); fer = (z < -.012 - .35 * (y - .06)) & (y > .0275) & (y < .112)
            hohl = (np.hypot(x_, z + .030) < .0545) & (y > .08) & (y < .157); c = np.where((kap | fer)[:, None], V(.36, .31, .215), V(.150, .014, .012)); c = np.where((y < .0275)[:, None], V(.060, .034, .018), c); c = np.where((y < .0195)[:, None], V(.018, .014, .011), c); c[hohl] = V(.02, .012, .01)
            naht = np.exp(-((z - .129 - 3.5 * x_ ** 2) / .0011) ** 2) * (y > .03) * (np.sin(x_ * 1500 + y * 1500) > 0); c = c * (1 - .7 * naht[:, None]) + V(.30, .26, .18) * .7 * naht[:, None]
            kratz = glatt(rausch3(v * V(1, 1, .35), 150, 21) + .5 * rausch3(v, 420, 22) + .9 * glatt(z, .20, .28) + .5 * (y < .05), .95, 1.35) * (y > .0275); c = c * (1 - .75 * kratz[:, None]) + V(.17, .115, .07) * .75 * kratz[:, None]; c *= (1 - .55 * glatt(.055 - y, 0, .035) * (y > .0275))[:, None]; fleck = glatt(rausch3(v, 34, 61) + .4 * rausch3(v, 120, 62), .35, .6); c = c * (1 - .8 * fleck[:, None]) + V(.045, .006, .004) * .8 * fleck[:, None]
            F.dazu(v, f, n, c * (1 + .14 * rausch3(v, 300, 5) + .10 * rausch3(v, 40, 6))[:, None], 'fussR', np.where(y < .0275, .85, .44 + .35 * kratz - .18 * fleck), 0.)
            def oben(x0, z0):  # Punkt auf dem Oberleder
                h = np.linspace(.03, .17, 300); g_ = laib(np.stack([h * 0 + x0, h, h * 0 + z0], -1)); return A0 + V(x0, h[np.nonzero(g_ < 0)[0].max()] + .0022, z0)
            for i, z0 in enumerate((.052, .069, .086, .103)):  # Senkel
                for sx in (1, -1):
                    p = kurve([oben(-.022 * sx, z0) - V(0, .004, 0), oben(-.012 * sx, z0 + .003), oben(0, z0 + .008) + V(0, .0015 * (sx > 0), 0), oben(.012 * sx, z0 + .013), oben(.022 * sx, z0 + .016) - V(0, .004, 0)], 12); v, f, n = schlauch(p, .0022, 5); F.dazu(v, f, n, V(.17, .145, .10), 'fussR', .95)
            for sx in (1, -1): o_ = oben(.016 * sx, .046); p = kurve([oben(0, .050), o_ + V(.006 * sx, .010, -.002), oben(.034 * sx, .052) + V(0, .004, 0), A0 + V(.052 * sx, .050, .060), A0 + V(.064 * sx, .012, .085 + .02 * sx), A0 + V(.085 * sx, .0035, .11 + .02 * sx)], 22); v, f, n = schlauch(p, .0020, 5); F.dazu(v, f, n, V(.17, .145, .10), 'fussR', .95)
            for i in range(5): x0 = -.030 + i * .014; p = kurve([A0 + V(x0 * .8, .030, .215), A0 + V(x0, .024, .268), A0 + V(x0 * 1.15, .016, .298 + .008 * (i % 2)), A0 + V(x0 * 1.25, .008, .318 + .010 * (i % 3))], 10); v, f, n = schlauch(p, .0042, 5); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c, 'fussR', ra, me)
        else:
            for i in range(11): w = (i - 5) * .19; l = .15 + .07 * R.rand() - abs(w) * .03; d = V(math.sin(w), 0, math.cos(w)); d = d if i % 4 else -d * .55; p = kurve([A + V(0, .10, 0) + R.randn(3) * .010, A + V(0, .02, .0) + d * .035 + V(0, 0, .01), V(A[0], .024 + .010 * R.rand(), A[2]) + d * l * .6, V(A[0], .011, A[2]) + d * l + R.randn(3) * V(.01, 0, .01)], 16); v, f, n = schlauch(p, .0085 + .004 * R.rand(), 6); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c, 'fussL', ra, me)
    # Hals und Schädel aus Kabeln
    kh = [('brust', O['brust'], O['hals']), ('hals', O['hals'], O['kopf']), ('kopf', O['kopf'], O['kopf'] + V(0, .12, 0))]; buendel([V(0, 1.60, -.05), O['hals'], V(0, 1.80, .0), O['kopf'] + V(0, .02, -.01)], kh, 11, lambda s: .040 - .006 * s, dreh=6, schritte=26)
    M = V(0, 1.985, .035)
    for i in range(54):  # Knäuel: Kabel laufen als Bögen um den Kopf
        ax = norm(R.randn(3) + V(.0, .5, 0)); u = norm(np.cross(ax, R.randn(3))); w = np.cross(ax, u); a = np.linspace(0, 2.2 + 2.2 * R.rand(), 22); q = .72 + .20 * R.rand(); p = M + V(0, 0, -.016) + (u * np.cos(a)[:, None] + w * np.sin(a)[:, None]) * V(.098, .128, .100) * q; p[:, 2] = np.minimum(p[:, 2], M[2] + .058); v, f, n = schlauch(p, .0055 + .0045 * R.rand(), 5); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c * .8, 'kopf', ra, me)
    ende(M + V(-.075, .05, -.02), V(-1, .3, 0), .15, 'kopf', 5); ende(M + V(.0, .02, -.09), V(0, .1, -1), .24, 'kopf', 6); ende(M + V(-.07, -.05, .05), V(-.8, -.2, .5), .12, 'kopf', 4)
    # Maske: Blechschale, die linke obere Ecke ist weggebrochen; Unterkiefer eigen
    ra_ = V(.112, .150, .118); auge = [V(-.043, .030, 0), V(.043, .030, 0)]
    def mund(q): return np.abs(q[..., 1] + .062 - 5.4 * q[..., 0] ** 2) - .0125 * np.sqrt(np.clip(1 - (q[..., 0] / .078) ** 2, 0, 1))
    def schale(P, unten):
        q = P - M; k = ellipse(q, V(0, 0, 0), ra_ * V(1 - 0, 1, 1)); wange = .010 * (np.exp(-(np.linalg.norm(q - V(.062, -.022, .080), axis=-1) / .034) ** 2) + np.exp(-(np.linalg.norm(q - V(-.062, -.022, .080), axis=-1) / .034) ** 2)); braue = .008 * np.exp(-((q[..., 1] - .072 - .35 * np.abs(q[..., 0]) + 9 * q[..., 0] ** 2) / .010) ** 2) * (q[..., 2] > 0); kinn = .012 * np.exp(-(np.linalg.norm(q - V(0, -.125, .060), axis=-1) / .030) ** 2)
        k = k - wange - braue - kinn; d = np.abs(k + .003) - .0028; d = np.maximum(d, .012 - q[..., 2] - .10 * np.abs(q[..., 1]))
        for a in auge: e = q - a; d = np.maximum(d, -(np.hypot(e[..., 0], e[..., 1] * (1.0 if a[0] > 0 else 1.18)) - .0255))
        m = mund(q); trenn = q[..., 1] + .062 - 5.4 * q[..., 0] ** 2
        if unten: d = np.maximum(d, trenn + .010); d = np.maximum(d, np.abs(q[..., 0]) - .074)
        else: d = np.maximum(d, -(trenn - .004)) ; d = np.maximum(d, -(m)); bruch = (q[..., 0] * .80 - (q[..., 1] - .062) * .72 + .040) + .012 * np.sin(q[..., 1] * 95) + .007 * np.sin(q[..., 0] * 210 + 1) + .006 * np.sin(q[..., 1] * 260); d = np.maximum(d, -(bruch))
        return d
    for unten in (False, True):
        fn = lambda P: schale(P, unten); v, f = flaeche(fn, M + V(-.135, -.175, -.02), M + V(.135, .175, .16), .0016, 9000 if unten else 21000, True); n = steigung(fn, v, 7e-4); q = v - M; vorn = n[:, 2] > -.1
        c = np.tile(V(.60, .53, .40), (len(v), 1)); x, y = q[:, 0], q[:, 1]
        for a in auge: e = np.hypot(x - a[0], y - a[1]); schwarz = 1 - glatt(e + .0015 * rausch3(v, 300, 3), .0315, .033); raute = 1 - glatt(np.abs(x - a[0]) / .013 + np.abs(y - a[1]) / .075, .93, 1.0); dk = np.maximum(schwarz, raute)[:, None]; c = c * (1 - dk) + V(.018, .016, .018) * dk
        for sx in (1, -1): r = 1 - glatt(np.hypot(x - sx * .066, y + .022) + .002 * rausch3(v, 200, 4), .0195, .021); c = c * (1 - r[:, None]) + V(.36, .030, .022) * r[:, None]
        l = 1 - glatt(np.abs(y + .062 - 5.4 * x ** 2) + .001 * rausch3(v, 300, 6), .0215, .023); l = l * (np.abs(x) < .085); c = c * (1 - l[:, None]) + V(.24, .012, .012) * l[:, None]
        riss = np.exp(-((rausch3(v, 38, 31) + .25 * rausch3(v, 130, 32)) / .030) ** 2) * glatt(rausch3(v, 16, 33), -.1, .5); c *= (1 - .8 * riss)[:, None]; ab = glatt(rausch3(v, 60, 41) + .5 * rausch3(v, 190, 42), .85, .98); c = c * (1 - ab[:, None]) + V(.11, .058, .034) * ab[:, None]
        lauf = glatt(rausch3(v * V(1, .10, 1), 210, 44), .25, 1.3) * glatt(.09 - y, 0, .12) * .55; c *= 1 - lauf[:, None] * V(.65, .78, .9); 
        # eingetrocknete Rinnsale aus Augen und Mund
        for x0, y0, l, b in ((-.046, .012, .075, .0032), (-.034, .008, .045, .0022), (.050, .010, .060, .0026), (.036, .006, .034, .002), (-.052, -.055, .075, .0042), (-.020, -.068, .062, .003), (.012, -.070, .080, .0046), (.044, -.058, .058, .003), (.060, -.050, .04, .0022), (-.004, -.07, .05, .002)):
            t = (y0 - y) / l; w = (1 - glatt(np.abs(x - x0 - .0016 * np.sin(y * 190 + x0 * 99)) / (b * (1 - .35 * t) + b * .8 * np.exp(-((t - .95) / .06) ** 2)), .7, 1.1)) * (t > 0) * (t < 1); c = c * (1 - .93 * w[:, None]) + V(.085, .006, .004) * .93 * w[:, None]
        c[~vorn] = V(.05, .035, .025); F.dazu(v, f, n, c * (1 + .08 * rausch3(v, 25, 8))[:, None], 'kiefer' if unten else 'kopf', .30 + ab * .5 + lauf * .3, ab * .4)
    for unten in (False, True):  # Zähne: vergilbte Klaviertasten
        for i in range(9):
            x = (i - 4) * .0148; y = -.062 + 5.4 * x * x + (-.0085 if unten else .0085); z = ra_[2] * math.sqrt(max(0, 1 - (x / ra_[0]) ** 2 - (y / ra_[1]) ** 2)) - .012; h = .0125 + .003 * R.rand(); z0 = M + V(x, y, z)
            if not unten and i in (6,): continue
            fn = lambda P: kasten(P, z0, (.0064, h, .005), .003); v, f = flaeche(fn, z0 - .02, z0 + .02, .0022, 110); F.dazu(v, f, steigung(fn, v), V(.42, .33, .17) * (.7 + .4 * R.rand()), 'kiefer' if unten else 'kopf', .35)
    dreh = M + V(0, -.012, .128); fn = lambda P: np.linalg.norm(P - dreh, axis=-1) - .0225 + .006 * np.exp(-(np.linalg.norm(P - dreh - V(.014, .012, .012), axis=-1) / .012) ** 2); v, f = flaeche(fn, dreh - .03, dreh + .03, .0025, 1100); n = steigung(fn, v, 8e-4); ab = glatt(rausch3(v, 160, 9), .7, .9); F.dazu(v, f, n, V(.40, .016, .012) * (1 - ab[:, None]) + V(.13, .07, .04) * ab[:, None], 'kopf', .26 + ab * .4)
    # Augen: Glaskugeln mit eigener Iris, jede hat einen Knochen und kann blicken. Blick im Ruhezustand = 'blick'
    def auge_(name, eltern, m, r, blick, farbe, blut=.6, hell=.0):
        g[name] = (eltern, m); F.namen.append(name) if name not in F.namen else None; nu, nv = 22, 16; v = []; fl = []; z = norm(blick); u = norm(np.cross(V(0, 1, 0), z)); w = np.cross(z, u)
        for i in range(nv + 1):
            for j in range(nu): a, b = (i / nv) ** 1.25 * math.pi, j / nu * math.tau; q = z * math.cos(a) + (u * math.cos(b) + w * math.sin(b)) * math.sin(a); v.append(q * (1 + .07 * math.exp(-(a / .36) ** 2)))
        for i in range(nv):
            for j in range(nu): p, q = i * nu + j, i * nu + (j + 1) % nu; fl += [(p, p + nu, q + nu), (p, q + nu, q)]
        n = norm(np.array(v)); a = np.arccos(np.clip(n @ z, -1, 1)); wi = np.arctan2(n @ w, n @ u); iris = 1 - glatt(a, .50, .56); pup = 1 - glatt(a, .17, .21); c = np.tile(V(.56, .50, .40), (len(n), 1))
        ader = glatt(np.sin(wi * 9 + 3 * np.sin(a * 7) + m[0] * 90), .55, 1) * glatt(a, .55, 1.15) * blut; c = c * (1 - ader[:, None]) + V(.38, .02, .012) * ader[:, None]; ir = farbe * (.55 + .6 * np.abs(np.sin(wi * 13 + a * 4)))[:, None] * (1 - .6 * glatt(a, .38, .52))[:, None]; c = c * (1 - iris[:, None]) + ir * iris[:, None]; c *= 1 - .97 * pup[:, None]
        F.dazu(np.array(v) * r + m, fl, n, c, name, .06, 0, hell * iris * (1 - pup))
    BLAU, BERN, ROT, GRUEN = V(.05, .22, .34), V(.85, .38, .06), V(.55, .04, .02), V(.12, .24, .07)
    auge_('auge0', 'kopf', M + V(.043, .030, .072), .0265, V(0, 0, 1), BERN, .7, .55); auge_('auge1', 'kopf', M + V(-.043, .032, .062), .0255, V(0, 0, 1), BLAU, .9)
    auge_('auge2', 'kopf', M + V(-.080, .098, .046), .0190, V(-.4, .3, 1), GRUEN, .5); auge_('auge3', 'kopf', M + V(-.022, .122, .052), .0140, V(0, .5, 1), ROT, .8, .25); auge_('auge4', 'kopf', M + V(.092, -.030, -.012), .0165, V(1, 0, .4), BLAU, .5)
    auge_('auge5', 'brust', V(.082, 1.605, .058), .0230, V(.2, .1, 1), GRUEN, .7); auge_('auge6', 'brust', V(-.100, 1.520, .098), .0205, V(-.3, 0, 1), BLAU, .9); auge_('auge7', 'brust', V(.060, 1.395, .108), .0175, V(.2, -.1, 1), BERN, .6, .3); auge_('auge8', 'bauch', V(-.035, 1.270, .072), .0215, V(-.1, 0, 1), BLAU, .8)
    auge_('auge9', 'armL', V(.232, 1.560, .030), .0190, V(.3, .1, 1), BLAU, .7); auge_('auge10', 'armR', V(-.262, 1.400, .010), .0160, V(-.3, 0, 1), GRUEN, .7); auge_('auge11', 'elleL', V(.330, 1.120, .032), .0150, V(.4, 0, 1), ROT, .8); auge_('auge12', 'beinR', V(-.112, .860, .062), .0185, V(-.2, .1, 1), BERN, .7, .2)
    # Lider: jede Kugel sitzt in einem Kranz aus Kabeln
    for q in [k for k in g if k.startswith('auge') and k not in ('auge0', 'auge1')]:
        e, m = g[q]; r = [t for t in F.t if len(t[0]) == 22 * 17 and np.allclose(t[0].mean(0), m, atol=.004)][0]; r = np.linalg.norm(r[0] - m, axis=1).min(); z = norm(m - (O[e] if e != 'kopf' else M) + V(0, 0, .12)); u = norm(np.cross(V(0, 1, 0), z)); w = np.cross(z, u)
        for i in range(4): a = np.linspace(0, math.tau * (.75 + .2 * R.rand()), 18) + R.rand() * 6; k = r * (1.02 + .20 * R.rand()); p = m + z * (r * (.42 - .30 * i)) + (u * np.cos(a)[:, None] + w * np.sin(a)[:, None]) * k + z * (np.sin(a * 2 + i) * r * .10)[:, None]; v, f, n = schlauch(p, .0042 + .003 * R.rand(), 5); c, ra, me = kabelfarbe(); F.dazu(v, f, n, c, e, ra, me)
    # ein Auge hängt am Kabel aus der gebrochenen Maske
    p = kurve([M + V(-.070, .045, .05), M + V(-.112, .035, .085), M + V(-.122, -.05, .092), M + V(-.112, -.118, .085)], 16); v, f, n = schlauch(p, .0042, 5); F.dazu(v, f, n, V(.30, .02, .015), 'kopf', .3); auge_('auge13', 'kopf', M + V(-.111, -.138, .085), .0215, V(-.2, -.1, 1), BLAU, 1.)
    # zwei Hörner aus Kabelsträngen mit Schellen: das hört man später zuerst
    for x, spitze, knick in ((1, V(.215, 2.11, -.02), V(.155, 2.235, -.01)), (-1, V(-.20, 1.93, -.075), V(-.175, 2.15, -.04))):
        buendel([M + V(.045 * x, .085, -.03), M + V(.085 * x, .175, -.03), knick, spitze], 'kopf', 9, lambda s: .032 - .024 * s, dick=(.005, .009), dreh=8, schritte=28)
        for q in (.0,): m = spitze + V(.004 * x, -.028, 0); fn = lambda P: np.maximum(np.abs(np.linalg.norm(P - m, axis=-1) - .0245) - .0022, -np.maximum(np.abs(P[..., 0] - m[0]) - .0028, P[..., 1] - m[1] + .004)) - .0; v, f = flaeche(fn, m - .03, m + .03, .0022, 1500); n = steigung(fn, v, 7e-4); gr = glatt(rausch3(v, 70, 3), .3, 1); F.dazu(v, f, n, V(.36, .22, .07) * (1 - .6 * gr[:, None]), 'kopf', .28 + gr * .3, .95)
    # Halskrause aus altem Stoff, eingerissen
    for lage, (r1, h) in enumerate(((.200, 1.735), (.165, 1.765))):
        nu, nv = 132, 6; v = []; f = []; aus = []
        for i in range(nu + 1):
            w = i / nu * math.tau; ein_ = .75 + .25 * math.sin(w * 3 + lage) + (-.45 if 2.2 < w < 2.55 and lage == 0 else 0)
            for j in range(nv + 1): t = j / nv; r = .045 + (r1 * ein_ - .045) * t if t else .045; r = .045 + (r1 - .045) * t * (.86 + .14 * ein_) * (ein_ if ein_ < .6 else 1); v.append((math.sin(w) * r, h - .040 * t ** 1.6 - .012 * math.sin(w * 2 + 1) * t + math.sin(w * 22 + lage) * .021 * t ** .7, -.02 + math.cos(w) * r * .92)); aus.append(t)
        for i in range(nu):
            for j in range(nv): a = i * (nv + 1) + j; f += [(a, a + 1, a + nv + 2), (a, a + nv + 2, a + nv + 1)]
        v = np.array(v); f = np.array(f); t = np.array(aus); e = v[f]; fn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); n = np.zeros_like(v)
        for k in range(3): np.add.at(n, f[:, k], fn)
        n = norm(n); n[-(nv + 1):] = n[:nv + 1] = norm(n[:nv + 1] + n[-(nv + 1):]); n *= np.sign(n[:, 1:2] + 1e-9).mean() or 1
        c = V(.36, .30, .20) * (1 + .15 * rausch3(v, 40, 5))[:, None]; c = np.where((t > .8)[:, None], V(.19, .016, .014), c); fl = glatt(rausch3(v, 22, 12), .1, 1.1); c *= 1 - fl[:, None] * V(.45, .6, .7)
        F.dazu(v, f, n, c, 'hals', .95); F.dazu(v - n * .0016, f[:, ::-1], -n, c * .6, 'hals', .95)
    F.schreiben('litze', .045)

# ================= Kleinteile zum Aufheben, Türgriff =================
def dinge():
    ein = {'ding': (None, V(0, 0, 0))}
    def bauen(name, sdf, lo, hi, d, ziel, farbe, rauh, metall, glut=0.):
        F = Form(ein); v, f = flaeche(sdf, lo, hi, d, ziel); n = steigung(sdf, v, d * .4); k = lambda x: x(v) if callable(x) else x; F.dazu(v, f, n, k(farbe), 'ding', k(rauh), k(metall), k(glut)); F.schreiben(name, .02, .7)
    # Aufziehschlüssel: liegt flach, Schaft entlang +Z
    def schluessel(P):
        d = np.inf
        for x in (1, -1): q = P - V(.030 * x, 0, -.030); d = np.minimum(d, np.maximum(np.abs(np.hypot(q[..., 0], q[..., 2] * 1.12) - .021) - .0075, np.abs(q[..., 1]) - .0045))
        d = verb(d, kapsel(P, V(0, 0, -.03), V(0, 0, .055), .0068), .006); d = np.minimum(d, np.maximum(np.abs(np.hypot(P[..., 0], P[..., 1]) - .0085) - .0035, np.abs(P[..., 2] - .058) - .013)); return d - .001
    rost = lambda v, a: glatt(rausch3(v, 95, a) + .4 * rausch3(v, 260, a + 1), .2, .9)
    bauen('schluessel', schluessel, (-.07, -.016, -.065), (.07, .016, .078), .0022, 2600, lambda v: V(.42, .27, .09) * (1 - rost(v, 3)[:, None]) + V(.10, .05, .028) * rost(v, 3)[:, None], lambda v: .30 + .5 * rost(v, 3), lambda v: 1 - .6 * rost(v, 3))
    # Sicherung: Keramikkörper mit Messingkappen, liegt entlang X
    def sicherung(P): q = np.hypot(P[..., 1], P[..., 2]); return np.minimum(np.maximum(q - .0145 - .0016 * np.cos(np.clip(P[..., 0] / .03, -1, 1) * 9.4), np.abs(P[..., 0]) - .034), np.minimum(np.maximum(q - .0185, np.abs(np.abs(P[..., 0]) - .040) - .009), np.maximum(q - .009, np.abs(P[..., 0]) - .057))) - .001
    kappe = lambda v: glatt(np.abs(v[:, 0]), .0295, .0305); bauen('sicherung', sicherung, (-.062, -.024, -.024), (.062, .024, .024), .002, 1800, lambda v: (V(.50, .46, .38) * (1 - .35 * rost(v, 8)[:, None]) * np.where(np.abs(v[:, 0]) < .008, .0, 1)[:, None] + V(.36, .03, .02) * (np.abs(v[:, 0]) < .008)[:, None]) * (1 - kappe(v)[:, None]) + V(.40, .27, .10) * kappe(v)[:, None], lambda v: .32 + .3 * rost(v, 8), lambda v: kappe(v) * .95)
    # Handlaterne: steht, Griffbügel oben
    def laterne(P):
        y = P[..., 1]; q = np.hypot(P[..., 0], P[..., 2]); d = np.maximum(q - .046 + .006 * glatt(y, .0, .02), np.abs(y - .013) - .013); d = np.minimum(d, np.maximum(q - .034 - .006 * np.sin(np.clip((y - .026) / .085, 0, 1) * math.pi), np.abs(y - .068) - .043)); d = np.minimum(d, np.maximum(q - .044 * glatt(.150 - y, 0, .04) - .008, np.abs(y - .130) - .020))
        for w in range(4): a = w * 1.5708 + .785; d = np.minimum(d, kapsel(P, V(math.cos(a) * .043, .015, math.sin(a) * .043), V(math.cos(a) * .043, .118, math.sin(a) * .043), .0024))
        b = np.hypot(P[..., 0], y - .135); return np.minimum(d, np.maximum(np.hypot(b - .052, P[..., 2]) - .0030, .128 - y)) - .0008
    glas = lambda v: ((np.hypot(v[:, 0], v[:, 2]) < .0425) & (v[:, 1] > .028) & (v[:, 1] < .109)) * 1.; bauen('laterne', laterne, (-.062, -.003, -.062), (.062, .195, .062), .0026, 4200, lambda v: V(1, .52, .18) * glas(v)[:, None] + (1 - glas(v)[:, None]) * (V(.035, .075, .07) * (1 - rost(v, 5)[:, None]) + V(.12, .06, .032) * rost(v, 5)[:, None]), lambda v: .22 * glas(v) + (1 - glas(v)) * (.42 + .4 * rost(v, 5)), lambda v: (1 - glas(v)) * (.5 - .2 * rost(v, 5)), lambda v: glas(v) * (.45 + .5 * np.exp(-((v[:, 1] - .062) / .024) ** 2)))
    # Türgriff mit Schild: Ursprung auf dem Türblatt, Drücker zeigt nach -X (zum Band), heraus nach +Z
    def griff(P): s = kasten(P, V(0, -.03, .003), (.021, .105, .0035), .003); s = np.minimum(s, np.maximum(np.hypot(P[..., 0], P[..., 1]) - .014, np.abs(P[..., 2] - .012) - .010)); h = verb(kapsel(P, V(0, 0, .01), V(0, 0, .052), .0085), kapsel(P, V(0, 0, .052), V(-.108, -.004, .050), .0098, .0088), .010); loch = np.minimum(np.hypot(P[..., 0], P[..., 1] + .085) - .006, np.maximum(np.abs(P[..., 0]) - .0032, np.abs(P[..., 1] + .097) - .012)); return np.maximum(np.minimum(s, h), -loch)
    bauen('griff', griff, (-.125, -.14, -.004), (.026, .08, .066), .0023, 2600, lambda v: V(.34, .24, .11) * (1 - .8 * rost(v, 13)[:, None]) + V(.06, .035, .02) * .8 * rost(v, 13)[:, None], lambda v: .27 + .4 * rost(v, 13), .92)

# ================= Was übrig bleibt: Armstumpf und Gewebe zwischen den Zähnen =================
def wunde():
    def farbe(v, tief):  # Muskel in Strängen, Fettsaum, geronnene Stellen
        fas = rausch3(v * V(1, .22, 1), 520, 31); fett = glatt(rausch3(v, 170, 32) + .5 * rausch3(v, 430, 33), .55, .85); alt = glatt(rausch3(v, 90, 34), .2, 1.); c = V(.20, .010, .008) * (1 + .45 * fas)[:, None]; c = c * (1 - .7 * fett[:, None]) + V(.42, .20, .075) * .7 * fett[:, None]; return c * (1 - .7 * alt * tief)[:, None]
    F = Form({'ding': (None, V(0, 0, 0))})
    def fleisch(P):  # offenes Ende bei -Y, Rand ausgefranst
        y = P[..., 1]; w = np.arctan2(P[..., 2], P[..., 0]); q = np.hypot(P[..., 0], P[..., 2]); rand_ = -.030 + .012 * np.sin(w * 3 + 1) + .008 * np.sin(w * 7) + .005 * np.sin(w * 13 + 2)
        d = np.maximum(q - .031 - .003 * np.sin(w * 5) - .004 * rausch3(P, 210, 2), np.maximum(y - .05, rand_ + 9 * q ** 2 - y)); d = d + .0035 * rausch3(P * V(1, .35, 1), 420, 3)
        for a, l, k in ((.3, .035, .006), (1.9, .055, .0045), (3.2, .028, .007), (4.4, .065, .004), (5.3, .04, .0055)): d = verb(d, kapsel(P, V(math.cos(a) * .020, -.015, math.sin(a) * .020), V(math.cos(a) * .029, -.03 - l, math.sin(a) * .027 - .006), k, k * .45), .010)
        return d
    v, f = flaeche(fleisch, (-.055, -.11, -.055), (.055, .055, .055), .0013, 9000); F.dazu(v, f, steigung(fleisch, v), farbe(v, 1), 'ding', .17)
    for x, l, r_ in ((-.009, .055, .0085), (.012, .040, .0065)):  # Elle und Speiche, gesplittert
        knochen = lambda P: np.maximum(np.maximum(np.hypot(P[..., 0] - x, P[..., 2]) - r_ - .0006 * rausch3(P, 300, 5), -l - .009 * np.sin(P[..., 0] * 420 + P[..., 2] * 260) - y_(P)), np.maximum(y_(P), -(np.hypot(P[..., 0] - x, P[..., 2]) - r_ * .5) - 9 * (y_(P) > -l + .012))); y_ = lambda P: P[..., 1]
        v, f = flaeche(knochen, (-.03, -.08, -.02), (.03, .004, .02), .0009, 2500); c = V(.56, .46, .32) * (1 + .1 * rausch3(v, 200, 6))[:, None]; b = glatt(rausch3(v, 130, 7) + (v[:, 1] + .03) * 60, -.2, .9); F.dazu(v, f, steigung(knochen, v), c * (1 - .85 * b[:, None]) + V(.17, .008, .006) * .85 * b[:, None], 'ding', .26)
    F.schreiben('stumpf', .02, .7)
    # Gewebe, das aus dem Maul hängt: Ursprung = Zahnreihe, hängt nach -Y
    F = Form({'ding': (None, V(0, 0, 0)), 'ende': ('ding', V(0, -.05, .01))})
    def haut_(P):
        d = np.inf
        for i, (x, l, k) in enumerate(((-.034, .085, .0085), (-.012, .125, .0100), (.014, .060, .0120), (.036, .100, .0070))):
            m = [V(x, .012, -.012), V(x * 1.1, -.004, .012), V(x + .006 * math.sin(i * 2), -l * .5, .020), V(x + .010 * math.cos(i * 3), -l, .014)]
            for a, b, r0, r1 in zip(m[:-1], m[1:], (k * 1.1, k, k * .7), (k, k * .7, k * .95)): d = verb(d, kapsel(P * V(1, 1, 1.5), a * V(1, 1, 1.5), b * V(1, 1, 1.5), r0, r1), .008) if not np.isscalar(d) else kapsel(P, a, b, r0, r1)
        return d + .0028 * rausch3(P * V(1, .4, 1), 330, 8)
    v, f = flaeche(haut_, (-.07, -.16, -.04), (.07, .035, .05), .0013, 8000); n = steigung(haut_, v); c = farbe(v, .8); bl = glatt(rausch3(v, 60, 9), .5, .8) * (n[:, 2] > .2); c = c * (1 - .6 * bl[:, None]) + V(.45, .235, .15) * .6 * bl[:, None]; F.dazu(v, f, n, c, [('ding', V(0, .02, 0), V(0, -.05, .01)), ('ende', V(0, -.05, .01), V(0, -.13, .015))], .16, weich=.5); F.schreiben('gewebe', .02, .7)

for fn in (hand, beine, litze, dinge, wunde):
    if not NUR or fn.__name__ in NUR: fn()
