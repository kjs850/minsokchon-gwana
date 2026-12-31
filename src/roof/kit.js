// Small mesh builder, noise, tile shapes and the instancer used by the whole module.
import * as THREE from 'three/webgpu';
import { mulberry } from '../core/tex.js';
export { mulberry };

/** Smooth value noise, 0..1 (repeats every 64 cells). */
export function noise(seed) {
  const r = mulberry(seed), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = r();
  return (x, y = 0) => { const xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const x0 = xi & 63, x1 = (xi + 1) & 63, y0 = (yi & 63) << 6, y1 = ((yi + 1) & 63) << 6; const p = T[x0 + y0], q = T[x1 + y0], s = T[x0 + y1], t = T[x1 + y1]; return p + (q - p) * a + (s - p) * b + (p - q - s + t) * a * b; };
}
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Current placement: everything added to a Mesher or Inst is turned about Y and shifted by it (y is not touched). Set by place(). */
const XF = { on: false, c: 1, s: 0, x: 0, z: 0 };
export function place(R) { if (!R) { XF.on = false; return; } Object.assign(XF, { on: true, c: Math.cos(R.ry), s: Math.sin(R.ry), x: R.x, z: R.z }); }
const px = (x, z) => XF.x + x * XF.c + z * XF.s, pz = (x, z) => XF.z - x * XF.s + z * XF.c, dx = (x, z) => x * XF.c + z * XF.s, dz = (x, z) => -x * XF.s + z * XF.c;

/** Indexed mesh builder: position, uv (metres), vertex colour. */
export class Mesher {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; this.nv = 0; }
  v(p, u = 0, v = 0, c = null) { if (XF.on) this.p.push(px(p[0], p[2]), p[1], pz(p[0], p[2])); else this.p.push(p[0], p[1], p[2]); this.u.push(u, v); if (c) this.c.push(c[0], c[1], c[2]); else this.c.push(1, 1, 1); return this.nv++; }
  tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** f(i,j) -> [[x,y,z],u,v,colour?]; keep(i,j) decides per cell. Front side: (di x dj). */
  grid(ni, nj, f, { flip = false, keep = null } = {}) {
    const o = this.nv; for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) { const q = f(i, j); this.v(q[0], q[1], q[2], q[3]); }
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { if (keep && !keep(i, j)) continue; const a = o + i * (nj + 1) + j, b = a + nj + 1; if (flip) this.quad(a, a + 1, b + 1, b); else this.quad(a, b, b + 1, a + 1); }
    return o;
  }
  /** Flat-shaded face from a list of points (fan). */
  face(pts, uv = null, c = null) { const o = this.nv; pts.forEach((p, k) => this.v(p, ...(uv ? uv[k] : [0, 0]), c)); for (let k = 1; k < pts.length - 1; k++) this.tri(o, o + k, o + k + 1); }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeVertexNormals(); return g;
  }
  mesh(name, material, ud = {}, weld = false) { const g = this.geo(); if (weld) weldSeam(g); if (!material.vertexColors) g.deleteAttribute('color'); const m = new THREE.Mesh(g, material); m.name = 'roof:' + name; Object.assign(m.userData, ud); m.matrixAutoUpdate = false; return m; }
  get tris() { return this.i.length / 3; }
}

