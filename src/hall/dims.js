// Heights and lines of the main hall (Dongheon), derived from core/layout.js, plus a few helpers shared by the files of this folder.
import { DONG, HALL, ROOFS } from '../core/layout.js';
import { under } from '../roof/spec.js';
import { chamfer, beamBox, woodTint, uid, rnd, trs } from '../kit/index.js';

export const X = DONG.x, F = DONG.floorY, P = DONG.y, ZF = DONG.zF, ZI = DONG.zI, ZB = DONG.zB, RZ = ROOFS.hall.z, PUR = ROOFS.hall.purlinY;
export const COL = { r: .150, drum: .30, drumH: .215, inner: .108 };                       // front column radius, granite drum, half width of the square inner columns
export const TIE = { y0: 5.15, y1: 5.385 };                                                // plain tie beam between the front columns
export const BAND = { y0: 5.385, y1: 5.70 };                                               // carved board on top of it
export const PLATE = { y0: 5.70, y1: 5.765 };                                              // thin cap; flower boards stand on it
export const BLOCK = { y0: 6.225, y1: 6.325 }, JANG = { y0: 6.325, y1: PUR - .115 };       // bearing blocks and the slim timber under the purlin
export const LINTEL = { y0: 4.955, y1: 5.075 }, HEAD = { y0: 5.47, y1: 5.60 };             // inner line: door lintel, rail above the transom
export const ZP = -46.95;                                                                  // lit paper partition that closes the back of the middle room
export const MID = { x0: HALL.x0, x1: HALL.x1 };
export const NG = { gi: false };
/** Underside of the roof (rafter centre line) above a point of the plan. The hips at both ends start outside the gable planes. */
export function roofY(x, z) { const main = under('hall', z - RZ), e = Math.abs(x); return e < ROOFS.hall.gx ? main : Math.min(main, under('hall', ROOFS.hall.wz[0] - (ROOFS.hall.wx[0] - e))); }
/** timber from corner to corner with its own tint */
export function bm(b, m, x0, y0, z0, x1, y1, z1, k = 1.2, o = {}) { const s = uid(); b.add(beamBox(x0, y0, z0, x1, y1, z1, { seed: s % 997, ...o }), m, null, { tint: woodTint(k, s, o.spread ?? .16), ...(o.opts || {}) }); }
/** chamfered block, centre + size */
export function blk(b, m, x, y, z, w, h, d, k = 1.2, o = {}) { const s = uid(); b.add(chamfer(w, h, d, { r: o.r ?? .006, seed: s, grain: o.grain }), m, trs(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0), { tint: o.tint || woodTint(k, s, .16), userData: o.ng ? NG : undefined }); }
export { rnd, uid, trs };
