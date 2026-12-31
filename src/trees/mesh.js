// Low level geometry tools of the trees module: a growable vertex buffer, tapered branch tubes, snow lying on branches,
// snow sheets over foliage pads and a small surface-nets mesher for fused trunks.
import * as THREE from 'three/webgpu';

export const hash = (x) => { const s = Math.sin(x * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** 1D value noise 0..1 */
export const n1 = (x, seed = 0) => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f), a = hash(i + seed * 57.3), b = hash(i + 1 + seed * 57.3); return a + (b - a) * t; };
const h2 = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
/** 2D value noise 0..1 */
export const n2 = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Any unit vector perpendicular to d, turned by angle a around d. */
export function perp(d, a) { const u = nrm(Math.abs(d[1]) < .9 ? cross(d, [0, 1, 0]) : cross(d, [1, 0, 0])), v = cross(d, u); return [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)]; }

/** Growable indexed vertex buffer: position, normal, uv (optional), colour, aux = (radius for the thin-line clamp, sway in metres). */
export class Geo {
  constructor({ uv = false, color = true, aux = true } = {}) { this.n = 0; this.m = 0; this.has = { uv, color, aux }; this.cap = 2048; this.icap = 6144; this.P = new Float32Array(this.cap * 3); this.N = new Float32Array(this.cap * 3); this.U = uv ? new Float32Array(this.cap * 2) : null; this.C = color ? new Float32Array(this.cap * 3) : null; this.A = aux ? new Float32Array(this.cap * 2) : null; this.I = new Uint32Array(this.icap); }
  grow() { this.cap *= 2; const g = (a, k) => { if (!a) return a; const b = new Float32Array(this.cap * k); b.set(a); return b; }; this.P = g(this.P, 3); this.N = g(this.N, 3); this.U = g(this.U, 2); this.C = g(this.C, 3); this.A = g(this.A, 2); }
  v(x, y, z, nx, ny, nz, u = 0, v = 0, c = WHITE, rad = 1, flex = 0) { if (this.n >= this.cap) this.grow(); const i = this.n++, j = i * 3, k = i * 2; this.P[j] = x; this.P[j + 1] = y; this.P[j + 2] = z; this.N[j] = nx; this.N[j + 1] = ny; this.N[j + 2] = nz; if (this.U) { this.U[k] = u; this.U[k + 1] = v; } if (this.C) { this.C[j] = c[0]; this.C[j + 1] = c[1]; this.C[j + 2] = c[2]; } if (this.A) { this.A[k] = rad; this.A[k + 1] = flex; } return i; }
  t(a, b, c) { if (this.m + 3 > this.icap) { this.icap *= 2; const b2 = new Uint32Array(this.icap); b2.set(this.I); this.I = b2; } this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
  get tris() { return this.m / 3; }
  /** recompute smooth normals for the vertices from..n using only triangles appended since index position m0 */
  smooth(from, m0) { const P = this.P, N = this.N, I = this.I; N.fill(0, from * 3, this.n * 3); for (let i = m0; i < this.m; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } } for (let i = from * 3; i < this.n * 3; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
  build() {
    const g = new THREE.BufferGeometry(), at = (a, k) => new THREE.BufferAttribute(a.slice(0, this.n * k), k); g.setAttribute('position', at(this.P, 3)); g.setAttribute('normal', at(this.N, 3)); if (this.U) g.setAttribute('uv', at(this.U, 2)); if (this.C) g.setAttribute('color', at(this.C, 3)); if (this.A) g.setAttribute('aux', at(this.A, 2));
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.m), 1)); this.P = this.N = this.U = this.C = this.A = this.I = null; return g;
  }
}
const WHITE = [1, 1, 1];
/** Append a turned, scaled, leaning copy of a small Geo with colours. */
export function stampGeo(G, g, x, y, z, ry, s, sy = s, tx = 0, tz = 0) { const b = G.n, c = Math.cos(ry), d = Math.sin(ry); for (let i = 0; i < g.n; i++) { const j = i * 3, X = g.P[j] * s, Y = g.P[j + 1] * sy, Z = g.P[j + 2] * s, u = g.N[j], w = g.N[j + 2]; G.v(x + X * c + Z * d + Y * tx, y + Y, z - X * d + Z * c + Y * tz, u * c + w * d, g.N[j + 1], w * c - u * d, 0, 0, [g.C[j], g.C[j + 1], g.C[j + 2]]); } for (let i = 0; i < g.m; i += 3) G.t(b + g.I[i], b + g.I[i + 1], b + g.I[i + 2]); }

