// Grundriss: Wandkästen aus plan.json, Kreis gegen Wände, Sichtstrahl
export const DICKE = 0.3;
export class Raum {
  constructor(plan) {
    this.plan = plan; this.waende = []; // [x0, z0, x1, z1, nurStehend]
    for (const [name, r] of Object.entries(plan.raeume)) for (const [achse, lage, vz] of [['z', r.z[0], -1], ['z', r.z[1], 1], ['x', r.x[0], -1], ['x', r.x[1], 1]]) {
      const [a, b] = achse === 'z' ? r.x : r.z, wand = (s0, s1, steh) => { if (s1 - s0 < .001) return; const q0 = Math.min(lage, lage + vz * DICKE), q1 = q0 + DICKE; this.waende.push(achse === 'z' ? [s0, q0, s1, q1, steh] : [q0, s0, q1, s1, steh]); };
      let s = a; for (const d of plan.durchgaenge.filter((d) => d.raeume.includes(name) && d.achse === achse && Math.abs(d.wand - lage) < .2).sort((p, q) => p.mitte - q.mitte)) { wand(s, d.mitte - d.breite / 2); if (d.art === 'kriech') wand(d.mitte - d.breite / 2, d.mitte + d.breite / 2, true); s = d.mitte + d.breite / 2; } wand(s, b);
    }
  }
  /** Schiebt p (x, z) aus den Wänden; true bei Berührung */
  schieben(p, r, kriecht) {
    let hit = false;
    for (let n = 0; n < 3; n++) for (const [x0, z0, x1, z1, steh] of this.waende) {
      if (steh && kriecht) continue; const nx = Math.min(x1, Math.max(x0, p.x)), nz = Math.min(z1, Math.max(z0, p.z)); let dx = p.x - nx, dz = p.z - nz; const q = dx * dx + dz * dz; if (q >= r * r) continue; hit = true;
      if (q > 1e-10) { const l = Math.sqrt(q), k = (r - l) / l; p.x += dx * k; p.z += dz * k; }
      else { const w = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = w.indexOf(Math.min(...w)); if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r; }
    }
    return hit;
  }
  name(x, z) { for (const [n, r] of Object.entries(this.plan.raeume)) if (x >= r.x[0] - .15 && x <= r.x[1] + .15 && z >= r.z[0] - .15 && z <= r.z[1] + .15) return n; return null; }
  mussKriechen(x, z, r) { return this.plan.durchgaenge.some((d) => d.art === 'kriech' && Math.abs((d.achse === 'x' ? x : z) - d.wand) < DICKE / 2 + r && Math.abs((d.achse === 'x' ? z : x) - d.mitte) < d.breite / 2 + r); }
  frei(ax, az, bx, bz) { // Sichtlinie in der Ebene
    const dx = bx - ax, dz = bz - az;
    for (const [x0, z0, x1, z1] of this.waende) { let t0 = 0, t1 = 1; for (const [o, d, a, b] of [[ax, dx, x0, x1], [az, dz, z0, z1]]) { if (Math.abs(d) < 1e-9) { if (o < a || o > b) { t0 = 2; break; } } else { const u = (a - o) / d, v = (b - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } } if (t0 < t1) return false; }
    return true;
  }
}
