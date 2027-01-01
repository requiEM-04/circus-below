// Nachspiel nach jedem Jumpscare: man liegt am Boden und sieht, was er mitgenommen hat
import * as THREE from 'three';
import { gestalt } from './form.js?v=0.2.0';
import { formStoff } from './stoff.js?v=0.2.0';
import { Lache } from './blut.js?v=0.2.0';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), w = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const NACH = { dauer: 6.2, biss: 5.05 };
export class Nachspiel {
  constructor(szene, fHand, fStumpf, fGewebe, litze) {
    this.probe = litze.probe; const nass = { mat: {} }; this.arm = gestalt(fHand, formStoff(this.probe, { haut: true, fleck: true, mat: {} })); this.stumpf = gestalt(fStumpf, formStoff(this.probe, { nass: true })); this.gruppe = new THREE.Group(); this.gruppe.add(this.arm.netz, this.stumpf.netz); szene.add(this.gruppe);
    this.arm.k.ellbogen.scale.setScalar(.001); this.stumpf.netz.position.set(0, -.262, 0); this.stumpf.netz.scale.setScalar(1.12);
    this.gewebe = gestalt(fGewebe, formStoff(this.probe, { nass: true })); litze.k.kiefer.add(this.gewebe.netz); this.gewebe.netz.position.set(0, .052, .100); this.lache = new Lache(this.probe); szene.add(this.lache.netz); this.litze = litze; this.weg();
  }
  weg() { this.gruppe.visible = this.gewebe.netz.visible = this.lache.netz.visible = false; this.litze.blut.value = 0; this.an = false; }
  /** x, z = Ort des Spielers, y = Boden, soll = Blickrichtung zur Figur */
  start(x, y, z, soll, lampe) {
    this.an = true; this.o = V(x, y, z); this.soll = soll; this.f = V(-Math.sin(soll), 0, -Math.cos(soll)); this.q = V(Math.cos(soll), 0, -Math.sin(soll)); this.gruppe.visible = this.gewebe.netz.visible = true; this.litze.blut.value = 1;
    const m = this.o.clone().addScaledVector(this.f, .46).addScaledVector(this.q, -.12); this.lache.legen(m.x, y, m.z, .80); this.lache.u.lp.value.copy(lampe);
    // Der Arm liegt quer vor den Augen, Stumpf näher, Handrücken oben
    const a = this.f.clone().multiplyScalar(.50).addScaledVector(this.q, .86).normalize(), h = V(0, 1, 0), b = V().crossVectors(a, h); this.gruppe.position.copy(this.o).addScaledVector(this.f, .56).addScaledVector(this.q, .02); this.gruppe.position.y = y + .040; this.gruppe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(b, a, h));
  }
  /** t = Sekunden seit Beginn. Stellt Figur und Kamera */
  bild(dt, t, kamera, wackeln) {
    const l = this.litze, k = l.k, biss = w((t - NACH.biss + .16) / .2), vor = w((t - 3.7) / 1.1), z = Math.max(0, 1 - t / 3.2), zuck = z * Math.max(0, Math.sin(t * 5.1)) ** 8; this.lache.bild(dt, .10 + .90 * (1 - Math.exp(-t * .55)));
    ['zeige', 'mittel', 'ring', 'klein'].forEach((n, i) => { for (let j = 0; j < 3; j++) this.arm.k[n + j].rotation.x = -[.24, .42, .28][j] * (1 + i * .18) - zuck * (.5 + .3 * Math.sin(i * 2)) * .8; }); this.arm.k.daumen0.rotation.set(-.1, -.35 - zuck * .3, 0); this.arm.k.daumen1.rotation.x = -.25; this.arm.k.hand.rotation.x = .10 + zuck * .12;
    const g = l.gruppe; g.rotation.y = this.soll; g.position.copy(this.o).addScaledVector(this.f, 1.42 - .42 * vor - .10 * biss).addScaledVector(this.q, .06);
    l.bild(dt, kamera.position, (d) => {
      const kau = t < 3.7 ? Math.sin(t * 8.5) * .5 + .5 : .2, tief = .50 - .10 * vor, lehn = .62 + .42 * vor + .1 * biss; l.huefte(0, tief - 1.10, -.06, lehn * .35); d.bauch.x = lehn * .45; d.brust.x = lehn * .55; d.hals.x = -.25 - .35 * lehn; d.kopf.x = -.12 - .55 * lehn + .05 * Math.sin(t * 4.2) + .12 * biss; d.kopf.z = .34 * Math.sin(t * .9) * (1 - vor) + .30 * vor; d.kopf.y = .10 * Math.sin(t * 1.7) * (1 - vor); d.hals.z = d.hals.y = 0; d.bauch.z = 0;
      d.kiefer.x = t < 3.7 ? .10 + kau * .20 : .16 + .42 * vor * (1 - biss); l.fuss('L', .10, .06, .20); l.fuss('R', .10, -.20, .55);
      const ab = lehn * 1.35; for (const [n, x] of [['L', 1], ['R', -1]]) { d['arm' + n].x = -ab - .30 - .20 * vor + .03 * Math.sin(t * 3 + x); d['arm' + n].z = .14 * x; d['elle' + n].x = -.35 - .25 * vor; d['hand' + n].x = .5; for (let i = 0; i < 4; i++) { d['finger' + n + i].x = -.2 - .2 * Math.sin(t * 2.1 + i); } }
    });
    const fe = this.gewebe; fe.k.ende.rotation.set(-.25 + .22 * Math.sin(t * 8.5 + 1), 0, .25 * Math.sin(t * 5)); fe.netz.rotation.set(.1, 0, .06 * Math.sin(t * 6)); g.updateMatrixWorld(true);
    // Kopf liegt auf der Seite, hebt sich kurz, sackt zurück
    const heb = .03 * Math.sin(Math.min(1, t / 2.4) * Math.PI), p = kamera.position; p.copy(this.o).addScaledVector(this.q, -.02); p.y += .135 + heb - .01 * Math.sin(t * 2.6); kamera.rotation.set(.20 + .14 * vor + heb * 1.2, this.soll + .02 * Math.sin(t * .8), (1.16 - heb * 3) * (wackeln ? 1 : .5) + .012 * Math.sin(t * 2.6));
    if (t > 3.9) { // Gesicht kommt über einen
      const G = V(0, .05, .16); k.kopf.localToWorld(G); const ziel = p.clone().addScaledVector(this.f, .30 - .15 * biss); ziel.y += .11; const s = w((t - 4.3) / .75); g.position.addScaledVector(ziel.sub(G), s); g.updateMatrixWorld(true); }
  }
}