/** Catmull-Rom through control points [x,y,z,r], resampled every `step` metres (step may shrink with the radius). */
export function curve(cp, step = .1) {
  const out = [], n = cp.length, at = (i) => cp[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), m = Math.max(1, Math.round(l / step)); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, p = []; for (let j = 0; j < 3; j++) p.push(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)); p.push(mix(b[3], c[3], t)); out.push(p); } }
  out.push(cp[n - 1].slice()); return out;
}
/** Point and direction on a polyline at 0..1 of its nodes. */
export function along(pts, t) { const f = clamp(t) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i, a = pts[i], b = pts[i + 1]; return { p: [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], r: mix(a[3], b[3], k), d: nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) }; }

const tang = (pts, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };

/**
 * Textured branch tube with parallel transport frames. u runs `wraps` times round the stem, v follows so that bark keeps its
 * proportions (it gets finer on thin wood, as in nature). disp(theta, s, x, y, z, u, v) -> metres pushed outwards.
 */
export function tube(geo, pts, { sides = 10, wraps = 1, v0 = 0, color = null, disp = null, tip = true, flex = 0, period = 0, layer = -1, wet = null } = {}) {
  let T = tang(pts, 0), U = perp(T, 0), v = v0, s = 0; const base = geo.n, n = pts.length, m0 = geo.m; let prevR = pts[0][3];
  for (let i = 0; i < n; i++) {
    const p = pts[i], T1 = tang(pts, i); { const k = dot(U, T1); U = nrm([U[0] - T1[0] * k, U[1] - T1[1] * k, U[2] - T1[2] * k]); T = T1; } const B = cross(T, U); const r = p[3];
    if (i) { const q = pts[i - 1], ds = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); s += ds; v += ds * (period ? 1 / period : wraps / (6.2832 * Math.max(.004, (r + prevR) / 2))); } prevR = r;
    for (let j = 0; j <= sides; j++) { const a = j / sides * 6.28318, c = Math.cos(a), d = Math.sin(a), nx = U[0] * c + B[0] * d, ny = U[1] * c + B[1] * d, nz = U[2] * c + B[2] * d, u = j / sides * wraps; let R = r; if (disp) R += disp(a, s, p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, u, v); geo.v(p[0] + nx * R, p[1] + ny * R, p[2] + nz * R, nx, ny, nz, u, v, color ? color(s, i / (n - 1), p) : WHITE, layer < 0 ? Math.max(r, .0005) : layer, layer < 0 ? flex * (i / (n - 1)) : wet ? wet(p) : 0); }
  }
  const w = sides + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = base + i * w + j, b = a + w; geo.t(a, a + 1, b + 1); geo.t(a, b + 1, b); }
  if (tip) { const p = pts[n - 1], r = p[3], c = geo.v(p[0] + T[0] * r * .9, p[1] + T[1] * r * .9, p[2] + T[2] * r * .9, T[0], T[1], T[2], wraps / 2, v, color ? color(s, 1, p) : WHITE, layer < 0 ? Math.max(r, .0005) : layer, layer < 0 ? flex : 0); const o = base + (n - 1) * w; for (let j = 0; j < sides; j++) geo.t(o + j, o + j + 1, c); }
  if (disp) { geo.smooth(base, m0); for (let i = 0; i < n; i++) { const a = (base + i * w) * 3, b = a + sides * 3; for (let k = 0; k < 3; k++) { const m = geo.N[a + k] + geo.N[b + k]; geo.N[a + k] = geo.N[b + k] = m; } for (const q of [a, b]) { const l = Math.hypot(geo.N[q], geo.N[q + 1], geo.N[q + 2]) || 1; geo.N[q] /= l; geo.N[q + 1] /= l; geo.N[q + 2] /= l; } } }
}

