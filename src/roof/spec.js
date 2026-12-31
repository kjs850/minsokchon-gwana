// Numbers derived from ROOFS that other modules may ask for (no three.js in here).
import { ROOFS } from '../core/layout.js';
export const TIP_IN = .19, TIP_DOWN = .14, OVER = .17;                      // rafter end: inside the tile edge, below it; rafter centre line above the purlin centre
/** Rafter geometry of one roof. y(w) = centre line of the rafters at plan distance w from the ridge line, r = their radius, k = slope, wm = distance of the middle purlins. */
export function rafters(id) {
  const R = ROOFS[id], big = R.hz > 3.9, r = R.double ? .070 : big ? .060 : R.hz < 1.5 ? .038 : .050, wz = R.wz[0], y0 = R.purlinY + OVER, inn = R.double ? .85 : TIP_IN, down = R.double ? .09 : TIP_DOWN;
  const w1 = R.hz - inn, y1 = R.eaveY - down, k = (y0 - y1) / (w1 - wz); return { r, k, wm: wz * .5, w1, y1, y: (w) => y1 + (w1 - Math.abs(w)) * k, pr: big ? .13 : R.hz < 1.5 ? .07 : .105 };
}
/** Height of the rafter centre line at distance w from the ridge line (mid-span). Middle and ridge purlin centres lie OVER below it. */
export const under = (id, w) => rafters(id).y(w);
