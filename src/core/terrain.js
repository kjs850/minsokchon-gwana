// Ground height shared by every module: designed levels on the site, real elevation data beyond it.
import { LEVEL, ARENA, STAGE, BEDS, BANK, PLATFORMS, FLIGHTS, RAMP, PLACE } from './layout.js';
import { DEM } from './hilldata.js';
export const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t, wob = (x, z) => Math.sin(x * .11 + z * .07) * .5 + Math.sin(x * .047 - z * .13 + 1.7) * .5;
const D = (() => { const s = atob(DEM.b64), a = new Int16Array(s.length / 2); for (let i = 0; i < a.length; i++) { a[i] = s.charCodeAt(i * 2) | (s.charCodeAt(i * 2 + 1) << 8); } return a; })();
/** Real elevation relative to the gate, smooth (cubic), valid to about 900 m. */
export function demY(x, z) {
  const n = DEM.n, u = Math.max(1, Math.min(n - 3.001, (x + DEM.half) / DEM.step)), v = Math.max(1, Math.min(n - 3.001, (z + DEM.half) / DEM.step)), i = u | 0, j = v | 0, a = u - i, b = v - j;
  const w = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], X = w(a), Y = w(b); let s = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += D[(j - 1 + q) * n + i - 1 + p] * X[p] * Y[q]; return s * .1;
}
/** Front yard: level before the gate, then falling about 85 cm to the performance ground. */
export const yardY = (z) => { const t = Math.max(0, Math.min(1, (z - 3) / 41)); return LEVEL.arena * (.55 * t + .45 * t * t * (3 - 2 * t)); };
/** Seats of the performance ground: height of the stone at radius r from its centre. */
export function seatY(r) { const A = ARENA; if (r <= A.r0) return A.floor; if (r >= A.r1) return A.rim; const k = Math.floor((r - A.r0) / (A.r1 - A.r0) * A.n) + 1; return A.floor + (A.rim - A.floor) * k / A.n; }
const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Earth height in metres, without platforms, steps, seats and snow. */
export function groundY(x, z) {
  // --- the site
  let y = yardY(z); if (z > 66) y -= (z - 66) * .03 * sst(66, 74, z);
  const inX = sst(-39.5, -37.5, x) * sst(20.6, 18.6, x);                                                   // the office quarter
  y = mix(y, LEVEL.mid, sst(1.0, -2.6, z) * inX);
  const hx = sst(-39.5, -36, x) * sst(17.5, 15.2, x); y = mix(y, LEVEL.hall, sst(-16.4, -18.2, z) * hx);
  for (const s of [BANK.L, BANK.R]) if (x > s[0] - .4 && x < s[1] + .4 && z > BANK.z0 - .2 && z < BANK.z1 + .6) y = Math.max(y, mix(LEVEL.mid, BANK.y, sst(BANK.z1 + .35, BANK.z0 + .5, z + .12 * Math.sin(x * 2.1)) * sst(s[0] - .4, s[0] + .5, x) * sst(s[1] + .4, s[1] - .3, x)));
  for (const b of BEDS) if (inRect(b, x, z)) y = b.y;
  { const d = Math.hypot(x - ARENA.x, z - ARENA.z), a = Math.abs(Math.atan2(x - ARENA.x, z - ARENA.z)); if (d < ARENA.r1 + .5) y = a < ARENA.gap && z > STAGE.z1 - .1 ? y : mix(ARENA.floor, y, sst(ARENA.r0 + .1, ARENA.r1 - .1, d)); }
  if (x > STAGE.x - STAGE.w / 2 - .3 && x < STAGE.x + STAGE.w / 2 + .3 && z > STAGE.z0 - .2 && z < STAGE.z1 + .6) y = Math.min(y, STAGE.y - .10);   // earth stays below the deck of the stage
  { const w = sst(-28.5, -43.5, x) * sst(22, 32, z); y = mix(y, LEVEL.west, w); }                          // lower play yard in the west
  { const e = sst(13.5, 21, x) * sst(-2, 10, z); y = mix(y, mix(-1.05, -1.6, sst(24, 40, z)), e); }        // fields, stable and riding ground in the east
  // --- beyond it: the real hill behind the hall and the lower village around
  const out = Math.max(sst(-46, -110, x), sst(48, 110, x), sst(98, 170, z)), up = sst(-50.6, -66, z + Math.max(0, Math.abs(x) - 24) * .25 + wob(x, z) * 1.2);
  const dem = demY(x, z) + (Math.hypot(x, z) > 60 ? wob(x * 1.7 + 9, z * 1.7) * .9 : 0); y = mix(y, dem, Math.max(out, up));
  if (z < -10 && x > 17) y = mix(y, dem * .8, sst(19.8, 34, x) * sst(-10, -34, z) * (1 - up)); return y;
}
/** Unit normal of the bare ground. */
export function groundN(x, z, e = .15) { const gx = (groundY(x + e, z) - groundY(x - e, z)) / (2 * e), gz = (groundY(x, z + e) - groundY(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz); return [-gx * l, l, -gz * l]; }

/** Where the feet are: earth, platforms, steps, ramp, seats, stage. */
export function walkY(x, z) {
  let y = groundY(x, z); for (const p of PLATFORMS) if (inRect(p, x, z)) y = Math.max(y, p.y);
  for (const f of FLIGHTS) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 + .02) { const k = Math.min(f.n - 1, Math.floor((z - f.z0) / (f.z1 - f.z0) * (f.n - 1))); y = Math.max(y, f.y0 - (f.y0 - f.y1) * (k + 1) / f.n); }
  if (z >= RAMP.z0 && z <= RAMP.z1 && x >= RAMP.x0 && x <= RAMP.landing) y = Math.max(y, mix(0, RAMP.y, Math.min(1, (x - RAMP.x0) / (RAMP.x1 - RAMP.x0)))); if (x >= RAMP.x1 && x <= RAMP.landing && z > 1.35 && z <= RAMP.z0) y = Math.max(y, RAMP.y);
  const dx = x - ARENA.x, dz = z - ARENA.z, d = Math.hypot(dx, dz), a = Math.abs(Math.atan2(dx, dz)); if (d < ARENA.r1 && (a >= ARENA.gap || d < ARENA.r0)) y = seatY(d);
  if (x > STAGE.x - STAGE.w / 2 && x < STAGE.x + STAGE.w / 2 && z > STAGE.z0 && z < STAGE.z1) y = STAGE.y;
  for (const s of STAGE.steps) if (Math.abs(x - STAGE.x - s) < .5 && z <= STAGE.z0 && z > STAGE.z0 - .56) y = Math.max(y, STAGE.y - .2 * (1 + Math.floor((STAGE.z0 - z) / .28))); return y;
}