/** Cheap untextured twig: `sides` (3) sided, pointed. Snow threads can be laid on it with `snow` = height in metres. */
export function twig(geo, pts, color, { sides = 3, flex = 0, flex0 = 0, snow = 0, seed = 0, snowCol = SNOWC, cover = .6 } = {}) {
  const n = pts.length, base = geo.n; let T = tang(pts, 0), U = perp(T, seed); const last = n - 1;
  for (let i = 0; i < n; i++) { const p = pts[i], T1 = i ? tang(pts, i) : T, k = dot(U, T1); U = nrm([U[0] - T1[0] * k, U[1] - T1[1] * k, U[2] - T1[2] * k]); const B = cross(T1, U), fl = mix(flex0, flex, i / last); if (i === last) { geo.v(p[0], p[1], p[2], T1[0], T1[1], T1[2], 0, 0, color, Math.max(p[3], .0004), fl); break; } for (let j = 0; j < sides; j++) { const a = j / sides * 6.28318, c = Math.cos(a), d = Math.sin(a), nx = U[0] * c + B[0] * d, ny = U[1] * c + B[1] * d, nz = U[2] * c + B[2] * d; geo.v(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz, 0, 0, color, p[3], fl); } }
  for (let i = 0; i < last - 1; i++) for (let j = 0; j < sides; j++) { const a = base + i * sides + j, b = base + i * sides + (j + 1) % sides; geo.t(a, b, b + sides); geo.t(a, b + sides, a + sides); }
  const o = base + (last - 1) * sides, e = base + last * sides; for (let j = 0; j < sides; j++) geo.t(o + j, o + (j + 1) % sides, e);
  if (snow > 0) { let pb = -1; for (let i = 0; i < n; i++) { const p = pts[i], T1 = tang(pts, i), fl = mix(flex0, flex, i / last), flat = 1 - Math.abs(T1[1]); const k = flat > .22 && hash(seed * 7.7 + i * 3.1) < cover * (.5 + flat) ? 1 : 0; let S = cross(T1, [0, 1, 0]); const l = Math.hypot(...S) || 1; S = [S[0] / l, S[1] / l, S[2] / l]; const Q = cross(S, T1), r = p[3], end = i === 0 || i === last ? .35 : 1, w = (r * 1.05 + snow * .30) * end, h = (r * .7 + snow * (.6 + hash(seed + i * 1.7) * .8) * k * end); const b = geo.v(p[0] - S[0] * w + Q[0] * r * .25, p[1] - S[1] * w + Q[1] * r * .25, p[2] - S[2] * w + Q[2] * r * .25, -S[0] * .8 + Q[0] * .6, -S[1] * .8 + Q[1] * .6, -S[2] * .8 + Q[2] * .6, 0, 0, snowCol, .02, fl); geo.v(p[0] + Q[0] * h, p[1] + Q[1] * h, p[2] + Q[2] * h, Q[0], Q[1], Q[2], 0, 0, snowCol, .02, fl); geo.v(p[0] + S[0] * w + Q[0] * r * .25, p[1] + S[1] * w + Q[1] * r * .25, p[2] + S[2] * w + Q[2] * r * .25, S[0] * .8 + Q[0] * .6, S[1] * .8 + Q[1] * .6, S[2] * .8 + Q[2] * .6, 0, 0, snowCol, .02, fl); if (pb >= 0 && (k || i === last)) { geo.q(pb, pb + 1, b + 1, b); geo.q(pb + 1, pb + 2, b + 2, b + 1); } pb = k ? b : -1; } }
}
export const SNOWC = [.79, .805, .83];

