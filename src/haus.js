// Das Haus: liest welt.bin (werkzeug/welt.py), baut je Raum und Oberfläche ein Netz. Licht ist vorberechnet, Glanz der Lampen kommt je Bildpunkt dazu.
import * as THREE from 'three';
import { look, FEIN } from './stoff.js?v=0.2.0';

const TEX = { dielen: 2, tapete: 2, putz: 2, keller: 2, beton: 1, estrich: 1, fliese: 1, schach: 1, holz: 1, holzd: 1, stoff: 1, metall: 1, pappe: 1, kohle: 1 };
// Verstärkung der Farbe (neutrale Texturen liegen bei .5), Rauheit dazu, Metall, Stärke der Beule, Glanz der Umgebung
const ART = { dielen: [1, 0, 0, 1, .9], tapete: [1.75, 0, 0, .8, .4], putz: [1.9, 0, 0, .9, .3], keller: [1, 0, 0, 1.3, .4], beton: [1, 0, 0, 1, .4], estrich: [1, 0, 0, 1, .8], fliese: [1, 0, 0, 1, 1.1], schach: [1, 0, 0, 1, 1], holz: [1, 0, 0, 1, .4], holzd: [2, 0, 0, .7, 1], stoff: [2, 0, 0, 1, .25], metall: [2, 0, .25, .7, 1.2], pappe: [2, .05, 0, .6, .3], kohle: [2, 0, 0, 1.6, .8], glatt: [1, .16, 0, 0, 1.3], spiegel: [1, .05, .9, 0, 2.2] };
const LICHT = `
  vec3 basis = LICHTQUELLE; basis *= basis * uMax; float hell = dot( basis, vec3( 0.333 ) ); basis *= uStark; irradiance += basis + 0.0045;
  { vec3 lv = uLampe + vViewPosition; float d2 = max( dot( lv, lv ), 0.05 ); lv *= inversesqrt( d2 ); float nl = saturate( dot( geometryNormal, lv ) ); float frei = smoothstep( 0.25, 0.8, hell * d2 / max( uWatt * nl, 0.004 ) * 1.6 );
    reflectedLight.directSpecular += uLFarbe * uWatt * uStark * frei * nl / d2 * 5.5 * BRDF_GGX( lv, geometryViewDir, geometryNormal, material );
    vec3 r = reflect( -geometryViewDir, geometryNormal ); float auf = saturate( dot( r, normalize( uLampe + vViewPosition ) ) ); radiance += basis * uGlanz * ( 0.30 + 1.6 * pow( auf, 6.0 ) ); }`;
const HIMMEL = `
  vec3 wd = normalize( vWelt - cameraPosition ); float az = atan( wd.x, wd.z ) * 9.0, el = wd.y / max( 0.05, length( wd.xz ) );
  float baum = 0.10 + 0.16 * rau( vec3( az * 0.7, 1.0, 0.0 ) ) + 0.10 * rau( vec3( az * 3.1, 2.0, 0.0 ) ) + 0.05 * rau( vec3( az * 11.0, el * 20.0, 0.0 ) ); float wolke = rau( vec3( az * 0.5, el * 3.0, uZeit * 0.02 ) ) * 0.6 + rau( vec3( az * 1.4, el * 7.0, 3.0 ) ) * 0.4;
  vec3 h = mix( vec3( 0.030, 0.045, 0.075 ), vec3( 0.010, 0.016, 0.032 ), saturate( el ) ) * ( 0.6 + 0.9 * wolke ); h = mix( vec3( 0.0015, 0.0020, 0.0028 ), h, smoothstep( baum - 0.02, baum + 0.05, el ) );
  float schmier = rau( vWelt * 14.0 ) * 0.5 + rau( vWelt * vec3( 60.0, 9.0, 60.0 ) ) * 0.5; outgoingLight = h * 1.5 * ( 0.75 + 0.5 * schmier ) + vec3( 0.0025, 0.003, 0.004 ) * schmier + reflectedLight.directSpecular * 0.4;`;

