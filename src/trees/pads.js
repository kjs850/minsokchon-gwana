// Clouds of pine needles for the woods. An atlas painted at start shows eight pads from the side and four from above: tufts of needles
// with a ragged edge, snow in uneven clumps between and on them. Far pads are single cards that turn towards the viewer, near ones a
// drooping disc with three crossed cards. The mip levels are made here so that the cut-out keeps its cover at any distance.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varyingProperty, positionLocal, positionPrevious, cameraPosition, texture, vec3, vec4, float, mix, smoothstep, step, frontFacing, select, transformNormalToView, positionViewDirection } from 'three/tsl';
import { makeCanvas, mulberry } from '../core/tex.js';
import { mat } from '../core/materials.js';
import { gust, wind } from './materials.js';
import { n1, clamp, mix as lerp } from './mesh.js';

const W = 2048, H = 1024, SIDE = 8, TOP = 4, OFF = 6;   // OFF = metres that a packed card offset can reach

/** Brush of needles fanning out round direction a. */
function tuft(x, r, X, Y, a, l, sh, spread = 1.25) { const old = r() < .05, k = sh * (.85 + r() * .3), q = old ? [116, 84, 54] : [66 + r() * 16, 80 + r() * 14, 49 + r() * 10]; x.strokeStyle = `rgb(${q[0] * k | 0},${q[1] * k | 0},${q[2] * k | 0})`; x.lineWidth = 1.1 + r() * .7; x.beginPath(); for (let i = 0; i < 17; i++) { const b = a + (r() - .5) * 2 * spread, m = l * (.6 + r() * .55), o = r() * l * .45, px = X + Math.cos(a) * o, py = Y + Math.sin(a) * o; x.moveTo(px, py); x.lineTo(px + Math.cos(b) * m, py + Math.sin(b) * m); } x.stroke(); }
/** Shoot standing out of the pad: a few tufts one behind the other. */
function shoot(x, r, X, Y, a, l, sh) { const b = (r() - .5) * .5; for (let i = 0; i < 4; i++) { const f = i / 3; tuft(x, r, X + Math.cos(a + b * f) * l * f, Y + Math.sin(a + b * f) * l * f, a + b * f, 19 - f * 5 + r() * 6, sh, .95 - f * .25); } }
/** Clump of snow: lumpy above, frayed below. */
function clump(x, r, X, Y, rx, ry) { const s = r() * 99, v = 218 + r() * 16; x.fillStyle = `rgb(${v | 0},${v + 1 | 0},${v + 5 | 0})`; x.beginPath(); const n = 22; for (let i = 0; i < n; i++) { const a = i / n * 6.28318, c = Math.cos(a), d = Math.sin(a), k = .74 + n1(i * .9, s) * .5 + (d > 0 ? (r() - .5) * .5 : 0); const px = X + c * rx * k, py = Y + d * (d > 0 ? ry * .55 : ry) * k; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); x.fill(); }

