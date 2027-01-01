// Circus Below: Ablauf, Welt, Greifen, Jumpscare
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BLICK, Proben, raumStoff, glattStoff, formStoff, neueProbe } from './stoff.js?v=0.1.1';
import { datei, formLesen, gestalt } from './form.js?v=0.1.1';
import { Raum } from './raum.js?v=0.1.1';
import { Tuer, TUER } from './tuer.js?v=0.1.1';
import { Spieler } from './spieler.js?v=0.1.1';
import { Hand, Beine } from './koerper.js?v=0.1.1';
import { Litze } from './litze.js?v=0.1.1';
import { waehlen } from './jumpscares.js?v=0.1.1';
import { ein, eingabeStarten, bildEnde, leeren, greifZeigen, mass } from './eingabe.js?v=0.1.1';
import { E, speichern, wackel } from './einstellungen.js?v=0.1.1';
import { Ton } from './ton.js?v=0.1.1';

const $ = (id) => document.getElementById(id), DEG = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), klemm = (x, a, b) => Math.min(b, Math.max(a, x)), winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const spiel = window.__cb = { zustand: 'laden', zeit: 0 }, ton = spiel.ton = new Ton();
let renderer, szene, kamera, spieler, raum, tueren, hand, beine, litze, proben, dinge = [], lampe, scheine = [], ziel = null, griffTuer = null, nimmt = null, schreck = null, ruettel = 0, neigung = 0, schrittHub = 0, hinweisUhr = 0, hinweise = new Set(), knarrWeg = 0, tropfUhr = 4;
const leinwand = $('leinwand'), menueBlick = { x: 11.2, y: 1.5, z: 16.4 };

async function bauen() {
  renderer = spiel.renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 2.3; renderer.info.autoReset = true;
  szene = spiel.szene = new THREE.Scene(); szene.background = new THREE.Color(0x020203); kamera = spiel.kamera = new THREE.PerspectiveCamera(60, 2, .03, 60); kamera.rotation.order = 'YXZ'; szene.add(kamera); lampe = new THREE.PointLight(0xfff0dd, .4, 5, 1.6); lampe.position.set(.05, .06, .05); kamera.add(lampe);
  const fort = (() => { let n = 0; return (p) => p.then((x) => { $('ladebalken').style.transform = `scaleX(${++n / 11})`; return x; }); })(), form = (n) => fort(datei(n + '.form', 'arrayBuffer')).then(formLesen);
  const [plan, licht, pb, welt, lichtBild, fHand, fBeine, fLitze, fGriff, fSchl, fSich, fLat] = await Promise.all([fort(datei('plan.json', 'json')), fort(datei('licht.json', 'json')), fort(datei('proben.bin', 'arrayBuffer')), fort(datei('welt.glb', 'arrayBuffer')), fort(datei('licht.webp', 'blob')), ...['hand', 'beine', 'litze', 'griff', 'schluessel', 'sicherung', 'laterne'].map(form)]);
  spiel.plan = plan; proben = new Proben(new Float32Array(pb), licht);
  const img = new Image(); img.src = URL.createObjectURL(lichtBild); await img.decode(); const lm = new THREE.Texture(img); lm.channel = 1; lm.colorSpace = THREE.SRGBColorSpace; lm.flipY = false; lm.generateMipmaps = false; lm.minFilter = THREE.LinearFilter; lm.needsUpdate = true;
  const grau = { boden: raumStoff(0x8a8a8a, lm, licht.max), wand: raumStoff(0x9d9d9d, lm, licht.max), decke: raumStoff(0x8f8f8f, lm, licht.max), rahmen: raumStoff(0x6a6a6a, lm, licht.max, { roughness: .6 }), schirm: raumStoff(0x3c3c3c, lm, licht.max, { side: THREE.DoubleSide }), rohr: raumStoff(0x555555, lm, licht.max) };
  const glb = await new GLTFLoader().parseAsync(welt, ''); glb.scene.traverse((o) => { if (!o.isMesh) return; const [r, s] = o.material.name.split('|'); if (s === 'lampe') { const l = plan.lampen.find((q) => q.raum === r); o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(...l.farbe).multiplyScalar(5) }); } else o.material = grau[s]; }); szene.add(glb.scene);
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const x2 = sc.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.18, 'rgba(255,255,255,.17)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64); const st = new THREE.CanvasTexture(sc);
  plan.lampen.forEach((l, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, color: new THREE.Color(...l.farbe), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: .55 })); m.position.set(...licht.lampen[i]); m.scale.setScalar(l.watt > 100 ? 1.5 : .9); szene.add(m); scheine.push(m); });
  raum = spiel.raum = new Raum(plan); tueren = spiel.tueren = plan.durchgaenge.filter((d) => d.art === 'tuer').map((d) => tuerBauen(new Tuer(d), fGriff));
  spieler = spiel.spieler = new Spieler(raum, tueren); hand = spiel.hand = new Hand(fHand, kamera); beine = spiel.beine = new Beine(fBeine); szene.add(beine.gruppe); litze = spiel.litze = new Litze(fLitze); szene.add(litze.gruppe); litze.beiTon = (n) => { ton.spielen(n, { ort: litze.gruppe.position, laut: .9 }); if (Math.random() < .7) ton.spielen('schelle', { ort: litze.gruppe.position, laut: .5 }); };
  const formen = { schluessel: fSchl, sicherung: fSich, laterne: fLat }; for (const d of plan.dinge) { const p = neueProbe(), g = gestalt(formen[d.art], formStoff(p)).netz, box = new THREE.Box3().setFromBufferAttribute(g.geometry.attributes.position), o = { art: d.art, netz: g, probe: p, vy: 0, unten: -box.min.y, mitte: box.getCenter(V()).y, start: d, fest: true }; g.position.set(d.x, d.y + o.unten, d.z); g.rotation.y = d.gier; szene.add(g); dinge.push(o); }
  spiel.dinge = dinge; litzeStellen(); groesse(); spieler.setzen(plan.start);
  // alles einmal zeichnen lassen, damit der erste Blick nicht hängt
  const alt = []; szene.traverse((o) => { if (o.frustumCulled) { alt.push(o); o.frustumCulled = false; } }); bild(1 / 60); alt.forEach((o) => { o.frustumCulled = true; });
}

