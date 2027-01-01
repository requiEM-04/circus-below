// Der eigene Körper: rechte Hand (kommt nur zum Greifen ins Bild) und Beine beim Blick nach unten
import * as THREE from 'three';
import { gestalt } from './form.js?v=0.3.0';
import { formStoff, neueProbe } from './stoff.js?v=0.3.0';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), A = v3(), B = v3(), C = v3(), D = v3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion();
/** Drehung aus Fingerrichtung f und Handrücken b */
function lage(f, b, q = new THREE.Quaternion()) { A.copy(f).normalize(); C.copy(b).addScaledVector(A, -b.dot(A)).normalize(); B.crossVectors(A, C); return q.setFromRotationMatrix(M.makeBasis(B, A, C)); }
const weich = (x) => x * x * (3 - 2 * x);
const FINGER = ['zeige', 'mittel', 'ring', 'klein'];
// Fingerhaltung: [Grund, Mitte, Spitze] Beugung je Finger, dazu Daumen [x, y, z, Mitte]; s = Spreizen
export const H = {
  ruhe: { f: [[.22, .38, .24], [.32, .46, .30], [.42, .52, .34], [.50, .56, .36]], d: [-.15, -.25, 0, -.18], s: 0 },
  greif: { f: [[.10, .30, .2], [.06, .30, .2], [.08, .34, .2], [.14, .40, .24]], d: [.05, -.20, .10, -.05], s: .7 },
  faust: { f: [[1.02, 1.28, .70], [1.08, 1.32, .72], [1.12, 1.34, .74], [1.14, 1.32, .74]], d: [-.20, -1.05, -.35, -.55], s: 0 },
  halten: { f: [[.62, .86, .5], [.68, .92, .55], [.74, .98, .58], [.80, 1.0, .58]], d: [-.25, -1.0, -.15, -.35], s: 0 },
};
const WEG = { o: v3(.34, -.62, -.20), q: lage(v3(-.15, .55, -.8), v3(-.1, .8, .55)) };
// Einpacken: kurzer Schwung von rechts nach links, Handrücken zum Auge, am Ende taucht die Hand links unten weg. [Zeit, Ort, Fingerrichtung, Handrücken]
const SCHWUNG = [[0, v3(.36, -.34, -.34), v3(-.25, .35, -.9), v3(.15, .8, .55)], [.16, v3(.235, -.165, -.44), v3(-.45, .22, -.85), v3(.25, .75, .60)], [.32, v3(.055, -.150, -.43), v3(-.80, .12, -.60), v3(.30, .62, .72)], [.48, v3(-.10, -.215, -.36), v3(-.93, -.12, -.25), v3(.10, .55, .82)], [.66, v3(-.20, -.46, -.25), v3(-.85, -.5, .05), v3(-.2, .5, .84)]].map(([t, o, f, b]) => ({ t, o, q: lage(f, b) }));
export const PACKZEIT = .66, GREIFZEIT = .27;

