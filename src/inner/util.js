// Wall pieces the inner rows, wings and gate have in common. Everything takes a kit Wall `w` (its batch decides where the geometry goes).
import { Wall, foot, trs, mix, rnd, cl, ss, chamfer, beamBox, sheet, prism, rope, woodTint, stoneTint, uid, bars, MASONRY } from '../kit/index.js';
import { Batch } from '../core/batch.js';
export const NG = { gi: false };
/**
 * Batch that keeps the number of draw calls low: small stuff (iron, straw, papers ...) goes to one shared batch, every material gets at most two
 * lightmap densities. Timber is toned down here for the whole module.
 */
const SHARED = new Set(['iron', 'straw', 'pale-wood', 'matte', 'satin', 'cloth', 'inner-paper', 'hanji', 'soot-wood', 'basket']), LM = { 'plaster-ochre': (v) => (v > 5 ? 8 : 4), 'platform-earth': () => 8, 'block-wall': () => 8, plaster: () => 8, lime: () => 6, clay: () => 8 }, TIMBER = { wood: [.98, .95, .90], "door-wood": [1.05, 1.0, .95] };
export class Part extends Batch {
  constructor(name, shared = null) { super(name); this.shared = shared; }
  add(g, mt, m, o = {}) {
    const n = mt.name; if (this.shared && SHARED.has(n)) return this.shared.add(g, mt, m, o), this; const q = { ...o }; if (q.lm && LM[n]) q.lm = LM[n](q.lm); if (SHARED.has(n) && !q.lm) { if (!mt.emissiveMap && !['cloth', 'straw'].includes(n)) q.userData = NG; else delete q.userData; }
    const t = TIMBER[n]; if (t) { const c = q.tint || [1, 1, 1]; q.tint = c.map((v, i) => v * t[i]); if (!this.shared) delete q.userData; } return super.add(g, mt, m, q);
  }
}
export const wall = (b, M, dir, at) => new Wall(b, M, dir, at);

/** Plaster on a wall with holes: list of [p, q, y0, y1] in world coordinates. The rest is cut into plain rectangles. */
export function holed(w, p, q, y0, y1, holes = [], o = {}) {
  const H = holes.map(([a, b, c, d]) => [Math.min(a, b), Math.max(a, b), c, d]).sort((a, b) => a[0] - b[0]); let x = Math.min(p, q); const end = Math.max(p, q), put = (a, b, c, d) => { if (b - a > .012 && d - c > .012) w.panel(a, b, c, d, o); };
  for (const [a, b, c, d] of H) { put(x, a, y0, y1); put(Math.max(a, x), b, y0, c); put(Math.max(a, x), b, d, y1); x = Math.max(x, b); } put(x, end, y0, y1);
}

/** Beams between column heads and purlin: tie beam, bearing blocks, long bracket plate. xs = joints along the wall, y0 = underside of the tie beam, y1 = underside of the purlin. fill = plaster behind the blocks. */
export function eaveBeams(w, xs, y0, y1, { th = .15, hb = .21, hs = .095, pitch = .47, k = 1.02, fill = true, ext = [0, 0], skip = null } = {}) {
  const ys = y0 + hb, yj = ys + hs; const hj = Math.min(.20, y1 - yj);
  for (let i = 0; i < xs.length - 1; i++) { const dr = Math.sign(xs[1] - xs[0]), a = xs[i] - dr * (i === 0 ? ext[0] : 0), c = xs[i + 1] + dr * (i === xs.length - 2 ? ext[1] : 0); w.rail(a, c, y0, ys, { th, off: -th / 2, k }); w.rail(a, c, yj, yj + hj, { th: th * .78, off: -th * .39, k: k * .95 }); if (y1 - yj - hj > .02) w.rail(a, c, yj + hj - .004, y1, { th: th * 1.05, off: -th * .525, k: k * 1.02 });
    const n = Math.max(1, Math.round(Math.abs(c - a) / pitch)); for (let j = 0; j < n; j++) { const x = a + (c - a) * (j + .5) / n; if (skip && skip(x)) continue; soro(w, x, ys, hs, th * .92, k); }
    if (fill) for (const s of [1, -1]) w.add(sheet({ x0: Math.min(a * w.s, c * w.s), x1: Math.max(a * w.s, c * w.s), y0: ys - .004, y1: yj + .004, z: s * .022, step: 1, flip: s < 0, stain: () => [.15, .5, .45] }), w.M.ochre, null, { lm: 6 }); }
}
/** Bearing block (soro): square on top, drawn in below. */
export function soro(w, p, y, h, d, k = 1, s = 1) { const a = .072 * s, c = .046 * s; w.add(prism([[-c, 0], [c, 0], [a, h * .5], [a, h + .004], [-a, h + .004], [-a, h * .5]], d, { plane: 'xy', r: .004, grain: 'x', seed: uid() }), w.wood, trs(p * w.s, y, 0), { tint: woodTint(k * 1.12, uid(), .16) }); }

