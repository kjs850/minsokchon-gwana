// Things standing in the front yard and round the performance ground: roofed information boards, grey masts, loudspeaker boxes on posts, litter boxes, split log benches, boulders. All of them carry snow.
import * as THREE from 'three/webgpu';
import { chamfer, trs, woodTint, rnd, lump, Tri, stoneTint, smoothByPosition } from '../kit/index.js';
import { PLACE } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { pillow } from '../core/snow.js';
import { PIC } from './mats.js';
import { cellQuad, rectOf, foot, NG } from './parts.js';
import { sweep, lathe, snowCap, snowOver, drift, snowOnPath, stone, noise, grid, lerp, mulberry, clamp, rope } from './geo.js';

export function buildProps(b, M, col) {
  PLACE.boards.forEach((p, i) => board(b, M, col, p, i)); PLACE.poles.forEach((p, i) => mast(b, M, col, p, i)); wires(b, M);
  PLACE.speakers.forEach((p, i) => speaker(b, M, col, p, i)); PLACE.bins.forEach((p, i) => bin(b, M, col, p, i)); PLACE.logs.forEach((p, i) => log(b, M, col, p, i)); PLACE.boulders.forEach((p, i) => boulder(b, M, col, p, i));
}
/** local frame: add a chamfered board at (x,y,z) */
const local = (b, m0, mat, seed) => { let i = 0; return (w, h, d, x, y, z, { k = .55, rx = 0, ry = 0, rz = 0, grain = null, m = mat, r = .005, o = {} } = {}) => { const s = seed + i++; b.add(chamfer(w, h, d, { r, seed: s, jitter: .0015, grain }), m, m0.clone().multiply(trs(x, y, z, rx, ry, rz)), { tint: woodTint(k, s, .13), ...o }); }; };

