// Töne: alles per Code erzeugt, keine Dateien. Raumhall, Richtung, Begrenzer.
import { E } from './einstellungen.js?v=0.3.0';

const SR = 44100;

// ---------- kleine DSP-Hilfen ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; }; }
function biquad(typ, f, q = 0.707, gainDb = 0) {
  const w = 2 * Math.PI * f / SR, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * q), A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (typ === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
  else if (typ === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
  else if (typ === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
  else { b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; }
  const k = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  return (x) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = k[0] * x[i] + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
}
function rauschen(n, seed) { const r = rng(seed), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r(); return a; }
function huelle(n, start, an, tau, staerke = 1) {
  const a = new Float32Array(n), s0 = Math.floor(start * SR), na = Math.max(1, Math.floor(an * SR));
  for (let i = s0; i < n; i++) { const t = (i - s0); a[i] = staerke * (t < na ? t / na : Math.exp(-(t - na) / (tau * SR))); }
  return a;
}
function mal(a, b) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * b[i]; return o; }
function dazu(ziel, q, g = 1) { for (let i = 0; i < ziel.length && i < q.length; i++) ziel[i] += q[i] * g; }
function ton(n, fA, fB, dauerSweep, form = 'sin') {
  const a = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = fB + (fA - fB) * Math.exp(-t / dauerSweep);
    ph += 2 * Math.PI * f / SR;
    a[i] = form === 'sin' ? Math.sin(ph) : form === 'dreieck' ? (2 / Math.PI) * Math.asin(Math.sin(ph)) : Math.sin(ph) + 0.33 * Math.sin(3 * ph) + 0.2 * Math.sin(5 * ph);
  }
  return a;
}
function teiltoene(n, start, freqs, taus, gains) {
  const a = new Float32Array(n), s0 = Math.floor(start * SR);
  for (let k = 0; k < freqs.length; k++) for (let i = s0; i < n; i++) { const t = (i - s0) / SR; a[i] += Math.sin(2 * Math.PI * freqs[k] * t) * Math.exp(-t / taus[k]) * gains[k] * Math.min(1, t * 3000); }
  return a;
}
function normal(a, spitze = 0.9) { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < a.length; i++) a[i] *= spitze / m; return a; }
function weichEnde(a, ms = 20) { const n = Math.floor(ms / 1000 * SR); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; }

function saettigen(a, k) { for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k) / Math.tanh(k); return a; }
const REGEN = (n, seed, anzahl, dauer, f0, f1, g) => { const o = new Float32Array(n), r = rng(seed); for (let k = 0; k < anzahl; k++) { const t = Math.abs(r()) ** 1.3 * dauer; dazu(o, mal(biquad('bp', f0 + Math.abs(r()) * f1, 2.5)(rauschen(n, seed + 1 + k)), huelle(n, t, 0.0004, 0.004 + Math.abs(r()) * 0.008)), g * (1 - t / dauer * 0.7)); } return o; };


const R_ = (n, s, f, q, a, an, tau, g = 1, typ = 'bp') => { const o = mal(biquad(typ, f, q)(rauschen(n, s)), huelle(n, a, an, tau)); for (let i = 0; i < n; i++) o[i] *= g; return o; };
const neu = (sek) => new Float32Array(Math.floor(sek * SR));
// Holz, das hängt und löst: viele kleine Rucke durch schmale Resonanzen
function knarren(sek, seed, f0, f1, rate) { const n = Math.floor(sek * SR), p = new Float32Array(n), r = rng(seed); let t = 0; while (t < n) { p[t | 0] = .5 + .5 * Math.abs(r()); t += SR / (rate * (1 + .8 * Math.sin(t / n * 5 + seed)) * (1 + .35 * r())); } const o = new Float32Array(n); for (const [f, q, g] of [[f0, 14, 1], [f1, 18, .8], [f0 * 2.7, 22, .5], [f1 * 3.1, 20, .25]]) dazu(o, biquad('bp', f, q)(p), g); for (let i = 0; i < n; i++) o[i] *= Math.sin(Math.PI * i / n) ** .6; return normal(o, .8); }