function tuerBauen(t, fGriff) {
  const g = new THREE.Group(), p = neueProbe(), b = t.breite, d = TUER.dicke, h = t.hoehe - .02, stoff = glattStoff(p, 0x6f6f6f, .75), teil = (w, hh, dd, x, y, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dd), stoff); m.position.set(x, y, z); g.add(m); };
  // Rahmen mit zwei zurückgesetzten Füllungen, lokal: Band im Ursprung, Kante bei +x
  teil(.13, h, d, .065 + .005, h / 2 + .01); teil(.13, h, d, b - .065, h / 2 + .01); for (const [y, q] of [[.12, .22], [1.0, .16], [h - .07, .14]]) teil(b - .27, q, d, b / 2 + .0025, y + .01); teil(b - .27, h - .1, d * .45, b / 2 + .0025, h / 2 + .01);
  t.drueck = [1, -1].map((s) => { const n = gestalt(fGriff, formStoff(p)).netz, r = new THREE.Group(); n.frustumCulled = false; r.add(n); r.position.set(b - .075, 1.12, s * d / 2); if (s < 0) { n.scale.z = -1; n.material.side = THREE.DoubleSide; } g.add(r); return r; });
  g.position.set(t.hx, 0, t.hz); t.gruppe = g; t.probe = p; szene.add(g); return t;
}
function litzeStellen() { const l = spiel.plan.litze; litze.gruppe.position.set(l.x, 0, l.z); litze.gruppe.rotation.set(0, l.gier, 0); litze.regung = null; litze.naechste = 6; }

