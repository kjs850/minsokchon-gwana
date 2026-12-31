// Walls of the rows and wings: masonry and lattice windows towards the middle yard; plank doors, papered doors, porch and open bays round the hall yard.
import * as THREE from 'three/webgpu';
import { under } from '../roof/spec.js';
import { ROOFS } from '../core/layout.js';
import { column, logGeo } from '../kit/index.js';
import { NG, wall, holed, eaveBeams, masonry, hung, latticeWindow, foot, trs, mix, rnd, ss, cl, chamfer, beamBox, sheet, rope, woodTint, stoneTint, uid } from './util.js';
import { Y, ZS, ZY, TOP, SOUTH, YARD, WL, WR } from './dims.js';

const T = (k = 1, s = .14) => woodTint(k, uid(), s), clean = foot(.3, .22), sq = (b, M, x, z, y1, o = {}) => column(b, M, { x, z, y0: Y, y1, r: .088, kind: 'square', stone: 'square', sr: .19, sh: .17, k: .95, seed: uid(), ...o });

/** plaster, posts and rails of a plain closed wall */
function plain(w, p, q, y1, { posts = [], base = .42, rail = 3.14, lm = 6, pl = w.M.ochre, beam = 3.90 } = {}) {
  const a = Math.min(p, q), c = Math.max(p, q), xs = [a, ...posts.slice().sort((m, n) => m - n), c]; masonry(w, a, c, Y, Y + base, { off: .07, scale: .9, top: true, cap: .05, lm: 5, shift: a }); w.rail(a, c, Y + base + .02, Y + base + .15, { th: .12, off: -.06, k: 1.0 }); w.rail(a, c, rail, rail + .12, { th: .10, off: -.05, k: 1.0 }); for (const x of xs) w.post(cl(x, a + .08, c - .08), .16, Y + base * .3, beam + .05, { th: .17, off: -.085, k: .95 });
  w.panel(a, c, Y + base + .12, rail + .02, { mat: pl, off: .02, lm, step: .2, stain: foot(.5, .5) }); w.panel(a, c, rail + .1, beam + .02, { mat: pl, off: .02, lm, step: .2, stain: clean }); eaveBeams(w, xs, beam, y1, { pitch: .52 });
}

export function buildSouth(b, M, s) { // towards the middle yard: brick and block wall, a band of windows under the eave
  const S = SOUTH[s < 0 ? 'L' : 'R'], w = wall(b, M, '+z', ZS), P = (x) => s * x, p0 = SOUTH.p0, { ww, sill, wh, foot: yf } = SOUTH;
  w.rail(P(p0 - .02), P(p0 + .095), Y, yf + .14, { th: .19, off: 0, k: 1.0 }); masonry(w, P(p0 + .09), P(S.p1), Y, yf, { off: .16, scale: .745, cap: .06, ends: [s], lm: 9, shift: s * .31, stain: (x, y, h) => [.55 * Math.pow(cl(1 - h / .28), 1.4), .22 + .4 * cl(1 - h / .5) + .25 * ss(1.2, 1.5, h), 0] });
  w.rail(P(p0), P(S.p1), yf + .03, sill - .03, { th: .13, off: -.068, k: 1.05 }); for (const x of [p0 + .06, ...S.posts, S.p1 - .08]) w.post(P(x), .165, sill - .04, 3.97, { th: .17, off: -.088, k: 1.05 });
  w.panel(P(4.25), P(p0 + .02), Y, 4.49, { mat: M.ochre, off: -.05, lm: 5, stain: foot(.4, .5) }); wall(b, M, s < 0 ? '+x' : '-x', s * 4.40).panel(ZY, -20.80, Y, 4.49, { mat: M.ochre, off: 0, lm: 5, stain: foot(.4, .5) }); wall(b, M, '-z', ZY + .10).panel(P(4.25), P(4.45), Y, 4.49, { mat: M.ochre, off: 0, lm: 5, stain: foot(.4, .5) }); // slits between the gate and the row
  for (const d of ['+z', '-z']) wall(b, M, d, -19.2).panel(P(4.27), P(11.2), 4.0, under(s < 0 ? 'inL' : 'inR', 0) - .06, { mat: M.ochre, off: .02, lm: 4, stain: () => [.2, .4, .5] }); // closes the loft, otherwise the sky shows between the gate and the roof of the row
  holed(w, P(p0), P(S.p1), sill - .04, 3.97, S.win.map((c) => [P(c - ww / 2 - .06), P(c + ww / 2 + .06), 0, 9]), { mat: M.plaster, off: .018, lm: 9, step: .16, stain: foot(.2, .12, 3.97, .1) }); for (const c of S.win) latticeWindow(w, P(c), sill, ww, wh, { t: .03 });
  eaveBeams(w, [p0 - .02, ...S.posts, S.p1].map(P), 3.95, TOP.row, { pitch: .50, k: 1.0, ext: [.11, 0] });
}