// Stimme: Stimmbänder (Sägezahn mit Zittern) und Hauch durch drei wandernde Resonanzen, danach ein kaputter kleiner Lautsprecher
// Laut = [Dauer, f0, [F1, F2, F3], Stimme, Hauch, Lautheit]; zwischen den Lauten wird weich übergeblendet
function stimme(laute, seed, o = {}) {
  const ges = laute.reduce((a, l) => a + l[0], 0), n = Math.floor((ges + .25) * SR), a = new Float32Array(n), r = rng(seed), z = [0, 0, 0, 0, 0, 0]; let ph = 0, ph2 = 0, w = 0, k = 0, t0 = 0, F = [...laute[0][2]], f0 = laute[0][1], st = 0, ha = 0, g = 0, zi = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; while (k < laute.length - 1 && t > t0 + laute[k][0]) t0 += laute[k++][0]; const l = laute[k], ende = t > ges, e = 1 - Math.exp(-1 / (SR * (o.traeg || .018))), e2 = 1 - Math.exp(-1 / (SR * .007));
    for (let q = 0; q < 3; q++) F[q] += (l[2][q] * (o.groesse || 1) - F[q]) * e; f0 += (l[1] * (o.hoehe || 1) - f0) * e; st += ((ende ? 0 : l[3]) - st) * e2; ha += ((ende ? 0 : l[4]) - ha) * e2; g += ((ende ? 0 : l[5]) - g) * e2;
    w = r(); zi += (w - zi) * .004; const f = f0 * (1 + zi * 1.6 + .02 * Math.sin(t * 38)); ph = (ph + f / SR) % 1; ph2 = (ph2 + f * .5035 / SR) % 1; const q0 = ((1 - ph) ** 3 - .25) * 1.4 + ((1 - ph2) ** 3 - .25) * (o.rau ?? .7), x = q0 * st + w * ha * .5; let y = 0;
    for (let q = 0; q < 3; q++) { const fr = 2 * Math.sin(Math.PI * Math.min(F[q], 7000) / SR), d = [.10, .09, .10][q]; z[q * 2] += fr * z[q * 2 + 1]; const hp = x - z[q * 2] - d * z[q * 2 + 1]; z[q * 2 + 1] += fr * hp; y += z[q * 2 + 1] * [1, .75, .45][q]; }
    a[i] = y * g;
  }
  normal(a, 1); let b = biquad('hp', 330)(biquad('lp', 3600)(saettigen(a, o.zerr || 2.2))); b = biquad('pk', 1900, 2.2, 7)(b); const d = new Float32Array(n), R = rng(seed + 5); let aus = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; if (R() > .99994) aus = 500 + Math.abs(R()) * 900; aus--; d[i] = (Math.round(b[i] * 40) / 40 * .55 + b[i] * .45) * (.86 + .14 * Math.sin(2 * Math.PI * 47 * t)) * (aus > 0 ? .25 : 1); } return weichEnde(normal(d, .8), 60);
}
const A_ = [780, 1250, 2500], E_ = [520, 1750, 2500], I_ = [310, 2150, 2900], O_ = [480, 850, 2400], U_ = [330, 750, 2300], OE = [460, 1450, 2250], UE = [300, 1650, 2250], N_ = [280, 1500, 2500], M_ = [260, 950, 2200], SCH = [1900, 2500, 3300], S_ = [3500, 4800, 6000], CH = [1700, 2700, 3600], L_ = [340, 1250, 2700];
const lach = (v) => { const o = [], n = 5 + v * 2; for (let k = 0; k < n; k++) { const p = k / n, h = 230 * (1 + .28 * Math.sin(k * 1.9 + v)) * (1 - p * .42) * (v === 1 ? .72 : 1), F = [A_, E_, A_][v % 3]; o.push([.055 + p * .03, h, F, .05, .8, .5 * (1 - p * .4)], [.085 + p * .05, h * 1.12, F, 1, .15, 1 - p * .45], [.03 + p * .05, h * .8, F, .2, .25, .25]); } if (v === 2) o.push([.25, 150, A_, 0, .9, .35], [.9, 95, O_, .9, .3, .5], [.3, 60, O_, .5, .2, .2]); return o; };

