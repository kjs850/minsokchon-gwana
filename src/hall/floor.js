// Boarded floors (u-mul pattern): porch along the whole front, polished room behind the open doors; edge beam, joists and stones below.
import { X, F, P, ZF, ZI, ZB, ZP, NG, bm, rnd, uid, trs } from './dims.js';
import { woodTint, Tri, chamfer, lump, sheet, ss } from '../kit/index.js';

export const ZE = ZF + .055;                                                               // front face of the porch edge beam
function board(b, mat, side, x0, z0, x1, z1, grain, k, { drop = .035, dy = null, lm = 12 } = {}) { // one board: lightmapped top, separate worn edges
  const s = uid(), y = F + (dy ?? (rnd(s, 1) - .6) * .004), r = .0024 + rnd(s, 2) * .0018, g = .0010 + rnd(s, 3) * .0014, tilt = (rnd(s, 4) - .5) * .0018; x0 += g; x1 -= g; z0 += g; z1 -= g;
  const a = [x0 + r, z0 + r, x1 - r, z1 - r], ou = rnd(s, 5) * 5, ov = rnd(s, 6) * 5, U = (x, z) => (grain === 'x' ? [z + ou, x + ov] : [x + ou, z + ov]), Q = (x, z, h = 0) => [x, y - h + (x > (x0 + x1) / 2 ? tilt : -tilt), z];
  const T = new Tri(), E = new Tri(); T.quad(Q(a[0], a[3]), Q(a[2], a[3]), Q(a[2], a[1]), Q(a[0], a[1]), U(a[0], a[3]), U(a[2], a[3]), U(a[2], a[1]), U(a[0], a[1]));
  const o = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], i = [[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[0], a[3]]]; for (let q = 0; q < 4; q++) { const n = (q + 1) % 4; E.quad(Q(...i[n]), Q(...o[n], r), Q(...o[q], r), Q(...i[q]), U(...i[n]), U(...o[n]), U(...o[q]), U(...i[q])); E.quad(Q(...o[n], r), Q(...o[n], drop), Q(...o[q], drop), Q(...o[q], r), U(...o[n]), U(o[n][0] + drop, o[n][1] + drop), U(o[q][0] + drop, o[q][1] + drop), U(...o[q])); }
  const t = woodTint(k, s, .24).map((v, i) => (mat.name === 'hall-boards' ? v * [1.06, .92, .80][i] : v)); b.add(T.geo(), mat, null, { lm, tint: t }); b.add(E.geo(), side, null, { tint: t.map((v) => v * .75), userData: NG });
}
function field(b, mat, side, x0, x1, z0, z1, rows, k, seed, joist = .15, wearX = null) {
  const H = (z1 - z0 + joist) / rows; for (let i = 0; i < rows; i++) { const a = z0 + i * H, c = a + H - joist; let x = x0, j = 0; const w = x1 - x0; while (x < x1 - .01) { let W = .19 + rnd(seed + i * 17, j, 1) * .15; if (x1 - x - W < .15) W = x1 - x; const wear = wearX === null ? 1 : 1 + .25 * Math.exp(-Math.pow((x + W / 2 - wearX) / .9, 2)); board(b, mat, side, x, a, x + W, c, 'z', k * wear); x += W; j++; } if (i < rows - 1) board(b, mat, side, x0, c, x1, c + joist, 'x', k * 1.08, { dy: 0 }); }
}
export function buildFloor(b, I, M) {
  // ---- porch: one bay after the other, a wide joist at every column line
  const zi = ZI + .11, ze = ZE - .15; for (let i = 0; i < 7; i++) { const x0 = X[i] + .12, x1 = X[i + 1] - .12, mid = i > 1 && i < 5; field(b, M.floor, M.dark, x0, x1, zi, ze, 2, mid ? .80 : .66, 31 + i * 7, .14, mid ? 0 : null);
    const g = chamfer(X[i + 1] - X[i] - (i === 0 || i === 6 ? -.215 : .006), .225, .15, { r: .013, seed: 40 + i, grain: 'x', jitter: .004 }); b.add(g, M.floor, trs((X[i] + X[i + 1]) / 2 + (i === 0 ? -.1075 : i === 6 ? .1075 : 0), F - .1115, ZE - .075, 0, (rnd(i, 8) - .5) * .003), { lm: 12, tint: woodTint([.70, .86, .92, .84, .96, .80, .72][i], i + 3, .1) }); }
  X.forEach((x, i) => { const e = i === 0 ? -.10 : i === 7 ? .10 : 0; board(b, M.floor, M.dark, x - .12 + Math.min(0, e), zi, x + .12 + Math.max(0, e), ZF - .14, 'z', .72, { dy: .0005 }); });
  for (const s of [-1, 1]) bm(b, M.floor, s * X[7] + (s < 0 ? -.212 : .10), F - .20, ZI, s * X[7] + (s < 0 ? -.10 : .212), F - .031, ZE - .151, .78); // closing beams at the open ends
  // ---- room: three bays, polished; joists over the column lines
  const Fi = M.floorI, k = 1.42; for (const x of [X[3], X[4]]) board(I, Fi, M.darkI, x - .13, ZP + .06, x + .13, ZI - .11, 'z', k * 1.05, { dy: .0005 }); board(I, Fi, M.darkI, X[2] + .02, ZI - .11, X[5] - .02, zi, 'x', k * .9, { dy: .0008 });
  for (const [p, q, s] of [[X[2] + .02, X[3] - .13, 3], [X[3] + .13, X[4] - .13, 5], [X[4] + .13, X[5] - .02, 11]]) field(I, Fi, M.darkI, p, q, ZP + .06, ZI - .11, 6, k, s, .16);
  // ---- closed layer right under the boards, joists seen from below, short posts on field stones, clay wall in the dark
  const dk = { tint: [.8, .75, .7] }; b.box(X[0] - .08, F - .075, ZB, X[7] + .08, F - .042, ZE - .15, M.sootWood, dk);
  for (let i = 0; i < 7; i++) for (const t of i === 3 ? [.5] : [.34, .68]) { const x = X[i] + (X[i + 1] - X[i]) * t + (rnd(i, t) - .5) * .1; bm(b, M.dark, x - .06, F - .20, ZI, x + .06, F - .074, ZE - .16, 1.3); if (i === 3) continue; const z = ZE - .22 - rnd(i, 4) * .06, s = uid(); bm(b, M.wood, x - .06, P + .08, z - .06, x + .06, F - .20, z + .06, .95); b.add(lump(.26 + rnd(s) * .07, .15, .24, { seed: s, round: .5, bump: .06, seg: 4, flat: .7 }), M.stone, trs(x, P + .04, z, 0, rnd(s, 2) * 3), { tint: [1.1, 1.05, .95] }); }
  const st = (x, y, h) => [1 - ss(0, .25, h) * .6, .25, .1]; b.add(sheet({ x0: X[0], x1: X[7], y0: P - .03, y1: F - .05, z: ZI + .04, step: .3, stain: st }), M.clay, null, { lm: 5 });
}