function board(b, M, col, p, i) { // two posts in front, two behind, panel in a frame, hipped plank roof
  const w = p.w, g = groundY(p.x, p.z), m0 = trs(p.x, g, p.z, 0, p.ry, 0), add = local(b, m0, M.brown, 2000 + i * 60), pw = w - .30, dep = .34, y0 = .98, y1 = 1.86, ye = 1.93, c = Math.cos(p.ry), s = Math.sin(p.ry), gy = (x, z) => groundY(p.x + x * c + z * s, p.z - x * s + z * c) - g;
  for (const x of [-1, 1]) for (const z of [dep / 2, -dep / 2]) { const X = x * (pw / 2 + .045), f = gy(X, z) - .12; add(.085, ye - f, .085, X, (ye + f) / 2, z, { grain: 'y', k: .56, r: .008 }); foot(b, M, p.x + X * c + z * s, p.z - X * s + z * c, .20 + rnd(i, X) * .08, .075, i * 4 + x + 9); }
  for (const x of [-1, 1]) { add(.05, .07, dep - .08, x * (pw / 2 + .045), y0 - .03, 0, { k: .5 }); add(.05, .07, dep - .08, x * (pw / 2 + .045), ye - .10, 0, { k: .5 }); } add(pw, .075, .06, 0, y0 - .02, dep / 2 - .002, { k: .60 }); add(pw, .06, .06, 0, y1 + .025, dep / 2 - .002, { k: .60 }); add(pw, .07, .05, 0, ye - .06, -dep / 2, { k: .5 });
  b.add(cellQuad(pw - .012, y1 - y0 - .012, PIC.plan[i]), M.pic, m0.clone().multiply(trs(0, (y0 + y1) / 2 + .006, dep / 2 + .004)), { lm: 12 }); for (let k = 0; k < 4; k++) add((pw) / 4 - .004, y1 - y0 + .04, .022, -pw / 2 + (k + .5) * pw / 4, (y0 + y1) / 2, dep / 2 - .014, { grain: 'y', k: .46, r: .002 });
  // roof: boards running down the slopes over a frame, narrow ridge board
  const A = w / 2 + .10, B = dep / 2 + .29, rh = .30, ra = A - .36, n = 13, E = ye + .015; add(2 * A - .16, .05, .07, 0, ye + .0, B - .12, { k: .5 }); add(2 * A - .16, .05, .07, 0, ye + .0, -B + .12, { k: .5 }); for (const x of [-1, 1]) add(.07, .05, 2 * B - .3, x * (A - .12), ye + .001, 0, { k: .5 });
  const slab = (P, th, k, seed) => { const T = new Tri(), n = new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])).cross(new THREE.Vector3(...P[3]).sub(new THREE.Vector3(...P[0]))).normalize().multiplyScalar(th), dn = (v) => [v[0] - n.x, v[1] - n.y, v[2] - n.z], L = (a, c) => Math.hypot(...a.map((v, q) => v - c[q])), W = L(P[0], P[1]), S = L(P[1], P[2]), o = rnd(seed, 2) * 3; T.quad(...P, [o, 0], [o + W, 0], [o + W, S], [o, S]); for (let q = 0; q < 4; q++) { const a = P[q], d = P[(q + 1) % 4], l = L(a, d); T.quad(dn(a), dn(d), d, a, q % 2 ? [o, 0] : [o, 0], q % 2 ? [o, l] : [o + l, 0], q % 2 ? [o + th, l] : [o + l, th], q % 2 ? [o + th, 0] : [o, th]); } T.quad(dn(P[3]), dn(P[2]), dn(P[1]), dn(P[0]), [o, S], [o + W, S], [o + W, 0], [o, 0]); b.add(T.geo(), M.brown, m0, { tint: woodTint(k, seed, .16) }); };
  for (const f of [1, -1]) for (let q = 0; q < n; q++) { const x0 = -A + 2 * A * q / n, x1 = x0 + 2 * A / n, hip = (x) => clamp((A - Math.abs(x)) / (A - ra)), e = .004 + rnd(i * 9 + f, q) * .010, yy = (x) => E + rh * hip(x), zz = (x) => B * (1 - hip(x)); const a = x0 + .002, d = x1 - .002, P = [[a, E - e, f * (B + e)], [d, E - e, f * (B + e)], [d, yy(d) + .001, f * zz(d)], [a, yy(a) + .001, f * zz(a)]]; slab(f > 0 ? P : [P[1], P[0], P[3], P[2]], .022, .52, 2100 + i * 40 + q + (f > 0 ? 0 : 20)); }
  for (const x of [-1, 1]) for (let q = 0; q < 4; q++) { const z0 = -B + 2 * B * q / 4 + .002, z1 = -B + 2 * B * (q + 1) / 4 - .002, hz = (z) => 1 - Math.abs(z) / B, P = [[x * (A + .004), E - .003, z1], [x * (A + .004), E - .003, z0], [x * (A - (A - ra) * hz(z0)), E + rh * hz(z0), z0], [x * (A - (A - ra) * hz(z1)), E + rh * hz(z1), z1]]; slab(x > 0 ? P : [P[1], P[0], P[3], P[2]], .022, .5, 2160 + i * 40 + q + (x > 0 ? 0 : 9)); }
  add(2 * ra + .08, .05, .10, 0, E + rh + .018, 0, { k: .5 });
  const NX = 40, NZ = 18, sn = grid(NX, NZ, (a, d) => { const x = (a / NX - .5) * 2 * (A + .012), z = (d / NZ - .5) * 2 * (B + .012), h = Math.min(clamp((A - Math.abs(x)) / (A - ra)), 1 - Math.min(1, Math.abs(z) / B)), e = Math.min(A + .012 - Math.abs(x), B + .012 - Math.abs(z)), t = clamp(e / .07), dome = Math.sqrt(1 - (1 - t) ** 2); return [x, E + rh * h + .004 + (.085 * dome * (1 + .28 * noise(x * 2.4 + i * 7, z * 3)) + .02 * h) - (e < .001 ? .014 : 0), z, x, z]; }, { flip: true }); b.add(sn, M.snow, m0, NG);
  b.add(snowOnPath(Array.from({ length: 5 }, (_, q) => [lerp(-pw / 2 + .02, pw / 2 - .02, q / 4), y0 + .018, dep / 2 + .018]), .022, .012, { seed: i + 3, seg: 24 }), M.snow, m0, NG);
  col.push(rectOf(p.x, p.z, p.ry, pw + .2, dep + .12));
}