// Sätze: kurz, heiser, halb geflüstert
const P_ = (d) => [d, 120, N_, 0, 0, 0], SAETZE = [
  [[.10, 150, I_, .5, .5, .7], [.16, 140, CH, 0, 1, .55], P_(.05), [.06, 130, OE, 0, .9, .4], [.30, 128, OE, .75, .4, 1], [.09, 118, A_, .6, .4, .6], [.10, 112, E_, .5, .5, .5], P_(.05), [.13, 124, I_, .6, .5, .8], [.34, 96, CH, 0, 1, .6]],
  [[.07, 210, U_, .8, .2, .6], [.42, 232, O_, .9, .2, 1], P_(.05), [.10, 205, I_, .8, .3, .8], [.13, 190, S_, 0, 1, .4], P_(.05), [.03, 190, S_, 0, 1, .5], [.50, 262, U_, .9, .3, .9]],
  [P_(.04), [.05, 130, CH, 0, 1, .6], [.20, 128, O_, .8, .3, 1], [.34, 118, M_, .8, .1, .7], P_(.10), [.06, 110, A_, .5, .6, .5], [.24, 122, A_, .8, .3, 1], [.12, 108, U_, .7, .4, .7], [.40, 90, S_, 0, 1, .45]],
  [P_(.03), [.34, 250, A_, .9, .2, 1], P_(.05), [.09, 225, I_, .8, .3, .8], [.10, 210, S_, 0, 1, .4], P_(.05), [.16, 205, U_, .8, .3, .8], [.07, 190, I_, .8, .3, .7], [.62, 150, A_, .9, .4, 1]],
  [[.10, 100, L_, .8, .2, .7], [.30, 112, A_, .9, .4, 1], [.22, 92, U_, .8, .4, .8], [.26, 80, SCH, 0, 1, .35]]];

