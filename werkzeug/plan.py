# Das Haus: einzige Quelle für Räume, Türen, Fenster, Möbel, Lampen, Verstecke. Schreibt assets/plan.json.
# python werkzeug/plan.py   (danach werkzeug/welt.py laufen lassen)
# e = Stockwerk (-1 Keller, 0 Erdgeschoss, 1 Obergeschoss), Boden auf y = e * HOCH. x nach Osten, z nach Süden, Meter.
import json, os
HOCH = 3.0
R = {}
def raum(n, name, e, x, z, h, boden, wand, farbe, decke='putz'): R[n] = dict(name=name, e=e, x=list(x), z=list(z), h=h, boden=boden, wand=wand, farbe=farbe, decke=decke)
GRUEN, ROSA, BLAU, CREME, OCKER = (.42, .50, .40), (.66, .46, .42), (.44, .50, .56), (.80, .74, .62), (.72, .56, .36); ROH = (1, 1, 1)
raum('vorrat', 'Vorratskeller', -1, (0, 5.3), (0, 5.3), 2.35, 'estrich', 'keller', ROH, 'beton')
raum('kohle', 'Kohlenkeller', -1, (5.6, 8.5), (0, 3.0), 2.35, 'estrich', 'keller', (.62, .60, .58), 'beton')
raum('wasch', 'Waschküche', -1, (8.8, 13.2), (0, 5.3), 2.35, 'estrich', 'keller', ROH, 'beton')
raum('heizung', 'Heizungskeller', -1, (8.8, 13.2), (5.6, 10.5), 2.35, 'estrich', 'keller', (.85, .82, .78), 'beton')
raum('kgang', 'Kellerflur', -1, (5.6, 8.5), (7.8, 10.5), 2.35, 'estrich', 'keller', ROH, 'beton')
raum('werkstatt', 'Werkstatt', -1, (0, 5.3), (5.6, 10.5), 2.35, 'estrich', 'keller', (.92, .90, .84), 'beton')
raum('diele', 'Diele', 0, (4.6, 8.5), (7.8, 10.5), 2.6, 'dielen', 'tapete', GRUEN)
raum('gang', 'Flur', 0, (7.1, 8.5), (0, 7.5), 2.6, 'dielen', 'tapete', GRUEN)
raum('kellertreppe', 'Kellerabgang', 0, (5.6, 6.8), (0, 3.0), 2.6, 'dielen', 'putz', (.80, .76, .68))
raum('kueche', 'Küche', 0, (8.8, 13.2), (0, 4.6), 2.6, 'schach', 'fliese', ROH)
raum('wohn', 'Wohnzimmer', 0, (8.8, 13.2), (4.9, 10.5), 2.6, 'dielen', 'tapete', OCKER)
raum('buero', 'Arbeitszimmer', 0, (0, 4.3), (5.6, 10.5), 2.6, 'dielen', 'tapete', (.44, .30, .24))
raum('kammer', 'Altes Schlafzimmer', 0, (0, 5.3), (0, 5.3), 2.6, 'dielen', 'tapete', ROSA)
raum('oflur', 'Oberer Flur', 1, (5.6, 8.5), (0, 3.0), 2.6, 'dielen', 'tapete', CREME)
raum('ogang', 'Oberer Gang', 1, (7.1, 8.5), (3.3, 10.5), 2.6, 'dielen', 'tapete', CREME)
raum('bad', 'Badezimmer', 1, (0, 5.3), (0, 4.0), 2.6, 'schach', 'fliese', ROH)
raum('abstell', 'Abstellraum', 1, (0, 5.3), (4.3, 7.5), 2.6, 'dielen', 'putz', (.78, .74, .68))
raum('naeh', 'Nähzimmer', 1, (0, 6.8), (7.8, 10.5), 2.6, 'dielen', 'tapete', (.60, .52, .36))
raum('schlaf', 'Schlafzimmer', 1, (8.8, 13.2), (0, 5.0), 2.6, 'dielen', 'tapete', BLAU)
raum('kind', 'Kinderzimmer', 1, (8.8, 13.2), (5.3, 10.5), 2.6, 'dielen', 'tapete', (.74, .66, .44))

