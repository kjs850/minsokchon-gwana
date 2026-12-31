// Materials and original textures of the around module. Everything that can is taken from the shared kit; one instance each, so that pieces merge into few draw calls.
import * as THREE from 'three/webgpu';
import { normalViewGeometry } from 'three/tsl';
import { mat, glow, glass } from '../core/materials.js';
import { floorWood, hanji, giwa, oldWood, paleWood } from '../core/surf.js';
import { snowMat, snowy } from '../core/snow.js';
import { makeCanvas, canvasTexture, drawTexture, heightToNormal, mulberry } from '../core/tex.js';
import { RAD } from '../core/layout.js';
import { kitMaterials } from '../kit/index.js';
import { pictures, PIC } from './pictures.js';
import { dancheong, DAN } from './dancheong.js';
export { PIC, DAN };

const jit = (r, a) => (r() - .5) * 2 * a, lerp = (a, b, t) => a + (b - a) * t;
/** Canvas painted in colour -> map + normal map from its luminance. metres = size covered. */
function painted(size, metres, draw, { bump = 1.2, h = 7, roughness = .92 } = {}) {
  const c = makeCanvas(size, size), x = c.getContext('2d', { willReadFrequently: true }); draw(x, size); const d = x.getImageData(0, 0, size, size).data, H = new Float32Array(size * size); for (let i = 0; i < H.length; i++) H[i] = (d[i * 4] * .5 + d[i * 4 + 1] * .5) / 255 * h;
  const map = canvasTexture(c, { repeat: true }), normalMap = heightToNormal(H, size, bump); map.flipY = false; const [mu, mv] = Array.isArray(metres) ? metres : [metres, metres]; for (const t of [map, normalMap]) t.repeat.set(1 / mu, 1 / mv); return { map, normalMap, roughness };
}
const wrap = (x, s, X, Y, m, f) => { for (const ox of X < m ? [0, s] : X > s - m ? [0, -s] : [0]) for (const oy of Y < m ? [0, s] : Y > s - m ? [0, -s] : [0]) { x.save(); x.translate(X + ox, Y + oy); f(); x.restore(); } };
const strawCol = (r, q = 1) => { const g = r() < .25, t = r(), b = g ? [122, 114, 100] : [150 + t * 46, 128 + t * 40, 86 + t * 32]; return `rgb(${b.map((v) => v * q | 0)})`; };
const strawEnds = () => painted(512, .32, (x, s) => { const r = mulberry(5); x.fillStyle = '#57462e'; x.fillRect(0, 0, s, s); for (let i = 0; i < 6000; i++) { const X = r() * s, Y = r() * s, R = 2.2 + r() * 2.8, q = .66 + (i / 6000) * .40, e = .55 + r() * .45, a = r() * 3.14; wrap(x, s, X, Y, 8, () => { x.rotate(a); x.fillStyle = strawCol(r, q); x.beginPath(); x.ellipse(0, 0, R, R * e, 0, 0, 6.3); x.fill(); if (R > 3.4) { x.fillStyle = `rgba(46,34,20,${.25 + r() * .35})`; x.beginPath(); x.ellipse(0, 0, R * .5, R * e * .45, 0, 0, 6.3); x.fill(); } }); } }, { bump: 1.6 });
/** Two-ply straw rope: u around 0..1, v along in units of 2.5 diameters. */
const ropeTex = () => painted(128, 1, (x, s) => { const r = mulberry(3); x.fillStyle = '#2b2116'; x.fillRect(0, 0, s, s); for (let k = -2; k < 4; k++) for (let i = 0; i < 30; i++) { const t = i / 30, q = .62 + .38 * Math.sin(t * 3.14), X = (k + t) * s / 2; x.strokeStyle = strawCol(r, q); x.lineWidth = 2.4; x.beginPath(); x.moveTo(X, -4); x.lineTo(X + s / 2 + jit(r, 2), s + 4); x.stroke(); } }, { bump: 1.6 });
/** Woven straw mats: cords across, weft bumps. */
const weave = () => painted(512, .30, (x, s) => { const r = mulberry(21); x.fillStyle = '#2a2014'; x.fillRect(0, 0, s, s); const n = 24, w = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n / 2; i++) { const X = (i * 2 + (j & 1)) * w, Y = j * w; for (let k = 0; k < 7; k++) { x.strokeStyle = strawCol(r, .5 + .5 * Math.sin((k + .5) / 7 * 3.14)); x.lineWidth = w / 6; x.beginPath(); const y = Y + (k + .5) / 7 * w * .96; for (const o of [0, -s]) { x.moveTo(X + o, y); x.quadraticCurveTo(X + w + o, y - 2.5, X + w * 2 + o, y); } x.stroke(); } } }, { bump: 1.5, h: 9 });
/** End grain of an old log: grey rings and drying cracks. One log end fills the tile (.24 m). */
const endGrain = () => painted(256, .24, (x, s) => { const r = mulberry(14); x.fillStyle = '#a39581'; x.fillRect(0, 0, s, s); for (let k = 0; k < 24; k++) { const R = s * .74 * (1 - k / 24); x.fillStyle = k & 1 ? `rgb(${168 + jit(r, 14) | 0},${152 + jit(r, 12) | 0},${130 + jit(r, 10) | 0})` : `rgb(${142 + jit(r, 14) | 0},${125 + jit(r, 10) | 0},104)`; x.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * 6.283, q = R * (1 + Math.sin(t * 3 + 1) * .03 + Math.sin(t * 5) * .02); x.lineTo(s / 2 + Math.cos(t) * q, s / 2 + Math.sin(t) * q); } x.fill(); } for (let i = 0; i < 30; i++) { const a = r() * 6.28, l = s * (.15 + r() * .4); x.strokeStyle = `rgba(30,20,12,${.35 + r() * .55})`; x.lineWidth = 1 + r() * 2.6; x.beginPath(); x.moveTo(s / 2 + Math.cos(a) * s * .04, s / 2 + Math.sin(a) * s * .04); x.lineTo(s / 2 + Math.cos(a + .05) * l, s / 2 + Math.sin(a + .05) * l); x.stroke(); } for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < .5 ? '50,38,28' : '200,184,160'},.22)`; x.fillRect(r() * s, r() * s, 1.6, 1.6); } }, { bump: 1 });
/** Straws hanging from the top edge, alpha tested. The strip u > .97 is opaque and used for single stems. */
function fringeTex() {
  const t = drawTexture(1024, 256, (x, w, h) => { const r = mulberry(17); x.clearRect(0, 0, w, h); for (let i = 0; i < 1150; i++) { const X = r() * (w - 60), L = h * (.30 + Math.pow(r(), 1.2) * .69), b = jit(r, r() < .15 ? 46 : 16), q = .42 + (i / 1150) * .62; x.strokeStyle = strawCol(r, q); x.lineWidth = 1.7 + r() * 1.7; x.beginPath(); x.moveTo(X, -4); x.quadraticCurveTo(X + b * .3, L * .5, X + b, L); x.stroke(); }
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8f774c'); g.addColorStop(.5, '#bb9c66'); g.addColorStop(1, '#a18a60'); x.fillStyle = g; x.fillRect(w * .97, 0, w * .03, h); }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** Lit silk of a cheongsa-chorong: red over blue, brighter around the candle, ribs and seams darker, paper bands at the rims. */
function lanternTex() {
  return drawTexture(512, 512, (x, w, h) => { const r = mulberry(6), im = x.createImageData(w, h), enc = (l) => 255 * Math.pow(Math.max(0, Math.min(1, l)), 1 / 2.2);
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const v = 1 - Y / h, red = v > .47 ? 1 : 0, g = .26 + .74 * Math.exp(-Math.pow((v - .52) / .27, 2)), rib = Math.abs(((X / w * 8) % 1) - .5) > .47 ? .6 : 1, silk = .92 + .08 * Math.sin(X * 1.9) * Math.sin(Y * 2.1), wr = .93 + .07 * Math.sin(X * .05 + Math.sin(Y * .02) * 3), seam = Math.abs(v - .47) < .012 ? .5 : 1, k = g * rib * silk * wr * seam, i = (Y * w + X) * 4; const c = red ? [.40, .016, .003] : [.011, .034, .115]; im.data[i] = enc(c[0] * k); im.data[i + 1] = enc(c[1] * k); im.data[i + 2] = enc(c[2] * k); im.data[i + 3] = 255; }
    x.putImageData(im, 0, 0); for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(20,4,2,${.05 + r() * .1})`; x.beginPath(); const X = r() * w; x.moveTo(X, 0); x.lineTo(X + jit(r, 8), h); x.stroke(); } });
}

