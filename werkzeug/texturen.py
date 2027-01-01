# Erzeugt alle Oberflächen-Texturen selbst (nur Rechnen, keine fremden Bilder).
# python werkzeug/texturen.py assets
# <name>.webp = Farbe, <name>_n.webp = R,G Normale, B Rauheit
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
AUS = sys.argv[1]; N = 1024
R = np.random.RandomState(11)
fx = np.fft.fftfreq(N)[:, None] * N; fy = np.fft.fftfreq(N)[None, :] * N
def rausch(lo, hi, k=1.0, zx=1.0, zy=1.0):
    """kachelbares Rauschen mit Frequenzen lo..hi (Wellen pro Kachel), zx/zy strecken; Mittel 0, Streuung 1"""
    f = np.sqrt((fx * zy) ** 2 + (fy * zx) ** 2) + 1e-6
    s = np.where((f >= lo) & (f <= hi), f ** -k, 0) * np.exp(2j * np.pi * R.rand(N, N))
    a = np.fft.ifft2(s).real; return (a - a.mean()) / (a.std() + 1e-9)
def weich(a, s):
    g = np.exp(-2 * (np.pi * s / N) ** 2 * (fx ** 2 + fy ** 2)); return np.fft.ifft2(np.fft.fft2(a) * g).real
def glatt(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
Y, X = np.mgrid[0:N, 0:N] / N   # Y nach unten
def abstand(cx, cy):
    dx = np.abs(X - cx); dy = np.abs(Y - cy); return np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy))
def speichern(name, farbe, h, rauh, tiefe, q=88):
    """farbe linear 0..1, h Höhe in Metern-ähnlich, tiefe = Stärke"""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * tiefe; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * tiefe
    l = np.sqrt(gx ** 2 + gy ** 2 + 1); n = np.stack([-gx / l, gy / l], -1) * 0.5 + 0.5
    f = np.clip(farbe, 0, 1); f = np.where(f <= 0.0031308, f * 12.92, 1.055 * f ** (1 / 2.4) - 0.055)
    Image.fromarray((f * 255 + R.rand(N, N, 1) - 0.5).clip(0, 255).round().astype(np.uint8)).save(f'{AUS}/{name}.webp', quality=q, method=6)
    nr = np.concatenate([n, np.clip(rauh, 0.04, 1)[..., None]], -1)
    Image.fromarray((nr * 255).clip(0, 255).round().astype(np.uint8)).save(f'{AUS}/{name}_n.webp', quality=q, method=6)
    print(name, os.path.getsize(f'{AUS}/{name}.webp') // 1024, os.path.getsize(f'{AUS}/{name}_n.webp') // 1024, 'KB')
def linien(pfade, breite):
    """Linienmaske (kachelbar), pfade = Liste von Punktlisten 0..1"""
    im = Image.new('L', (N, N)); d = ImageDraw.Draw(im)
    for p, b in pfade:
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1): d.line([((x + ox) * N, (y + oy) * N) for x, y in p], fill=255, width=max(1, int(round(b * breite))))
    return np.asarray(im, np.float32) / 255
def riss(x, y, w, n, l=0.02, k=0.5):
    p = [(x, y)]
    for _ in range(n): w += (R.rand() - 0.5) * k; x += np.cos(w) * l * (0.5 + R.rand()); y += np.sin(w) * l * (0.5 + R.rand()); p.append((x, y))
    return p