const mastTop = PLACE.poles.map((p) => [p.x, groundY(p.x, p.z) + p.h, p.z]);
function mast(b, M, col, p, i) {
  const g = groundY(p.x, p.z), lean = [(rnd(i, 1) - .5) * .10, (rnd(i, 2) - .5) * .10], r0 = i ? .098 : .108, sd = 2300 + i; mastTop[i] = [p.x + lean[0], g + p.h, p.z + lean[1]];
  b.add(sweep([[p.x, g - .15, p.z], [p.x + lean[0] * .2 + .012, g + p.h * .33, p.z + lean[1] * .3], [p.x + lean[0] * .7 - .010, g + p.h * .7, p.z + lean[1] * .7], mastTop[i]], (t) => lerp(r0, r0 * .66, t) * (1 + noise(t * 9 + i, 2.2) * .035), { sides: 14, seg: 18, seed: i, rough: .02 }), M.pale, null, { tint: [.74, 1.0, 1.42] }); b.add(snowCap(r0 * .69, .055, i + 2, { segs: 14, rings: 4 }), M.snow, mastTop[i].map((v, k) => v + (k === 1 ? .002 : 0)), NG);
  if (p.posts) { const a = .205; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const s = sd + x * 3 + z, X = p.x + x * a, Z = p.z + z * a, h = .84 + rnd(s) * .08, gy = groundY(X, Z), yaw = (rnd(s, 1) - .5) * .06; b.add(chamfer(.205, h + .14, .205, { r: .020, seed: s, jitter: .006, grain: 'y' }), M.stone, trs(X, gy + h / 2 - .07, Z, (rnd(s, 2) - .5) * .02, yaw, (rnd(s, 3) - .5) * .02), { tint: stoneTint(1.42, s) }); b.add(pillow(.20, .20, .085, { seed: s, over: .008 }), M.snow, trs(X, gy + h + .001, Z, 0, yaw), NG); }
    for (const [y, k] of [[.36, 0], [.70, 1]]) for (const z of [-1, 1]) b.add(sweep([[p.x - .335, g + y, p.z + z * .205], [p.x + .335, g + y + .004, p.z + z * .205]], .0095, { sides: 6, seed: k }), M.iron, null, { tint: [1.5, 1.1, .85], ...NG }); foot(b, M, p.x, p.z, .62, .13, 3); col.push([p.x - .33, p.z - .33, p.x + .33, p.z + .33]); }
  else { foot(b, M, p.x, p.z, .36, .15, i + 5); const r = mulberry(i + 40); for (let k = 0; k < 4; k++) { const a = r() * 6.28, s = .10 + r() * .08; b.add(stone(k + i * 3, .65), M.stoneSnow, trs(p.x + Math.cos(a) * .19, g + s * .15, p.z + Math.sin(a) * .19, 0, r() * 6, 0, s * 1.3, s * .8, s), { tint: stoneTint(1.4, k + i * 9), ...NG }); } col.push([p.x - .11, p.z - .11, p.x + .11, p.z + .11]); }
  for (const h of [.35, .72]) b.add(lathe([[r0 * 1.02, -.004], [r0 * 1.05, 0], [r0 * 1.05, .035], [r0 * 1.02, .039]], 16), M.iron, trs(p.x + lean[0] * h, g + p.h * h, p.z + lean[1] * h, 0, 0, 0, lerp(1, .66, h), 1, lerp(1, .66, h)), { tint: [1.6, 1.3, 1.1], ...NG });
}
/** thin cables from mast to mast round the performance ground */
function wires(b, M) { const link = (a, c, sag) => b.add(rope(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return a.map((v, k) => lerp(v, c[k], t) - (k === 1 ? sag * 4 * t * (1 - t) + .22 : 0)); }), .006, { sides: 4, seg: 24 }), M.iron, null, { tint: [.9, .9, .9], ...NG }); const T = mastTop; link(T[0], T[1], .55); link(T[0], T[2], .9); link(T[1], T[3], .9); }