D = []
def weg(id, art, e, a, b, achse, wand, mitte, angel=1, auf=1, breite=None, hoehe=None): D.append(dict(id=id, art=art, e=e, raeume=[a, b], achse=achse, wand=wand, mitte=mitte, breite=breite or {'tuer': .96, 'kriech': .95}.get(art, 1.2), hoehe=hoehe or {'tuer': 2.06, 'kriech': .92}.get(art, 2.2), angel=angel, auf=auf))
T = lambda *a, **k: weg(a[0], 'tuer', *a[1:], **k); O = lambda *a, **k: weg(a[0], 'offen', *a[1:], **k)
T('k1', -1, 'kgang', 'heizung', 'x', 8.65, 9.2, 1, 1); T('k2', -1, 'kgang', 'werkstatt', 'x', 5.45, 9.2, 1, -1); T('k3', -1, 'heizung', 'wasch', 'z', 5.45, 11.0, 1, -1); T('k4', -1, 'werkstatt', 'vorrat', 'z', 5.45, 3.6, -1, -1); T('k5', -1, 'wasch', 'kohle', 'x', 8.65, 1.6, -1, 1)
weg('kr', 'kriech', -1, 'vorrat', 'kohle', 'x', 5.45, 2.4)
T('e1', 0, 'diele', 'wohn', 'x', 8.65, 9.3, 1, 1); T('e2', 0, 'diele', 'buero', 'x', 4.45, 9.2, 1, -1); T('e3', 0, 'gang', 'kellertreppe', 'x', 6.95, 2.1, -1, 1); T('e4', 0, 'gang', 'kueche', 'x', 8.65, 2.6, 1, 1); T('e5', 0, 'kellertreppe', 'kammer', 'x', 5.45, 2.1, -1, -1); T('e6', 0, 'kammer', 'buero', 'z', 5.45, 2.2, 1, -1)
O('eo1', 0, 'diele', 'gang', 'z', 7.65, 7.8, breite=1.24); O('eo2', 0, 'kueche', 'wohn', 'z', 4.75, 10.2, breite=1.3)
T('o1', 1, 'oflur', 'bad', 'x', 5.45, 2.1, 1, -1); T('o2', 1, 'ogang', 'schlaf', 'x', 8.65, 4.0, 1, 1); T('o3', 1, 'ogang', 'kind', 'x', 8.65, 8.3, -1, 1); T('o4', 1, 'schlaf', 'kind', 'z', 5.15, 11.6, -1, 1); T('o5', 1, 'ogang', 'naeh', 'x', 6.95, 9.1, 1, -1); T('o6', 1, 'bad', 'abstell', 'z', 4.15, 3.2, 1, 1); T('o7', 1, 'abstell', 'naeh', 'z', 7.65, 3.4, 1, 1)
O('oo1', 1, 'oflur', 'ogang', 'z', 3.15, 7.8, breite=1.24)
# Treppen: unten bei z0 auf Stockwerk e, oben bei z1 auf e + 1; die Enden sind offen zu den genannten Räumen
TREPPEN = [dict(id='tk', e=-1, x=[5.6, 6.8], z0=7.5, z1=3.3, unten='kgang', oben='kellertreppe', stufen=15), dict(id='te', e=0, x=[5.6, 6.8], z0=7.5, z1=3.3, unten='diele', oben='oflur', stufen=15)]
for t in TREPPEN: m = sum(t['x']) / 2; O(t['id'] + 'u', t['e'], t['unten'], t['id'], 'z', 7.65, m, breite=1.2); O(t['id'] + 'o', t['e'] + 1, t['oben'], t['id'], 'z', 3.15, m, breite=1.2)

