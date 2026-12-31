// Geometry helpers of the around module: swept branches and ropes, noisy lathes, field stones, snow layers, local frames.
import * as THREE from 'three/webgpu';
import { trs } from '../core/batch.js';
import { mulberry } from '../core/tex.js';

export { trs, mulberry };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise, -1..1 */
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  return lerp(lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}

/** Collects into a Batch through a local frame (house, cart, ...). */
export class Local {
  constructor(batch, M = new THREE.Matrix4()) { this.b = batch; this.M = M; }
  add(geo, material, m = null, opts) { const w = this.M.clone(); if (Array.isArray(m)) m = new THREE.Matrix4().makeTranslation(...m); if (m) w.multiply(m); this.b.add(geo, material, w, opts); return this; }
  sub(m) { return new Local(this.b, this.M.clone().multiply(m)); }
  /** world position of a local point */
  at(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
}

export function geom(pos, uv, idx, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Average the normals of the first and last column of a (cols+1) x (rows+1) grid that closes on itself. */
export function sealSeam(g, cols, rows) {
  const n = g.attributes.normal, W = cols + 1; for (let j = 0; j <= rows; j++) { const a = j * W, b = a + cols; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } return g;
}
/** Grid of (cols+1) x (rows+1) points. f(i,j) -> [x,y,z,u,v,(r,g,b)]. */
export function grid(cols, rows, f, { flip = false, closed = false } = {}) {
  const pos = [], uv = [], idx = [], col = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const p = f(i, j); pos.push(p[0], p[1], p[2]); uv.push(p[3], p[4]); if (p.length > 5) col.push(p[5], p[6], p[7]); }
  const W = cols + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = geom(pos, uv, idx, col.length ? col : null); return closed ? sealSeam(g, cols, rows) : g;
}

/**
 * Tube swept along points (Catmull-Rom) with varying radius: branches, posts, ropes, handles.
 * r: number | (t) => radius | (t) => [ru, rv]. UV in metres (u around, v along) or rope mode (u 0..1, v in rope diameters).
 */
export function sweep(points, r, { sides = 8, seg = null, cap = true, rope = false, seed = 0, rough = 0, up = null } = {}) {
  const P = points.map((p) => new THREE.Vector3(...p)), curve = P.length > 2 ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : new THREE.LineCurve3(P[0], P[1]); const n = seg || Math.max(1, (P.length - 1) * 4);
  const R = typeof r === 'function' ? r : () => r; const pts = [], T = []; for (let i = 0; i <= n; i++) { pts.push(P.length > 2 ? curve.getPoint(i / n) : curve.getPoint(i / n)); }
  for (let i = 0; i <= n; i++) T.push(pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
  let N = up ? new THREE.Vector3(...up) : Math.abs(T[0].y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const pos = [], uv = [], idx = []; let len = 0; const W = sides + 1, r0 = [R(0)].flat()[0];
  for (let i = 0; i <= n; i++) {
    N.addScaledVector(T[i], -N.dot(T[i])).normalize(); const B = T[i].clone().cross(N); if (i) len += pts[i].distanceTo(pts[i - 1]); let q = R(i / n); const [ru, rv] = Array.isArray(q) ? q : [q, q];
    for (let k = 0; k <= sides; k++) { const a = k / sides * 6.28318, c = Math.cos(a), s = Math.sin(a), w = rough ? 1 + noise(c * 1.6 + seed * 7.1, s * 1.6 + len * 1.1 / Math.max(.02, r0) * .12, len * 3 + seed) * rough : 1; pos.push(pts[i].x + (N.x * c * ru + B.x * s * rv) * w, pts[i].y + (N.y * c * ru + B.y * s * rv) * w, pts[i].z + (N.z * c * ru + B.z * s * rv) * w); if (rope) uv.push(k / sides, len / (r0 * 5)); else uv.push(k / sides * 6.28318 * r0 + seed * .37, len + seed * .71); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) { const a = i * W + k, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
  if (cap) for (const e of [0, 1]) { const o = pos.length / 3, i = e * n, p = pts[i]; pos.push(p.x, p.y, p.z); uv.push(seed * .37, seed * .71); for (let k = 0; k <= sides; k++) { const s = (i * W + k) * 3; pos.push(pos[s], pos[s + 1], pos[s + 2]); const a = k / sides * 6.28318; uv.push(Math.cos(a) * r0 + seed * .37, Math.sin(a) * r0 + seed * .71); } for (let k = 0; k < sides; k++) e ? idx.push(o, o + 1 + k, o + 2 + k) : idx.push(o, o + 2 + k, o + 1 + k); }
  const g = geom(pos, uv, idx), nm = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * W, b = a + sides; const x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1; nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
export const rope = (points, r = .012, o = {}) => sweep(points, r, { sides: 5, rope: true, cap: false, ...o });

/** Crooked natural pole from a to b. wob = sideways wander in metres, r0 -> r1. */
export function polePath(a, b, { seed = 1, wob = .03, n = 6 } = {}) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), T = D.clone().normalize(), U = Math.abs(T.y) > .8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); U.addScaledVector(T, -U.dot(T)).normalize(); const V = T.clone().cross(U); const P = [];
  for (let i = 0; i <= n; i++) { const t = i / n, e = Math.sin(Math.PI * t) * .7 + .3 * (i > 0 && i < n); const p = A.clone().addScaledVector(D, t).addScaledVector(U, noise(t * 3.1 + seed * 3.7, seed) * wob * e).addScaledVector(V, noise(t * 3.1, seed * 5.3 + 9) * wob * e); P.push([p.x, p.y, p.z]); }
  return P;
}
export function pole(a, b, r0, r1, { seed = 1, wob = .03, sides = 8, n = 6, rough = .06, seg = null } = {}) {
  return sweep(polePath(a, b, { seed, wob, n }), (t) => lerp(r0, r1, t) * (1 + noise(t * 5 + seed, 3.3) * rough), { sides, seg: seg || n * 2, seed, rough });
}

/** Lathe from profile [[r,y],...]. uvMode 'm' metres or '01'. dent = relative radial noise. */
export function lathe(prof, segs = 24, { dent = 0, seed = 1, uv01 = null, hard = false } = {}) {
  const rows = prof.length - 1; const len = [0]; for (let i = 1; i <= rows; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); const rm = Math.max(...prof.map((p) => p[0]));
  const g = grid(segs, rows, (i, j) => { const a = i / segs * 6.283185, c = Math.cos(a), s = Math.sin(a); const k = dent ? 1 + noise(c * 1.3 + seed * 3.1, s * 1.3 + seed, prof[j][1] * 4) * dent : 1, r = prof[j][0] * k; return [c * r, prof[j][1], s * r, uv01 ? i / segs * (uv01[2] || 1) : i / segs * rm * 6.283, uv01 ? lerp(uv01[0], uv01[1], len[j] / len[rows]) : len[j]]; }, { flip: true, closed: true });
  if (hard) { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; } return g;
}
/** Smooth profile through control points [[r,y],...] */
export function spline(pts, n = 24) { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'); return c.getPoints(n).map((p) => [Math.max(0, p.x), p.y]); }

const _st = []; /** Rounded field stone, unit size (-.5...5), 12 shapes. */
export function stone(k = 0, blocky = .55, det = 1) {
  const id = (k % 12 + 12) % 12, key = id + '|' + blocky + '|' + det; if (_st[key]) return _st[key]; const g0 = new THREE.IcosahedronGeometry(1, det), p0 = g0.attributes.position; const map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p0.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p0, i).normalize(); const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; let q = map.get(key); if (q === undefined) { map.set(key, q = pos.length / 3); const f = (x) => Math.sign(x) * Math.pow(Math.abs(x), blocky); const m = 1 / Math.pow(Math.pow(Math.abs(f(v.x)), 4) + Math.pow(Math.abs(f(v.y)), 4) + Math.pow(Math.abs(f(v.z)), 4), .25), d = 1 + noise(v.x * 1.7 + id * 9.1, v.y * 1.7, v.z * 1.7 + id) * .2 + (det > 1 ? noise(v.x * 4 + id, v.y * 4, v.z * 4) * .07 : 0); pos.push(f(v.x) * m * d * .5, f(v.y) * m * d * .5, f(v.z) * m * d * .5); } idx.push(q); }
  const uv = new Array(pos.length / 3 * 2).fill(0), g = geom(pos, uv, idx).toNonIndexed(), P = g.attributes.position, U = g.attributes.uv; // box projected uv
  for (let t = 0; t < P.count; t += 3) { const a = new THREE.Vector3().fromBufferAttribute(P, t), b = new THREE.Vector3().fromBufferAttribute(P, t + 1), c = new THREE.Vector3().fromBufferAttribute(P, t + 2), n = b.clone().sub(a).cross(c.clone().sub(a)); const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z); [a, b, c].forEach((v, i) => { const [u, w] = x > y && x > z ? [v.z, v.y] : y > z ? [v.x, v.z] : [v.x, v.y]; U.setXY(t + i, u * (det > 1 ? .6 : .3) + id * .23, w * (det > 1 ? .6 : .3) + id * .31); }); }
  return (_st[key] = g);
}

/** Snow layer over a rectangle w x d (centre origin). h(x,z) = thickness; <= 0 hides under the surface. step = grid size. */
export function snowField(w, d, h, step = .05, rc = .10) {
  const nx = Math.max(4, Math.round(w / step)), nz = Math.max(4, Math.round(d / step)); return grid(nx, nz, (i, j) => { let x = (i / nx - .5) * w, z = (j / nz - .5) * d; const a = Math.abs(x) - w / 2 + rc, b = Math.abs(z) - d / 2 + rc; if (a > 0 && b > 0) { const l = Math.hypot(a, b); if (l > rc) { x -= Math.sign(x) * a * (1 - rc / l); z -= Math.sign(z) * b * (1 - rc / l); } } return [x, h(x, z), z, x, z]; }, { flip: true });
}
/** Rounded edge factor: d = distance inside the border, e = width of the rounding. 0..1 */
export const dome = (d, e) => { const t = clamp(d / e); return Math.sqrt(1 - (1 - t) * (1 - t)); };
/** Round snow cap radius r, height h on y = 0, drooping `over` below the rim. */
export function snowCap(r, h, seed = 1, { over = .012, segs = 22, rings = 8, lump = .22 } = {}) {
  return grid(segs, rings, (i, j) => { const a = i / segs * 6.283185, c = Math.cos(a), s = Math.sin(a), q = 1 - Math.pow(1 - j / rings, 1.7); const R = r * (1 + noise(c * 1.2 + seed * 4.1, s * 1.2, seed) * .07); const y = j === rings ? -over : dome((1 - q) * r, Math.min(r * .62, h * 1.25)) * h * (1 + noise(c * q * 1.6 + seed, s * q * 1.6, seed * 2.7) * lump); const rr = j === rings ? R * .985 : R * q; return [c * rr, y, s * rr, c * rr, s * rr]; }, { closed: true });
}
/** Snow lying along the top of a swept path (rails, ropes, branches). */
export function snowOnPath(points, w, h, { seed = 1, seg = null } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = seg || points.length * 5, m = 6; return grid(m, n, (i, j) => { const t = j / n, p = c.getPoint(t), T = c.getTangent(t), l = Math.hypot(T.x, T.z) || 1, a = Math.PI * i / m, e = Math.sqrt(clamp(Math.min(t, 1 - t) * n / 1.6)), k = e * clamp(.8 + noise(t * n * .24, seed * 3.3) * .7, .05, 1.4); return [p.x + T.z / l * Math.cos(a) * w * .5 * (.5 + .5 * k), p.y + Math.sin(a) * h * k - .004, p.z - T.x / l * Math.cos(a) * w * .5 * (.5 + .5 * k), t, i / m]; }, { flip: false });
}
export const jitter = (r, a) => (r() - .5) * 2 * a;
/** tint around 1 with a warm/cold shift */
export const tint = (r, v = .12, w = .04, b = 1) => { const k = b * (1 + jitter(r, v)), q = jitter(r, w); return [k * (1 + q), k, k * (1 - q)]; };
/** Plane facing +Z with UVs in metres. */
export function planeM(w, h, ou = 0, ov = 0) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w + ou, u.getY(i) * h + ov); return g; }
/** Distance to the border of a rectangle (half sizes hx, hz) with round corners rc, positive inside. */
export function edgeD(x, z, hx, hz, rc) { const a = hx - Math.abs(x), b = hz - Math.abs(z); return a < rc && b < rc ? rc - Math.hypot(rc - a, rc - b) : Math.min(a, b); }
/** Snow blown up against the foot of a post: h high at the post, runs out at radius r. */
export function drift(r, h, seed = 1, { segs = 26, rings = 6, rough = 0 } = {}) {
  return grid(segs, rings, (i, j) => {
    const a = i / segs * 6.283185, c = Math.cos(a), s = Math.sin(a), q = j / rings, wide = rough ? .16 * Math.sin(a * 2 + seed) + .10 * Math.sin(a * 3 + seed * 2.7) + rough * (noise(c * 5 + seed, s * 5, seed) + .6 * noise(c * 11, s * 11 + seed, seed)) : noise(c * 1.3 + seed * 2.3, s * 1.3, seed) * .28, R = r * (1 + wide) * q;
    return [c * R, h * (1 + noise(c * 1.1, s * 1.1, seed + 5) * .35 + rough * noise(c * q * 6, s * q * 6, seed)) * Math.pow(1 - Math.max(0, (q - .16) / .84), 1.35) + (1 - q) * .02 - (j === rings ? .05 : 0), s * R, c * R, s * R];
  }, { closed: true });
}

