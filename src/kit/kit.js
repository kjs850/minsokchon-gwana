// Shared geometry helpers of the main house.
import * as THREE from 'three/webgpu';
import { timber, trs } from '../core/batch.js';

export const TAU = Math.PI * 2;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** deterministic pseudo random in 0..1 from up to three numbers */
export const rnd = (a, b = 0, c = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return x - Math.floor(x); };
let _id = 1; export const uid = () => _id++;

/** Timber tint around a base brightness: every piece ages a little differently (greyer or redder). */
export function woodTint(k = 1, seed = uid(), spread = .22) {
  const a = 1 + (rnd(seed, 1) - .5) * 2 * spread, w = (rnd(seed, 2) - .5) * .16; return [k * a * (1 + w), k * a, k * a * (1 - w)];
}

/** Raw triangle collector (non-indexed, flat normals unless given). */
export class Tri {
  constructor() { this.p = []; this.u = []; this.c = null; }
  /** quad a,b,c,d counter-clockwise with uvs */
  quad(a, b, c, d, ua, ub, uc, ud) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); this.u.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); return this; }
  tri(a, b, c, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.u.push(...ua, ...ub, ...uc); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return g; }
}

/**
 * Box with real 45 degree chamfers, all faces planar (safe for lightmaps). Centred. UV in metres, V along the longest side (or `grain`).
 * faces: 'all' | 'faces' (six big faces only) | 'edges' (chamfers only). skip: list of faces to omit, e.g. ['-y'].
 */
export function chamfer(w, h, d, { r = .006, seed = 0, grain = null, faces = 'all', skip = [], jitter = 0 } = {}) {
  const D = [w / 2, h / 2, d / 2], g = grain ? 'xyz'.indexOf(grain) : (w >= h && w >= d ? 0 : h >= d ? 1 : 2), R = Math.min(r, D[0] * .8, D[1] * .8, D[2] * .8), ou = rnd(seed, 3) * 3, ov = rnd(seed, 4) * 3, T = new Tri();
  const jit = (s, k) => (jitter ? (rnd(seed + s[0] * 1.3 + s[1] * 2.7 + s[2] * 5.1, k) - .5) * 2 * jitter : 0);
  const P = (s, ax) => [0, 1, 2].map((k) => s[k] * (D[k] - (k === ax ? 0 : R)) + jit(s, k));
  const uv = (p, ax) => { if (ax === g) { const o = [0, 1, 2].filter((k) => k !== ax); return [p[o[0]] + ou, p[o[1]] * .3 + ov]; } const o = 3 - ax - g; return [p[o] + (ax === (g + 1) % 3 ? 0 : D[ax]) + ou, p[g] + ov]; };
  const put = (list, ax, n) => { const [a, b, c] = list, e1 = b.map((v, i) => v - a[i]), e2 = c.map((v, i) => v - a[i]), m = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0) list = list.slice().reverse(); const U = list.map((p) => uv(p, ax)); if (list.length === 4) T.quad(...list, ...U); else T.tri(...list, ...U); };
  const S = (ax, s, u, v) => { const o = [0, 0, 0]; o[ax] = s; o[(ax + 1) % 3] = u; o[(ax + 2) % 3] = v; return o; };
  if (faces !== 'edges') for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { if (skip.includes((s < 0 ? '-' : '+') + 'xyz'[ax])) continue; const n = [0, 0, 0]; n[ax] = s; put([P(S(ax, s, -1, -1), ax), P(S(ax, s, 1, -1), ax), P(S(ax, s, 1, 1), ax), P(S(ax, s, -1, 1), ax)], ax, n); }
  if (faces !== 'faces' && R > 1e-4) {
    for (let c = 0; c < 3; c++) { const a = (c + 1) % 3, b = (c + 2) % 3; for (const sa of [-1, 1]) for (const sb of [-1, 1]) { const m = (t) => { const o = [0, 0, 0]; o[a] = sa; o[b] = sb; o[c] = t; return o; }; const n = m(0); if (skip.includes((sa < 0 ? '-' : '+') + 'xyz'[a]) || skip.includes((sb < 0 ? '-' : '+') + 'xyz'[b])) continue; put([P(m(-1), a), P(m(1), a), P(m(1), b), P(m(-1), b)], a === g ? b : a, n); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; put([P(s, 0), P(s, 1), P(s, 2)], (g + 1) % 3, s); }
  }
  return T.geo();
}