function paint() {
  const c = makeCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }), r = mulberry(2024); x.lineCap = 'round';
  for (let t = 0; t < SIDE; t++) { // ---- from the side, 512 x 256
    const ox = (t % 2) * 512, oy = (t >> 1) * 256, U = 212, V = 158, bx = ox + 256, by = oy + 196, sd = t * 17 + 3, top = (u) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3)), .62) * (.50 + .50 * n1(u * 2.6 + 40, sd)), low = (u) => -(.10 + .16 * n1(u * 3.1 + 70, sd)) * (1 - Math.abs(u) ** 3), P = (u, v) => [bx + u * U, by - v * V]; x.save(); x.beginPath(); x.rect(ox + 3, oy + 3, 506, 250); x.clip();
    x.fillStyle = 'rgb(30,35,24)'; x.beginPath(); for (let i = 0; i <= 40; i++) { const u = -.86 + i / 40 * 1.72; x.lineTo(...P(u, top(u / .92) * (.62 + r() * .18))); } for (let i = 40; i >= 0; i--) { const u = -.86 + i / 40 * 1.72; x.lineTo(...P(u, low(u) * (.4 + r() * .7))); } x.fill();
    for (let i = 0; i < 46; i++) { const u = (r() * 2 - 1) * .84, v = lerp(low(u), top(u), i % 4 ? .60 + r() * .22 : .05 + r() * .2), [X, Y] = P(u, v); shoot(x, r, X, Y, Math.atan2(i % 4 ? -.75 : .35, u * 1.9 + (r() - .5) * .9), 26 + r() * 34, .55 + r() * .4); }
    const pick = (k) => { const u = (r() * 2 - 1) * .95; return [u, lerp(low(u), top(u), k)]; }; for (let i = 0; i < 150; i++) { const [u, v] = pick(r()), [X, Y] = P(u, v); tuft(x, r, X, Y, Math.atan2(-(v - .10) * 1.5 - .1, u * 1.1 + (r() - .5) * .7), 17 + r() * 13, .52 + r() * .25); }
    for (let i = 0; i < 24; i++) { const u = (r() * 2 - 1) * .88, k = i < 15 ? .86 + r() * .12 : .35 + r() * .4, v = lerp(low(u), top(u), k), [X, Y] = P(u, v); clump(x, r, X, Y, (i < 15 ? 20 + r() * 38 : 10 + r() * 17) * (1 - Math.abs(u) * .45), i < 15 ? 11 + r() * 15 : 5 + r() * 6); }
    for (let i = 0; i < 120; i++) { const over = i % 5 === 0, [u, v] = pick(over ? .78 + r() * .22 : Math.pow(r(), 1.4) * .74), [X, Y] = P(u, v); tuft(x, r, X, Y, Math.atan2(-(v - .16) * 1.6 - (over ? .7 : 0), u * 1.2 + (r() - .5) * .8), 15 + r() * 13, .78 + r() * .42, 1.0); } x.restore();
  }
  for (let t = 0; t < TOP; t++) { // ---- from above, 512 x 512
    const bx = 1024 + (t % 2) * 512 + 256, by = (t >> 1) * 512 + 256, sd = t * 23 + 5, R = (a) => { const q = a / 6.28318 * 9, f = clamp((a / 6.28318 - .9) / .1); return 214 * (.66 + .36 * lerp(n1(q, sd), n1(0, sd), f)); }, at = (a, k) => [bx + Math.cos(a) * R(a) * k, by + Math.sin(a) * R(a) * k]; x.save(); x.beginPath(); x.rect(bx - 253, by - 253, 506, 506); x.clip();
    x.fillStyle = 'rgb(30,35,24)'; x.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * 6.28318; x.lineTo(...at(a, .66 + r() * .16)); } x.fill(); for (let i = 0; i < 60; i++) { const a = i / 60 * 6.28318 + r() * .1; shoot(x, r, ...at(a, .62 + r() * .16), a + (r() - .5) * .7, 34 + r() * 40, .55 + r() * .4); } for (let i = 0; i < 330; i++) { const a = r() * 6.28318, k = Math.sqrt(r()) * .92; tuft(x, r, ...at(a, k), a + (r() - .5) * .9, 17 + r() * 14, .5 + r() * .3); }
    for (let i = 0; i < 40; i++) { const a = r() * 6.28318, k = Math.sqrt(r()) * .80, s = 14 + r() * 34; clump(x, r, ...at(a, k), s, s * (.6 + r() * .3)); } for (let i = 0; i < 130; i++) { const a = r() * 6.28318, k = Math.pow(r(), .6) * .92; tuft(x, r, ...at(a, k), a + (r() - .5) * 1.4, 15 + r() * 13, .78 + r() * .42, 1.0); } x.restore();
  }
  return x.getImageData(0, 0, W, H).data;
}
/** Atlas with levels whose alpha is rescaled so that the same share of texels survives the cut at .5. */
let _atlas; function atlas() {
  if (_atlas) return _atlas; const src = paint(), base = new Uint8Array(src.buffer), levels = []; for (let i = 0; i < base.length; i += 4) if (base[i + 3] < 8) { base[i] = 58; base[i + 1] = 68; base[i + 2] = 46; }
  let d = base, w = W, h = H, cover = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) cover++; cover /= W * H; levels.push({ data: d, width: w, height: h });
  while (levels.length < 7) { const W2 = w >> 1, H2 = h >> 1, o = new Uint8Array(W2 * H2 * 4), hist = new Uint32Array(256); for (let y = 0, i = 0; y < H2; y++) for (let X = 0; X < W2; X++, i += 4) { const a = (y * 2 * w + X * 2) * 4, b = a + 4, c = a + w * 4, e = c + 4, A = d[a + 3] + 1, B = d[b + 3] + 1, C = d[c + 3] + 1, E = d[e + 3] + 1, s = 1 / (A + B + C + E); for (let k = 0; k < 3; k++) o[i + k] = (d[a + k] * A + d[b + k] * B + d[c + k] * C + d[e + k] * E) * s + .5; hist[o[i + 3] = (A + B + C + E) / 4 - 1 + .5]++; }
    levels.push({ data: o, width: W2, height: H2 }); d = o; w = W2; h = H2; let n = 0, t = 255; while (t > 1 && n < cover * w * h) n += hist[t--]; const g = 127.5 / Math.max(1, t); levels[levels.length - 1].out = g; }
  for (const l of levels) if (l.out) { const q = l.data; if (l.out !== 1) { const z = new Uint8Array(q); for (let i = 3; i < z.length; i += 4) z[i] = Math.min(255, z[i] * l.out); l.data = z; } delete l.out; }
  const t = new THREE.DataTexture(levels[0].data, W, H); t.mipmaps = levels; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = false; t.needsUpdate = true; return (_atlas = t);
}