let _m; /** All materials of the module (cached). */
export function materials() {
  if (_m) return _m; const K = kitMaterials(), V = { vertexColors: true }, D2 = { side: THREE.DoubleSide };
  const pic = pictures(), dan = dancheong(), fringe = fringeTex();
  const M = { ...K,
    boards: mat({ name: 'a-boards', ...floorWood(), ...V }),                                                     // dark, worn smooth floor of the pavilion
    brownSnow: snowy(mat({ name: 'a-brown-snow', ...oldWood(), color: new THREE.Color(1.9, 1.25, 1.0), ...V }), { amount: .02 }),
    stoneSnow: snowy(mat({ name: 'a-stone-snow', ...kitStone(K), ...V }), { amount: .12 }),
    shingle: snowy(mat({ name: 'a-shingle', ...giwa(), ...V }), { amount: -.18, shelter: false }),
    end: mat({ name: 'a-end', ...endGrain(), ...V }), rope: mat({ name: 'a-rope', ...ropeTex(), ...V }), weave: mat({ name: 'a-weave', ...weave(), ...V, ...D2 }), ends: mat({ name: 'a-straw-ends', ...strawEnds(), ...V, color: 0xdcdfe2 }),
    fringe: mat({ name: 'a-fringe', map: fringe, alphaTest: .34, ...D2, roughness: .92, ...V }), snow: snowMat(), brass: mat({ name: 'a-brass', color: 0x9a7238, roughness: .40, metalness: .9, ...V }),
    pic: mat({ name: 'a-pictures', map: pic, roughness: .78 }), dan: mat({ name: 'a-dancheong', map: dan, roughness: .72, ...V }),
    hanji: mat({ name: 'a-hanji', color: 0x4a4236, roughness: .9, emissive: new THREE.Color(1, .43, .125), emissiveIntensity: RAD.hanjiFar, emissiveMap: hanji(11, [.5, .42]) }),
    lamp: glow(new THREE.Color(1, .43, .125), RAD.lampPaper * .5, null, { name: 'a-lamp', color: 0x6b5a40, roughness: .9 }),
    silk: glow(0xffffff, RAD.lantern, lanternTex(), { name: 'a-silk', roughness: .7 }),
    icicle: glass({ name: 'a-icicle', tint: 0xc3d5e2, opacity: .42, roughness: .06 }),
    giSilk: mat({ name: 'a-gi-silk', color: 0x331111 }), giWood: mat({ name: 'a-gi-wood', color: new THREE.Color(.10, .06, .04) }), giSnow: mat({ name: 'a-gi-snow', color: new THREE.Color(.74, .755, .78), ...D2 }), giStraw: mat({ name: 'a-gi-straw', color: new THREE.Color(.20, .15, .085), ...D2 }),
  };
  M.fringe.normalNode = normalViewGeometry; M.silk.userData.gi = { albedo: [.12, .03, .03], emissive: [9, 3.7, 1.0] };   // candle light through red silk plus what escapes at the top, carried further than in life so that the snow below picks it up
  M.giSilk.userData.gi = M.silk.userData.gi; return (_m = M);
}
const kitStone = (K) => ({ map: K.stone.map, normalMap: K.stone.normalMap, roughnessMap: K.stone.roughnessMap, roughness: 1 });