function speaker(b, M, col, p, i) { // brown plywood box with two doors on a thin black post
  const g = groundY(p.x, p.z), y = 1.58, m0 = trs(p.x, g, p.z, 0, p.ry, 0), add = local(b, m0, M.brown, 2400 + i * 30), w = .54, h = .72, d = .46; add(.058, y + .16, .058, 0, y / 2 - .07, 0, { m: M.iron, k: .42, grain: 'y', r: .004 }); add(.20, .010, .20, 0, y - .004, 0, { m: M.iron, k: .42 });
  add(w, h, d - .024, 0, y + h / 2, -.012, { grain: 'y', k: .34, r: .004 }); for (const s of [-1, 1]) { add(w / 2 - .003, h - .004, .020, s * (w / 4), y + h / 2 + .001, d / 2 - .009, { grain: 'y', k: .33 + s * .015, r: .003 }); for (const q of [.12, .60]) add(.006, .075, .034, s * (w / 2 + .002), y + q, d / 2 - .02, { m: M.iron, k: .8, o: NG }); add(.004, h - .03, .004, s * (w / 2 + .001), y + h / 2, d / 2 - .05, { m: M.iron, k: .5, o: NG }); } add(.05, .022, .010, .012, y + h * .5, d / 2 + .004, { m: M.iron, k: .9, o: NG }); add(w + .03, .016, d + .03, 0, y + h + .008, 0, { k: .36 });
  b.add(pillow(w + .02, d + .02, .105, { seed: 30 + i, over: .010 }), M.snow, m0.clone().multiply(trs(0, y + h + .015, 0)), NG); foot(b, M, p.x, p.z, .26, .10, i + 11); col.push([p.x - .05, p.z - .05, p.x + .05, p.z + .05]);
  b.add(rope([[.03, y, -.05], [.036, y - .3, -.034], [.034, .7, -.034], [.04, .05, -.036], [.12, -.02, -.16]], .0055, { sides: 5, seg: 24 }), M.iron, m0, { tint: [.8, .8, .8], ...NG });
}

function bin(b, M, col, p, i) { // litter box of upright planks, heavy frame with a square opening on top
  const g = groundY(p.x, p.z), m0 = trs(p.x, g, p.z, 0, i ? .06 : -.32, 0), add = local(b, m0, i ? M.brown : M.pale, 2600 + i * 60), W = .70, D = .60, H = .58, n = 6, grey = i ? .62 : .80;
  for (const s of [-1, 1]) { for (let k = 0; k < n; k++) add(W / n - .004, H + .03, .022, -W / 2 + (k + .5) * W / n, H / 2 - .015, s * (D / 2 - .011), { grain: 'y', k: grey, r: .003 }); for (let k = 0; k < 5; k++) add(.022, H + .03, (D - .046) / 5 - .004, s * (W / 2 - .011), H / 2 - .015, -D / 2 + .023 + (k + .5) * (D - .046) / 5, { grain: 'y', k: grey * .95, r: .003 }); }
  const a = W / 2 + .035, d = D / 2 + .035, o = .17; for (const s of [-1, 1]) { add(2 * a, .085, d - o, 0, H + .043, s * (d + o) / 2, { grain: 'x', k: grey * 1.02, r: .008 }); add(a - o, .083, 2 * o - .003, s * (a + o) / 2, H + .043, 0, { grain: 'x', k: grey * .98, r: .008 }); } add(2 * a - .05, .03, 2 * d - .05, 0, H - .014, 0, { k: grey * .6 }); b.add(new THREE.PlaneGeometry(2 * o + .04, 2 * o + .04).rotateX(-Math.PI / 2), M.iron, m0.clone().multiply(trs(0, H + .006, 0)), { tint: [.18, .17, .16], ...NG });
  const NX = 34, NZ = 30, sn = grid(NX, NZ, (q, e) => { const x = (q / NX - .5) * 2 * a, z = (e / NZ - .5) * 2 * d, out = Math.min(a - Math.abs(x), d - Math.abs(z)), inn = Math.max(Math.abs(x), Math.abs(z)) - o - .012, t = clamp(Math.min(out / .05, inn / .035)), y = inn < 0 ? -.045 : .075 * Math.sqrt(1 - (1 - t) ** 2) * (1 + .3 * noise(x * 5 + i * 5, z * 5)) - (out < .001 ? .012 : 0); return [x, H + .088 + y, z, x, z]; }, { flip: true }); b.add(sn, M.snow, m0, NG);
  foot(b, M, p.x, p.z, .62, .07, i + 21); col.push(rectOf(p.x, p.z, i ? .06 : -.32, W + .02, D + .02));
}

