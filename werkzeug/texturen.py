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

def neutral(f, c=1.0):
    """auf Mittel .5 bringen: das Spiel nimmt mal 2 mal Farbe"""
    f = f / f.mean((0, 1)) * .5 if f.ndim == 3 else f / f.mean() * .5; return f if f.ndim == 3 else np.repeat(f[..., None], 3, 2)
def klein(name, n):
    for k in ('', '_n'): im = Image.open(f'{AUS}/{name}{k}.webp').convert('RGB').resize((n, n), Image.LANCZOS); im.save(f'{AUS}/{name}{k}.webp', quality=88, method=6)
# ---------- Dielen: 2,4 m, Bretter laufen entlang x, 12 cm breit ----------
def dielen():
    n = 20; b = np.floor(Y * n).astype(int) % n; t = Y * n % 1; ver = R.rand(n); xs = (X + ver[b]) % 1; st = np.floor(xs * 2).astype(int); tx = xs * 2 % 1; z, z2 = R.rand(n, 2)[b, st], R.rand(n, 2)[b, st]
    welle = rausch(1, 9, 1.2, zx=5); wolk = rausch(1, 7, 1.3); mittel = rausch(8, 80, 1.); fein = rausch(40, 500, .5, zx=22, zy=1); faser = np.sin((t * 2.6 + welle * .5 + z * 9 + z2 * 5) * 6.283) * .5 + .5
    f = (.17 + .034 * faser + fein * .022 + wolk * .012) * (.74 + .5 * z); c = np.stack([f * 1.24, f * .80, f * .50], -1); rot = (z2 > .6)[..., None] * .12; c = c * (1 - rot * np.array([0., .25, .4]))
    d = np.minimum(np.minimum(t, 1 - t) / n * 2.4, np.minimum(tx, 1 - tx) / 2 * 2.4); spalt = 1 - glatt(d, .0016, .0036); saum = np.exp(-d / .010); c = c * (1 - .86 * spalt - .22 * saum * (1 - spalt))[..., None]
    nutz = glatt(wolk + mittel * .25, -.3, 1.6)[..., None]; c = c * (1 - .38 * nutz) + np.array([.15, .125, .10]) * .38 * nutz   # stumpf gelaufen, staubig
    kr = weich(linien([(riss(R.rand(), R.rand(), R.rand() * 6.28, 8, .03, .25), .5) for _ in range(46)], 2), .5); c = c * (1 + .5 * kr[..., None]); fl = glatt(rausch(1, 12, 1.5), 1.5, 2.1)[..., None]; c = c * (1 - .6 * fl)
    h = faser * .3 + fein * .28 - spalt * 9 - saum * 1.2 + (z - .5) * 1.2 - kr * 1.6 + mittel * .12
    for e in (.03, .97):
        for q in (.25, .75): r = np.hypot((tx - e) * 1.2, (t - q) * .12); s = 1 - glatt(r, .0028, .0042); c = c * (1 - .65 * s)[..., None]; h -= s * 2.5
    speichern('dielen', c, h, .46 + nutz[..., 0] * .30 + spalt * .2 + fein * .04 - fl[..., 0] * .14, .17, 84)