/** Masonry of the kit in any scale. up = courses counted from the top of the pattern (thin bricks) instead of from its foot. */
export function masonry(w, p, q, y0, y1, { off = .16, scale = 1, top = false, kind = 'wall', cap = 0, ends = [], stain = null, lm = 8, shift = 0 } = {}) {
  const M = w.M, mt = kind === 'dam' ? M.dam : M.block, H = MASONRY[kind].h, a = Math.min(p * w.s, q * w.s), c = Math.max(p * w.s, q * w.s), h = y1 - y0, st = stain || ((x, y, t) => [.6 * Math.pow(cl(1 - t / .3), 1.5), .25 + .45 * cl(1 - t / .6), 0]);
  const fit = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / scale + shift, top ? H - .012 - (h - uv.getY(i)) / scale : uv.getY(i) / scale); return g; };
  w.add(fit(sheet({ x0: a, x1: c, y0: 0, y1: h, step: .24, stain: st })), mt, trs(0, y0, off), { lm });
  for (const e of ends) { const s = e * w.s, l = s > 0 ? c : a; w.add(fit(sheet({ x0: 0, x1: off, y0: 0, y1: h, step: .24, stain: st })), mt, trs(l, y0, s > 0 ? off : 0, 0, s * Math.PI / 2), { lm }); }
  if (cap) w.add(sheet({ x0: a, x1: c, y0: 0, y1: Math.hypot(off - cap, .05), step: .6 }), M.lime, trs(0, y1, off, -Math.atan2(off - cap, .05)), { lm: 6 }); // sloping lime shoulder up to the timber (cap = where the timber face is)
}

/** Plank leaf folded back or ajar. hinge = world coordinate of the hinge, dir = +1/-1 direction of the free edge in world coordinates when closed, open = angle in radians (PI = flat against the wall outside). */
export function hung(w, hinge, y, t, dir, open) { const s = dir * w.s; return w.atL(hinge * w.s, y, t, s > 0 ? -open : open, s); }

/** Lattice window: timber frame round a real opening, two leaves of fine bars. c = middle, sill y, w0 x h opening. */
export function latticeWindow(w, c, y, w0, h, { t = .03, leaves = 2, k = 1.0 } = {}) {
  const { b, M } = w, j = .075, fr = (p, q, a, d, th, o = {}) => w.rail(p, q, a, d, { th, off: t - .055, k: k * 1.05, ...o }); fr(c - w0 / 2 - j, c - w0 / 2, y - .02, y + h + .02, .12); fr(c + w0 / 2, c + w0 / 2 + j, y - .02, y + h + .02, .12); fr(c - w0 / 2 - .01, c + w0 / 2 + .01, y - .036, y + .004, .10);
  const lw = w0 / leaves; for (let i = 0; i < leaves; i++) { const x0 = c * w.s - w0 / 2 + lw * i + .002, x1 = x0 + lw - .004, st = .042, L = [], z = t; for (const x of [x0 + st / 2, x1 - st / 2]) L.push([x, y + h / 2, z, st, h - .008, .036]); for (const a of [y + st / 2 + .004, y + h - st / 2 - .004]) L.push([(x0 + x1) / 2, a, z, x1 - x0 - 2 * st, st, .034]);
    const n = Math.round((x1 - x0 - 2 * st) / .044), W = x1 - x0 - 2 * st; for (let k2 = 1; k2 < n; k2++) L.push([x0 + st + W * k2 / n + (rnd(k2, c, i) - .5) * .003, y + h / 2, z, .013, h - 2 * st, .017]); for (const [a0, m] of [[y + st, 3], [y + h - st, -3]]) for (let q = 1; q <= 3; q++) L.push([(x0 + x1) / 2, a0 + Math.sign(m) * q * .040, z + .002, W, .013, .017]);
    b.add(bars(L, { back: true, seed: uid() }), M.dark, w.m, { tint: woodTint(k * 1.5, uid(), .1), userData: NG }); }
}
/** Thin white cord across an opening, sagging. */
export function cord(b, M, a, c, sag = .16, r = .0045, tint = [.66, .64, .58]) { const P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([mix(a[0], c[0], t), mix(a[1], c[1], t) - sag * 4 * t * (1 - t), mix(a[2], c[2], t)]); } b.add(rope(P, r, { sides: 5, seg: 14, seed: uid() }), M.matte, null, { tint, userData: NG }); }
export { foot, trs, mix, rnd, cl, ss, chamfer, beamBox, sheet, prism, rope, woodTint, stoneTint, uid, bars };
