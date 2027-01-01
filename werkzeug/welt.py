# Baut das Haus aus plan.py und moebel.py und rechnet das Licht vor (Cycles).
# python werkzeug/welt.py -- assets [Strahlen]      Strahlen 0 = nur Geometrie
#   welt.bin   = alle Netze (Kopf JSON, dann je Netz Lage, Normale, UV, Farbe, Licht-UV oder Licht je Eckpunkt)
#   licht0-2.webp = Licht-Textur je Stockwerk (Wurzel aus Licht / LICHT_MAX), proben.bin = Licht-Würfel für Bewegtes
import bpy, sys, json, math, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.argv = sys.argv if '--' in sys.argv else sys.argv + ['--', 'assets']
AUS = sys.argv[sys.argv.index('--') + 1]; SPP = int((sys.argv[sys.argv.index('--') + 2:] or [160])[0]); GROSS = int((sys.argv[sys.argv.index('--') + 3:] or [2048])[0])
from plan import plan as P, HOCH
bpy.ops.wm.read_factory_settings(use_empty=True); szene = bpy.context.scene
import moebel as MO
from moebel import K, box, rohr, rund, HOLZ2, STAHL, EISEN
LICHT_MAX = 3.0; DICKE = .3; X, Y, Z = np.eye(3)
KACHEL = {'dielen': (2.4, 2.4), 'tapete': (2.12, 2.12), 'putz': (2.4, 2.4), 'keller': (2, 2), 'beton': (3.2, 3.2), 'estrich': (4, 4), 'fliese': (1.6, 3.2), 'schach': (4, 4), 'holz': (1.6, 1.6), 'holzd': (1, 1), 'stoff': (.7, .7), 'metall': (1, 1), 'pappe': (1, 1), 'kohle': (.6, .6)}
MITTEL = {'dielen': (.19, .12, .08), 'keller': (.38, .33, .28), 'beton': (.34, .33, .31), 'estrich': (.27, .26, .25), 'fliese': (.30, .32, .24), 'schach': (.20, .17, .13), 'holz': (.34, .23, .14)}  # farbige Texturen; alle anderen sind neutral
karten = []  # Flächen mit Licht-Textur: (Ecken, UV, Maß der Karte, UV in der Karte, Stoff, Raum, Kartennummer, Farbe)
def flaeche(a, u, v, lu, lv, stoff, raum, farbe=(1, 1, 1), uv0=None, karte=None, e4=None):
    a, u, v = (np.array(q, float) for q in (a, u, v)); e = e4 or [a, a + u * lu, a + u * lu + v * lv, a + v * lv]; o = uv0 or (0, 0)
    karten.append((e, [(o[0] + s, o[1] + t) for s, t in ((0, 0), (lu, 0), (lu, lv), (0, lv))], (lu, lv), [(0, 0), (1, 0), (1, 1), (0, 1)] if karte is None else karte[1], stoff, raum, len(karten) if karte is None else karte[0], farbe))
def wandstueck(a, u, innen, L, h, lo, raum, stoff, farbe):
    """Wand mit Löchern lo = [(s0, s1, h0, h1)], alle Teile auf einer Licht-Karte"""
    nr = len(karten); S = sorted({0, L, *[q for l in lo for q in l[:2]]})
    for s0, s1 in zip(S[:-1], S[1:]):
        if s1 - s0 < 1e-4: continue
        q = sorted([(l[2], l[3]) for l in lo if l[0] < (s0 + s1) / 2 < l[1]]); y = 0
        for a0, a1 in q + [(h, h)]:
            if a0 - y > 1e-4: flaeche(a + u * s0 + Y * y, u, Y, s1 - s0, a0 - y, stoff, raum, farbe, (s0 + (a @ np.abs(u)), y), (nr, [(s0 / L, y / h), (s1 / L, y / h), (s1 / L, a0 / h), (s0 / L, a0 / h)]))
            y = a1
    karten[nr] = karten[nr][:2] + ((L, h),) + karten[nr][3:]
