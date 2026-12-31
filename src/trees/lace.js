// Thin wood as camera-facing ribbons. Twigs, shoots, blades of grass, distant trunks and threads of snow are strips that the vertex
// shader turns towards the viewer and shades as round rods (laceMat): one triangle for a twig tip instead of six, never thinner than
// a fraction of a pixel. Where a twig is thinner than that, a matching share of the twigs is taken away instead (`id`), so that a
// crown keeps the same transparency from 2 m to 200 m. Vertices with half width 0 and kind SOLID are ordinary little meshes (leaves, clots).
import * as THREE from 'three/webgpu';

export const HW = .4, SWAY = .06, ID = 4, WOOD = 0, SNOW = .5, SOLID = 1;   // scales of the packed attribute `aux`
/** Linear colour -> packed tone (square root, 8 bit). */
export const tone = (r, g, b) => [Math.sqrt(Math.min(1, r)) * 255 + .5 | 0, Math.sqrt(Math.min(1, g)) * 255 + .5 | 0, Math.sqrt(Math.min(1, b)) * 255 + .5 | 0];
export const shade = (t, k) => { const q = Math.sqrt(k); return [Math.min(255, t[0] * q | 0), Math.min(255, t[1] * q | 0), Math.min(255, t[2] * q | 0)]; };
export const WHITE = tone(.79, .805, .83);