# Fenster: Raum, Seite, Mitte, Breite, unten, oben, Bretter
FENSTER = [('kueche', 'N', 11.0, 1.1, 1.15, 2.1, 2), ('kueche', 'O', 2.9, .9, 1.0, 2.1, 3), ('wohn', 'O', 6.6, 1.1, .85, 2.15, 3), ('wohn', 'S', 11.0, 1.5, .95, 2.15, 4), ('buero', 'S', 3.4, 1.0, .9, 2.1, 3), ('buero', 'W', 8.2, 1.0, 1.0, 2.1, 3), ('kammer', 'N', 1.6, 1.1, 1.25, 2.2, 3), ('kammer', 'W', 2.4, .9, .95, 2.1, 2),
    ('oflur', 'N', 6.5, .9, .9, 2.1, 2), ('ogang', 'S', 7.8, .8, .9, 2.1, 1), ('bad', 'N', 2.9, .6, 1.45, 2.1, 0), ('abstell', 'W', 5.9, .7, 1.5, 2.1, 2), ('naeh', 'S', 3.3, 1.1, .95, 2.1, 2), ('schlaf', 'O', 2.0, 1.1, .9, 2.1, 2), ('kind', 'S', 10.6, 1.1, .95, 2.1, 1), ('kind', 'O', 7.2, 1.0, .9, 2.1, 2),
    ('wasch', 'O', 2.6, .7, 1.72, 2.12, 0), ('heizung', 'S', 10.2, .7, 1.72, 2.12, 0), ('vorrat', 'W', 3.0, .6, 1.72, 2.12, 0), ('werkstatt', 'S', 3.6, .7, 1.72, 2.12, 1)]
FENSTER = [dict(raum=a, seite=s, mitte=m, breite=b, u=u, o=o, bretter=n) for a, s, m, b, u, o, n in FENSTER]