def leiste(a, u, innen, s0, s1, y, hh, t, farbe): # Leiste vor der Wand
    if s1 - s0 > .03: m = a + u * (s0 + s1) / 2 + Y * (y + hh / 2) + innen * t / 2; g = np.abs(u) * (s1 - s0) + Y * hh + np.abs(innen) * t; box(m, g, 'holzd', farbe, b=.004, schritt=.4)
RAHMEN = (.30, .22, .16); LACK = (.66, .62, .52)
def seite_(R, s, y): x0, x1 = R['x']; z0, z1 = R['z']; q = {'N': ((x0, y, z0), X, x1 - x0, 'z', z0, Z), 'S': ((x1, y, z1), -X, x1 - x0, 'z', z1, -Z), 'W': ((x0, y, z1), -Z, z1 - z0, 'x', x0, X), 'O': ((x1, y, z0), Z, z1 - z0, 'x', x1, -X)}[s]; return (np.array(q[0], float),) + q[1:]
def wand(name, R, s):
    y = R['e'] * HOCH; h = R['h']; a, u, L, ax, lage, innen = seite_(R, s, y); x0, x1 = R['x']; z0, z1 = R['z']; lauf = lambda m: {'N': m - x0, 'S': x1 - m, 'W': z1 - m, 'O': m - z0}[s]; tief = []; loch = []; K.raum = name; K.lage = (np.eye(3), np.zeros(3), 0); edel = R['wand'] in ('tapete', 'putz') and R['e'] >= 0; lackf = RAHMEN if R['wand'] != 'fliese' else LACK
    for d in P['durchgaenge']:
        if name in d['raeume'] and d['achse'] == ax and abs(d['wand'] - lage) < .2 and d['e'] == R['e']:
            m = lauf(d['mitte']); s0, s1, oh = m - d['breite'] / 2, m + d['breite'] / 2, d['hoehe']; loch.append((s0, s1, 0, oh)); tief.append((s0, s1))
            if d['art'] == 'tuer' or (d['art'] == 'offen' and R['e'] >= 0):  # Zarge
                f = lackf if R['e'] >= 0 else (.34, .33, .30)
                for q0, q1 in ((s0 - .09, s0 + .004), (s1 - .004, s1 + .09)): leiste(a, u, innen, q0, q1, 0, oh + .09, .028, f)
                leiste(a, u, innen, s0 + .004, s1 - .004, oh - .004, .094, .028, f); tief[-1] = (s0 - .09, s1 + .09)
    if name == 'diele' and s == 'S': m = lauf(6.3); tief.append((m - .62, m + .62))
    for f in P['fenster']:
        if f['raum'] != name or f['seite'] != s: continue
        m = lauf(f['mitte']); b = f['breite']; s0, s1, u0, o0 = m - b / 2, m + b / 2, f['u'], f['o']; loch.append((s0, s1, u0, o0)); aus = -innen; p = lambda q, yy, t: a + u * q + Y * yy + aus * t; ff = (.50, .47, .40); keller = R['e'] < 0
        flaeche(p(s0, u0, 0), aus, Y, DICKE, o0 - u0, 'putz', name, (.6, .57, .5)); flaeche(p(s1, u0, DICKE), -aus, Y, DICKE, o0 - u0, 'putz', name, (.6, .57, .5)); flaeche(p(s0, o0, 0), u, aus, b, DICKE, 'putz', name, (.6, .57, .5)); flaeche(p(s0, u0, DICKE), u, -aus, b, DICKE, 'putz', name, (.6, .57, .5))
        q = lambda s_, yy, t, gs, gy, gt, st='holzd', fa=ff, **k: box(p(s_, yy, t), np.abs(u) * gs + Y * gy + np.abs(innen) * gt, st, fa, **k)
        for s_ in (s0 + .025, s1 - .025): q(s_, (u0 + o0) / 2, .17, .05, o0 - u0, .05)
        for yy in (u0 + .025, o0 - .025): q(m, yy, .17, b, .05, .05)
        if not keller: q(m, (u0 + o0) / 2, .168, .06, o0 - u0, .045); q(m, u0 + (o0 - u0) * .68, .17, b, .04, .035); q(m, u0 - .015, -.03, b + .16, .03, .16, b=.008); [leiste(a, u, innen, *w, .020, lackf) for w in ((s0 - .08, s0, u0, o0 - u0 + .08), (s1, s1 + .08, u0, o0 - u0 + .08), (s0, s1, o0, .08))]
        else: [q(s0 + b * (i + 1) / 5, (u0 + o0) / 2, .12, .016, o0 - u0, .016, 'metall', EISEN, b=.004) for i in range(4)]
        q(m, (u0 + o0) / 2, .175, b - .02, o0 - u0 - .02, .004, 'scheibe', (.035, .05, .075), b=.001, schritt=.25)
        for i in range(f['bretter']):  # schief davor genagelt
            n = f['bretter']; w = (.5 - MO.R.rand()) * .30; yy = u0 + (o0 - u0) * (i + .5 + .3 * (MO.R.rand() - .5)) / n; D = MO.dreh('z' if ax == 'z' else 'x', w); q(m + .03 * MO.R.randn(), yy, -.032 - .004 * i, b + .26 + .1 * MO.R.rand(), .115 + .03 * MO.R.rand(), .022, 'holz', (.62, .54, .46), b=.003, dreh_=D, schritt=.15)
    if edel:  # Fuß- und Deckenleiste
        z = 0
        for q0, q1 in sorted(tief) + [(L, L)]: leiste(a, u, innen, z, q0, 0, .11, .018, lackf); z = q1
        leiste(a, u, innen, 0, L, h - .05, .05, .035, tuple(np.array(R['farbe']) * .3 + .4))
    wandstueck(a, u, innen, L, h, loch, name, R['wand'], tuple(R['farbe']))