/** Snow lying on top of a stone: follows the real surface of geometry G under matrix m, ends where the stone gets steep. Result is in world axes around the centre [x, z], y absolute. */
export function snowOver(G, m, h, seed = 1, { segs = 32, rings = 8, steep = 1.0 } = {}) {
  const P = G.attributes.position, I = G.index.array, V = new Float32Array(P.count * 3), v = new THREE.Vector3(), T = []; let cx = 0, cz = 0, n = 0, rad = 0;
  for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(m); v.toArray(V, k * 3); cx += v.x; cz += v.z; n++; } cx /= n; cz /= n;
  for (let k = 0; k < P.count; k++) rad = Math.max(rad, Math.hypot(V[k * 3] - cx, V[k * 3 + 2] - cz));
  for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], ax = V[a], az = V[a + 2], ux = V[b] - ax, uz = V[b + 2] - az, wx = V[c] - ax, wz = V[c + 2] - az, d = ux * wz - uz * wx; if (d < -1e-9) T.push([ax, V[a + 1], az, ux, V[b + 1] - V[a + 1], uz, wx, V[c + 1] - V[a + 1], wz, 1 / d]); } // faces looking up only
  const top = (x, z) => { let y = -1e9; for (const [ax, ay, az, ux, uy, uz, wx, wy, wz, d] of T) { const px = x - ax, pz = z - az, s = (px * wz - pz * wx) * d, t = (ux * pz - uz * px) * d; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0002) y = Math.max(y, ay + s * uy + t * wy); } return y; };
  const st = rad / 22, R = []; for (let i = 0; i < segs; i++) { const a = i / segs * 6.283185, c = Math.cos(a), s = Math.sin(a); let r = 0, y = top(cx, cz); for (let q = st; q < rad; q += st) { const w = top(cx + c * q, cz + s * q); if (w < -1e8 || (y - w) / st > steep && q > rad * .3) break; r = q; y = w; } R.push(r); }
  const S = R.map((_, i) => Math.min(R[i], (R[(i + segs - 1) % segs] + R[i] * 2 + R[(i + 1) % segs]) / 4) * (.97 - .10 * Math.abs(noise(i * .9, seed, 3))));
  return grid(segs, rings, (i, j) => { const k = i % segs, a = k / segs * 6.283185, c = Math.cos(a), s = Math.sin(a), q = 1 - Math.pow(1 - j / rings, 1.6), r = S[k] * q, x = cx + c * r, z = cz + s * r, y = top(x, z), d = j === rings ? -.012 : dome(S[k] - r, Math.max(.03, h * 1.3)) * h * (1 + noise(x * 5 + seed, z * 5, seed) * .35) + .003; return [x, y + d, z, x, z]; }, { closed: true });
}