# ---------- Sichtbeton: 3,2 m Kachel, zwei Schaltafeln 1,6 x 3,2 ----------
def beton():
    wolk = rausch(1, 9, 1.3); mittel = rausch(8, 60, 1.0); fein = rausch(80, 500, 0.2); lauf = rausch(6, 160, 0.9, zx=1, zy=14)
    tafel = np.where(X < 0.5, 0.012, -0.012)
    f = 0.345 + wolk * 0.026 + mittel * 0.012 + fein * 0.012 + np.clip(lauf, -2, 2) * 0.012 + tafel
    h = wolk * 0.25 + mittel * 0.25 + fein * 0.13
    # Fugen
    dx = np.minimum(np.minimum(X, 1 - X), np.abs(X - 0.5)); dy = np.minimum(Y, 1 - Y)
    fuge = np.maximum(1 - glatt(dx, 0.0008, 0.0028), 1 - glatt(dy, 0.0008, 0.0028)); saum = np.maximum(np.exp(-dx / 0.012), np.exp(-dy / 0.012))
    f = f * (1 - 0.5 * fuge) * (1 - 0.13 * saum * (0.6 + 0.4 * np.clip(mittel, -1, 1))); h -= fuge * 5; 
    # waagerechte Brettstöße, kaum sichtbar
    for yb in (0.333, 0.667): h -= (1 - glatt(np.abs(Y - yb + mittel * 0.0002), 0.0005, 0.0014)) * 0.9; f *= 1 - 0.07 * np.exp(-np.abs(Y - yb) / 0.003)
    # Ankerlöcher
    for cx in (0.125, 0.375, 0.625, 0.875):
        for cy in (0.167, 0.5, 0.833):
            r = abstand(cx, cy); loch = 1 - glatt(r, 0.0062, 0.0085); rand = np.exp(-((r - 0.0105) / 0.0022) ** 2)
            f = f * (1 - 0.62 * loch) * (1 - 0.1 * rand); h -= loch * 9; h += rand * 0.7
            sp = np.exp(-(np.minimum(np.abs(X - cx), 1 - np.abs(X - cx)) / 0.006) ** 2) * np.where(Y > cy, np.exp(-(Y - cy) / 0.07), 0); f *= 1 - 0.2 * sp
    # Luftblasen
    pore = np.zeros((N, N))
    im = Image.new('L', (N, N)); d = ImageDraw.Draw(im)
    for _ in range(1500):
        x, y = R.rand(2) * N; r = 0.6 + R.rand() ** 4 * 3.2; d.ellipse([x - r, y - r, x + r, y + r], fill=int(150 + 105 * R.rand()))
    pore = np.asarray(im, np.float32) / 255; pw = weich(pore, 0.6); f *= 1 - 0.4 * pw; h -= pw * 3.5
    c = np.stack([f * 1.035, f, f * 0.945], -1); warm = glatt(rausch(1, 5, 1.2), 0.2, 2)[..., None]; c = c * (1 - warm * np.array([0.0, 0.04, 0.11]))
    speichern('beton', c, h, 0.80 + mittel * 0.03 - wolk * 0.035 + fuge * 0.1, 0.16)

# ---------- Streifen: 3,2 m Kachel, unten verblasste Zirkusstreifen, Leiste, oben fleckiger Putz ----------
def streifen():
    wolk = rausch(1, 9, 1.3); mittel = rausch(8, 60, 1.0); fein = rausch(80, 500, 0.2); lauf = rausch(5, 120, 0.9, zx=1, zy=16)
    hoch = 1 - Y; kante = 1.28 / 3.2; unten = 1 - glatt(hoch, kante - 0.0015, kante + 0.0015)
    s = np.abs(((X * 10) % 1) - 0.5) * 2; rot = 1 - glatt(s + mittel * 0.012, 0.49, 0.52)
    putz = np.stack([0.40 + wolk * 0.03, 0.365 + wolk * 0.03, 0.285 + wolk * 0.028], -1) * (1 + 0.05 * fein + 0.07 * np.clip(lauf, -2, 2))[..., None]
    creme = np.stack([0.50, 0.42, 0.28], 0) * (1 + 0.06 * wolk + 0.05 * np.clip(lauf, -2, 2))[..., None]; rott = np.array([0.30, 0.035, 0.028]) * (1 + 0.10 * wolk + 0.06 * np.clip(lauf, -2, 2))[..., None]
    lack = creme * (1 - rot[..., None]) + rott * rot[..., None]; c = putz * (1 - unten[..., None]) + lack * unten[..., None]
    # abgeplatzte Stellen: grauer Beton, darunter mehr als oben
    ab = glatt(rausch(3, 90, 1.15) + (0.55 - hoch) * 0.7, 1.75, 1.85); beton_f = np.array([0.23, 0.215, 0.19]) * (1 + 0.12 * mittel)[..., None]; c = c * (1 - ab[..., None]) + beton_f * ab[..., None]
    # Schmutz: Sockel, Decke, Laufspuren
    schmutz = np.clip(np.exp(-hoch / 0.05) * 0.55 + np.exp(-Y / 0.06) * 0.35 + glatt(lauf, 1.1, 2.6) * 0.25 + glatt(wolk, 1, 2.4) * 0.22, 0, 0.8); c *= (1 - schmutz[..., None] * np.array([0.85, 0.9, 1.0]))
    # Leiste
    d = np.abs(hoch - kante); leiste = 1 - glatt(d, 0.010, 0.0118); holz = np.array([0.085, 0.045, 0.026]) * (1 + 0.2 * rausch(4, 200, 0.8, zx=20, zy=1))[..., None]; c = c * (1 - leiste[..., None]) + holz * leiste[..., None]
    c *= (1 - 0.35 * np.exp(-np.clip(kante - 0.011 - hoch, 0, 1) / 0.006) * (hoch < kante - 0.011))[..., None]
    h = wolk * 0.2 + mittel * 0.18 + fein * 0.09 - ab * 3.2 * (1 + 0.1 * mittel) + leiste * (6 - (d / 0.012) ** 2 * 3)
    speichern('streifen', c, h, 0.72 - unten * 0.24 + ab * 0.2 + schmutz * 0.2 - leiste * 0.1 + mittel * 0.03, 0.2)