function log(b, M, col, p, i) { // half a trunk, flat side up, on two short blocks
  const g = groundY(p.x, p.z), L = p.l, R = .185 + rnd(i, 5) * .03, y = .30, m0 = trs(p.x, g, p.z, 0, p.ry, 0), c = Math.cos(p.ry), s = Math.sin(p.ry), gy = (x) => groundY(p.x + x * c, p.z - x * s) - g; const ta = Math.atan2(gy(L / 2) - gy(-L / 2), L), m = m0.clone().multiply(trs(0, 0, 0, 0, 0, ta));
  const ns = 22, nu = 18, f = (u, v) => { const a = -.36 - (Math.PI * 2 - .72 - Math.PI * .0) * 0 + u; return a; };
  const prof = (t) => { const k = R * (1 + noise(t * 2.2 + i * 5, 1.7) * .07), o = []; for (let q = 0; q <= nu; q++) { const a = Math.PI * (1.06 * q / nu - .03), n = 1 + noise(Math.cos(a) * 2 + i, Math.sin(a) * 2, t * 1.4) * .06; o.push([Math.cos(a) * k * n, -Math.sin(a) * k * n * 1.12]); } return o; };
  const body = grid(nu, ns, (q, e) => { const t = e / ns, [z, h] = prof(t * L)[q]; return [(t - .5) * L, y + h + .02 * Math.sin(t * 3 + i), z, q / nu * R * 3.4, t * L]; }, { flip: false }); b.add(body, M.wood, m, { tint: [1.62, 1.60, 1.62] });
  const topY = (t) => y + prof(t * L)[0][1] + .02 * Math.sin(t * 3 + i); const flat = grid(6, ns, (q, e) => { const t = e / ns, pr = prof(t * L), z0 = pr[0][0], z1 = pr[nu][0], h = lerp(pr[0][1], pr[nu][1], q / 6); return [(t - .5) * L, y + h + .02 * Math.sin(t * 3 + i) + Math.sin(q / 6 * Math.PI) * .012 + noise(t * L * 3, q * .7 + i) * .006, lerp(z0, z1, q / 6), q / 6 * 2 * R + 2, t * L]; }, { flip: true }); b.add(flat, M.woodSnow, m, { tint: [1.75, 1.72, 1.70] });
  for (const e of [0, 1]) { const pr = prof(e * L), T = new Tri(), x = (e - .5) * L, yy = y + .02 * Math.sin(e * 3 + i); for (let q = 0; q < nu; q++) { const A = [x, yy + pr[q][1], pr[q][0]], B = [x, yy + pr[q + 1][1], pr[q + 1][0]], C = [x, yy - .002, 0], U = (v) => [.12 + v[2] * .5, .12 + (v[1] - yy) * .5]; if (e) T.tri(C, A, B, U(C), U(A), U(B)); else T.tri(C, B, A, U(C), U(B), U(A)); } b.add(T.geo(), M.end, m, { tint: [1.05, 1.02, 1.0], ...NG }); }
  for (const e of [-1, 1]) { const x = e * L * .33, h = y - R * .95; b.add(lump(.20, h + .16, .40, { round: .25, bump: .05, seed: i * 5 + e, seg: 4 }), i % 2 ? M.stone : M.woodSnow, m0.clone().multiply(trs(x, gy(x) + h / 2 - .02, 0, 0, (rnd(i, e) - .5) * .2)), { tint: i % 2 ? stoneTint(1.3, i + e) : [1.3, 1.25, 1.2] }); b.add(pillow(.52, .55, .05, { seed: i + e + 3, shape: 'round', over: .02 }), M.snow, m0.clone().multiply(trs(x, gy(x) + .0, 0)), NG); }
  const swept = i === 1 || i === 3; const NX = 40, sn = grid(NX, 10, (q, e) => { const t = q / NX, v = e / 10, pr = prof(clamp(t, .012, .988) * L), z = lerp(pr[0][0], pr[nu][0], v) * 1.02, ed = Math.min(t * L, (1 - t) * L, R - Math.abs(z)), k = Math.sqrt(1 - (1 - clamp(ed / .06)) ** 2), gap = swept ? clamp(Math.abs(t - .42) / .16 - .6) : 1; return [(clamp(t, .004, .996) - .5) * L, lerp(pr[0][1], pr[nu][1], v) + y + .02 * Math.sin(t * 3 + i) + .10 * k * gap * (1 + .3 * noise(t * L * 2.2 + i * 3, v * 2)) - (gap < .02 || k < .02 ? .012 : 0) + .012, z, t * L, v]; }, { flip: false }); b.add(sn, M.snow, m, NG);
  col.push(...(() => { const o = [], n = 3; for (let q = 0; q < n; q++) { const t = ((q + .5) / n - .5) * L; o.push(rectOf(p.x + t * c, p.z - t * s, p.ry, L / n, R * 2)); } return o; })());
}

