// Der eigene Körper: rechte Hand (immer im Bild, greift an Türen und Dinge) und Beine beim Blick nach unten
import * as THREE from 'three';
import { gestalt } from './form.js?v=0.1.0';
import { formStoff, neueProbe } from './stoff.js?v=0.1.0';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), A = v3(), B = v3(), C = v3(), D = v3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion();
/** Drehung aus Fingerrichtung f und Handrücken b */
function lage(f, b, q = new THREE.Quaternion()) { A.copy(f).normalize(); C.copy(b).addScaledVector(A, -b.dot(A)).normalize(); B.crossVectors(A, C); return q.setFromRotationMatrix(M.makeBasis(B, A, C)); }
const weich = (x) => x * x * (3 - 2 * x);
const FINGER = ['zeige', 'mittel', 'ring', 'klein'];
// Fingerhaltung: [Grund, Mitte, Spitze] Beugung je Finger, dazu Daumen [x, y, Mitte]
const H = {
  ruhe: { f: [[.22, .38, .24], [.32, .46, .30], [.42, .52, .34], [.50, .56, .36]], d: [-.15, .15, -.18], s: 0 },
  greif: { f: [[-.12, .22, .15], [-.10, .24, .15], [-.08, .26, .16], [-.06, .30, .18]], d: [.12, -.18, 0], s: .7 },
  faust: { f: [[.62, 1.12, .62], [.66, 1.16, .64], [.70, 1.18, .66], [.72, 1.18, .66]], d: [-.55, .45, -.45], s: 0 },
  halten: { f: [[.55, .92, .5], [.62, 1.0, .55], [.70, 1.06, .58], [.76, 1.08, .58]], d: [-.62, .38, -.35], s: 0 },
  boden: { f: [[-.05, .12, .06], [-.05, .12, .06], [-.05, .12, .06], [-.05, .14, .08]], d: [.08, -.15, 0], s: .9 },
};
const RUHE = { o: v3(.165, -.185, -.33), q: lage(v3(-.24, .30, -1), v3(-.10, 1, .42)) }, HALT = { o: v3(.150, -.170, -.35), q: lage(v3(-.62, .62, -.55), v3(.62, .40, .62)) }, BODEN = { o: v3(.17, -.385, -.62), q: lage(v3(-.10, .02, -1), v3(0, 1, .10)) };

export class Hand {
  constructor(form, kamera) {
    this.probe = neueProbe(); Object.assign(this, gestalt(form, formStoff(this.probe, { mat: { transparent: true } }))); this.kamera = kamera; kamera.add(this.netz); this.netz.renderOrder = 10; this.frei = true;
    this.netz.onBeforeRender = (r) => { if (this.frei) r.clearDepth(); }; // sticht nie durch Wände; beim Greifen gilt die echte Tiefe
    this.o = RUHE.o.clone(); this.q = RUHE.q.clone(); this.haltung = JSON.parse(JSON.stringify(H.ruhe)); this.griffZeit = 0; this.art = null; this.ding = null; this.t = 0;
    this.traeger = new THREE.Group(); this.k.hand.add(this.traeger);
  }
  /** Weltpunkt und Ausrichtung, zu denen die Hand soll. art: 'tuer' | 'ding' */
  hin(art, welt, finger, ruecken, haltung) { this.art = art; this.wo = { p: welt, f: finger, b: ruecken, h: haltung }; }
  los() { this.art = null; }
  bild(dt, s, w) {
    this.t += dt; const an = this.art ? 1 : 0; this.griffZeit = Math.min(1, Math.max(0, this.griffZeit + (an ? dt / .17 : -dt / .24))); const g = weich(this.griffZeit), kr = weich(s.tief);
    // Ruhelage: Atem, Schrittpendel, Trägheit beim Umsehen
    const takt = s.weg / s.schritt * Math.PI, st = Math.min(1, s.tempo / 2.2) * (s.rennt ? 1.9 : 1) * w; const basis = this.ding ? HALT : RUHE; D.copy(basis.o); Q.copy(basis.q);
    D.x += Math.sin(takt) * .010 * st; D.y += -Math.abs(Math.cos(takt)) * .010 * st + Math.sin(this.t * 1.3) * .0025; if (s.rennt) { D.z += .03 + Math.sin(takt) * .035; D.y += .015; D.x -= .02; }
    this.zx = (this.zx || 0) + (Math.max(-.035, Math.min(.035, (s.dGier || 0) * .5)) - (this.zx || 0)) * Math.min(1, dt * 9); this.zy = (this.zy || 0) + (Math.max(-.03, Math.min(.03, -(s.dNick || 0) * .5)) - (this.zy || 0)) * Math.min(1, dt * 9); D.x += this.zx; D.y += this.zy;
    if (kr > 0 && !this.ding) { const c = s.weg / s.schritt * Math.PI, heb = Math.max(0, Math.sin(c)) * Math.min(1, s.tempo * 2); C.copy(BODEN.o); C.z += -.05 - Math.cos(c) * .085 * Math.min(1, s.tempo * 2); C.y += heb * .055; D.lerp(C, kr); Q.slerp(BODEN.q, kr); }
    let ziel = this.ding ? H.halten : H.ruhe, zh = kr > .5 && !this.ding ? H.boden : ziel;
    if (this.wo && g > 0) { // Weltlage in Kameralage umrechnen
      A.copy(this.wo.p); this.kamera.worldToLocal(A); const p = A.clone(); this.kamera.getWorldQuaternion(P).invert(); const f = this.wo.f.clone().applyQuaternion(P), b = this.wo.b.clone().applyQuaternion(P), q = lage(f, b); p.addScaledVector(f.normalize(), -.088); D.lerp(p, g); Q.slerp(q, g);
      if (an) zh = this.griffZeit > .72 ? H[this.wo.h] : H.greif;
    }
    const k = this.griffZeit > 0 ? 1 : 1 - Math.exp(-dt * 16); this.o.lerp(D, k); this.q.slerp(Q, k); this.frei = !(this.art === 'tuer' && g > .8) && !this.imWeg;
    const kf = 1 - Math.exp(-dt * 17), h = this.haltung; h.s += (zh.s - h.s) * kf;
    FINGER.forEach((n, i) => { for (let j = 0; j < 3; j++) { h.f[i][j] += (zh.f[i][j] - h.f[i][j]) * kf; this.k[n + j].rotation.x = -h.f[i][j] - (an ? 0 : Math.sin(this.t * (.8 + i * .17) + i * 2) * .025); } this.k[n + 0].rotation.z = h.s * (.12 - i * .085); });
    for (let j = 0; j < 3; j++) h.d[j] += (zh.d[j] - h.d[j]) * kf; this.k.daumen0.rotation.set(h.d[0], h.d[1], 0); this.k.daumen1.rotation.x = h.d[2]; this.k.daumen2.rotation.x = h.d[2] * .9;
    // Unterarm zeigt zum Ellbogen, die Hand dreht sich im Handgelenk
    this.netz.position.copy(this.o); C.set(.27 + .03 * g, -.47 + .03 * g, .10 + .22 * g).lerp(A.set(.33, -.30, -.05), kr); C.subVectors(this.o, C).normalize(); lage(C.clone(), v3(-.1, .6, .8), P); this.k.arm.quaternion.copy(P); this.k.hand.quaternion.copy(P.invert().multiply(this.q)); this.k.ellbogen.position.y = -.25 - Math.max(0, this.o.length() - .36); // Ärmel reicht immer bis aus dem Bild
  }
}