export class Lace {
  constructor(cap = 1 << 14) { this.n = this.m = 0; this.cap = cap; this.icap = cap * 2; this.P = new Float32Array(cap * 3); this.N = new Int8Array(cap * 4); this.C = new Uint8Array(cap * 4); this.A = new Int16Array(cap * 4); this.I = new Uint32Array(this.icap); }
  room(nv, ni) {
    if (this.n + nv > this.cap) { while (this.n + nv > this.cap) this.cap *= 2; const g = (a, T, k) => { const b = new T(this.cap * k); b.set(a); return b; }; this.P = g(this.P, Float32Array, 3); this.N = g(this.N, Int8Array, 4); this.C = g(this.C, Uint8Array, 4); this.A = g(this.A, Int16Array, 4); }
    if (this.m + ni > this.icap) { while (this.m + ni > this.icap) this.icap *= 2; const b = new Uint32Array(this.icap); b.set(this.I); this.I = b; }
  }
  /** One vertex. a = axis of the ribbon (or normal of a solid), hw = signed half width in m, sway in m, id 0..4 = when it is dropped. */
  v(x, y, z, ax, ay, az, c, hw = 0, sway = 0, id = 0, kind = SOLID) {
    const i = this.n++, j = i * 3, k = i * 4; this.P[j] = x; this.P[j + 1] = y; this.P[j + 2] = z; this.N[k] = ax * 127; this.N[k + 1] = ay * 127; this.N[k + 2] = az * 127; this.C[k] = c[0]; this.C[k + 1] = c[1]; this.C[k + 2] = c[2]; this.C[k + 3] = 255;
    this.A[k] = hw / HW * 32767; this.A[k + 1] = sway / SWAY * 32767; this.A[k + 2] = Math.min(1, id / ID) * 32767; this.A[k + 3] = kind * 32767; return i;
  }
  t(a, b, c) { const I = this.I; I[this.m++] = a; I[this.m++] = b; I[this.m++] = c; }
  /** Ribbon along the first n points of S (flat array x, y, z, r); pointed at the end unless blunt. s0, s1 = sway at both ends. */
  rib(S, n, c, id = 0, s0 = 0, s1 = 0, kind = WOOD, blunt = false) {
    this.room(n * 2, n * 6); const b = this.n, last = n - 1;
    for (let i = 0; i < n; i++) {
      const k = i * 4, a = i ? k - 4 : k, e = i < last ? k + 4 : k; let x = S[e] - S[a], y = S[e + 1] - S[a + 1], z = S[e + 2] - S[a + 2]; const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l; const r = S[k + 3], w = s0 + (s1 - s0) * i / last;
      if (i === last && !blunt) { this.v(S[k], S[k + 1], S[k + 2], x, y, z, c, 0, w, id, kind); break; }
      this.v(S[k], S[k + 1], S[k + 2], x, y, z, c, r, w, id, kind); this.v(S[k], S[k + 1], S[k + 2], x, y, z, c, -r, w, id, kind);
    }
    const m = blunt ? last : last - 1; for (let i = 0; i < m; i++) { const q = b + i * 2; this.t(q, q + 1, q + 3); this.t(q, q + 3, q + 2); } if (!blunt) { const q = b + (last - 1) * 2; this.t(q, q + 1, q + 2); }
  }
  /** Thread of snow lying on such a ribbon: h = its height. Steep stretches stay bare. */
  thread(S, n, h, id = 0, s0 = 0, s1 = 0, c = WHITE) {
    this.room(n * 2 + 2, n * 6 + 6); const last = n - 1, up = (i) => { const k = i * 4, e = k + 4; const x = S[e] - S[k], y = S[e + 1] - S[k + 1], z = S[e + 2] - S[k + 2]; return Math.abs(y) / (Math.sqrt(x * x + y * y + z * z) || 1); };
    let open = -1; // pieces: every segment that is flat enough, pointed at the ends of a run
    for (let i = 0; i <= last; i++) {
      const flat = i < last && up(i) < .80, k = i * 4, r = S[k + 3], w = s0 + (s1 - s0) * i / last, hs = h * (.7 + .3 * Math.min(1, r / .004)), Y = S[k + 1] + r * .7 + hs * .42, hw = hs * .5 + r * .25;
      if (open < 0) { if (flat) { if (i === last - 1 || up(i + 1) >= .80) { // a single flat segment: spindle
        const e = k + 4, x = (S[k] + S[e]) / 2, y = (S[k + 1] + S[e + 1]) / 2 + r * .7 + hs * .42, z = (S[k + 2] + S[e + 2]) / 2; let ax = S[e] - S[k], ay = S[e + 1] - S[k + 1], az = S[e + 2] - S[k + 2]; const l = 1 / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l; const w1 = s0 + (s1 - s0) * (i + 1) / last, b = this.n, A = this.v(S[k], S[k + 1] + r, S[k + 2], ax, ay, az, c, 0, w, id, SNOW); this.v(x, y, z, ax, ay, az, c, hw, (w + w1) / 2, id, SNOW); this.v(x, y, z, ax, ay, az, c, -hw, (w + w1) / 2, id, SNOW); this.v(S[e], S[e + 1] + r * .5, S[e + 2], ax, ay, az, c, 0, w1, id, SNOW); this.t(A, b + 1, b + 2); this.t(b + 1, b + 3, b + 2); continue; }
        const e = k + 4; let ax = S[e] - S[k], ay = S[e + 1] - S[k + 1], az = S[e + 2] - S[k + 2]; const l = 1 / (Math.hypot(ax, ay, az) || 1); open = this.v(S[k], S[k + 1] + r, S[k + 2], ax * l, ay * l, az * l, c, 0, w, id, SNOW); this.prev = -1; } continue; }
      const a = k - 4; let ax = S[k] - S[a], ay = S[k + 1] - S[a + 1], az = S[k + 2] - S[a + 2]; const l = 1 / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l;
      if (flat) { const q = this.v(S[k], Y, S[k + 2], ax, ay, az, c, hw, w, id, SNOW); this.v(S[k], Y, S[k + 2], ax, ay, az, c, -hw, w, id, SNOW); if (this.prev < 0) this.t(open, q, q + 1); else { this.t(this.prev, this.prev + 1, q + 1); this.t(this.prev, q + 1, q); } this.prev = q; }
      else { const q = this.v(S[k], S[k + 1] + r * .6, S[k + 2], ax, ay, az, c, 0, w, id, SNOW); if (this.prev >= 0) this.t(this.prev, this.prev + 1, q); open = -1; }
    }
  }
  /** Append a copy of another Lace (template) with a rotation about Y, scale and position. */
  stamp(g, x, y, z, ry, s, sy = s, k = 1, tx = 0, tz = 0) {
    this.room(g.n, g.m); const b = this.n, c = Math.cos(ry), d = Math.sin(ry), q = Math.sqrt(k), P = this.P, N = this.N, C = this.C, A = this.A, hs = s;
    for (let i = 0; i < g.n; i++) { const j = i * 3, l = i * 4, o = (b + i) * 3, e = (b + i) * 4, X = g.P[j] * s, Y = g.P[j + 1] * sy, Z = g.P[j + 2] * s, nx = g.N[l], nz = g.N[l + 2]; P[o] = x + X * c + Z * d + Y * tx; P[o + 1] = y + Y; P[o + 2] = z - X * d + Z * c + Y * tz; N[e] = nx * c + nz * d; N[e + 1] = g.N[l + 1]; N[e + 2] = -nx * d + nz * c; const wood = g.A[l + 3] !== 16383 && g.C[l + 2] < 215; for (let h = 0; h < 3; h++) C[e + h] = wood ? Math.min(255, g.C[l + h] * q) : g.C[l + h]; C[e + 3] = 255; A[e] = g.A[l] * hs; A[e + 1] = g.A[l + 1]; A[e + 2] = g.A[l + 2]; A[e + 3] = g.A[l + 3]; }
    for (let i = 0; i < g.m; i++) this.I[this.m + i] = g.I[i] + b; this.n += g.n; this.m += g.m;
  }
  get tris() { return this.m / 3; }
  /** Triangles in the order in which the shader gives them up (see `live` in laceMat); returns their critical distances for core/detail.js, falling. */
  order(px = .32, keep = 2.2) {
    const n = this.m / 3, A = this.A, I = this.I, D = new Float32Array(n), one = (v) => { const k = v * 4; if (A[k + 3] > 24000) return 1e9; const r = Math.abs(A[k]) / 32767 * HW, id = A[k + 2] / 32767 * ID * .8 + 1e-6; return r === 0 || id >= keep ? 0 : r * keep * 1080 / (2 * px * id); };
    for (let i = 0; i < n; i++) D[i] = Math.max(one(I[i * 3]), one(I[i * 3 + 1]), one(I[i * 3 + 2])) * 1.02; const o = new Uint32Array(n).map((_, i) => i).sort((a, b) => D[b] - D[a]), J = new Uint32Array(this.icap); for (let i = 0; i < n; i++) { const a = o[i] * 3; J[i * 3] = I[a]; J[i * 3 + 1] = I[a + 1]; J[i * 3 + 2] = I[a + 2]; } this.I = J; return D.map((_, i) => D[o[i]]);
  }
  build() {
    const g = new THREE.BufferGeometry(), at = (a, k, norm) => new THREE.BufferAttribute(a.slice(0, this.n * k), k, norm); g.setAttribute('position', at(this.P, 3, false)); g.setAttribute('normal', at(this.N, 4, true)); g.setAttribute('tone', at(this.C, 4, true)); g.setAttribute('aux', at(this.A, 4, true));
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.m), 1)); this.P = this.N = this.C = this.A = this.I = null; return g;
  }
}

