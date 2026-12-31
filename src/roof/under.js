// Everything seen from below: rafters (fans at the corners), plaster between them, battens, hip rafters, gables.
import { Mesher, noise, mulberry, ss, clamp } from './kit.js';
import { vec, shape } from './shape.js';
import { TIP_IN, TIP_DOWN, OVER } from './spec.js';
import { DONG } from '../core/layout.js';

const { add, sub, norm, cross, mix, len } = vec;
/** Slightly crooked log into a Mesher; optional sawn end (into E) at b. tone multiplies the vertex colour. */
export function log(M, E, a, b, r0, r1, { seed = 1, sides = 10, tone = [1, 1, 1], bow = .008, cap = true, uv0 = 0 } = {}) {
  const n = noise(seed * 13 + 1), Z = norm(sub(b, a)), l = len(sub(b, a)), X = norm(cross(Math.abs(Z[1]) > .9 ? [1, 0, 0] : [0, 1, 0], Z)), Y = cross(Z, X), k = Math.max(2, Math.round(l / .34)), ou = (seed * .37) % 1, ov = (seed * .61) % 2 + uv0;
  const P = (t, j, q = 1) => { const A = Math.PI * 2 * j / sides, R = (r0 + (r1 - r0) * t) * (1 + (n(t * l * 2.2, 3 + (j % sides) * .9) - .5) * .13) * q, bx = (n(t * l * 1.1 + 5, 1) - .5) * bow * 2, by = (n(t * l * 1.1 + 9, 7) - .5) * bow * 2; const c = Math.cos(A) * R + bx, s = Math.sin(A) * R + by, m = t * l; return [a[0] + X[0] * c + Y[0] * s + Z[0] * m, a[1] + X[1] * c + Y[1] * s + Z[1] * m, a[2] + X[2] * c + Y[2] * s + Z[2] * m]; };
  M.grid(k, sides, (i, j) => [P(i / k, j), j / sides * 6.283 * r0 + ou, i / k * l + ov, tone], { flip: true });
  if (cap && E) { const w = [.80, .82, .84].map((v) => v * (.80 + n(8.8) * .55)), rot = n(4.4) * 6.28; M.grid(1, sides, (i, j) => { const p = P(1, j, i ? .90 : 1); return [i ? add(p, Z, .006) : p, j / sides * .32 + ou, l + ov + i * .01, tone]; }, { flip: true }); const o = E.nv; E.v(add(P(1, 0, 0), Z, .0065), .5, .5, w); for (let j = 0; j < sides; j++) { const A = Math.PI * 2 * j / sides; E.v(add(P(1, j, .90), Z, .006), .5 + Math.cos(A + rot) * .46, .5 + Math.sin(A + rot) * .46, w); } for (let j = 0; j < sides; j++) E.tri(o, o + 1 + j, o + 1 + (j + 1) % sides); }
}
/** Sweep a closed cross section along frames. prof [[x,y],...] counter-clockwise seen from +Z. Flat faces, grain along V. */
export function beam(M, frames, prof, { tone = [1, 1, 1], seed = 1, ends = true, scale = null } = {}) {
  const n = frames.length - 1, m = prof.length, ou = (seed * .413) % 1, ov = (seed * .77) % 2; const pt = (i, q) => { const f = frames[i], k = scale ? scale(i / n) : 1; return [0, 1, 2].map((c) => f.p[c] + f.X[c] * q[0] + f.Y[c] * q[1] * k); }; const S = [0]; for (let i = 1; i <= n; i++) S.push(S[i - 1] + len(sub(frames[i].p, frames[i - 1].p)));
  let per = 0; for (let e = 0; e < m; e++) { const A = prof[e], B = prof[(e + 1) % m], w = Math.hypot(B[0] - A[0], B[1] - A[1]); M.grid(n, 1, (i, j) => [pt(i, j ? B : A), per + j * w + ou, S[i] + ov, tone], { flip: true }); per += w; }
  if (ends) { M.face(prof.map((q) => pt(n, q)), prof.map((q) => [q[0] + ou, q[1] * .3 + ov]), tone); M.face([...prof].reverse().map((q) => pt(0, q)), [...prof].reverse().map((q) => [q[0] + ou, q[1] * .3 + ov]), tone); }
}
export const rect = (w, h, c = .006, x = 0, y = 0) => [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map((p) => [p[0] + x, p[1] + y]);
/** Frames along points with Y kept as upright as possible. */
export const framesOf = (pts) => pts.map((p, i) => { const Z = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), X = norm(cross([0, 1, 0], Z)); return { p, X, Y: cross(Z, X), Z }; });