for n, R in P['raeume'].items():
    x0, x1 = R['x']; z0, z1 = R['z']; y = R['e'] * HOCH
    flaeche((x0, y, z1), X, -Z, x1 - x0, z1 - z0, R['boden'], n, (1, 1, 1), (x0, -z1)); flaeche((x0, y + R['h'], z0), X, Z, x1 - x0, z1 - z0, R['decke'], n, (.66, .64, .58) if R['decke'] == 'putz' else (.8, .8, .8), (x0, z0))
    for s in 'NSWO': wand(n, R, s)
# Laibungen und Schwellen
RD = {**P['raeume'], **{t['id']: P['raeume'][t['unten']] for t in P['treppen']}}
for d in P['durchgaenge']:
    b, h, m, w, n = d['breite'], d['hoehe'], d['mitte'], d['wand'], d['raeume'][0]; R = RD[n]; s, f = (R['wand'], R['farbe']) if R['e'] < 0 else ('putz', (.6, .56, .48)); bod = R['boden']; t = DICKE / 2; y = d['e'] * HOCH
    if d['achse'] == 'x': flaeche((w - t, y, m - b / 2), X, Y, DICKE, h, s, n, f); flaeche((w + t, y, m + b / 2), -X, Y, DICKE, h, s, n, f); flaeche((w - t, y + h, m - b / 2), X, Z, DICKE, b, s, n, f); flaeche((w - t, y, m + b / 2), X, -Z, DICKE, b, bod, n, (1, 1, 1), (w - t, -m - b / 2))
    else: flaeche((m - b / 2, y, w + t), -Z, Y, DICKE, h, s, n, f); flaeche((m + b / 2, y, w - t), Z, Y, DICKE, h, s, n, f); flaeche((m - b / 2, y + h, w - t), X, Z, b, DICKE, s, n, f); flaeche((m - b / 2, y, w + t), X, -Z, b, DICKE, bod, n, (1, 1, 1), (m - b / 2, -w - t))
