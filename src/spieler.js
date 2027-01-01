// Spieler: gehen, rennen, kriechen. Weiches An- und Auslaufen, Türen sind fest, nur im Rennen fliegen sie auf.
export const SP = { radius: .27, gehen: 2.25, rennen: 4.3, kriechen: .95, auge: 1.6, augeKriech: .47, ausdauer: 4.5, erholen: 6 };
export class Spieler {
  constructor(raum, tueren) { this.raum = raum; this.tueren = tueren; this.x = this.z = this.vx = this.vz = this.gier = this.nick = 0; this.tief = 0; this.kriecht = false; this.kraft = 1; this.leer = false; this.pause = 0; this.weg = 0; this.r = SP.radius; this.rennt = false; this.ereignisse = []; this.e = 0; this.y = 0; this.yw = 0; this.flott = 1; }
  setzen(s) { Object.assign(this, { e: s.e || 0, x: s.x, z: s.z, gier: s.gier, nick: 0, vx: 0, vz: 0, tief: 0, kriecht: false, kraft: 1, leer: false }); this.y = this.yw = this.raum.boden(this.e, this.x, this.z); }
  get auge() { const t = this.tief * this.tief * (3 - 2 * this.tief); return SP.auge + (SP.augeKriech - SP.auge) * t; }
  /** mx, mz = Stick -1..1 (vorn = -z), will = rennen gewünscht, brems = Faktor beim Ziehen einer Tür */
  tick(dt, mx, mz, will, brems = 1) {
    const eng = this.raum.mussKriechen(this.x, this.z, this.r * .8, this.e), unten = this.kriecht || (this.tief > .5 && eng); this.eng = eng;
    this.tief = Math.min(1, Math.max(0, this.tief + (unten ? 1 : -1) * dt / .42));
    const L = Math.min(1, Math.hypot(mx, mz)); this.rennt = will && L > .5 && mz < -.35 && this.tief < .1 && !this.leer && brems === 1;
    if (this.rennt) { this.kraft -= dt / SP.ausdauer; this.pause = .7; if (this.kraft <= 0) { this.kraft = 0; this.leer = true; this.ereignisse.push('ausser'); } } else if ((this.pause -= dt) <= 0) { this.kraft = Math.min(1, this.kraft + dt / SP.erholen); if (this.kraft > .3) this.leer = false; }
    const tempo = (this.rennt ? SP.rennen : SP.gehen + (SP.kriechen - SP.gehen) * this.tief) * brems * this.flott * (mz > .3 ? .8 : 1), s = Math.sin(this.gier), c = Math.cos(this.gier), wx = (mx * c + mz * s) * tempo, wz = (-mx * s + mz * c) * tempo, k = 1 - Math.exp(-dt * (this.rennt ? 6.5 : L > .01 ? 10 : 13));
    this.wx = wx; this.wz = wz; // gewollter Weg: zieht oder drückt eine gehaltene Tür
    this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k; if (L < .01 && Math.hypot(this.vx, this.vz) < .03) this.vx = this.vz = 0;
    const ax = this.x, az = this.z, p = { x: ax + this.vx * dt, z: az + this.vz * dt, e: this.e }, unterwegs = this.tief > .6;
    this.raum.schieben(p, this.r, unterwegs);
    for (const t of this.tueren) {
      if (t.e !== this.e) continue; let a = t.abstand(p.x, p.z); if (a.d > this.r) continue;
      const l = Math.hypot(a.dx, a.dz) || 1, rein = -(this.vx * a.dx + this.vz * a.dz) / l;
      if (this.rennt && rein > 1.5 && Math.hypot(this.vx, this.vz) > 2.7 && t.stossen(p.x, p.z, Math.min(1.15, rein / 3.6))) { this.vx *= .72; this.vz *= .72; this.ereignisse.push({ stoss: t }); }
      const q = (this.r - a.d) / l; p.x += a.dx * q; p.z += a.dz * q; this.raum.schieben(p, this.r, unterwegs);
    }
    // Eingeklemmt zwischen Tür und Wand: stehen bleiben (die alte Stelle war frei)
    if (this.tueren.some((t) => t.e === this.e && t.abstand(p.x, p.z).d < this.r - .004 && t.abstand(p.x, p.z).d < t.abstand(ax, az).d - 1e-6)) { p.x = ax; p.z = az; }
    this.e = this.raum.wechsel(this.e, p.x, az, p.z); this.x = p.x; this.z = p.z; this.yw = this.raum.boden(this.e, p.x, p.z); this.y += (this.yw - this.y) * (1 - Math.exp(-dt * 16)); const vx = (p.x - ax) / dt, vz = (p.z - az) / dt, v = Math.hypot(vx, vz), w = Math.hypot(this.vx, this.vz); if (w > v + .01) { this.vx += (vx - this.vx) * .5; this.vz += (vz - this.vz) * .5; }
    this.tempo = v; const vor = Math.floor(this.weg / this.schritt); this.weg += v * dt; if (v > .3 && Math.floor(this.weg / this.schritt) !== vor) this.ereignisse.push('schritt');
  }
  get schritt() { return this.tief > .5 ? .55 : this.rennt ? 1.05 : .74; }
}