/** plank leaf of the store cells: broad boards, three cross battens, grey foot */
function storeLeaf(b, M, D, m, w, h, seed, k = 1.15) { D.b = b; D.plank(m, { w, h, n: w > .7 ? 3 : 2, mat: M.wood, k, seed, battens: [.055, .50, .925], ring: false, hinge: true, thick: .032, gap: .005 }); }
/** papered door leaf seen from its papered side (front +Z), hinge at x = 0 */
export function whiteLeaf(b, M, paper, m, w, h, i) { b.add(chamfer(w, h, .030, { r: .004, seed: uid() }), M.dark, m.clone().multiply(trs(w / 2, h / 2, 0)), { tint: T(1.5) }); b.add(paper.piece(paper.R.leaf[i % 2], w - .006, h - .006), paper.M, m.clone().multiply(trs(w / 2, h / 2, .0165)), { lm: 10 }); const o = { tint: [1, .9, .8], userData: NG }; b.add(new THREE.TorusGeometry(.030, .0042, 6, 20), M.iron, m.clone().multiply(trs(w * .22, h - .085, .024)), o); b.add(new THREE.SphereGeometry(.008, 8, 6), M.iron, m.clone().multiply(trs(w * .22, h - .055, .020)), o); for (const t of [.12, .88]) { b.add(chamfer(.05, .022, .004, { r: .001 }), M.iron, m.clone().multiply(trs(.022, h * t, .019)), o); } }

/** plaster in the loft of the corner, below the ridge of the wing: keeps the sky out of the joint of the two roofs */
const loft = (b, M, id) => { for (const d of ['+x', '-x']) wall(b, M, d, ROOFS[id].x).panel(-26, -20.2, 4.0, under(id, 0) - .06, { mat: M.ochre, off: .02, lm: 4, stain: () => [.2, .4, .5] }); };

export function buildYardRow(b, M, D, s) { // store cells beside the gate
  const w = wall(b, M, '-z', ZY), wi = wall(b, M, '+z', ZY), C = s < 0 ? YARD.colL : YARD.colR, O = s < 0 ? YARD.opL : YARD.opR, x0 = C[0], x1 = C[C.length - 1], { sill, lintel, band, beam } = YARD;
  w.post(x0, .15, Y, beam + .02, { th: .17, off: -.085, k: 1.0 }); for (const x of C.slice(1, s < 0 ? -1 : undefined)) sq(b, M, x, ZY, 4.0, { sr: .17, sh: .13 }); if (s < 0) sq(b, M, x1, ZY, TOP.row - .02, {});
  masonry(w, x0, x1, Y, sill - .07, { off: .035, scale: .86, top: true, lm: 7, shift: .2 }); w.rail(x0, x1, sill - .075, sill, { th: .17, off: -.10, k: 2.3 }); w.rail(s * 4.29, x1, lintel, band, { th: .15, off: -.075, k: 1.05 });
  w.panel(s * 4.28, x1, band - .01, beam + .01, { mat: M.ochre, off: .02, lm: 10, stain: () => [.05, .15, .1] }); eaveBeams(w, C, beam, TOP.row, { pitch: .46, k: .95, ext: [.21, 0] });
  holed(w, x0, x1, sill - .01, lintel + .01, O.map(([a, c]) => [a, c, 0, 9]), { mat: M.ochre, off: .015, lm: 7, stain: foot(.4, .5) }); holed(wi, x0, x1, sill - .01, band, O.map(([a, c]) => [a, c, 0, lintel]), { mat: M.ochre, off: .015, lm: 6, stain: foot(.4, .4, 4, .5) });
  for (const [a, c] of O) for (const [x, d] of [[a, 1], [c, -1]]) w.rail(x - d * .07, x + d * .004, sill - .005, lintel + .005, { th: .135, off: -.07, k: 1.15 });
  const y = sill - .055, h = 1.60, L = (hx, dir, wd, open, seed, k) => storeLeaf(b, M, D, hung(w, hx, y, .115, dir, open), wd, h, seed, k);
  if (s < 0) { L(-4.565, 1, .62, .05, 31); L(-5.815, -1, .90, .035, 32); L(-7.985, -1, .74, .10, 33); // dark boards between the last leaf and the corner
    for (let i = 0; i < 4; i++) w.rail(-8.70 - i * .19, -8.70 - (i + 1) * .19 + .005, sill, lintel, { th: .035, off: .02, k: .95 }); }
  else { L(4.565, -1, .60, .06, 34); L(5.825, 1, .74, .04, 35); w.post(6.20, .15, sill, 4.0, { th: .15, off: -.075, k: 1 }); }
}