# Treppen
for T in P['treppen']:
    x0, x1 = T['x']; z0, z1 = T['z0'], T['z1']; y = T['e'] * HOCH; n = T['stufen']; L = z0 - z1; K.raum = T['id']; K.lage = (np.eye(3), np.zeros(3), 0); kel = T['e'] < 0; oben = (lambda z: y + HOCH * (z0 - z) / L + HOCH - .30) if kel else (lambda z: P['raeume'][T['oben']]['h'] + HOCH); w, f = ('putz', (.74, .70, .62)) if kel else ('tapete', (.42, .50, .40))
    for xx, u in ((x0, -Z), (x1, Z)):  # Wangen: Trapez zwischen Lauf und Decke
        za, zb = (z0, z1) if u[2] < 0 else (z1, z0); hh = oben(z1) - y; u0 = lambda z: y + HOCH * (z0 - z) / L - .02; q = [(xx, u0(za), za), (xx, u0(zb), zb), (xx, oben(zb), zb), (xx, oben(za), za)]; st = lambda p: (abs(p[2] - za) / L, (p[1] - y + .05) / (hh + .05)); karten.append(([np.array(p, float) for p in q], [(st(p)[0] * L, p[1] - y) for p in q], (L, hh), [st(p) for p in q], w, T['id'], len(karten), f))
    flaeche(None or (0, 0, 0), X, Y, x1 - x0, math.hypot(L, HOCH) if kel else L, 'putz', T['id'], (.62, .6, .54), None, None, [np.array(p, float) for p in ((x0, oben(z1), z1), (x1, oben(z1), z1), (x1, oben(z0), z0), (x0, oben(z0), z0))])
    for a, u, yy, zz in (((x1, y, z0), -X, y, z0), ((x0, y + HOCH, z1), X, y + HOCH, z1)): flaeche(np.array(a, float) + Y * 2.2, u, Y, x1 - x0, oben(zz) - yy - 2.2, w, T['id'], f)
    for i in range(n):
        zz = z0 - L / n * (i + .5); yy = y + HOCH / n * (i + 1); fa = (.30, .21, .14); box(((x0 + x1) / 2, yy - .018, zz + .012), (x1 - x0, .036, L / n + .024), 'holzd', fa, b=.008, schritt=.2, offen='y-x+x-'); box(((x0 + x1) / 2, yy - HOCH / n / 2 - .018, zz + L / n / 2 - .012), (x1 - x0, HOCH / n, .022), 'holzd', np.array(fa) * 1.5, b=.002, schritt=.2, offen='y+y-x+x-z-')
    for k in range(6): zz = z0 - .2 - (L - .4) * k / 5; yy = y + HOCH * (z0 - zz) / L + .90; rohr([(x1, yy - .06, zz), (x1 - .065, yy - .06, zz), (x1 - .065, yy - .02, zz)], .007, 'metall', EISEN, 6)
    rohr([(x1 - .065, y + HOCH * (z0 - zz) / L + .90, zz) for zz in np.linspace(z0 - .1, z1 + .1, 14)], .022, 'holzd', HOLZ2, 9)
# Lampen
def welt(p): return (p[0], -p[2], p[1])
def licht(art, ort, watt, farbe, r, **k):
    q = bpy.data.lights.new('l', art); q.energy = watt; q.color = farbe; q.shadow_soft_size = r
    for a, b in k.items(): setattr(q, a, b)
    o = bpy.data.objects.new('l', q); o.location = welt(ort); szene.collection.objects.link(o); return o
for l in P['lampen']:
    R = P['raeume'][l['raum']]; y = R['e'] * HOCH + R['h']; K.raum = l['raum']; K.lage = (np.eye(3), np.zeros(3), 0); keller = R['e'] < 0 or l['raum'] in ('kellertreppe', 'abstell', 'kueche', 'bad'); yl = y - (.30 if R['e'] < 0 else .42); l['y'] = round(yl - .08, 3); p = (l['x'], 0, l['z']); f = np.array(l['farbe'])
    rund([(.05, y - .025), (.05, y - .002)], p, 12, 'metall', EISEN); rund([(0, y - .027), (.05, y - .025)], p, 12, 'metall', EISEN); rohr([(l['x'], y - .02, l['z']), (l['x'], yl + .07, l['z'])], .004, 'metall', EISEN, 5)
    if keller: rund([(.17, yl - .01), (.12, yl + .045), (.03, yl + .075), (.025, yl + .12)], p, 20, 'metall', (.10, .13, .11)); rund([(.028, yl + .07), (.118, yl + .042), (.168, yl - .012)], p, 20, 'metall', (.5, .5, .46))
    else: rund([(.20, yl - .10), (.13, yl + .10)], p, 24, 'schirm', f * np.array([.9, .62, .36])); rund([(.128, yl + .10), (.198, yl - .10)], p, 24, 'schirm', f * np.array([1., .74, .46]))
    rund([(0, yl - .075), (.018, yl - .068), (.03, yl - .045), (.026, yl - .02), (.014, yl + .01), (.014, yl + .03)], p, 12, 'glut', f * np.array([1., .86, .62])); w = l['watt'] * (3.1 if R['e'] < 0 else 2.3)
    o = licht('SPOT', (l['x'], yl - .12, l['z']), w * 2.2, l['farbe'], .03, spot_size=math.radians(165), spot_blend=.5); licht('POINT', (l['x'], yl - .14, l['z']), w * (.10 if keller else .42), l['farbe'], .05)
