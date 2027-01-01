// Circus Below: Ablauf, Welt, Greifen, Verfolgung, Jumpscare, Ausbruch
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLICK, Proben, tuerStoff, formStoff, neueProbe } from './stoff.js?v=0.3.0';
import { datei, formLesen, gestalt } from './form.js?v=0.3.0';
import { Haus } from './haus.js?v=0.3.0';
import { Raum } from './raum.js?v=0.3.0';
import { Wege } from './wege.js?v=0.3.0';
import { Tuer, TUER } from './tuer.js?v=0.3.0';
import { Spieler } from './spieler.js?v=0.3.0';
import { Hand, Beine, GREIFZEIT, PACKZEIT } from './koerper.js?v=0.3.0';
import { Litze } from './litze.js?v=0.3.0';
import { Jaeger, STUFEN, TEMPO } from './jaeger.js?v=0.3.0';
import { Ausbruch, NAMEN, FORMEN } from './ausbruch.js?v=0.3.0';
import { waehlen } from './jumpscares.js?v=0.3.0';
import { ein, eingabeStarten, bildEnde, leeren, greifZeigen, mass } from './eingabe.js?v=0.3.0';
import { E, speichern, wackel } from './einstellungen.js?v=0.3.0';
import { BlutLinse } from './blut.js?v=0.3.0';
import { Nachspiel, NACH } from './ende.js?v=0.3.0';
import { Ton } from './ton.js?v=0.3.0';

const $ = (id) => document.getElementById(id), DEG = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), klemm = (x, a, b) => Math.min(b, Math.max(a, x)), winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const spiel = window.__cb = { zustand: 'laden', zeit: 0 }, ton = spiel.ton = new Ton(), HOCH = 3, ETAGE = (y) => klemm(Math.floor((y + .15) / HOCH), -1, 1);
let renderer, szene, kamera, spieler, raum, wege, tueren, hand, beine, litze, jaeger, haus, ausbruch, proben, stange, funken, dinge = [], lampe, leuchte, ziel = null, griffTuer = null, nimmt = null, arbeit = null, schreck = null, ruettel = 0, neigung = 0, schrittHub = 0, hinweisUhr = 0, hinweise = new Set(), linse, nach, tasche = [null, null, null], knarrWeg = 0, tropfUhr = 4, atemUhr = 3, jagdLaut = 0, lauf = null, ausgang = 0;
const leinwand = $('leinwand'), DINGE = Object.keys(NAMEN);

