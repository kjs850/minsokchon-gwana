// One roof surface (tile bed) as height fields over its own plan: x along the ridge, z across it (front = +z), y = world height.
// A "slope" is { u: along the eave, w: plan distance from the ridge line (main slopes) or from the centre (end slopes), growing towards the eave }.
import { ROOFS } from '../core/layout.js';
import { rafters } from './spec.js';

export const cl = (x, a, b) => Math.max(a, Math.min(b, x));
/** Long, gentle eave curve: almost straight over the middle, softly gathering towards the corners. */
export const bend = (s) => { s = cl(Math.abs(s), 0, 1.05); return .28 * s * s + .72 * s ** 4; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vec = { sub, norm, cross, add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], len: (a) => Math.hypot(a[0], a[1], a[2]) };

/** Slope object: h(u,w), plan(u,w) -> [x,z], edge(u), top(u), u0..u1, parts = [[u0,u1],...] without breaks. Adds point() and frame(). */
export function makeSlope(o) {
  const point = (u, w) => { const p = o.plan(u, w); return [p[0], o.h(u, w), p[1]]; };
  /** origin on the tile bed, X across, Y normal, Z down the slope (right handed) */
  const frame = (u, w) => { const e = .01, p = point(u, w), Z = norm(sub(point(u, w + e), p)); let X = sub(point(u + e, w), point(u - e, w)); let Y = norm(cross(Z, X)); if (Y[1] < 0) Y = [-Y[0], -Y[1], -Y[2]]; X = norm(cross(Y, Z)); return { p, X, Y, Z, cos: Math.hypot(Z[0], Z[2]) }; };
  return { ...o, point, frame };
}
/** Neighbouring roofs that run into each other: where the partner is higher, tiles, snow and rafters are left out. */
const JOINS = { rowR: ['wingE'], wingE: ['rowR'], inL: ['wingL'], wingL: ['inL'], inR: ['wingR'], wingR: ['inR'], westS: ['westW'], westW: ['westS'], westN: ['westM'], westM: ['westN', 'westC'], westC: ['westM'] };
/** Straight ends that stop beside a gate instead of running into another roof: they show their edge. [left, right] */
const FREE = { rowL: [0, 1], rowR: [1, 0], inL: [0, 1], inR: [1, 0] };
const PARENT = { wingE: 'rowR', wingL: 'inL', wingR: 'inR', westW: 'westS' };           // wings copy the slope of the row, so that the common outer eave is one surface