function boulder(b, M, col, p, i) {
  const g = groundY(p.x, p.z), s = p.s, ry = rnd(i, 7) * 6.28, hollow = i === 2 || i === 3, W = s * 1.12, H = s * (hollow ? 1.0 : .78), D = s * .92, sg = 12;
  const G = lump(W, H, D, { round: .62, bump: .055, seed: 60 + i, seg: sg }), q = G.attributes.position, m = trs(p.x, g + H * .36, p.z, (rnd(i, 8) - .5) * .2, ry, (rnd(i, 9) - .5) * .2);
  const a = i === 2 ? 2.6 : 3.9, mm = trs(p.x + Math.sin(a) * .045, g + H * .60, p.z + Math.cos(a) * .045, 0, a, 0).multiply(trs(0, 0, 0, .595, 0, 0)), toRing = mm.clone().invert().multiply(m), back = toRing.clone().invert(), v = new THREE.Vector3();
  for (let k = 0; k < q.count; k++) {
    const x = q.getX(k), y = q.getY(k), z = q.getZ(k), n = 1 + noise(x * 3 / s + i, y * 3 / s, z * 3 / s) * .10 + noise(x * 16 + i, y * 16, z * 16) * .025; v.set(x * n, y * n, z * n);
    if (hollow) { v.applyMatrix4(toRing); const r = Math.hypot(v.x, v.z); if (r < .150 && v.y > -.03) v.y = Math.min(v.y, -.03); v.applyMatrix4(back); } // hollowed out below the collar
    q.setXYZ(k, v.x, v.y, v.z);
  }
  G.computeVertexNormals(); smoothByPosition(G); b.add(G, M.stoneSnow, m, { tint: [1.75, 1.72, 1.66].map((c) => c * (.85 + rnd(i, 4) * .25)) });
  if (hollow) { // cut stones with a round opening beside the tree
    b.add(lathe([[.150, -.12], [.140, .02], [.124, .098], [.112, .112], [.098, .104], [.092, .08], [.088, -.05]], 26, { dent: .10, seed: i }), M.stone, mm, { tint: [1.35, 1.30, 1.22], ...NG });
    b.add(new THREE.CircleGeometry(.096, 24).rotateX(-Math.PI / 2), M.iron, mm.clone().multiply(trs(0, .045, 0)), { tint: [.16, .15, .14], ...NG });
  } else b.add(snowOver(G, m, s * .13 + .02, i + 4), M.snow, undefined, NG);
  b.add(drift(s * (hollow ? .72 : .76), hollow ? .05 : .08, i + 31, { segs: 56, rings: 9, rough: .07 }), M.snow, [p.x, g + .01, p.z], NG); col.push([p.x - s * .5, p.z - s * .45, p.x + s * .5, p.z + s * .45]);
}
