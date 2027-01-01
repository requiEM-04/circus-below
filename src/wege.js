// Wegesuche für den Verfolger: Raster je Stockwerk, Treppen verbinden. Türen zählen als Weg, er macht sie selbst auf.
import { Raum, GRENZE } from './raum.js?v=0.3.0';
const M = .15, NX = 88, NZ = 70, NE = 3, N = NX * NZ;
export class Wege {
  constructor(raum, r = .29) {
    this.raum = raum; const f = this.frei = new Uint8Array(N * NE), p = { x: 0, z: 0 }; this.weit = new Uint8Array(N * NE);
    for (let e = -1; e <= 1; e++) for (let k = 0; k < N; k++) { const x = this.px(k), z = this.pz(k); if (raum.name(e, x, z) === null) continue; for (const [q, feld] of [[r, f], [r + .17, this.weit]]) { p.x = x; p.z = z; let ok = true; for (const [x0, z0, x1, z1, , s] of raum.waende[e]) if (!s && Raum.stoss(p, q, x0, z0, x1, z1)) { ok = false; break; } if (ok) for (const c of raum.kaesten[e]) if (Raum.stoss(p, q, c.x0, c.z0, c.x1, c.z1)) { ok = false; break; } feld[(e + 1) * N + k] = ok ? 1 : 0; } }
    // nur was vom Flur aus erreichbar ist
    this.g = new Float32Array(N * NE); this.von = new Int32Array(N * NE); this.stempel = new Uint32Array(N * NE); this.nr = 0; const s = this.zelle(0, 7.8, 5); this.erreichbar = new Uint8Array(N * NE); const st = [s]; this.erreichbar[s] = 1; while (st.length) this.nachbarn(st.pop(), (n) => { if (!this.erreichbar[n]) { this.erreichbar[n] = 1; st.push(n); } });
  }
  px(k) { return (k % NX + .5) * M; } pz(k) { return ((k / NX | 0) + .5) * M; }
  zelle(e, x, z) { return (e + 1) * N + Math.min(NZ - 1, Math.max(0, z / M | 0)) * NX + Math.min(NX - 1, Math.max(0, x / M | 0)); }
  punkt(c) { const k = c % N; return { e: (c / N | 0) - 1, x: this.px(k), z: this.pz(k) }; }
  nachbarn(c, f) {
    const k = c % N, e = c / N | 0, i = k % NX, j = k / NX | 0;
    for (const [a, b, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]) {
      const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; if (w > 1 && !(this.frei[e * N + j * NX + x] && this.frei[e * N + z * NX + i])) continue;
      const ne = b ? this.raum.wechsel(e - 1, this.px(k), this.pz(k), (z + .5) * M) + 1 : e, n = ne * N + z * NX + x; if (this.frei[n]) f(n, w);
    }
  }
  /** nächste begehbare Zelle */
  nah(e, x, z, weit = 14) { const c = this.zelle(e, x, z); if (this.erreichbar[c]) return c; const k = c % N, i = k % NX, j = k / NX | 0; let best = -1, bd = 1e9; for (let b = -weit; b <= weit; b++) for (let a = -weit; a <= weit; a++) { const X = i + a, Z = j + b; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const n = (e + 1) * N + Z * NX + X, d = a * a + b * b; if (d < bd && this.erreichbar[n]) { bd = d; best = n; } } return best; }
  /** Liste von Punkten { e, x, z } oder null */
  suche(a, b) {
    const s = this.nah(a.e, a.x, a.z), t = this.nah(b.e, b.x, b.z, 24); if (s < 0 || t < 0) return null; const nr = ++this.nr, { g, von, stempel } = this, zp = this.punkt(t), h = (c) => { const p = this.punkt(c), de = Math.abs(p.e - zp.e); return de ? (Math.abs(p.x - 6.2) + Math.abs(zp.x - 6.2)) / M * .7 + de * 20 : Math.hypot(p.x - zp.x, p.z - zp.z) / M; };
    const H = [], W = [], rein = (c, w) => { let i = H.length; H.push(c); W.push(w); while (i) { const q = (i - 1) >> 1; if (W[q] <= w) break; H[i] = H[q]; W[i] = W[q]; i = q; } H[i] = c; W[i] = w; }, raus = () => { const c = H[0], lc = H.pop(), lw = W.pop(), n = H.length; if (n) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && W[k + 1] < W[k]) k++; if (W[k] >= lw) break; H[i] = H[k]; W[i] = W[k]; i = k; } H[i] = lc; W[i] = lw; } return c; };
    g[s] = 0; von[s] = -1; stempel[s] = nr; rein(s, h(s)); const zu = this.zu = this.zu || new Uint32Array(N * NE);
    while (H.length) { const c = raus(); if (c === t) { const o = []; for (let q = t; q >= 0; q = von[q]) o.push(this.punkt(q)); return o.reverse(); } if (zu[c] === nr) continue; zu[c] = nr; this.nachbarn(c, (n, w) => { const q = g[c] + w * (this.weit[n] ? 1 : 1.9); if (stempel[n] !== nr || q < g[n]) { stempel[n] = nr; g[n] = q; von[n] = c; rein(n, q + h(n)); } }); }
    return null;
  }
  /** gerade begehbar, ohne Stockwerkwechsel */
  gerade(a, b) { if (a.e !== b.e) return false; const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / .07); for (let i = 1; i <= n; i++) { const t = i / n; if (!this.frei[this.zelle(a.e, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)]) return false; } return true; }
  zufall(raumName) { const r = this.raum.plan.raeume[raumName]; for (let i = 0; i < 60; i++) { const c = this.zelle(r.e, r.x[0] + Math.random() * (r.x[1] - r.x[0]), r.z[0] + Math.random() * (r.z[1] - r.z[0])); if (this.erreichbar[c]) return this.punkt(c); } return null; }
}
export { GRENZE };
