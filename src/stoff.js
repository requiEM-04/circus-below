// Oberflächen und Bildlook. Umgebungslicht ist vorberechnet: Räume lesen die Licht-Textur, Bewegtes liest Licht-Proben.
import * as THREE from 'three';

// Tonwerte: weiche Schulter, kühle Schatten, Filmkorn gegen Streifen im Dunkeln (läuft im Material, kein Extra-Durchgang)
export const BLICK = { zeit: { value: 0 }, helligkeit: { value: 1 }, rot: { value: 0 }, groesse: { value: new THREE.Vector2(1, 1) } };
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, `
uniform float uZeit, uHell, uRot; uniform vec2 uGroesse;
vec3 CustomToneMapping( vec3 color ) {
  color = max( vec3( 0.0 ), color * toneMappingExposure * uHell );
  vec2 r = gl_FragCoord.xy / uGroesse - 0.5; color *= 1.0 - 0.95 * smoothstep( 0.10, 0.56, dot( r, r ) );
  vec3 k = ( color * ( 2.51 * color + 0.04 ) ) / ( color * ( 2.43 * color + 0.62 ) + 0.13 );
  float g = dot( k, vec3( 0.2126, 0.7152, 0.0722 ) );
  k = mix( vec3( g ), k, 0.90 ); k += ( 1.0 - smoothstep( 0.0, 0.3, g ) ) * vec3( -0.002, 0.0006, 0.004 );
  k = mix( k, vec3( g * 1.25 + 0.05, g * 0.10, g * 0.06 ), uRot );
  float n = fract( sin( dot( gl_FragCoord.xy + fract( uZeit ) * 91.7, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  return saturate( k + ( n - 0.5 ) * ( 0.007 + 0.03 * sqrt( max( g, 0.0 ) ) * ( 1.0 - g ) * 0.55 ) );
}`);
export function look(s) { s.uniforms.uZeit = BLICK.zeit; s.uniforms.uHell = BLICK.helligkeit; s.uniforms.uRot = BLICK.rot; s.uniforms.uGroesse = BLICK.groesse; }

export const neueProbe = () => ({ uP0: { value: new THREE.Vector3(.4, .4, .4) }, uPx: { value: new THREE.Vector3() }, uPy: { value: new THREE.Vector3(.2, .2, .2) }, uPz: { value: new THREE.Vector3() } });
const PROBE = `vec3 wN = inverseTransformDirection( geometryNormal, viewMatrix ), wV = inverseTransformDirection( reflect( -geometryViewDir, geometryNormal ), viewMatrix );
  float schatten = SCHATTEN; irradiance += ( max( vec3( 0.0 ), uP0 + uPx * wN.x + uPy * wN.y + uPz * wN.z ) + uP0 * 0.10 + 0.010 ) * schatten;
  // grobe Spiegelung aus denselben Proben: glatte Kabel und Metall bekommen Glanz
  vec3 spiegel = max( vec3( 0.0 ), uP0 + uPx * wV.x + uPy * wV.y + uPz * wV.z ); float scharf = 1.0 - material.roughness; spiegel *= mix( 0.75, 0.35 + 3.4 * pow( saturate( wV.y * 0.5 + 0.5 ), 10.0 ), scharf ) + scharf * 1.4 * smoothstep( 0.90, 0.97, wV.y );
  radiance += spiegel * schatten * 0.55;`;

// Feinheiten, die kein Eckpunkt trägt: Poren, Kratzer, Staub. Gerechnet am Ruhepunkt der Form, klebt also an der Haut
const HAUT = `
  float nah = 1.0 - smoothstep( 0.5, 1.2, length( vViewPosition ) ), haut = step( -0.0515, vOrt.y );
  vec3 pf = vOrt * mix( vec3( 1300.0, 1300.0, 1300.0 ), vec3( 2100.0, 1500.0, 2100.0 ), haut ); float f1 = rau( pf ), f2 = rau( vOrt * vec3( 900.0, 520.0, 900.0 ) + 7.0 ), f3 = rau( vOrt * 210.0 );
  float feinH = haut > 0.5 ? ( - 0.00011 * pow( 1.0 - f1, 3.0 ) - 0.00016 * abs( f2 - 0.5 ) ) : 0.0006 * ( sin( vOrt.y * 2600.0 ) * sin( atan( vOrt.z, vOrt.x ) * 110.0 ) * 0.4 + f1 * 0.5 );
  float feinR = haut * ( 0.16 * ( f2 - 0.5 ) - 0.10 * f3 + 0.02 ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.86 + 0.28 * f3, 0.76 + 0.46 * f3, 0.76 + 0.46 * f3 ), haut ) * ( 0.90 + 0.2 * f2 );`;