# ---------- Lack: 1 m breite, 2 m hohe Tür mit Füllungen, UV 0..1 ----------
def tuer():
    wolk = rausch(1, 9, 1.3); mittel = rausch(8, 60, 1.0); ader = rausch(3, 300, 0.7, zx=1, zy=26); kratz = rausch(5, 200, 0.5, zx=1, zy=9)
    f = np.stack([0.035 + 0 * X, 0.092 + 0 * X, 0.082 + 0 * X], -1) * (1 + 0.13 * wolk + 0.09 * ader)[..., None]
    h = ader * 0.35 + mittel * 0.12; tief = np.zeros((N, N)); rand = np.zeros((N, N))
    for x0, x1, y0, y1 in ((0.15, 0.85, 0.07, 0.42), (0.15, 0.85, 0.55, 0.93)):
        ab = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y) * 2); innen = glatt(ab, 0, 0.03); h -= innen * 9 - glatt(ab, 0.07, 0.12) * 5; rand = np.maximum(rand, np.exp(-(ab / 0.013) ** 2)); tief = np.maximum(tief, innen)
    ab = np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y) * 2); abrieb = np.clip(glatt(np.exp(-ab / 0.03) + 0.30 * rausch(4, 160, 0.9), 0.95, 1.1) + glatt(kratz + mittel * 0.4, 2.5, 2.8) * 0.7, 0, 1)
    roh = np.array([0.20, 0.125, 0.068]) * (1 + 0.22 * ader)[..., None]; f = f * (1 - abrieb[..., None]) + roh * abrieb[..., None]
    hand = np.exp(-(((X - 0.9) / 0.10) ** 2 + ((Y - 0.51) / 0.10) ** 2)); f *= (1 - 0.45 * hand - 0.6 * rand - 0.5 * np.exp(-(1 - Y) / 0.05))[..., None].clip(0.15, 1)
    speichern('tuer', f, h, 0.42 + abrieb * 0.4 + rand * 0.3 + mittel * 0.04, 0.22)

# ---------- Estrich: 4 m Kachel ----------
def estrich():
    wolk = rausch(1, 7, 1.3); mittel = rausch(8, 70, 1.0); fein = rausch(90, 500, 0.15); kelle = rausch(4, 90, 1.0, zx=5, zy=1) * glatt(rausch(1, 6), -0.5, 1)
    korn = (rausch(150, 500, 0) > 2.1).astype(np.float32)
    f = 0.30 + wolk * 0.024 + mittel * 0.013 + fein * 0.011 + kelle * 0.009
    h = wolk * 0.2 + mittel * 0.2 + fein * 0.11 + kelle * 0.22 - korn * 0.5; f *= 1 - korn * 0.16
    d = np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)); fuge = 1 - glatt(d, 0.0009, 0.0024); f = f * (1 - 0.62 * fuge) * (1 - 0.1 * np.exp(-d / 0.01)); h -= fuge * 5
    r = linien([(riss(0.2, 0.0, 1.3, 46, 0.018, 0.7), 1), (riss(0.62, 0.45, 0.4, 20, 0.018, 0.9), 1), (riss(0.44, 0.52, 3.6, 13), 1)], 1.6); rw = weich(r, 0.7); f *= 1 - 0.55 * rw; h -= rw * 3
    # Reifen-/Schleifspuren und Farbspritzer
    spur = glatt(rausch(2, 40, 0.8, zx=1, zy=10), 1.1, 2.4); f *= 1 - 0.13 * spur
    im = Image.new('L', (N, N)); dr = ImageDraw.Draw(im)
    for _ in range(120): x, y = R.rand(2) * N; q = 0.8 + R.rand() ** 5 * 7; dr.ellipse([x - q, y - q * 0.9, x + q, y + q], fill=255)
    sp = weich(np.asarray(im, np.float32) / 255, 0.5); f = f * (1 - sp) + sp * 0.46; h += sp * 0.5
    nass = glatt(rausch(1, 5, 1.6) + mittel * 0.12, 0.75, 1.5)      # feuchte Stellen: dunkler, glatt
    f *= 1 - 0.36 * nass; h *= 1 - 0.75 * nass
    rauh = 0.66 + mittel * 0.045 - wolk * 0.05 - kelle * 0.02; rauh = rauh * (1 - nass) + 0.16 * nass
    speichern('estrich', np.stack([f * 1.03, f, f * 0.95], -1), h, rauh, 0.16)

