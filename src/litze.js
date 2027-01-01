// Litze: steht, atmet, zuckt; alle ~20 s eine Regung. Die Augen haben eigene Knochen und folgen dem Spieler.
import * as THREE from 'three';
import { gestalt } from './form.js?v=0.2.0';
import { formStoff, neueProbe } from './stoff.js?v=0.2.0';

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), ZM = new THREE.Matrix4(), VORN = new THREE.Vector3(0, 0, 1);
const weich = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const huegel = (t, a, b, c, d) => weich((t - a) / (b - a)) * (1 - weich((t - c) / (d - c)));

// Regungen: (k = Knochen-Drehungen dazu, t = Sekunden seit Beginn). Dauer in Sekunden, laut = Ton zum Start
export const REGUNGEN = {
  kopfdrehen: { dauer: 5.5, ton: 'knarz', bild(d, t) { const a = huegel(t, 0, .22, 3.8, 4.1) * .5 + huegel(t, .55, .72, 3.8, 5.2) * .55; d.kopf.y += a; d.hals.y += a * .35; d.kopf.z += huegel(t, .55, .72, 3.6, 5) * .25; } },
  kopfkippen: { dauer: 6, ton: 'knarz', bild(d, t) { const a = huegel(t, .0, .5, 4.4, 4.7); d.kopf.z -= a * .85; d.kopf.x += a * .12; d.kiefer.x += huegel(t, 1.2, 2.6, 4.2, 4.5) * .42; d.hals.z -= a * .2; } },
  zucken: { dauer: 2.6, ton: 'zuck', bild(d, t) { const a = huegel(t, 0, .1, 1.6, 2.4), s = a * Math.sign(Math.sin(t * 47)) * (Math.sin(t * 13) > -.2 ? 1 : 0); d.kopf.y += s * .22; d.kopf.z += s * .14; d.armL.x -= a * .12 + s * .05; d.elleR.x -= s * .25 + a * .3; d.brust.y += s * .05; for (let i = 0; i < 4; i++) d['fingerR' + i].x -= a * .5 * (Math.sin(t * 31 + i * 2) + 1); } },
  hand: { dauer: 7, ton: 'knarz', bild(d, t) { const a = huegel(t, .2, 1.6, 4.8, 6.6); d.armR.x -= a * .55; d.elleR.x -= a * 1.15; d.handR.x -= a * .3; for (let i = 0; i < 4; i++) d['fingerR' + i].x -= a * (.35 + .75 * huegel(t, 2 + i * .22, 2.4 + i * .22, 3.4 + i * .22, 3.9 + i * .22)); d.kopf.x += a * .32; d.kopf.y -= a * .30; } },
};

