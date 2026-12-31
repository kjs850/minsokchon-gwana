// Stone shapes for the ground module: flat paving slabs with rounded joints, hewn blocks, boulders.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from '../core/tex.js';
/** Collects flat irregular slabs: ring = [[x,z],...] counter-clockwise seen from above. */
export class Slabs {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  /** y(x,z) = height of the top; bev = width of the worn edge, drop = how far the edge falls */
  add(ring, y, tint, { bev = .014, drop = .035, ou = 0, ov = 0, ang = 0 } = {}) {
    const n = ring.length; let cx = 0, cz = 0; for (const [x, z] of ring) { cx += x / n; cz += z / n; } const ca = Math.cos(ang), sa = Math.sin(ang), top = [], low = [];
    for (const [x, z] of ring) { const dx = cx - x, dz = cz - z, l = Math.hypot(dx, dz) || 1, b = Math.min(bev, l * .3); top.push([x + dx / l * b, y(x, z), z + dz / l * b]); low.push([x, y(x, z) - drop, z]); }
    const v = (q, nx, ny, nz) => { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.u.push(q[0] * ca + q[2] * sa + ou, -q[0] * sa + q[2] * ca + q[1] + ov); this.c.push(tint[0], tint[1], tint[2]); }, C = [cx, y(cx, cz), cz];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = top[i], b = top[j], d = low[i], e = low[j]; v(C, 0, 1, 0); v(a, 0, 1, 0); v(b, 0, 1, 0); const N = (k) => { const dx = ring[k][0] - cx, dz = ring[k][1] - cz, l = Math.hypot(dx, dz) || 1; return [dx / l * .82, .57, dz / l * .82]; }, ni = N(i), nj = N(j); v(a, ni[0] * .5, .86, ni[2] * .5); v(d, ...ni); v(e, ...nj); v(a, ni[0] * .5, .86, ni[2] * .5); v(e, ...nj); v(b, nj[0] * .5, .86, nj[2] * .5); }
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); return g; }
}
/** Irregular paving of the strip [s0,s1] x [w0,w1]: list of cells, each a rounded polygon in (s, w). size = mean stone, joint = gap. */
export function paving(s0, s1, w0, w1, size, joint, rnd) {
  const rows = Math.max(1, Math.round((w1 - w0) / (size * .92))), dw = (w1 - w0) / rows, cols = Math.max(1, Math.round((s1 - s0) / size)), ds = (s1 - s0) / cols, P = []; for (let i = -1; i <= cols; i++) for (let j = 0; j < rows; j++) P.push([s0 + (i + .5 + (j % 2) * .5 + (rnd() - .5) * .78) * ds, w0 + (j + .5 + (rnd() - .5) * .62) * dw, i]); const out = [];
  P.forEach(([x, y, col], q) => {
    let poly = [[x - size * 1.2, w0], [x + size * 1.2, w0], [x + size * 1.2, w1], [x - size * 1.2, w1]].map(([a, b]) => [Math.max(s0, Math.min(s1, a)), b]);
    for (let k = Math.max(0, q - rows * 3); k < Math.min(P.length, q + rows * 3 + rows); k++) { if (k === q) continue; const [u, v] = P[k], nx = u - x, ny = v - y, d = (u * u + v * v - x * x - y * y) / 2, o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = a[0] * nx + a[1] * ny - d, fb = b[0] * nx + b[1] * ny - d; if (fa <= 0) o.push(a); if ((fa < 0) !== (fb < 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } poly = o; if (poly.length < 3) return; }
    let A = 0, cx = 0, cy = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], c = a[0] * b[1] - b[0] * a[1]; A += c; cx += (a[0] + b[0]) * c; cy += (a[1] + b[1]) * c; }); if (Math.abs(A) < size * size * .22) return; cx /= 3 * A; cy /= 3 * A; const g = joint * (.6 + rnd() * .9);
    let r = poly.map(([a, b]) => { const dx = cx - a, dy = cy - b, l = Math.hypot(dx, dy) || 1, k = Math.min(.6, g * .62 / l); return [a + dx * k, b + dy * k]; }); const c = []; r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .035) { c.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); return; } const t = .10 + rnd() * .10; c.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]); }); if (c.length >= 5) out.push(c.map(([a, b]) => [a + (rnd() - .5) * .014, b + (rnd() - .5) * .014]));
  }); return out;
}
/** Boulder: ball cut by random planes, softened, with a flattish top. detail 1..6 */
export function boulder(sx, sy, sz, seed, { flat = .5, detail = 4, cuts = 9 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const P = g.attributes.position, r = mulberry(seed), a = Array.from({ length: cuts }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, .62 + r() * .3]).map(([x, y, z, d]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, d]; }), f = [r() * 9, r() * 9];
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1; for (const [nx, ny, nw, d] of a) { const t = x * nx + y * ny + z * nw; if (t > d) k = Math.min(k, d / t + .02 * Math.min(1, (t - d) * 8)); } k = k * .96 + .04; k *= 1 + Math.sin(x * 5 + f[0]) * Math.sin(y * 6 + f[1]) * Math.sin(z * 5) * .05 + Math.sin(x * 13 + f[1]) * Math.sin(z * 11 + y * 9) * .018; x *= k; y *= k; z *= k; if (y > flat) y = flat + (y - flat) * .16; P.setXYZ(i, x * sx, y * sy, z * sz); }
  const uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) + P.getY(i) * .5 + f[0]; uv[i * 2 + 1] = P.getZ(i) + P.getY(i) * .7 + f[1]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
