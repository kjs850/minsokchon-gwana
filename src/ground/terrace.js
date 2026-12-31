// Stone terraces under the tree belt down to the lower yard in the west (view 20923): rows of big field stones along the contour lines.
import { sst } from '../core/terrain.js';
export const LEVELS = [.10, .30, .50, .70, .89]; const RISE = .20;
const fall = (x, z) => sst(-28.5, -43.5, x) * sst(22, 32, z) * (z < 76 ? 1 : sst(82, 76, z));
/** x of row k at z, or null where the slope runs out */
export function rowX(k, z) { const w = LEVELS[k]; if (fall(-43.5, z) <= w + .02) return null; let a = -28.5, b = -43.5; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (fall(m, z) < w) a = m; else b = m; } return (a + b) / 2; }
/** how much a tread stands above the plain slope; never below it, so that trees set on groundY keep their feet in the earth */
export function terrace(x, z) { if (x > -29 || x < -44 || z < 23 || z > 82) return 0; const w = fall(x, z); if (w > .985) return 0; if (w < LEVELS[0]) return RISE * .7 * sst(0, LEVELS[0], w); let k = 0; while (k < LEVELS.length - 1 && w >= LEVELS[k + 1]) k++; const n = LEVELS[k + 1]; return n ? RISE * Math.pow((w - LEVELS[k]) / (n - LEVELS[k]), 1.3) : 0; }
