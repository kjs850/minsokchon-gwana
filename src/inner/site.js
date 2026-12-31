// Platforms, kerbs, retaining walls below the rows, the flight in front of the gate and the little board over the kerb towards the hall yard.
import * as THREE from 'three/webgpu';
import { INNER, INROW, BANK, FLIGHTS, LEVEL, PLATFORMS } from '../core/layout.js';
import { kerb, flight, chamfer, sheet, paint, lump, trs, rnd, ss, cl, stoneTint, uid, blockFace } from '../kit/index.js';

const P = Object.fromEntries(PLATFORMS.map((p) => [p.id, p])), Y = INNER.y, ZL = BANK.wall.z;
/** trodden lime earth, paler where people walk, darker along walls and drip lines */
function floor(b, M, x0, x1, z0, z1, { walls = [], lm = 9, y = Y } = {}) {
  const g = sheet({ x0, x1, y0: 0, y1: z1 - z0, step: .45 }); g.applyMatrix4(trs(0, y - .012, z1, -Math.PI / 2));
  paint(g, (x, yy, z) => { let k = 1.72 + .30 * (rnd(Math.round(x * 1.7), Math.round(z * 1.7)) - .5) + .16 * Math.sin(x * 1.3 + z * .7); for (const [ax, v] of walls) k -= .42 * Math.exp(-Math.abs((ax === 'x' ? x : z) - v) / .28); return [k * 1.02, k * .985, k * .92]; }); b.add(g, M.earth, null, { lm });
}
export function buildSite(bG, bL, bR, M) {
  // ---- floors
  floor(bG, M, P.inner.x0, P.inner.x1, P.inner.z0, P.inner.z1, { walls: [['x', P.inner.x0], ['x', P.inner.x1]] });
  floor(bL, M, P.inL.x0, P.inL.x1, -22.45, INROW.zB + .1, { walls: [['z', INROW.zB]] }); floor(bL, M, INROW.wingL.x1 - .1, P.wingL.x1, P.wingL.z0, -22.45, { walls: [['x', INROW.wingL.x1]] }); floor(bL, M, P.wingL.x0, INROW.wingL.x1 - .1, P.wingL.z0, INROW.wingL.z0 + .1, { walls: [['z', INROW.wingL.z0]], lm: 6 }); floor(bL, M, P.wingL.x0, INROW.wingL.x0 + .75, INROW.wingL.z0, -15.95, { walls: [], lm: 3 });
  floor(bR, M, P.inR.x0, P.wingR.x0, -22.45, INROW.zB + .1, { walls: [['z', INROW.zB]] }); floor(bR, M, P.wingR.x0, INROW.wingR.x0 + 1.05, P.wingR.z0, INROW.zB + 1.05, { walls: [['x', INROW.wingR.x0]] }); floor(bR, M, INROW.wingR.x0 + 1.05, P.wingR.x1, P.wingR.z0, INROW.wingR.z0 + .1, { walls: [['z', INROW.wingR.z0]], lm: 6 }); floor(bR, M, INROW.wingR.x1 - .25, P.wingR.x1, INROW.wingR.z0, -15.95, { walls: [], lm: 3 });
  floor(bR, M, 6.2, P.wingR.x0, INROW.zB + .1, INROW.zB + 1.05, { walls: [['z', INROW.zB + 1.05]] }); // below the porch
  // ---- low kerb round the hall yard (about 15 cm above the earth)
  const K = (b, a, c, inward, o = {}) => kerb(b, M, a, c, { y: Y, h: .34, w: .34, inward, len: 1.55, k: .98, ...o }), kz = P.inner.z0;
  K(bG, [P.inner.x1, kz], [P.inner.x0, kz], [0, 1]); K(bL, [P.inner.x0, kz], [P.wingL.x1 - .0, kz], [0, 1]); K(bR, [P.wingR.x0, kz], [P.inR.x0, kz], [0, 1]);
  K(bL, [P.wingL.x1, kz + .34], [P.wingL.x1, P.wingL.z0], [-1, 0]); K(bL, [P.wingL.x1 - .34, P.wingL.z0], [P.wingL.x0, P.wingL.z0], [0, 1]); K(bL, [P.wingL.x0, P.wingL.z0 + .34], [P.wingL.x0, ZL - .5], [1, 0], { mat: M.graniteSnow });
  K(bR, [P.wingR.x0, P.wingR.z0], [P.wingR.x0, kz + .34], [1, 0]); K(bR, [P.wingR.x1, P.wingR.z0], [P.wingR.x0 + .34, P.wingR.z0], [0, 1]); K(bR, [P.wingR.x1, ZL - .5], [P.wingR.x1, P.wingR.z0 + .34], [-1, 0]);
  // ---- retaining wall: two courses of long dressed slabs; ledge between it and the row
  for (const [b, x0, x1, s] of [[bL, P.inL.x0, -INNER.x[3] - .2, -1], [bR, INNER.x[3] + .2, P.inR.x1, 1]]) { const H = [.47, .49, .52]; let y = Y; H.forEach((h, i) => { kerb(b, M, [x0, ZL + i * .006], [x1, ZL + i * .006], { y, h: h - .005, w: i ? .30 : .52, inward: [0, -1], len: i === 1 ? 1.55 : 1.30, mat: i ? M.stone : M.graniteSnow, k: i ? 1.42 : 1.06 }); const e = s < 0 ? x0 : x1; kerb(b, M, s < 0 ? [e, ZL - .52] : [e, ZL], s < 0 ? [e, ZL] : [e, ZL - .52], { y, h: h - .005, w: .30, inward: [-s, 0], len: 1, mat: M.stone, k: 1.4 }); y -= h; });
    kerb(b, M, s < 0 ? [x0, -18.6] : [x1, ZL - .52], s < 0 ? [x0, ZL - .52] : [x1, -18.6], { y: Y - .34, h: 1.0, w: .28, inward: [-s, 0], len: 1.2, mat: M.stone, k: 1.35 }); // the earth falls away beside the end of the row
    floor(b, M, x0 + .02, x1 - .02, -16.85, ZL - .5, { walls: [['z', INROW.zF + .16]], lm: 5, y: Y + .004 }); }
  // ---- the flight and the board
  flight(bG, M, FLIGHTS.find((f) => f.id === 'inner'));
  { const L = 1.12, a = Math.atan2(.17, L), z = kz - .02; bG.add(chamfer(.60, .045, L, { r: .006, seed: 41, grain: 'z', jitter: .003 }), M.paleSnow, trs(.02, Y - .055, z - L / 2 * Math.cos(a) + .04, -a, .012), { tint: [.78, .80, .80] }); for (const s of [-1, 1]) bG.add(chamfer(.05, .03, L - .06, { r: .004, seed: 43 + s }), M.pale, trs(.02 + s * .22, Y - .092, z - L / 2 + .02, -a), { tint: [.6, .58, .54] }); }
}