// ---------- Greifen ----------
const RICHT = V();
function zielSuchen() {
  const a = kamera.getWorldPosition(V()), r = kamera.getWorldDirection(RICHT); let best = null, bd = 9;
  for (const d of dinge) { if (d.inHand) continue; const p = d.netz.position.clone(); p.y += d.mitte; const v = p.clone().sub(a), t = v.dot(r); if (t < .1 || t > 2.15) continue; const ab = v.addScaledVector(r, -t).length(); if (ab < .11 + .045 * t && t < bd && raum.frei(a.x, a.z, p.x, p.z)) { best = { art: 'ding', ding: d }; bd = t; } }
  if (best) return best;
  for (const t of tueren) {
    const [nx, nz] = t.normale(), [ux, uz] = t.richtung(), nenn = r.x * nx + r.z * nz, h = (t.hx - a.x) * nx + (t.hz - a.z) * nz; let w, q, y; if (Math.abs(nenn) > .05) { w = h / nenn; q = (a.x + r.x * w - t.hx) * ux + (a.z + r.z * w - t.hz) * uz; y = a.y + r.y * w; if (w < 0) continue; }
    if (w === undefined || q < -.05 || q > t.breite + .12 || y < .1 || y > t.hoehe) { // schmale Kante: Klinke selbst anvisiert?
      const [gx, gz] = t.punkt(t.breite - .1), v = V(gx - a.x, 1.12 - a.y, gz - a.z), l = v.length(); if (l > 1.5 || v.normalize().angleTo(r) > .16) continue; w = l; q = t.breite - .1; }
    const [gx, gz] = t.punkt(t.breite - .12), weit = Math.hypot(gx - a.x, gz - a.z); if (w < bd && w < 1.75 && weit < 1.6 && (raum.frei(a.x, a.z, gx, gz) || Math.abs(t.winkel) < .4)) { best = { art: 'tuer', tuer: t, r: klemm(q, .45, t.breite) }; bd = w; }
  }
  return best;
}
function handAnTuer(t) { // Hand liegt auf der Klinke, auf der Seite des Spielers
  const s = t.abstand(spieler.x, spieler.z).seite, [nx, nz] = t.normale(), [ux, uz] = t.richtung(), [gx, gz] = t.punkt(t.breite - .135), k = t.klinke;
  hand.hin('tuer', V(gx + nx * s * (TUER.dicke / 2 + .058), 1.142 - k * .022, gz + nz * s * (TUER.dicke / 2 + .058)), V(-nx * s, -.22 - k * .2, -nz * s).addScaledVector(V(ux, 0, uz), -.12), V(nx * s * .25, 1, nz * s * .25), 'faust');
}
function greifen() {
  if (nimmt) return;
  if (ziel && ziel.art === 'tuer') { griffTuer = ziel.tuer; griffTuer.fassen(ziel.r, spieler.gier); ton.spielen(Math.abs(griffTuer.winkel) < .01 ? 'klinke' : 'greifen', { laut: .6 }); if (hand.ding) hand.ding.netz.visible = false; }
  else if (ziel && ziel.art === 'ding') { if (hand.ding) ablegen(); nimmt = { d: ziel.ding, t: 0 }; ton.spielen('greifen', { laut: .5 }); }
  else if (hand.ding) ablegen();
}
function tuerLos() { if (!griffTuer) return; griffTuer.loslassen(); griffTuer = null; hand.los(); if (hand.ding) hand.ding.netz.visible = true; }
const IN_HAND = { schluessel: [[.004, .068, -.030], [0, 0, 1.57], [1.2, 0, 0]], sicherung: [[.002, .070, -.034], [0, 0, 0]], laterne: [[.0, .072, -.030], [0, 0, 0]] };
function nehmen(d) { d.inHand = true; d.fest = true; hand.ding = d; hand.traeger.add(d.netz); const [o] = IN_HAND[d.art]; d.netz.position.set(...o); d.netz.rotation.set(0, 0, 0); d.netz.renderOrder = 11; d.netz.material.transparent = true; if (d.art === 'schluessel') d.netz.rotation.set(1.57, 0, 1.57); if (d.art === 'laterne') d.netz.position.y -= 0; ton.spielen('greifen', { laut: .6, hoehe: 1.3 }); }
function ablegen() { const d = hand.ding; hand.ding = null; d.inHand = false; const p = d.netz.getWorldPosition(V()), q = { x: p.x, z: p.z }; raum.schieben(q, .10, true); if (!raum.frei(spieler.x, spieler.z, q.x, q.z)) { q.x = spieler.x; q.z = spieler.z; } szene.attach(d.netz); d.netz.position.set(q.x, Math.max(p.y - .1, .1), q.z); d.netz.rotation.set(0, spieler.gier, 0); d.netz.scale.setScalar(1); d.netz.renderOrder = 0; d.netz.material.transparent = false; d.vy = 0; d.fest = false; hand.netz.renderOrder = 10; }

