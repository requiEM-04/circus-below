# Baut die Räume aus assets/plan.json und rechnet das Licht vor (Cycles).
# python werkzeug/welt.py -- assets [Strahlen]
#   welt.glb   = Geometrie, UV0 Oberfläche, UV1 Licht; Materialname "raum|stoff"
#   licht.webp = Licht-Textur (sRGB, geteilt durch LICHT_MAX), proben.bin = Licht-Würfel für Bewegtes
import bpy, sys, json, math, os
import numpy as np
from PIL import Image
AUS = sys.argv[sys.argv.index('--') + 1]; SPP = int((sys.argv[sys.argv.index('--') + 2:] or [256])[0])
P = json.load(open(f'{AUS}/plan.json')); GROSS = 2048; LICHT_MAX = 3.6; DICKE = 0.3
KACHEL = {}
# Mittlere Farbe (linear) fürs zurückgeworfene Licht. Vorerst ist alles schlicht grau.
FARBE = {'boden': (.27, .27, .27), 'wand': (.36, .36, .36), 'decke': (.30, .30, .30), 'rahmen': (.12, .12, .12), 'schirm': (.05, .05, .05), 'lampe': (.8, .8, .8), 'rohr': (.12, .12, .12)}
bpy.ops.wm.read_factory_settings(use_empty=True); szene = bpy.context.scene
flaechen = []   # (Punkte im Spielraum y-oben, uv0, Maße der Licht-Karte, uv1 0..1, Stoff, Raum)

def flaeche(a, u, v, lu, lv, stoff, raum, uv0=None, karte=None):
    """Rechteck ab Ecke a, Kanten u*lu und v*lv; Vorderseite = u x v"""
    a, u, v = map(np.array, (a, u, v)); e = [a, a + u * lu, a + u * lu + v * lv, a + v * lv]
    k = KACHEL.get(stoff, (1, 1)); o = uv0 or (0, 0)
    flaechen.append((e, [((o[0] + s) / k[0], (o[1] + t) / k[1]) for s, t in ((0, 0), (lu, 0), (lu, lv), (0, lv))], (lu, lv), [(0, 0), (1, 0), (1, 1), (0, 1)] if karte is None else karte[1], stoff, raum, len(flaechen) if karte is None else karte[0]))

def quader(x0, y0, z0, x1, y1, z1, stoff, raum, ohne=''):
    X, Y, Z = np.eye(3); w, h, t = x1 - x0, y1 - y0, z1 - z0
    if 'W' not in ohne: flaeche((x0, y0, z0), Z, Y, t, h, stoff, raum, (z0, y0))
    if 'O' not in ohne: flaeche((x1, y0, z1), -Z, Y, t, h, stoff, raum, (-z1, y0))
    if 'N' not in ohne: flaeche((x1, y0, z0), -X, Y, w, h, stoff, raum, (-x1, y0))
    if 'S' not in ohne: flaeche((x0, y0, z1), X, Y, w, h, stoff, raum, (x0, y0))
    if 'o' not in ohne: flaeche((x0, y1, z1), X, -Z, w, t, stoff, raum, (x0, -z1))
    if 'u' not in ohne: flaeche((x0, y0, z0), X, Z, w, t, stoff, raum, (x0, z0))

X, Y, Z = np.eye(3)
def wand(name, R, seite):
    """Wand von innen gesehen, in Spalten um die Öffnungen zerlegt; alle Teile teilen sich eine Licht-Karte"""
    x0, x1 = R['x']; z0, z1 = R['z']; h = R['h']
    # Startpunkt, Laufrichtung (von innen gesehen nach rechts), Länge, Achse, Wandlage
    a, u, L, ax, lage, innen = {'N': ((x0, 0, z0), X, x1 - x0, 'z', z0, Z), 'S': ((x1, 0, z1), -X, x1 - x0, 'z', z1, -Z), 'W': ((x0, 0, z1), -Z, z1 - z0, 'x', x0, X), 'O': ((x1, 0, z0), Z, z1 - z0, 'x', x1, -X)}[seite]
    a = np.array(a, float); off = []
    for d in P['durchgaenge']:
        if name in d['raeume'] and d['achse'] == ax and abs(d['wand'] - lage) < 0.2:
            m = d['mitte']; s = {'N': m - x0, 'S': x1 - m, 'W': z1 - m, 'O': m - z0}[seite]; off.append((s - d['breite'] / 2, s + d['breite'] / 2, d['hoehe'], d['art']))
    off.sort(); nr = len(flaechen); teile = []; s = 0
    for o0, o1, oh, _ in off: teile += [(s, o0, 0, h), (o0, o1, oh, h)]; s = o1
    teile.append((s, L, 0, h))
    for s0, s1, h0, h1 in teile:
        flaeche(a + u * s0 + Y * h0, u, Y, s1 - s0, h1 - h0, 'wand', name, (s0, h0), (nr, [(s0 / L, h0 / h), (s1 / L, h0 / h), (s1 / L, h1 / h), (s0 / L, h1 / h)]))
    flaechen[nr] = flaechen[nr][:2] + ((L, h),) + flaechen[nr][3:]
    # Rahmen um Türen
    for o0, o1, oh, art in off:
        if art == 'offen': continue
        for q0, q1, y0, y1 in ((o0 - .06, o0, 0, oh + .06), (o1, o1 + .06, 0, oh + .06), (o0, o1, oh, oh + .06)):
            p, q = a + u * q0, a + u * q1 + innen * 0.03; lo, hi = np.minimum(p, q), np.maximum(p, q); quader(lo[0], y0, lo[2], hi[0], y1, hi[2], 'rahmen', name, 'u' if y0 == 0 else '')

