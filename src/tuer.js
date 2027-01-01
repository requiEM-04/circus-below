// Tür als Körper mit Winkel und Schwung. winkel > 0 schwingt in die natürliche Richtung (plan: "auf"), < 0 dagegen (nur durch Aufstoßen).
export const TUER = { max: 1.55, dicke: .044, zug: 95, daempf: 17, spanne: .55, stoss: 8.2 };
const klemm = (x, a, b) => Math.min(b, Math.max(a, x));

export class Tuer {
  constructor(d) {
    this.id = d.id; this.breite = d.breite - .02; this.hoehe = d.hoehe; this.e = d.e || 0; const x = d.achse === 'x', m = d.angel * d.breite / 2;
    this.hx = x ? d.wand : d.mitte + m; this.hz = x ? d.mitte + m : d.wand;
    this.cx = x ? 0 : -d.angel; this.cz = x ? -d.angel : 0;              // vom Band zur Kante, geschlossen
    this.mx = x ? d.auf : 0; this.mz = x ? 0 : d.auf;                     // Richtung beim Öffnen
    this.winkel = 0; this.tempo = 0; this.griff = null; this.klemmt = 0; this.klinke = 0; this.ereignis = null; this.auto = null;
  }
  richtung(w = this.winkel) { const c = Math.cos(w), s = Math.sin(w); return [c * this.cx + s * this.mx, c * this.cz + s * this.mz]; }
  normale(w = this.winkel) { const c = Math.cos(w), s = Math.sin(w); return [-s * this.cx + c * this.mx, -s * this.cz + c * this.mz]; }
  punkt(r, w = this.winkel) { const [x, z] = this.richtung(w); return [this.hx + x * r, this.hz + z * r]; }
  /** Abstand Punkt zum Türblatt; Seite +1 = dort, wohin der Winkel wächst */
  abstand(x, z, w = this.winkel) { const [ux, uz] = this.richtung(w), [nx, nz] = this.normale(w), px = x - this.hx, pz = z - this.hz, r = klemm(px * ux + pz * uz, 0, this.breite), dx = px - ux * r, dz = pz - uz * r; return { d: Math.hypot(dx, dz) - TUER.dicke / 2, dx, dz, r, seite: Math.sign(px * nx + pz * nz) || 1 }; }

  /** Hand anlegen. s = Spieler */
  fassen(r, s) { this.auto = null; this.griff = { r, ziel: this.winkel, raste: 0, t: 0, weg: 0, seite: this.abstand(s.x, s.z).seite }; }
  /** Wischweg in Bildpunkten, so wie man es sieht: runter = zu mir her, hoch = von mir weg, seitlich folgt das Blatt der Hand.
      Steht die Tür quer zum Blick (zu), öffnet seitlich in Richtung Band, weg vom Spieler. */
  ziehen(dx, dy, k, s) {
    const g = this.griff; if (!g) return; g.weg += Math.hypot(dx, dy); const sn = Math.sin(s.gier), cs = Math.cos(s.gier), [nx, nz] = this.normale(), [ux, uz] = this.richtung(), jr = nx * cs - nz * sn, jf = -nx * sn - nz * cs, zumBand = -Math.sign(ux * cs - uz * sn), vz = Math.abs(this.winkel) > .06 ? Math.sign(this.winkel) : -g.seite;
    g.ziel += (dx * jr - dy * jf) * k + dx * zumBand * vz * (1 - Math.abs(jr)) * k * .9; if (Math.abs(jf) < .5) g.ziel += dy * (.5 - Math.abs(jf)) * k * -vz * (Math.abs(this.winkel) > .8 ? 1 : 0);
  }
  /** Antippen: geht von selbst auf (weg vom Spieler) oder zu */
  antippen(s) { this.auto = { ziel: Math.abs(this.winkel) > .5 ? 0 : -this.abstand(s.x, s.z).seite * 1.5, t: 0 }; }
  loslassen(s) { const g = this.griff; if (!g) return; this.griff = null; this.tempo = klemm(this.tempo, -4, 4); if (s && g.t < .28 && g.weg < 9) { this.tempo = 0; this.antippen(s); } }

  /** Rennen gegen das Blatt: fliegt vom Spieler weg auf. false = steht schon am Anschlag */
  stossen(x, z, wucht) { const a = this.abstand(x, z), vz = -a.seite; if (this.winkel * vz > TUER.max - .12) return false; this.tempo = vz * TUER.stoss * wucht; this.griff = this.auto = null; if (Math.abs(this.winkel) < .02) this.winkel = vz * .021; this.ereignis = 'stoss'; return true; }