/** Collects rigid copies of one shape -> InstancedMesh with a per-copy vec4 (tone, warmth, lichen, seed). */
export class Inst {
  constructor(name, geo, material) { this.name = name; this.geo = geo; this.mat = material; this.m = []; this.t = []; }
  /** p origin, X Y Z axes (unit), s = [sx,sy,sz], t = tint vec4 */
  add(p, X, Y, Z, s = [1, 1, 1], t = [1, .5, 0, 0]) { if (XF.on) { p = [px(p[0], p[2]), p[1], pz(p[0], p[2])]; X = [dx(X[0], X[2]), X[1], dz(X[0], X[2])]; Y = [dx(Y[0], Y[2]), Y[1], dz(Y[0], Y[2])]; Z = [dx(Z[0], Z[2]), Z[1], dz(Z[0], Z[2])]; } this.m.push(X[0] * s[0], X[1] * s[0], X[2] * s[0], 0, Y[0] * s[1], Y[1] * s[1], Y[2] * s[1], 0, Z[0] * s[2], Z[1] * s[2], Z[2] * s[2], 0, p[0], p[1], p[2], 1); this.t.push(...t); }
  get count() { return this.t.length / 4; }
  build() {
    const n = this.count; if (!n) return null; const g = this.geo.clone(); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(this.t), 4));
    const m = new THREE.InstancedMesh(g, this.mat, n); m.instanceMatrix.array.set(this.m); m.instanceMatrix.needsUpdate = true; m.name = 'roof:' + this.name; m.userData.gi = false; m.matrixAutoUpdate = false; m.computeBoundingSphere(); m.computeBoundingBox(); return m;
  }
}
/** Rotate a frame a little: yaw about Y, roll about Z, pitch about X (small angles). */
export function wobble({ X, Y, Z }, yaw, roll, pitch) {
  const r = (a, b, t) => { const c = Math.cos(t), s = Math.sin(t); return [[a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s], [b[0] * c - a[0] * s, b[1] * c - a[1] * s, b[2] * c - a[2] * s]]; };
  [Z, X] = r(Z, X, yaw); [X, Y] = r(X, Y, roll); [Y, Z] = r(Y, Z, pitch); return { X, Y, Z };
}
export const at = (f, x, y, z) => [f.p[0] + f.X[0] * x + f.Y[0] * y + f.Z[0] * z, f.p[1] + f.X[1] * x + f.Y[1] * y + f.Z[1] * z, f.p[2] + f.X[2] * x + f.Y[2] * y + f.Z[2] * z];