# Mond durch die Fenster, dazu schwacher Himmel
for i, (rx, rz) in enumerate(((52, 38), (58, 205))): q = bpy.data.lights.new('mond', 'SUN'); q.energy = (1.5, .8)[i]; q.color = (.50, .68, 1.); q.angle = .012; o = bpy.data.objects.new('mond', q); o.rotation_euler = (math.radians(rx), 0, math.radians(rz)); szene.collection.objects.link(o)
# Möbel
for o in P['moebel']:
    n = next((k for k, R in P['raeume'].items() if R['e'] == o['e'] and R['x'][0] - .2 <= o['x'] <= R['x'][1] + .2 and R['z'][0] - .2 <= o['z'] <= R['z'][1] + .2), None); assert n, o; K.raum = n; K.setzen(o['x'], o['e'] * HOCH, o['z'], o['r'], o['e']); getattr(MO, {'truhe': 'truhe_'}.get(o['art'], o['art']))(o)

# ---------- Licht-Karten packen, je Stockwerk ein Bild ----------
def stock(raum): return RD[raum]['e'] if raum in P['raeume'] else next(t['e'] for t in P['treppen'] if t['id'] == raum)
LAGE = {}
for e in (-1, 0, 1):
    masse = {}
    for k in karten:
        if stock(k[5]) == e: masse.setdefault(k[6], k[2])
    def packen(s):
        lage = {}; x = y = zeile = 2
        for k, (w, h) in sorted(masse.items(), key=lambda kv: -min(kv[1])):
            w, h = max(2, w * s), max(2, h * s); dr = h > w; W, H = (h, w) if dr else (w, h)
            if W > GROSS - 4: return None
            if x + W + 4 > GROSS: x = 2; y += math.ceil(zeile) + 4; zeile = 0
            if y + H + 2 > GROSS: return None
            lage[k] = (x, y, w, h, dr); x += math.ceil(W) + 4; zeile = max(zeile, H)
        return lage
    s = 110.0 * GROSS / 2048; lg = None
    while not lg: s *= .985; lg = packen(s)
    LAGE.update(lg); print('Stockwerk', e, 'Pixel je Meter', round(s, 1), 'Karten', len(masse))
gruppen = {}  # (raum, stoff, 'k'|'p') -> v, n, uv, farbe, uv1, f
for k in karten:
    g = gruppen.setdefault((k[5], k[4], 'k'), dict(v=[], n=[], uv=[], c=[], l=[], f=[])); q = len(g['v']); x, y, w, h, dr = LAGE[k[6]]; nn = np.cross(k[0][1] - k[0][0], k[0][2] - k[0][0]); nn /= np.linalg.norm(nn); ka = KACHEL[k[4]]
    for j in range(4): a, b = k[3][j]; p = (x + b * h, y + a * w) if dr else (x + a * w, y + b * h); g['v'].append(k[0][j]); g['n'].append(nn); g['uv'].append((k[1][j][0] / ka[0], k[1][j][1] / ka[1])); g['c'].append(k[7]); g['l'].append((p[0] / GROSS, p[1] / GROSS))
    g['f'] += [(q, q + 1, q + 2), (q, q + 2, q + 3)]
for (raum, st), teile in K.t.items():
    o = 0; g = gruppen[(raum, st, 'p')] = dict(v=[], n=[], uv=[], c=[], f=[]); ka = KACHEL.get(st, (1, 1))
    for v, f, n, uv, c in teile: g['v'].append(v); g['n'].append(n); g['uv'].append(uv / ka); g['c'].append(c); g['f'].append(f + o); o += len(v)
    for a in g: g[a] = np.concatenate(g[a])