/** Scratch line: L.p(i, x, y, z, r) fills it, then rib/thread read it. */
export const S = new Float64Array(256);
export const sp = (i, x, y, z, r) => { const k = i * 4; S[k] = x; S[k + 1] = y; S[k + 2] = z; S[k + 3] = r; };
export const load = (pts) => { for (let i = 0; i < pts.length; i++) { const p = pts[i], k = i * 4; S[k] = p[0]; S[k + 1] = p[1]; S[k + 2] = p[2]; S[k + 3] = p[3]; } return pts.length; };

/** Dry curled leaf hanging from or lying at a point. d = direction of the midrib, n = rough face normal; lobes > 0 = maple. */
export function leaf(L, x, y, z, d, n, s, c, { curl = .5, sway = 0, id = 0, lobes = 0 } = {}) {
  let sx = d[1] * n[2] - d[2] * n[1], sy = d[2] * n[0] - d[0] * n[2], sz = d[0] * n[1] - d[1] * n[0]; const l = 1 / (Math.hypot(sx, sy, sz) || 1); sx *= l; sy *= l; sz *= l;
  const pt = (u, v, h, k = 1) => { const X = n[0] - sx * v * .8, Y = n[1] - sy * v * .8, Z = n[2] - sz * v * .8, m = 1 / (Math.hypot(X, Y, Z) || 1); return L.v(x + (d[0] * u + sx * v + n[0] * h) * s, y + (d[1] * u + sy * v + n[1] * h) * s, z + (d[2] * u + sz * v + n[2] * h) * s, X * m, Y * m, Z * m, k === 1 ? c : shade(c, k), 0, sway, id, SOLID); };
  if (lobes) { const H9 = (k) => { const v = Math.sin(x * 91.7 + z * 47.3 + k * 12.9898) * 43758.5453; return v - Math.floor(v); }; L.room(12, 30); const o = pt(.16, 0, 0, .8), R = []; for (let i = 0; i < 9; i++) { const a = -2.2 + i * .55 + (H9(i) - .5) * .16, tip = i % 2 === 0, q = tip ? [.40, .62, .84, .62, .40][i >> 1] * (.72 + .4 * H9(i + 3)) : .36 + .10 * H9(i + 7); R.push(pt(.16 + Math.cos(a) * q, Math.sin(a) * q, curl * q * (tip ? .75 : .12) * (.7 + .3 * Math.cos(a * 2)), tip ? 1.1 : .9)); } for (let i = 0; i < 8; i++) L.t(o, R[i], R[i + 1]); return; }
  L.room(8, 24); const a = pt(0, 0, 0, .8), b = pt(.36, 0, -.05, .85), b1 = pt(.34, .27, curl * .34), b2 = pt(.34, -.27, curl * .30), e = pt(.72, 0, curl * .12, .9), e1 = pt(.70, .19, curl * .42), e2 = pt(.70, -.19, curl * .36), f = pt(1, .02, curl * .55); for (const [p, q, r] of [[a, b1, b], [a, b, b2], [b, b1, e1], [b, e1, e], [b, e, e2], [b, e2, b2], [e, e1, f], [e, f, e2]]) L.t(p, q, r);
}
/** Lump of snow caught between twigs or lying in a fork: flat, ragged, lopsided. */
export function clot(L, x, y, z, R, h, seed, sway = 0, n = 6, id = 0) {
  const H = (k) => { const v = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; L.room(n * 2 + 1, n * 9); const b = L.n, a0 = H(0) * 6.28, el = .6 + H(1) * .4, ca = Math.cos(a0), sa = Math.sin(a0);
  for (const [q, e, ny] of [[1, -.15, .05], [.62, .72, .75]]) for (let j = 0; j < n; j++) { const a = j / n * 6.28318, k = q * R * (.65 + H(j + 2) * .6), u = Math.cos(a) * k, v = Math.sin(a) * k * el, X = u * ca - v * sa, Z = u * sa + v * ca, l = Math.hypot(X, Z) || 1, m = 1 / Math.hypot(1, ny); L.v(x + X, y + h * (e + (H(j + 9 + q) - .5) * .35), z + Z, X / l * m, ny * m, Z / l * m, WHITE, 0, sway, id, SOLID); }
  const t = L.v(x, y + h, z, 0, 1, 0, WHITE, 0, sway, id, SOLID); for (let j = 0; j < n; j++) { const k = (j + 1) % n; L.t(b + j, b + n + j, b + n + k); L.t(b + j, b + n + k, b + k); L.t(b + n + j, t, b + n + k); }
}