export function buildWingL(b, M, D, paper) {
  const w = wall(b, M, '+x', WL.xF), wi = wall(b, M, '-x', WL.xF), Z = WL.z, top = TOP.wingL, lint = 3.60, band = 3.69, beam = 3.91;
  for (const z of Z.slice(1)) sq(b, M, WL.xF, z, top - .02, { sr: .20 }); eaveBeams(w, Z, beam, top, { pitch: .47, k: .95 });
  { // open boarded bay in the corner
    const za = Z[0], zb = Z[1], y = WL.fl; for (let i = 0; i < 13; i++) { const x0 = WL.dais + .01 + i * .2, x1 = x0 + .196; b.add(chamfer(x1 - x0, .032, za - zb - .10, { r: .004, seed: uid(), grain: 'z', jitter: .002 }), M.wood, trs((x0 + x1) / 2, y - .016 + (rnd(i, 4) - .5) * .003, (za + zb) / 2), { tint: T(.95, .2) }); }
    w.rail(za - .09, zb + .09, y - .15, y + .004, { th: .13, off: -.06, k: 1.05 }); for (const z of [za - .5, zb + .45]) b.add(chamfer(.16, .20, .15, { r: .015, seed: uid() }), M.stone, trs(WL.xF - .22, Y + .05, z), { tint: stoneTint(1.0) }); }
  // two heated rooms: brick course, sill, opening between plaster, papered leaves folded back
  const z0 = Z[1], z1 = Z[3], sill = 2.155; masonry(w, z0, z1, Y, sill - .07, { off: .055, scale: .94, top: true, lm: 9, shift: .4 }); w.rail(z0, z1, sill - .072, sill, { th: .17, off: -.09, k: 1.3 }); w.rail(z0, z1, lint, band, { th: .14, off: -.07, k: 1.0 }); w.panel(z0, z1, band - .01, beam + .01, { mat: M.ochre, off: .02, lm: 10, stain: () => [.05, .12, .1] });
  const H = WL.op.map(([a, c]) => [a - .05, c + .05, 0, 9]); for (const [q, lm] of [[w, 8], [wi, 6]]) holed(q, z0, z1, sill - .01, lint + .01, H, { mat: M.ochre, off: .02, lm, stain: clean }); wi.panel(z0, z1, lint, 4.05, { mat: M.ochre, off: .02, lm: 5 });
  WL.op.forEach(([a, c], i) => { for (const [x, d] of [[a, -1], [c, 1]]) w.rail(x, x + d * .055, sill - .004, lint + .004, { th: .13, off: -.065, k: 1.15 }); const y = sill + .005, h = lint - sill - .02; whiteLeaf(b, M, paper, hung(w, c + .03, y, .088, 1, .05 + i * .03), .615, h, i); whiteLeaf(b, M, paper, hung(w, a - .03, y, .088, -1, .10 - i * .05), .60, h, i + 1); });
  for (const [z, i, dy] of [[Z[2], 0, .02], [Z[3], 1, 0]]) b.add(paper.piece(paper.R.strip[i], .118, .80, .008), paper.M, w.at(z, 3.30 + dy, .0915, 0, 1, (i - .5) * .018), { lm: 10 });
  loft(b, M, 'wingL');
  // closed sides
  plain(wall(b, M, '-z', Z[3]), WL.xF, WL.xB, top, { posts: [-11.3], base: .34 }); plain(wall(b, M, '-x', WL.xB), Z[3], Z[0], top, { posts: [-24.1, -26.6], lm: 3 }); plain(wall(b, M, '+z', Z[0] - .02), WL.xB, -12.6, top, { lm: 2 }); plain(wall(b, M, '-x', -SOUTH.L.p1), ZY, ZS, TOP.row, { posts: [-19.2], lm: 4 });
}