for g in gruppen.values():
    for a in g: g[a] = np.asarray(g[a], int if a == 'f' else float)
for g in gruppen.values():  # Umlaufsinn passt zur Normale, sonst bleibt die Fläche beim Rechnen schwarz
    f = g['f']; q = np.einsum('ij,ij->i', np.cross(g['v'][f[:, 1]] - g['v'][f[:, 0]], g['v'][f[:, 2]] - g['v'][f[:, 0]]), g['n'][f].sum(1)) < 0; g['f'][q] = f[q][:, ::-1]
print('Dreiecke', sum(len(g['f']) for g in gruppen.values()), 'Ecken', sum(len(g['v']) for g in gruppen.values()), 'Netze', len(gruppen))
jeart = {}
for (r, s, a), g in gruppen.items(): jeart[r] = jeart.get(r, 0) + len(g['f'])
print('je Raum', jeart)

# ---------- Blender-Netze ----------
def material(name, bild=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; bs = t.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'farbe'; t.links.new(a.outputs['Color'], bs.inputs['Base Color'])
    if bild: q = t.nodes.new('ShaderNodeTexImage'); q.image = bild; t.nodes.active = q
    return m
def ding(name, gs, mat, art):
    v = np.concatenate([g['v'] for g in gs]); off = np.cumsum([0] + [len(g['v']) for g in gs]); f = np.concatenate([g['f'] + o for g, o in zip(gs, off)]); me = bpy.data.meshes.new(name); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], f.tolist()); n = np.concatenate([g['n'] for g in gs])
    c = np.concatenate([np.minimum(g['c'] * np.array(MITTEL.get(s, (1, 1, 1))), .9) for g, s in zip(gs, art)]); at = me.attributes.new('farbe', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).ravel())
    if 'l' in gs[0]: u = me.uv_layers.new(name='Licht'); uv = np.concatenate([g['l'] for g in gs])[f.ravel()]; u.data.foreach_set('uv', uv.ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(f)); me.normals_split_custom_set_from_vertices(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1).tolist()); me.materials.append(mat); o = bpy.data.objects.new(name, me); szene.collection.objects.link(o); return o, off
