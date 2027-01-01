// Jumpscares: je Eintrag ein Ablauf. Weitere kommen einfach dazu, gewählt wird zufällig (nie zweimal derselbe, sobald es mehrere gibt).
//   pose(d, t, k)  Drehungen d und Knochen k von Litze  kamera(t, x) -> { nah, hoch, seite, neig, wackel }  Lage des Gesichts vor den Augen in Metern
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
};
let letzter = '';
export function waehlen(name) { const n = Object.keys(JUMPSCARES), rest = n.length > 1 ? n.filter((q) => q !== letzter) : n; return JUMPSCARES[letzter = name || rest[Math.random() * rest.length | 0]]; }