export class Litze {
  constructor(form) {
    this.probe = neueProbe(); this.glut = { value: 1 }; this.blut = { value: 0 }; this.stoff = formStoff(this.probe, { glut: this.glut, blut: this.blut }); Object.assign(this, gestalt(form, this.stoff));
    this.gruppe = new THREE.Group(); this.gruppe.add(this.netz); this.zeit = 0; this.naechste = 6; this.regung = null; this.letzte = ''; this.blickUhr = 0; this.blickZiel = new THREE.Vector3(0, 1.6, 3); this.streu = {}; this.schreck = 0;
    this.d = Object.fromEntries(Object.keys(this.k).map((n) => [n, { x: 0, y: 0, z: 0 }])); this.augen = Object.keys(this.k).filter((n) => n.startsWith('auge')); this.augen.forEach((n) => { this.streu[n] = { x: 0, y: 0, uhr: Math.random() * 3, frei: 0 }; });
    this.netz.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.6); this.netz.frustumCulled = true; this.netz.boundingSphere = this.netz.geometry.boundingSphere;
  }
  // ---------- Beine: Fuß auf einen Punkt stellen, das Knie findet sich selbst ----------
  /** Hüfte aus der Ruhelage schieben und neigen */
  huefte(x, y, z, neig = 0) { const h = this.k.huefte; h.position.copy(h.userData.ruhe); h.position.x += x; h.position.y += y; h.position.z += z; this.d.huefte.x = neig; this.hy = y; this.hz = z; }
  /** Knöchelhöhe y, Abstand z nach vorn (beides im Raum der Figur), fuß = Neigung der Sohle */
  fuss(s, y, z, neig = 0) {
    const L1 = .4925, L2 = .4866, n = this.d.huefte.x, oy = .04 * Math.cos(n), oz = -.04 * Math.sin(n), ty = y - (1.10 + this.hy - oy), tz = z - (this.hz + oz), D = Math.min(L1 + L2 - .002, Math.max(.16, Math.hypot(ty, tz))), psi = Math.atan2(tz, -ty), al = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))), a1 = psi + al, kx = L1 * Math.sin(a1), ky = -L1 * Math.cos(a1), a2 = Math.atan2(D * Math.sin(psi) - kx, -(-D * Math.cos(psi) - ky)), b = -(a1 - .1017) , c = -(a2 + .1651);
    this.d['bein' + s].x = b - n; this.d['bein' + s].z = 0; this.d['wade' + s].x = c - b; this.d['fuss' + s].x = neig - c;
  }
  /** Gang aus dem Verfolger: Füße stehen fest auf dem Boden, solange sie tragen. g = { v, strecke, schritt, tief, kopf, jagt, fasst } */
  gehen(dt, g) {
    const d = this.d, q = this.lauf = this.lauf || { an: 0, r: 0, kopf: 0, fasst: 0 }, z = (n, soll, k) => { q[n] += (soll - q[n]) * (1 - Math.exp(-dt * k)); return q[n]; }, an = z('an', g.v > .05 ? 1 : 0, 9), r = z('r', Math.min(1, Math.max(0, (g.v - 1.9) / 1.3)), 6), fa = z('fasst', g.fasst > 0 ? 1 : 0, 9), zy = 2 * g.schritt, ph = g.strecke / zy, duty = .62 - .22 * r, weit = zy * duty * an, hin = Math.sin(ph * 2 * Math.PI), dop = Math.cos(ph * 4 * Math.PI);
    const ab = -(.035 + .075 * an + .05 * r) - .30 * g.tief + (.018 + .02 * r) * dop * an; this.huefte(.02 * hin * an, ab, -.03 * r, .05 * an + .20 * r + .10 * g.tief); d.huefte.y += -.13 * hin * an; d.huefte.z += .035 * hin * an;
    for (const [s, o] of [['L', 0], ['R', .5]]) {
      const p = (((ph + o) % 1) + 1) % 1; let y, zz, n; if (p < duty) { const t = p / duty; zz = weit * (.5 - t); const h = weich((t - .72) / .28); y = .10 + h * .055 * an; n = h * .55 * an - (1 - weich(t / .12)) * .22 * an; } else { const t = (p - duty) / (1 - duty); zz = weit * (-.5 + (t * t * (3 - 2 * t))); y = .10 + (Math.sin(t * Math.PI) * (.085 + .17 * r) + .055 * (1 - t)) * an; n = (.55 * (1 - weich(t / .55)) - .22 * weich((t - .6) / .4)) * an; }
      this.fuss(s, y, zz + (s === 'L' ? .03 : -.03) * (1 - an), n);
    }
    // Oberkörper: vorgebeugt, gegenläufig; rechts schleppt er das Rohr, links sucht die Hand
    d.bauch.x += .06 * an + .16 * r + .20 * g.tief; d.brust.x += .05 * an + .14 * r + .16 * g.tief; d.brust.y += .16 * hin * an; d.bauch.y += .07 * hin * an; d.hals.x -= .05 * an + .22 * r + .16 * g.tief; d.kopf.x -= .03 * an + .20 * r + .10 * g.tief; d.kopf.y += z('kopf', g.kopf, 8) * .72; d.hals.y += q.kopf * .28; d.kopf.z += .05 * hin * an + .12 * r * Math.sin(ph * 9);
    d.armR.x += .20 + .07 * hin * an + .16 * r; d.armR.z -= .10; d.elleR.x += .12 - .10 * r; d.handR.x += .10; for (let i = 0; i < 4; i++) d['fingerR' + i].x = -1.35 - .08 * i;
    d.armL.x += .30 * hin * an * (1 - r) - r * (1.15 + .12 * Math.sin(ph * 12.57)) - fa * 1.25; d.elleL.x -= .22 * an * (1 - r) + r * .55 + fa * .25; d.armL.z -= .10 * r; for (let i = 0; i < 4; i++) d['fingerL' + i].x -= r * (.25 + .25 * Math.sin(ph * 15 + i));
  }
  regen(name) { this.regung = { name, t: 0 }; this.letzte = name; this.beiTon && this.beiTon(REGUNGEN[name].ton); }
  /** ziel = Punkt in der Welt, den die Augen suchen. pose(d, t) kann alles überschreiben (Jumpscares) */
  bild(dt, ziel, pose) {
    const t = this.zeit += dt, d = this.d, k = this.k; for (const n in d) d[n].x = d[n].y = d[n].z = 0; k.huefte.position.copy(k.huefte.userData.ruhe); k.armL.position.copy(k.armL.userData.ruhe); k.armR.position.copy(k.armR.userData.ruhe);
    // Stehen: Atem, Gewicht verlagern, feines Zittern in den Kabeln
    const atem = Math.sin(t * 1.15), wieg = Math.sin(t * .37) + .5 * Math.sin(t * .61 + 1);
    d.bauch.x += .10 + atem * .012; d.brust.x += .13 - atem * .022; d.hals.x -= .10; d.kopf.x += -.02 + atem * .012 + .02 * Math.sin(t * .5);
    d.huefte.z += wieg * .012; d.bauch.z -= wieg * .020; d.brust.y += wieg * .018; d.kopf.z += .10 + wieg * .02; d.kopf.y += .05 * Math.sin(t * .23);
    d.armL.x += .06 + wieg * .02; d.armR.x += .02 - wieg * .02; d.armL.z += .03 + atem * .008; d.armR.z -= .05 + atem * .008; d.elleL.x -= .16 + atem * .01; d.elleR.x -= .30; d.kiefer.x += .05 + .025 * atem;
    for (const [s, x] of [['L', 1], ['R', -1]]) { d['bein' + s].z -= wieg * .012; for (let i = 0; i < 4; i++) d['finger' + s + i].x -= .10 + .10 * Math.sin(t * (.7 + i * .13) + i * 1.9 + x) + .5 * Math.max(0, Math.sin(t * .9 + i * .8 + x * 2) - .93) * 14 * .3; }
    const zit = Math.max(0, Math.sin(t * .83) - .86) * 5; d.kopf.y += zit * Math.sin(t * 61) * .02; d.handL.z += zit * Math.sin(t * 53) * .06;
    if (this.regung) { this.regung.t += dt; const r = REGUNGEN[this.regung.name]; if (this.regung.t > r.dauer || (this.gang && this.gang.v > .6)) { this.regung = null; this.naechste = 17 + Math.random() * 6; } else r.bild(d, this.regung.t); }
    else if (!pose && !(this.gang && this.gang.v > .1) && (this.naechste -= dt) <= 0) { const w = Object.keys(REGUNGEN).filter((n) => n !== this.letzte); this.regen(w[Math.random() * w.length | 0]); }
    this.glut.value = .85 + .15 * Math.sin(t * 2.3) - (Math.sin(t * 17) * Math.sin(t * 5.3) > .82 ? .6 : 0);
    const g = this.gang; if (g && !pose) this.gehen(dt, g);
    if (pose) pose(d, k);
    for (const n in d) if (!n.startsWith('auge')) k[n].rotation.set(d[n].x, d[n].y, d[n].z, 'YXZ');
    this.gruppe.updateMatrixWorld(true);
    // Augen: jedes blickt zum Ziel, springt ab und zu woanders hin
    if (ziel) this.blickZiel.lerp(ziel, 1 - Math.exp(-dt * 14));
    for (const n of this.augen) {
      const b = k[n], s = this.streu[n]; s.uhr -= dt; if (s.uhr <= 0) { s.frei = Math.random() < .3 ? 1 : 0; s.x = (Math.random() - .5) * (s.frei ? 1.1 : .12); s.y = (Math.random() - .5) * (s.frei ? .9 : .12); s.uhr = s.frei ? .25 + Math.random() * .6 : .8 + Math.random() * 3; }
      V.copy(this.blickZiel); b.parent.worldToLocal(V).sub(b.position).normalize(); V.x += s.x * (pose ? .2 : 1); V.y += s.y * (pose ? .2 : 1); const wmax = .72; V.normalize(); const w = Math.acos(Math.min(1, V.z)); if (w > wmax) { const l = Math.hypot(V.x, V.y) || 1, q = Math.sin(wmax) / l; V.set(V.x * q, V.y * q, Math.cos(wmax)); }
      Q.setFromUnitVectors(VORN, V); b.quaternion.slerp(Q, 1 - Math.exp(-dt * 26));
    }
  }
}