function hinweis(id, text) { if (hinweise.has(id)) return; hinweise.add(id); $('hinweis').textContent = text; $('hinweis').classList.add('da'); hinweisUhr = 4.5; }

// ---------- Jumpscare ----------
function schreckStart(name) { if (schreck) return; tuerLos(); nimmt = null; hand.los(); schreck = { s: waehlen(name), t: 0, n: 0, x: kamera.position.clone(), gier: spieler.gier, nick: spieler.nick }; ton.daempfen(0, .03); document.body.classList.add('schreck'); }
const GES = V(), ZIELP = V();
function schreckBild(dt) {
  const c = schreck, s = c.s, t = c.t += dt; while (c.n < s.ton.length && s.ton[c.n][0] <= t) { const [, n, l, h] = s.ton[c.n++]; ton.spielen(n, { laut: l, hoehe: h || 1, hall: 1 }); }
  const k = s.kamera(t), w = wackel(), g = litze.gruppe, dx = g.position.x - c.x.x, dz = g.position.z - c.x.z; if (!c.richt) c.richt = Math.atan2(-dx, -dz); const soll = c.richt, an = Math.min(1, t / .16);
  spieler.gier += winkel(soll - spieler.gier) * (1 - Math.exp(-dt * 22)); spieler.nick += (0 - spieler.nick) * (1 - Math.exp(-dt * 22)); g.rotation.y = soll; // Vorderseite zur Kamera
  litze.bild(dt, c.x, (d, kn) => s.pose(d, t, kn)); // danach die ganze Figur so schieben, dass das Gesicht vor den Augen sitzt
  GES.set(0, .135, .10); litze.k.kopf.localToWorld(GES); const f = V(-Math.sin(soll), 0, -Math.cos(soll)), q = V(Math.cos(soll), 0, -Math.sin(soll)); ZIELP.copy(c.x).addScaledVector(f, k.nah).addScaledVector(q, k.seite); ZIELP.y += k.hoch; ZIELP.sub(GES); if (t < .42) ZIELP.multiplyScalar(an * .5).setY(0); g.position.add(ZIELP); g.updateMatrixWorld(true);
  kamera.position.copy(c.x); const z = k.wackel * w; kamera.rotation.set(spieler.nick + z * .035 * Math.sin(t * 67), spieler.gier + z * .035 * Math.sin(t * 53 + 1), z * .05 * Math.sin(t * 41) + k.neig * (.3 + .7 * w)); kamera.position.x += z * .012 * Math.sin(t * 73); kamera.position.y += z * .014 * Math.sin(t * 61);
  BLICK.rot.value = s.rot(t) * .8; const bl = s.blitz(t); BLICK.helligkeit.value = E.hell * (1 - s.dunkel(t)) * (t < .42 ? 1 : E.blitze === 'voll' ? .30 + bl * .42 : .52); lampe.intensity = t < .42 ? .4 : .26;
  if (t > s.schwarz && !c.aus) { c.aus = true; $('schwarz').className = 'blut'; } if (t > s.dauer) { schreckEnde(); }
}
function schreckEnde() { schreck = null; document.body.classList.remove('schreck'); BLICK.rot.value = 0; BLICK.helligkeit.value = E.hell; lampe.intensity = .4; ton.daempfen(.16, .8); litzeStellen(); if (hand.ding) hand.ding.netz.visible = true; spieler.setzen(spiel.plan.start); for (const t of tueren) { t.winkel = 0; t.tempo = 0; } leeren(); $('schwarz').className = 'weg'; }