# Möbel: Art, Stockwerk, Mitte x, z, Blickrichtung (0 Süden, 1 Osten, 2 Norden, 3 Westen), Maße
M = []
def m(art, e, x, z, r=0, **k): M.append(dict(art=art, e=e, x=x, z=z, r=r, **k))
m('matratze', -1, .95, 1.15, 0); m('regal', -1, .24, 3.7, 1, w=2.0, voll='glas'); m('regal', -1, 3.5, .24, 0, w=2.2, voll='glas'); m('kiste', -1, 4.75, 4.75, 0, w=.7); m('kiste', -1, 4.85, .5, 1, w=.55); m('eimer', -1, 2.1, .4)
m('kohle', -1, 6.45, .75, 0); m('regal', -1, 7.2, 2.78, 2, w=1.3, voll='kram')
m('waschmaschine', -1, 9.95, .36, 0); m('trog', -1, 11.15, .34, 0); m('schacht', -1, 12.85, .35, 0, auslass=True); m('tisch', -1, 10.7, 3.2, 0, w=1.3, d=.7); m('regal', -1, 12.97, 3.9, 3, w=1.8, voll='kram'); m('korb', -1, 12.6, 1.35); m('leine', -1, 11.0, 2.3)
m('kessel', -1, 12.25, 9.5, 2); m('tank', -1, 12.65, 7.1, 3); m('sicherungskasten', -1, 8.86, 7.0, 1); m('kiste', -1, 9.3, 10.05, 0, w=.7); m('rohre', -1, 8.8, 5.6)
m('regal', -1, 7.2, 10.27, 2, w=1.6, voll='kram'); m('kiste', -1, 6.0, 10.17, 0, w=.5)
m('werkbank', -1, .42, 7.9, 1, w=2.4); m('regal', -1, 1.7, 10.27, 2, w=2.0, voll='kram'); m('kiste', -1, 4.85, 6.05, 0, w=.75); m('kiste', -1, 4.8, 7.0, 1, w=.55); m('stuhl', -1, 1.5, 7.6, 3)
m('kommode', 0, 7.75, 10.27, 2, w=1.0, d=.42); m('spiegel', 0, 7.75, 10.47, 2); m('teppich', 0, 6.3, 9.1, 0, w=2.0, d=1.3, farbe=0); m('standuhr', 0, 4.83, 8.12, 1); m('haustuer', 0, 6.3, 10.55, 2)
m('kommode', 0, 8.31, 5.5, 3, w=1.1, d=.36); m('teppich', 0, 7.8, 4.6, 1, w=4.2, d=.8, farbe=1); m('bild', 0, 7.13, 4.4, 1); m('bild', 0, 7.13, 5.9, 1); m('bild', 0, 8.47, 6.7, 3)
m('kuechenzeile', 0, 10.75, .31, 0, w=2.3); m('herd', 0, 9.28, .32, 0); m('haengeschrank', 0, 9.85, .17, 0, w=1.1); m('schacht', 0, 12.85, .35, 0); m('kuehlschrank', 0, 12.87, 1.75, 3); m('tisch', 0, 11.3, 3.1, 0, w=1.25, d=.8); m('stuhl', 0, 10.35, 3.15, 1); m('stuhl', 0, 11.5, 3.85, 2); m('stuhl', 0, 12.3, 3.3, 3, kipp=1)
m('sofa', 0, 11.0, 9.98, 2, w=2.05); m('couchtisch', 0, 11.0, 8.75, 0); m('sessel', 0, 12.65, 8.3, 3); m('fernseher', 0, 12.25, 5.25, 0); m('buecher', 0, 9.0, 6.9, 1, w=2.3); m('teppich', 0, 11.0, 8.2, 0, w=2.9, d=2.2, farbe=0); m('bild', 0, 8.83, 8.45, 1)
m('schreibtisch', 0, .48, 8.2, 1); m('stuhl', 0, 1.3, 8.25, 3); m('buecher', 0, 1.35, 10.3, 2, w=2.2); m('sessel', 0, 3.75, 7.6, 3); m('safe', 0, 3.95, 5.98, 3); m('teppich', 0, 2.3, 7.9, 0, w=2.2, d=1.6, farbe=2); m('bild', 0, .03, 6.4, 1)
m('bett', 0, 1.6, 1.10, 0, w=1.5); m('nachttisch', 0, .42, .27, 0); m('nachttisch', 0, 2.78, .27, 0); m('schrank', 0, 4.2, 4.98, 2, w=1.6); m('kommode', 0, .25, 4.1, 1, w=1.2, d=.46); m('teppich', 0, 2.7, 3.3, 0, w=2.2, d=1.5, farbe=1); m('stuhl', 0, 4.8, .5, 0); m('bild', 0, 4.1, .03, 0)
m('kommode', 1, 7.85, .25, 0, w=1.0, d=.44); m('teppich', 1, 7.0, 1.7, 0, w=2.0, d=1.0, farbe=2); m('bild', 1, 5.63, .8, 1)
m('wanne', 1, .46, 1.35, 1); m('toilette', 1, 1.85, .36, 0); m('waschbecken', 1, 4.0, .27, 0); m('spiegel', 1, 4.0, .03, 0); m('regal', 1, .24, 3.35, 1, w=1.0, voll='kram')
m('regal', 1, .24, 5.9, 1, w=2.4, voll='kram'); m('kiste', 1, 4.8, 4.85, 0, w=.7); m('kiste', 1, 4.85, 6.0, 1, w=.6); m('schrank', 1, 1.25, 7.17, 2, w=1.5); m('kiste', 1, 2.0, 4.62, 0, w=.5)
m('bett', 1, 1.12, 8.75, 1, w=.95); m('tisch', 1, 3.35, 10.12, 2, w=1.3, d=.62); m('naehmaschine', 1, 3.35, 10.12, 2); m('stuhl', 1, 3.3, 9.45, 0); m('truhe', 1, 5.75, 10.18, 2); m('teppich', 1, 4.5, 9.0, 0, w=2.0, d=1.3, farbe=0); m('nachttisch', 1, .27, 9.55, 1)
m('kommode', 1, 7.3, 6.0, 1, w=1.1, d=.36); m('teppich', 1, 7.8, 6.6, 1, w=5.0, d=.8, farbe=1); m('bild', 1, 8.47, 6.0, 3); m('bild', 1, 7.13, 7.4, 1)
m('bett', 1, 10.6, 1.10, 0, w=1.6); m('nachttisch', 1, 9.45, .27, 0); m('nachttisch', 1, 11.75, .27, 0); m('schacht', 1, 12.85, .35, 0, klappe=True); m('schrank', 1, 12.87, 3.75, 3, w=1.7); m('kommode', 1, 9.95, 4.74, 2, w=1.1, d=.46); m('spiegel', 1, 9.95, 4.97, 2); m('teppich', 1, 10.6, 3.0, 0, w=2.6, d=1.5, farbe=0); m('bild', 1, 8.83, 2.0, 1)
m('bett', 1, 12.65, 9.35, 2, w=.95); m('regal', 1, 9.04, 6.3, 1, w=1.4, voll='spiel'); m('tisch', 1, 10.5, 10.17, 2, w=1.0, d=.6); m('stuhl', 1, 10.5, 9.5, 0); m('schaukelpferd', 1, 10.7, 7.3, 1); m('teppich', 1, 11.1, 7.7, 0, w=2.2, d=1.8, farbe=2); m('kiste', 1, 12.85, 5.75, 0, w=.6); m('bild', 1, 13.17, 8.3, 3)