for n, R in P['raeume'].items():
    x0, x1 = R['x']; z0, z1 = R['z']
    flaeche((x0, 0, z1), X, -Z, x1 - x0, z1 - z0, 'boden', n, (x0, -z1)); flaeche((x0, R['h'], z0), X, Z, x1 - x0, z1 - z0, 'decke', n, (x0, z0))
    for s in 'NSWO': wand(n, R, s)
# Laibungen
for d in P['durchgaenge']:
    b, h, m, w, n = d['breite'], d['hoehe'], d['mitte'], d['wand'], d['raeume'][0]; s = 'wand' if d['art'] != 'tuer' else 'rahmen'; bod = 'boden'; t = DICKE / 2
    if d['achse'] == 'x':
        flaeche((w - t, 0, m - b / 2), X, Y, DICKE, h, s, n); flaeche((w + t, 0, m + b / 2), -X, Y, DICKE, h, s, n); flaeche((w - t, h, m - b / 2), X, Z, DICKE, b, s, n); flaeche((w - t, 0, m + b / 2), X, -Z, DICKE, b, bod, n)
    else:
        flaeche((m - b / 2, 0, w + t), -Z, Y, DICKE, h, s, n); flaeche((m + b / 2, 0, w - t), Z, Y, DICKE, h, s, n); flaeche((m - b / 2, h, w - t), X, Z, b, DICKE, s, n); flaeche((m - b / 2, 0, w + t), X, -Z, b, DICKE, bod, n)

def netz(punkt, nu, nv, lu, lv, stoff, raum, kachel=1.0, beidseitig=False):
    """gekrümmte Fläche punkt(s,t) als Raster mit einer Licht-Karte"""
    nr = len(flaechen)
    for i in range(nu):
        for j in range(nv):
            q = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
            flaechen.append(([np.array(punkt(*c), float) for c in q], [(s * lu / kachel, t * lv / kachel) for s, t in q], (lu, lv), q, stoff, raum, nr))
def rohr(p, q, r, stoff, raum, n=8):
    p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); d /= L; a = np.cross(d, Y if abs(d[1]) < .9 else X); a /= np.linalg.norm(a); b = np.cross(d, a)
    netz(lambda s, t: p + d * L * s + (a * math.cos(t * math.tau) + b * math.sin(t * math.tau)) * r, 1, n, L, math.tau * r, stoff, raum)