# ---------- Trapezblech: 2 m x 1 m ----------
def blech():
    p = (X * 10) % 1; prof = glatt(p, 0.08, 0.2) - glatt(p, 0.55, 0.67); kratz = rausch(20, 400, 0.4, zx=1, zy=18); wolk = rausch(1, 10, 1.2); fein = rausch(80, 500, 0.2)
    abrieb = glatt(kratz * 0.6 + wolk * 0.5 + (Y - 0.5) * 0.6, 1.25, 1.9); rost = glatt(rausch(2, 60, 1.1) + (Y - 0.6) * 2.2, 1.7, 2.7)
    lack = np.array([0.085, 0.12, 0.155]); roh = np.array([0.42, 0.42, 0.42]); ro = np.array([0.19, 0.075, 0.032])
    c = lack[None, None] * (1 + wolk[..., None] * 0.1 + fein[..., None] * 0.05); c = c * (1 - abrieb[..., None]) + roh * abrieb[..., None]; c = c * (1 - rost[..., None]) + ro * (1 + fein[..., None] * 0.25) * rost[..., None]
    c *= (0.80 + 0.2 * prof)[..., None]
    h = prof * 16 + wolk * 0.3 + rost * (fein * 0.5) - abrieb * 0.3
    for yb in (0.07, 0.93):
        for i in range(10): r = np.hypot((X - (i + 0.375) / 10) * 1, (Y - yb) * 0.5); s = 1 - glatt(r, 0.0035, 0.005); h += s * 3; c *= (1 - 0.35 * np.exp(-((r - 0.006) / 0.0015) ** 2))[..., None]
    speichern('blech', c, h, 0.5 + rost * 0.35 - abrieb * 0.08 + fein * 0.03, 0.2)

# ---------- Schaltafel/Kiste: 1,6 m, Bretter quer ----------
def holz():
    n = 9; b = np.floor(Y * n); t = Y * n - b; ton = np.array([0.94, 1.1, 0.86, 1.03, 0.9, 1.08, 0.97, 1.12, 0.88])[b.astype(int) % n]
    ver = (b * 0.37) % 1; welle = rausch(1, 8, 1.2); faser = np.sin((t * 3.2 + welle * 0.55 + ver * 9 + 0.4 * np.sin((X + ver) * 6.283)) * 6.283) * 0.5 + 0.5; fein = rausch(30, 500, 0.5, zx=20, zy=1); wolk = rausch(1, 9, 1.2)
    f = (0.30 + 0.055 * faser + fein * 0.028 + wolk * 0.022) * ton
    d = np.minimum(t, 1 - t) / n; spalt = 1 - glatt(d, 0.0018, 0.004); f = f * (1 - 0.8 * spalt) * (1 - 0.2 * np.exp(-d / 0.008)); h = faser * 0.4 + fein * 0.2 - spalt * 7
    for i in range(n):
        for cx in (0.06, 0.94): r = np.hypot(X - cx, Y - (i + 0.5) / n); s = 1 - glatt(r, 0.0035, 0.005); f *= 1 - 0.6 * s; h -= s * 2
    c = np.stack([f * 1.18, f * 0.8, f * 0.47], -1); grau = glatt(wolk, 0.3, 2)[..., None] * 0.35; c = c * (1 - grau) + f[..., None] * 0.8 * grau
    speichern('holz', c, h, 0.8 + fein * 0.03, 0.2)