// ---------- Rezepte ----------
const REZEPTE = {
  schritt(v) { const n = neu(.26).length, o = new Float32Array(n), s = 20 + v * 9; dazu(o, R_(n, s, 210 + v * 14, .8, 0, .002, .028, 1.5, 'lp')); dazu(o, R_(n, s + 1, 1500 + v * 130, .9, .004, .002, .016, .5)); dazu(o, R_(n, s + 2, 3400, .8, .035, .02, .028, .16)); dazu(o, mal(ton(n, 118, 66, .02), huelle(n, 0, .001, .03)), .8); return weichEnde(normal(o, .7)); },
  kriechen(v) { const n = neu(.5).length, o = new Float32Array(n), s = 60 + v * 9; dazu(o, R_(n, s, 900 + v * 90, .7, 0, .09, .11, .7)); dazu(o, R_(n, s + 1, 240, .8, .17, .004, .04, 1, 'lp')); return weichEnde(normal(o, .45)); },
  klinke() { const n = neu(.34).length, o = new Float32Array(n); dazu(o, R_(n, 3, 2300, 3, 0, .0004, .006, .8)); dazu(o, R_(n, 4, 1100, 2, .05, .02, .03, .4)); dazu(o, R_(n, 5, 1700, 3, .13, .0004, .01, 1)); dazu(o, teiltoene(n, .13, [640, 1480, 2950], [.06, .04, .02], [.25, .16, .08])); return weichEnde(normal(o, .6)); },
  zu() { const n = neu(.6).length, o = new Float32Array(n); dazu(o, mal(ton(n, 130, 62, .04), huelle(n, 0, .001, .07)), 1.1); dazu(o, R_(n, 6, 420, .8, 0, .001, .05, 1.4, 'lp')); dazu(o, R_(n, 7, 2100, 3, .018, .0004, .009, .7)); dazu(o, teiltoene(n, .018, [720, 1610], [.05, .03], [.2, .12])); return weichEnde(normal(o, .8)); },
  stoss() { const n = neu(1).length, o = new Float32Array(n); dazu(o, mal(ton(n, 150, 42, .06), huelle(n, 0, .001, .13)), 1.6); dazu(o, R_(n, 8, 520, .7, 0, .0006, .07, 2, 'lp')); dazu(o, R_(n, 9, 2400, .8, 0, .0004, .02, 1)); saettigen(o, 2.4); dazu(o, R_(n, 10, 1300, 2, .06, .001, .03, .3)); dazu(o, teiltoene(n, .01, [310, 890, 1730], [.12, .07, .04], [.2, .12, .08])); return weichEnde(normal(o, .97)); },
  anschlag() { const n = neu(.7).length, o = new Float32Array(n); dazu(o, mal(ton(n, 105, 48, .05), huelle(n, 0, .001, .1)), 1.4); dazu(o, R_(n, 11, 640, .8, 0, .0008, .045, 1.3, 'lp')); dazu(o, R_(n, 12, 1900, 1.5, .03, .0008, .02, .4)); return weichEnde(normal(saettigen(o, 1.6), .85)); },
  klemmt() { const n = neu(.24).length, o = new Float32Array(n); dazu(o, mal(ton(n, 96, 60, .03), huelle(n, 0, .003, .04)), 1.2); dazu(o, R_(n, 13, 300, .8, 0, .003, .04, 1, 'lp')); return weichEnde(normal(o, .7)); },
  knarr(v) { return weichEnde(knarren(.34, 31 + v * 7, 410 + v * 55, 760 + v * 40, 46 + v * 9)); },
  greifen() { const n = neu(.3).length, o = new Float32Array(n); dazu(o, R_(n, 14, 1500, .6, 0, .05, .05, .6)); dazu(o, R_(n, 15, 380, .8, .09, .003, .025, 1, 'lp')); return weichEnde(normal(o, .4)); },
  ablegen() { const n = neu(.5).length, o = new Float32Array(n); for (const [t, g] of [[0, 1], [.09, .45], [.15, .2]]) { dazu(o, R_(n, 16 + t * 99, 1900, 2, t, .0004, .009, g)); dazu(o, teiltoene(n, t, [1240, 2870, 4300], [.09, .05, .03], [.25 * g, .15 * g, .08 * g])); } return weichEnde(normal(o, .55)); },
  ausser() { const n = neu(3.2).length, o = new Float32Array(n), r1 = rauschen(n, 17), ein_ = biquad('bp', 1500, .9)(r1), aus = biquad('bp', 800, .8)(r1); for (let k = 0; k < 4; k++) { const t0 = k * .8, g = 1 - k * .2; for (let i = t0 * SR | 0; i < Math.min(n, (t0 + .8) * SR); i++) { const t = i / SR - t0; o[i] = (t < .32 ? ein_[i] * Math.sin(t / .32 * Math.PI) * .7 : t < .76 ? aus[i] * Math.sin((t - .32) / .44 * Math.PI) ** .7 : 0) * g; } } return weichEnde(normal(o, .4)); },
  knarz(v) { const o = knarren(1.1, 90 + v, 620, 1130, 30); dazu(o, R_(o.length, 18, 2600, 3, .62, .0004, .012, .9)); dazu(o, R_(o.length, 19, 3300, 3, .70, .0004, .008, .6)); dazu(o, mal(ton(o.length, 74, 60, .3), huelle(o.length, .05, .1, .3)), .35); return weichEnde(normal(o, .75)); },
  zuck() { const n = neu(1.5).length, o = new Float32Array(n), r = rng(44); for (let k = 0; k < 26; k++) { const t = Math.abs(r()) ** 1.4 * 1.2; dazu(o, R_(n, 100 + k, 1500 + Math.abs(r()) * 3200, 4, t, .0003, .004 + Math.abs(r()) * .01, .4 + Math.abs(r()) * .6)); } dazu(o, teiltoene(n, .05, [2210, 3160, 4720, 5930], [.5, .4, .25, .2], [.10, .07, .05, .03])); return weichEnde(normal(o, .6)); },
  schelle(v) { const n = neu(1).length, o = new Float32Array(n), r = rng(70 + v); for (let k = 0; k < 5; k++) { const t = k * .07 + Math.abs(r()) * .04, g = .6 ** k; dazu(o, teiltoene(n, t, [2140 + v * 60, 3390 + v * 45, 5120, 6870], [.35, .28, .16, .1], [.4 * g, .3 * g, .2 * g, .1 * g])); } return weichEnde(normal(o, .4)); },
  // Jumpscare: Schlag, dann Schrei aus verstimmten Stimmen, Metall und zerrissenem Lautsprecher
  schlag() { const n = neu(2.2).length, o = new Float32Array(n); dazu(o, mal(ton(n, 160, 28, .12), huelle(n, 0, .001, .45)), 1.9); dazu(o, R_(n, 21, 700, .6, 0, .0005, .16, 2.2, 'lp')); dazu(o, R_(n, 22, 3000, .7, 0, .0004, .05, 1.3)); dazu(o, teiltoene(n, 0, [233, 247, 349, 370, 523, 554, 1109, 1175], [.9, .9, .7, .7, .5, .5, .3, .3], [.3, .3, .26, .26, .2, .2, .14, .14])); return weichEnde(normal(saettigen(o, 3), 1), 80); },
  schrei() {
    const n = neu(2.3).length, o = new Float32Array(n), r = rauschen(n, 23), ph = [0, 0, 0, 0, 0]; let w = 0;
    for (let i = 0; i < n; i++) { const t = i / SR, h = Math.min(1, t * 30) * (1 - Math.max(0, (t - 1.9) / .4)), f = (430 + 520 * Math.min(1, t * 5) - 160 * t) * (1 + .05 * Math.sin(t * 57) + .03 * Math.sin(t * 131)); w += (r[i] - w) * .02; let s = 0; for (let k = 0; k < 5; k++) { ph[k] += f * [1, 1.013, 1.498, 2.02, .503][k] * (1 + w * .9) / SR; s += ((ph[k] % 1) * 2 - 1) * [.5, .5, .35, .28, .5][k]; } o[i] = (s * (.62 + .38 * Math.sign(Math.sin(t * 2 * Math.PI * 78 + 6 * Math.sin(t * 19)))) + r[i] * .5) * h; }
    saettigen(o, 2.6); const m = new Float32Array(n); for (const [f, q, g] of [[950, 2.2, 1], [1750, 3, .9], [2900, 3, .8], [4100, 2, .35]]) dazu(m, biquad('bp', f, q)(o), g); dazu(m, biquad('lp', 220)(o), .5); return weichEnde(normal(saettigen(m, 3.2), .98), 60);
  },
  biss() { const n = neu(1.3).length, o = new Float32Array(n), r = rng(55); dazu(o, mal(ton(n, 120, 30, .07), huelle(n, 0, .001, .2)), 1.7); for (let k = 0; k < 16; k++) { const t = Math.abs(r()) ** 1.6 * .4; dazu(o, R_(n, 200 + k, 600 + Math.abs(r()) * 2200, 2.5, t, .0003, .008 + Math.abs(r()) * .014, .5 + Math.abs(r()))); } dazu(o, R_(n, 24, 420, 1.2, .08, .03, .16, 1.1)); dazu(o, R_(n, 25, 1100, 1, .2, .06, .14, .35)); return weichEnde(normal(saettigen(o, 2.2), .97)); },
  lachen(v) { return stimme(lach(v), 300 + v, { rau: 1, zerr: 3 }); },
  puls() { const n = neu(.9).length, o = new Float32Array(n); for (const [t, g] of [[0, 1], [.27, .65]]) { const a = mal(ton(n, 62, 38, .05), huelle(n, 0, .012, .075)); for (let i = 0, q = t * SR | 0; i + q < n; i++) o[i + q] += a[i] * g; dazu(o, R_(n, 26, 140, .8, t, .008, .05, .8 * g, 'lp')); } return weichEnde(normal(o, .9)); },
  schmatz(v) { const n = neu(.8).length, o = new Float32Array(n), r = rng(410 + v); for (let k = 0; k < 11; k++) { const t = Math.abs(r()) * .5, f = 300 + Math.abs(r()) * 1500, l = .02 + Math.abs(r()) * .05, a = R_(n, 420 + v * 20 + k, f, 3, t, .006, l, .5 + Math.abs(r())); dazu(o, a); dazu(o, mal(ton(n, f * .5, f * 1.3, .03), huelle(n, t, .004, l * .5)), .25); } dazu(o, R_(n, 27 + v, 500, 1, .1, .1, .12, .7)); return weichEnde(normal(saettigen(o, 1.8), .7)); },
  tritt(v) { const n = neu(.5).length, o = new Float32Array(n), s = 500 + v * 9; dazu(o, mal(ton(n, 92 - v * 4, 44, .035), huelle(n, 0, .001, .075)), 1.5); dazu(o, R_(n, s, 260, .8, 0, .002, .05, 1.5, 'lp')); dazu(o, R_(n, s + 1, 1500, .9, .012, .002, .02, .35)); dazu(o, knarren(.34, s + 2, 260 + v * 30, 610, 34), .22); return weichEnde(normal(o, .85)); },
  satz(v) { return stimme(SAETZE[v], 340 + v, { rau: 1.1, zerr: 2.6, hoehe: .86 }); },
  summen() { const o = []; for (const [h, d] of [[196, .5], [233, .5], [220, .5], [174, .9], [196, .5], [233, .5], [262, 1.3]]) o.push([d, h * .5, M_, .8, .25, .6], [.05, h * .5, M_, .3, .3, .3]); return stimme(o, 371, { rau: .7, zerr: 1.6 }); },
  bruch(v) { const n = neu(1).length, o = new Float32Array(n), r = rng(520 + v); for (let k = 0; k < 22; k++) { const t = Math.abs(r()) ** 1.8 * .35; dazu(o, R_(n, 530 + k + v * 30, 700 + Math.abs(r()) * 2600, 2, t, .0003, .006 + Math.abs(r()) * .02, .4 + Math.abs(r()))); } dazu(o, mal(ton(n, 180, 70, .04), huelle(n, .02, .001, .08)), 1.3); dazu(o, knarren(.5, 560 + v, 380, 900, 60), .6); return weichEnde(normal(saettigen(o, 2), .9)); },
  metall() { const n = neu(1.2).length, o = new Float32Array(n); dazu(o, R_(n, 541, 2600, 1.5, 0, .0004, .02, 1)); dazu(o, teiltoene(n, 0, [420, 1130, 2210, 3480, 5150], [.25, .2, .3, .18, .1], [.3, .3, .24, .16, .1])); for (const [t, g] of [[.19, .6], [.27, .4], [.33, .3], [.42, .2]]) dazu(o, teiltoene(n, t, [1510, 2980, 4620], [.07, .05, .03], [.4 * g, .3 * g, .2 * g])); return weichEnde(normal(o, .85)); },
  kratz() { const n = neu(.5).length, o = new Float32Array(n); for (let k = 0; k < 4; k++) dazu(o, R_(n, 550 + k, 1700 + k * 300, 3, k * .1, .002, .018, .7)); return weichEnde(normal(o, .4)); },
  rast() { const n = neu(.12).length, o = new Float32Array(n); dazu(o, R_(n, 561, 2900, 4, 0, .0003, .005, 1)); dazu(o, teiltoene(n, 0, [1850, 3900], [.02, .012], [.3, .2])); return weichEnde(normal(o, .4)); },
  deckel() { const o = knarren(1.3, 570, 300, 690, 26); dazu(o, R_(o.length, 571, 1900, 3, 0, .0004, .012, .8)); dazu(o, mal(ton(o.length, 110, 60, .04), huelle(o.length, 1.05, .001, .06)), .7); return weichEnde(normal(o, .8)); },
  strom() { const n = neu(1.6).length, o = new Float32Array(n), r = rng(580); for (let i = 0; i < n; i++) { const t = i / SR, h = Math.min(1, t * 9) * Math.exp(-t / .5); o[i] = (Math.sign(Math.sin(t * 314)) * .3 + Math.sin(t * 628) * .5) * h * (r() > -.6 ? 1 : 0); } for (let k = 0; k < 9; k++) dazu(o, R_(n, 581 + k, 3800, 1, Math.abs(r()) * .5, .0003, .004, .9)); dazu(o, R_(n, 592, 1400, 2, 1.0, .0005, .02, 1)); dazu(o, teiltoene(n, 1.0, [520, 1300], [.08, .05], [.5, .3])); return weichEnde(normal(o, .7)); },
  rutsch() { const n = neu(1.8).length, o = new Float32Array(n); const a = biquad('bp', 700, .7)(rauschen(n, 600)); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = a[i] * (t < 1.1 ? Math.min(1, t * 4) * (.6 + .4 * Math.sin(t * 31)) : 0); } dazu(o, teiltoene(n, .1, [180, 410], [.6, .4], [.2, .14])); dazu(o, mal(ton(n, 120, 40, .06), huelle(n, 1.12, .001, .12)), 1.6); dazu(o, R_(n, 601, 500, .8, 1.12, .0006, .07, 1.5, 'lp')); return weichEnde(normal(o, .95)); },
  blatt() { const n = neu(.4).length, o = new Float32Array(n); for (let k = 0; k < 7; k++) dazu(o, R_(n, 610 + k, 3200 + k * 400, 1, k * .04, .004, .02, .5)); return weichEnde(normal(o, .35)); },
  licht() { const n = neu(.1).length, o = R_(n, 620, 2400, 3, 0, .0003, .006, 1); dazu(o, R_(n, 621, 1500, 3, .035, .0003, .006, .7)); return weichEnde(normal(o, .35)); },
  wuerg() { const o = []; for (let k = 0; k < 9; k++) o.push([.05 + .04 * (k % 3), 95 + k * 6, k % 2 ? A_ : OE, .9, .6, .8 - k * .06], [.04, 80, U_, .2, .6, .25]); return stimme(o, 630, { rau: 1.3, zerr: 2, groesse: .95 }); },
  atem() { const n = neu(2.4).length, o = new Float32Array(n), a = biquad('bp', 620, 1.1)(rauschen(n, 640)), b = biquad('bp', 1250, 1.2)(rauschen(n, 641)), k = knarren(2.4, 642, 190, 420, 22); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = t < 1 ? b[i] * Math.sin(t * Math.PI) * .8 : t < 2.3 ? (a[i] * 1.2 + k[i] * .8) * Math.sin((t - 1) / 1.3 * Math.PI) : 0; } return weichEnde(normal(o, .6)); },
  tropfen(v) { const n = neu(.5).length, o = mal(ton(n, 900 + v * 260, 1700 + v * 200, .03), huelle(n, 0, .002, .03)); return weichEnde(normal(o, .3)); },
};
const VARIANTEN = { tritt: 4, satz: 5, bruch: 2, schritt: 5, kriechen: 3, knarr: 5, knarz: 2, schelle: 3, tropfen: 3, lachen: 3, schmatz: 3 };

