// Grundriss mit Stockwerken: Wände, Möbel, Treppen. e = Stockwerk (-1 Keller, 0, 1). Nach Norden (z kleiner) über die Treppengrenze geht es hoch, zurück geht es runter.
export const DICKE = .3, GRENZE = 3.6, KOPF = 1.72;
export class Raum {
  constructor(plan) {
    this.plan = plan; this.waende = { [-1]: [], 0: [], 1: [] }; this.sperren = []; // [x0, z0, x1, z1, nurStehend, nurSicht]
    for (const [name, r] of Object.entries(plan.raeume)) for (const [achse, lage, vz] of [['z', r.z[0], -1], ['z', r.z[1], 1], ['x', r.x[0], -1], ['x', r.x[1], 1]]) {
      const W = this.waende[r.e], [a, b] = achse === 'z' ? r.x : r.z, wand = (s0, s1, steh) => { if (s1 - s0 < .001) return; const q0 = Math.min(lage, lage + vz * DICKE), q1 = q0 + DICKE; W.push(achse === 'z' ? [s0, q0, s1, q1, steh] : [q0, s0, q1, s1, steh]); };
      let s = a; for (const d of plan.durchgaenge.filter((d) => d.raeume.includes(name) && d.achse === achse && d.e === r.e && Math.abs(d.wand - lage) < .2).sort((p, q) => p.mitte - q.mitte)) { wand(s, d.mitte - d.breite / 2); if (d.art === 'kriech') wand(d.mitte - d.breite / 2, d.mitte + d.breite / 2, true); s = d.mitte + d.breite / 2; } wand(s, b);
    }
    for (const t of plan.treppen) { const [x0, x1] = t.x; for (const [e, z0, z1] of [[t.e, 3.3, t.z0 + .32], [t.e + 1, 2.98, 3.9]]) this.waende[e].push([x0 - DICKE, z0, x0, z1], [x1, z0, x1 + DICKE, z1]); }
    this.waende[0].push([5.6, GRENZE - .02, 6.8, GRENZE + .02, false, true]); // oben auf der Treppe und der Kellerabgang liegen übereinander
    this.kaesten = { [-1]: [], 0: [], 1: [] }; for (const [x0, z0, x1, z1, u, o, e, art] of plan.kaesten) this.kaesten[e].push({ x0, z0, x1, z1, u, o, art });
  }
  treppe(e, x, z) { return z > 3.16 && z < 7.66 && x > 5.45 && x < 6.95 ? this.plan.treppen.find((t) => t.e === (z > GRENZE ? e : e - 1)) || null : null; }
  /** Bodenhöhe */
  boden(e, x, z) { const t = this.treppe(e, x, z), H = this.plan.hoch; return t ? t.e * H + H * Math.min(1, Math.max(0, (t.z0 - z) / (t.z0 - t.z1))) : e * H; }
  /** Stockwerk nach einem Schritt von az nach bz */
  wechsel(e, x, az, bz) { if (x < 5.45 || x > 6.95) return e; if (az > GRENZE && bz <= GRENZE && this.plan.treppen.some((t) => t.e === e)) return e + 1; if (az <= GRENZE && bz > GRENZE && this.plan.treppen.some((t) => t.e === e - 1)) return e - 1; return e; }
  static stoss(p, r, x0, z0, x1, z1) {
    const nx = Math.min(x1, Math.max(x0, p.x)), nz = Math.min(z1, Math.max(z0, p.z)), dx = p.x - nx, dz = p.z - nz, q = dx * dx + dz * dz; if (q >= r * r) return false;
    if (q > 1e-10) { const l = Math.sqrt(q), k = (r - l) / l; p.x += dx * k; p.z += dz * k; } else { const w = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = w.indexOf(Math.min(...w)); if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r; } return true;
  }
  /** Schiebt p (x, z) auf Stockwerk e aus Wänden und Möbeln; true bei Berührung */
  schieben(p, r, kriecht, e = p.e || 0) {
    let hit = false; for (let n = 0; n < 4; n++) { let da = false; for (const [x0, z0, x1, z1, steh, sicht] of this.waende[e]) if (!sicht && !(steh && kriecht)) da = Raum.stoss(p, r, x0, z0, x1, z1) || da; for (const k of this.kaesten[e]) if (!(kriecht && k.u >= .5)) da = Raum.stoss(p, r, k.x0, k.z0, k.x1, k.z1) || da; if (!da) break; hit = true; }
    return hit;
  }
  name(e, x, z) { const t = this.treppe(e, x, z); if (t) return t.id; for (const [n, r] of Object.entries(this.plan.raeume)) if (r.e === e && x >= r.x[0] - .16 && x <= r.x[1] + .16 && z >= r.z[0] - .16 && z <= r.z[1] + .16) return n; return null; }
  /** unter einem Möbel oder im Kriechgang: aufstehen geht nicht */
  mussKriechen(x, z, r, e = 0) { return this.unter(x, z, r, e) || this.plan.durchgaenge.some((d) => d.art === 'kriech' && d.e === e && Math.abs((d.achse === 'x' ? x : z) - d.wand) < DICKE / 2 + r && Math.abs((d.achse === 'x' ? z : x) - d.mitte) < d.breite / 2 + r); }
  unter(x, z, r, e) { return this.kaesten[e].some((k) => k.u >= .5 && x > k.x0 - r && x < k.x1 + r && z > k.z0 - r && z < k.z1 + r); }
  static schnitt(ax, ay, az, dx, dy, dz, x0, y0, z0, x1, y1, z1) { let t0 = 0, t1 = 1; for (const [o, d, a, b] of [[ax, dx, x0, x1], [ay, dy, y0, y1], [az, dz, z0, z1]]) { if (Math.abs(d) < 1e-9) { if (o < a || o > b) return false; } else { const u = (a - o) / d, v = (b - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } } return t0 < t1; }
  /** Sichtlinie zwischen a und b ({ e, x, y, z }): Wände, hohe Möbel, Türblätter. Zwischen Stockwerken nur durch das Treppenhaus */
  /** drin: Möbel, in denen b selbst liegt (Regal, Wanne), verdecken es nicht */
  frei(a, b, tueren = [], drin = false) {
    if (a.e !== b.e) {
      if (Math.abs(a.e - b.e) > 1) return false; const u = a.e < b.e ? a : b, o = u === a ? b : a; if (u.z <= GRENZE || o.z > GRENZE) return false; const t = (u.z - GRENZE) / (u.z - o.z), x = u.x + (o.x - u.x) * t, y = u.y + (o.y - u.y) * t, H = o.e * this.plan.hoch; if (x < 5.62 || x > 6.78 || y < H - .3 || y > H + 2.2) return false;
      return this.strecke(u.e, u, { x, y, z: GRENZE + .03 }, tueren) && this.strecke(o.e, { x, y, z: GRENZE - .03 }, o, tueren);
    }
    return this.strecke(a.e, a, b, tueren, drin);
  }
  strecke(e, a, b, tueren, drin) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, H = e * this.plan.hoch; for (const [x0, z0, x1, z1, steh] of this.waende[e]) if (Raum.schnitt(a.x, a.y, a.z, dx, dy, dz, x0, steh ? H + .92 : -99, z0, x1, 99, z1)) return false;
    for (const k of this.kaesten[e]) if (!(drin && b.x > k.x0 - .1 && b.x < k.x1 + .1 && b.z > k.z0 - .1 && b.z < k.z1 + .1 && b.y > H + k.u - .1 && b.y < H + k.o + .05) && Raum.schnitt(a.x, a.y, a.z, dx, dy, dz, k.x0 + .04, H + k.u, k.z0 + .04, k.x1 - .04, H + k.o, k.z1 - .04)) return false;
    for (const t of tueren) { if (t.e !== e) continue; const [ex, ez] = t.punkt(t.breite), rx = ex - t.hx, rz = ez - t.hz, n = dx * rz - dz * rx; if (Math.abs(n) < 1e-9) continue; const px = t.hx - a.x, pz = t.hz - a.z, s = (px * rz - pz * rx) / n, q = (px * dz - pz * dx) / n; if (s > .001 && s < .999 && q > 0 && q < 1 && a.y + dy * s < H + t.hoehe) return false; }
    return true;
  }
}