def bild(name, n): b = bpy.data.images.new(name, n, n, float_buffer=True); b.colorspace_settings.name = 'Non-Color'; return b
ziele, obs = {}, {}
for e in (-1, 0, 1): ks = [k for k in gruppen if k[2] == 'k' and stock(k[0]) == e]; ziele[e] = bild(f'licht{e}', GROSS); obs[e] = ding(f'raum{e}', [gruppen[k] for k in ks], material(f'm{e}', ziele[e]), [k[1] for k in ks])[0]
pk = [k for k in gruppen if k[2] == 'p']; leuchtet = ('glut', 'schirm', 'scheibe'); pa = [k for k in pk if k[1] not in leuchtet]; mo, moff = ding('moebel', [gruppen[k] for k in pa], material('mp'), [k[1] for k in pa])
def licht_schreiben():
    teile, kopf = [], []; o = 0
    for (r, s, a), g in gruppen.items():
        n, m = len(g['v']), len(g['f']); q = np.round((g['v'] - [6.6, 1, 5.3]) * 4000).astype('<i2'); pos = np.zeros((n, 4), '<i2'); pos[:, :3] = q; nn = np.zeros((n, 4), 'i1'); nn[:, :3] = np.round(g['n'] * 127); uv = np.round(np.clip(g['uv'] * 1500, -32767, 32767)).astype('<i2'); c = np.full((n, 4), 255, 'u1'); c[:, :3] = np.round(np.sqrt(np.clip(g['c'], 0, 1)) * 255)
        b = [pos.tobytes(), nn.tobytes(), uv.tobytes(), c.tobytes()]; li = np.zeros((n, 4), 'u1')
        if a == 'k': b.append(np.round(g['l'] * 65535).astype('<u2').tobytes())
        else:
            if 'bake' in g: li[:, :3] = np.round(np.sqrt(np.clip(g['bake'] / LICHT_MAX, 0, 1)) * 255)
            else: li[:] = 90
            b.append(li.tobytes())
        i = g['f'].astype('<u2' if n < 65536 else '<u4').tobytes(); b.append(i + b'\0' * (-len(i) % 4)); b = b''.join(b); kopf.append(dict(raum=r, stoff=s, art=a, e=stock(r), n=n, f=m, o=o)); teile.append(b); o += len(b)
    k = json.dumps(kopf, separators=(',', ':')).encode(); k += b' ' * (-len(k) % 4); open(f'{AUS}/welt.bin', 'wb').write(len(k).to_bytes(4, 'little') + k + b''.join(teile)); print('welt.bin', os.path.getsize(f'{AUS}/welt.bin') // 1024, 'KB')
licht_schreiben()
if SPP == 0: sys.exit()

# ---------- Licht rechnen ----------
szene.render.engine = 'CYCLES'; c = szene.cycles; c.device = 'CPU'; c.samples = SPP; c.max_bounces = 5; c.diffuse_bounces = 4; c.use_adaptive_sampling = False; c.sample_clamp_indirect = 4; szene.render.use_persistent_data = True
w = bpy.data.worlds.new('w'); szene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .16, .30, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
bk = dict(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True)
def waehle(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
from scipy.ndimage import gaussian_filter, median_filter
import time; t0 = time.time()
for e in (-1, 0, 1):
    waehle(obs[e]); bpy.ops.object.bake(margin=4, **bk); a = np.array(ziele[e].pixels[:], np.float32).reshape(GROSS, GROSS, 4)[::-1, :, :3]; np.save(f'/tmp/licht{e}.npy', a); da = a.sum(-1) > 0; print('Licht', e, 'max', a.max(), 'mittel', a[da].mean(), 'p99', np.percentile(a[da], 99), round(time.time() - t0), 's', flush=True)
    b = np.stack([median_filter(a[..., k], 3) for k in range(3)], -1); g = np.stack([gaussian_filter(b[..., k], .8) for k in range(3)], -1); m = gaussian_filter(da.astype(float), .8)[..., None]; a = np.where(da[..., None], g / np.maximum(m, .2), 0)
    Image.fromarray((np.sqrt(np.clip(a / LICHT_MAX, 0, 1)) * 255 + np.random.rand(GROSS, GROSS, 1) - .5).clip(0, 255).round().astype(np.uint8)).save(f'{AUS}/licht{e + 1}.webp', quality=90, method=6)
at = mo.data.color_attributes.new('licht', 'FLOAT_COLOR', 'POINT'); mo.data.color_attributes.active_color = at; waehle(mo); bpy.ops.object.bake(target='VERTEX_COLORS', **bk); q = np.empty(len(mo.data.vertices) * 4, np.float32); mo.data.color_attributes['licht'].data.foreach_get('color', q); q = q.reshape(-1, 4)[:, :3]
fl = np.empty(len(mo.data.polygons) * 3, int); mo.data.polygons.foreach_get('vertices', fl); fl = fl.reshape(-1, 3); ka = np.concatenate([fl[:, [0, 1]], fl[:, [1, 2]], fl[:, [2, 0]]]); ka = np.concatenate([ka, ka[:, ::-1]])
for _ in range(3):  # Ecken, die in einem anderen Teil stecken, sind schwarz: Licht der hellen Nachbarn nehmen, sonst laufen dunkle Streifen ins Sichtbare
    h = q.sum(1); nh = np.zeros(len(q)); np.maximum.at(nh, ka[:, 0], h[ka[:, 1]]); sw = h < nh * .22; gut = h[ka[:, 1]] > nh[ka[:, 0]] * .5; S = np.zeros_like(q); A = np.zeros(len(q)); np.add.at(S, ka[gut, 0], q[ka[gut, 1]]); np.add.at(A, ka[gut, 0], 1); m = sw & (A > 0); q[m] = S[m] / A[m][:, None] * .55
for i, k in enumerate(pa): gruppen[k]['bake'] = q[moff[i]:moff[i + 1]]
print('Möbel mittel', q.mean(), 'max', q.max(), round(time.time() - t0), 's', flush=True); licht_schreiben()

# ---------- Proben: kleine Würfel im Raster, je Seite ein Licht-Feld ----------
SCHRITT, N = (.8, .8), (18, 14); HOEHEN = (.45, 1.65); orte = []
def frei(e, x, y, z):
    for R in P['raeume'].values():
        if R['e'] == e and R['x'][0] + .05 < x < R['x'][1] - .05 and R['z'][0] + .05 < z < R['z'][1] - .05: return not any(h[6] == e and h[0] - .03 < x < h[2] + .03 and h[1] - .03 < z < h[3] + .03 and h[4] - .03 < y < h[5] + .03 for h in P['kaesten'])
    return any(T['e'] == e and T['x'][0] + .05 < x < T['x'][1] - .05 and T['z1'] <= z <= T['z0'] and y > HOCH * (T['z0'] - z) / (T['z0'] - T['z1']) + .1 for T in P['treppen'])
MIN = (.1, .1)
for e in range(3):
    for iy in range(2):
        for iz in range(N[1]):
            for ix in range(N[0]):
                if frei(e - 1, MIN[0] + ix * SCHRITT[0], HOEHEN[iy], MIN[1] + iz * SCHRITT[1]): orte.append((e, iy, iz, ix))
PB = 1024; je = PB // 6; v, fl, uv = [], [], []; r = .012; SEITEN = [(X, Y), (-X, Y), (Y, Z), (-Y, X), (Z, Y), (-Z, Y)]
for n, (e, iy, iz, ix) in enumerate(orte):
    c0 = np.array([MIN[0] + ix * SCHRITT[0], (e - 1) * HOCH + HOEHEN[iy], MIN[1] + iz * SCHRITT[1]])
    for k, (nn, hoch) in enumerate(SEITEN): q = len(v); re = np.cross(hoch, nn); v += [welt(c0 + (nn + re * a + hoch * b) * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; fl.append((q, q + 1, q + 2, q + 3)); i = n * 6 + k; u0, v0 = i % je * 6 + 1, i // je * 6 + 1; uv += [((u0 + a * 4) / PB, (v0 + b * 4) / PB) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
assert len(orte) * 6 / je * 6 < PB, len(orte)
pm = bpy.data.meshes.new('proben'); pm.from_pydata(v, [], fl); l = pm.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array(uv).ravel()); pz = bild('proben', PB); m = bpy.data.materials.new('p'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = pz; m.node_tree.nodes.active = t; pm.materials.append(m); po = bpy.data.objects.new('proben', pm); szene.collection.objects.link(po); waehle(po); c.samples = max(SPP, 64); bpy.ops.object.bake(margin=0, **bk)
b = np.array(pz.pixels[:], np.float32).reshape(PB, PB, 4)[..., :3]; W = np.zeros((3, 2, N[1], N[0], 4, 3), np.float32); da = np.zeros((3, 2, N[1], N[0]), bool)
for n, o in enumerate(orte): s6 = [b[(n * 6 + k) // je * 6 + 1:(n * 6 + k) // je * 6 + 5, (n * 6 + k) % je * 6 + 1:(n * 6 + k) % je * 6 + 5].mean((0, 1)) for k in range(6)]; W[o] = [sum(s6) / 6, (s6[0] - s6[1]) / 2, (s6[2] - s6[3]) / 2, (s6[4] - s6[5]) / 2]; da[o] = True
while not da.all():  # Lücken in Wänden und Möbeln aus den Nachbarn füllen
    S = np.zeros_like(W); A = np.zeros(da.shape)
    for ax in (2, 3):
        for vz in (1, -1): q = np.roll(da, vz, ax); S += np.roll(W, vz, ax) * q[..., None, None]; A += q
    g = ~da & (A > 0); W[g] = S[g] / A[g][:, None, None]; da |= g
W.astype('<f4').tofile(f'{AUS}/proben.bin'); json.dump(dict(min=MIN, schritt=SCHRITT, n=N, hoehen=HOEHEN, hoch=HOCH, max=LICHT_MAX, lampen=[[l['x'], l['y'], l['z']] for l in P['lampen']]), open(f'{AUS}/licht.json', 'w'))
print('Proben', len(orte), 'max', W.max(), round(time.time() - t0), 's'); print('FERTIG')