/** Snow lying along a branch: thicker on level stretches, broken, tapering out where the wood gets steep. */
export function branchSnow(geo, pts, { h = .035, seed = 1, cut = .30, arc = 5, freq = 2.2, wide = .92, color = SNOWC } = {}) {
  const n = pts.length; let s = 0, pb = -1, pk = 0, tot = 0; for (let i = 1; i < n; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); const fade = Math.min(tot * .22, .25);
  for (let i = 0; i < n; i++) {
    const p = pts[i], T = tang(pts, i); if (i) { const q = pts[i - 1]; s += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
    const flat = 1 - Math.abs(T[1]) ** 1.4, no = n1(s * freq, seed) * .65 + n1(s * freq * 3.7 + 5, seed + 3) * .35; let k = sst(cut - .12, cut + .3, flat * (.35 + no * .95)); k *= sst(0, fade, s) * sst(0, fade, tot - s);
    let S = cross(T, [0, 1, 0]); const sl = Math.hypot(...S) || 1; S = [S[0] / sl, S[1] / sl, S[2] / sl]; const U = cross(S, T), r = p[3], W = r * wide * (.25 + .75 * Math.sqrt(k)) + .006 * k, hs = Math.min(h * Math.min(1, Math.sqrt(r / .05) + .18) * (.75 + .5 * no), r * .9 + .012) * k;
    const lean = (n1(s * 1.3, seed + 9) - .5) * .5 * r; // heaps lie slightly off centre
    const b = geo.n; for (let j = 0; j <= arc; j++) { const a = Math.PI * j / arc, c = -Math.cos(a), x = c * W + lean * k, yb = Math.sqrt(Math.max(0, r * r - Math.min(r * r, x * x))), e = Math.sin(a), y = yb + (hs + .004) * Math.pow(e, .6) - .006 - (1 - k) * r * .25; const f = .35 + hs / (W + .004); let nx = c * f, ny = e + .15; const l = Math.hypot(nx, ny); nx /= l; ny /= l; geo.v(p[0] + S[0] * x + U[0] * y, p[1] + S[1] * x + U[1] * y, p[2] + S[2] * x + U[2] * y, S[0] * nx + U[0] * ny, S[1] * nx + U[1] * ny, S[2] * nx + U[2] * ny, 0, 0, color, .05, 0); }
    if (pb >= 0 && (k > .02 || pk > .02)) for (let j = 0; j < arc; j++) geo.q(pb + j, pb + j + 1, b + j + 1, b + j); pb = b; pk = k;
  }
}

/**
 * Snow sheet: marching squares over a level function. L(x,z) >= 0 is covered; thickness grows from the rim like a drop.
 * base(x,z) = surface it rests on; H(level) = thickness. `under` (another Geo, colour) closes it from below.
 */
export function snowSheet(geo, { x0, x1, z0, z1, step, L, base, H, under = null, underCol = [.16, .17, .15], underDrop = .02, midCol = UMID, rimCol = URIM, color = SNOWC, aux = .05 }) {
  const nx = Math.max(2, Math.round((x1 - x0) / step)), nz = Math.max(2, Math.round((z1 - z0) / step)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, W = nx + 1; const lv = new Float32Array(W * (nz + 1)), id = new Int32Array(lv.length).fill(-1), ex = new Int32Array(lv.length).fill(-1), ez = new Int32Array(lv.length).fill(-1); const from = geo.n, m0 = geo.m;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) lv[j * W + i] = i === 0 || j === 0 || i === nx || j === nz ? -.2 : L(x0 + i * dx, z0 + j * dz);
  const ub = under ? under.n : 0, umap = under ? [] : null, rim = [];
  const vert = (x, z, l) => { const y = base(x, z), k = geo.v(x, y + (l > 0 ? H(l, x, z) : -.012), z, 0, 1, 0, 0, 0, color, aux, 0); if (l <= 0) rim.push(k); if (under) umap[k - from] = under.v(x, y - underDrop * (l > 0 ? 1 : 0) - .012, z, 0, -1, 0, 0, 0, l > .16 ? underCol : l > 0 ? midCol : rimCol, aux, 0); return k; };
  const node = (i, j) => { const q = j * W + i; if (id[q] < 0) id[q] = vert(x0 + i * dx, z0 + j * dz, lv[q]); return id[q]; };
  const eX = (i, j) => { const q = j * W + i; if (ex[q] < 0) { const a = lv[q], b = lv[q + 1]; ex[q] = vert(x0 + (i + a / (a - b)) * dx, z0 + j * dz, 0); } return ex[q]; }, eZ = (i, j) => { const q = j * W + i; if (ez[q] < 0) { const a = lv[q], b = lv[q + W]; ez[q] = vert(x0 + i * dx, z0 + (j + a / (a - b)) * dz, 0); } return ez[q]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * W + i, a = lv[q] > 0, b = lv[q + 1] > 0, c = lv[q + W + 1] > 0, d = lv[q + W] > 0; if (!a && !b && !c && !d) continue; const poly = []; if (a) poly.push(node(i, j)); if (a !== b) poly.push(eX(i, j)); if (b) poly.push(node(i + 1, j)); if (b !== c) poly.push(eZ(i + 1, j)); if (c) poly.push(node(i + 1, j + 1)); if (c !== d) poly.push(eX(i, j + 1)); if (d) poly.push(node(i, j + 1)); if (d !== a) poly.push(eZ(i, j)); for (let k = 1; k < poly.length - 1; k++) { geo.t(poly[0], poly[k + 1], poly[k]); if (under) under.t(umap[poly[0] - from], umap[poly[k] - from], umap[poly[k + 1] - from]); } }
  geo.smooth(from, m0); for (const k of rim) { const N = geo.N, i = k * 3; N[i + 1] = Math.max(-.1, N[i + 1] * .5); const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return ub;
}
const URIM = [3.4, 3.0, 5.2], UMID = [1.5, 1.45, 1.8];
/** Small irregular heap of snow (flat bottom), 6 x 2 segments. */
export function heap(geo, x, y, z, rx, h, rz, seed = 1, color = SNOWC, seg = 6, flex = 0) {
  const b = geo.n, a0 = hash(seed) * 6.28; for (const [q, e, nn] of [[1, -.12, .1], [.72, .72, .7]]) for (let j = 0; j < seg; j++) { const a = a0 + j / seg * 6.28318, k = q * (.78 + hash(seed * 3.3 + j) * .44), c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, nn); geo.v(x + c * rx * k, y + h * e * (.85 + hash(seed + j * 1.9) * .3), z + s * rz * k, c / l, nn / l, s / l, 0, 0, color, .02, flex); } const t = geo.v(x, y + h, z, 0, 1, 0, 0, 0, color, .02, flex);
  for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; geo.q(b + j, b + seg + j, b + seg + k, b + k); geo.t(b + seg + j, t, b + seg + k); }
}