async function bauen() {
  renderer = spiel.renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 2.3; renderer.info.autoReset = true;
  szene = spiel.szene = new THREE.Scene(); szene.background = new THREE.Color(0x020203); kamera = spiel.kamera = new THREE.PerspectiveCamera(60, 2, .03, 40); kamera.rotation.order = 'YXZ'; szene.add(kamera); lampe = new THREE.PointLight(0xfff0dd, .16, 4, 1.6); lampe.position.set(.05, .06, .05); kamera.add(lampe);
  leuchte = new THREE.SpotLight(0xfff0d4, 0, 15, .50, .75, 1.5); leuchte.position.set(.16, -.14, .05); leuchte.target.position.set(.02, -.02, -4); kamera.add(leuchte, leuchte.target);
  let n_ = 0; const fort = (p) => p.then((x) => { $('ladebalken').style.transform = `scaleX(${Math.min(1, ++n_ / 54)})`; return x; }), hole = (n, art) => fort(datei(n, art)), form = (n) => hole(n + '.form', 'arrayBuffer').then(formLesen);
  const [plan, licht, pb] = await Promise.all([hole('plan.json', 'json'), hole('licht.json', 'json'), hole('proben.bin', 'arrayBuffer')]); spiel.plan = plan; proben = new Proben(new Float32Array(pb), licht); haus = spiel.haus = new Haus(szene);
  const namen = ['hand', 'beine', 'litze', 'griff', 'stumpf', 'gewebe', 'stange', ...DINGE, ...FORMEN], F = {}; await Promise.all([haus.laden(hole, plan, licht, renderer), ...namen.map(async (n) => { F[n] = await form(n); })]);
  raum = spiel.raum = new Raum(plan); wege = spiel.wege = new Wege(raum); tueren = spiel.tueren = plan.durchgaenge.filter((d) => d.art === 'tuer').map((d) => tuerBauen(new Tuer(d), d, F.griff));
  spieler = spiel.spieler = new Spieler(raum, tueren); hand = spiel.hand = new Hand(F.hand, kamera); beine = spiel.beine = new Beine(F.beine); szene.add(beine.gruppe); litze = spiel.litze = new Litze(F.litze); szene.add(litze.gruppe); litze.beiTon = (n) => { ton.spielen(n, { ort: vonIhm(), laut: .9 }); if (Math.random() < .5) ton.spielen('schelle', { ort: vonIhm(), laut: .5 }); };
  stange = gestalt(F.stange, formStoff(litze.probe)).netz; szene.add(stange); funken = funkenBauen(); jaeger = spiel.jaeger = new Jaeger(raum, wege, tueren, jaegerMeldet); litze.gang = { v: 0, strecke: 0, schritt: .7, tief: 0, kopf: 0, fasst: 0 };
  for (const art of DINGE) { const p = neueProbe(), g = gestalt(F[art], formStoff(p)).netz, box = new THREE.Box3().setFromBufferAttribute(g.geometry.attributes.position); szene.add(g); dinge.push({ art, netz: g, probe: p, vy: 0, unten: -box.min.y, mitte: box.getCenter(V()).y, fest: true, gier: Math.random() * 6 }); }
  ausbruch = spiel.ausbruch = new Ausbruch(szene, F, plan, ausbruchMeldet); linse = spiel.linse = new BlutLinse(); szene.add(linse.netz); nach = spiel.nach = new Nachspiel(szene, F.hand, F.stumpf, F.gewebe, litze); bilderMachen(Object.fromEntries(DINGE.map((a) => [a, F[a]])));
  ton.verdeckt = (o) => { const k = ton.ohr, e = ETAGE(o.y ?? k.y), a = { e: ETAGE(k.y - 1.2), x: k.x, y: k.y, z: k.z }; return !raum.frei(a, { e, x: o.x, y: (o.y ?? k.y) + 1, z: o.z }); };
  spiel.dinge = dinge; neuerLauf(); groesse();
  // alles einmal zeichnen lassen, damit der erste Blick nicht hängt
  const alt = []; szene.traverse((o) => { alt.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); leuchte.intensity = 1; renderer.setRenderTarget(null); renderer.render(szene, kamera); leuchte.intensity = 0; for (const [o, v, f] of alt) { o.visible = v; o.frustumCulled = f; } bild(1 / 60);
}

const LACK = { [-1]: [.25, .27, .24], 0: [.30, .20, .13], 1: [.52, .48, .39] };
/** Brett mit Maserung der Länge nach, Kanten leicht gebrochen */
function brettForm(w, h, d, x, y, z, quer) {
  const f = .004, g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = Math.random() * 3, N = V();
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], m = [w / 2, h / 2, d / 2], nn = [n.getX(i), n.getY(i), n.getZ(i)]; for (let k = 0; k < 3; k++) q[k] = Math.abs(q[k]) > m[k] - 1e-6 ? q[k] : Math.sign(q[k]) * (m[k] - f); const r = [0, 1, 2].filter((k) => Math.abs(q[k]) > m[k] - 1e-6); if (r.length > 1) for (const k of r) { if (Math.abs(nn[k]) < .5) { nn[k] = Math.sign(q[k]) * .9; } } N.set(...nn).normalize(); n.setXYZ(i, N.x, N.y, N.z); p.setXYZ(i, q[0] + x, q[1] + y, q[2] + z); const t = Math.abs(g.attributes.normal.getZ(i)) > .5 ? q[0] : q[2] + q[0]; uv.setXY(i, (quer ? q[0] : q[1]) + o, (quer ? q[1] : t) + o * .7); }
  return g;
}
function tuerBauen(t, d_, fGriff) {
  const g = new THREE.Group(), p = neueProbe(), b = t.breite, d = TUER.dicke, h = t.hoehe - .02, l = [], teil = (w, hh, dd, x, y, q = false, z = 0) => l.push(brettForm(w, hh, dd, x, y, z, q));
  // Rahmen mit Füllungen und Zierleisten, lokal: Band im Ursprung, Kante bei +x
  const rb = .125, x0 = .005 + rb, x1 = b - rb; teil(rb, h, d, .005 + rb / 2, h / 2 + .01); teil(rb, h, d, b - rb / 2, h / 2 + .01); const R = [[.01, .22], [.86, 1.02], [h - .11, h + .01]]; for (const [a, c] of R) teil(x1 - x0, c - a, d, (x0 + x1) / 2, (a + c) / 2, true);
  for (const [a, c] of [[.22, .86], [1.02, h - .11]]) { teil(x1 - x0, c - a, d * .36, (x0 + x1) / 2, (a + c) / 2); teil(x1 - x0 - .13, c - a - .13, d * .62, (x0 + x1) / 2, (a + c) / 2); for (const s of [1, -1]) { const z = s * d * .31; teil(.016, c - a, .012, x0 + .008, (a + c) / 2, false, z); teil(.016, c - a, .012, x1 - .008, (a + c) / 2, false, z); teil(x1 - x0 - .03, .016, .012, (x0 + x1) / 2, a + .008, true, z); teil(x1 - x0 - .03, .016, .012, (x0 + x1) / 2, c - .008, true, z); } }
  const m = new THREE.Mesh(mergeGeometries(l), tuerStoff(p, haus.tex.holzd, LACK[t.e])); g.add(m);
  t.drueck = [1, -1].map((s) => { const n = gestalt(fGriff, formStoff(p)).netz, r = new THREE.Group(); n.frustumCulled = false; r.add(n); r.position.set(b - .075, 1.12, s * d / 2); if (s < 0) { n.scale.z = -1; n.material.side = THREE.DoubleSide; } g.add(r); return r; });
  g.position.set(t.hx, t.e * HOCH, t.hz); t.gruppe = g; t.probe = p; t.raeume = d_.raeume; szene.add(g); return t;
}
// ---------- Litze, sein Rohr, Funken ----------
const vonIhm = () => ({ x: litze.gruppe.position.x, y: litze.gruppe.position.y + 1.2, z: litze.gruppe.position.z }), SP_ = V(), SR_ = V(), UNTEN = new THREE.Vector3(0, -1, 0);
function funkenBauen() { const n = 26, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size: .014, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); p.frustumCulled = false; szene.add(p); return { netz: p, t: Array.from({ length: n }, () => ({ l: 0, p: V(), v: V() })), nr: 0 }; }
function funkenBild(dt, ort, menge) {
  const f = funken, a = f.netz.geometry.attributes; if (Math.random() < menge * dt) for (let i = 0; i < 2 + Math.random() * 5; i++) { const q = f.t[f.nr = (f.nr + 1) % f.t.length]; q.l = .18 + Math.random() * .3; q.p.copy(ort); q.v.set((Math.random() - .5) * 1.6, .5 + Math.random() * 1.4, (Math.random() - .5) * 1.6); }
  f.t.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.v.y -= 7 * dt; q.p.addScaledVector(q.v, dt); a.position.setXYZ(i, q.p.x, q.p.y, q.p.z); const h = Math.max(0, q.l * 5); a.color.setXYZ(i, h, h * .55, h * .18); } else a.position.setY(i, -50); }); a.position.needsUpdate = a.color.needsUpdate = true;
}
/** Rohr hängt in der rechten Hand, die Spitze schleift hinter ihm über den Boden */
function stangeBild(dt, schleift = true) {
  const g = litze.gruppe, k = litze.k.handR; k.updateWorldMatrix(true, false); SP_.set(0, -.085, .01); k.localToWorld(SP_); stange.position.copy(SP_); if (!schleift) return; const s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y), e = ETAGE(g.position.y); let b = .5; for (let i = 0; i < 3; i++) { const y = raum.boden(e, SP_.x - s * b, SP_.z - c * b) + .02, h = klemm(SP_.y - y, -.9, .985); b = Math.sqrt(Math.max(.02, .97 - h * h)); SR_.set(-s * b - c * .10, -h, -c * b + s * .10); }
  SR_.normalize(); stange.quaternion.setFromUnitVectors(UNTEN, SR_); const j = jaeger.v; SP_.addScaledVector(SR_, 1.0); funkenBild(dt, SP_, e < 0 ? j * 2.2 : j > 2 ? .8 : 0); stange.spitze = SP_.clone();
}
function litzeStellen() { const j = jaeger, g = litze.gruppe; g.position.set(j.x, j.y, j.z); g.rotation.set(0, j.gier, 0); Object.assign(litze.gang, { v: j.v, strecke: j.strecke, schritt: j.schritt, tief: j.tief, kopf: j.kopf, fasst: j.fasst || 0 }); }
function jaegerMeldet(art, d) {
  const o = vonIhm(), f = { x: o.x, y: o.y - 1.1, z: o.z }; if (art === 'tritt') { ton.spielen('tritt', { ort: f, laut: d > 2.4 ? 1.5 : .95, hoehe: d > 2.4 ? 1.08 : 1 }); const w = Math.hypot(o.x - spieler.x, o.z - spieler.z, (o.y - 1.2 - spieler.y) * 2); if (w < 4.5) ruettel = Math.max(ruettel, (d > 2.4 ? .34 : .2) * (1 - w / 4.5)); }
  if (art === 'stimme') ton.spielen('satz', { ort: o, v: d, laut: 1.3 }); if (art === 'lacht') ton.spielen('lachen', { ort: o, laut: 1.5 }); if (art === 'summt') ton.spielen('summen', { ort: o, laut: 1.1 }); if (art === 'knarz') ton.spielen('knarz', { ort: o, laut: 1.1 });
  if (art === 'jagd') { ton.spielen('lachen', { ort: o, laut: 2, v: 0, hoehe: 1.15 }); ton.spielen('zuck', { ort: o, laut: 1 }); } if (art === 'tuer') ton.spielen('klinke', { ort: o, laut: 1 }); if (art === 'tuerStoss') ton.spielen('stoss', { ort: o, laut: 1.6 }); if (art === 'faengt' && !spiel.ruhe) schreckStart();
}
/** Alles, was man hören kann, geht auch an ihn. laut = Meter */
function laerm(laut, o) { jaeger.hoert(o || { e: spieler.e, x: spieler.x, z: spieler.z }, laut); }