# ---------- Klinker im Blockverband: 2,4 m x 2,4 m (Kesselhaus) ----------
def klinker():
    r, sp = 32, 10; zeile = np.floor(Y * r); kopf = zeile % 2; n = np.where(kopf > 0, sp * 2, sp); vx = X * n + kopf * 0.5; sx = (np.floor(vx) % n).astype(int); tx = vx - np.floor(vx); ty = Y * r - zeile
    mittel = rausch(8, 90, 0.9); fein = rausch(90, 500, 0.1); wolk = rausch(1, 7, 1.2)
    d = np.minimum(np.minimum(tx, 1 - tx) / n, np.minimum(ty, 1 - ty) / r) + rausch(30, 200, 0.7) * 0.0004; fuge = 1 - glatt(d, 0.0016, 0.0034)
    z1, z2 = R.rand(r, sp * 2)[zeile.astype(int), sx], R.rand(r, sp * 2)[zeile.astype(int), sx]
    a, b, k = np.array([0.215, 0.070, 0.042]), np.array([0.150, 0.058, 0.048]), np.array([0.060, 0.040, 0.044])  # rot, violettbraun, gesintert
    c = a * (1 - z1[..., None]) + b * z1[..., None]; dunkel = glatt(z2, 0.80, 0.90)[..., None]; c = c * (1 - dunkel) + k * dunkel; c = c * (1 + mittel * 0.09 + fein * 0.10)[..., None]
    russ = glatt(wolk + mittel * 0.2, 0.5, 2.2)[..., None]; salz = glatt(rausch(2, 30, 1.0) + fein * 0.1, 1.5, 2.6)[..., None]
    c = c * (1 - fuge[..., None]) + np.array([0.20, 0.185, 0.165]) * (1 + fein[..., None] * 0.1) * fuge[..., None]; c = c * (1 - 0.45 * russ); c = c * (1 - salz * 0.45) + 0.36 * salz * 0.45
    h = (1 - fuge) * 3.2 + (z1 - 0.5) * 1.1 + mittel * 0.35 + fein * 0.3 - (fein > 2.3) * 1.0
    speichern('klinker', c * 1.25, h, 0.84 - dunkel[..., 0] * 0.32 * (1 - fuge) + fein * 0.03, 0.17, 90)

# ---------- Wandfliesen: 1,6 m x 3,2 m, unten flaschengrün, oben elfenbein ----------
def fliese():
    sp, r = 10, 20; zeile = np.floor((1 - Y) * r - 1e-9).astype(int); sx = np.floor(X * sp).astype(int) % sp; tx = X * sp % 1; ty = (1 - Y) * r % 1   # zeile zählt von unten
    d = np.minimum(np.minimum(tx, 1 - tx) / sp / 1.0, np.minimum(ty, 1 - ty) / r * 2) * 1.6; fuge = 1 - glatt(d, 0.0020, 0.0042)   # in Metern
    z = R.rand(r, sp)[zeile, sx]; z2 = R.rand(r, sp)[zeile, sx]; kx, ky = R.rand(r, sp)[zeile, sx] - .5, R.rand(r, sp)[zeile, sx] - .5
    mittel = rausch(8, 90, 0.9, zy=.5); fein = rausch(90, 500, 0.1); wolk = rausch(1, 7, 1.2)
    gruen, elf, schwarz = np.array([0.028, 0.105, 0.072]), np.array([0.56, 0.52, 0.40]), np.array([0.022, 0.024, 0.024])
    c = np.where((zeile < 9)[..., None], gruen, np.where((zeile == 9)[..., None], schwarz, elf)) * (0.86 + 0.26 * z + mittel * 0.03)[..., None]
    fehl = ((z2 > 0.972) & (zeile != 9)).astype(np.float32); c = c * (1 - fehl[..., None]) + np.array([0.25, 0.225, 0.19]) * (1 + fein[..., None] * 0.15) * fehl[..., None]
    pf = [(riss(R.rand(), R.rand(), R.rand() * 6.28, 12, 0.016, 0.6), 0.6) for _ in range(16)]; k = weich(linien(pf, 2.2), 0.6); c = c * (1 - 0.6 * k[..., None])
    c = c * (1 - fuge[..., None]) + np.array([0.15, 0.14, 0.12]) * fuge[..., None]; lauf = glatt(rausch(3, 90, 0.9, zx=1, zy=16), 0.8, 2.4); fuss = np.exp(-(1 - Y) / 0.05); c = c * (1 - 0.40 * lauf - 0.4 * fuss * (0.7 + 0.2 * mittel))[..., None].clip(0.1, 1)
    woelb = -((2 * tx - 1) ** 6 + (2 * ty - 1) ** 6) * 1.1 + (kx * (tx - .5) + ky * (ty - .5)) * 3.0   # jede Fliese liegt minimal schief: lebendige Spiegelung
    h = woelb * (1 - fuge) - fuge * 3 - fehl * (5 - mittel) - k * 2 + wolk * 0.1
    speichern('fliese', c, h, 0.20 + fuge * 0.55 + fehl * 0.6 + lauf * 0.22 + fuss * 0.25 + mittel * 0.02, 0.15, 90)