/** Endlose Klänge: das Rohr über den Boden, die Jagd */
const SCHLEIFEN = {
  schleif() { const n = 4 * SR, o = new Float32Array(n), w = rauschen(n, 700), a = biquad('bp', 2350, 9)(w), b = biquad('bp', 3720, 14)(w), c = biquad('bp', 980, 5)(w), t_ = biquad('lp', 240, .8)(w), r = rng(701); let g = .7, z = .7, hak = 0; for (let i = 0; i < n; i++) { const t = i / SR; if (i % 2200 === 0) z = .35 + .65 * Math.abs(r()); g += (z - g) * .0006; if (r() > .99993) hak = 1; hak *= .9988; o[i] = (a[i] * 1.0 + b[i] * .8 * (.6 + .4 * Math.sin(t * 9)) + c[i] * .9) * g * (.75 + .25 * Math.sin(t * 2 * Math.PI * 33 + Math.sin(t * 13) * 3)) + t_[i] * 1.2 * g + (a[i] * 2 + Math.sin(2 * Math.PI * 1480 * t) * .12) * hak; } return o; },
  jagd() { const n = 4 * SR, o = new Float32Array(n), w = biquad('lp', 420, 1.2)(rauschen(n, 710)); for (let i = 0; i < n; i++) { const t = i / SR, q = (t * 2.5) % 1, s = Math.exp(-q * 7); o[i] = Math.sin(2 * Math.PI * 41 * t + 2.2 * s) * (.35 + s) + (Math.sign(Math.sin(2 * Math.PI * 55 * t)) * .12 + Math.sign(Math.sin(2 * Math.PI * 58.25 * t)) * .12) * (.5 + .5 * Math.sin(2 * Math.PI * t / 2)) + w[i] * .7 * s + Math.sin(2 * Math.PI * 622 * t + 5 * Math.sin(2 * Math.PI * 5 * t)) * .05 * (.5 + .5 * Math.sin(2 * Math.PI * t / 4)); } return o; },
};