/** Buffer of cards. aim 1: `off` is spanned by the axes of the view, 0: `position` is final. shape = place inside the pad (-1..1), used for a round normal. */
export class Pads {
  constructor(cap = 1 << 9) { this.n = this.m = 0; this.cap = cap; this.P = new Float32Array(cap * 3); this.N = new Int8Array(cap * 4); this.O = new Int16Array(cap * 2); this.U = new Uint16Array(cap * 2); this.C = new Uint8Array(cap * 4); this.I = new Uint32Array(cap * 3); }
  room(nv, ni) { const g = (a, k) => { const b = new a.constructor(k); b.set(a); return b; }; while (this.n + nv > this.cap) { this.cap *= 2; for (const [k, s] of [['P', 3], ['N', 4], ['O', 2], ['U', 2], ['C', 4]]) this[k] = g(this[k], this.cap * s); } let c = this.I.length; if (this.m + ni > c) { while (this.m + ni > c) c *= 2; this.I = g(this.I, c); } }
  v(x, y, z, nx, ny, nz, a, b, u, v, k, aim) { const i = this.n++, j = i * 3, q = i * 4, e = i * 2; this.P[j] = x; this.P[j + 1] = y; this.P[j + 2] = z; this.N[q] = clamp(nx, -1, 1) * 127; this.N[q + 1] = clamp(ny, -1, 1) * 127; this.N[q + 2] = clamp(nz, -1, 1) * 127; this.O[e] = a / OFF * 32767; this.O[e + 1] = b / OFF * 32767; this.U[e] = u * 65535; this.U[e + 1] = v * 65535; this.C[q] = clamp(k * 127, 0, 255); this.C[q + 1] = aim * 255; this.C[q + 2] = 0; return i; }
  t(a, b, c) { this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
  /** Card that always faces the viewer: middle of the pad, half width, height, roll. */
  face(r, x, y, z, R, h, roll, k) { this.room(4, 6); const t = r() * SIDE | 0, f = r() < .5 ? 1 : -1, c = Math.cos(roll), s = Math.sin(roll), b = this.n; for (const [p, q] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const a = p * R * 1.18, e = (q - .24) * h; this.v(x, y, z, p, q * 2 - 1, 0, a * c - e * s, a * s + e * c, ((t % 2) + .5 + p * f * .492) * .25, ((t >> 1) + (q ? .012 : .988)) * .25, k, 1); } this.t(b, b + 1, b + 2); this.t(b, b + 2, b + 3); }
  /** Pad seen from near: drooping disc and three upright cards crossing in its middle. */
  cloud(r, x, y, z, R, h, k) {
    const n = 8, a0 = r() * 6.28318, T = r() * TOP | 0, tu = .5 + (T % 2 + .5) * .25, tv = (T >> 1) * .5 + .25, tx = (r() - .5) * .42, tz = (r() - .5) * .42; this.room(n + 13, n * 3 + 18); const o = this.v(x, y + h * .34, z, 0, 1, 0, 0, 0, tu, tv, k, 0), b = this.n; for (let i = 0; i < n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a), q = R * 1.14 * (.92 + r() * .16), X = Math.cos(a + a0) * q, Z = Math.sin(a + a0) * q; this.v(x + X, y + h * (-.06 - r() * .22) + X * tx + Z * tz, z + Z, Math.cos(a + a0) * .55, .8, Math.sin(a + a0) * .55, 0, 0, tu + c * .1225, tv + s * .245, k, 0); } for (let i = 0; i < n; i++) this.t(o, b + (i + 1) % n, b + i);
    for (let i = 0; i < 3; i++) { const a = a0 + (i + r() * .5) * 1.0472, c = Math.cos(a), s = Math.sin(a), t = r() * SIDE | 0, f = r() < .5 ? 1 : -1, w = R * (.95 + r() * .25), e = this.n, ox = (r() - .5) * R * .3, oz = (r() - .5) * R * .3; for (const [p, q] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const X = c * p * w + ox, Z = s * p * w + oz; this.v(x + X, y + (q - .26) * h * 1.05 + X * tx + Z * tz, z + Z, c * p * .8, .30 + q * .6, s * p * .8, 0, 0, ((t % 2) + .5 + p * f * .492) * .25, ((t >> 1) + (q ? .012 : .988)) * .25, k, 0); } this.t(e, e + 1, e + 2); this.t(e, e + 2, e + 3); }
  }
  /** Flat bunch of needles without snow, lying on the skin of a shrub: centre p, plane normal q, light normal d. */
  scale(r, p, q, d, R, k) { this.room(4, 6); const T = r() * TOP | 0, tu = .5 + (T % 2 + .5) * .25, tv = (T >> 1) * .5 + .25, a = r() * 6.28318, l = Math.hypot(q[0], q[2]) || 1, u = [-q[2] / l, 0, q[0] / l], v = [u[2] * q[1], u[0] * q[2] - u[2] * q[0], -u[0] * q[1]], b = this.n; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = (Math.cos(a) * i - Math.sin(a) * j) * R, s = (Math.sin(a) * i + Math.cos(a) * j) * R; this.v(p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s, d[0], d[1], d[2], 0, 0, tu + i * .1225, tv + j * .245, k, 0); } for (let i = b; i < this.n; i++) this.C[i * 4 + 2] = 255; this.t(b, b + 1, b + 2); this.t(b, b + 2, b + 3); }
  stamp(g, x, y, z, ry, s, sy, k, tx, tz) {
    this.room(g.n, g.m); const b = this.n, c = Math.cos(ry), d = Math.sin(ry); for (let i = 0; i < g.n; i++) { const j = i * 3, q = i * 4, e = i * 2, J = (b + i) * 3, Q = (b + i) * 4, E = (b + i) * 2, X = g.P[j] * s, Y = g.P[j + 1] * sy, Z = g.P[j + 2] * s, aim = g.C[q + 1] > 0, nx = g.N[q], nz = g.N[q + 2]; this.P[J] = x + X * c + Z * d + Y * tx; this.P[J + 1] = y + Y; this.P[J + 2] = z - X * d + Z * c + Y * tz; this.N[Q] = aim ? nx : nx * c + nz * d; this.N[Q + 1] = g.N[q + 1]; this.N[Q + 2] = aim ? nz : nz * c - nx * d; this.O[E] = g.O[e] * s; this.O[E + 1] = g.O[e + 1] * s; this.U[E] = g.U[e]; this.U[E + 1] = g.U[e + 1]; this.C[Q] = Math.min(255, g.C[q] * k); this.C[Q + 1] = g.C[q + 1]; this.C[Q + 2] = g.C[q + 2]; } for (let i = 0; i < g.m; i++) this.I[this.m + i] = g.I[i] + b; this.n += g.n; this.m += g.m;
  }
  build() { const g = new THREE.BufferGeometry(), at = (a, k, norm) => new THREE.BufferAttribute(a.slice(0, this.n * k), k, norm); g.setAttribute('position', at(this.P, 3, false)); g.setAttribute('normal', at(this.N, 4, true)); g.setAttribute('off', at(this.O, 2, true)); g.setAttribute('uv', at(this.U, 2, true)); g.setAttribute('tone', at(this.C, 4, true)); g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.m), 1)); this.P = this.N = this.O = this.U = this.C = this.I = null; return g; }
}