# Lampen: Blechschirm am Rohr, darunter die Birne; das Licht selbst ist eine Flächenlampe
def welt(p): return (p[0], -p[2], p[1])
for l in P['lampen']:
    R = P['raeume'][l['raum']]; hang = min(1.4, max(0.28, R['h'] - 2.45)) if R['h'] > 2.75 else 0.2; y = R['h'] - hang; l['y'] = y; r = 0.3 if R['h'] > 4 else 0.19
    rohr((l['x'], R['h'], l['z']), (l['x'], y + 0.09, l['z']), 0.012, 'rohr', l['raum'], 5)
    netz(lambda s, t, l=l, y=y, r=r: (l['x'] + math.cos(s * math.tau) * (0.035 + (r - 0.035) * t ** .8), y + 0.10 - 0.13 * t ** 1.6, l['z'] + math.sin(s * math.tau) * (0.035 + (r - 0.035) * t ** .8)), 16, 4, 1.2, .3, 'schirm', l['raum'])
    netz(lambda s, t, l=l, y=y, r=r: (l['x'] + math.cos(-s * math.tau) * r * .985 * t, y + 0.085 - 0.115 * t ** 1.6, l['z'] + math.sin(-s * math.tau) * r * .985 * t), 16, 3, 1.2, .3, 'schirm', l['raum'])
    b = 0.05 if r < .25 else 0.075
    netz(lambda s, t, l=l, y=y, b=b: (l['x'] + math.cos(-s * math.tau) * b * math.sin(t * math.pi), y + 0.01 + b - 2 * b * (1 - math.cos(t * math.pi)) / 2, l['z'] + math.sin(-s * math.tau) * b * math.sin(t * math.pi)), 10, 6, .2, .2, 'lampe', l['raum'])
    q = bpy.data.lights.new('l', 'SPOT'); q.energy = l['watt'] * 5.2; q.color = l['farbe']; q.spot_size = math.radians(152); q.spot_blend = 0.7; q.shadow_soft_size = b
    o = bpy.data.objects.new('l', q); o.location = welt((l['x'], y - 0.075 - b, l['z'])); szene.collection.objects.link(o)

# ---------- Licht-Karte packen ----------
masse = {}
for f in flaechen: masse.setdefault(f[6], f[2])
def packen(s):
    lage = {}; x = y = zeile = 2
    for k, (w, h) in sorted(masse.items(), key=lambda kv: -min(kv[1])):
        w, h = max(2, w * s), max(2, h * s); dreh = h > w; W, H = (h, w) if dreh else (w, h)
        if W > GROSS - 4: return None
        if x + W + 4 > GROSS: x = 2; y += math.ceil(zeile) + 4; zeile = 0
        if y + H + 2 > GROSS: return None
        lage[k] = (x, y, w, h, dreh); x += math.ceil(W) + 4; zeile = max(zeile, H)
    return lage
s = 60.0; lage = None
while not lage: s *= 0.985; lage = packen(s)
print('Licht: Pixel je Meter', round(s, 1), 'Karten', len(masse), 'Flächen', len(flaechen))
stoffe = sorted({f[5] + '|' + f[4] for f in flaechen}); me = bpy.data.meshes.new('welt')
me.from_pydata([welt(p) for f in flaechen for p in f[0]], [], [tuple(range(i * 4, i * 4 + 4)) for i in range(len(flaechen))])
uv0 = me.uv_layers.new(name='UVMap'); uv1 = me.uv_layers.new(name='Licht')
for i, f in enumerate(flaechen):
    x, y, w, h, dreh = lage[f[6]]
    for j in range(4):
        uv0.data[i * 4 + j].uv = f[1][j]; a, b = f[3][j]; q = (x + b * h, y + a * w) if dreh else (x + a * w, y + b * h); uv1.data[i * 4 + j].uv = (q[0] / GROSS, q[1] / GROSS)
    me.polygons[i].material_index = stoffe.index(f[5] + '|' + f[4])
def bild(name, n):
    b = bpy.data.images.new(name, n, n, float_buffer=True); b.colorspace_settings.name = 'Non-Color'; return b
ziel = bild('licht', GROSS)
for st in stoffe:
    m = bpy.data.materials.new(st); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']; k = st.split('|')[1]
    bs.inputs['Base Color'].default_value = (*FARBE[k], 1); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0
    t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = ziel; m.node_tree.nodes.active = t; me.materials.append(m)
glatt = {'schirm', 'lampe', 'rohr'}
for i, f in enumerate(flaechen): me.polygons[i].use_smooth = f[4] in glatt
ob = bpy.data.objects.new('welt', me); szene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0004); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.export_scene.gltf(filepath=f'{AUS}/welt.glb', export_format='GLB', use_selection=True, export_materials='EXPORT', export_image_format='NONE', export_yup=True, export_lights=False)
if SPP == 0: sys.exit()

# ---------- Licht rechnen ----------
szene.render.engine = 'CYCLES'; c = szene.cycles; c.device = 'CPU'; c.samples = SPP; c.max_bounces = 6; c.diffuse_bounces = 5; c.use_adaptive_sampling = False; c.sample_clamp_indirect = 8
w = bpy.data.worlds.new('w'); szene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
bk = dict(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True)
ob.data.uv_layers.active = ob.data.uv_layers['Licht']
bpy.ops.object.bake(margin=4, **bk)
a = np.array(ziel.pixels[:], np.float32).reshape(GROSS, GROSS, 4)[::-1, :, :3]
np.save('/tmp/licht.npy', a); print('Licht max', a.max(), 'mittel', a[a.sum(-1) > 0].mean(), 'p99', np.percentile(a, 99))
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
Image.fromarray((srgb(a / LICHT_MAX) * 255 + np.random.rand(GROSS, GROSS, 1) - .5).clip(0, 255).round().astype(np.uint8)).save(f'{AUS}/licht.webp', quality=95, method=6)

