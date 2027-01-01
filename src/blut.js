// Blut: auf dem Auge (läuft, tropft, fängt Licht) und als Lache, die über den Boden kriecht
import * as THREE from 'three';
import { BLICK } from './stoff.js?v=0.2.0';

const B = 768, H = 384, M = 2,  zufall = (a, b) => a + Math.random() * (b - a);
const RAUSCH = `
float hh( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float nn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hh( i ), hh( i + vec2( 1, 0 ) ), f.x ), mix( hh( i + vec2( 0, 1 ) ), hh( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float ff( vec2 p ) { return nn( p ) * 0.5 + nn( p * 2.03 + 7.1 ) * 0.27 + nn( p * 4.1 + 3.3 ) * 0.15 + nn( p * 8.3 ) * 0.08; }`;
/** Höhenkarte aus einer kleinen Leinwand; der Shader macht daraus dicke, glänzende Flüssigkeit */
export class BlutLinse {
  constructor() {
    const c = this.c = document.createElement('canvas'); c.width = B; c.height = H; this.x = c.getContext('2d', { willReadFrequently: false }); this.tex = new THREE.CanvasTexture(c); this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.laeufer = []; this.an = false;
    // ein weicher Tropfen als Stempel
    const s = this.stempel = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.82)'); g.addColorStop(.78, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64);
    this.stoff = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { h: { value: this.tex }, t: { value: 0 }, deck: { value: 0 }, licht: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy * 2.0, 0.0, 1.0 ); }', fragmentShader: `varying vec2 u; uniform sampler2D h; uniform float t, deck, licht; ${RAUSCH}
      float ho( vec2 p ) { return texture2D( h, p ).r * 0.5 + ( texture2D( h, p + vec2( 0.0011, 0.0021 ) ).r + texture2D( h, p - vec2( 0.0011, 0.0021 ) ).r ) * 0.25; }
      void main() { vec2 e = vec2( 1.0 / ${B}.0, 1.0 / ${H}.0 ) * 1.6, w = u + ( vec2( nn( u * 34.0 ), nn( u * 34.0 + 9.0 ) ) - 0.5 ) * 0.0035; float a = ho( w ), fein = ff( u * vec2( 60.0, 26.0 ) );
        // Gefälle auf zwei Größen: scharfer Rand und runder Buckel
        vec2 g1 = vec2( ho( w - vec2( e.x, 0.0 ) ) - ho( w + vec2( e.x, 0.0 ) ), ho( w - vec2( 0.0, e.y ) ) - ho( w + vec2( 0.0, e.y ) ) ), g2 = vec2( ho( w - vec2( e.x * 4.0, 0.0 ) ) - ho( w + vec2( e.x * 4.0, 0.0 ) ), ho( w - vec2( 0.0, e.y * 4.0 ) ) - ho( w + vec2( 0.0, e.y * 4.0 ) ) );
        vec3 n = normalize( vec3( g1 * 1.3 + g2 * 1.5 + ( vec2( fein, ff( u * vec2( 26.0, 60.0 ) + 5.0 ) ) - 0.5 ) * 0.10, 0.55 ) ); float dick = smoothstep( 0.06, 1.0, a ), kante = smoothstep( 0.03, 0.34, a );
        vec3 f = mix( vec3( 0.19, 0.0045, 0.0030 ), vec3( 0.020, 0.0007, 0.0007 ), pow( dick, 0.45 ) ) * ( 0.6 + 0.8 * fein ); vec3 l1 = normalize( vec3( -0.35, 0.80, 0.50 ) ), l2 = normalize( vec3( 0.75, 0.25, 0.45 ) ), v = vec3( 0.0, 0.0, 1.0 );
        float s1 = pow( max( 0.0, dot( n, normalize( l1 + v ) ) ), 190.0 ), s2 = pow( max( 0.0, dot( n, normalize( l2 + v ) ) ), 60.0 ); f *= 0.55 + 0.8 * max( 0.0, dot( n, l1 ) ); f += licht * smoothstep( 0.15, 0.5, a ) * ( vec3( 1.0, 0.86, 0.78 ) * s1 * 0.55 + vec3( 0.34, 0.07, 0.055 ) * s2 * 0.16 );
        float al = kante * mix( 0.80, 0.985, dick ), film = deck * ( 0.80 + 0.35 * ff( u * 3.0 + 4.0 ) ); film = min( film, 1.0 ); f = mix( vec3( 0.045, 0.0012, 0.0010 ) * ( 0.5 + fein ), f, al );
        gl_FragColor = vec4( pow( f * ( 0.25 + 0.75 * licht ), vec3( 1.0 / 2.2 ) ), max( al, film ) ); }` });
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.stoff); this.netz.frustumCulled = false; this.netz.renderOrder = 99; this.netz.visible = false;
  }
  leeren() { this.x.clearRect(0, 0, B, H); this.laeufer = []; this.netz.visible = this.an = false; this.stoff.uniforms.deck.value = 0; this.stoff.uniforms.licht.value = 1; }
  tupfen(x, y, r, a = 1, w = 0, lang = 1) { const q = this.x; x *= M; y *= M; r *= M; q.globalAlpha = Math.min(1, a); q.save(); q.translate(x, y); q.rotate(w); q.scale(lang, 1); q.drawImage(this.stempel, -r, -r, r * 2, r * 2); q.restore(); }
  /** Treffer bei x, y (0..1): Hauptklatscher, Strahlen nach außen, Sprühnebel, ein paar laufen los */
  spritz(x, y, wucht = 1, richtung = null) {
    this.an = this.netz.visible = true; x *= B / M; y *= H / M; const n = 90 * wucht | 0;
    for (let i = 0; i < 26 * wucht; i++) { const w = zufall(0, 6.28), d = Math.random() ** 1.4 * 62 * wucht; this.tupfen(x + Math.cos(w) * d, y + Math.sin(w) * d * .8, zufall(4, 17) * wucht, zufall(.14, .40), w, 1 + Math.random() * 1.2); }
    for (let i = 0; i < n; i++) { const w = richtung === null ? zufall(0, 6.28) : richtung + zufall(-.8, .8) * Math.random() ** .5 * 1.3, d = (12 + Math.random() ** 1.7 * 190) * wucht, r = Math.max(1.1, zufall(1, 7.5) * (1 - d / 300)), px = x + Math.cos(w) * d, py = y + Math.sin(w) * d * .75; this.tupfen(px, py, r, zufall(.45, .95), w, 1 + Math.random() ** 2 * 2.4); if (r > 4 && Math.random() < .55) this.laeufer.push({ x: px, y: py, r: r * zufall(.5, .75), v: 0, rest: zufall(.5, 1.3), ruhe: zufall(0, .5) }); }
    for (let i = 0; i < 4 * wucht; i++) this.laeufer.push({ x: x + zufall(-34, 34) * wucht, y: y + zufall(-6, 16), r: zufall(3.2, 5.6), v: 0, rest: zufall(1, 2.2), ruhe: zufall(.05, .5) });
  }
  /** schwere: Richtung nach unten im Bild (gekippte Kamera) */
  bild(dt, sx = 0, sy = 1) {
    if (!this.an) return; this.stoff.uniforms.t.value += dt;
    for (const l of this.laeufer) { if ((l.ruhe -= dt) > 0 || l.rest <= 0) continue; l.v += (zufall(8, 62) * l.r / 4 - l.v) * dt * 4; const s = l.v * dt, m = Math.max(1, Math.ceil(s / 1.2)); for (let i = 0; i < m; i++) { l.x += sx * s / m + Math.sin(l.y * .21 + l.r * 9) * .13; l.y += sy * s / m; this.tupfen(l.x, l.y, l.r, .16); } l.rest -= s / 130; l.r *= 1 - dt * .06; if (Math.random() < dt * .7) l.ruhe = zufall(.08, .5); this.tupfen(l.x + sx * 1.5, l.y + sy * 1.5, l.r * 1.3, .22); }
    this.tex.needsUpdate = true;
  }
}
/** Lache am Boden. wachsen 0..1 */
export class Lache {
  constructor(probe) {
    this.u = { g: { value: 0 }, t: { value: 0 }, samen: { value: 0 }, bildS: { value: null }, uGroesse: BLICK.groesse, lp: { value: new THREE.Vector3(0, 2, 0) }, lf: { value: new THREE.Color(1, .9, .8) }, uHell: BLICK.helligkeit, ...probe };
    this.stoff = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: this.u, vertexShader: 'varying vec3 p; varying vec2 u; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); p = w.xyz; u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying vec3 p; varying vec2 u; uniform float g, t, samen, uHell; uniform vec3 lp, lf, uP0, uPy; uniform sampler2D bildS; uniform vec2 uGroesse; ${RAUSCH}
      float hoch( vec2 q ) { float r = length( q ) + ( ff( q * 2.3 + samen ) - 0.5 ) * 0.55 + ( nn( q * 11.0 + samen ) - 0.5 ) * 0.06; float d = g * 0.86 - r; float trop = 0.0; vec2 z = q * 9.0 + samen, i = floor( z ); float s = hh( i ); vec2 c = i + 0.5 + ( vec2( hh( i + 3.0 ), hh( i + 5.0 ) ) - 0.5 ) * 0.6; trop = ( 0.05 + 0.24 * s * s - length( z - c ) ) * step( 0.62, s ) * step( length( q ), 0.97 ) * step( 0.05, g ); return max( d * 1.0, trop * 0.12 ); }
      void main() { float h = hoch( u ); if ( h < 0.0 ) discard; float e = 0.006, d = smoothstep( 0.0, 0.045, h ); vec2 gr = vec2( hoch( u + vec2( e, 0.0 ) ) - h, hoch( u + vec2( 0.0, e ) ) - h ) / e; float rand = 1.0 - smoothstep( 0.0, 0.05, h ); vec2 w = ( vec2( nn( u * 9.0 + t * 0.15 ), nn( u * 9.0 + 40.0 - t * 0.12 ) ) - 0.5 ) * 0.05;
        vec3 n = normalize( vec3( - gr.x * rand * 0.9 + w.x, 1.0, gr.y * rand * 0.9 + w.y ) ), v = normalize( cameraPosition - p ), l = lp - p; float ld = length( l ); l /= ld; vec3 ha = normalize( l + v ), umg = max( vec3( 0.0 ), uP0 + uPy * 0.6 ); float fr = 0.03 + 0.97 * pow( 1.0 - max( 0.0, dot( n, v ) ), 5.0 );
        vec3 f = mix( vec3( 0.26, 0.007, 0.005 ), vec3( 0.050, 0.0012, 0.0012 ), d ) * ( umg + lf * max( 0.0, dot( n, l ) ) * 0.5 / ( 0.6 + ld ) ) * 2.0; vec3 r = reflect( -v, n ); f *= 0.20 * ( 0.55 + 0.9 * ff( u * 5.0 + samen ) ); vec2 sp = gl_FragCoord.xy / uGroesse; sp.x = 1.0 - sp.x; f += texture2D( bildS, clamp( sp + n.xz * vec2( 0.10, 0.10 ), 0.002, 0.998 ) ).rgb * min( 0.05 + fr, 0.62 ) * vec3( 0.92, 0.60, 0.56 ); f += lf * pow( max( 0.0, dot( n, ha ) ), 260.0 ) * 3.0 * ( fr + 0.10 ) * 3.0 / ( 1.0 + ld * 0.5 ); f += lf * pow( max( 0.0, dot( n, ha ) ), 30.0 ) * 0.05;
        f = f * 2.3 * uHell; f = f * ( 2.51 * f + 0.04 ) / ( f * ( 2.43 * f + 0.62 ) + 0.13 ); gl_FragColor = vec4( pow( f, vec3( 1.0 / 2.2 ) ), smoothstep( 0.0, 0.012, h ) * mix( 0.80, 0.985, d ) ); }` });
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.stoff); this.netz.visible = false; this.netz.renderOrder = 1;
  }
  /** Spiegelung: die Szene von unten gesehen, klein gerechnet (nur solange die Lache im Bild ist) */
  spiegeln(renderer, szene, kamera) {
    if (!this.ziel) { this.ziel = new THREE.WebGLRenderTarget(640, 320, { type: THREE.HalfFloatType }); this.ka = new THREE.PerspectiveCamera(); this.ka.matrixAutoUpdate = false; this.ka.matrixWorldAutoUpdate = false; this.u.bildS.value = this.ziel.texture; }
    const y = this.netz.position.y, S = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); kamera.updateMatrixWorld(true); this.ka.matrixWorld.copy(kamera.matrixWorld).premultiply(S).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); this.ka.matrixWorldInverse.copy(this.ka.matrixWorld).invert(); this.ka.projectionMatrix.copy(kamera.projectionMatrix); this.ka.projectionMatrixInverse.copy(kamera.projectionMatrixInverse);
    this.netz.visible = false; const t = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(this.ziel); renderer.render(szene, this.ka); renderer.setRenderTarget(null); renderer.toneMapping = t; this.netz.visible = true;
  }
  legen(x, y, z, groesse, samen = Math.random() * 50) { this.netz.position.set(x, y + .004, z); this.netz.scale.set(groesse * 2, 1, groesse * 2); this.u.samen.value = samen; this.u.g.value = 0; this.netz.visible = true; }
  bild(dt, g) { this.u.t.value += dt; this.u.g.value = g; }
}