# ---------- Tapete: 2,12 m (vier Bahnen), verblasstes Ornament, neutral ----------
def tapete():
    px, py = 8, 6; u = X * px; v = Y * py + (np.floor(u) % 2) * .5; a = (u % 1 - .5) * 2; b = (v % 1 - .5) * 2; r = np.hypot(a * 1.15, b * .92); w = np.arctan2(a, b)
    blatt = r - (.50 + .20 * np.cos(4 * w) + .10 * np.cos(8 * w + .6)); m = 1 - glatt(blatt, -.03, .03); ring = np.exp(-((blatt - .10) / .035) ** 2); kern = 1 - glatt(r - .17 - .05 * np.cos(6 * w), -.02, .02); ader = np.exp(-(np.abs(np.sin(2 * w)) * r / .045) ** 2) * m; rank = np.exp(-((np.abs(np.abs(a) - .86 - .10 * np.sin(b * 3.14))) / .035) ** 2)
    mu = np.clip(m * .8 - kern * .9 - ader * .55 + ring * .7 + rank * .8, 0, 1); wolk = rausch(1, 8, 1.3); mittel = rausch(8, 90, 1.); fein = rausch(90, 500, .2); lauf = rausch(5, 120, .9, zx=1, zy=14)
    abr = glatt(mittel * .7 + fein * .25 + wolk * .35, .7, 1.5); mu = mu * (1 - .75 * abr); f = (.61 - .25 * mu) * (1 + .030 * fein + .05 * wolk + .03 * np.clip(lauf, -2, 2)); c = np.stack([f * (1 + .05 * mu), f, f * (1 - .03 * mu)], -1)
    d = np.abs((X * 4 + .5) % 1 - .5) / 4 * 2.12; naht = 1 - glatt(d, .0007, .0018); c = c * (1 - .42 * naht - .14 * np.exp(-d / .014))[..., None]
    fleck = rausch(1, 10, 1.5); fl = glatt(fleck + mittel * .05, .7, 2.0); rand = np.exp(-((fleck + mittel * .05 - .95) / .09) ** 2) * glatt(lauf + wolk, -.5, 1.5); c = c * (1 - fl[..., None] * np.array([.20, .28, .38])) * (1 - rand[..., None] * np.array([.10, .14, .19]))
    ab = glatt(rausch(3, 70, 1.2) + np.exp(-d / .03) * .7, 2.35, 2.43); c = c * (1 - ab[..., None]) + np.array([.60, .57, .52]) * (1 + .12 * mittel)[..., None] * ab[..., None]; k = glatt(ab, .1, .5) * (1 - glatt(ab, .5, .95)); c = c * (1 - .4 * k)[..., None]
    h = mu * .45 + fein * .16 + mittel * .12 + wolk * .3 - ab * 2.6 - naht * 1.6 + np.exp(-d / .004) * .7
    speichern('tapete', c, h, .78 - mu * .16 + ab * .15 + fein * .03, .17, 84)
# ---------- Putz: 2,4 m, neutral, mit Rissen ----------
def putz():
    wolk = rausch(1, 9, 1.3); mittel = rausch(8, 90, .9); fein = rausch(90, 500, .1); streich = rausch(4, 160, .9, zx=5, zy=1); f = .52 * (1 + wolk * .05 + mittel * .035 + fein * .03 + streich * .02)
    rs = weich(linien([(riss(R.rand(), R.rand(), R.rand() * 6.28, 34, .017, .8), .6) for _ in range(7)], 2), .55); ab = glatt(rausch(3, 60, 1.25), 2.15, 2.25); c = np.stack([f, f * .985, f * .955], -1); c = c * (1 - ab[..., None]) + np.array([.34, .29, .24]) * (1 + .2 * fein)[..., None] * ab[..., None]; fl = rausch(1, 9, 1.5); c = c * (1 - glatt(fl, .9, 2.)[..., None] * np.array([.22, .30, .40])) * (1 - .55 * rs)[..., None]
    speichern('putz', c, streich * .35 + mittel * .3 + fein * .22 - rs * 3 - ab * 3.5, .86 + fein * .03, .15, 84)
# ---------- Kellerwand: getünchter Ziegel, 2 m ----------
def keller():
    r, sp = 26, 8; zeile = np.floor(Y * r).astype(int); vx = X * sp + (zeile % 2) * .5; sx = np.floor(vx).astype(int) % sp; tx = vx % 1; ty = Y * r % 1; z = R.rand(r, sp)[zeile, sx]; mittel = rausch(8, 90, .9); fein = rausch(90, 500, .1); wolk = rausch(1, 7, 1.3); lauf = rausch(4, 90, .9, zx=1, zy=12)
    d = np.minimum(np.minimum(tx, 1 - tx) * .25, np.minimum(ty, 1 - ty) * 2 / r) + mittel * .0012; fuge = 1 - glatt(d, .003, .010); ab = glatt(rausch(2, 80, 1.1) + (1 - fuge) * .25 + (z - .5) * .5, 1.05, 1.25)
    tu = np.stack([.50 + 0 * X, .475 + 0 * X, .42 + 0 * X], -1) * (1 + .05 * wolk + .05 * mittel + .04 * fein)[..., None]; zi = (np.array([.25, .088, .05]) * (1 - z[..., None] * .4) * (1 - fuge[..., None]) + np.array([.24, .215, .18]) * fuge[..., None]) * (1 + .12 * mittel + .1 * fein)[..., None]; c = tu * (1 - ab[..., None]) + zi * ab[..., None]
    dr = np.clip(glatt(lauf, .5, 2.2) * .45 + glatt(wolk, .4, 2.) * .45, 0, .8); c = c * (1 - dr[..., None] * np.array([.62, .66, .80])); gr = glatt(rausch(2, 50, 1.2), 1.4, 2.2)[..., None]; c = c * (1 - gr * .55) + np.array([.07, .085, .05]) * gr * .55
    speichern('keller', c * (1 - .14 * fuge)[..., None], (1 - fuge) * 2.6 + (z - .5) * .9 + mittel * .5 + fein * .3 - ab * 1.1, .86 - gr[..., 0] * .2 + fein * .03, .18, 84)