/** Many thin bars at once: list of [cx,cy,cz,w,h,d]. Back faces (-Z) are left out. */
export function bars(list, { back = false, seed = 1 } = {}) {
  const T = new Tri(); let i = 0;
  for (const [cx, cy, cz, w, h, d] of list) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2, o = rnd(seed, i++) * 4, up = h >= w; const U = (a, l) => (up ? [a + o, l + o] : [a + o, l + o]);
    const L = up ? (x, y) => U(x, y) : (x, y) => U(y, x);
    T.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], L(x0, y0), L(x1, y0), L(x1, y1), L(x0, y1));
    T.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], L(x1, y0), L(x1 + d, y0), L(x1 + d, y1), L(x1, y1));
    T.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], L(x0 - d, y0), L(x0, y0), L(x0, y1), L(x0 - d, y1));
    T.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], L(x0, y1), L(x1, y1), L(x1, y1 + d), L(x0, y1 + d));
    T.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], L(x0, y0 - d), L(x1, y0 - d), L(x1, y0), L(x0, y0));
    if (back) T.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], L(x1, y0), L(x0, y0), L(x0, y1), L(x1, y1));
  }
  return T.geo();
}

/**
 * Flat plaster sheet in the local XY plane, facing +Z (or -Z when flip). y0/y1 may be functions of x (roof line).
 * stain(x,y,h) -> [mud, damp, soot] 0..1, written into the vertex colour as 1 - .9*s (see materials `stained`).
 */