export class Beine {
  constructor(form) { this.probe = neueProbe(); Object.assign(this, gestalt(form, formStoff(this.probe))); this.gruppe = new THREE.Group(); this.gruppe.add(this.netz); this.dreh = 0; }
  bild(dt, s, y) {
    const st = Math.min(1, s.tempo / 2), c = s.weg / s.schritt * Math.PI, rueck = (s.vx * -Math.sin(s.gier) + s.vz * -Math.cos(s.gier)) < -.2 ? -1 : 1, seit = s.vx * Math.cos(s.gier) - s.vz * Math.sin(s.gier), vor = Math.abs(s.vx * Math.sin(s.gier) + s.vz * Math.cos(s.gier));
    const will = s.tempo > .3 ? -Math.max(-.7, Math.min(.7, Math.atan2(seit, Math.max(.3, vor)))) * rueck : 0; this.dreh += (will - this.dreh) * Math.min(1, dt * 7);
    const weite = (s.rennt ? .72 : .44) * st; let tiefst = 0; const k = this.k;
    for (const [n, ph] of [['L', 0], ['R', Math.PI]]) {
      const a = Math.sin(c * rueck + ph) * weite + (s.rennt ? .15 : 0) * st, heb = Math.max(0, Math.cos(c * rueck + ph)), b = -(.05 + heb * (s.rennt ? 1.25 : .72) * st); k['schenkel' + n].rotation.x = a; k['wade' + n].rotation.x = b; k['fuss' + n].rotation.x = -(a + b) * .75 + (a < 0 ? a * .35 : 0);
      tiefst = Math.max(tiefst, .43 * Math.cos(a) + .40 * Math.cos(a + b));
    }
    k.becken.rotation.set(s.rennt ? -.08 : 0, Math.sin(c) * .05 * st, 0); const kr = weich(s.tief), g = this.gruppe; g.position.set(s.x, y + (.83 - tiefst) * -1, s.z); g.rotation.set(0, s.gier + this.dreh * (1 - kr), 0);
    // Oberkörper hinter die Augen; beim Kriechen liegt der Körper nach hinten
    const lehn = weich(Math.max(0, Math.min(1, (-s.nick - .35) / .7))) * .24 * (1 - kr); this.netz.rotation.x = -kr * 1.35 + lehn; this.netz.position.set(0, -kr * .62 + .9 * (1 - Math.cos(lehn)), .20 + kr * 1.0); if (kr > .5) { k.schenkelL.rotation.x = .3 + .35 * Math.sin(c); k.schenkelR.rotation.x = .3 - .35 * Math.sin(c); k.wadeL.rotation.x = k.wadeR.rotation.x = -.7; } this.gruppe.visible = kr < .97;
  }
}