const curve = (R) => { const rise = R.ridgeY - R.eaveY, A = .80 * rise / R.hz; return { A, B: (rise - A * R.hz) / (R.hz * R.hz) }; };
const cache = new Map();
export function shape(id) {
  if (cache.has(id)) return cache.get(id); const R = ROOFS[id], { hx: HX, hz: HZ } = R, { A, B } = curve(PARENT[id] ? ROOFS[PARENT[id]] : R), ridgeY = PARENT[id] ? R.eaveY + A * HZ + B * HZ * HZ : R.ridgeY, GX = R.gx, RA = rafters(id);
  const end = (u) => R.ends[u < 0 ? 0 : 1], isHip = (e) => e === 'hip' || e === 'corner', X1 = (s) => (isHip(R.ends[s < 0 ? 0 : 1]) ? HX + R.flare : HX), CXl = X1(-1), CXr = X1(1), CX = (u) => (u < 0 ? CXl : CXr), CZ = HZ + R.flare, GI = GX - .26, LB = Math.min(HX, 7.0), LR = Math.min(GX, 8);
  /** how far u has got towards the corner, 0..1; face: 1 front, -1 back */
  const cor = (u, face) => { const e = end(u); if (e === 'join' || (e === 'corner' && face < 0)) return 0; return cl(1 - (CX(u) - Math.abs(u)) / LB, 0, 1.03); }, corS = (u, side) => (R.ends[side < 0 ? 0 : 1] === 'corner' && u < 0 ? 0 : Math.min(1.03, Math.abs(u) / CZ));
  const edgeM = (u, face) => HZ + R.flare * bend(cor(u, face)), edgeS = (u, side) => HX + R.flare * bend(corS(u, side));
  const sagAt = (u) => { const e = end(u); if (e === 'join') return 0; const r = cl(1 - (GX - Math.abs(u)) / LR, 0, 1); return R.sag * r * r; };
  /** height of the front (face 1) / back (-1) slope */
  const hMain = (u, w, face = 1) => { w = Math.abs(w); const E = edgeM(u, face), t = (1 - w / E) * HZ, q = t / HZ, k = Math.max(0, 1 - Math.max(0, q)), qq = cl(q, 0, 1); return R.eaveY + A * t + (t > 0 ? B * t * t : 0) + R.lift * bend(cor(u, face)) * k ** 1.5 + sagAt(u) * qq * qq; };
  /** height of an end slope at z = u, |x| = w. A little flatter higher up, which leaves a proper gable triangle. */
  const BS = (side) => (R.ends[side < 0 ? 0 : 1] === 'corner' ? B : Math.min(B, .012)); const hSide = (u, w, side = 1) => { const t = edgeS(u, side) - Math.abs(w), k = Math.max(0, 1 - Math.max(0, t / HZ)); return R.eaveY + A * t + (t > 0 ? BS(side) * t * t : 0) + R.lift * bend(corS(u, side)) * k ** 1.5; };
  // hip line in plan: |x| -> |z| and back, one table for each end
  const N = 160, table = (side) => { const T = new Float32Array(N + 1), c = side < 0 ? CXl : CXr; for (let i = 0; i <= N; i++) { const x = GI + (c - GI) * i / N; let a = 0, b = CZ + .1; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (hMain(side * x, m) < hSide(m, x, side)) b = m; else a = m; } T[i] = (a + b) / 2; } return T; };
  const T = { '-1': isHip(R.ends[0]) ? table(-1) : null, 1: isHip(R.ends[1]) ? table(1) : null };
  const hipOfX = (x) => { const s = x < 0 ? -1 : 1, t = T[s], c = CX(x), f = cl((Math.abs(x) - GI) / (c - GI) * N, 0, N - 1e-4), i = f | 0; return t[i] + (t[i + 1] - t[i]) * (f - i); };
  const hipOfZ = (z, s) => { const t = T[s], c = s < 0 ? CXl : CXr; z = Math.abs(z); if (z <= t[0]) return GI; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (t[m] < z) a = m; else b = m; } return GI + (c - GI) * cl((a + (z - t[a]) / Math.max(1e-6, t[b] - t[a])) / N, 0, 1); };
  const FOOT = { '-1': T[-1] ? hipOfX(-GX) : 0, 1: T[1] ? hipOfX(GX) : 0 };
  const c0 = Math.cos(R.ry), s0 = Math.sin(R.ry), toWorld = (x, z) => [R.x + x * c0 + z * s0, R.z - x * s0 + z * c0], toLocal = (X, Z) => { const dx = X - R.x, dz = Z - R.z; return [dx * c0 - dz * s0, dx * s0 + dz * c0]; };
  const S = { id, R, free: FREE[id] || [0, 0], HX, HZ, GX, GI, CXl, CXr, CX, CZ, A, B, ridgeY, RA, end, isHip, hMain, hSide, edgeM, edgeS, hipOfX, hipOfZ, FOOT, toWorld, toLocal, slopes: [] }; cache.set(id, S);
  /** tile bed height at a world position, -99 outside this roof */
  S.heightAt = (X, Z) => { const [x, z] = toLocal(X, Z), ax = Math.abs(x), az = Math.abs(z), f = z < 0 ? -1 : 1; if (ax > CX(x) || az > edgeM(x, f)) return -99; let h = hMain(x, az, f); const s = x < 0 ? -1 : 1; if (T[s] && ax > GI) { const q = hSide(z, ax, s); if (ax > GX || q > h - 9) h = ax > GX ? Math.min(h, q) : h; } return h; };
  const partners = () => (S._p ||= (JOINS[id] || []).map(shape)), master = !!PARENT[id];
  /** true where a neighbouring roof lies above this point (x,z local, y height) */
  S.covered = (x, z, y, tol = 0) => { for (const P of partners()) { const [X, Z] = toWorld(x, z), h = P.heightAt(X, Z); if (h > y + (master ? .035 : -.055) + tol) return true; } return false; };
  const top0 = (u) => { const s = u < 0 ? -1 : 1; return T[s] && Math.abs(u) > GX ? hipOfX(u) : 0; };
  for (const f of [1, -1]) { const L = -CXl, Q = CXr, parts = []; const a = T[-1] ? -GX : L, b = T[1] ? GX : Q; if (T[-1]) parts.push([L, -GX]); parts.push([a, b]); if (T[1]) parts.push([GX, Q]); S.slopes.push(makeSlope({ id: id + (f > 0 ? 'F' : 'B'), roof: S, main: true, s: f, pitch: .30, u0: L, u1: Q, h: (u, w) => hMain(u, w, f), edge: (u) => edgeM(u, f), top: top0, plan: (u, w) => [u, f * w], parts })); }
  for (const s of [1, -1]) if (T[s]) { const back = R.ends[s < 0 ? 0 : 1] === 'corner' ? 0 : -CZ; S.slopes.push(makeSlope({ id: id + (s > 0 ? 'R' : 'L'), roof: S, main: false, s, pitch: .30, u0: back, u1: CZ, h: (u, w) => hSide(u, w, s), edge: (u) => edgeS(u, s), top: (u) => (Math.abs(u) <= T[s][0] ? GI : hipOfZ(u, s)), plan: (u, w) => [s * w, u], parts: [[back, CZ]] })); }
  for (const q of S.slopes) q.hidden = JOINS[id] ? (u, w, tol) => { const p = q.point(u, w); return S.covered(p[0], p[2], p[1], tol); } : () => false; return S;
}