// ---------- Durchgang ----------
function gegnerStellen() { jaeger.stufe = STUFEN[E.schwer] || STUFEN.normal; jaeger.flott = TEMPO[E.gegner] || 1; jaeger.aus = E.gegner === 'aus'; litze.gruppe.visible = stange.visible = !jaeger.aus; spieler.flott = E.laufen; }
function neuerLauf() {
  let n = spiel.saat ?? -1; if (spiel.saat === undefined) try { n = +(localStorage.getItem('circus-below.saat') ?? -1); } catch (_) { /* egal */ } const anzahl = spiel.plan.saat.length; n = n < 0 || !(n < anzahl) ? Math.random() * anzahl | 0 : (n + 1 + (Math.random() * (anzahl - 1) | 0)) % anzahl; saatSetzen(n); try { localStorage.setItem('circus-below.saat', n); } catch (_) { /* egal */ }
}
function saatSetzen(n) {
  spiel.saat = n; lauf = spiel.lauf = { versuche: STUFEN[E.schwer].versuche, nummer: 1, zeit: 0 }; ausgang = 0; ausbruch.neu(n); tasche.fill(null); for (const d of dinge) { const o = ausbruch.ortVon(d.art); Object.assign(d, { inHand: false, weg: false, fest: true, vy: 0, in: o.in || null, e: o.e }); szene.add(d.netz); d.netz.visible = true; d.netz.scale.setScalar(1); d.netz.position.set(o.x, o.y + d.unten, o.z); d.netz.rotation.set(0, o.in === 'safe' ? 1.2 : d.art === 'brecheisen' || d.art === 'bolzenschneider' ? (o.e < 0 || !o.in ? .5 : 1.4) : d.gier, 0); } $('code').textContent = ausbruch.code; taschenZeigen(); aufwachen();
}
function aufwachen() { spieler.setzen(spiel.plan.start); spieler.kriecht = true; spieler.tief = 1; for (const t of tueren) { t.winkel = 0; t.tempo = 0; t.auto = t.griff = null; } jaeger.setzen(spiel.plan.litze); gegnerStellen(); litzeStellen(); litze.regung = null; litze.naechste = 6; leuchte.an = false; spiel.auf = 2.6; if (haus) for (const r of Object.values(haus.raeume)) r.flackern = 0; }
function ausbruchMeldet(art, d) {
  if (art === 'ton') ton.spielen(d[0], { ort: d[1], laut: 1.3 }); if (art === 'hinweis') hinweisJetzt(d); if (art === 'zahlen') zahlenAuf(); if (art === 'strom') { for (const r of Object.values(haus.raeume)) if (r.e < 1) r.flackern = 1.3; }
  if (art === 'raus') { ausgang = .001; ein.an = false; ton.spielen('deckel', { laut: 1.2 }); ton.spielen('zu', { laut: .8 }); } if (art === 'schacht') { const z = spiel.plan.geraete.schacht.zu; spieler.setzen({ ...z, gier: Math.PI }); $('schwarz').className = ''; void $('schwarz').offsetWidth; $('schwarz').className = 'weg'; ton.spielen('rutsch', { laut: 1.3 }); ruettel = 1; laerm(13); }
}

// ---------- Greifen ----------
const RICHT = V(), AUGE = V();
const inTasche = (art) => tasche.find((d) => d && d.art === art), sichtPunkt = (p, e) => ({ e, x: p.x, y: p.y, z: p.z });
function zielSuchen() {
  const a = kamera.getWorldPosition(AUGE), r = kamera.getWorldDirection(RICHT), ich = sichtPunkt(a, spieler.e); let best = null, bd = 9; const treffer = (p, rad, weit = 2.0) => { const v = p.clone().sub(a), t = v.dot(r); if (t < .05 || t > weit) return 9; return v.addScaledVector(r, -t).length() < rad + .05 * t ? t : 9; };
  for (const d of dinge) { if (d.inHand || d.weg || ausbruch.zu(d.in)) continue; const p = d.netz.position.clone(); p.y += d.mitte + .02; if (Math.abs(p.y - a.y) > 2.4) continue; const t = treffer(p, .15, 2.15); if (t < bd && (d.in || raum.frei(ich, sichtPunkt(p.addScaledVector(r, -.10), d.e ?? spieler.e), [], true))) { best = { art: 'ding', ding: d }; bd = t; } }
  if (best) return best;
  for (const g of ausbruch.geraete(inTasche)) { const t = treffer(g.ort, g.r, 1.75); if (t < bd && Math.abs(g.ort.y - a.y) < 2) { best = { art: 'tun', g }; bd = t; } }
  for (const t of tueren) {
    if (t.e !== spieler.e) continue; const H = t.e * HOCH, [nx, nz] = t.normale(), [ux, uz] = t.richtung(), nenn = r.x * nx + r.z * nz, h = (t.hx - a.x) * nx + (t.hz - a.z) * nz; let w, q, y; if (Math.abs(nenn) > .05) { w = h / nenn; q = (a.x + r.x * w - t.hx) * ux + (a.z + r.z * w - t.hz) * uz; y = a.y + r.y * w - H; if (w < 0) continue; }
    if (w === undefined || q < -.05 || q > t.breite + .12 || y < .1 || y > t.hoehe) { // schmale Kante: Klinke selbst anvisiert?
      const [gx, gz] = t.punkt(t.breite - .1), v = V(gx - a.x, H + 1.12 - a.y, gz - a.z), l = v.length(); if (l > 1.5 || v.normalize().angleTo(r) > .16) continue; w = l; q = t.breite - .1; }
    const [gx, gz] = t.punkt(t.breite - .12), weit = Math.hypot(gx - a.x, gz - a.z); if (w < bd && w < 1.8 && weit < 1.6 && (Math.abs(t.winkel) < .4 || raum.frei(ich, { e: t.e, x: gx, y: H + 1.12, z: gz }))) { best = { art: 'tuer', tuer: t, r: klemm(q, .45, t.breite) }; bd = w; }
  }
  return best;
}
function handAnTuer(t) { // Hand liegt auf der Klinke, auf der Seite des Spielers
  const s = t.abstand(spieler.x, spieler.z).seite, [nx, nz] = t.normale(), [ux, uz] = t.richtung(), [gx, gz] = t.punkt(t.breite - .135), k = t.klinke;
  hand.hin('tuer', V(gx + nx * s * (TUER.dicke / 2 + .058), t.e * HOCH + 1.142 - k * .022, gz + nz * s * (TUER.dicke / 2 + .058)), V(-nx * s, -.22 - k * .2, -nz * s).addScaledVector(V(ux, 0, uz), -.12), V(nx * s * .25, 1, nz * s * .25), 'faust');
}
function greifen() {
  if (nimmt) return;
  if (ziel && ziel.art === 'tuer') { griffTuer = ziel.tuer; griffTuer.fassen(ziel.r, spieler); ton.spielen(Math.abs(griffTuer.winkel) < .01 ? 'klinke' : 'greifen', { laut: .6 }); }
  else if (ziel && ziel.art === 'tun') { const g = ziel.g; if (!g.geht) { hinweisJetzt('Dafür brauchst du: ' + NAMEN[g.braucht] + '.'); ton.spielen('klemmt', { laut: .6 }); laerm(2); return; } if (!g.dauer) { ausbruch.tun(g.id); return; } arbeit = { g, t: 0, uhr: 0, d: g.braucht && inTasche(g.braucht) }; if (arbeit.d) { const n = arbeit.d.netz; hand.traeger.add(n); n.visible = true; n.position.set(0, 0, 0); n.rotation.set(1.35, 0, 0); n.scale.setScalar(1); n.renderOrder = 11; n.material.transparent = true; } }
  else if (ziel && ziel.art === 'ding') { if (!tasche.includes(null)) { hinweis('voll', 'Die Taschen sind voll. Tippe links auf etwas, um es abzulegen.'); return; } nimmt = { d: ziel.ding, t: 0, von: ziel.ding.netz.position.clone() }; nimmt.d.fest = true; nimmt.d.in = null; hand.packen(); laerm(1.2); ton.spielen('greifen', { laut: .5 }); }
}
/** Festhalten, bis es geschafft ist: aufschließen, hebeln, kneifen */
function arbeitBild(dt) {
  const a = arbeit, g = a.g, gleich = ein.greift && ziel && ziel.art === 'tun' && ziel.g.id === g.id; if (!gleich) return arbeitEnde(); a.t += dt; a.uhr -= dt; if (a.uhr <= 0) { a.uhr = .55; ton.spielen(g.laut > 5 ? 'knarr' : 'kratz', { laut: .9 }); laerm(g.laut * .5); } if (g.laut > 5) ruettel = Math.max(ruettel, .2);
  RICHT.subVectors(g.ort, AUGE).normalize(); const p = g.ort.clone().addScaledVector(RICHT, -.16); p.y += Math.sin(a.t * 9) * .012; hand.hin('ding', p, RICHT.clone().setY(RICHT.y + .25), V(.2, 1, .1), 'halten'); $('arbeit').firstElementChild.style.transform = `scaleX(${klemm(a.t / g.dauer, 0, 1)})`; $('arbeit').className = 'da';
  if (a.t >= g.dauer) { const d = a.d; arbeitEnde(); if (d && ['truhenschluessel', 'hausschluessel', 'sicherung'].includes(d.art)) { tasche[tasche.indexOf(d)] = null; d.inHand = false; d.weg = true; if (d.art === 'sicherung') { d.netz.visible = true; d.netz.position.copy(ausbruch.kasten.ort).add(V(.045, -.05, 0)); d.netz.rotation.set(0, 0, Math.PI / 2); } taschenZeigen(); } ausbruch.tun(g.id); laerm(g.laut); ein.greift = false; }
}
function arbeitEnde() { if (!arbeit) return; const d = arbeit.d; if (d) { d.netz.visible = false; szene.add(d.netz); d.netz.renderOrder = 0; d.netz.material.transparent = false; } arbeit = null; hand.los(); $('arbeit').className = ''; }
function tuerLos() { if (!griffTuer) return; griffTuer.loslassen(spiel.zustand === 'spiel' && !schreck ? spieler : null); griffTuer = null; hand.los(); }
// Einstecken: das Ding huscht der schwingenden Hand entgegen und verschwindet mit ihr in der Tasche
const PV = V(), PQ = new THREE.Quaternion();
function nimmtBild(dt) {
  const d = nimmt.d, t = nimmt.t += dt, n = d.netz; if (t < GREIFZEIT) { const q = klemm((t - .05) / (GREIFZEIT - .05), 0, 1), e = q * q; hand.traeger.getWorldPosition(PV); n.position.lerpVectors(nimmt.von, PV, e); n.scale.setScalar(1 - .45 * e); n.renderOrder = 11; n.material.transparent = true; return; }
  if (!d.inHand) { d.inHand = true; hand.traeger.add(n); n.position.set(0, 0, 0); n.rotation.set(.4, 0, 1.2); tasche[nimmt.platz = tasche.indexOf(null)] = d; ton.spielen('greifen', { laut: .6, hoehe: 1.3 }); }
  n.scale.setScalar(.55 * (1 - .8 * klemm((t - .42) / .2, 0, 1))); if (t > PACKZEIT - .04) { n.visible = false; szene.add(n); n.renderOrder = 0; n.material.transparent = false; n.scale.setScalar(1); nimmt = null; taschenZeigen(); if (d.art === 'zettel') papierAuf(); else hinweis('hab' + d.art, { hausschluessel: 'Der Haustürschlüssel.', truhenschluessel: 'Ein kleiner Schlüssel. Zu klein für eine Tür.', brecheisen: 'Ein Brecheisen. Damit gehen die Bretter ab.', bolzenschneider: 'Ein Bolzenschneider. Der schafft die Kette.', sicherung: 'Eine Sicherung. Der Sicherungskasten hängt im Heizungskeller.' }[d.art]); }
}
function ablegen(i) {
  const d = tasche[i]; if (!d || nimmt || arbeit) return; if (d.art === 'zettel') { papierAuf(); return; } tasche[i] = null; d.inHand = false; const s = spieler, q = { x: s.x - Math.sin(s.gier) * .55, z: s.z - Math.cos(s.gier) * .55, e: s.e }; raum.schieben(q, .12, true); d.e = s.e; if (!raum.frei({ e: s.e, x: s.x, y: s.y + .3, z: s.z }, { e: s.e, x: q.x, y: s.y + .3, z: q.z })) { q.x = s.x; q.z = s.z; }
  d.netz.visible = true; d.netz.position.set(q.x, raum.boden(s.e, q.x, q.z) + Math.max(.12, s.auge - .75), q.z); d.netz.rotation.set(0, s.gier, 0); d.vy = 0; d.fest = false; taschenZeigen();
}
const BILDER = {};
/** Kleine Bilder der Dinge für die Taschen, einmal beim Laden gezeichnet */
function bilderMachen(formen) {
  const n = 128, ziel = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), sz = new THREE.Scene(), ka = new THREE.PerspectiveCamera(30, 1, .01, 5), p = neueProbe(), puffer = new Uint8Array(n * n * 4), li = new THREE.DirectionalLight(0xffffff, 1.2); li.position.set(-1, 2, 2); sz.add(li); p.uP0.value.set(.5, .5, .5); p.uPy.value.set(.4, .4, .4); BLICK.groesse.value.set(n * 40, n * 40);
  for (const [art, f] of Object.entries(formen)) { const g = gestalt(f, formStoff(p)).netz, b = new THREE.Box3().setFromBufferAttribute(g.geometry.attributes.position), m = b.getCenter(V()), r = b.getSize(V()).length() / 2; sz.add(g); ka.position.copy(m).add(V(.25, .75, .8).normalize().multiplyScalar(r * 4.1)); ka.lookAt(m); renderer.setRenderTarget(ziel); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sz, ka); renderer.readRenderTargetPixels(ziel, 0, 0, n, n, puffer); sz.remove(g); const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), id = x.createImageData(n, n); for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const a = ((n - 1 - y) * n + i) * 4, o = (y * n + i) * 4; for (let k = 0; k < 3; k++) id.data[o + k] = 255 * Math.min(1, (puffer[a + k] / 255 * 1.6)) ** .4545; id.data[o + 3] = puffer[a + 3]; } x.putImageData(id, 0, 0); BILDER[art] = c.toDataURL(); }
  renderer.setRenderTarget(null); ziel.dispose();
}
function taschenZeigen() { $('tasche').innerHTML = tasche.map((d, i) => d ? `<div class="tk fach" data-fach="${i}" role="button" aria-label="${NAMEN[d.art]}"><img src="${BILDER[d.art]}" alt=""></div>` : '').join(''); }