// ---- fused trunks: smooth union of round cones, meshed with surface nets block by block (only the cones near a block are evaluated) ----
/** prims: [ax,ay,az,ra, bx,by,bz,rb, chain]: cones of one chain meet without swelling, chains are blended with radius k. */
export class Fused {
  constructor(prims, k) { this.k = k; this.n = prims.length; const Q = this.Q = new Float64Array(this.n * 12); prims.forEach((p, i) => { const o = i * 12, dx = p[4] - p[0], dy = p[5] - p[1], dz = p[6] - p[2]; for (let j = 0; j < 8; j++) Q[o + j] = p[j]; Q[o + 8] = dx; Q[o + 9] = dy; Q[o + 10] = dz; Q[o + 11] = 1 / Math.max(1e-6, dx * dx + dy * dy + dz * dz); }); this.G = Int32Array.from(prims, (p) => p[8]); this.all = Int32Array.from({ length: this.n }, (_, i) => i); this.use = this.all; this.m = this.n; this.D = new Float64Array(this.n); }
  one(i, x, y, z) { const Q = this.Q, o = i * 12, px = x - Q[o], py = y - Q[o + 1], pz = z - Q[o + 2]; let t = (px * Q[o + 8] + py * Q[o + 9] + pz * Q[o + 10]) * Q[o + 11]; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = px - Q[o + 8] * t, b = py - Q[o + 9] * t, c = pz - Q[o + 10] * t; return Math.sqrt(a * a + b * b + c * c) - (Q[o + 3] + (Q[o + 7] - Q[o + 3]) * t); }
  at(x, y, z) { const k = this.k, u = this.use, G = this.G, n = this.m; let d = 1e3, j = 0; while (j < n) { const g = G[u[j]]; let e = 1e3; while (j < n && G[u[j]] === g) { const q = this.one(u[j++], x, y, z); if (q < e) e = q; } const h = k - Math.abs(d - e); d = d < e ? d : e; if (h > 0) d -= h * h / k * .25; } return d; }
  /** keep only the cones that matter inside a ball; returns the distance at its centre */
  focus(x, y, z, R) { let lo = 1e3; for (let i = 0; i < this.n; i++) { const e = this.D[i] = this.one(i, x, y, z); if (e < lo) lo = e; } const b = this.buf ||= new Int32Array(this.n); let m = 0; for (let i = 0; i < this.n; i++) if (this.D[i] < lo + 2 * R + this.k * 1.6) b[m++] = i; this.use = b; this.m = m; return lo; }
  free() { this.use = this.all; this.m = this.n; }
}
/** Surface nets of field(x, y, z) in a box. F supplies the culling, pad = how far field may differ from F. Returns { P: [x,y,z..], I: [..] }. */
export function surfaceNets(F, field, [x0, y0, z0], [x1, y1, z1], h, pad = 0) {
  const nx = Math.ceil((x1 - x0) / h), ny = Math.ceil((y1 - y0) / h), nz = Math.ceil((z1 - z0) / h), P = [], I = [], B = 6, W = B + 1, c = new Float64Array(8), vid = new Map(), key = (i, j, k) => (k * (ny + 2) + j) * (nx + 2) + i, val = new Float64Array(W * W * W), R = B * h * .5 * 1.7321, at = (i, j, k) => (k * W + j) * W + i, quads = [];
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const cx = x0 + (bi + B / 2) * h, cy = y0 + (bj + B / 2) * h, cz = z0 + (bk + B / 2) * h, lo = F.focus(cx, cy, cz, R); if (lo > R + pad + F.k * .5 || lo < -(R + pad + F.k * .1)) continue;
    for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) val[at(i, j, k)] = field(x0 + (bi + i) * h, y0 + (bj + j) * h, z0 + (bk + k) * h);
    for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      let m = 0; for (let q = 0; q < 8; q++) { c[q] = val[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue; let sx = 0, sy = 0, sz = 0, n = 0; for (let e = 0; e < 24; e += 2) { const a = EDGE[e], b = EDGE[e + 1]; if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } }
      const gi = bi + i, gj = bj + j, gk = bk + k; vid.set(key(gi, gj, gk), P.length / 3); P.push(x0 + (gi + sx / n) * h, y0 + (gj + sy / n) * h, z0 + (gk + sz / n) * h); const v = c[0] < 0; if (v !== c[1] < 0) quads.push(0, gi, gj, gk, v ? 1 : 0); if (v !== c[2] < 0) quads.push(1, gi, gj, gk, v ? 1 : 0); if (v !== c[4] < 0) quads.push(2, gi, gj, gk, v ? 1 : 0);
    }
  }
  F.free(); const g = (i, j, k) => vid.get(key(i, j, k)); for (let q = 0; q < quads.length; q += 5) { const ax = quads[q], i = quads[q + 1], j = quads[q + 2], k = quads[q + 3], v = quads[q + 4]; const a = ax === 0 ? [g(i, j - 1, k - 1), g(i, j, k - 1), g(i, j, k), g(i, j - 1, k)] : ax === 1 ? [g(i - 1, j, k - 1), g(i - 1, j, k), g(i, j, k), g(i, j, k - 1)] : [g(i - 1, j - 1, k), g(i, j - 1, k), g(i, j, k), g(i - 1, j, k)]; if (a.some((x) => x === undefined)) continue; if (v) I.push(a[0], a[1], a[2], a[0], a[2], a[3]); else I.push(a[0], a[2], a[1], a[0], a[3], a[2]); }
  return { P, I };
}
const EDGE = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
