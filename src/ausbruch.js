// Was man zum Entkommen braucht: Haustür mit vier Sperren, Truhe, Safe, Sicherungskasten, Wäscheschacht. Fünf Verteilungen aus plan.saat.
import * as THREE from 'three';
import { gestalt } from './form.js?v=0.2.0';
import { formStoff, neueProbe } from './stoff.js?v=0.2.0';
const V = (x, y, z) => new THREE.Vector3(x, y, z), w = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const NAMEN = { hausschluessel: 'Haustürschlüssel', truhenschluessel: 'Kleiner Schlüssel', brecheisen: 'Brecheisen', bolzenschneider: 'Bolzenschneider', sicherung: 'Sicherung', zettel: 'Zettel' };
export const FORMEN = ['truhe', 'safe', 'kette', 'riegel', 'brett'];
export class Ausbruch {
  /** melden(art, daten): ton, hinweis, laerm, zahlen, raus, schacht, strom */
  constructor(szene, formen, plan, melden) {
    this.szene = szene; this.plan = plan; this.melden = melden; this.teile = []; const H = plan.hoch, G = plan.geraete, r = (o) => o * Math.PI / 2, netz = (art, x, y, z, gier) => { const p = neueProbe(), g = gestalt(formen[art], formStoff(p)); g.netz.position.set(x, y, z); g.netz.rotation.order = 'YXZ'; g.netz.rotation.y = gier; g.netz.frustumCulled = true; g.netz.boundingSphere = new THREE.Sphere(V(0, .3, 0), .9); szene.add(g.netz); const t = { ...g, probe: p, t: 0, ort: V(x, y, z), vor: V(Math.sin(gier), 0, Math.cos(gier)), y, start: g.netz.position.clone(), gier }; this.teile.push(t); return t; };
    const T = G.haustuer, zT = T.z - .055; this.truhe = netz('truhe', G.truhe.x, G.truhe.e * H, G.truhe.z, r(2)); this.safe = netz('safe', G.safe.x, G.safe.e * H, G.safe.z, r(3)); this.bretter = [netz('brett', T.x + .02, .78, zT - .10, Math.PI), netz('brett', T.x - .03, 1.62, zT - .10, Math.PI)]; this.kette = netz('kette', T.x, 1.24, zT - .115, Math.PI); this.riegel = netz('riegel', T.x + .36, 1.44, zT, Math.PI); // Riegelkasten sitzt am Blatt, der Bolzen greift in die Zarge
    const S = G.sicherungskasten; this.kasten = { ort: V(S.x + .02, S.e * H + 1.5, S.z) }; this.sicherNetz = null; this.schacht = { ort: V(G.schacht.x, G.schacht.e * H + 1.0, G.schacht.z + .36) };
  }
  neu(saat) {
    this.saat = this.plan.saat[saat]; this.nr = saat; this.code = Array.from({ length: 4 }, () => Math.random() * 10 | 0).join(''); this.stand = { schloss: false, brett0: false, brett1: false, kette: false, riegel: false, truhe: false, safe: false }; for (const t of this.teile) { t.t = 0; t.an = false; t.netz.visible = true; t.netz.position.copy(t.start); t.netz.rotation.set(0, t.gier, 0); t.fall = null; for (const k of Object.values(t.k)) { k.rotation.set(0, 0, 0); k.position.copy(k.userData.ruhe); } } this.bretter[0].netz.rotation.z = .07; this.bretter[1].netz.rotation.z = -.10; this.licht(false);
  }
  licht(gruen) { const a = this.riegel.netz.geometry.attributes, b = a.skinIndex, i0 = Object.keys(this.riegel.k).indexOf('led'); for (let i = 0; i < b.count; i++) if (b.getX(i) === i0) { a.color.setXYZ(i, gruen ? .1 : .95, gruen ? .95 : .12, .1); } a.color.needsUpdate = true; }
  /** Ort eines Dings: { e, x, y, z } über dem Boden; in = Behälter */
  ortVon(art) { const o = this.saat[art], H = this.plan.hoch; if (o === 'truhe') return { in: 'truhe', e: 1, x: this.truhe.ort.x + .05, y: H + .035, z: this.truhe.ort.z }; if (o === 'safe') return { in: 'safe', e: 0, x: this.safe.ort.x - .10, y: .365, z: this.safe.ort.z }; const [e, x, y, z] = this.plan.orte[o]; return { e, x, y: e * H + y, z }; }
  zu(behaelter) { return behaelter && !this.stand[behaelter]; }
  /** Was kann man hier tun? Liste { id, ort, r, text, braucht, dauer, laut } */
  geraete(hat) {
    const s = this.stand, l = [], T = this.plan.geraete.haustuer, y = (h) => V(T.x, h, T.z - .1), tu = (id, ort, r, text, braucht, dauer, laut) => l.push({ id, ort, r, text, braucht, dauer, laut, geht: !braucht || hat(braucht) });
    if (!s.truhe) tu('truhe', this.truhe.ort.clone().add(V(0, .34, -.25)), .34, 'Aufschließen', 'truhenschluessel', 1.1, 3); if (!s.safe) tu('safe', this.safe.ort.clone().add(V(-.3, .42, 0)), .30, 'Zahlenschloss', null, 0, 0); if (!s.riegel) tu('riegel', this.kasten.ort, .30, 'Einsetzen', 'sicherung', 1.2, 2);
    s.brett0 || tu('brett0', y(.78), .22, 'Aufhebeln', 'brecheisen', 2.4, 10); s.brett1 || tu('brett1', y(1.62), .20, 'Aufhebeln', 'brecheisen', 2.4, 10); s.kette || tu('kette', y(1.18), .17, 'Durchkneifen', 'bolzenschneider', 2.0, 9); if (!s.schloss) tu('schloss', V(T.x - .42, 1.05, T.z - .1), .15, 'Aufschließen', 'hausschluessel', 1.3, 3);
    if (!s.riegel) tu('riegelkasten', this.riegel.ort.clone().add(V(-.03, 0, -.05)), .12, 'Ansehen', null, 0, 0); if (s.brett0 && s.brett1 && s.kette && s.schloss && s.riegel) tu('raus', y(1.1), .5, 'Raus hier', null, .5, 0); tu('schacht', this.schacht.ort, .34, 'Reinspringen', null, .9, 0); return l;
  }
  /** Handlung ist fertig */
  tun(id) {
    const s = this.stand, M = this.melden; if (id === 'truhe') { s.truhe = true; this.truhe.an = true; M('ton', ['deckel', this.truhe.ort]); }
    if (id === 'safe') M('zahlen'); if (id === 'riegel') { s.riegel = true; this.riegel.an = true; this.licht(true); M('ton', ['strom', this.kasten.ort]); M('strom'); M('hinweis', 'Der Riegel an der Haustür hat wieder Strom und ist aufgesprungen.'); }
    if (id === 'riegelkasten') M('hinweis', 'Ein elektrischer Riegel. Ohne Strom bleibt er zu: Im Heizungskeller fehlt eine Sicherung.');
    if (id === 'brett0' || id === 'brett1') { s[id] = true; const b = this.bretter[+id[5]]; b.fall = { v: 0, d: (Math.random() - .5) * 2 }; M('ton', ['bruch', b.ort]); } if (id === 'kette') { s.kette = true; this.kette.fall = { v: 0, d: 0 }; M('ton', ['metall', this.kette.ort]); } if (id === 'schloss') { s.schloss = true; M('ton', ['klinke', this.kette.ort]); } if (id === 'raus') M('raus'); if (id === 'schacht') M('schacht');
  }
  probiere(code) { if (code !== this.code) return false; this.stand.safe = true; this.safe.an = true; this.melden('ton', ['metall', this.safe.ort]); return true; }
  offen() { const s = this.stand; return [['Schlüssel', s.schloss], ['Bretter', s.brett0 && s.brett1], ['Kette', s.kette], ['Riegel', s.riegel]]; }
  bild(dt, proben, stark) {
    for (const t of this.teile) {
      if (t.an && t.t < 1) { t.t = Math.min(1, t.t + dt / (t === this.riegel ? .4 : 1.2)); const e = w(t.t); if (t === this.truhe) t.k.deckel.rotation.x = -1.75 * e; if (t === this.safe) { t.k.griff.rotation.z = -1.2 * w(t.t * 3); t.k.rad.rotation.z = 2 * w(t.t * 2); t.k.tuer.rotation.y = -1.9 * w((t.t - .25) / .75); } if (t === this.riegel) t.k.bolzen.position.x = t.k.bolzen.userData.ruhe.x - .055 * e; }
      if (t.fall) { const n = t.netz, f = t.fall, tief = .03; f.v += 9 * dt; n.position.y -= f.v * dt; n.position.z -= dt * .5; n.rotation.z += f.d * dt; n.rotation.x += dt * 2.4; if (n.position.y < tief) { n.position.y = tief; n.rotation.x = -Math.PI / 2; t.fall = null; this.melden('ton', [t === this.kette ? 'metall' : 'anschlag', n.position]); } }
      const p = t.netz.position; proben.setzen(t.probe, p.x + t.vor.x * .45, p.y + .5, p.z + t.vor.z * .45, 1, stark(p));
    }
  }
}