export function buildWingR(b, M, D, paper) {
  const w = wall(b, M, '-x', WR.xF), Z = WR.z, top = TOP.wingR, beam = 3.90, rw = wall(b, M, '-z', ZY); for (const z of Z) sq(b, M, WR.xF, z, top - .02, { sr: .20 }); eaveBeams(w, Z, beam, top, { pitch: .47, k: .95, fill: false }); eaveBeams(rw, [YARD.colR[1], 8.0, WR.xF], beam, TOP.row, { pitch: .46, k: .95, fill: false });
  // ---- the porch goes round the corner: long boards on a front beam, stone props below
  const y = WR.fl, n = 5, bw = (WR.xW - WR.xF - .02) / n; for (let i = 0; i < n; i++) { const x = WR.xF + .06 + bw * (i + .5) - .03; for (const [za, zb] of [[Z[3] + .06, Z[2]], [Z[2], Z[1]], [Z[1], ZY + .028]]) b.add(chamfer(bw - .004, .034, zb - za - .004, { r: .004, seed: uid(), grain: 'z', jitter: .002 }), M.wood, trs(x, y - .017 + (rnd(i, za) - .5) * .003, (za + zb) / 2), { tint: T(1.0, .2) }); const zz = ZY + .06 + bw * (i + .5) - .03; for (const [xa, xb] of [[6.20, 8.0 + (i % 2) * .35], [8.0 + (i % 2) * .35, WR.xW - .01]]) b.add(chamfer(xb - xa - .004, .034, bw - .004, { r: .004, seed: uid(), grain: 'x', jitter: .002 }), M.wood, trs((xa + xb) / 2, y - .017 + (rnd(i, xa) - .5) * .003, zz), { tint: T(1.0, .2) }); }
  for (let i = 0; i < Z.length - 1; i++) w.rail(Z[i] - .08, Z[i + 1] + .08, y - .155, y + .004, { th: .12, off: -.055, k: 1.25 }); rw.rail(6.30, WR.xF - .08, y - .155, y + .004, { th: .12, off: -.055, k: 1.2 }); for (const z of [-22.6, -24.95, -27.8]) b.add(chamfer(.15, .30, .16, { r: .015, seed: uid(), jitter: .004 }), M.stone, trs(WR.xF + .10, Y + .10, z), { tint: stoneTint(1.3) }); b.add(chamfer(.16, .30, .15, { r: .015, seed: uid() }), M.stone, trs(8.0, Y + .10, ZY + .10), { tint: stoneTint(1.3) });
  // ---- room fronts
  const f = wall(b, M, '-x', WR.xW), fi = wall(b, M, '+x', WR.xW), sill = y + .055, lint = 3.83, z0 = Z[1], z1 = Z[3], hi = under('wingR', 1.0) - .28; f.panel(z1, ZY + 1, Y, y - .02, { mat: M.ochre, off: .02, lm: 2, stain: () => [.7, .5, .5] });
  f.rail(z1, z0, y - .01, sill, { th: .14, off: -.07, k: 1.1 }); f.rail(z1, z0, lint, lint + .11, { th: .14, off: -.07, k: 1.0 }); f.panel(z1, z0, lint + .10, hi - .14, { mat: M.ochre, off: .02, lm: 6, stain: clean }); f.rail(z1, WR.zW, hi - .15, hi, { th: .16, off: -.08, k: .95 }); fi.panel(z1, z0, lint, 4.05, { mat: M.ochre, off: .02, lm: 5 });
  const H = WR.op.map(([a, c]) => [a - .05, c + .05, 0, 9]); for (const [q, lm] of [[f, 8], [fi, 6]]) holed(q, z1, z0, sill - .01, lint + .01, H, { mat: M.ochre, off: .02, lm, stain: clean }); for (const z of [Z[3] + .06, Z[2], Z[1]]) { f.post(z, .16, Y, hi - .1, { th: .17, off: -.085, k: 1 }); if (z !== Z[3] + .06) b.add(chamfer(1.0, .19, .13, { r: .012, seed: uid() }), M.wood, trs((WR.xF + WR.xW) / 2, 4.33, z), { tint: T(1) }); }
  WR.op.forEach(([a, c], i) => { for (const [x, d] of [[a, -1], [c, 1]]) f.rail(x, x + d * .055, sill - .004, lint + .004, { th: .13, off: -.065, k: 1.15 }); const h = lint - sill - .02; whiteLeaf(b, M, paper, hung(f, a - .03, sill + .006, .088, -1, .04 + i * .05), .62, h, i); whiteLeaf(b, M, paper, hung(f, c + .03, sill + .006, .088, 1, .09 - i * .04), .60, h, i + 1); });
  for (const [z, i] of [[Z[2], 2], [Z[1], 3]]) b.add(paper.piece(paper.R.strip[i], .115, .70, .008), paper.M, w.at(z, 3.33, .0915, 0, 1, (i - 2.5) * .02), { lm: 10 });
  // ---- front of the room in the row, set back behind the porch
  const g = wall(b, M, '-z', WR.zW), gi = wall(b, M, '+z', WR.zW), [oa, oc] = WR.opRow, gh = under('inR', 1.3) - .07; g.panel(6.2, WR.xW, Y, y - .02, { mat: M.ochre, off: .02, lm: 2, stain: () => [.7, .5, .5] }); g.rail(6.2, WR.xW, y - .01, sill, { th: .14, off: -.07, k: 1.1 }); g.rail(6.2, WR.xW, lint, lint + .11, { th: .14, off: -.07, k: 1 }); for (const [q, lm, tp] of [[g, 8, gh], [gi, 5, 4.05]]) { holed(q, 6.2, WR.xW, sill - .01, lint + .01, [[oa - .05, oc + .05, 0, 9]], { mat: M.ochre, off: .02, lm, stain: clean }); q.panel(6.2, WR.xW, lint + .1, tp, { mat: M.ochre, off: .02, lm: 5, stain: clean }); }
  for (const x of [6.28, 8.92, WR.xW]) g.post(x, .15, Y, gh, { th: .16, off: -.08, k: 1 }); for (const [x, d] of [[oa, -1], [oc, 1]]) g.rail(x, x + d * .055, sill - .004, lint + .004, { th: .13, off: -.065, k: 1.15 }); whiteLeaf(b, M, paper, hung(g, oc + .03, sill + .006, .088, 1, .05), .62, lint - sill - .02, 0); whiteLeaf(b, M, paper, hung(g, oa - .03, sill + .006, .088, -1, .05), .58, lint - sill - .02, 1);
  D.b = b; D.plank(g.at(9.36 + .37, sill + .004, .06), { w: .74, h: lint - sill - .01, n: 4, mat: M.wood, k: 1.1, seed: 47, battens: [.10, .5, .9], ring: true }); // a boarded door between the room and the open hall
  // side wall between the store cell and the porch
  { const e = wall(b, M, '+x', 6.20); e.panel(ZY, WR.zW, Y, gh, { mat: M.ochre, off: .05, lm: 6, stain: foot(.4, .4) }); e.rail(ZY, WR.zW, lint, lint + .11, { th: .11, off: 0, k: 1 }); }
  loft(b, M, 'wingR');
  // ---- closed sides
  const N = wall(b, M, '-z', Z[3]); plain(N, WR.xF, WR.xB, top, { posts: [WR.xW - .02], base: .34, lm: 7 }); wall(b, M, '+z', Z[3]).panel(WR.xF, WR.xW, y, 4.6, { mat: M.ochre, off: .03, lm: 6, stain: clean }); plain(wall(b, M, '+x', WR.xB), Z[3], Z[0], top, { posts: [-24.1, -26.6], lm: 3 }); plain(wall(b, M, '+x', SOUTH.R.p1), ZY, ZS, TOP.row, { posts: [-19.2], lm: 3 });
}
