// Body of the small gate in the east wall (roof: ROOFS.sideE): two posts, lintel, cross arms under the purlins, two plank leaves half open towards the yard.
import { ROOFS } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { under } from '../roof/spec.js';
import { drift } from './yard.js';
import { NG, rnd, uid, trs } from './dims.js';
import { chamfer, lump, prism, woodTint, stoneTint } from '../kit/index.js';

export function buildSideGate(b, M, D) {
  const R = ROOFS.sideE, Y = groundY(R.x, R.z), m = trs(R.x, 0, R.z, 0, R.ry), mul = (...a) => m.clone().multiply(trs(...a)), wx = R.wx[0], T = R.purlinY - .068, W = M.wood; const put = (x0, y0, z0, x1, y1, z1, k, r = .010) => { const s = uid(); b.add(chamfer(x1 - x0, y1 - y0, z1 - z0, { r, seed: s, jitter: .003 }), W, mul((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), { tint: woodTint(k, s, .14) }); };
  for (const s of [-1, 1]) { const x = s * wx; b.add(lump(.40, .26, .40, { round: .16, bump: .03, seed: 8 + s, seg: 6, flat: 1 }), M.stone, mul(x, Y + .03, 0, 0, s * .05), { tint: stoneTint(1.4, 6 + s) }); put(x - .10, Y + .14, -.10, x + .10, T - .15, .10, 1.0, .014); // post on its stone
    { const e = R.wz[0] + .16, c = [[-e, T - .10], [-e + .07, T - .155], [e - .07, T - .155], [e, T - .10], [e, T], [-e, T]]; b.add(prism(c, .125, { plane: 'zy', grain: 'z', r: .006, seed: 7 }), W, mul(x, 0, 0), { tint: woodTint(1.1, uid(), .1) }); } put(x - .06, T - .01, -.075, x + .06, under('sideE', 0) - .17 - .06, .075, 1.0); // arm across, short post under the ridge
    put(x - s * .146 - .050, Y + .12, -.055, x - s * .146 + .050, T - .47, .055, 1.05); }
  put(-wx - .24, T - .47, -.075, wx + .24, T - .30, .075, 1.12); put(-wx + .10, T - .29, -.045, wx - .10, T - .16, .045, .95); put(-wx + .10, Y - .02, -.075, wx - .10, Y + .115, .075, .9); // lintel, board above it, threshold
  for (const e of [-1, 1]) put(-wx - .55, T - .075, e * R.wz[0] - .035, wx + .55, T + .004, e * R.wz[0] + .035, 1.0); // slim timber under either purlin
  const w = wx - .20, h = T - .47 - Y - .135, o = { w: w - .008, h, n: 4, mat: M.dark, k: 1.75, battens: [.13, .5, .87], thick: .032, both: true }; D.plank(mul(-w, Y + .125, -.02, 0, 1.02), { ...o, seed: 5 }); D.plank(mul(w, Y + .125, -.02, 0, -1.28, 0, -1), { ...o, seed: 9 });
  b.add(drift(.46, .13, .035, { seed: 3, over: 0, lump: .8 }), M.snow, mul(-.42, Y + .113, .005)); return { colliders: [[R.x - .14, R.z - wx - .14, R.x + .14, R.z - wx + .14], [R.x - .14, R.z + wx - .14, R.x + .14, R.z + wx + .14]] };
}
