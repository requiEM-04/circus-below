// Der Verfolger: streift, hört, sucht, jagt. Sieht nur, was wirklich in seiner Blicklinie liegt; hört nach Lautstärke und Entfernung und geht dann ungefähr dorthin.
import { GRENZE } from './raum.js?v=0.3.0';
const klemm = (x, a, b) => Math.min(b, Math.max(a, x)), winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a)), zufall = (a, b) => a + Math.random() * (b - a);
// sicht, gehör = Reichweite; merk = Sekunden, bis er einen in der Nähe erkennt; suche = Sekunden; drang = wie oft er in die Nähe kommt; schreck = so lange starrt er, bevor er losrennt
export const STUFEN = { leicht: { versuche: 5, sicht: 6.5, ohr: .6, merk: 1.3, suche: 9, drang: .12, bett: 0, schreck: 1.1 }, normal: { versuche: 4, sicht: 8.5, ohr: .85, merk: .95, suche: 15, drang: .2, bett: .15, schreck: .7 }, schwer: { versuche: 3, sicht: 12.5, ohr: 1.3, merk: .38, suche: 22, drang: .45, bett: .4, schreck: .4 } };
export const TEMPO = { langsam: .78, normal: 1, schnell: 1.2, albtraum: 1.42 };
const V = { geht: 1.15, schaut: 1.75, jagt: 3.55 };
export class Jaeger {
  /** melden(art, daten): stimme, tritt, lacht, tuer, faengt */
  constructor(raum, wege, tueren, melden) { this.raum = raum; this.wege = wege; this.tueren = tueren; this.melden = melden; this.r = .29; this.stufe = STUFEN.normal; this.flott = 1; this.setzen({ e: 1, x: 7.6, z: 5, gier: 0 }); }
  setzen(p) { Object.assign(this, { e: p.e, x: p.x, z: p.z, gier: p.gier || 0, y: this.raum.boden(p.e, p.x, p.z), zustand: 'streift', weg: [], pause: 2, v: 0, strecke: 0, gesehen: 0, zuletzt: null, sucheBis: 0, uhr: 0, kopf: 0, stockt: 0, punkte: [], wegUhr: 0, ruhe: 0, sieht: false, redeUhr: 14, tief: 0, war: [], wartet: 0, schonung: 50 }); }
  get auge() { return { e: this.e, x: this.x, y: this.y + 1.92 - this.tief * .25, z: this.z }; }
  ort() { return { e: this.e, x: this.x, z: this.z }; }
  hin(p) { const w = p && this.wege.suche(this.ort(), p); if (!w) return false; this.weg = w; this.ziel = p; return true; }