export class Ton {
  constructor() { this.ctx = null; this.puffer = {}; }
  /** Muss in einer Berührung laufen, sonst bleibt das iPhone stumm */
  starten() { if (this.kaputt) return; try { this.aufbauen(); } catch (e) { this.aus(e); } }
  /** Ohne Ton weiterspielen: ein Tonfehler darf nie das Spiel anhalten */
  aus(e) { console.warn('Ton aus:', e); this.kaputt = true; const c = this.ctx; this.ctx = null; if (c && c.close) c.close().catch(() => {}); }
  aufbauen() {
    if (!this.ctx) {
      const K = window.AudioContext || window.webkitAudioContext; if (!K) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) { /* ältere Geräte */ }
      const c = this.ctx = new K(); this.haupt = c.createGain(); const b = c.createDynamicsCompressor(); b.threshold.value = -8; b.ratio.value = 12; b.attack.value = .002; b.release.value = .16; this.haupt.connect(b); b.connect(c.destination);
      const hr = c.sampleRate, n = 2.4 * hr | 0, h = c.createBuffer(2, n, hr); /* Hall braucht die Rate des Geräts (iPhone: 48000), sonst wirft der Faltungsknoten */ for (let k = 0; k < 2; k++) { const x = biquad('lp', 2600)(rauschen(n, 300 + k)); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / hr / .5) * .5 + Math.exp(-i / hr / .06); h.copyToChannel(x, k); } this.hall = c.createConvolver(); this.hall.buffer = h; const g = c.createGain(); g.gain.value = .30; this.hall.connect(g); g.connect(this.haupt); this.laut();
      // Grundton des Kellers: tiefes Brummen und Lüftung, nahtlose Schleife
      const m = 6 * SR, a = c.createBuffer(1, m, SR), d = a.getChannelData(0), r = biquad('bp', 170, .5)(rauschen(m, 400)), l = biquad('lp', 70, .7)(rauschen(m, 401)); for (let i = 0; i < m; i++) { const t = i / SR; d[i] = .10 * Math.sin(2 * Math.PI * 50 * t) + .05 * Math.sin(2 * Math.PI * 100 * t) * (1 + .5 * Math.sin(2 * Math.PI * t / 3)) + r[i] * .5 + l[i] * 1.4; } const f = SR / 2; for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[m - f + i] * (1 - i / f);
      const q = c.createBufferSource(); q.buffer = a; q.loop = true; q.loopEnd = 5.5; this.grund = c.createGain(); this.grund.gain.value = .16; q.connect(this.grund); this.grund.connect(this.haupt); q.start(); this.vorrat = Object.keys(REZEPTE).flatMap((k) => Array.from({ length: VARIANTEN[k] || 1 }, (_, v) => [k, v]));
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  laut() { if (this.haupt) this.haupt.gain.value = E.ton; }
  holen(n, v) { const k = n + v; if (!this.puffer[k]) { const d = REZEPTE[n](v), b = this.ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); this.puffer[k] = b; } return this.puffer[k]; }
  /** Ein Klang je Bild vorab rechnen, damit nichts ruckelt */
  vorrechnen() { if (!this.ctx || !this.vorrat || !this.vorrat.length) return; try { this.holen(...this.vorrat.shift()); } catch (e) { this.aus(e); } }
  /** Dauerklang: jedes Bild mit Lautstärke und Ort nachführen */
  schleife(name, laut, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return; try { const c = this.ctx; this.loops = this.loops || {}; let l = this.loops[name]; if (!l) { if (laut < .002) return; const d = SCHLEIFEN[name](), f = SR / 4, m = d.length - f; for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[m + i] * (1 - i / f); normal(d, .8); const b = c.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); const q = c.createBufferSource(); q.buffer = b; q.loop = true; q.loopEnd = m / SR; l = this.loops[name] = { g: c.createGain(), t: c.createBiquadFilter(), p: c.createStereoPanner ? c.createStereoPanner() : c.createGain() }; l.t.type = 'lowpass'; l.g.gain.value = 0; q.connect(l.t); l.t.connect(l.g); l.g.connect(l.p); l.p.connect(this.haupt); l.p.connect(this.hall); q.start(); l.q = q; }
      const r = o.ort ? this.richtung(o.ort) : { l: 1, pan: 0, dumpf: 0 }, t = c.currentTime; l.g.gain.setTargetAtTime(laut * r.l, t, .06); if (l.p.pan) l.p.pan.setTargetAtTime(r.pan, t, .05); l.t.frequency.setTargetAtTime(r.dumpf ? 650 : 14000, t, .12); l.q.playbackRate.setTargetAtTime(o.hoehe || 1, t, .1); } catch (e) { this.aus(e); }
  }
  /** Entfernung, Seite und ob eine Wand dazwischen ist (this.verdeckt kommt vom Spiel) */
  richtung(ort) { const h = this.ohr; if (!h) return { l: 1, pan: 0, dumpf: 0 }; const dx = ort.x - h.x, dz = ort.z - h.z, dy = ((ort.y ?? h.y) - h.y) * 1.6, d = Math.hypot(dx, dy, dz), dumpf = this.verdeckt && d > 1.2 && this.verdeckt(ort) ? 1 : 0; return { l: (dumpf ? .62 : 1) / (1 + (d / 3) ** 1.5), pan: Math.max(-.85, Math.min(.85, (dx * Math.cos(h.gier) - dz * Math.sin(h.gier)) / Math.max(.8, d))), dumpf }; }
  spielen(name, o) { try { this.klang(name, o); } catch (e) { this.aus(e); } }
  klang(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || !E.ton) return; const c = this.ctx, q = c.createBufferSource(), g = c.createGain(), v = VARIANTEN[name] || 1; q.buffer = this.holen(name, o.v ?? (Math.random() * v | 0)); q.playbackRate.value = (o.hoehe || 1) * (.96 + Math.random() * .08); let laut = o.laut ?? 1, z = g; q.connect(g);
    if (o.ort && this.ohr) { const r = this.richtung(o.ort); laut *= r.l; if (r.dumpf) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; z.connect(f); z = f; } if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = r.pan; z.connect(p); z = p; } }
    g.gain.value = laut; z.connect(this.haupt); if (o.hall !== 0) z.connect(this.hall); q.start();
  }
  daempfen(wert, sek) { if (this.grund) this.grund.gain.setTargetAtTime(wert, this.ctx.currentTime, sek); }
}
