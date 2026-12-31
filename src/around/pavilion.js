// Pavilion (jeongja) in front of the gate: ten square columns on hewn stones, raised board floor, low balustrade on three sides, open roof frame. The roof itself (purlins, rafters, tiles) comes from src/roof.
import { stonePillar, chamfer, trs, woodTint, rnd, uid, prism, ringRect, sweep, lump, stoneTint, bars } from '../kit/index.js';
import { PLACE, ROOFS } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { rafters } from '../roof/spec.js';
import { board, strut, post, NG } from './parts.js';
import { pillow } from '../core/snow.js';

export function buildPavilion(b, M, col) {
  const P = PLACE.pavilion, Z = P.z, X0 = P.x0, X1 = P.x1, xm = (X0 + X1) / 2, py = ROOFS.pavilion.purlinY, top = py - .12, FY = P.floorY, cw = .105, R = rafters('pavilion'), pr = R.pr, W = M.wood, k = 1.42;
  // ---- stones and columns: eight along the sides, one in the middle of either end
  const cols = [...Z.flatMap((z) => [[X0, z], [X1, z]]), [xm, Z[0]], [xm, Z[3]]]; for (const [i, [x, z]] of cols.entries()) { const g = groundY(x, z), s = 400 + i; stonePillar(b, M, { x, z, y0: g - .07, h: .235, base: .42 + rnd(s) * .03, top: .315 + rnd(s, 1) * .02, seed: s });
    const y0 = g + .162, h = top - y0; b.add(chamfer(2 * cw, h, 2 * cw, { r: .017, seed: s, jitter: .0035 }), W, trs(x, y0 + h / 2, z, 0, (rnd(s, 3) - .5) * .02), { tint: woodTint(k, s, .13) }); }
  // ---- floor: heavy edge beams between the columns, joists on the column lines, long boards let in between
  const ew = .15, eh = .19; for (const x of [X0, X1]) for (let i = 0; i < 3; i++) { const s = 430 + i + (x > xm ? 7 : 0), a = Z[i] + cw + .002, c = Z[i + 1] - cw - .002; b.add(chamfer(ew, eh, c - a, { r: .012, seed: s, jitter: .003 }), W, trs(x + (x < xm ? -.012 : .012), FY - eh / 2, (a + c) / 2), { tint: woodTint(k * 1.05, s, .1) }); }
  for (const [j, z] of Z.entries()) { const end = j === 0 || j === 3; for (const [a, c] of end ? [[X0, xm], [xm, X1]] : [[X0, X1]]) { const s = uid(); b.add(chamfer(c - a - 2 * cw - .004, eh, end ? ew : .20, { r: .010, seed: s, jitter: .003 }), W, trs((a + c) / 2, FY - eh / 2 - (end ? 0 : .0005), z), { tint: woodTint(k, s, .1) }); } }
  strut(b, W, [xm, FY - .15, Z[0]], [xm, FY - .15, Z[3]], .14, .16, { k: k * .8 }); for (const z of [Z[1], Z[2]]) { const g = groundY(xm, z); b.add(lump(.34, .20, .32, { round: .3, bump: .05, seed: 5 + z }), M.stone, trs(xm, g + .05, z), { tint: stoneTint(1.2, 6) }); post(b, W, xm, z, g + .13, FY - .22, .16, .16, { k: k * .8 }); }
  for (let i = 0; i < 3; i++) { const z0 = Z[i] + (i ? .10 : ew / 2), z1 = Z[i + 1] - (i < 2 ? .10 : ew / 2); let x = X0 + ew / 2 - .012, j = 0; const xe = X1 - ew / 2 + .012; while (x < xe - .01) { let w = .17 + rnd(i * 31 + 3, j) * .10; if (xe - x - w < .13) w = xe - x; const wear = 1 + .35 * Math.exp(-(((x + w / 2 - X0) / .9) ** 2)); board(b, M.boards, M.dark, x, z0, x + w, z1, FY - .002, { grain: 'z', k: .92 * wear, drop: .03, seed: 900 + i * 40 + j }); x += w; j++; } } // worn paler where people sit
  // ---- low balustrade on three sides, open towards the yard
  const rail = (a, c, ax) => { const l = c - a, s = uid(), at = (t) => (ax === 'x' ? [t, 0] : [0, t]); return { l, s, at }; };
  const side = (ax, fix, a, c) => { const T = (p, y, off = 0) => (ax === 'x' ? trs(p, y, fix + off) : trs(fix + off, y, p)), l = c - a, m = (a + c) / 2, B = (w, h, d) => (ax === 'x' ? [w, h, d] : [d, h, w]); const add = (w, h, d, p, y, t, sd) => b.add(chamfer(...B(w, h, d), { r: .006, seed: sd, jitter: .0015, grain: w > h ? ax : 'y' }), W, T(p, y), { tint: woodTint(t, sd, .16), ...NG });
    add(l, .062, .070, m, FY + .425, k * 1.05, uid()); add(l, .048, .055, m, FY + .075, k * .95, uid()); const n = Math.round(l / .185); for (let i = 0; i < n; i++) { const sd = uid(); add(.040, .30, .036, a + l * (i + .5) / n + (rnd(sd) - .5) * .008, FY + .249, k * .98, sd); } add(.05, .06, .05, m, FY + .03, k * .9, uid()); };
  for (const z of [Z[0], Z[3]]) { side('x', z, X0 + cw, xm - cw); side('x', z, xm + cw, X1 - cw); } for (let i = 0; i < 3; i++) side('z', X1, Z[i] + cw, Z[i + 1] - cw);
  // ---- under the purlins: long bearers, cross beams, posts, collar beams, king posts
  const jh = .15, jy = top - jh / 2 + .015; for (const x of [X0, X1]) strut(b, W, [x, jy, Z[0] - .34], [x, jy, Z[3] + .34], .095, jh, { k }); for (const z of [Z[0], Z[3]]) strut(b, W, [X0 - .34, jy - .004, z], [X1 + .34, jy - .004, z], .092, jh, { k });
  const bracket = (x, z, s, ax) => { const L = .46, p = [[0, 0], [L, 0], [L, -.055], [L * .80, -.075], [L * .66, -.10], [L * .40, -.125], [0, -.14]]; b.add(prism(p.map(([a, h]) => [a * s, h]).sort(() => 0), .085, { plane: ax === 'x' ? 'xy' : 'zy', r: .006, grain: ax, seed: uid() }), W, trs(x, top - jh + .018, z), { tint: woodTint(k * .95), ...NG }); };
  for (const [x, z] of cols) { if (x !== xm) for (const s of [-1, 1]) { if (z === Z[0] && s < 0 || z === Z[3] && s > 0) continue; bracket(x, z, s, 'z'); } if (z === Z[0] || z === Z[3]) for (const s of [-1, 1]) { if (x === X0 && s < 0 || x === X1 && s > 0) continue; bracket(x, z, s, 'x'); } }
  const ym = R.y(R.wm) - .17 - pr, yr = R.y(0) - .17 - pr, xw = R.wm; for (const [i, z] of [Z[1], Z[2]].entries()) { const n = 9, path = Array.from({ length: n }, (_, q) => { const t = q / (n - 1) * 2 - 1; return [xm + t * (1.95 + .30), top + .012 + .075 * (1 - t * t), z]; }); b.add(sweep(path, (t) => { const e = Math.min(1, Math.min(t, 1 - t) / .09); return ringRect(.19, .13 + .10 * e, 9, 16); }, { side: [0, 0, 1], seed: 50 + i }), W, null, { tint: woodTint(k, 60 + i, .1) });
    for (const s of [-1, 1]) { bracket(xm + s * 1.95, z, -s, 'x'); post(b, W, xm + s * xw, z, top + .09, ym - .135, .15, .13, { k }); } strut(b, W, [xm - xw - .22, ym - .07, z], [xm + xw + .22, ym - .07, z], .14, .15, { k: k * 1.04 });
    b.add(prism([[-.20, ym + .004], [.20, ym + .004], [.17, ym + .12], [.085, yr - .03], [.085, yr + .02], [-.085, yr + .02], [-.085, yr - .03], [-.17, ym + .12]], .085, { plane: 'xy', r: .006, grain: 'y', seed: 70 + i }), W, trs(xm, 0, z), { tint: woodTint(k, 72 + i, .1) }); }
  for (const [x, y] of [[xm - xw, ym], [xm + xw, ym], [xm, yr]]) strut(b, W, [x, y + .010, Z[1] - 1.0], [x, y + .010, Z[2] + 1.0], .07, .085, { k: k * .9, o: NG });
  for (const s of [-1, 1]) { const z0 = s < 0 ? Z[0] : Z[3], z1 = s < 0 ? Z[1] : Z[2], n = 11; b.add(sweep(Array.from({ length: n }, (_, q) => { const t = q / (n - 1); return [xm, top - .03 + .30 * Math.pow(t, .75) + .05 * Math.sin(t * Math.PI), z0 - s * -.28 * (1 - t) * 1 + (z1 - z0) * t - s * .10 * t]; }), (t) => ringRect(.155, .19 - .02 * t, 7, 14), { side: [1, 0, 0], seed: 80 + s }), W, null, { tint: woodTint(k, 82 + s, .1) }); } // crooked end beams, from the middle end column over the cross beam
  // ---- stepping stone in front, trodden
  { const x = 9.16, z = 26.15, g = groundY(x, z); b.add(lump(.40, .30, 1.02, { round: .07, bump: .018, seed: 12, seg: 9, flat: .8 }), M.stone, trs(x, g + .035, z, 0, .03), { tint: [1.62, 1.58, 1.48] }); b.add(pillow(.10, .55, .022, { seed: 4, over: 0 }), M.snow, trs(x + .13, g + .182, z - .16, 0, .05), NG); }
  col.push([X0 - .17, Z[0] - .17, X1 + .17, Z[3] + .17], [8.94, 25.62, 9.4, 26.68]);
}