const GROB = `
  float nah = 1.0 - smoothstep( 1.6, 4.0, length( vViewPosition ) ), g1 = rau( vOrt * 46.0 ), g2 = rau( vOrt * 210.0 + 3.0 ), g3 = rau( vOrt * vec3( 900.0, 260.0, 900.0 ) );
  float dreck = smoothstep( 0.52, 0.86, g1 * 0.62 + g2 * 0.38 + ( 1.0 - vColor.a ) * 0.22 ); float feinH = 0.0007 * g2 + 0.00035 * g3 - 0.0005 * dreck * g3, feinR = dreck * 0.38 + 0.16 * ( g3 - 0.5 ) + 0.10 * ( g2 - 0.5 );
  diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.82 + 0.36 * g2 ), vec3( 0.075, 0.060, 0.045 ) * ( 0.5 + g3 ), dreck * 0.62 * step( vStoff.z, 0.01 ) * step( 0.1, vStoff.x ) );`;
const NASS = ` float nah = 1.0, g2 = rau( vOrt * 420.0 ), g3 = rau( vOrt * vec3( 1500.0, 500.0, 1500.0 ) ); float feinH = 0.0006 * g2 + 0.0002 * g3, feinR = 0.10 * ( g3 - 0.5 ); diffuseColor.rgb *= 0.7 + 0.6 * g2;`;
// frisches Blut: ums Maul herum, in Rinnen nach unten, bis auf die Halskrause
const MAUL = ` { vec3 bm = vOrt - vec3( 0.0, 1.925, 0.13 ); float bl = rau( vOrt * vec3( 95.0, 16.0, 95.0 ) ) * 0.6 + rau( vOrt * vec3( 260.0, 60.0, 260.0 ) ) * 0.4, mitte = 1.0 - smoothstep( 0.035, 0.115, length( bm * vec3( 1.0, 0.9, 0.7 ) ) ), runter = ( 1.0 - smoothstep( 0.03, 0.16, abs( bm.x ) ) ) * smoothstep( 0.03, -0.05, bm.y ) * smoothstep( -0.85, -0.12, bm.y ) * step( -0.13, bm.z ); float b = uBlut * smoothstep( 0.50, 0.58, max( mitte * 0.95, runter * 0.62 ) * 0.62 + bl * 0.55 - 0.02 ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.16, 0.004, 0.003 ), vec3( 0.03, 0.001, 0.001 ), smoothstep( 0.45, 0.8, bl ) ), b * 0.95 ); feinR = mix( feinR, 0.10 - vStoff.x + 0.06 * bl, b ); feinH *= 1.0 - 0.8 * b; }`;
const FLECK = ` { float bl = rau( vOrt * 70.0 ) * 0.6 + rau( vOrt * 230.0 ) * 0.4, b = smoothstep( 0.50, 0.60, bl * 0.6 + smoothstep( 0.02, -0.24, vOrt.y ) * 0.5 + 0.10 * step( vOrt.z, 0.0 ) ); diffuseColor.rgb = mix( diffuseColor.rgb * vec3( 0.86, 0.80, 0.82 ), mix( vec3( 0.16, 0.004, 0.003 ), vec3( 0.035, 0.001, 0.001 ), bl ), b * 0.94 ); feinR = mix( feinR, 0.12 - vStoff.x, b ); }`;
export const FEIN = `
float zz( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float rau( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( zz( i ), zz( i + vec3( 1, 0, 0 ) ), f.x ), mix( zz( i + vec3( 0, 1, 0 ) ), zz( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( zz( i + vec3( 0, 0, 1 ) ), zz( i + vec3( 1, 0, 1 ) ), f.x ), mix( zz( i + vec3( 0, 1, 1 ) ), zz( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
vec3 beule( vec3 n, vec3 p, float h, float k ) { vec3 a = dFdx( p ), b = dFdy( p ), r1 = cross( b, n ), r2 = cross( n, a ); float d = dot( a, r1 ); vec3 g = sign( d ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 ) * k; return normalize( abs( d ) * n - g ); }
`;
/** Material für Formen aus form.js: Farbe, Rauheit, Metall und Leuchten je Eckpunkt */
export function formStoff(probe, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o.mat }); m.userData.probe = probe; const glut = o.glut || { value: 1 };
  m.onBeforeCompile = (s) => {
    look(s); Object.assign(s.uniforms, probe); s.uniforms.uGlut = glut; s.uniforms.uBlut = o.blut || { value: o.nass ? 1 : o.fleck ? 2 : 0 };
    s.vertexShader = 'attribute vec4 stoff; varying vec4 vStoff; varying vec3 vOrt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStoff = stoff; vOrt = position;');
    s.fragmentShader = 'varying vec4 vStoff; varying vec3 vOrt;' + FEIN + 'uniform vec3 uP0, uPx, uPy, uPz; uniform float uGlut, uBlut;\n' + s.fragmentShader
      .replace('#include <color_fragment>', 'vec3 eig = pow( vColor.rgb, vec3( 2.2 ) ); diffuseColor.rgb *= eig * ( 0.35 + 0.65 * vColor.a );' + (o.haut ? HAUT : o.nass ? NASS : GROB) + (o.blut ? MAUL : o.fleck ? FLECK : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp( vStoff.x + feinR, 0.05, 1.0 );')
      .replace('#include <normal_fragment_maps>', 'normal = beule( normal, -vViewPosition, feinH * nah, 1.0 );').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vStoff.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += eig * vStoff.z * 2.6 * uGlut;')
      .replace('#include <lights_fragment_maps>', PROBE.replace('SCHATTEN', 'vColor.a'));
  };
  m.customProgramCacheKey = () => 'form' + (o.haut ? 'h' : o.nass ? 'n' : 'g') + (o.blut ? 'm' : o.fleck ? 'f' : ''); return m;
}
/** einfarbiges Material für Bewegtes (Türblätter) */
export function glattStoff(probe, farbe, rauh = .7) {
  const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: rauh });
  m.onBeforeCompile = (s) => { look(s); Object.assign(s.uniforms, probe); s.fragmentShader = 'uniform vec3 uP0, uPx, uPy, uPz;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', PROBE.replace('SCHATTEN', '1.0')); };
  m.customProgramCacheKey = () => 'glatt'; return m;
}
/** Räume: Grau mit Licht-Textur */
export function raumStoff(farbe, licht, max, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: .92, lightMap: licht, lightMapIntensity: max, ...o }); m.onBeforeCompile = look; m.customProgramCacheKey = () => 'raum'; return m;
}

