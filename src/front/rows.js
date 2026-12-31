// Outer walls of the long rows: stone foot, brick and block masonry, timber sill, window band under the eave.
import { ROW } from '../core/layout.js';
import { rnd, uid, blockFace, kerb, grille, foot, chamfer, beamBox } from '../kit/index.js';
import { T } from './gate.js';

/** Post lines measured in the views (first bay beside the gate is short). */
export const LX = [-4.62, -6.95, ...Array.from({ length: 13 }, (_, i) => -6.95 - (i + 1) * (28.90 / 12)).slice(0, 12)];   // ... -35.85
export const RX = [4.62, ...Array.from({ length: 6 }, (_, i) => 6.71 + i * 2.208)];                                      // ... 17.75; the window band runs on over the outer pillars up to the end of the balcony
const ZW = 1.20, FACE = .13, YS = ROW.wallTop, Y1 = YS + .12, Y2 = 3.10, Y3 = ROW.colTop;                                 // wall line, wall face, sill, top of the sill, lintel

function base({ b, M, W, E }, x0, x1, xs) {
  const w = W('+z', ZW), m = [x0]; let x = x0; while (x1 - x > 12) { x += 9; m.push(x); } m.push(x1); // long walls in pieces: smaller charts, better culling
  for (let i = 0; i < m.length - 1; i++) blockFace(w, m[i], m[i + 1], ROW.y - .035, YS, { off: FACE, cap: 0, lm: Math.abs(m[i]) < 15 ? 9 : 5 });
  kerb(b, M, [x0, ROW.zF + .012], [x1, ROW.zF + .012], { y: ROW.y, h: .26, w: .26, inward: [0, -1], len: 1.7, mat: M.graniteSnow });
  for (let i = 0; i < xs.length - 1; i++) { const [a, c] = [xs[i], xs[i + 1]].sort((p, q) => p - q); w.rail(a, c, YS, Y1, { off: -.12, th: .262, k: 1.0 }); w.rail(a, c, Y2, Y3, { off: -.08, th: .20, k: 1.0 }); w.rail(a, c, Y3 - .012, Y3 + .075, { off: .045, th: .070, k: .9 }); } // last piece: thin timber under the round purlin, closes the slit of sky
  { const s = Math.sign(xs[1]), a = [s * 4.765, s * 4.808].sort((p, q) => p - q); b.add(beamBox(a[0], ROW.y - .035, 1.02, a[1], YS, 1.342, { r: .008, wane: .005 }), M.wood, null, { tint: T(1.0) }); W('+z', .80).panel(s * 4.62, s * 5.10, ROW.y - .02, 3.02, { mat: E.ochre, off: 0, stain: foot(.5, .5, 3.02) }); } // thin post at the end of the masonry, plaster behind it closing the joint to the outer pillar
  for (const p of xs) if (Math.abs(p) > 5.2) w.post(p, .185, YS - .004, Y3 + .02, { off: -.13, th: .285, k: 1.1 }); return w;
}

/** Left row: vertical bars, every bay in two halves; planks slid behind the bars close most of the halves. */
export function rowLeft(K) {
  const { b, M, E, W } = K, w = base(K, ROW.L.x0, ROW.L.x1, LX), h = Y2 - Y1;
  for (let i = 0; i < LX.length - 1; i++) {
    const hi = LX[i] - (i ? .093 : .02), lo = LX[i + 1] + .093, mid = (hi + lo) / 2, far = i > 8; for (const [s, a, c] of [[0, lo, mid - .02], [1, mid + .02, hi]]) {
      const cx = (a + c) / 2, L = c - a, open = s === 1 ? (i < 6 ? .72 : rnd(i, 5) < .6 ? .6 : 0) : 0; const nb = Math.round(L / (s ? .083 : .098)); grille(w, cx, Y1 + .04, L - .07, h - .04, { pitch: (L - .07) / nb, bar: .034, d: .036, off: .045, k: 1.35, cross: 0 });
      for (const e of [a + .0175, c - .0175]) w.post(e, .036, Y1, Y2, { off: .02, th: .058, k: 1.25 }); w.rail(a + .035, c - .035, Y1, Y1 + .042, { off: .02, th: .060, k: 1.25 });
      { const p0 = a + .02, p1 = c - .02 - (L - .04) * open, n = Math.max(1, Math.round((p1 - p0) / .20)); if (p1 - p0 > .1) for (let k = 0; k < n; k++) { const q = p0 + (p1 - p0) * (k + .5) / n; b.add(chamfer((p1 - p0) / n - .003, h - .02, .018, { r: .002, seed: uid() % 991 }), M.wood, w.at(q, (Y1 + Y2) / 2, -.005 + (rnd(k, i) - .5) * .004), { tint: T(far ? 1.2 : 1.35, uid(), .25) }); } } // sliding shutter
    }
    w.post(mid, .042, Y1, Y2, { off: .0, th: .085, k: 1.15 });
  }
  { const v = W('-z', 1.02); v.panel(LX[4], ROW.L.x1, ROW.y, YS, { mat: E.ochre, off: 0, stain: foot(.5, .7, YS), lm: 7 }); v.rail(LX[4], ROW.L.x1, YS - .004, Y1, { off: -.02, th: .06, k: 1 }); } // inner face in the open bays
}

/** Right row: plaster | lattice window with two leaves | plaster in every bay. Some rooms are lit. */
export function rowRight(K) {
  const { D, E } = K, w = base(K, ROW.R.x0, ROW.R.x1, RX), lit = { 1: .85, 2: .62, 4: .75 }; const Yw = Y1 + .055, hw = Y2 - Yw - .045;
  for (let i = 0; i < 6; i++) {
    const a = i ? RX[i] + .092 : RX[0], c = RX[i + 1] - .092, ww = 1.08, cx = i ? (a + c) / 2 : 5.57, p0 = cx - ww / 2 - .05, p1 = cx + ww / 2 + .05;
    for (const [q0, q1] of [[a, p0], [p1, c]]) if (q1 - q0 > .06) w.panel(q0, q1, Y1 - .01, Y2 + .01, { off: .055, stain: foot(.25, .30, Y2), step: .12, lm: 9 });
    w.frame(cx, ww, Yw, hw, { j: .048, th: .10, k: 1.05, sill: true }); w.post(cx, .040, Yw, Yw + hw, { off: .03, th: .058, k: 1.05 });
    for (const s of [-1, 1]) { const lw = ww / 2 - .024, m = s < 0 ? w.at(cx - ww / 2 + .002, Yw + .002, .062) : w.at(cx + ww / 2 - .002, Yw + .002, .062, 0, -1), o = { w: lw, h: hw - .004, bands: [0, 11, 0], pitch: .037, stile: .036, ring: false, hinge: false, seed: i * 3 + s + 20, k: .85 }; if (lit[i]) D.leaf(m, { ...o, lamp: [.7 + .2 * s, .2], falloff: .9, dim: lit[i], rows: 1 }); else dullLeaf(D, E, m, o); }
  }
}
/** Leaf without a lamp behind it: greyed paper in the shade of the bars. */
export function dullLeaf(D, E, m, o) { const keep = D.M.paper; D.M.paper = E.greyPaper; D.dull(m, o); D.M.paper = keep; }