L = []
def l(raum, x, z, watt, farbe=(.92, .74, .52), art='schirm'): L.append(dict(raum=raum, x=x, z=z, watt=watt, farbe=list(farbe), art=art))
KALT = (.80, .90, .92)
l('vorrat', 2.9, 2.5, 20); l('wasch', 10.9, 2.6, 26, KALT); l('heizung', 10.9, 8.0, 24, (.95, .62, .38)); l('kgang', 7.0, 9.1, 15); l('werkstatt', 2.3, 8.0, 32); l('kohle', 7.3, 1.4, 6)
l('diele', 6.3, 9.2, 30); l('gang', 7.8, 4.0, 15); l('kueche', 11.2, 2.5, 30, KALT); l('wohn', 11.0, 7.7, 26); l('buero', 2.2, 8.0, 24); l('kammer', 2.9, 3.0, 13); l('kellertreppe', 6.2, 1.5, 8)
l('oflur', 7.0, 1.6, 16); l('ogang', 7.8, 7.6, 11); l('bad', 2.9, 2.1, 26, KALT); l('abstell', 2.8, 5.8, 9); l('naeh', 4.1, 9.1, 20); l('schlaf', 10.9, 2.7, 13); l('kind', 11.0, 7.9, 14)

# Kollision je Möbel: [Breite, Tiefe, unten, oben]; None = kein Hindernis
MASS = {'matratze': None, 'eimer': (.32, .32, 0, .35), 'regal': ('w', .46, 0, 1.9), 'kiste': ('w', 'w', 0, .55), 'kohle': (1.5, 1.2, 0, .5), 'waschmaschine': (.64, .64, 0, .9), 'trog': (.9, .6, 0, .9), 'schacht': (.7, .7, 0, 2.6), 'tisch': ('w', 'd', .68, .78), 'korb': (.46, .46, 0, .5), 'leine': None, 'kessel': (1.2, 1.0, 0, 2.0), 'tank': (1.8, .9, 0, 1.6), 'sicherungskasten': None, 'rohre': None, 'werkbank': ('w', .74, .72, .9), 'stuhl': (.44, .44, 0, .9),
        'kommode': ('w', 'd', 0, .85), 'spiegel': None, 'teppich': None, 'standuhr': (.5, .36, 0, 2.1), 'haustuer': None, 'bild': None, 'kuechenzeile': ('w', .62, 0, .92), 'herd': (.62, .62, 0, .92), 'haengeschrank': None, 'kuehlschrank': (.66, .64, 0, 1.6), 'sofa': ('w', .92, 0, .85), 'couchtisch': (1.1, .6, 0, .45), 'sessel': (.9, .86, 0, .9), 'fernseher': (1.0, .5, 0, 1.05), 'buecher': ('w', .36, 0, 2.15), 'schreibtisch': (1.5, .78, 0, .78), 'safe': (.6, .6, 0, .75),
        'bett': ('w', 2.1, .52, .80), 'nachttisch': (.46, .42, 0, .6), 'schrank': ('w', .6, 0, 2.1), 'wanne': (1.75, .8, 0, .62), 'toilette': (.42, .68, 0, .8), 'waschbecken': (.62, .5, 0, .88), 'naehmaschine': None, 'truhe': (1.0, .52, 0, .56), 'schaukelpferd': (.9, .36, 0, .75)}
