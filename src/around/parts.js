// Small building parts shared by the files of this module.
import * as THREE from 'three/webgpu';
import { trs, rnd, uid, chamfer, woodTint, Tri, bars } from '../kit/index.js';
import { groundY } from '../core/terrain.js';
import { snowOnPath, snowCap, drift } from './geo.js';
export const NG = { userData: { gi: false } };

/** Floor board with a flat light-mapped top, worn edges and visible sides. Corners x0..x1, z0..z1, top at y. grain 'x' | 'z'. ends: [dz at x1 for z0, z1 shift] for slanted ends (grain x only). */
export function board(b, mat, edge, x0, z0, x1, z1, y, { grain = 'x', k = 1, drop = .035, seed = uid(), dy = null, lm = 10, tint = null, slant = 0, gi = true } = {}) {
  const Y = y + (dy ?? (rnd(seed, 1) - .6) * .004), r = .004 + rnd(seed, 2) * .003, g = .0022 + rnd(seed, 3) * .0024, tilt = (rnd(seed, 4) - .5) * .002; x0 += g; x1 -= g; z0 += g; z1 -= g;
  const ou = rnd(seed, 5) * 5, ov = rnd(seed, 6) * 5, U = (x, z) => (grain === 'x' ? [z + ou, x + ov] : [x + ou, z + ov]), P = (x, z, h = 0) => [x, Y - h + (z > (z0 + z1) / 2 ? tilt : -tilt), z];
  const o = [[x0, z0], [x1, z0], [x1 + slant, z1], [x0, z1]], i = [[x0 + r, z0 + r], [x1 - r, z0 + r], [x1 + slant - r, z1 - r], [x0 + r, z1 - r]], T = new Tri(), E = new Tri(); T.quad(P(...i[3]), P(...i[2]), P(...i[1]), P(...i[0]), U(...i[3]), U(...i[2]), U(...i[1]), U(...i[0]));
  for (let s = 0; s < 4; s++) { const n = (s + 1) % 4; E.quad(P(...i[n]), P(...o[n], r), P(...o[s], r), P(...i[s]), U(...i[n]), U(...o[n]), U(...o[s]), U(...i[s])); E.quad(P(...o[n], r), P(...o[n], drop), P(...o[s], drop), P(...o[s], r), U(...o[n]), U(o[n][0] + drop, o[n][1] + drop), U(o[s][0] + drop, o[s][1] + drop), U(...o[s])); }
  const t = tint ? woodTint(1, seed, .20).map((v, q) => v * tint[q] * k) : woodTint(k, seed, .22); b.add(T.geo(), mat, null, { lm, tint: t }); b.add(E.geo(), edge, null, { tint: t.map((v) => v * .8), ...NG });
}
/** Square timber between two points in any direction; w = width (horizontal), h = height. */
export function strut(b, mat, a, c, w, h, { k = 1.2, r = .008, seed = uid(), o = {}, tint = null, jitter = .002 } = {}) {
  const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), D = C.clone().sub(A), l = D.length(), m = new THREE.Matrix4(), X = D.clone().normalize(), Z = Math.abs(X.y) > .999 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-X.z, 0, X.x).normalize().negate(), Y = Z.clone().cross(X); m.makeBasis(X, Y, Z).setPosition(A.add(C).multiplyScalar(.5));
  b.add(chamfer(l, h, w, { r, seed, jitter, grain: 'x' }), mat, m, { tint: tint || woodTint(k, seed, .14), ...o });
}
/** upright post with chamfered edges, foot at y0 */
export const post = (b, mat, x, z, y0, y1, w, d = w, { k = 1.2, r = .010, ry = 0, seed = uid(), o = {}, tint = null } = {}) => b.add(chamfer(w, y1 - y0, d, { r, seed, jitter: .002, grain: 'y' }), mat, trs(x, (y0 + y1) / 2, z, 0, ry, 0), { tint: tint || woodTint(k, seed, .14), ...o });
/** foot of a post: blown snow against it */
export const foot = (b, M, x, z, r = .3, h = .14, seed = 1) => b.add(drift(r, h, seed), M.snow, [x, groundY(x, z) + .01, z], NG);
/** strip of snow along a rail or board edge between two points */
export const railSnow = (b, M, a, c, w, h, seed = 1, n = 5) => b.add(snowOnPath(Array.from({ length: n }, (_, i) => a.map((v, k) => v + (c[k] - v) * i / (n - 1))), w, h, { seed, seg: Math.max(6, Math.round(Math.hypot(...a.map((v, k) => c[k] - v)) / .14)) }), M.snow, null, NG);
/** world rectangle round a rotated box (for colliders) */
export const rectOf = (x, z, ry, w, d) => { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), a = (w * c + d * s) / 2, b = (w * s + d * c) / 2; return [x - a, z - b, x + a, z + b]; };
/** quad with an atlas cell [u0,v0,u1,v1]; local frame: x to the right, y up, facing +Z. sub: part of the cell */
export function cellQuad(w, h, c, { sub = [0, 0, 1, 1], nx = 1, ny = 1 } = {}) { const g = new THREE.PlaneGeometry(w, h, nx, ny), u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const a = sub[0] + (sub[2] - sub[0]) * u.getX(i), v = sub[1] + (sub[3] - sub[1]) * u.getY(i); u.setXY(i, c[0] + (c[2] - c[0]) * a, c[1] + (c[3] - c[1]) * v); } return g; }
export { snowCap }; export { chamfer, trs, woodTint, rnd, uid, lump, stoneTint, Wall, foot as wfoot, lathe } from '../kit/index.js';
