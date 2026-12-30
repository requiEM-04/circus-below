// Tür als Körper mit Winkel und Schwung. winkel > 0 schwingt in die natürliche Richtung (plan: "auf"), < 0 dagegen (nur durch Aufstoßen).
export const TUER = { max: 1.55, dicke: .044, zug: 95, daempf: 17, spanne: .55, stoss: 8.2 };
const klemm = (x, a, b) => Math.min(b, Math.max(a, x));

export class Tuer {
  constructor(d) {
    this.id = d.id; this.breite = d.breite - .02; this.hoehe = d.hoehe; this.y = 0; const x = d.achse === 'x', m = d.angel * d.breite / 2;
    this.hx = x ? d.wand : d.mitte + m; this.hz = x ? d.mitte + m : d.wand;
    this.cx = x ? 0 : -d.angel; this.cz = x ? -d.angel : 0;              // vom Band zur Kante, geschlossen
    this.mx = x ? d.auf : 0; this.mz = x ? 0 : d.auf;                     // Richtung beim Öffnen
    this.winkel = 0; this.tempo = 0; this.griff = null; this.klemmt = 0; this.klinke = 0; this.ereignis = null;
  }
  richtung(w = this.winkel) { const c = Math.cos(w), s = Math.sin(w); return [c * this.cx + s * this.mx, c * this.cz + s * this.mz]; }
  normale(w = this.winkel) { const c = Math.cos(w), s = Math.sin(w); return [-s * this.cx + c * this.mx, -s * this.cz + c * this.mz]; }
  punkt(r, w = this.winkel) { const [x, z] = this.richtung(w); return [this.hx + x * r, this.hz + z * r]; }
  /** Abstand Punkt zum Türblatt; Seite +1 = dort, wohin der Winkel wächst */
  abstand(x, z, w = this.winkel) { const [ux, uz] = this.richtung(w), [nx, nz] = this.normale(w), px = x - this.hx, pz = z - this.hz, r = klemm(px * ux + pz * uz, 0, this.breite), dx = px - ux * r, dz = pz - uz * r; return { d: Math.hypot(dx, dz) - TUER.dicke / 2, dx, dz, r, seite: Math.sign(px * nx + pz * nz) || 1 }; }

  /** Hand anlegen. gier = Blickrichtung des Spielers. Legt fest, welche Wischrichtung öffnet, und bleibt dabei bis zum Loslassen */
  fassen(r, gier) {
    const auf = this.winkel < -.02 ? -1 : 1, rx = Math.cos(gier), rz = -Math.sin(gier), fx = -Math.sin(gier), fz = -Math.cos(gier), [nx, nz] = this.normale(), jx = auf * (nx * rx + nz * rz), jf = auf * (nx * fx + nz * fz);
    const [ax, az] = this.punkt(1, auf * 1.5), [bx, bz] = this.punkt(1, 0), sehne = (ax - bx) * rx + (az - bz) * rz;
    this.griff = { r, auf, quer: Math.abs(jx) > .4 ? Math.sign(jx) : Math.sign(sehne) || 1, tief: Math.abs(jf) > .35 ? Math.sign(jf) : 0, ziel: Math.abs(this.winkel) };
  }
  /** Wischweg in Bildpunkten: quer Richtung Band öffnet; hoch drückt weg, runter zieht her */
  ziehen(dx, dy, k) { const g = this.griff; if (!g) return; const ist = this.winkel * g.auf; g.ziel = klemm(klemm(g.ziel + (dx * g.quer - dy * g.tief * .7) * k, ist - TUER.spanne, ist + TUER.spanne), 0, TUER.max); }
  loslassen() { if (!this.griff) return; this.griff = null; this.tempo = klemm(this.tempo, -4, 4); }

  /** Rennen gegen das Blatt: fliegt vom Spieler weg auf. false = steht schon am Anschlag */
  stossen(x, z, wucht) { const a = this.abstand(x, z), vz = -a.seite; if (this.winkel * vz > TUER.max - .12) return false; this.tempo = vz * TUER.stoss * wucht; this.griff = null; if (Math.abs(this.winkel) < .02) this.winkel = vz * .021; this.ereignis = 'stoss'; return true; }

  tick(dt, koerper) {
    this.klemmt = Math.max(0, this.klemmt - dt); const g = this.griff, war = this.winkel; this.klinke += ((g && Math.abs(this.winkel) < .2 ? 1 : 0) - this.klinke) * Math.min(1, dt * 18);
    if (g) { if (Math.abs(this.winkel) < .001 && this.klinke < .75) { this.tempo = 0; return; } this.tempo += klemm((g.ziel * g.auf - this.winkel) * TUER.zug - this.tempo * TUER.daempf, -60, 60) * dt; }
    else if (this.tempo) { this.tempo *= Math.exp(-1.5 * dt); this.tempo = Math.abs(this.tempo) < .35 * dt ? 0 : this.tempo - Math.sign(this.tempo) * .35 * dt; }
    if (!this.tempo) { if (!g && this.winkel && Math.abs(this.winkel) < .035) { this.winkel = 0; this.ereignis = 'zu'; } return; }
    let rest = this.tempo * dt; const n = Math.ceil(Math.abs(rest) / .02), s = rest / n;
    for (let i = 0; i < n; i++) {
      let w = this.winkel + s;
      if (Math.abs(w) > TUER.max) { const hart = Math.abs(this.tempo); this.winkel = Math.sign(w) * TUER.max; this.tempo *= -.22; if (hart > 2) this.ereignis = 'anschlag'; break; }
      if (g && w * g.auf < 0) w = 0;
      // Steht jemand im Weg, bleibt die Tür an ihm hängen
      const p = koerper, neu = this.abstand(p.x, p.z, w); if (neu.d < p.r && neu.d < this.abstand(p.x, p.z).d - 1e-6) { if (Math.abs(this.tempo) > .25 && !this.klemmt) this.ereignis = 'klemmt'; this.klemmt = .35; this.tempo *= -.12; if (g) g.ziel = this.winkel * g.auf + .1 * Math.sign(g.ziel - this.winkel * g.auf); break; }
      const alt = this.winkel; this.winkel = w; if (!g && alt * w < 0 && Math.abs(this.tempo) < 1.6 || g && w === 0) { this.winkel = 0; this.tempo = 0; if (Math.abs(war) > .004) this.ereignis = 'zu'; break; }
    }
  }
}
