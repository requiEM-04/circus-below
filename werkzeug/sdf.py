# Gemeinsames Handwerkszeug für formen.py und moebel.py: Abstandsfunktionen, Oberfläche daraus, Kurven, Rohre
import math
import numpy as np, bpy
from skimage.measure import marching_cubes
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