function hinweis(id, text) { if (hinweise.has(id)) return; hinweise.add(id); $('hinweis').textContent = text; $('hinweis').classList.add('da'); hinweisUhr = 4.5; }
function hinweisJetzt(text) { $('hinweis').textContent = text; $('hinweis').classList.add('da'); hinweisUhr = 4; }
// Zettel und Zahlenschloss liegen über dem Spiel, die Zeit läuft weiter
let eingabe = ''; function fensterZu() { $('papier').classList.add('aus'); $('zahlen').classList.add('aus'); }
function papierAuf() { $('zahlen').classList.add('aus'); $('papier').classList.remove('aus'); ton.spielen('blatt', { laut: .6 }); }
function zahlenAuf() { eingabe = ''; zahlenBild(); $('papier').classList.add('aus'); $('zahlen').classList.remove('aus'); }
function zahlenBild(falsch) { $('anzeige').textContent = eingabe.padEnd(4, '·'); $('anzeige').className = falsch ? 'falsch' : ''; }
function zahlTippen(k) { if (k === 'weg') { eingabe = eingabe.slice(0, -1); ton.spielen('rast', { laut: .6 }); return zahlenBild(); } if (eingabe.length > 3) eingabe = ''; eingabe += k; ton.spielen('rast', { laut: .8, hoehe: .9 + k * .03 }); laerm(1.5); zahlenBild(); if (eingabe.length === 4) { if (ausbruch.probiere(eingabe)) { fensterZu(); laerm(4); } else { ton.spielen('klemmt', { laut: .8 }); zahlenBild(true); laerm(3); } } }