H = []
def huelle(o):
    k = MASS[o['art']]
    if not k: return None
    w, d, u, h = [o.get(v, v) if isinstance(v, str) else v for v in k]
    if o.get('kipp'): w = d = .7
    return (w, d, u, h) if o['r'] % 2 == 0 else (d, w, u, h)
for o in M:
    k = huelle(o)
    if k: w, d, u, h = k; H.append([round(o['x'] - w / 2, 3), round(o['z'] - d / 2, 3), round(o['x'] + w / 2, 3), round(o['z'] + d / 2, 3), u, h, o['e'], o['art']])
    if o['art'] == 'bett':  # Kopf- und Fußteil reichen bis unten
        for s in (-1, 1): a = s * 1.03; x, z = [(0, a), (a, 0), (0, -a), (-a, 0)][o['r']]; b, t = (o['w'] / 2, .03) if o['r'] % 2 == 0 else (.03, o['w'] / 2); H.append([round(v, 3) for v in (o['x'] + x - b, o['z'] + z - t, o['x'] + x + b, o['z'] + z + t)] + [0, .95, o['e'], 'bettende'])

# Orte für Dinge: Stockwerk, x, Höhe über dem Boden, z
ORTE = {'matratze': (-1, 1.0, .17, 1.9), 'vorratsregal': (-1, 3.3, 1.02, .24), 'kohle': (-1, 6.9, .22, 1.25), 'waschtisch': (-1, 10.6, .775, 3.2), 'waschkorb': (-1, 12.6, .46, 1.35), 'kesselboden': (-1, 11.3, .0, 10.15), 'werkbank': (-1, .45, .905, 8.5), 'werkregal': (-1, 1.5, 1.02, 10.25), 'kellerregal': (-1, 7.3, 1.02, 10.25),
        'dielenkommode': (0, 7.6, .855, 10.25), 'flurkommode': (0, 8.3, .855, 5.3), 'kuechentisch': (0, 11.3, .785, 3.1), 'kuechenzeile': (0, 10.1, .925, .35), 'couchtisch': (0, 11.1, .455, 8.7), 'sofa': (0, 10.6, .47, 9.85), 'schreibtisch': (0, .5, .785, 7.75), 'untermbett': (0, 1.6, .0, 1.5), 'kammerkommode': (0, .27, .855, 4.3), 'kammernacht': (0, 2.78, .605, .27),
        'oflurkommode': (1, 7.8, .855, .26), 'wanne': (1, .48, .20, 1.5), 'badregal': (1, .26, 1.02, 3.3), 'abstellregal': (1, .26, 1.02, 6.1), 'naehtisch': (1, 3.85, .785, 10.1), 'naehbett': (1, 1.3, .80, 8.75), 'schlafkommode': (1, 9.8, .855, 4.72), 'schlafnacht': (1, 11.75, .605, .27), 'unterschlafbett': (1, 10.6, .0, 1.4), 'kindtisch': (1, 10.3, .785, 10.15), 'kinderbett': (1, 12.65, .80, 9.0), 'kindregal': (1, 9.06, 1.02, 6.2)}