  /** Schiebt das Blatt vor einem Körper her (Verfolger); true, wenn es im Weg ist */
  druecken(x, z, r, dt) { const a = this.abstand(x, z); if (a.d >= r || a.r < .05) return false; if (Math.abs(this.winkel) > .02) { this.auto = null; this.tempo = -a.seite * Math.max(1.4, Math.min(5, (r - a.d) * 14)); } return true; }

  /** koerper: alle, an denen die Tür hängen bleibt ({ x, z, r }); der erste ist der Spieler und weicht beim Ziehen zurück */
  tick(dt, koerper) {
    const alle = Array.isArray(koerper) ? koerper : [koerper], s = alle[0];
    this.klemmt = Math.max(0, this.klemmt - dt); const g = this.griff, au = this.auto, war = this.winkel, hand = g || au; this.klinke += ((hand && Math.abs(this.winkel) < .2 ? 1 : 0) - this.klinke) * Math.min(1, dt * 18);
    if (g) { // Die Hand geht mit: Schritt zurück zieht, Schritt vor drückt
      g.t += dt; const [nx, nz] = this.normale(), v = (s.wx || 0) * nx + (s.wz || 0) * nz; g.ziel += v * 1.25 * dt / this.breite; g.ziel = klemm(klemm(g.ziel, this.winkel - TUER.spanne, this.winkel + TUER.spanne), -TUER.max, TUER.max); if (g.raste > 0) { g.raste -= dt; g.ziel = 0; }
    }
    if (au && (au.t += dt) > 2.5) this.auto = null;
    if (hand) {
      if (!this.winkel && this.klinke < .75) { this.tempo = 0; return; } const z = g ? g.ziel : this.winkel + klemm(au.ziel - this.winkel, -.16, .16);
      if (g && !this.winkel && Math.abs(z) < .05) { this.tempo = 0; return; }
      this.tempo += klemm((z - this.winkel) * TUER.zug - this.tempo * TUER.daempf, -60, 60) * dt; if (au && Math.abs(au.ziel - this.winkel) < .03) { this.auto = null; if (!au.ziel) { this.winkel = this.tempo = 0; this.ereignis = 'zu'; return; } this.tempo *= .2; }
    } else if (this.tempo) { this.tempo *= Math.exp(-1.5 * dt); this.tempo = Math.abs(this.tempo) < .35 * dt ? 0 : this.tempo - Math.sign(this.tempo) * .35 * dt; }
    if (!this.tempo) { if (!hand && this.winkel && Math.abs(this.winkel) < .035) { this.winkel = 0; this.ereignis = 'zu'; } return; }
    const rest = this.tempo * dt, n = Math.ceil(Math.abs(rest) / .02), st = rest / n;
    for (let i = 0; i < n; i++) {
      const alt = this.winkel, w = alt + st;
      if (Math.abs(w) > TUER.max) { const hart = Math.abs(this.tempo); this.winkel = Math.sign(w) * TUER.max; this.tempo *= hand ? 0 : -.22; if (hart > 2 && !hand) this.ereignis = 'anschlag'; break; }
      // Steht jemand im Weg, bleibt die Tür an ihm hängen. Wer selbst zieht, macht dabei einen Schritt zurück
      let haengt = false;
      for (const p of alle) { if (p.e !== undefined && p.e !== this.e) continue; const neu = this.abstand(p.x, p.z, w); if (neu.d < p.r && neu.d < this.abstand(p.x, p.z).d - 1e-6 && !(p === s && hand && this.weichen(s, neu, w))) { haengt = true; break; } }
      if (haengt) { if (Math.abs(this.tempo) > .25 && !this.klemmt) this.ereignis = 'klemmt'; this.klemmt = .35; this.tempo *= -.12; if (g) g.ziel = this.winkel; this.auto = null; break; }
      this.winkel = w; if (alt * w < 0 && (hand || Math.abs(this.tempo) < 1.6)) { this.winkel = 0; this.tempo = 0; if (g) { g.ziel = 0; g.raste = .22; } this.auto = null; if (Math.abs(war) > .004) this.ereignis = 'zu'; break; }
    }
  }
  /** Spieler ein Stück vom Blatt wegschieben; false, wenn hinter ihm kein Platz ist */
  weichen(s, a, w) { if (!s.raum) return false; const l = Math.hypot(a.dx, a.dz) || 1, q = s.r - a.d + .002; if (q > .06) return false; const p = { x: s.x + a.dx / l * q, z: s.z + a.dz / l * q, e: s.e }; s.raum.schieben(p, s.r, s.tief > .6); if (this.abstand(p.x, p.z, w).d < s.r - .004) return false; s.x = p.x; s.z = p.z; return true; }
}
