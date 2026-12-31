// Wall helper shared by all buildings: rails, posts, plaster fields, frames, field stone wainscot.
import { trs, mix, rnd, ss, beamBox, lump, sheet, woodTint, uid, cl } from './kit.js';

/** Local frame of a wall line: x along the wall (left to right seen from its outside), y up, z outwards. World coordinates go in. */
export class Wall {
  constructor(b, M, dir, at, int = false) { this.b = b; this.M = M; this.int = int; this.ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[dir]; this.m = dir[1] === 'z' ? trs(0, 0, at, 0, this.ry) : trs(at, 0, 0, 0, this.ry); this.s = { '+z': 1, '-z': -1, '+x': -1, '-x': 1 }[dir]; this.wood = int ? M.woodI : M.wood; this.pl = int ? M.plasterI : M.plaster; }
  /** matrix at world coordinate p along the wall, height y, outward offset t */
  at(p, y, t = 0, ry = 0, sx = 1, rz = 0) { return this.atL(p * this.s, y, t, ry, sx, rz); }
  /** same, but with the local coordinate along the wall */
  atL(l, y, t = 0, ry = 0, sx = 1, rz = 0) { return this.m.clone().multiply(trs(l, y, t, 0, ry, rz, sx, 1, 1)); }
  add(g, mat, m, o) { this.b.add(g, mat, m ? this.m.clone().multiply(m) : this.m, o); }
  rail(p, q, y0, y1, { th = .07, off = -.004, k = 1.2, mat = this.wood, seed = uid(), wane = .005 } = {}) { const a = Math.min(p * this.s, q * this.s), c = Math.max(p * this.s, q * this.s); this.add(beamBox(a, y0, off, c, y1, off + th, { r: .007, seed: seed % 997, wane }), mat, null, { tint: woodTint(k, seed) }); }
  post(p, w, y0, y1, o = {}) { this.rail(p - w / 2, p + w / 2, y0, y1, o); }
  panel(p, q, y0, y1, { mat = this.pl, off = .040, stain = null, step = .13, lm = 11, breaks = [], tone = 1 } = {}) { const a = Math.min(p * this.s, q * this.s), c = Math.max(p * this.s, q * this.s), f = (y) => (typeof y === 'function' ? (x) => y(x * this.s) : y); this.add(sheet({ x0: a, x1: c, y0: f(y0), y1: f(y1), z: off, step, breaks: breaks.map((v) => v * this.s), stain, tone }), mat, null, { lm }); }
  frame(p, w, y0, h, { j = .055, th = .085, k = 1.3, mat = this.wood, sill = true } = {}) { for (const s of [-1, 1]) this.post(p + s * (w / 2 + j / 2), j, y0 - (sill ? j : 0), y0 + h + j, { th, k, mat }); this.rail(p - w / 2, p + w / 2, y0 + h, y0 + h + j, { th: th - .004, k, mat }); if (sill) this.rail(p - w / 2 - .06, p + w / 2 + .06, y0 - j, y0, { th: th + .012, k, mat }); }
}
/** stains: clean lime with scuffs at the foot (mud), runs under the rails (damp) and optional soot from the top */
export const foot = (h0, k = .8, top = 0, soot = 0) => (x, y, h) => [k * Math.pow(cl(1 - h / h0), 1.4), top ? .75 * ss(top - .45, top, y) + .25 : .22 + .5 * cl(1 - h / (h0 * 1.6)), soot ? soot * ss(top - .9, top, y) : 0];

/** Hwabangbyeok: thick wainscot of clay with rows of field stones, a sloping clay shoulder on top. */
export function wainscot(W, p, q, y0, y1, t = .125, seed = 1, k = 1) {
  const { b, M } = W; const lo = Math.min(p * W.s, q * W.s), hi = Math.max(p * W.s, q * W.s); W.panel(p, q, y0, y1, { mat: M.clay, off: t, stain: foot(.55, .95), step: .16, lm: 9 });
  for (const [e, s] of [[lo, -1], [hi, 1]]) W.add(sheet({ x0: 0, x1: t, y0, y1, step: .2, stain: foot(.55, .95) }), M.clay, trs(e, 0, s > 0 ? t : 0, 0, s * Math.PI / 2), { lm: 6 });
  W.add(sheet({ x0: lo, x1: hi, y0: 0, y1: Math.hypot(t - .03, .05), step: .3 }), M.clay, trs(0, y1, t, -Math.atan2(t - .03, .05)), { lm: 6 });
  const L = hi - lo, H = y1 - y0 - .03, S = []; let y = 0, r = 0; while (y < H - .05) { let rh = .115 + rnd(seed, r, 1) * .085; if (H - y - rh < .09) rh = H - y; let x = rnd(seed, r) * -.08, i = 0; while (x < L) { const big = rnd(seed + r, i, 9) < .16 && y + rh * 1.5 < H, w = .10 + rnd(seed + r, i, 1) * .21; S.push([x + w / 2, y + rh / 2, w, rh, r * 40 + i, big]); x += w + .010; i++; } y += rh; r++; }
  for (const [cx, cy, w, rh, id] of S) { const s = seed * 91 + id, x0 = Math.max(.012, cx - w / 2), x1 = Math.min(L - .012, cx + w / 2), W2 = x1 - x0; if (W2 < .05) continue; const h = rh * (.84 + rnd(s, 2) * .20), v = (.62 + rnd(s, 3) * .62) * k, c = rnd(s, 4); W.add(lump(W2, h, .11, { round: .42 + rnd(s, 9) * .3, bump: .085, seed: s, seg: 4 }), M.stone, trs(lo + (x0 + x1) / 2, y0 + .012 + cy + (rnd(s, 5) - .5) * .018, t - .020 + rnd(s, 6) * .014, 0, 0, (rnd(s, 8) - .5) * .20), { tint: [v * mix(.92, 1.22, c), v * mix(.94, 1.02, c), v * mix(.96, .78, c)], userData: { gi: false } }); }
}

