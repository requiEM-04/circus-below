// Lädt die Formen aus werkzeug/formen.py (eigenes, kleines Format) und macht daraus Netze mit Knochen
import * as THREE from 'three';

/** Datei holen; die Vorschau (werkzeug/vorschau.py) legt die Dateien stattdessen als Base64 in window.__DATEIEN */
export async function datei(n, art) {
  const e = window.__DATEIEN && window.__DATEIEN[n], r = e ? new Response(Uint8Array.from(atob(e), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': n.endsWith('webp') ? 'image/webp' : 'application/octet-stream' } }) : await fetch('assets/' + n + '?v=0.3.0');
  if (!r.ok) throw new Error(n + ' fehlt'); return r[art]();
}

export function formLesen(puffer) {
  const L = new DataView(puffer).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(puffer, 4, L))), n = kopf.n; let o = 4 + L;
  const nimm = (T, k) => { const a = new T(puffer, o, n * k); o += a.byteLength; return a; }, g = new THREE.BufferGeometry(), setze = (name, a, k, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, k, norm));
  setze('position', nimm(Float32Array, 3), 3); setze('normal', nimm(Int8Array, 4), 4, true); setze('color', nimm(Uint8Array, 4), 4, true); setze('stoff', nimm(Uint8Array, 4), 4, true); setze('skinIndex', nimm(Uint8Array, 4), 4); setze('skinWeight', nimm(Uint8Array, 4), 4, true);
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(new Uint32Array(puffer, o, kopf.dreiecke * 3)) : new Uint32Array(puffer, o, kopf.dreiecke * 3), 1)); g.computeBoundingSphere();
  return { geo: g, knochen: kopf.knochen };
}

// Knochen haben in Ruhe keine Drehung: Drehen heißt immer Drehen um die Achsen des Modells
export function gestalt(form, material) {
  const k = {}, liste = form.knochen.map((q) => { const b = new THREE.Bone(); b.name = q.name; k[q.name] = b; b.userData.ort = new THREE.Vector3(...q.ort); return b; });
  form.knochen.forEach((q, i) => { const b = liste[i]; b.position.copy(b.userData.ort); if (q.eltern) { b.position.sub(k[q.eltern].userData.ort); k[q.eltern].add(b); } b.userData.ruhe = b.position.clone(); });
  const m = new THREE.SkinnedMesh(form.geo, material); m.add(liste[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(liste)); m.frustumCulled = false;
  return { netz: m, k, wurzel: liste[0] };
}