  /** Geräusch: laut = so viele Meter weit deutlich hörbar. Durch Decken und lange Wege kommt weniger an */
  hoert(o, laut, art) {
    if (this.aus || this.zustand === 'jagt' && this.sieht) return; const de = Math.abs(o.e - this.e), d = Math.hypot(o.x - this.x, o.z - this.z, de * 4.5), weit = laut * this.stufe.ohr * (this.raum.name(o.e, o.x, o.z) === this.raum.name(this.e, this.x, this.z) ? 1.25 : 1); if (d > weit) return;
    const deut = 1 - d / weit; if (this.zustand === 'hoert' && this.laermt > deut + .25) return; this.laermt = deut; const f = (.3 + .22 * d) * (1.2 - .7 * deut), a = zufall(0, 6.28), p = { e: o.e, x: klemm(o.x + Math.cos(a) * f, .4, 12.8), z: klemm(o.z + Math.sin(a) * f, .4, 10.1) };
    if (this.raum.treppe(p.e, p.x, p.z) !== this.raum.treppe(o.e, o.x, o.z)) { p.x = o.x; p.z = o.z; } if (!this.hin(p)) return; const neu = this.zustand !== 'hoert' && this.zustand !== 'jagt'; this.zustand = 'hoert'; this.pause = neu ? zufall(.35, .8) : 0; this.eilig = deut > .45; if (neu && Math.random() < .55 && this.redeUhr < 9) { this.redeUhr = 16; this.melden('stimme', [0, 2][Math.random() * 2 | 0]); } else if (neu) this.melden('knarz');
  }
  sehen(dt, s, licht) {
    const a = this.auge, b = { e: s.e, x: s.x, y: s.y + s.auge, z: s.z }, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz, (b.y - a.y) * .5); this.abstand = d; let klar = false;
    if (d < 20) klar = this.raum.frei(a, b, this.tueren) || (s.tief < .5 && this.raum.frei(a, { ...b, y: s.y + .9 }, this.tueren)); this.linie = klar; const w = Math.abs(winkel(Math.atan2(dx, dz) - this.gier - this.kopf));
    const versteckt = s.tief > .5 && this.raum.unter(s.x, s.z, s.r * .6, s.e), weit = this.stufe.sicht * (licht ? 1.45 : 1) * (s.tief > .5 ? .62 : 1) * (versteckt ? (this.gesehen > .9 ? .8 : .22) : 1); let k = 0;
    if (klar && d < weit && (w < 1.05 || (w < 1.9 && d < 2.2) || (d < 1.15 && s.tief < .5))) k = (1.6 - d / weit) * (d < 2.5 ? 2.4 : 1) * (w < .6 ? 1 : .6) * (s.rennt ? 1.4 : 1);
    this.gesehen = klemm(this.gesehen + (k ? k * dt / this.stufe.merk : -dt * .28), 0, this.zustand === 'jagt' ? 1.5 : 1.05); return k > 0;
  }
  wahlRaum(s) {
    const R = this.raum.plan.raeume, schont = this.schonung > 0, nah = !schont && (Math.random() < this.stufe.drang || this.ruhe > 75), l = Object.entries(R).filter(([n, r]) => !(schont && r.e === s.e) && !this.war.includes(n) && n !== this.raum.name(this.e, this.x, this.z) && (!nah || r.e === s.e)), q = l.length ? l : Object.entries(R);
    const g = q.map(([, r]) => { const d = Math.hypot((r.x[0] + r.x[1]) / 2 - this.x, (r.z[0] + r.z[1]) / 2 - this.z) + Math.abs(r.e - this.e) * 7, ds = Math.hypot((r.x[0] + r.x[1]) / 2 - s.x, (r.z[0] + r.z[1]) / 2 - s.z); return 1 / (3 + d) * (nah ? 1 / (1 + ds * .4) : 1); }); let z = Math.random() * g.reduce((a, b) => a + b, 0), i = 0; while (i < g.length - 1 && (z -= g[i]) > 0) i++; const n = q[i][0]; this.war.push(n); if (this.war.length > 5) this.war.shift(); return n;
  }
  /** ein Schritt. s = Spieler, licht = Taschenlampe an */
  tick(dt, s, licht) {
    if (this.aus) return; this.uhr += dt; this.redeUhr -= dt; this.schonung -= dt; const sieht = this.sieht = this.sehen(dt, s, licht); this.ruhe = sieht || this.zustand !== 'streift' ? 0 : this.ruhe + dt;
    if (sieht && this.gesehen >= 1 && this.zustand !== 'jagt') { this.zustand = 'jagt'; this.pause = this.stufe.schreck; this.v = 0; this.gesehen = 1.5; this.wegUhr = 0; this.melden('jagd'); }
    let v = 0; const St = this.stufe;
    if (this.zustand === 'jagt') {
      if (sieht || this.linie && this.abstand < 3) { this.zuletzt = { e: s.e, x: s.x, z: s.z, vx: s.vx, vz: s.vz, t: this.uhr }; }
      const alt = this.uhr - this.zuletzt.t; if ((this.wegUhr -= dt) <= 0) { this.wegUhr = .22; const q = alt < 1.6 ? { e: s.e, x: s.x, z: s.z } : this.zuletzt; if (alt < 1.6 || !this.weg.length) this.hin(q); } // kurz ahnt er noch, wohin man abbiegt
      v = V.jagt; if (alt > 1.6 && !this.weg.length || alt > 7) { this.zustand = 'sucht'; this.sucheBis = this.uhr + St.suche; this.pause = .9; this.punkte = this.suchPunkte(this.zuletzt); this.gesehen = .4; if (this.redeUhr < 12) { this.redeUhr = 18; this.melden('stimme', 1); } }
    } else if (this.pause <= 0) {
      if (this.zustand === 'hoert') { v = V.schaut * (this.eilig ? 1.25 : 1); if (!this.weg.length) { this.zustand = 'sucht'; this.sucheBis = this.uhr + St.suche * .6; this.pause = zufall(1.6, 2.6); this.punkte = this.suchPunkte(this.ort()); } }
      else if (this.zustand === 'sucht') { v = V.schaut; if (!this.weg.length) { if (this.uhr > this.sucheBis || !this.punkte.length) { this.zustand = 'streift'; this.pause = 1; } else { this.hin(this.punkte.shift()); this.warSuche = true; } } }
      else { v = V.geht; if (!this.weg.length) { const p = this.wege.zufall(this.wahlRaum(s)); if (p) this.hin(p); this.pause = zufall(.3, 1.2); if (this.redeUhr < 0) { this.redeUhr = zufall(22, 46); this.melden(Math.random() < .5 ? 'lacht' : Math.random() < .5 ? 'summt' : 'stimme', 1); } } }
    }
    if (this.pause > 0) { this.pause -= dt; v = 0; } v *= this.flott;
    // Kopf: sucht im Stehen und Gehen die Seiten ab, in der Jagd starr nach vorn
    let kz = this.zustand === 'jagt' ? 0 : Math.sin(this.uhr * (this.zustand === 'sucht' ? 1.35 : .7)) * (v ? .45 : this.zustand === 'streift' ? .5 : 1.0); if (sieht) kz = klemm(winkel(Math.atan2(s.x - this.x, s.z - this.z) - this.gier), -1.1, 1.1); this.kopf += (kz - this.kopf) * Math.min(1, dt * 5);
    this.gehen(dt, v);
    // unter dem Bett nachsehen
    if (this.zustand === 'sucht' && this.pause > 1 && !this.geprueft && s.tief > .5 && this.abstand < 1.7) { this.geprueft = true; if (Math.random() < St.bett) this.gesehen = 1.05; } if (this.pause <= 0) this.geprueft = false;
    const dy = Math.abs(s.y - this.y); if (!this.zahm && this.abstand < 1.02 && dy < 1 && this.zustand === 'jagt' && this.pause <= 0 && (this.linie || this.abstand < .7)) this.melden('faengt');
  }
  suchPunkte(o) { const l = []; for (let i = 0; i < 40 && l.length < 4; i++) { const a = zufall(0, 6.28), d = zufall(1.2, 4.5), c = this.wege.nah(o.e, klemm(o.x + Math.cos(a) * d, .3, 12.9), klemm(o.z + Math.sin(a) * d, .3, 10.2), 6); if (c >= 0) { const p = this.wege.punkt(c); if (l.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.3)) l.push(p); } } return l; }
  gehen(dt, soll) {
    const w = this.weg; let ziel = null; while (w.length && w[0].e === this.e && Math.hypot(w[0].x - this.x, w[0].z - this.z) < .2) w.shift(); // erreichte Punkte weg
    if (w.length) { let i = 0; const a = this.ort(); for (let k = Math.min(w.length - 1, 16); k > 0; k--) if (this.wege.gerade(a, w[k])) { i = k; break; } if (i) w.splice(0, i); ziel = w[0]; }
    if (!ziel) soll = 0; let stopp = false; this.fasst = Math.max(0, (this.fasst || 0) - dt);
    if (ziel && soll) { // Türen auf seinem Weg
      const dx = ziel.x - this.x, dz = ziel.z - this.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      for (const t of this.tueren) {
        if (t.e !== this.e) continue; const a = t.abstand(this.x, this.z); if (a.d > 1.25) continue; const mitte = t.punkt(t.breite / 2, 0), vor = (mitte[0] - this.x) * ux + (mitte[1] - this.z) * uz, durch = w.slice(0, 14).some((p) => Math.hypot(p.x - mitte[0], p.z - mitte[1]) < .5) || Math.hypot(ziel.x - mitte[0], ziel.z - mitte[1]) < .5 || (vor > 0 && vor < l + .3 && Math.abs((mitte[0] - this.x) * uz - (mitte[1] - this.z) * ux) < .55);
        if (Math.abs(t.winkel) < .75 && durch && vor > -.2) { const jagt = this.zustand === 'jagt'; if (a.d < (jagt ? .62 : .72)) { if (jagt) { if (Math.abs(t.tempo) < 2) { t.griff = null; t.auto = null; t.tempo = -a.seite * 7; if (Math.abs(t.winkel) < .02) t.winkel = -a.seite * .021; this.melden('tuerStoss', t); } } else if (!t.auto && !t.griff) { t.auto = { ziel: -a.seite * 1.5, t: 0 }; this.fasst = .8; this.melden('tuer', t); } stopp = Math.abs(t.winkel) < (jagt ? .45 : .75); } }
        else if (a.d < this.r + .03 && t.druecken(this.x, this.z, this.r + .05, dt)) { if (Math.abs(t.tempo) < .02) stopp = true; }
      }
    }
    if (stopp && (this.stockt += dt) > 2.2) { stopp = false; if (this.stockt > 3.2) this.stockt = 0; } else if (!stopp) this.stockt = Math.max(0, this.stockt - dt);
    const gz = ziel ? Math.atan2(ziel.x - this.x, ziel.z - this.z) : this.gier, dg = winkel(gz - this.gier), dreh = this.zustand === 'jagt' ? 9 : 4.2; if (ziel && soll) this.gier = winkel(this.gier + klemm(dg * 7, -dreh, dreh) * dt);
    const vz = stopp ? 0 : soll * klemm(1.25 - Math.abs(dg) * 1.1, 0, 1); this.v += (vz - this.v) * (1 - Math.exp(-dt * (vz > this.v ? 4.5 : 9))); if (this.v < .02) this.v = 0;
    if (this.v && ziel) {
      const az = this.z, l = Math.hypot(ziel.x - this.x, ziel.z - this.z) || 1, d = Math.min(l, this.v * dt), p = { x: this.x + (ziel.x - this.x) / l * d, z: this.z + (ziel.z - this.z) / l * d }; this.raum.schieben(p, this.r - .03, false, this.e); this.e = this.raum.wechsel(this.e, p.x, az, p.z); const q = Math.hypot(p.x - this.x, p.z - az); this.x = p.x; this.z = p.z; if (q < d * .2) { if ((this.fest = (this.fest || 0) + dt) > .8) { this.fest = 0; this.weg = []; this.wegUhr = 0; } } else this.fest = 0;
      const vor = Math.floor(this.strecke / this.schritt); this.strecke += q; if (Math.floor(this.strecke / this.schritt) !== vor) this.melden('tritt', this.v);
    }
    this.y += (this.raum.boden(this.e, this.x, this.z) - this.y) * (1 - Math.exp(-dt * 14));
    // unter dem Türsturz zieht er den Kopf ein
    const t = this.raum.plan.durchgaenge.some((d) => d.e === this.e && d.art === 'tuer' && Math.hypot((d.achse === 'x' ? d.wand : d.mitte) - this.x, (d.achse === 'x' ? d.mitte : d.wand) - this.z) < .75) ? 1 : 0; this.tief += (t - this.tief) * Math.min(1, dt * 6);
  }
  get schritt() { return .60 + .16 * klemm(this.v, 0, 4); }
}
export { GRENZE };