// ---------- Jumpscare ----------
function schreckStart(name) {
  if (schreck || spiel.zustand !== 'spiel' || ausgang) return; tuerLos(); arbeitEnde(); if (nimmt) { const n = nimmt.d; nimmt = null; if (n.inHand) { n.netz.visible = false; n.netz.renderOrder = 0; n.netz.material.transparent = false; } } hand.los(); fensterZu();
  // Aus dem Versteck gezerrt: er zieht einen zu sich auf freien Boden und auf die Füße
  const s = spieler, q = wege.nah(s.e, s.x, s.z); if (q >= 0) { const p = wege.punkt(q); if (Math.hypot(p.x - s.x, p.z - s.z) > .25 || s.tief > .4) { s.x = p.x; s.z = p.z; } } s.y = raum.boden(s.e, s.x, s.z); const x = V(s.x, s.y + 1.6, s.z); if (Math.hypot(litze.gruppe.position.x - s.x, litze.gruppe.position.z - s.z) < .3) { litze.gruppe.position.x = s.x + Math.sin(jaeger.gier) * -.8; litze.gruppe.position.z = s.z + Math.cos(jaeger.gier) * -.8; }
  schreck = { s: waehlen(name), t: 0, n: 0, x, boden: s.y, gier: spieler.gier, nick: spieler.nick }; ton.schleife('jagd', 0); ton.schleife('schleif', 0); leuchte.intensity = 0; ton.daempfen(0, .03); document.body.classList.add('schreck');
}
const GES = V(), ZIELP = V();
/** Wohin man gerissen wird: möglichst zu ihm, aber nur dorthin, wo zwischen Gesicht und Wand oder Tür Platz ist */
function richtungFrei(x, soll) {
  let best = soll, wert = -1e9; const ende = V(), von = V(); ende.e = von.e = spieler.e;
  for (let i = 0; i < 24; i++) { const g = soll + i * Math.PI / 12, fx = -Math.sin(g), fz = -Math.cos(g); let platz = 9; for (const q of [-.3, 0, .3]) for (const y of [0, -.75]) { von.set(x.x + fz * -q * .5, x.y + y, x.z + fx * q * .5); let d = .2; for (; d < 1.5; d += .1) { ende.set(von.x + fx * d + fz * -q * .5, von.y, von.z + fz * d + fx * q * .5); if (!raum.frei(von, ende, tueren)) break; } platz = Math.min(platz, d); } const w = Math.min(platz, 1.3) * 2.2 - Math.abs(winkel(g - soll)) * .22; if (w > wert) { wert = w; best = g; } }
  return best;
}
function schreckBild(dt) {
  if (schreck.t > schreck.s.schwarz + .4) return nachBild(dt);
  const c = schreck, s = c.s, t = c.t += dt; c.sp = c.sp || 0; while (c.n < s.ton.length && s.ton[c.n][0] <= t) { const [, n, l, h] = s.ton[c.n++]; ton.spielen(n, { laut: l, hoehe: h || 1, hall: 1 }); }
  const k = s.kamera(t), w = wackel(), g = litze.gruppe, dx = g.position.x - c.x.x, dz = g.position.z - c.x.z; if (c.richt === undefined) c.richt = richtungFrei(c.x, Math.atan2(-dx, -dz)); const soll = c.richt, an = Math.min(1, t / .16);
  spieler.gier += winkel(soll - spieler.gier) * (1 - Math.exp(-dt * 22)); spieler.nick += (0 - spieler.nick) * (1 - Math.exp(-dt * 22)); g.rotation.y = soll; // Vorderseite zur Kamera
  litze.bild(dt, c.x, (d, kn) => s.pose(d, t, kn)); // danach die ganze Figur so schieben, dass das Gesicht vor den Augen sitzt
  GES.set(0, .135, .10); litze.k.kopf.localToWorld(GES); const f = V(-Math.sin(soll), 0, -Math.cos(soll)), q = V(Math.cos(soll), 0, -Math.sin(soll)); ZIELP.copy(c.x).addScaledVector(f, k.nah).addScaledVector(q, k.seite); ZIELP.y += k.hoch; ZIELP.sub(GES); if (t < (s.nimmt ?? .42)) ZIELP.multiplyScalar(an * .5).setY(0); g.position.add(ZIELP); g.updateMatrixWorld(true);
  const bl_ = s.blick ? s.blick(t) : { y: 0, vor: 0, nick: 0, roll: 0 }; kamera.position.copy(c.x).addScaledVector(f, bl_.vor); kamera.position.y += bl_.y; const z = k.wackel * w; stange.visible = !!s.stange; if (s.stange) { stangeBild(dt, false); s.stange(t, stange, soll); } kamera.rotation.set(spieler.nick + bl_.nick + z * .035 * Math.sin(t * 67), spieler.gier + z * .035 * Math.sin(t * 53 + 1), z * .05 * Math.sin(t * 41) + k.neig * (.3 + .7 * w) + bl_.roll * (.4 + .6 * w)); kamera.position.x += z * .012 * Math.sin(t * 73); kamera.position.y += z * .014 * Math.sin(t * 61);
  BLICK.rot.value = s.rot(t) * .8; const bl = s.blitz(t); BLICK.helligkeit.value = E.hell * (1 - s.dunkel(t)) * (t < .42 ? 1 : E.blitze === 'voll' ? .30 + bl * .42 : .52) * (s.hell || 1); lampe.intensity = t < .42 ? .4 : .26;
  for (; c.sp < (s.spritz || []).length && s.spritz[c.sp][0] <= t; c.sp++) linse.spritz(...s.spritz[c.sp].slice(1)); linse.bild(dt); linse.stoff.uniforms.deck.value = klemm((t - s.schwarz) / .16, 0, 1); linse.stoff.uniforms.licht.value = 1 - klemm((t - s.schwarz - .05) / .3, 0, 1);
}
/** Danach: am Boden. Erst dunkel, dann gehen die Augen noch einmal auf */
function nachBild(dt) {
  const c = schreck, t = c.t += dt, n = t - c.s.schwarz - .55; if (n < 0) { linse.stoff.uniforms.licht.value = Math.max(0, linse.stoff.uniforms.licht.value - dt * 4); return; }
  if (!nach.an) { linse.leeren(); for (const [x, y, k] of [[.99, .95, .24], [.02, .02, .2]]) linse.spritz(x, y, k); let l = null, ld = 1e9; for (const r of Object.values(haus.raeume)) if (r.lampe) { const q = r.lampe.ort.distanceTo(c.x); if (q < ld) { ld = q; l = r.lampe.ort; } } stange.visible = false; nach.start(c.x.x, c.boden, c.x.z, c.richt, l); c.n = 0; }
  const T = [[.05, 'puls', .9], [1.0, 'puls', .8], [.5, 'schmatz', .8], [1.55, 'schmatz', .9, .9], [2.0, 'puls', .6], [2.7, 'schmatz', .7, 1.1], [3.1, 'puls', .45], [3.7, 'knarz', .9, .8], [4.25, 'lachen', .8], [NACH.biss - .06, 'schlag', .9], [NACH.biss, 'biss', 1]]; while (c.n < T.length && T[c.n][0] <= n) { const [, k, l, h] = T[c.n++]; ton.spielen(k, { laut: l, hoehe: h || 1 }); }
  const auf = klemm(n / .7, 0, 1), lid = .5 - .5 * Math.cos(Math.min(1, n / 1.5) * Math.PI * 3); BLICK.rot.value = .10; BLICK.helligkeit.value = E.hell * 1.35 * auf * (n < 1.5 ? .25 + .75 * lid : 1) * (1 - .25 * klemm((n - 2) / 2, 0, 1)); lampe.intensity = .22; nach.bild(dt, n, kamera, wackel() > 0); linse.netz.visible = false; nach.lache.spiegeln(renderer, szene, kamera); linse.netz.visible = true; linse.bild(dt, -.9, .4);
  if (n > NACH.biss + .02 && !c.zu) { c.zu = true; linse.spritz(.5, .5, 1.5); } if (c.zu) { linse.stoff.uniforms.deck.value = klemm((n - NACH.biss - .05) / .12, 0, 1); linse.stoff.uniforms.licht.value = 1 - klemm((n - NACH.biss - .1) / .45, 0, 1); }
  if (n > NACH.dauer) schreckEnde();
}
function schreckEnde() {
  schreck = null; nach.weg(); linse.leeren(); document.body.classList.remove('schreck'); BLICK.rot.value = 0; BLICK.helligkeit.value = E.hell; ton.daempfen(.16, .8); leeren(); $('schwarz').className = ''; void $('schwarz').offsetWidth;
  // Was man bei sich trug, liegt dort, wo es passiert ist
  tasche.forEach((d, i) => { if (!d) return; d.inHand = false; d.fest = true; d.netz.visible = true; d.netz.scale.setScalar(1); szene.add(d.netz); const a = i * 2.1, q = { x: spieler.x + Math.cos(a) * .22, z: spieler.z + Math.sin(a) * .22, e: spieler.e }; raum.schieben(q, .1, true); d.e = spieler.e; d.netz.position.set(q.x, raum.boden(q.e, q.x, q.z) + d.unten, q.z); d.netz.rotation.set(0, a, 0); }); tasche.fill(null); taschenZeigen();
  lauf.nummer++; if (--lauf.versuche <= 0) return schluss(false); aufwachen(); $('schwarz').className = 'weg'; hinweisJetzt(lauf.versuche === 1 ? 'Er hat dich zurückgebracht. Das nächste Mal wird er es nicht tun.' : 'Er hat dich zurück in den Keller gebracht. Was du dabei hattest, liegt noch dort. Noch ' + ['', '', 'zwei', 'drei', 'vier'][lauf.versuche] + ' Versuche.'); hinweisUhr = 7;
}
const ZEIT = (s) => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
function schluss(gewonnen) {
  spiel.zustand = 'ende'; ein.an = false; leeren(); document.body.classList.remove('spielt'); ton.schleife('jagd', 0); ton.schleife('schleif', 0); $('schwarz').className = ''; $('ende').classList.toggle('frei', gewonnen); $('ende-titel').textContent = gewonnen ? 'Entkommen' : 'Er behält dich'; $('ende-text').textContent = gewonnen ? `Zeit ${ZEIT(lauf.zeit)}, ${lauf.nummer}. Versuch, Gegner ${({ leicht: 'ruhig', normal: 'normal', schwer: 'scharf' })[E.schwer]}. Beim nächsten Mal liegt alles woanders.` : 'Er hat dich jedes Mal gefunden. Beim nächsten Mal liegt alles woanders.'; zeige('ende');
}