export function sheet({ x0, x1, y0, y1, z = 0, step = .13, breaks = [], stain = null, flip = false, tone = 1 }) {
  const f0 = typeof y0 === 'function' ? y0 : () => y0, f1 = typeof y1 === 'function' ? y1 : () => y1; const xs = [x0]; const n = Math.max(1, Math.round((x1 - x0) / step)); for (let i = 1; i < n; i++) xs.push(x0 + (x1 - x0) * i / n); xs.push(x1); for (const b of breaks) if (b > x0 + .01 && b < x1 - .01) xs.push(b); xs.sort((a, b) => a - b);
  let top = 0; for (const x of xs) top = Math.max(top, f1(x) - f0(x)); const m = Math.max(1, Math.round(top / step)); const P = [], N = [], U = [], C = [], I = [], s = flip ? -1 : 1;
  for (const x of xs) for (let j = 0; j <= m; j++) { const a = f0(x), h = Math.max(.001, f1(x) - a), y = a + h * j / m; P.push(x, y, z); N.push(0, 0, s); U.push(x * s, y); const t = stain ? stain(x, y, y - a) : [0, 0, 0]; C.push(...t.map((v) => (1 - .9 * cl(v)) * tone)); }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; if (flip) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

/** Natural rounded stone or lump: rounded box with low frequency bumps, smooth normals. */
export function lump(w, h, d, { round = .35, bump = .06, seed = 1, seg = 5, flat = 0 } = {}) {
  const g = new THREE.BoxGeometry(2, 2, 2, seg, seg, seg), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal, ph = [0, 1, 2, 3, 4, 5].map((k) => rnd(seed, k) * 9), D = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), q = new THREE.Vector3();
  const f = (x, y, z, o) => { v.set(x, y, z); const l = v.length() || 1, m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)); q.copy(v).multiplyScalar(m / l); v.lerp(q, round); const b = 1 + bump * (Math.sin(x * 2.1 + ph[0]) + Math.sin(y * 2.7 + ph[1] + x) + Math.sin(z * 2.3 + ph[2] + y * 1.4) + .5 * Math.sin(x * 5.3 + z * 4.1 + ph[3]) + .5 * Math.sin(y * 6.1 - z * 4.7 + ph[4])); o.set(v.x * D[0] * b, (flat && v.y > 0 ? v.y * mix(1, 1 / b, flat) : v.y) * D[1] * b, v.z * D[2] * b); return o; };
  const a = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)) > .5 ? 0 : Math.abs(n.getY(i)) > .5 ? 1 : 2; f(p.getX(i), p.getY(i), p.getZ(i), a); p.setXYZ(i, a.x, a.y, a.z); uv.setXY(i, (ax === 0 ? a.z : a.x) + ph[0], (ax === 1 ? a.z : a.y) + ph[1]); }
  g.computeVertexNormals();
  smoothByPosition(g); return g;
}
/** average normals of coincident vertices */
export function smoothByPosition(g) { const p = g.attributes.position, n = g.attributes.normal, M = new Map(); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`; let e = M.get(k); if (!e) M.set(k, e = [0, 0, 0, []]); e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i); e[3].push(i); } for (const [x, y, z, l] of M.values()) { const s = 1 / (Math.hypot(x, y, z) || 1); for (const i of l) n.setXYZ(i, x * s, y * s, z * s); } return g; }

/**
 * Sweep a closed cross-section along a path in the YZ plane or any plane. path: [[x,y,z],...], sec(t) -> [[a,b],...] ring (a = sideways, b = up).
 * side = sideways unit vector. V runs along the path (metres).
 */
export function sweep(path, sec, { side = [1, 0, 0], caps = true, seed = 1, smooth = true } = {}) {
  const S = new THREE.Vector3(...side), P = path.map((p) => new THREE.Vector3(...p)), n = P.length, pos = [], uv = [], idx = [], T = new THREE.Vector3(), U = new THREE.Vector3(); let L = 0; const ou = rnd(seed, 5) * 2, ov = rnd(seed, 6) * 2; let m = 0;
  for (let i = 0; i < n; i++) { if (i) L += P[i].distanceTo(P[i - 1]); T.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); U.crossVectors(T, S).normalize(); if (U.y < 0 && Math.abs(U.y) > .2) U.negate(); const r = sec(i / (n - 1)); m = r.length; let per = 0; for (let j = 0; j <= m; j++) { const [a, b] = r[j % m]; if (j) per += Math.hypot(a - r[j - 1][0], b - r[j - 1][1]); pos.push(P[i].x + S.x * a + U.x * b, P[i].y + S.y * a + U.y * b, P[i].z + S.z * a + U.z * b); uv.push(per + ou, L + ov); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // make sure the winding looks outwards
  { const c = P[0], a = new THREE.Vector3().fromArray(pos, 0), b = new THREE.Vector3().fromArray(pos, 3), d = new THREE.Vector3().fromArray(pos, (m + 1) * 3); const nn = b.clone().sub(a).cross(d.clone().sub(a)); if (nn.dot(a.clone().sub(c)) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); } }
  g.computeVertexNormals(); if (smooth) smoothByPosition(g);
  if (caps) { const G = g.toNonIndexed(), pa = [...G.attributes.position.array], na = [...G.attributes.normal.array], ua = [...G.attributes.uv.array]; for (const e of [0, n - 1]) { T.copy(P[e]).sub(P[e ? e - 1 : 1]).normalize(); const o = e * (m + 1), A = new THREE.Vector3(), B = new THREE.Vector3(); for (let j = 1; j < m - 1; j++) { let t = [o, o + j, o + j + 1]; A.fromArray(pos, t[1] * 3).sub(new THREE.Vector3().fromArray(pos, o * 3)); B.fromArray(pos, t[2] * 3).sub(new THREE.Vector3().fromArray(pos, o * 3)); if (A.cross(B).dot(T) < 0) t = [t[0], t[2], t[1]]; for (const k of t) { pa.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); na.push(T.x, T.y, T.z); const r = sec(e ? 1 : 0)[(k - o) % m]; ua.push(r[0] + ou, r[1] * .3 + ov); } } } g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2)); }
  return g;
}
/** Rounded rectangle ring for sweep, k = superellipse power (2 round .. 8 square) */
export const ringRect = (w, h, k = 4, n = 16) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(s), k), -1 / k); return [c * r * w / 2, s * r * h / 2]; });

/** Lathe from [[r,y],...], in either direction; UV in metres (u around at the mean radius, v along the profile). */
export function lathe(prof, seg = 20, { wob = 0, seed = 1 } = {}) {
  { const c = [...prof, [0, prof[prof.length - 1][1]], [0, prof[0][1]]]; let a = 0; c.forEach(([x, y], i) => { const [u, v] = c[(i + 1) % c.length]; a += x * v - u * y; }); if (a < 0) prof = prof.slice().reverse(); } // always facing outwards
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg), uv = g.attributes.uv; const R = prof.reduce((s, p) => s + p[0], 0) / prof.length; let L = 0; const V = prof.map((p, i) => (L += i ? Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0)); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * R + rnd(seed) * 3, V[i % prof.length] + rnd(seed, 1) * 3);
  if (wob) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + wob * (Math.sin(a * 2 + seed) + .6 * Math.sin(a * 3 + seed * 2 + p.getY(i) * 9)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
  return g;
}

/** Twisted rope / cord between points; UV along V. */
export function rope(points, r = .006, { sides = 5, seg = null, seed = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), L = c.getLength(), n = seg || Math.max(2, Math.ceil(L / .05)); const g = new THREE.TubeGeometry(c, n, r, sides, false), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * r * TAU + uv.getX(i) * L * .25 + seed * .13, uv.getX(i) * L); return g;
}

/** set per-vertex colour from fn(x,y,z) -> [r,g,b] */
export function paint(g, fn) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i), i), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

/** Soft folded textile pad: superellipsoid with sagging and small wrinkles. */
export function pad(w, h, d, { seed = 1, k = 5, nx = 18, nd = 12, ny = 8, sag = .1, edge = .18, round = 0 } = {}) {
  const g = new THREE.BoxGeometry(2, 2, 2, nx, ny, nd), p = g.attributes.position, uv = g.attributes.uv, ph = [0, 1, 2, 3].map((i) => rnd(seed, i) * 9);
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.pow(Math.pow(Math.abs(x), k) + Math.pow(Math.abs(z), k), 1 / k), m = Math.max(Math.abs(x), Math.abs(z)); if (r > 1e-5) { x *= m / r; z *= m / r; } const e = Math.max(Math.abs(x), Math.abs(z)), side = Math.sqrt(Math.max(0, 1 - Math.pow(e, 6))); const pinch = 1 - .06 * y * y; const hh = (edge + (1 - edge) * side) * (1 + sag * (Math.sin(x * 2.3 + ph[0]) * .5 + Math.sin(z * 2.9 + ph[1]) * .4 + Math.sin(x * 7 + z * 5 + ph[2]) * .16)); const rr = round ? round * h / 2 * (1 - Math.sqrt(1 - y * y * .98)) : 0; const X = x * (w / 2 - rr) * pinch * (1 + .012 * Math.sin(z * 6 + ph[3] + y * 2)), Z = z * (d / 2 - rr) * pinch * (1 + .012 * Math.sin(x * 7 + ph[2] + y * 2)); p.setXYZ(i, X, y * h / 2 * hh, Z); uv.setXY(i, X + (Math.abs(p.getY(i)) < h * .3 ? Z : 0), Z + y * h / 2); }
  g.computeVertexNormals(); smoothByPosition(g); return g;
}

/** timber between two corners of an axis-aligned box */
export const beamBox = (x0, y0, z0, x1, y1, z1, o = {}) => { const g = timber(x1 - x0, y1 - y0, z1 - z0, { r: .008, seed: uid() % 997, ...o }); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };
export { trs };

/** Re-project UVs per triangle (box mapping, metres) so that the grain (V) runs along the given axis. */
export function boxUV(g0, grain = 'y', seed = 1) {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, G = 'xyz'.indexOf(grain), uv = new Float32Array(p.count * 2), ou = rnd(seed, 7) * 3, ov = rnd(seed, 8) * 3, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a); c.sub(a); b.cross(c); const n = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)], ax = n.indexOf(Math.max(...n)); for (let k = 0; k < 3; k++) { const q = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]; let u, v; if (ax === G) { const o = [0, 1, 2].filter((t) => t !== G); u = q[o[0]]; v = q[o[1]] * .3; } else { u = q[3 - ax - G] + ax * .31; v = q[G]; } uv[(i + k) * 2] = u + ou; uv[(i + k) * 2 + 1] = v + ov; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** Extruded outline with a small bevel. pts [[a,b],...] in the plane, thickness t along the normal. plane: 'zy' (thickness along X) | 'xy' (thickness along Z). Centred on the thickness. */
export function prism(pts, t, { plane = 'zy', r = .005, grain = 'z', seed = 1, curve = 6 } = {}) {
  const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, t - 2 * r), bevelEnabled: r > 0, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 1, curveSegments: curve }); g.translate(0, 0, -t / 2 + r);
  if (plane === 'zy') g.rotateY(-Math.PI / 2); /* local x -> z */ g.computeVertexNormals(); return boxUV(g, grain, seed);
}