TRUHE, SAFE = 'truhe', 'safe'
# Fünf Verteilungen. Truhe braucht den kleinen Schlüssel, Safe den Zettel mit den Zahlen.
SAAT = [
    dict(hausschluessel='safe', brecheisen='werkregal', bolzenschneider='truhe', sicherung='schlafnacht', truhenschluessel='kuechentisch', zettel='kindtisch'),
    dict(hausschluessel='truhe', brecheisen='unterschlafbett', bolzenschneider='waschtisch', sicherung='safe', truhenschluessel='badregal', zettel='werkbank'),
    dict(hausschluessel='wanne', brecheisen='safe', bolzenschneider='kinderbett', sicherung='truhe', truhenschluessel='kesselboden', zettel='kammernacht'),
    dict(hausschluessel='kindregal', brecheisen='truhe', bolzenschneider='safe', sicherung='kuechenzeile', truhenschluessel='schreibtisch', zettel='waschkorb'),
    dict(hausschluessel='safe', brecheisen='kohle', bolzenschneider='abstellregal', sicherung='truhe', truhenschluessel='untermbett', zettel='schlafkommode')]
for s in SAAT:
    assert s['truhenschluessel'] in ORTE or s['truhenschluessel'] == 'safe' and s['zettel'] in ORTE; assert s['zettel'] in ORTE and len(set(s.values())) == 6
plan = dict(hoch=HOCH, raeume=R, durchgaenge=D, treppen=TREPPEN, fenster=FENSTER, moebel=M, kaesten=H, lampen=L, orte={k: list(v) for k, v in ORTE.items()}, saat=SAAT,
    start=dict(e=-1, x=1.9, z=2.5, gier=-2.2), litze=dict(e=1, x=7.6, z=5.0, gier=0), menue=dict(x=8.25, y=1.45, z=8.05, bx=6.75, by=1.28, bz=9.75, zx=6.05, zz=9.15, gier=2.0),
    geraete=dict(haustuer=dict(e=0, x=6.3, z=10.5), sicherungskasten=dict(e=-1, x=8.86, z=7.0), truhe=dict(e=1, x=5.75, z=10.18), safe=dict(e=0, x=3.95, z=5.98), schacht=dict(e=1, x=12.85, z=.35, zu=dict(e=-1, x=12.45, z=2.1, gier=0))))
if __name__ == '__main__':
    json.dump(plan, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/plan.json'), 'w'), ensure_ascii=False, separators=(',', ':')); print(len(R), 'Räume', len([d for d in D if d['art'] == 'tuer']), 'Türen', len(M), 'Möbel')
    for h in H:  # Möbel dürfen keine Tür zustellen und in keiner Wand stecken
        r = [q for q in R.values() if q['e'] == h[6] and q['x'][0] - .02 <= h[0] and h[2] <= q['x'][1] + .02 and q['z'][0] - .02 <= h[1] and h[3] <= q['z'][1] + .02]
        if not r: print('steckt in der Wand:', h)
        for d in D:
            if d['e'] != h[6] or h[4] > 1: continue
            a, b = (d['wand'], d['mitte']) if d['achse'] == 'x' else (d['mitte'], d['wand']); w, t = (.15 + .55, d['breite'] / 2) if d['achse'] == 'x' else (d['breite'] / 2, .15 + .55)
            if h[0] < a + w and h[2] > a - w and h[1] < b + t and h[3] > b - t: print('im Türweg:', d['id'], h)
