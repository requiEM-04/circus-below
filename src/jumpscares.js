// Jumpscares: je Eintrag ein Ablauf. Weitere kommen einfach dazu, gewählt wird zufällig (nie zweimal derselbe, sobald es mehrere gibt).
//   pose(d, t, k)  Drehungen d und Knochen k von Litze  kamera(t, x) -> { nah, hoch, seite, neig, wackel }  Lage des Gesichts vor den Augen in Metern
//   blick(t) -> { y, vor, nick, roll }  Bewegung der Augen dazu   stange(t, netz, richtung)  legt ihm das Rohr in die Hand
//   ton: [[Sekunde, Klang, Lautstärke, Tonhöhe]]   dunkel / rot / blitz (t) -> 0..1   schwarz = ab dieser Sekunde Bild aus   dauer = Sekunden bis zum Neustart
const w = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, raus = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3, zack = (t, f) => Math.sign(Math.sin(t * f)) * Math.abs(Math.sin(t * f * 1.7));

export const JUMPSCARES = {
  // Er reißt den Kopf herum, packt zu, schreit einem ins Gesicht und beißt
  zugriff: {
    dauer: 5.2, schwarz: 2.62,
    spritz: [[.62, .12, .2, .35], [1.45, .86, .7, .4], [2.45, .5, .52, 1.7], [2.55, .3, .4, 1.1]],
    ton: [[0, 'knarz', 1, 1.5], [.42, 'schlag', 1], [.44, 'schrei', 1], [.95, 'zuck', .8], [1.42, 'schlag', .55, 1.3], [2.44, 'biss', 1], [2.62, 'biss', .7, .7]],
    dunkel: (t) => t < .42 ? .55 * w(t / .1) : 0, rot: (t) => t < .42 ? 0 : .25 + .55 * w((t - 1.5) / .9), blitz: (t) => t > .42 && t < 2.62 ? (Math.sin(t * 71) > .1 ? 1 : 0) : 0,
    kamera(t) {
      if (t < .42) return { nah: 1.0 - .12 * w(t / .4), hoch: .10, seite: 0, neig: -.25 * w((t - .1) / .06), wackel: 0 };
      const s = t - .42, ruck = raus(s / .09), stoss = Math.max(0, Math.sin(s * 9.2)) ** 6 * .05, biss = w((t - 2.36) / .14);
      return { nah: .88 - .62 * ruck - stoss - .13 * biss + .012 * Math.sin(s * 40), hoch: .055 - .02 * biss, seite: .025 * Math.sin(s * 7.3), neig: .16 * Math.sin(s * 8.1) + .10 * zack(s, 23), wackel: (1 - .5 * w(s / 1.6)) * (1 + biss) };
    },
    pose(d, t, k) {
      const p = t < .42 ? 0 : raus((t - .42) / .10), s = Math.max(0, t - .42), biss = w((t - 2.44) / .07), auf = p * (1 - biss);
      d.kiefer.x = .08 + auf * (.36 + .08 * Math.sin(s * 47)) - biss * .05; d.kopf.x = -.05 - auf * .20 + biss * .15; d.kopf.y = t < .42 ? 0 : zack(s, 31) * .06 * p; d.kopf.z = t < .42 ? .35 * w((t - .1) / .06) : zack(s, 26) * .10 * p; d.hals.x = -.2 * p; d.hals.y = 0; d.hals.z = 0; d.bauch.x = .16 * p; d.brust.x = .22 * p; d.brust.y = .06 * Math.sin(s * 15) * p;
      // Hände packen links und rechts am Bild vorbei: die Arme kugeln dafür aus den Schultern
      for (const [n, x] of [['L', 1], ['R', -1]]) {
        const r = Math.sin(s * 17 + x) * .05 * p; k['arm' + n].position.add({ x: -.075 * x * p, y: (.36 + r) * p, z: -.13 * p }); d['arm' + n].x = -.22 * p; d['arm' + n].z = .02 * x * p; d['arm' + n].y = 0; d['elle' + n].x = -1.95 * p + r; d['elle' + n].z = -.10 * x * p; d['hand' + n].x = .2 * p; d['hand' + n].z = .45 * x * p;
        for (let i = 0; i < 4; i++) { d['finger' + n + i].x = -.15 - p * (.10 + .30 * (Math.sin(s * 16 + i * .8) + 1) * .5); d['finger' + n + i].z = .35 * x * p; }
      }
    },
  },
  // Er hebt einen am Hals hoch, betrachtet einen ganz ruhig, legt den Kopf schief. Dann reißt er auf
  wuergen: {
    dauer: 6, schwarz: 4.18, nimmt: .1, hell: 2,
    spritz: [[2.96, .2, .3, .5], [3.3, .8, .6, .6], [3.62, .4, .25, .7], [4.05, .5, .5, 1.9], [4.12, .7, .45, 1.2]],
    ton: [[0, 'schlag', .9, 1.2], [.08, 'wuerg', .9], [.5, 'atem', 1], [1.15, 'wuerg', .8, .9], [1.35, 'knarz', 1, .8], [2.2, 'satz', 1.2, 1], [2.88, 'schlag', 1], [2.9, 'schrei', 1, 1.12], [3.3, 'biss', .6, 1.2], [3.6, 'schmatz', 1], [4.02, 'biss', 1], [4.16, 'biss', .8, .7]],
    dunkel: (t) => t < .12 ? .8 * (1 - t / .12) : t < 2.88 ? .22 + .30 * w((t - .8) / 2) : 0, rot: (t) => t < 2.88 ? .22 * w((t - .6) / 2) : .35 + .5 * w((t - 3.3) / .7), blitz: (t) => t > 2.88 && t < 4.18 ? (Math.sin(t * 77) > 0 ? 1 : 0) : t > .1 ? .75 : 0,
    blick(t) { const h = raus(t / .5) * (1 - .25 * w((t - 2.88) / .1)); return { y: .38 * h + .008 * Math.sin(t * 11), vor: 0, nick: -.30 * h, roll: .05 * Math.sin(t * 2.1) * h }; },
    kamera(t) { const a = raus(t / .22), s = Math.max(0, t - 2.88), auf = raus(s / .08), biss = w((t - 3.96) / .1); return { nah: 1.0 - .46 * a - .16 * w((t - 1.0) / 1.7) - .10 * auf - .10 * biss + .01 * Math.sin(s * 44) * auf, hoch: .17 + .06 * auf, seite: .05 * Math.sin(t * .9) * (1 - auf) + .02 * Math.sin(s * 9) * auf, neig: .05 * Math.sin(t * 1.3) + .14 * Math.sin(s * 9.3) * auf, wackel: t < .3 ? .9 * (1 - t / .3) : .07 + auf * (1 - .4 * w(s)) }; },
    pose(d, t, k) {
      const p = raus(t / .2), s = Math.max(0, t - 2.88), auf = raus(s / .07), biss = w((t - 3.98) / .07), schief = w((t - 1.3) / .5) * (1 - auf), spalt = w((t - 2.1) / .75) * (1 - auf);
      d.kiefer.x = .06 + spalt * .22 + auf * (.44 + .07 * Math.sin(s * 51)) * (1 - biss); d.kopf.z = .15 + schief * .78 + auf * zack(s, 27) * .13; d.kopf.x = .12 - .3 * auf + .18 * biss; d.kopf.y = -.12 * schief + auf * zack(s, 33) * .07; d.hals.x = -.15 * p - .1 * auf; d.hals.z = schief * .14; d.hals.y = 0; d.bauch.x = .05; d.brust.x = .10 + .14 * auf; d.brust.y = .03 * Math.sin(t * 1.7);
      // beide Hände am Hals, unten im Bild, die Finger drücken zu
      for (const [n, x] of [['L', 1], ['R', -1]]) { k['arm' + n].position.add({ x: -.02 * x * p, y: .20 * p, z: .0 }); d['arm' + n].x = -1.15 * p; d['arm' + n].z = -.10 * x * p; d['arm' + n].y = 0; d['elle' + n].x = -.55 * p + .02 * Math.sin(t * 23); d['elle' + n].z = -.34 * x * p; d['hand' + n].x = -.35 * p; d['hand' + n].z = .1 * x; const druck = .35 + .35 * w((t - .8) / 1.6) + .05 * Math.sin(t * 19); for (let i = 0; i < 4; i++) { d['finger' + n + i].x = -druck - .1 * i; d['finger' + n + i].z = -.1 * x; } }
    },
  },
  // Er wirft einen auf den Rücken, steht über einem und holt mit dem Rohr aus
  boden: {
    dauer: 5.8, schwarz: 3.74, nimmt: .18, hell: 2.3,
    spritz: [[.30, .75, .8, .4], [2.06, .15, .35, .8], [2.08, .3, .6, .5], [3.66, .5, .5, 2.0], [3.70, .35, .6, 1.3]],
    ton: [[0, 'stoss', 1], [.28, 'schlag', .9, .9], [.5, 'ausser', .8, 1.2], [.75, 'metall', .8, .7], [1.05, 'lachen', 1.1], [1.98, 'schlag', .9, 1.3], [2.0, 'metall', 1, .8], [2.03, 'biss', .6, 1.3], [2.45, 'schrei', 1, .9], [3.6, 'metall', .9, .6], [3.62, 'biss', 1], [3.72, 'schlag', 1, .7]],
    dunkel: (t) => t < .30 ? 0 : t < .55 ? .75 * (1 - w((t - .3) / .25)) : .05, rot: (t) => t < 1.98 ? .05 : .22 + .5 * w((t - 2.5) / 1), blitz: (t) => t > 1.98 && t < 2.1 || t > 2.45 && t < 3.74 && Math.sin(t * 69) > 0 ? 1 : .5,
    blick(t) { const f = Math.min(1, (t / .30) ** 2), ab = t > .30 ? .05 * Math.exp(-(t - .3) * 7) * Math.abs(Math.sin((t - .3) * 17)) : 0; return { y: -1.28 * f + ab, vor: 0, nick: .98 * f - .06 * w((t - 1.98) / .1), roll: .38 * Math.sin(f * Math.PI) - .12 * f + .22 * w((t - 1.98) / .08) * (1 - .5 * w((t - 2.1) / .5)) }; },
    kamera(t) { const s = Math.max(0, t - 2.45), nah = raus(s / .12); return { nah: .46 - .16 * nah, hoch: .25 - .80 * w(t / .5) - .36 * nah - .03 * Math.sin(s * 8) + .03 * Math.sin(t * 1.9), seite: .05 * Math.sin(t * 1.1), neig: 0, wackel: t < .5 ? .9 : Math.max(nah * .8, t > 1.98 ? Math.exp(-(t - 1.98) * 5) * 1.2 : .05, w((t - 3.6) / .06)) }; },
    pose(d, t, k) {
      const s = Math.max(0, t - 2.45), nah = raus(s / .12), hol = w((t - .9) / .9) * (1 - w((t - 1.90) / .09)) + w((t - 3.0) / .5) * (1 - w((t - 3.56) / .07)), hieb = w((t - 1.90) / .09) * (1 - w((t - 2.3) / .6)) + w((t - 3.56) / .07);
      d.bauch.x = .48 + .14 * nah; d.brust.x = .50 + .16 * nah; d.brust.y = .30 * hol - .25 * hieb; d.hals.x = .10; d.hals.y = d.hals.z = 0; d.kopf.x = .12 - .42 * nah + .05 * Math.sin(t * 3); d.kopf.z = .30 * Math.sin(t * 1.3 + 1) * (1 - nah) + zack(s, 26) * .11 * nah; d.kopf.y = zack(s, 31) * .06 * nah; d.kiefer.x = .12 + .22 * w((t - 1) / .4) * (.6 + .4 * Math.sin(t * 24)) * (1 - nah) + nah * (.44 + .07 * Math.sin(s * 47));
      d.armR.x = -.9 - 1.55 * hol - .25 * hieb; d.armR.z = -.35 * hol; d.elleR.x = -.25 - 1.0 * hol + .15 * hieb; d.elleR.z = 0; d.handR.x = -.2; d.armL.x = -.75 - .35 * nah; d.armL.z = .25 * (1 - nah); d.elleL.x = -.35 - .5 * nah; d.handL.x = .3; for (let i = 0; i < 4; i++) { d['fingerR' + i].x = -1.35; d['fingerL' + i].x = -.3 - .25 * Math.sin(t * 5 + i); }
    },
    stange(t, netz, soll) { const hol = w((t - .9) / .9) * (1 - w((t - 1.90) / .09)) + w((t - 3.0) / .5) * (1 - w((t - 3.56) / .07)); netz.rotation.set(0, soll, 0, 'YXZ'); netz.rotateX(-.95 - 1.35 * hol); netz.rotateZ(-.16 + .1 * hol); },
  },
};
let letzter = '';
export function waehlen(name) { const n = Object.keys(JUMPSCARES), rest = n.length > 1 ? n.filter((q) => q !== letzter) : n; return JUMPSCARES[letzter = name || rest[Math.random() * rest.length | 0]]; }