// ---------- Bild ----------
function schritt(dt) {
  const s = spieler; if (griffTuer) griffTuer.ziehen(ein.zugX / spiel.teile, ein.zugY / spiel.teile, .0105 * (.6 + .4 * E.empf));
  s.tick(dt, ein.mx, ein.mz, ein.rennen, griffTuer ? .62 : 1);
  for (const t of tueren) {
    const war = t.winkel; t.tick(dt, s); const [kx, kz] = t.punkt(.6), ort = { x: kx, z: kz }; if (t.ereignis) { const e = t.ereignis; t.ereignis = null; if (e !== 'stoss') ton.spielen(e, { ort, laut: e === 'zu' ? .75 : .9 }); if (e === 'klemmt' && t === griffTuer) { hinweis('klemmt', 'Du stehst im Weg. Geh ein Stück zurück, dann schwingt die Tür frei.'); ruettel = Math.max(ruettel, .25); } }
    const dw = Math.abs(t.winkel - war); if (dw) { knarrWeg += dw; if (knarrWeg > .16) { knarrWeg = 0; const v = dw / dt; if (v < 4.5) ton.spielen('knarr', { ort, laut: klemm(.12 + v * .22, 0, .6), hoehe: .85 + v * .12 }); } }
  }
  for (const e of s.ereignisse.splice(0)) { if (e === 'schritt') { const kr = s.tief > .5; ton.spielen(kr ? 'kriechen' : 'schritt', { laut: kr ? .35 : s.rennt ? .75 : .38, hoehe: s.rennt ? 1.06 : 1 }); schrittHub = s.rennt ? 1 : .5; } else if (e === 'ausser') ton.spielen('ausser', { laut: .7, hall: 0 }); else if (e.stoss) { ton.spielen('stoss', { laut: 1 }); ruettel = 1; const [x, z] = e.stoss.punkt(.6); spiel.letzterStoss = [x, z]; } }
  for (const d of dinge) if (!d.fest) { d.vy -= 9 * dt; d.netz.position.y += d.vy * dt; if (d.netz.position.y <= d.unten) { d.netz.position.y = d.unten; ton.spielen('ablegen', { ort: d.netz.position, laut: klemm(-d.vy * .3, .2, .9) }); if (d.vy < -1) d.vy *= -.22; else { d.vy = 0; d.fest = true; } } }
}
function bild(dt) {
  spiel.zeit += dt; BLICK.zeit.value = spiel.zeit % 10; const s = spieler, spielt = spiel.zustand === 'spiel', w = wackel();
  if (spiel.zustand === 'menue' || spiel.zustand === 'laden') { kamera.position.set(menueBlick.x, menueBlick.y, menueBlick.z); const l = litze.gruppe.position; kamera.lookAt(l.x + .75, 1.42, l.z - .1); hand.netz.visible = beine.gruppe.visible = false; litze.bild(dt, kamera.position); }
  else if (spielt && schreck) { schreckBild(dt); hand.netz.visible = beine.gruppe.visible = false; }
  else if (spielt) {
    hand.netz.visible = true; const emp = .30 * DEG * E.empf, g0 = s.gier, n0 = s.nick; s.gier -= ein.blickX * emp; s.nick = klemm(s.nick - ein.blickY * emp * .85, -80 * DEG, 80 * DEG);
    if (ein.greifNeu) greifen(); if (!ein.greift && griffTuer) tuerLos(); if (ein.kriechNeu) { if (s.kriecht && s.eng) hinweis('eng', 'Hier ist es zu niedrig zum Aufstehen.'); else s.kriecht = !s.kriecht; }
    const n = spiel.teile = Math.max(1, Math.ceil(dt / .0125)); let gp; if (griffTuer) { const [x, z] = griffTuer.punkt(griffTuer.griff.r); gp = Math.atan2(-(x - s.x), -(z - s.z)); } for (let i = 0; i < n; i++) schritt(dt / n);
    if (griffTuer) { // der Blick geht ein Stück mit der Tür mit, damit das Fadenkreuz auf ihr bleibt
      const [x, z] = griffTuer.punkt(griffTuer.griff.r), neu = Math.atan2(-(x - s.x), -(z - s.z)); s.gier += klemm(winkel(neu - gp), -.12, .12) * .5; const [gx, gz] = griffTuer.punkt(griffTuer.breite - .1); if (Math.hypot(gx - s.x, gz - s.z) > 1.75 || Math.abs(winkel(neu - s.gier)) > 1.45) tuerLos(); else handAnTuer(griffTuer); s.nick += (Math.min(s.nick, -.24) - s.nick) * Math.min(1, dt * 5); }
    s.dGier = -winkel(s.gier - g0); s.dNick = s.nick - n0;
    if (nimmt) { nimmt.t += dt; const d = nimmt.d; if (!d.inHand) { const a = kamera.getWorldPosition(V()), p = d.netz.position.clone(); p.y += d.mitte; const f = p.clone().sub(a), l = f.length(); f.normalize(); p.copy(a).addScaledVector(f, Math.min(l, .82)); if (nimmt.t > .09) d.netz.position.lerp(p, 1 - Math.exp(-dt * 26)); /* das Ding kommt der Hand entgegen */ f.y -= .3; hand.hin('ding', p, f, V(-f.x * .4, 1, -f.z * .4), 'halten'); if (nimmt.t > .24) { nehmen(d); } } else if (nimmt.t > .34) { hand.los(); nimmt = null; } }
    schrittHub = Math.max(0, schrittHub - dt * 5); ruettel = Math.max(0, ruettel - dt * 3.2); const takt = s.weg / s.schritt * Math.PI, st = Math.min(1, s.tempo / 2.2) * w * (s.rennt ? 1.7 : s.tief > .5 ? .5 : 1), r = ruettel * ruettel * w;
    neigung += (klemm(-(s.vx * Math.cos(s.gier) - s.vz * Math.sin(s.gier)) * .006, -.02, .02) * w - neigung) * Math.min(1, dt * 7);
    const vor = .06; kamera.position.set(s.x - Math.sin(s.gier) * vor + Math.cos(s.gier) * Math.sin(takt) * .010 * st, s.auge - Math.abs(Math.cos(takt)) * .020 * st + r * .02 * Math.sin(spiel.zeit * 60), s.z - Math.cos(s.gier) * vor - Math.sin(s.gier) * Math.sin(takt) * .010 * st);
    kamera.rotation.set(s.nick + r * .03 * Math.sin(spiel.zeit * 47) - (s.tief > .02 && s.tief < .98 ? Math.sin(s.tief * Math.PI) * .10 * w : 0), s.gier + r * .02 * Math.sin(spiel.zeit * 39), neigung + Math.sin(takt) * .0035 * st + r * .03 * Math.sin(spiel.zeit * 31)); kamera.updateMatrixWorld(true);
    hand.bild(dt, s, w); beine.gruppe.visible = true; beine.bild(dt, s, 0); beine.gruppe.visible = beine.gruppe.visible && s.nick < -.25; litze.bild(dt, kamera.position);
    ziel = griffTuer || nimmt ? null : zielSuchen(); const art = griffTuer ? 'tuer' : ziel ? ziel.art : hand.ding ? 'ablegen' : ''; greifZeigen(art); $('kreuz').className = griffTuer || nimmt ? 'zu' : ziel ? 'da' : '';
    if (ziel && ziel.art === 'tuer') hinweis('tuer', 'Hand halten und zur Seite ziehen, an der die Tür hängt. Andersrum geht sie zu.'); if (spiel.zeitSpiel > 1.5 && s.weg < .3) hinweis('lauf', 'Links laufen, rechts umsehen. Stick weit nach vorn schieben: rennen.');
    spiel.zeitSpiel += dt; $('kraft').firstElementChild.style.transform = `scaleX(${s.kraft.toFixed(3)})`; $('kraft').className = (s.kraft < .995 ? 'da' : '') + (s.leer ? ' leer' : ''); $('kriech').classList.toggle('aktiv', s.kriecht);
    if ((tropfUhr -= dt) < 0) { tropfUhr = 5 + Math.random() * 11; ton.spielen('tropfen', { ort: { x: s.x + (Math.random() - .5) * 9, z: s.z + (Math.random() - .5) * 9 }, laut: .6 }); }
    const l = litze.gruppe.position; if (Math.hypot(l.x - s.x, l.z - s.z) < .74) schreckStart();
  }
  if (hinweisUhr > 0 && (hinweisUhr -= dt) <= 0) $('hinweis').classList.remove('da');
  ton.ohr = { x: kamera.position.x, z: kamera.position.z, gier: s.gier }; ton.vorrechnen();
  // Licht für alles Bewegte
  const kp = kamera.position; for (const p of [hand.probe, beine.probe]) proben.setzen(p, kp.x, p === hand.probe ? 1.2 : .6, kp.z, 1 - Math.exp(-dt * 9)); const lp = litze.gruppe.position; proben.setzen(litze.probe, lp.x, 1.3, lp.z, spiel.warm ? 1 - Math.exp(-dt * 9) : 1);
  for (const t of tueren) { t.gruppe.rotation.y = Math.atan2(-t.richtung()[1], t.richtung()[0]); const seite = spielt ? t.abstand(s.x, s.z).seite : 1; t.drueck.forEach((r) => { r.rotation.z = t.klinke * .5; }); const [x, z] = t.punkt(.5), [nx, nz] = t.normale(); proben.setzen(t.probe, x + nx * seite * .35, 1.1, z + nz * seite * .35, spiel.warm ? 1 - Math.exp(-dt * 6) : 1); }
  for (const d of dinge) { const q = d.inHand ? kp : d.netz.position; proben.setzen(d.probe, q.x, d.inHand ? 1.2 : .4, q.z, spiel.warm ? .2 : 1); } spiel.warm = true;
  renderer.render(szene, kamera); bildEnde();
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
function los() { ton.starten(); if (spiel.zustand === 'menue') { schreck = null; spieler.setzen(spiel.plan.start); litzeStellen(); spiel.zeitSpiel = 0; hinweise.clear(); $('schwarz').className = 'weg'; } spiel.zustand = 'spiel'; zeige(''); leeren(); ein.an = true; document.body.classList.add('spielt'); }
function pause() { if (spiel.zustand !== 'spiel' || schreck) return; tuerLos(); spiel.zustand = 'pause'; ein.an = false; leeren(); zeige('pausenmenue'); document.body.classList.remove('spielt'); if (document.pointerLockElement) document.exitPointerLock(); if (ton.ctx) ton.ctx.suspend(); }
function optionen() {
  const zeile = (k, n, w) => `<div class="zeile"><span>${n}</span><div>${w.map(([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(E[k]) === String(v) ? 'an' : ''}">${t}</button>`).join('')}</div></div>`;
  $('liste').innerHTML = zeile('empf', 'Umsehen', [[.6, 'Langsam'], [1, 'Normal'], [1.4, 'Schnell'], [1.9, 'Sehr schnell']]) + zeile('hell', 'Helligkeit', [[.8, 'Dunkel'], [1, 'Normal'], [1.4, 'Hell']]) + zeile('ton', 'Ton', [[0, 'Aus'], [.4, 'Leise'], [.8, 'Laut']]) + zeile('blitze', 'Blitze', [['voll', 'Voll'], ['gedaempft', 'Gedämpft']]) + zeile('wackeln', 'Wackeln', [['voll', 'Voll'], ['halb', 'Halb'], ['aus', 'Aus']]);
}
$('liste').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const { k, v } = b.dataset; E[k] = typeof E[k] === 'number' ? +v : v; speichern(); optionen(); ton.laut(); BLICK.helligkeit.value = E.hell; });
let zurueck = 'menue'; for (const b of document.querySelectorAll('[data-tu]')) b.addEventListener('click', () => { const t = b.dataset.tu; if (t === 'los') los(); if (t === 'optionen') { zurueck = spiel.zustand === 'pause' ? 'pausenmenue' : 'menue'; optionen(); zeige('optionen'); } if (t === 'zurueck') zeige(zurueck); if (t === 'menue') { spiel.zustand = 'menue'; litzeStellen(); hand.los(); zeige('menue'); if (ton.ctx) ton.ctx.resume(); } });
addEventListener('resize', groesse); addEventListener('orientationchange', () => setTimeout(groesse, 250)); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
Object.assign(spiel, { E, ein, bild, los, pause, schreckStart, schreckEnde, greifen, tick: (n, f = () => {}) => { const r = renderer.render; renderer.render = () => {}; for (let i = 0; i < n; i++) { f(i); bild(1 / 60); } renderer.render = r; }, info: () => ({ aufrufe: renderer.info.render.calls, dreiecke: renderer.info.render.triangles, ziel: ziel && ziel.art, schreck: schreck && schreck.t, griff: griffTuer && griffTuer.id }) });
$('halt').addEventListener('touchend', (e) => { e.preventDefault(); pause(); }); $('halt').addEventListener('click', pause); addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') pause(); });

eingabeStarten(leinwand, () => { if (spiel.zustand !== 'pause') ton.starten(); }); groesse();
bauen().then(() => { BLICK.helligkeit.value = E.hell; spiel.zustand = 'menue'; zeige('menue'); requestAnimationFrame(schleife); }).catch((e) => { $('ladetext').textContent = 'Fehler beim Laden: ' + e.message; console.error(e); });