// ---------- Bild ----------
function schritt(dt) {
  const s = spieler; if (griffTuer) griffTuer.ziehen(ein.zugX / spiel.teile, ein.zugY / spiel.teile, .0145 * (.6 + .4 * E.empf), s);
  s.tick(dt, ein.mx, ein.mz, ein.rennen, griffTuer ? .62 : 1);
  const koerper = jaeger.aus ? [s] : [s, jaeger];
  for (const t of tueren) {
    const war = t.winkel; t.tick(dt, koerper); const [kx, kz] = t.punkt(.6), ort = { x: kx, y: t.e * HOCH + 1, z: kz }; if (t.ereignis) { const e = t.ereignis; t.ereignis = null; if (e !== 'stoss') ton.spielen(e, { ort, laut: e === 'zu' ? .75 : .9 }); if (t === griffTuer || t.meins > spiel.zeit) laerm(e === 'zu' ? 4.5 : e === 'anschlag' ? 7 : 2, { e: t.e, x: kx, z: kz }); if (e === 'klemmt' && t === griffTuer) { hinweis('klemmt', 'Hinter dir ist kein Platz. Drück die Tür von dir weg oder geh zur Seite.'); ruettel = Math.max(ruettel, .25); } }
    const dw = Math.abs(t.winkel - war); if (dw) { knarrWeg += dw; if (knarrWeg > .16) { knarrWeg = 0; const v = dw / dt; if (v < 4.5) { ton.spielen('knarr', { ort, laut: klemm(.12 + v * .22, 0, .6), hoehe: .85 + v * .12 }); if (t === griffTuer || t.meins > spiel.zeit) laerm(1 + v * 1.8, { e: t.e, x: kx, z: kz }); } } }
  }
  for (const e of s.ereignisse.splice(0)) { if (e === 'schritt') { const kr = s.tief > .5; ton.spielen(kr ? 'kriechen' : 'schritt', { laut: kr ? .35 : s.rennt ? .75 : .38, hoehe: s.rennt ? 1.06 : 1 }); laerm(kr ? .9 : s.rennt ? 9.5 : 3.1); schrittHub = s.rennt ? 1 : .5; } else if (e === 'ausser') ton.spielen('ausser', { laut: .7, hall: 0 }); else if (e.stoss) { ton.spielen('stoss', { laut: 1 }); laerm(13); e.stoss.meins = spiel.zeit + 2; ruettel = 1; const [x, z] = e.stoss.punkt(.6); spiel.letzterStoss = [x, z]; } }
  for (const d of dinge) if (!d.fest) { d.vy -= 9 * dt; d.netz.position.y += d.vy * dt; const bo = raum.boden(d.e, d.netz.position.x, d.netz.position.z) + d.unten; if (d.netz.position.y <= bo) { d.netz.position.y = bo; ton.spielen('ablegen', { ort: d.netz.position, laut: klemm(-d.vy * .3, .2, .9) }); if (d.vy < -1) laerm(6, { e: d.e, x: d.netz.position.x, z: d.netz.position.z }); if (d.vy < -1) d.vy *= -.22; else { d.vy = 0; d.fest = true; } } }
  jaeger.zahm = spiel.auf > 0; jaeger.tick(dt, s, leuchte.an);
}
function bild(dt) {
  spiel.zeit += dt; BLICK.zeit.value = spiel.zeit % 10; const s = spieler, spielt = spiel.zustand === 'spiel', w = wackel();
  if (spiel.zustand === 'menue' || spiel.zustand === 'laden') { const m = spiel.plan.menue; kamera.position.set(m.x + Math.sin(spiel.zeit * .21) * .05, m.y, m.z + Math.sin(spiel.zeit * .17) * .04); kamera.rotation.set(0, 0, 0); kamera.lookAt(m.bx, m.by, m.bz); hand.netz.visible = beine.gruppe.visible = false; const g = litze.gruppe; g.visible = stange.visible = true; g.position.set(m.zx, 0, m.zz); g.rotation.y = m.gier; litze.gang.v = 0; litze.gang.kopf = .25; litze.bild(dt, kamera.position); stangeBild(dt); }
  else if (spiel.zustand === 'ende') { hand.netz.visible = false; }
  else if (spielt && schreck) { schreckBild(dt); hand.netz.visible = beine.gruppe.visible = false; }
  else if (spielt) {
    const emp = .30 * DEG * E.empf, g0 = s.gier, n0 = s.nick; s.gier -= ein.blickX * emp; s.nick = klemm(s.nick - ein.blickY * emp * .85, -80 * DEG, 80 * DEG);
    if (ein.greifNeu) greifen(); if (ein.fach >= 0) ablegen(ein.fach); if (!ein.greift && griffTuer) { griffTuer.meins = spiel.zeit + 2.5; tuerLos(); } if (ein.lichtNeu) { leuchte.an = !leuchte.an; ton.spielen('licht', { laut: .7 }); } if (ein.kriechNeu) { if (s.kriecht && s.eng) hinweis('eng', 'Hier ist es zu niedrig zum Aufstehen.'); else s.kriecht = !s.kriecht; }
    const n = spiel.teile = Math.max(1, Math.ceil(dt / .0125)); let gp; if (griffTuer) { const [x, z] = griffTuer.punkt(griffTuer.griff.r); gp = Math.atan2(-(x - s.x), -(z - s.z)); } for (let i = 0; i < n; i++) schritt(dt / n);
    if (griffTuer) { // der Blick geht ein Stück mit der Tür mit, damit das Fadenkreuz auf ihr bleibt
      const [x, z] = griffTuer.punkt(griffTuer.griff.r), neu = Math.atan2(-(x - s.x), -(z - s.z)); s.gier += klemm(winkel(neu - gp), -.12, .12) * .5; const [gx, gz] = griffTuer.punkt(griffTuer.breite - .1); if (Math.hypot(gx - s.x, gz - s.z) > 1.75 || Math.abs(winkel(neu - s.gier)) > 1.45) tuerLos(); else handAnTuer(griffTuer); s.nick += (Math.min(s.nick, -.32) - s.nick) * Math.min(1, dt * 5); }
    if (arbeit) arbeitBild(dt); s.dGier = -winkel(s.gier - g0); s.dNick = s.nick - n0;
    schrittHub = Math.max(0, schrittHub - dt * 5); ruettel = Math.max(0, ruettel - dt * 3.2); const takt = s.weg / s.schritt * Math.PI, st = Math.min(1, s.tempo / 2.2) * w * (s.rennt ? 1.7 : s.tief > .5 ? .5 : 1), r = ruettel * ruettel * w;
    neigung += (klemm(-(s.vx * Math.cos(s.gier) - s.vz * Math.sin(s.gier)) * .006, -.02, .02) * w - neigung) * Math.min(1, dt * 7);
    const vor = s.tief > .5 ? 0 : .06; kamera.position.set(s.x - Math.sin(s.gier) * vor + Math.cos(s.gier) * Math.sin(takt) * .010 * st, s.y + s.auge - Math.abs(Math.cos(takt)) * .020 * st + r * .02 * Math.sin(spiel.zeit * 60), s.z - Math.cos(s.gier) * vor - Math.sin(s.gier) * Math.sin(takt) * .010 * st);
    kamera.rotation.set(s.nick + r * .03 * Math.sin(spiel.zeit * 47) - (s.tief > .02 && s.tief < .98 ? Math.sin(s.tief * Math.PI) * .10 * w : 0), s.gier + r * .02 * Math.sin(spiel.zeit * 39), neigung + Math.sin(takt) * .0035 * st + r * .03 * Math.sin(spiel.zeit * 31)); kamera.updateMatrixWorld(true);
    hand.bild(dt, s, w); if (nimmt) nimmtBild(dt); beine.gruppe.visible = true; beine.bild(dt, s, s.y); beine.gruppe.visible = beine.gruppe.visible && s.nick < -.25; litzeStellen(); if (litze.gruppe.visible) { litze.bild(dt, jaeger.sieht || jaeger.zustand === 'jagt' ? kamera.position : null); stangeBild(dt); }
    verfolgungsBild(dt);
    ziel = griffTuer || nimmt ? null : zielSuchen(); const art = griffTuer ? 'tuer' : ziel ? ziel.art : ''; greifZeigen(art, ziel && ziel.g && ziel.g.text); $('kreuz').className = griffTuer || nimmt || arbeit ? 'zu' : ziel ? 'da' : '';
    if (ziel && ziel.art === 'tuer') hinweis('tuer', 'Tippen: Tür geht auf oder zu. Halten und wischen: selbst ziehen oder drücken, auch beim Gehen.'); if (spiel.zeitSpiel > 1.5 && s.weg < .3) hinweis('lauf', 'Links laufen, rechts umsehen. Stick weit nach vorn schieben: rennen.');
    spiel.zeitSpiel += dt; $('kraft').firstElementChild.style.transform = `scaleX(${s.kraft.toFixed(3)})`; $('kraft').className = (s.kraft < .995 ? 'da' : '') + (s.leer ? ' leer' : ''); $('kriech').classList.toggle('aktiv', s.kriecht);
    if ((tropfUhr -= dt) < 0) { tropfUhr = 6 + Math.random() * 12; ton.spielen(s.e < 0 ? 'tropfen' : 'knarr', { ort: { x: s.x + (Math.random() - .5) * 9, y: s.y + (s.e < 0 ? 0 : 3), z: s.z + (Math.random() - .5) * 9 }, laut: s.e < 0 ? .6 : .35, hoehe: .8 }); }
    if (!$('zahlen').classList.contains('aus') && ausbruch.safe.ort.distanceTo(kamera.position) > 2.2) fensterZu();
    lauf.zeit += dt; if (spiel.auf > 0) { spiel.auf -= dt; if (spiel.auf <= 0) { s.kriecht = false; hinweis('ziel', 'Die Haustür im Erdgeschoss ist vierfach versperrt. Finde, was du brauchst. Und sei leise.'); } }
    if (ausgang) { ausgang += dt; const q = klemm(ausgang / 2.6, 0, 1); BLICK.helligkeit.value = E.hell * (1 + 9 * q * q); if (ausgang > 2.7) { BLICK.helligkeit.value = E.hell; schluss(true); } }
  }
  if (hinweisUhr > 0 && (hinweisUhr -= dt) <= 0) $('hinweis').classList.remove('da');
  const kp = kamera.position; ton.ohr = { x: kp.x, y: kp.y, z: kp.z, gier: kamera.rotation.y }; ton.vorrechnen();
  // Licht: Lampen der Räume, Taschenlampe, Proben für alles Bewegte
  haus.bild(dt, spiel.zeit); const e = spielt ? s.e : 0, auch = spielt ? { diele: 1, te: 1, oflur: 0, kgang: 0, tk: 0, kellertreppe: -1 }[raum.name(e, s.x, s.z)] ?? e : 1; haus.sicht(e, auch); for (const t of tueren) t.gruppe.visible = t.e === e || t.e === auch;
  leuchte.intensity += ((leuchte.an && spielt && !schreck ? 15 : 0) - leuchte.intensity) * Math.min(1, dt * 30); if (!schreck) lampe.intensity = .16;
  const w9 = spiel.warm ? 1 - Math.exp(-dt * 9) : 1; for (const p of [hand.probe, beine.probe]) proben.setzen(p, kp.x, kp.y - (p === hand.probe ? .3 : 1), kp.z, w9, stark(kp)); const lp = litze.gruppe.position; proben.setzen(litze.probe, lp.x, lp.y + 1.3, lp.z, w9, stark(lp));
  for (const t of tueren) { if (!t.gruppe.visible) continue; t.gruppe.rotation.y = Math.atan2(-t.richtung()[1], t.richtung()[0]); const seite = spielt ? t.abstand(s.x, s.z).seite : 1; t.drueck.forEach((r) => { r.rotation.z = t.klinke * .5; }); const [x, z] = t.punkt(.5), [nx, nz] = t.normale(), q = { x: x + nx * seite * .4, y: t.e * HOCH + 1.1, z: z + nz * seite * .4 }; proben.setzen(t.probe, q.x, q.y, q.z, spiel.warm ? 1 - Math.exp(-dt * 6) : 1, stark(q)); }
  for (const d of dinge) { const q = d.inHand || (nimmt && nimmt.d === d) ? kp : d.netz.position; proben.setzen(d.probe, q.x, q.y + .15, q.z, spiel.warm ? .2 : 1, stark(q)); } ausbruch.bild(dt, proben, stark); spiel.warm = true;
  renderer.render(szene, kamera); bildEnde();
}

