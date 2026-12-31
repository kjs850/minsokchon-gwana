// Stone platform with its flight, long stepping stone and flat stones before the porch, trodden snow on the steps.
import { FLIGHTS, PLATFORMS, LEVEL } from '../core/layout.js';
import { pillow } from '../core/snow.js';
import { X, P, ZF, rnd, uid, trs } from './dims.js';
import { platform, flight, lump, stoneTint, chamfer } from '../kit/index.js';

export const FL = FLIGHTS.find((f) => f.id === 'hall'), PF = PLATFORMS.find((p) => p.id === 'hall');
export const STEP = [{ x: -.575, z: ZF + .52, w: 1.19, d: .44, h: .235 }, { x: .605, z: ZF + .512, w: 1.15, d: .43, h: .228 }]; // two dressed stones end to end
export function buildBase(b, M) {
  platform(b, M, PF, { foot: LEVEL.hall - .06, sides: 'SEW', course: .235, w: .38, lm: 8 }); platform(b, M, { ...PF, z1: PF.z0 + .5 }, { foot: LEVEL.hall - .06, sides: 'N', course: .235, w: .38, lm: 8 });
  flight(b, M, FL);
  // stepping stones: long dressed blocks, hollowed by feet
  for (const s of STEP) { const g = lump(s.w, s.h + .07, s.d, { round: .07, bump: .012, seed: 70 + s.w * 9, seg: 10, flat: 1 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > s.h * .3) p.setY(i, p.getY(i) - .006 * Math.exp(-Math.pow(p.getX(i) / (s.w * .3), 2))); g.computeVertexNormals(); b.add(g, M.stone, trs(s.x, P + s.h / 2 - .035, s.z, 0, (rnd(s.w, 2) - .5) * .02), { tint: stoneTint(1.5, 5 + s.w) }); }
  // snow left lying where nobody treads: ends of the steps, sloped side stones
  const r = (FL.y0 - FL.y1) / FL.n, t = (FL.z1 - FL.z0) / (FL.n - 1); for (let i = 1; i < FL.n; i++) for (const s of [-1, 1]) { const w = .45 + rnd(i, s) * .75 + i * .06, y = FL.y0 - r * i, z = FL.z0 + t * i - t / 2 + .015, id = i * 5 + s; b.add(pillow(w, t - .05, .035 + rnd(id) * .03, { seed: id + 20, over: 0, lump: .6 }), M.snow, trs(s * (FL.x1 - w / 2 - .01), y + .002, z, 0, (rnd(id, 3) - .5) * .05)); }
  { const L = Math.hypot(FL.z1 - FL.z0 + .18, FL.y0 - FL.y1 - .14), a = Math.atan2(FL.y0 - FL.y1 - .14, FL.z1 - FL.z0 + .18); for (const s of [-1, 1]) b.add(pillow(FL.side - .05, L - .06, .055, { seed: 60 + s, over: -.005, lump: .5 }), M.snow, trs(s * (FL.x1 + FL.side / 2), (FL.y0 + .02 + FL.y1 + .16) / 2 + .004, (FL.z0 + .06 + FL.z1 + .24) / 2, a, 0)); }
}
/** World rectangles that stop the visitor: platform edges, side stones, porch with columns and stepping stones. */
export const baseColliders = () => { const e = .10, s0 = FL.x0 - FL.side, s1 = FL.x1 + FL.side; return [[PF.x0, PF.z1, s0, PF.z1 + e], [s1, PF.z1, PF.x1, PF.z1 + e], [PF.x0 - e, PF.z0, PF.x0, PF.z1 + e], [PF.x1, PF.z0, PF.x1 + e, PF.z1 + e], [s0, PF.z1, FL.x0, FL.z1 + .24], [FL.x1, PF.z1, s1, FL.z1 + .24], [X[0] - .3, PF.z0, X[7] + .3, ZF + .20], ...STEP.map((s) => [s.x - s.w / 2, ZF, s.x + s.w / 2, s.z + s.d / 2])]; };