export class Haus {
  constructor(szene) { this.gruppe = new THREE.Group(); szene.add(this.gruppe); this.raeume = {}; this.glut = []; }
  async laden(hole, plan, licht, renderer) {
    const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy()), bild = async (n, srgb, kachel) => { const u = URL.createObjectURL(await hole(n, 'blob')), i = new Image(); i.src = u; await i.decode(); URL.revokeObjectURL(u); const t = new THREE.Texture(i); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (kachel) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } t.needsUpdate = true; return t; };
    const namen = Object.keys(TEX), [puffer, l0, l1, l2, ...tex] = await Promise.all([hole('welt.bin', 'arrayBuffer'), bild('licht0.webp'), bild('licht1.webp'), bild('licht2.webp'), ...namen.flatMap((n) => [bild(n + '.webp', true, true), bild(n + '_n.webp', false, true)])]);
    this.tex = {}; namen.forEach((n, i) => { this.tex[n] = [tex[i * 2], tex[i * 2 + 1]]; }); this.karten = [l0, l1, l2]; this.licht = licht;
    plan.lampen.forEach((l, i) => { const e = plan.raeume[l.raum].e; this.raum(l.raum, e).lampe = { ort: new THREE.Vector3(licht.lampen[i][0], licht.lampen[i][1] - .05, licht.lampen[i][2]), farbe: new THREE.Color(...l.farbe), watt: l.watt / 24 }; });
    for (const T of plan.treppen) { const a = this.raum(T.id, T.e); a.lampe = this.raeume[T.oben].lampe; a.mit = T.oben; }
    const L = new DataView(puffer).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(puffer, 4, L)));
    for (const k of kopf) {
      let o = 4 + L + k.o; const nimm = (T, n) => { const a = new T(puffer, o, k.n * n); o += a.byteLength; return a; }, g = new THREE.BufferGeometry(), setze = (n, a, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm));
      const pos = nimm(Int16Array, 4); setze('position', pos, 4); setze('normal', nimm(Int8Array, 4), 4, true); setze('uv', nimm(Int16Array, 2), 2); setze('color', nimm(Uint8Array, 4), 4, true); if (k.art === 'k') setze('licht', nimm(Uint16Array, 2), 2, true); else setze('licht', nimm(Uint8Array, 4), 4, true);
      g.setIndex(new THREE.BufferAttribute(k.n < 65536 ? new Uint16Array(puffer, o, k.f * 3) : new Uint32Array(puffer, o, k.f * 3), 1)); const r = this.raum(k.raum, k.e), m = new THREE.Mesh(g, this.material(k.stoff, k.art, r, k.e));
      const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < k.n; i++) b.expandByPoint(v.set(pos[i * 4], pos[i * 4 + 1], pos[i * 4 + 2])); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingBox = b; m.scale.setScalar(1 / 4000); m.position.set(6.6, 1, 5.3); m.updateMatrix(); m.matrixAutoUpdate = false; m.userData = { stoff: k.stoff, e: k.e, raum: k.raum }; this.gruppe.add(m);
    }
  }
  raum(n, e) { return this.raeume[n] = this.raeume[n] || { name: n, e, stark: { value: 1 }, ziel: 1, flackern: 0, lampe: null }; }
  material(stoff, art, r, e) {
    if (stoff === 'glut' || stoff === 'schirm') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: stoff === 'schirm' ? THREE.DoubleSide : THREE.FrontSide }); m.onBeforeCompile = (s) => { look(s); s.uniforms.uStark = r.stark; s.fragmentShader = 'uniform float uStark;\n' + s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb = vColor.rgb * vColor.rgb * ${stoff === 'glut' ? '6.0' : '( 0.34 + 0.5 * vColor.r )'} * uStark;`); }; m.customProgramCacheKey = () => stoff; return m; }
    const A = ART[stoff] || ART.glatt, t = this.tex[stoff], m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: A[2], map: t ? t[0] : null, normalMap: t ? t[1] : null }); if (t) m.normalScale.setScalar(A[3]); const la = r.lampe || { ort: new THREE.Vector3(0, -50, 0), farbe: new THREE.Color(0), watt: 0 }, ort = new THREE.Vector3();
    m.onBeforeCompile = (s) => {
      look(s); Object.assign(s.uniforms, { uStark: r.stark, uLampe: { value: ort }, uLFarbe: { value: la.farbe }, uWatt: { value: la.watt }, uMax: { value: this.licht.max }, uGlanz: { value: A[4] }, uKarte: { value: this.karten[e + 1] } });
      s.vertexShader = (art === 'k' ? 'attribute vec2 licht; varying vec2 vLicht;' : 'attribute vec4 licht; varying vec3 vLicht;') + 'varying vec3 vWelt;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv /= 1500.0; vNormalMapUv /= 1500.0;\n#endif\n vLicht = licht' + (art === 'k' ? '' : '.rgb') + ';').replace('#include <project_vertex>', '#include <project_vertex>\n vWelt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      let f = s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.rgb * vColor.rgb * ${A[0].toFixed(3)};`)
        .replace('#include <roughnessmap_fragment>', t ? 'vec3 nr = texture2D( normalMap, vNormalMapUv ).xyz; float roughnessFactor = clamp( nr.z + ' + A[1].toFixed(2) + ', 0.08, 1.0 );' : 'float roughnessFactor = ' + Math.max(.08, A[1]).toFixed(2) + ' + 0.14 * rau( vWelt * 31.0 );')
        .replace('#include <lights_fragment_maps>', LICHT.replace('LICHTQUELLE', art === 'k' ? 'texture2D( uKarte, vLicht ).rgb' : 'vLicht')); if (t) f = f.replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3( nr.xy * 2.0 - 1.0, 0.0 ); mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) ); mapN.xy *= normalScale; normal = normalize( tbn * mapN );');
      if (stoff === 'scheibe') f = f.replace('#include <opaque_fragment>', HIMMEL + '\n#include <opaque_fragment>');
      s.fragmentShader = (art === 'k' ? 'varying vec2 vLicht; uniform sampler2D uKarte;' : 'varying vec3 vLicht;') + 'varying vec3 vWelt; uniform vec3 uLampe, uLFarbe; uniform float uStark, uWatt, uMax, uGlanz;\n' + FEIN + f;
    };
    m.customProgramCacheKey = () => 'haus' + art + stoff; m.onBeforeRender = (_, __, kam) => { ort.copy(la.ort).applyMatrix4(kam.matrixWorldInverse); }; return m;
  }
  /** Nur Stockwerke zeigen, die man sehen kann. auch = das Stockwerk am anderen Ende der Treppe */
  sicht(e, auch) { for (const m of this.gruppe.children) { const q = m.userData.e; m.visible = q === e || q === auch; } }
  /** Lampen: flackern = 0..1 je Raum */
  bild(dt, zeit) { for (const r of Object.values(this.raeume)) { if (r.mit) { r.stark.value = this.raeume[r.mit].stark.value * .5 + .5; continue; } const f = r.flackern, n = f > .02 ? (Math.sin(zeit * 41 + r.e) * Math.sin(zeit * 17.3) + Math.sin(zeit * 7.1) * .6 > 1.0 - 1.5 * f ? .12 : 1 - .25 * f * (Math.sin(zeit * 90) * .5 + .5)) : 1; r.stark.value += (r.ziel * n - r.stark.value) * Math.min(1, dt * 26); r.flackern = Math.max(0, f - dt * .7); } }
}