# ---------- Hallenboden: Platten 40 cm im Schachbrett, matt gelaufen, 4 m ----------
def schach():
    n = 10; i, j = np.floor(X * n).astype(int), np.floor(Y * n).astype(int); tx, ty = X * n % 1, Y * n % 1; z = R.rand(n, n)[j, i]; kx, ky = R.rand(n, n)[j, i] - .5, R.rand(n, n)[j, i] - .5
    wolk = rausch(1, 7, 1.3); mittel = rausch(8, 70, 1.0); fein = rausch(90, 500, 0.15); korn = rausch(120, 400, 0)
    d = np.minimum(np.minimum(tx, 1 - tx), np.minimum(ty, 1 - ty)) * 0.4; fuge = 1 - glatt(d, 0.0022, 0.0048); hell = ((i + j) % 2)[..., None]
    c = (hell * np.array([0.33, 0.285, 0.215]) + (1 - hell) * np.array([0.125, 0.092, 0.080])) * (0.87 + 0.24 * z + mittel * 0.04 + fein * 0.05 + np.clip(korn - 1.6, 0, 1) * 0.35)[..., None]
    staub = glatt(wolk + mittel * 0.3, -0.4, 1.8)[..., None]; c = c * (1 - staub * 0.42) + np.array([0.20, 0.18, 0.155]) * staub * 0.42
    bruch = weich(linien([(riss(R.rand(), R.rand(), R.rand() * 6.28, 16, 0.018, 0.6), 0.8) for _ in range(9)], 2), 0.6); c = c * (1 - 0.6 * bruch[..., None]); ecke = ((z > 0.93) & (tx + ty < 0.42 + mittel * 0.05)).astype(np.float32); c = c * (1 - ecke[..., None]) + 0.15 * (1 + fein[..., None] * .2) * ecke[..., None]
    c = c * (1 - 0.68 * fuge[..., None]); nass = glatt(rausch(1, 5, 1.6) + mittel * 0.12, 0.85, 1.6); c = c * (1 - 0.38 * nass[..., None])
    h = ((kx * (tx - .5) + ky * (ty - .5)) * 2.0 + fein * 0.1 + mittel * 0.15 - fuge * 3 - bruch * 2 - ecke * 3) * (1 - 0.6 * nass)
    speichern('schach', c, h, (0.50 + staub[..., 0] * 0.24 + fuge * 0.2 + mittel * 0.03 + ecke * 0.3) * (1 - nass) + 0.14 * nass, 0.16)

# ---------- Riffelblech: 1,2 m, hell und neutral, wird im Spiel eingefärbt ----------
def riffel():
    n = 24; u, v = X * n, Y * n; i, j = np.floor(u), np.floor(v); a, b = u - i - .5, v - j - .5; s = np.where((i + j) % 2 > 0, 1, -1); p, q = (a + s * b) * .707, (a - s * b) * .707
    rippe = 1 - glatt(np.sqrt((p / 0.52) ** 2 + (q / 0.13) ** 2), 0.62, 1.0); wolk = rausch(1, 9, 1.2); fein = rausch(80, 500, 0.2); kratz = rausch(20, 400, 0.4, zx=10, zy=1); rost = glatt(rausch(2, 60, 1.1), 1.35, 2.4)
    f = 0.40 * (1 + wolk * 0.07 + fein * 0.05 + kratz * 0.04); c = np.stack([f, f, f * 0.98], -1); blank = (rippe * glatt(wolk + kratz * 0.4, -0.6, 1.2))[..., None]; c = c * (1 - blank * 0.55) + 0.62 * blank * 0.55
    c = c * (1 - rost[..., None] * 0.8) + np.array([0.26, 0.10, 0.045]) * (1 + fein[..., None] * 0.25) * rost[..., None] * 0.8; c = c * (0.82 + 0.18 * rippe)[..., None]
    speichern('riffel', c, rippe * 3.6 + wolk * 0.15 + rost * fein * 0.4, 0.46 + rost * 0.35 - blank[..., 0] * 0.12 + fein * 0.03, 0.2)


for f in (beton, streifen, tuer, estrich, blech, holz, klinker, fliese, schach, riffel):
    if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]: f()