// ---- tile shapes. Local axes: X across, Y up from the bed, Z down the slope.
export const SUK_R = .075, SUK_Y = .028, AM_SAG = .046;
const strip = (M, rows, uv) => { const n = rows[0].length - 1; for (let k = 0; k < rows.length - 1; k++) M.grid(1, n, (i, j) => [rows[k + i][j], ...uv(k + i, j)], { flip: true }); };
/** Convex cover tile, L long, centred. The lower end is a real rim, a little proud of the next tile. */
export function sukGeo(L = .30, seg = 8, lo = false) {
  const M = new Mesher(), ring = (r, z) => { const a = [[r, SUK_Y - .035, z]]; for (let k = 0; k <= seg; k++) { const t = Math.PI * k / seg; a.push([Math.cos(t) * r, SUK_Y + Math.sin(t) * r, z]); } a.push([-r, SUK_Y - .035, z]); return a; };
  const uv = (k, j) => [j * .026, k * L]; const h = L / 2;
  if (lo) { strip(M, [ring(SUK_R - .006, -h - .012), ring(SUK_R, h)], uv); strip(M, [ring(SUK_R, h), ring(SUK_R - .018, h)], (k, j) => [j * .026, k * .02]); return finish(M); }
  strip(M, [ring(SUK_R - .007, -h - .012), ring(SUK_R, h - .006)], uv); strip(M, [ring(SUK_R, h - .006), ring(SUK_R - .004, h)], uv); strip(M, [ring(SUK_R - .004, h), ring(SUK_R - .018, h)], (k, j) => [j * .026, k * .02]); return finish(M);
}
/** Plain eave channel tile for the wall caps: top, rim, underside. Front at z = 0. */
export function eaveLoGeo(W = .302, seg = 5, len = .36) { const M = new Mesher(), A = (z, y) => Array.from({ length: seg + 1 }, (_, k) => { const s = 1 - 2 * k / seg; return [s * W / 2, AM_SAG * s * s + .010 + y, z]; }), U = (k, j) => [j * W / seg, k * .12]; strip(M, [A(-len, 0), A(0, 0)], U); strip(M, [A(0, 0), A(.002, -.026)], U); strip(M, [A(.002, -.026), A(-len, -.024)], U); return finish(M); }
/** Concave channel tile: only the exposed piece plus its lower rim. */
export function amGeo(W = .30, L = .15, seg = 8) {
  const M = new Mesher(), T = .019, arc = (z, y) => Array.from({ length: seg + 1 }, (_, k) => { const s = 1 - 2 * k / seg; return [s * W / 2, AM_SAG * s * s + y, z]; });
  strip(M, [arc(-L / 2 - .012, -.001), arc(L / 2 - .006, T)], (k, j) => [j * W / seg, k * L]); strip(M, [arc(L / 2 - .006, T), arc(L / 2, T - .005)], (k, j) => [j * W / seg, k * .01]); strip(M, [arc(L / 2, T - .005), arc(L / 2 + .001, -.008)], (k, j) => [j * W / seg, k * .02]); return finish(M);
}
/** Eave channel tile with a hanging tongue (raised rim, two relief lines) and a visible underside. Front at z = 0. */
export function dripGeo(W = .314, seg = 12, rows = 5) {
  const M = new Mesher(), top = (s) => AM_SAG * s * s + .012, D = .074, len = .36;
  const low = (s) => top(s) - .020 - D * Math.pow(Math.max(0, 1 - Math.abs(s) ** 2.6), .8) * (1 + .05 * Math.cos(s * 9.4));
  const X = (k) => (1 - 2 * k / seg), A = (z, y) => Array.from({ length: seg + 1 }, (_, k) => [X(k) * W / 2, top(X(k)) + y, z]);
  const relief = (s, t) => { const rim = Math.max(ss(.80, .93, t), ss(.80, .92, Math.abs(s))), line = Math.exp(-(((t - .30 - .10 * Math.cos(s * 6.3)) / .07) ** 2)) * ss(.9, .7, Math.abs(s)); return .007 * rim + .0045 * line; };
  strip(M, [A(-len, -.004), A(-.012, 0), A(0, -.005)], (k, j) => [j * W / seg, k * .18]);
  const F = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: seg + 1 }, (_, k) => { const s = X(k), t = r / rows, y = top(s) - .005 + (low(s) - top(s) + .005) * t; return [s * W / 2, y, .001 + relief(s, t) - t * .010]; })); strip(M, F, (k, j) => [j * W / seg, k * .02]);
  const B = Array.from({ length: seg + 1 }, (_, k) => { const s = X(k); return [s * W / 2, low(s), -.030]; }), C = Array.from({ length: seg + 1 }, (_, k) => [X(k) * W / 2, top(X(k)) - .020, -.034]); strip(M, [F[rows], B, C, A(-len, -.022)], (k, j) => [j * W / seg, k * .1]); return finish(M);
}
/** Round end disc with a plain rim and an eight-petal flower. Faces +Z, centre at the origin. UV 0..1 over the face (see discMask). */
export function discGeo(seg = 32, detail = true, R = .079) {
  const M = new Mesher(), rings = detail ? [[0, .011], [.015, .010], [.021, .001], [.043, 1], [.058, .001], [.064, .012], [.074, .012], [R, .006], [R, -.022]] : [[0, .004], [.058, .002], [.066, .011], [R, .006], [R, -.022]];
  M.grid(rings.length - 1, seg, (i, j) => { const t = Math.PI * 2 * j / seg, r = rings[i][0], z = rings[i][1] === 1 ? .001 + .010 * Math.abs(Math.cos(t * 4)) : rings[i][1]; return [[Math.cos(t) * r, Math.sin(t) * r, z], .5 + Math.cos(t) * r / R * .5, .5 + Math.sin(t) * r / R * .5]; }); return finish(M);
}
/** Lime plug in the open end of a cover tile (walls), rough and slightly domed. */
export function plugGeo(R = .068) { const M = new Mesher(), n = 7, rings = [[0, .020], [.80, .011], [1, -.012]]; M.grid(2, n + 4, (i, j) => { const k = Math.min(n, Math.max(0, j - 1)), t = Math.PI * k / n; let x = Math.cos(t) * R, y = Math.sin(t) * R; if (j === 0) y = -.036, x = R * .92; if (j >= n + 2) { y = -.036; x = R * .92 * (j - n - 3); } const q = rings[i][0], w = 1 + .05 * Math.sin(k * 2.3 + i); return [[x * q * w, y * q * w, rings[i][1] + .004 * Math.sin(k * 1.7 + i * 2)], x * q, y * q]; }); return finish(M); }
/** Flat ridge tile (jeoksae): L along Z, W across X, slightly arched, worn edges. */
export function slabGeo(L = .27, W = .23, T = .029) {
  const M = new Mesher(), P = [[-.5, 0, -.004], [-.5, .55, -.004], [-.46, 1, -.002], [-.2, 1, .004], [.2, 1, .004], [.46, 1, -.002], [.5, .55, -.004], [.5, 0, -.004]].map(([x, y, d]) => [x * W, y * T + d]).reverse(); const h = L / 2;
  strip(M, [P.map((p) => [p[0], p[1], -h]), P.map((p) => [p[0], p[1], h])], (k, j) => [j * .04, k * L]); for (const s of [1, -1]) M.face((s > 0 ? P : [...P].reverse()).map((p) => [p[0], p[1], h * s]), P.map((p) => [p[0], p[1]])); return finish(M);
}
/** Ridge end plaque (mangwa): arched head, raised border, a few plain relief lines. Faces +Z, foot at y = 0. */
export function plaqueGeo(W = .24, H = .29, T = .030) {
  const M = new Mesher(), n0 = 18, n = 22, out = (k, q) => { const t = Math.min(1, k / n0); let x, y; if (t < .22) { x = W / 2 * (.84 + .16 * t / .22); y = t / .22 * H * .5; } else if (t > .78) { x = -W / 2 * (.84 + .16 * (1 - t) / .22); y = (1 - t) / .22 * H * .5; } else { const a = (t - .22) / .56 * Math.PI; x = Math.cos(a) * W / 2; y = H * .5 + Math.sin(a) * H * .5; } if (k > n0) x = -W / 2 * .84 + W * .84 * (k - n0) / (n - n0); const cy = H * .42; return [x * q, cy + (y - cy) * q]; };
  const R = [[0, .010], [.18, .010], [.24, .003], [.40, .003], [.46, .010], [.54, .010], [.60, .002], [.78, .002], [.83, .012], [.95, .012], [1, .005]];
  M.grid(R.length - 1, n, (i, j) => { const p = out(j, R[i][0]); return [[p[0], p[1], T / 2 + R[i][1]], p[0], p[1]]; }); M.grid(1, n, (i, j) => { const p = out(j, 1); return [[p[0], p[1], i ? -T / 2 : T / 2 + .005], j * .03, i * T]; }); M.grid(1, n, (i, j) => { const p = out(j, i ? 0 : 1); return [[p[0], p[1], -T / 2], p[0], p[1]]; }); return finish(M);
}
/** Icicle hanging from the origin, unit length, unit root radius 1 (scale x/z by the radius). */
export function icicleGeo(seed, sides = 7, rings = 7) {
  const M = new Mesher(), n = noise(seed), bx = (n(1.5) - .5) * .5, bz = (n(7.3) - .5) * .5; M.grid(rings, sides, (i, j) => { const t = i / rings, a = Math.PI * 2 * j / sides; const r = i === rings ? 0 : (Math.pow(1 - t, .85) * .9 + .1) * (1 + (n(t * 7 + 3) - .5) * .42 + .10 * Math.sin(t * 34 + seed)) * (1 + .12 * Math.cos(a * 2 + seed)); return [[Math.cos(a) * r + bx * t * t, -t, Math.sin(a) * r + bz * t * t], a, t]; }, { flip: true }); return finish(M);
}
function finish(M) { const g = M.geo(); g.deleteAttribute('color'); return weldSeam(g); }
/** Average normals of coincident vertices that already point roughly the same way (closes the seam of round shapes). */
export function weldSeam(g) { const p = g.attributes.position, n = g.attributes.normal, map = new Map(); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`; (map.get(k) || map.set(k, []).get(k)).push(i); } const N = n.array.slice(); for (const l of map.values()) if (l.length > 1) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) { const d = N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2]; if (d > .72) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; } } const q = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / q, y / q, z / q); } return g; }