export function padMat(name = 'tree-pads') {
  const m = mat({ name, roughness: .86, specularIntensity: .4, side: THREE.DoubleSide, alphaTest: .5 }), vN = varyingProperty('vec3', 'vPadN'), up = vec3(0, 1, 0);
  m.positionNode = Fn((_, builder) => {
    const p = positionLocal.toVar(), V = cameraPosition.sub(p).normalize().toVar(), aim = attribute('tone', 'vec4').y, q = attribute('normal', 'vec4').xyz, o = attribute('off', 'vec2').mul(OFF), side = vec3(V.z, 0, V.x.negate()).normalize().toVar(), lift = up.sub(V.mul(V.y).mul(.6)).normalize().toVar();
    vN.assign(mix(q, side.mul(q.x.mul(.75)).add(lift.mul(q.y.mul(.55).add(.40))).add(V.mul(.55)), aim)); const off = side.mul(o.x).add(lift.mul(o.y)).mul(aim).add(gust(p, wind.t).mul(.012)).toVar(); if (builder.needsPreviousData()) positionPrevious.addAssign(off.add(gust(p, wind.prev).sub(gust(p, wind.t)).mul(.012))); return p.add(off);
  })();
  m.colorNode = Fn(() => { const t = texture(atlas(), attribute('uv', 'vec2')), snow = smoothstep(.16, .42, t.b), k = attribute('tone', 'vec4').x.mul(2.008), flat = step(attribute('tone', 'vec4').y, .5).mul(smoothstep(.5, .75, vN.normalize().y)), bare = attribute('tone', 'vec4').z, back = select(frontFacing, float(0), float(1)).mul(flat).max(bare); const green = mix(t.rgb, mix(vec3(.034, .043, .022).mul(t.g.mul(.5).add(.75)), vec3(.052, .068, .032), bare), snow.mul(back)); return vec4(mix(green.mul(k), t.rgb, snow.mul(back.oneMinus())), t.a); })();
  m.normalNode = Fn(() => { const n = vN.normalize(), v = transformNormalToView(n).normalize().toVar(), d = v.dot(positionViewDirection); return v.add(positionViewDirection.mul(float(.10).sub(d).max(0))).normalize(); })(); m.userData.gi = { albedo: [.22, .24, .20] }; return m;
}