/** Where the rafters can be seen from inside (local x range): full length rafters with plaster between, middle and ridge purlins. */
const INSIDE = { gate: [-4.6, 4.6], inner: [-4.35, 4.35], rowL: [6.445, 16.355], hall: [DONG.x[1], DONG.x[6]], pavilion: [-3.6, 3.6] };
export const underMeshers = () => ({ W: new Mesher(), WI: new Mesher(), E: new Mesher(), PX: new Mesher(), PI: new Mesher(), B: new Mesher() });

/** Closed edge of a straight end beside a gate: weathered board over earth and tiles in the overhang, plaster triangle above the wall. */
function freeEnds({ PX, B }, G, { tone, dirt }) {
  const { R, RA, HX, hMain, edgeM } = G; for (const s of [1, -1]) { if (!G.free[s < 0 ? 0 : 1]) continue; const E = edgeM(s * HX, 1) - .10, wz = R.wz[0] + .02, x = s * (HX + .006), T = tone(-.08);
    const hi = (w) => hMain(s * HX, w, w < 0 ? -1 : 1) + .012, lo = (w) => RA.y(w) - RA.r - .015, n = 22, m = 9;
    for (const f of [1, -1]) PX.grid(n, 3, (i, k) => { const w = (i / n * 2 - 1) * wz, a = R.purlinY - .26, y = a + (hi(w) - a) * k / 3, d = .78 + dirt(w * 2 + s + 40, y * 2) * .28 - (k === 0 ? .15 : 0); return [[x - (f < 0 ? s * .03 : 0), y, w], w + 3, y, [d, d * .94, d * .83]]; }, { flip: f * s < 0 });
    for (const d of [1, -1]) { const pt = (i, k, dx) => { const w = wz - .01 + (E - wz + .01) * i / m; return [x + s * (.012 + dx), k ? lo(w) : hi(w), d * w]; };
      for (const [dx, f] of [[0, 1], [-.03, -1]]) B.grid(m, 2, (i, k) => { const a = pt(i, 0, dx), b = pt(i, 1, dx); return [mix(a, b, k / 2), k * .11 + .2, i / m * 1.2 + d, T]; }, { flip: f * s * d > 0 });
      B.grid(m, 1, (i, k) => [pt(i, 1, k ? -.03 : 0), k * .03, i / m * 1.2, T], { flip: s * d < 0 }); B.face([pt(m, 0, 0), pt(m, 1, 0), pt(m, 1, -.03), pt(m, 0, -.03)], null, T); }
  }
}
/** Rafters, plaster, battens, purlins, hip rafters and gables of one roof, added to the meshers U. */
export function buildUnder(U, id) {
  const G = shape(id), { R, RA, HX, HZ, GX, GI, hMain, hSide } = G, { W, WI, E, PX, PI, B } = U, seed0 = [...id].reduce((a, c) => a * 5 + c.charCodeAt(0), 1) % 700, r = mulberry(4242 + seed0), j = (a) => (r() - .5) * 2 * a, dirt = noise(55 + seed0 % 9), far = R.lod > 0, far2 = R.lod > 1; const ins = INSIDE[id], hallI = id === 'hall';
  const tone = (dark = 0) => { const k = (.62 + r() * .75) * (1 - dark), w = r(); return [k * (1.0 + w * .12), k, k * (1.02 - w * .10)]; }; let seed = seed0; const sides = far2 ? 6 : far ? 8 : 10;
  const wz = R.wz[0], pin = wz - RA.wm, wm = RA.wm, over = R.double ? .02 : 0, isIn = (u) => !!ins && u > ins[0] - .02 && u < ins[1] + .02;
  const PVx = (s) => R.wx[s < 0 ? 0 : 1] - pin, yp = RA.y(wm) + .062, tipIn = HZ - RA.w1, tipDown = R.eaveY - RA.y1; // corner fans radiate from (PVx, wm)
  const plas = (M, p0, p1, q0, q1, n, y = .030) => { const s0 = r() * 3, m = far ? 2 : 4; M.grid(n, m, (i, k) => { const t = i / n, s = k / m, p = mix(mix(p0, p1, t), mix(q0, q1, t), s); const d = .80 + dirt(p[0] * 2.1 + p[2] + 9, p[2] * 2.3 + 30) * .30 - (k === 0 || k === m ? .16 : 0), ye = dirt(p[0] * .9 + 27, p[2] * .9 + 20); return [[p[0], p[1] + y - .012 * Math.sin(Math.PI * s) + (dirt(p[0] * 9, p[2] * 9) - .5) * .006, p[2]], s * .27 + s0, t * len(sub(p1, p0)) + s0, [d, d * (.985 - ye * .05), d * (.95 - ye * .13)]]; }); };
  const flat = (M, pts, k = .8) => M.face(pts, pts.map((p) => [p[0] + p[2] * .3, p[1] + p[2]]), [k, k * .97, k * .9]);

  for (const S of G.slopes) {
    const m = S.main, wall = m ? wz : R.wx[S.s < 0 ? 0 : 1], edge = S.edge, root = m ? { w: wm, y: RA.y(wm) } : { w: PVx(S.s), y: yp }; const list = [];
    { const tip = (u) => { const e = edge(u), w = e - tipIn; return { u, w, y: S.h(u, e) - tipDown }; }, P = (q) => { const [x, z] = S.plan(q.u, q.w); return [x, q.y, z]; }; const add = (u, fan, sg) => { const b = tip(u), a = fan ? (m ? { u: sg * PVx(sg), w: wm, y: yp } : { u: sg * wm, w: root.w, y: yp }) : { u, w: root.w, y: root.y }; list.push({ a, b, u, fan, A: P(a), B: P(b) }); };
      const lim = (s) => { if (!m) return (s < 0 ? -S.u0 : S.u1) - tipIn - .27; const e = R.ends[s < 0 ? 0 : 1]; return e === 'join' ? HX - .1 : e === 'gable' ? HX - .13 : (s < 0 ? G.CXl : G.CXr) - tipIn - .27; }, pt = RA.r > .055 ? .315 : .30; const L0 = -lim(-1), L1 = lim(1);
      for (let k = Math.ceil(L0 / pt); k <= L1 / pt; k++) { const u = k * pt, s = u < 0 ? -1 : 1, e = m ? R.ends[s < 0 ? 0 : 1] : 'hip'; if (!m && R.ends[S.s < 0 ? 0 : 1] === 'corner' && u < -.01) continue; const fanned = m ? G.isHip(e) && !(e === 'corner' && S.s < 0) && Math.abs(u) > PVx(s) : Math.abs(u) > wm; add(u, fanned, s); } }
    const at = (q, w) => { const t = (w - q.a.w) / (q.b.w - q.a.w); return { t, p: mix(q.A, q.B, t) }; };
    for (const q of list) { // cut where a neighbouring roof takes over
      q.w1 = q.b.w; if (S.hidden(q.u, wall + .02, .02)) { q.w1 = 0; continue; } for (let w = wall; w < q.b.w; w += .05) if (S.hidden(q.u, w, .02)) { q.w1 = w; break; } if (q.w1 < q.b.w) { q.B = at(q, q.w1).p; q.cut = true; q.b = { ...q.b, w: q.w1, y: q.B[1] }; } }
    const L = list.filter((q) => q.w1 > 0);
    for (const q of L) {
      const inn = m ? isIn(q.u) : ins && id !== 'rowL', T = tone(), rr = RA.r * (1 + j(.10)), jb = [j(.006), j(.006), 0], b = q.cut ? q.B : add(add(q.B, jb), norm(sub(q.B, q.A)), j(.012)), IW = hallI ? WI : W;
      const start = inn ? q.A : at(q, Math.max(q.a.w, wall - .5)).p; if (inn && !q.fan && m) { const a2 = add(q.A, norm(sub(q.A, q.B)), .13), c = at(q, wall); log(IW, null, a2, c.p, rr * .93, rr, { seed, tone: T.map((v) => v * .85), cap: false, sides }); log(W, q.cut ? null : E, c.p, b, rr, rr * 1.05, { seed, tone: T, sides, cap: !q.cut }); }
      else log(W, q.cut ? null : E, start, b, rr * .94, rr * 1.05, { seed, tone: T, sides, cap: !q.cut }); seed++; q.r = rr;
    }
    // plaster between neighbours, from inside the wall line to the batten
    for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; if (Math.abs(a.u - b.u) > .5) continue; const inn = m ? isIn((a.u + b.u) / 2) : ins && id !== 'rowL', out = (q) => mix(q.A, q.B, 1 - .012 / len(sub(q.B, q.A))), ca = at(a, wall).p, cb = at(b, wall).p; if (inn) plas(hallI && m ? PI : PX, a.A, ca, b.A, cb, 5); else plas(PX, at(a, Math.max(a.a.w, wall - .5)).p, ca, at(b, Math.max(b.a.w, wall - .5)).p, cb, 1); plas(PX, ca, out(a), cb, out(b), far ? 3 : 7); }
    // corner strip up to the hip rafter
    for (const s of [1, -1]) { const e = m ? R.ends[s < 0 ? 0 : 1] : R.ends[S.s < 0 ? 0 : 1]; if (!G.isHip(e) || (e === 'corner' && (m ? S.s : s) < 0)) continue; const q = s > 0 ? L[L.length - 1] : L[0]; if (!q) continue; const cu = (m ? (s < 0 ? G.CXl : G.CXr) : G.CZ) - tipIn, cw = (m ? G.CZ : (S.s < 0 ? G.CXl : G.CXr)) - tipIn, [x, z] = S.plan(s * cu, cw), C = [x, S.h(s * cu, cw + tipIn) - tipDown + .01, z], t = Math.max(.02, (wall - q.a.w) / (q.b.w - q.a.w)); plas(PX, mix(q.A, q.B, t * .7), q.B, mix(q.A, C, t * .7), mix(q.A, C, .955), 6); }
    // plaster filling between the purlin and the rafters above it, both faces
    if (L.length > 1) { const u0 = L[0].u - .12, u1 = L[L.length - 1].u + .12, lim0 = m ? Math.max(u0, -R.wx[0] - .05) : Math.max(u0, -wz), lim1 = m ? Math.min(u1, R.wx[1] + .05) : Math.min(u1, wz), n = Math.max(6, Math.round((lim1 - lim0) / .25)); const prof = (u) => { let d0 = 9, y = 0; for (const q of L) { const p = at(q, wall).p, d = Math.abs((m ? p[0] : p[2]) - u); if (d < d0) { d0 = d; y = p[1]; } } return y; }; const Y = Array.from({ length: n + 1 }, (_, i) => prof(lim0 + (lim1 - lim0) * i / n)); const yb = (m ? R.purlinY : RA.y(wz) - OVER) + RA.pr * .7;
      for (const dw of far ? [.05] : [.05, -.05]) PX.grid(n, 1, (i, k) => { const u = lim0 + (lim1 - lim0) * i / n, [x, z] = S.plan(u, wall + dw), d = .82 + dirt(u * 3 + 40, 2) * .2; return [[x, k ? Math.max(yb + .01, Y[i] + .04 - dw * .4) : yb - .03, z], u, k * .15, [d, d * .98, d * .93]]; }); }
    // battens across the rafter ends and under the tiles; flying rafters
    { const cut0 = m && R.ends[0] === 'join' ? 0 : tipIn, half0 = -S.u0, half1 = S.u1, n = Math.max(12, Math.round((S.u1 - S.u0) / (far ? .8 : .35))); const mk = (inn, y) => { const e0 = m ? R.ends[0] : 'hip', e1 = m ? R.ends[1] : 'hip', l0 = -(half0 - (G.isHip(e0) ? inn : e0 === 'gable' ? .12 : 0)), l1 = half1 - (G.isHip(e1) ? inn : e1 === 'gable' ? .12 : 0); const lo = !m && R.ends[S.s < 0 ? 0 : 1] === 'corner' ? 0 : l0; let pts = Array.from({ length: n + 1 }, (_, i) => { const u = lo + (l1 - lo) * i / n, e = edge(u), [x, z] = S.plan(u, e - inn); return { u, w: e - inn, p: [x, S.h(u, e) + y + (dirt(u * 2.2 + 50, inn * 9) - .5) * .008, z] }; }).filter((q) => !S.hidden(q.u, q.w, .02)).map((q) => q.p); if ((m ? S.s : -S.s) < 0) pts.reverse(); return framesOf(pts); };
      const strip = (inn, y, w, h, t, sd) => { const F = mk(inn, y); if (F.length > 2) beam(B, F, rect(w, h, .006), { tone: tone(t), seed: sd + S.s + (m ? 5 : 0), ends: false }); }; strip(tipIn - .010, -tipDown + RA.r + .027, .075, .055, -.1, 60);
      if (R.double) { const f1 = TIP_IN, dn = TIP_DOWN; for (const q of L) { const d = norm(sub(q.B, q.A)), e = edge(q.u) - f1, tpt = at(q, e).p, B1 = [tpt[0], S.h(q.u, edge(q.u)) - dn, tpt[2]], back = add(q.B, d, -.75), A1 = [back[0], q.B[1] + (q.B[1] - B1[1]) * .55 + RA.r + .10 + .10, back[2]]; const F = framesOf([A1, mix(A1, B1, .5), B1]); beam(W, F, rect(.085, .10, .008), { tone: tone(), seed: seed++, scale: (t) => 1 - .12 * ss(.6, 1, t) }); q.F = [mix(A1, B1, .45), B1]; } for (let i = 0; i < L.length - 1; i++) if (Math.abs(L[i].u - L[i + 1].u) < .5) plas(PX, add(L[i].F[0], [0, 1, 0], .02), add(L[i].F[1], [0, 1, 0], .02), add(L[i + 1].F[0], [0, 1, 0], .02), add(L[i + 1].F[1], [0, 1, 0], .02), 4); strip(f1 - .012, -dn + .052 + .024, .07, .05, -.05, 64); }
      strip(TIP_IN - .055, -.006, .055, .082, .15, 70);
      { const nn = n, e0 = m ? R.ends[0] : 'hip', e1 = m ? R.ends[1] : 'hip', a0 = S.u0 + (G.isHip(e0) ? TIP_IN + .02 : .02), a1 = S.u1 - (G.isHip(e1) ? TIP_IN + .02 : .02); B.grid(nn, 1, (i, k) => { const u = a0 + (a1 - a0) * i / nn, e = edge(u), [x, z] = S.plan(u, e - (k ? TIP_IN - .03 : TIP_IN + .20)); return [[x, S.h(u, e) - TIP_DOWN + (k ? .060 : .066 + .20 * RA.k), z], k * .2, u, [.55, .52, .48]]; }, { keep: (i) => !S.hidden(a0 + (a1 - a0) * (i + .5) / nn, edge(a0 + (a1 - a0) * (i + .5) / nn) - TIP_IN, .02) }); } }
  }
  // purlins: outer lines always, middle and ridge lines where one can look up
  { const x0 = R.ends[0] === 'join' ? -HX : R.ends[0] === 'gable' ? -HX + .16 : -R.wx[0] - .30, x1 = R.ends[1] === 'join' ? HX : R.ends[1] === 'gable' ? HX - .16 : R.wx[1] + .30, ln = (a, b, y, z, rad, M = W) => { const n = Math.max(1, Math.round((b - a) / 3)); for (let i = 0; i < n; i++) log(M, i === 0 || i === n - 1 ? E : null, [a + (b - a) * (i ? i : 0) / n, y, z], [a + (b - a) * (i + 1) / n, y, z], rad, rad * .985, { seed: seed++, tone: tone(.05), sides: far ? 8 : 14, cap: i === n - 1 }); };
    for (const f of [1, -1]) { let a = x0, b = x1; if (G.covered) { while (a < b && G.covered(a, f * wz, R.purlinY + .1, .2)) a += .2; while (b > a && G.covered(b, f * wz, R.purlinY + .1, .2)) b -= .2; } ln(a, b, R.purlinY, f * wz, RA.pr); if (ins) ln(Math.max(x0, ins[0] - .3), Math.min(x1, ins[1] + .3), RA.y(wm) - OVER, f * wm, RA.pr * .92, hallI ? WI : W); } if (ins) ln(Math.max(x0, ins[0] - .3), Math.min(x1, ins[1] + .3), RA.y(0) - OVER, 0, RA.pr * .92, hallI ? WI : W);
    for (const s of [1, -1]) if (G.isHip(R.ends[s < 0 ? 0 : 1])) { const X = s * R.wx[s < 0 ? 0 : 1], z0 = -wz - .3, z1 = wz + .3; log(W, E, [X, R.purlinY - .02, z0], [X, R.purlinY - .02, z1], RA.pr, RA.pr * .98, { seed: seed++, tone: tone(.05), sides: far ? 8 : 14 }); }
    if (ins) { // short upper rafters meeting on the ridge purlin
      for (const s of [1, -1]) { const P = []; for (let u = ins[0] - .05 + (s > 0 ? .15 : .03); u < ins[1] + .1; u += .30) { const x = u + j(.012), a = [x, RA.y(wm) + .012 + over, s * wm], b = [x, RA.y(0), 0], d = norm(sub(b, a)); log(hallI ? WI : W, E, add(b, d, .08), add(a, d, -.14), RA.r * .92, RA.r * .98, { seed: seed++, tone: tone(.2), sides }); P.push([add(a, d, -.045), add(b, d, .02)]); } for (let i = 0; i < P.length - 1; i++) plas(hallI ? PI : PX, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 4); }
      for (const s of [1, -1]) if (G.isHip(R.ends[s < 0 ? 0 : 1]) && id !== 'hall' && id !== 'rowL') { const X0 = s * (PVx(s) - .12), X1 = s * (R.wx[s < 0 ? 0 : 1]), y = yp + .02, n = 9; for (let i = 0; i < n; i++) { const z0 = -wm + 2 * wm * i / n, z1 = z0 + 2 * wm / n - .006, T = tone(.1); B.face([[X0, y, z0], [X1, y, z0], [X1, y, z1], [X0, y, z1]], [[z0, 0], [z0, 1], [z1, 1], [z1, 0]], T); } } } // little plank ceiling closing the hollow behind the gable
  }
  // hip rafters: big squared timbers from the column corner out to the tile corner, swept up a little
  for (const sx of [1, -1]) { const e = R.ends[sx < 0 ? 0 : 1]; if (!G.isHip(e)) continue; for (const sz of [1, -1]) { if (e === 'corner' && sz < 0) continue; const cx = sx < 0 ? G.CXl : G.CXr, wx = R.wx[sx < 0 ? 0 : 1], T = tone(.05), yc = hMain(sx * cx, G.CZ, sz), ci = TIP_IN - .075, n = 9, big = RA.r > .055 ? 1.15 : .9, a = [wx - .55, wz - .55], b = [cx - ci, G.CZ - ci], ya = RA.y(wz) + .20, yb = yc - .205, ym = Math.min(ya, (ya + yb) / 2 - .16); const F = framesOf(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [sx * (a[0] + (b[0] - a[0]) * t), (1 - t) ** 2 * ya + 2 * t * (1 - t) * ym + t * t * yb, sz * (a[1] + (b[1] - a[1]) * t)]; }));
    beam(B, F, rect(.155 * big, .235 * big, .012), { tone: T, seed: 80 + sx * 2 + sz, scale: (t) => 1 - .10 * ss(.75, 1, t) }); const f = F[n], q = (u, v) => [0, 1, 2].map((c) => f.p[c] + f.X[c] * u + f.Y[c] * v + f.Z[c] * .003), o = E.nv, w = [.55, .52, .47]; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) E.v(q(u * .068 * big, v * .094 * big), .5 + u * .3, .5 + v * .42, w); E.quad(o, o + 1, o + 2, o + 3); } }
  freeEnds(U, G, { tone, dirt }); gables(U, G, { tone, dirt, far });
}