export class Hand {
  constructor(form, kamera) {
    this.probe = neueProbe(); Object.assign(this, gestalt(form, formStoff(this.probe, { haut: true, mat: { transparent: true } }))); this.kamera = kamera; kamera.add(this.netz); this.netz.renderOrder = 10;
    this.netz.onBeforeRender = (r) => r.clearDepth(); // sticht nie durch Wände
    this.o = WEG.o.clone(); this.q = WEG.q.clone(); this.haltung = JSON.parse(JSON.stringify(H.ruhe)); this.griffZeit = 0; this.art = null; this.packt = null; this.t = 0; this.netz.visible = false;
    this.traeger = new THREE.Group(); this.traeger.position.set(-.004, .072, -.036); this.k.hand.add(this.traeger);
  }
  /** Weltpunkt und Ausrichtung, zu denen die Hand soll */
  hin(art, welt, finger, ruecken, haltung) { this.art = art; this.wo = { p: welt, f: finger, b: ruecken, h: haltung }; }
  los() { this.art = null; }
  packen() { this.packt = { t: 0 }; this.art = null; }
  bild(dt, s, w) {
    this.t += dt; let zh = H.ruhe, weich_ = 17;
    if (this.packt) {
      const t = this.packt.t += dt; let i = 0; while (i < SCHWUNG.length - 2 && t > SCHWUNG[i + 1].t) i++; const a = SCHWUNG[i], b = SCHWUNG[i + 1], c = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))), vor = SCHWUNG[i - 1] || a, nach = SCHWUNG[i + 2] || b;
      // runde Bahn durch die Stützpunkte
      for (const x of ['x', 'y', 'z']) { const p0 = vor.o[x], p1 = a.o[x], p2 = b.o[x], p3 = nach.o[x]; this.o[x] = .5 * (2 * p1 + (p2 - p0) * c + (2 * p0 - 5 * p1 + 4 * p2 - p3) * c * c + (3 * p1 - p0 - 3 * p2 + p3) * c * c * c); } this.q.copy(a.q).slerp(b.q, c);
      zh = t < GREIFZEIT - .07 ? H.greif : H.halten; weich_ = 24; this.netz.visible = t < PACKZEIT; if (t >= PACKZEIT) { this.packt = null; this.griffZeit = 0; }
    } else {
      this.griffZeit = Math.min(1, Math.max(0, this.griffZeit + (this.art ? dt / .20 : -dt / .24))); const g = weich(this.griffZeit); this.netz.visible = this.griffZeit > 0; D.copy(WEG.o); Q.copy(WEG.q);
      if (this.wo && g > 0) { // Weltlage in Kameralage umrechnen; der Arm bleibt so lang, wie ein Arm ist
        A.copy(this.wo.p); this.kamera.worldToLocal(A); const p = A.clone(); this.kamera.getWorldQuaternion(P).invert(); const f = this.wo.f.clone().applyQuaternion(P), b = this.wo.b.clone().applyQuaternion(P), q = lage(f, b); const l = p.length(); if (l > .66) p.multiplyScalar(.66 / l); p.addScaledVector(f.normalize(), -.080); D.lerp(p, g); Q.slerp(q, g); zh = this.art && this.griffZeit < .7 ? H.greif : H[this.wo.h];
        const takt = s.weg / s.schritt * Math.PI, st = Math.min(1, s.tempo / 2.2) * w; D.y -= Math.abs(Math.cos(takt)) * .006 * st;
      }
      this.o.copy(D); this.q.copy(Q);
    }
    if (!this.netz.visible) return;
    const kf = 1 - Math.exp(-dt * weich_), h = this.haltung; h.s += (zh.s - h.s) * kf;
    FINGER.forEach((n, i) => { for (let j = 0; j < 3; j++) { h.f[i][j] += (zh.f[i][j] - h.f[i][j]) * kf; this.k[n + j].rotation.x = -h.f[i][j]; } this.k[n + '0'].rotation.z = h.s * (.12 - i * .085); });
    for (let j = 0; j < 4; j++) h.d[j] += (zh.d[j] - h.d[j]) * kf; this.k.daumen0.rotation.set(h.d[0], h.d[1], h.d[2]); this.k.daumen1.rotation.x = h.d[3]; this.k.daumen2.rotation.x = h.d[3] * .9;
    // Unterarm zeigt zum Ellbogen, die Hand dreht sich im Handgelenk
    this.netz.position.copy(this.o); C.set(.30, -.46, .06); if (this.packt) C.x += Math.min(0, this.o.x) * .6; C.subVectors(this.o, C).normalize(); lage(C.clone(), v3(-.1, .6, .8), P); this.k.arm.quaternion.copy(P); this.k.hand.quaternion.copy(P.invert().multiply(this.q)); this.k.ellbogen.position.y = -.25 - Math.max(0, this.o.length() - .36); // Ärmel reicht immer bis aus dem Bild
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