const stark = (p) => { const r = haus.raeume[raum.name(ETAGE(p.y), p.x, p.z)]; return r ? r.stark.value : 1; };
/** Was seine Nähe mit einem macht: Rohr über dem Boden, Herzschlag, Lampen, Jagdklang */
function verfolgungsBild(dt) {
  const j = jaeger, s = spieler; if (j.aus) { ton.schleife('schleif', 0); ton.schleife('jagd', 0); return; } const d = Math.hypot(j.x - s.x, j.z - s.z, (j.y - s.y) * 1.3), jagt = j.zustand === 'jagt', o = { x: j.x, y: j.y + .1, z: j.z };
  ton.schleife('schleif', klemm(j.v * .55, 0, 1.3), { ort: o, hoehe: klemm(.8 + j.v * .12, .8, 1.25) }); jagdLaut += ((jagt ? .55 : 0) - jagdLaut) * Math.min(1, dt * (jagt ? 3 : .5)); ton.schleife('jagd', jagdLaut < .01 ? 0 : jagdLaut);
  if ((atemUhr -= dt) < 0) { const nah = klemm(1 - d / 7, 0, 1); atemUhr = jagt ? .52 : nah > .05 ? 1.25 - nah * .55 : 1; if (jagt || nah > .05) ton.spielen('puls', { laut: jagt ? .8 : .2 + nah * .55, hall: 0 }); if (!jagt && d < 4.5 && j.v === 0 && Math.random() < .25) ton.spielen('atem', { ort: { x: j.x, y: j.y + 1.9, z: j.z }, laut: 1.2 }); }
  const r = haus.raeume[raum.name(j.e, j.x, j.z)]; if (r && !r.mit && Math.random() < dt * (jagt ? 1.6 : .22)) r.flackern = Math.max(r.flackern, jagt ? .9 : .6);
}