# ---------- Möbelholz: 1 m, Maserung entlang x, lackiert, neutral ----------
def holzd():
    w1 = rausch(1, 4, 1.5, zx=7); w2 = rausch(2, 30, 1.1, zx=14); fein = rausch(30, 500, .5, zx=24, zy=1); pore = (rausch(80, 500, .2, zx=16, zy=1) > 1.5) * 1.; mittel = rausch(8, 90, 1.); wolk = rausch(1, 7, 1.3)
    ring = (Y * 13 + w1 * 1.0 + w2 * .18) % 1; fl = ring ** 2.0 * (1 - glatt(ring, .93, 1.)); f = .60 - .13 * fl + fein * .032 - pore * .10 + wolk * .03; c = np.stack([f ** .88, f, f ** 1.16], -1)
    kr = weich(linien([(riss(R.rand(), R.rand(), R.rand() * 6.28, 6, .03, .2), .5) for _ in range(30)], 1.6), .5); stumpf = glatt(wolk + mittel * .3, .2, 1.8); c = c * (1 + .5 * kr)[..., None] * (1 - .10 * stumpf)[..., None]
    speichern('holzd', neutral(c), fein * .22 - pore * .7 - kr * 1.2 + mittel * .08, .36 + stumpf * .26 + pore * .12 + kr * .2, .14, 86)
# ---------- Gewebe: 0,7 m, neutral ----------
def stoff():
    n = 128; a, b = X * n, Y * n; i, j = np.floor(a), np.floor(b); k = ((i + j) % 2) > 0; fa = np.where(k, np.sin((a % 1) * np.pi), np.sin((b % 1) * np.pi)); wolk = rausch(1, 8, 1.3); mittel = rausch(8, 90, 1.); fein = rausch(100, 500, .1); kn = rausch(30, 200, .6)
    f = .5 * (.66 + .42 * fa) * (1 + .09 * wolk + .07 * mittel + .07 * fein); speichern('stoff', neutral(f), fa * 1.5 + fein * .35 + kn * .35 + mittel * .5, .92 + fein * .03, .14); klein('stoff', 512)
# ---------- Lackiertes, altes Metall und Email: 1 m, neutral ----------
def metall():
    wolk = rausch(1, 9, 1.2); mittel = rausch(8, 90, 1.); fein = rausch(80, 500, .2); kr = weich(linien([(riss(R.rand(), R.rand(), R.rand() * 6.28, 7, .03, .2), .5) for _ in range(44)], 1.6), .5); rost = glatt(rausch(2, 70, 1.15), 1.75, 2.3); f = .5 * (1 + .07 * wolk + .05 * mittel + .03 * fein) * (1 + .4 * kr); c = np.stack([f, f, f], -1); c = c * (1 - rost[..., None]) + np.array([.34, .17, .09]) * (1 + .3 * fein)[..., None] * rost[..., None]
    speichern('metall', c, mittel * .18 + wolk * .3 + rost * (1 + fein) - kr, .40 + rost * .42 + mittel * .05 + kr * .15, .14); klein('metall', 512)
def pappe():
    wolk = rausch(1, 9, 1.2); mittel = rausch(8, 90, 1.); fein = rausch(80, 500, .2); w = np.sin(X * 6.283 * 90); speichern('pappe', neutral(.5 * (1 + .08 * wolk + .07 * mittel + .05 * fein + .02 * w)), w * .25 + mittel * .5 + fein * .2, .9 + fein * .03, .12); klein('pappe', 512)
def kohle_():
    a = np.abs(rausch(4, 40, .9)); b = np.abs(rausch(20, 200, .8)); speichern('kohle', neutral(.5 * (.6 + .4 * a + .25 * b)), a * 4 + b * 2, .55 - glatt(a, .8, 1.6) * .25, .2); klein('kohle', 512)


for f in (beton, estrich, holz, fliese, schach, dielen, tapete, putz, keller, holzd, stoff, metall, pappe, kohle_):
    if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]: f()