// Licht-Proben im Raster je Stockwerk, zwei Höhen, 4 x RGB je Punkt (Mittel, Anteil x, y, z)
export class Proben {
  constructor(werte, raster) { this.w = werte; this.r = raster; this.a = new Float32Array(12); }
  bei(x, y, z) {
    const { min, schritt, n, hoehen, hoch } = this.r, a = this.a, w = this.w, e = Math.min(2, Math.max(0, Math.floor((y + .1) / hoch) + 1)); a.fill(0); const f = (v, k) => Math.min(n[k] - 1.001, Math.max(0, (v - min[k]) / schritt[k])), fx = f(x, 0), fz = f(z, 1), ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, ty = Math.min(1, Math.max(0, (y - (e - 1) * hoch - hoehen[0]) / (hoehen[1] - hoehen[0])));
    for (let k = 0; k < 8; k++) { const X = k & 1, Y = (k >> 1) & 1, Z = k >> 2, g = (X ? tx : 1 - tx) * (Y ? ty : 1 - ty) * (Z ? tz : 1 - tz); if (!g) continue; const o = (((e * 2 + Y) * n[1] + iz + Z) * n[0] + ix + X) * 12; for (let q = 0; q < 12; q++) a[q] += w[o + q] * g; }
    return a;
  }
  setzen(p, x, y, z, weich = 1, stark = 1) { const a = this.bei(x, y, z); [p.uP0, p.uPx, p.uPy, p.uPz].forEach((u, k) => { const v = u.value; v.x += (a[k * 3] * stark - v.x) * weich; v.y += (a[k * 3 + 1] * stark - v.y) * weich; v.z += (a[k * 3 + 2] * stark - v.z) * weich; }); }
}
/** Holz für die Türblätter: Textur, Licht aus den Proben. farbe = Lack */
export function tuerStoff(probe, tex, farbe) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...farbe).multiplyScalar(2), map: tex[0], normalMap: tex[1], roughness: 1 }); m.normalScale.setScalar(.7);
  m.onBeforeCompile = (s) => { look(s); Object.assign(s.uniforms, probe); s.fragmentShader = 'uniform vec3 uP0, uPx, uPy, uPz;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'vec3 nr = texture2D( normalMap, vNormalMapUv ).xyz; float roughnessFactor = clamp( nr.z + 0.06, 0.08, 1.0 );').replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3( nr.xy * 2.0 - 1.0, 0.0 ); mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) ); mapN.xy *= normalScale; normal = normalize( tbn * mapN );').replace('#include <lights_fragment_maps>', PROBE.replace('SCHATTEN', '1.0')); };
  m.customProgramCacheKey = () => 'tuer'; return m;
}