/** Gable triangles: recessed plaster with a few timbers, bargeboards following the roof curve, soffit under the rake. */
function gables({ B, PX }, G, { tone, dirt, far }) {
  const { R, RA, HX, HZ, hMain, hSide } = G;
  for (const s of [1, -1]) {
    const e = R.ends[s < 0 ? 0 : 1]; if (e === 'join') continue; const gable = e === 'gable', GX = gable ? HX : G.GX, x = gable ? s * R.wx[s < 0 ? 0 : 1] : s * (GX - .26), n = 24, foot = gable ? R.wz[0] : G.hipOfX(s * (GX - .26)) + .1, rake = gable ? HZ - .04 : G.FOOT[s] + .10;
    const base = (w) => (gable ? R.purlinY - .05 : hSide(e === 'corner' && w < 0 ? 0 : w, GX - .26, s) + .02), top = (w) => (gable ? RA.y(w) + .04 : hMain(s * GX, w, w < 0 ? -1 : 1) - .05); const P = (w, y, d = 0) => [x + s * d, y, w];
    PX.grid(n, 4, (i, k) => { const w = (i / n * 2 - 1) * foot, a = base(w), b = Math.max(a, top(w)), y = a + (b - a) * k / 4, d = .74 + dirt(w * 2 + s + 20, y * 2) * .32 - (k === 0 ? .22 : 0); return [P(w, y), w + 3, y, [d, d * .97, d * .91]]; });
    const tim = (p, q, w, h) => { const Z = norm(sub(q, p)), X = [s, 0, 0], Y = cross(Z, X); beam(B, [{ p, X, Y, Z }, { p: q, X, Y, Z }], rect(w, h, .006), { tone: tone(.1), seed: Math.abs(p[2] * 7 + s) }); };
    if (!far) { const yb = base(0) + .10; if (top(0) - yb > .25) { tim(P(-foot * .80, yb, .015), P(foot * .80, yb, .015), .075, .13); tim(P(0, yb, .02), P(0, top(0), .02), .085, .15); for (const q of [-.42, .42]) if (top(q * foot) - yb > .1) tim(P(q * foot, yb, .012), P(q * foot, top(q * foot), .012), .06, .09); } }
    for (const d of [1, -1]) { if (e === 'corner' && d < 0) continue; // bargeboard: 25 cm board hung from the rake
      const T = tone(-.05), m = 14, w1 = rake, dep = R.hz < 1.5 ? .16 : .25, pt = (i, k, dx) => { const w = -.004 + (w1 + .004) * i / m, y = hMain(s * GX, Math.max(0, w), d) - .012 - (k ? dep / Math.cos(.62) * (1 - .10 * (i / m)) : 0); return [s * (GX + dx - (gable ? .16 : 0)), y, d * w]; };
      for (const [dx, f] of [[0, 1], [-.042, -1]]) B.grid(m, 2, (i, k) => { const a = pt(i, 0, dx), b = pt(i, 1, dx); return [mix(a, b, k / 2), k * .125 + .3, i / m * 2.2 + d, T]; }, { flip: f * s * d > 0 }); B.grid(m, 1, (i, k) => [pt(i, 1, k ? -.042 : 0), k * .042, i / m * 2.2, T]); B.face([pt(m, 0, 0), pt(m, 1, 0), pt(m, 1, -.042), pt(m, 0, -.042)], null, T);
      B.grid(m, 1, (i, k) => { const p = pt(i, 0, 0); return [[s * (k ? GX + (gable ? .03 : .19) : GX - (gable ? .20 : .28)), p[1] - .006 - (k ? .035 : 0), p[2]], k * .45, i * .15, [.62, .58, .54]]; }); // soffit
    }
    if (!gable) { const y0 = hMain(s * GX, 0) - .03; tim([s * (GX + .012), y0 - .40, 0], [s * (GX + .012), y0, 0], .03, .11); }
  }
}