// ---------- Größe: hochkant wird quer gedreht, Auflösung passt sich an ----------
let dpr = Math.min(devicePixelRatio || 1, 2), traege = 0, fluessig = 0;
function groesse() {
  ein.hoch = innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('hoch', ein.hoch); const { b, h } = mass(); $('buehne').style.width = b + 'px'; $('buehne').style.height = h + 'px';
  if (!renderer) return; renderer.setPixelRatio(dpr); renderer.setSize(b, h, false); BLICK.groesse.value.set(b * dpr, h * dpr); kamera.aspect = b / h; kamera.fov = klemm(2 * Math.atan(Math.tan(51 * DEG) / kamera.aspect) / DEG, 58, 70); kamera.updateProjectionMatrix();
}
function tempoPruefen(ms) { if (ms > 100) return; if (ms > 20.5) { traege += ms; fluessig = 0; } else { traege = Math.max(0, traege - ms * 1.5); fluessig += ms; } if (traege > 900 && dpr > 1) { dpr = Math.max(1, dpr - .25); traege = 0; groesse(); } }

let letzt = 0, gemeldet = false;
/** Fehler sichtbar machen statt still einzufrieren: am Handy gibt es keine Konsole */
function fehler(e) { if (gemeldet) return; gemeldet = true; console.error(e); const h = $('hinweis'); h.textContent = 'Fehler: ' + e.message + '. Bitte Screenshot schicken.'; h.classList.add('da', 'fest'); hinweisUhr = 1e9; }
function schleife(t) { requestAnimationFrame(schleife); const ms = t - letzt; letzt = t; if (spiel.zustand === 'pause' || spiel.zustand === 'laden' || spiel.halt) return; tempoPruefen(ms); try { bild(klemm(ms / 1000, .001, .05)); } catch (e) { fehler(e); } }

// ---------- Menü ----------
const zeige = (id) => { for (const e of document.querySelectorAll('.schirm')) e.classList.toggle('aus', e.id !== id); };
function los() { ton.starten(); if (spiel.zustand !== 'pause') { schreck = null; if (spiel.zustand === 'ende' || spiel.gespielt) neuerLauf(); else aufwachen(); spiel.gespielt = true; spiel.zeitSpiel = 0; hinweise.clear(); $('schwarz').className = ''; void $('schwarz').offsetWidth; $('schwarz').className = 'weg'; } gegnerStellen(); spiel.zustand = 'spiel'; zeige(''); leeren(); ein.an = true; document.body.classList.add('spielt'); if (ton.ctx) ton.ctx.resume(); }
function pause(wohin = 'pausenmenue') { if (spiel.zustand !== 'spiel' || schreck || ausgang) return; tuerLos(); arbeitEnde(); fensterZu(); $('sperren').innerHTML = ausbruch.offen().map(([n, o]) => `<span class="${o ? 'auf' : ''}">${n} ${o ? 'offen' : 'zu'}</span>`).join(''); spiel.zustand = 'pause'; ein.an = false; leeren(); if (wohin === 'optionen') { zurueck = 'los'; optionen(); } zeige(wohin); document.body.classList.remove('spielt'); if (document.pointerLockElement) document.exitPointerLock(); if (ton.ctx) ton.ctx.suspend(); }
function optionen() {
  const zeile = (k, n, w) => `<div class="zeile"><span>${n}</span><div>${w.map(([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(E[k]) === String(v) ? 'an' : ''}">${t}</button>`).join('')}</div></div>`;
  $('liste').innerHTML = '<h3>Gegner</h3>' + zeile('gegner', 'Tempo', [['aus', 'Ohne'], ['langsam', 'Langsam'], ['normal', 'Normal'], ['schnell', 'Schnell'], ['albtraum', 'Albtraum']]) + zeile('schwer', 'Sinne', [['leicht', 'Ruhig'], ['normal', 'Normal'], ['schwer', 'Scharf']]) + '<h3>Du</h3>' + zeile('laufen', 'Lauftempo', [[.88, 'Langsam'], [1, 'Normal'], [1.15, 'Schnell']]) + zeile('empf', 'Umsehen', [[.6, 'Langsam'], [1, 'Normal'], [1.4, 'Schnell'], [1.9, 'Sehr schnell']]) + zeile('hell', 'Helligkeit', [[.8, 'Dunkel'], [1, 'Normal'], [1.4, 'Hell']]) + zeile('ton', 'Ton', [[0, 'Aus'], [.4, 'Leise'], [.8, 'Laut']]) + zeile('blitze', 'Blitze', [['voll', 'Voll'], ['gedaempft', 'Gedämpft']]) + zeile('wackeln', 'Wackeln', [['voll', 'Voll'], ['halb', 'Halb'], ['aus', 'Aus']]);
}
$('liste').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const { k, v } = b.dataset; E[k] = typeof E[k] === 'number' ? +v : v; speichern(); optionen(); ton.laut(); BLICK.helligkeit.value = E.hell; gegnerStellen(); });
let zurueck = 'menue'; for (const b of document.querySelectorAll('[data-tu]')) b.addEventListener('click', () => { const t = b.dataset.tu; if (t === 'los') los(); if (t === 'optionen') { zurueck = spiel.zustand === 'pause' ? 'pausenmenue' : 'menue'; optionen(); zeige('optionen'); } if (t === 'zurueck') { if (zurueck === 'los') los(); else zeige(zurueck); } if (t === 'zu') fensterZu(); if (t === 'menue') { spiel.zustand = 'menue'; $('schwarz').className = 'weg'; fensterZu(); hand.los(); zeige('menue'); if (ton.ctx) ton.ctx.resume(); } });
addEventListener('resize', groesse); addEventListener('orientationchange', () => setTimeout(groesse, 250)); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('tasten').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) zahlTippen(b.dataset.z); });
Object.assign(spiel, { laerm, saatSetzen, aufwachen, zahlTippen, schluss, fehler, tasche, E, ein, bild, los, pause, schreckStart, schreckEnde, greifen, tick: (n, f = () => {}) => { const r = renderer.render; renderer.render = () => {}; for (let i = 0; i < n; i++) { f(i); bild(1 / 60); } renderer.render = r; }, info: () => ({ aufrufe: renderer.info.render.calls, dreiecke: renderer.info.render.triangles, ziel: ziel && ziel.art, schreck: schreck && schreck.t, griff: griffTuer && griffTuer.id, arbeit: arbeit && arbeit.t, was: ziel && (ziel.g ? ziel.g.id : ziel.ding ? ziel.ding.art : ziel.tuer.id) }) });
for (const [id, w] of [['halt', 'pausenmenue'], ['einst', 'optionen']]) { $(id).addEventListener('touchend', (e) => { e.preventDefault(); pause(w); }); $(id).addEventListener('click', () => pause(w)); } addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') pause(); });

eingabeStarten(leinwand, () => { if (spiel.zustand !== 'pause') ton.starten(); }); groesse();
bauen().then(() => { BLICK.helligkeit.value = E.hell; spiel.zustand = 'menue'; zeige('menue'); requestAnimationFrame(schleife); }).catch((e) => { $('ladetext').textContent = 'Fehler beim Laden: ' + e.message; console.error(e); });