# ---------- Proben: kleine Würfel im Raster, je Seite ein Licht-Feld ----------
MIN, SCHRITT, N = (-3.3, 0.35, 0.0), (0.8, 1.1, 0.8), (24, 2, 26); orte = []
def frei(x, z): return any(R['x'][0] + .06 < x < R['x'][1] - .06 and R['z'][0] + .06 < z < R['z'][1] - .06 for R in P['raeume'].values())
for iz in range(N[2]):
    for iy in range(N[1]):
        for ix in range(N[0]):
            x, z = MIN[0] + ix * SCHRITT[0], MIN[2] + iz * SCHRITT[2]
            if frei(x, z): orte.append((ix, iy, iz))
PB = 512; je = PB // 6; pm = bpy.data.meshes.new('proben'); v = []; fl = []; uv = []; r = .012
SEITEN = [(X, Y, -Z), (-X, Y, Z), (Y, Z, X), (-Y, X, Z), (Z, Y, X), (-Z, Y, -X)]
for n, (ix, iy, iz) in enumerate(orte):
    c0 = np.array([MIN[k] + (ix, iy, iz)[k] * SCHRITT[k] for k in range(3)])
    for k, (nn, hoch, re) in enumerate(SEITEN):
        q = len(v); re = np.cross(hoch, nn); v += [welt(c0 + (nn + re * a + hoch * b) * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; fl.append((q, q + 1, q + 2, q + 3)); i = n * 6 + k; u0, v0 = i % je * 6 + 1, i // je * 6 + 1; uv += [((u0 + a * 4) / PB, (v0 + b * 4) / PB) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
assert len(orte) * 6 / je * 6 < PB, len(orte)
pm.from_pydata(v, [], fl); l = pm.uv_layers.new(name='UVMap')
for i, q in enumerate(uv): l.data[i].uv = q
pz = bild('proben', PB); m = bpy.data.materials.new('p'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = pz; m.node_tree.nodes.active = t; pm.materials.append(m)
po = bpy.data.objects.new('proben', pm); szene.collection.objects.link(po); ob.select_set(False); po.select_set(True); bpy.context.view_layer.objects.active = po
bpy.ops.object.bake(margin=0, **bk)
b = np.array(pz.pixels[:], np.float32).reshape(PB, PB, 4)[..., :3]; W = np.zeros((N[2], N[1], N[0], 4, 3), np.float32); da = np.zeros((N[2], N[1], N[0]), bool)
for n, (ix, iy, iz) in enumerate(orte):
    s6 = [b[(n * 6 + k) // je * 6 + 1:(n * 6 + k) // je * 6 + 5, (n * 6 + k) % je * 6 + 1:(n * 6 + k) % je * 6 + 5].mean((0, 1)) for k in range(6)]
    W[iz, iy, ix] = [sum(s6) / 6, (s6[0] - s6[1]) / 2, (s6[2] - s6[3]) / 2, (s6[4] - s6[5]) / 2]; da[iz, iy, ix] = True
while not da.all():  # Lücken in den Wänden aus den Nachbarn füllen
    neu = da.copy(); S = np.zeros_like(W); A = np.zeros(da.shape)
    for ax in (0, 2):
        for vz in (1, -1):
            q = np.roll(da, vz, ax); S += np.roll(W, vz, ax) * q[..., None, None]; A += q
    g = ~da & (A > 0); W[g] = S[g] / A[g][:, None, None]; da |= g
W.astype('<f4').tofile(f'{AUS}/proben.bin'); json.dump({'min': MIN, 'schritt': SCHRITT, 'n': N, 'max': LICHT_MAX, 'lampen': [[l['x'], round(l['y'], 3), l['z']] for l in P['lampen']]}, open(f'{AUS}/licht.json', 'w'))
print('Proben', len(orte), 'max', W.max()); print('FERTIG', {f: os.path.getsize(f'{AUS}/{f}') // 1024 for f in ('welt.glb', 'licht.webp', 'proben.bin')})
