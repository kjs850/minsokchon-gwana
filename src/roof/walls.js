// Yard walls of the place: square grey blocks with wide lime joints, a lime shoulder, a two-sided tile cap and a cushion of snow.
import { Mesher, noise, ss, clamp } from './kit.js';
import { makeSlope } from './shape.js';
import { layTiles } from './tiles.js';
import { run, layRidge } from './ridges.js';
import { WALLS } from '../core/layout.js';
import { createKit, sheet, trs, MASONRY, cl, rnd } from '../kit/index.js';

const T2 = .21, W = .43, SL = .46, RISE = .25, P = .25;       // half thickness, half width of the cap, its slope, crest above the masonry
const nh = noise(610), nw = noise(611), nc = noise(612);

let _segs; /** Wall runs: a, d along, out = left hand side, c0 | c1 = turns a corner there (out is always the outside of the corner). */
export function segments() {
  if (_segs) return _segs; const L = WALLS.map((w, i) => ({ ...w, i })), same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .01, D = (w) => { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; };
  for (let i = 0; i < L.length - 1; i++) if (same(L[i].b, L[i + 1].a)) { const p = D(L[i]), q = D(L[i + 1]); if (-p[1] * q[0] + p[0] * q[1] > 0) { const A = L[i], B = L[i + 1]; L[i] = { ...B, a: B.b, b: B.a }; L[i + 1] = { ...A, a: A.b, b: A.a }; } L[i].c1 = true; L[i + 1].c0 = true; }
  return (_segs = L.map((w) => { const d = D(w), len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return { ...w, d, len, out: [-d[1], d[0]], c0: !!w.c0, c1: !!w.c1, top: w.y + w.h, far: w.i > 5, P: (len / 2 - .078) / Math.round((len / 2 - .078) / P) }; }));
}
const crest = (g, s) => g.top + RISE + (nh((g.a[0] + g.d[0] * s) * .35 + 20, (g.a[1] + g.d[1] * s) * .35 + 20) - .5) * .035;
const pos = (g, s, l, y) => [g.a[0] + g.d[0] * s + g.out[0] * l, y, g.a[1] + g.d[1] * s + g.out[1] * l];
const range = (g, l) => [g.c0 ? -l : 0, g.len + (g.c1 ? l : 0)];

export function buildWalls(ctx) {
  const { K, L, S } = ctx, segs = segments(), { b, M } = createKit('walls');
  for (const g of segs) {
    const st = (x, y, h) => [.5 * Math.pow(cl(1 - h / .35), 1.5), .25 + .45 * cl(1 - h / .6) + .3 * cl((h - g.h + .35) / .35), 0], H = MASONRY.dam.h, lm = g.far ? 0 : 8, foot = -.25;
    const face = (x0, x1, m) => { const s = sheet({ x0, x1, y0: foot, y1: g.h, step: .25, stain: st }), uv = s.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + (H - g.h)); b.add(s, M.dam, m, lm ? { lm } : {}); };
    for (const side of [1, -1]) {
      const N = [g.out[0] * side, g.out[1] * side], ry = Math.atan2(N[0], N[1]), [r0, r1] = range(g, side * T2), p = pos(g, 0, side * T2, g.y); // local +x of the sheet runs against d on the outer side
      const dir = N[1] * g.d[0] - N[0] * g.d[1] > 0 ? 1 : -1; face(dir > 0 ? r0 : -r1, dir > 0 ? r1 : -r0, trs(p[0], g.y, p[2], 0, ry));
      // lime shoulder and boarded underside of the cap
      const n = Math.max(4, Math.round(g.len / .3)), prof = [[T2 - .02, g.h - .055], [T2 + .035, g.h - .035], [W - .07, g.h + .018], [W - .045, RISE + g.h - SL * (W - .045) - .012]];
      for (let e = 0; e < 3; e++) L.grid(n, 1, (i, j) => { const q = prof[e + j], [s0, s1] = range(g, side * q[0]), s = s0 + (s1 - s0) * i / n, wob = (nw(s * 2 + g.i * 5, e * 3 + side) - .5) * .012, k = .86 + nc(s * 1.7 + g.i * 9, side + e) * .22; return [pos(g, s, side * (q[0] + wob), g.y + q[1] + (e + j === 3 ? crest(g, s) - g.top - RISE : wob)), s, q[0] + q[1], [k, k * .985, k * .95]]; }, { flip: side < 0 });
      const sl = makeSlope({ id: 'wall' + g.i + side, main: true, s: side, pitch: g.P, half: g.len / 2 + W, u0: -g.len / 2 - (g.c0 ? W : 0), u1: g.len / 2 + (g.c1 ? W : 0), hidden: () => false, parts: [], h: (u, w) => crest(g, u + g.len / 2) - SL * w, plan: (u, w) => { const q = pos(g, u + g.len / 2, side * w, 0); return [q[0], q[2]]; },
        edge: (u) => { const s = u + g.len / 2; if ((!g.c0 && s < .06) || (!g.c1 && s > g.len - .06)) return 0; if (side > 0) return W; return Math.max(0, Math.min(W, g.c0 ? s : W, g.c1 ? g.len - s : W)); }, top: (u) => { const s = u + g.len / 2; return side > 0 ? Math.max(0, -s, s - g.len) : 0; } });
      layTiles(sl, { suk: K.sukLo, am: K.am, drip: K.amEave, disc: K.plug, discLo: K.plug, plug: K.plug }, { seed: 200 + g.i * 2 + (side > 0 ? 1 : 0), ends: 'lime', L: .33, expo: .36, cull: false, max: 1 });
    }
    // closed ends: masonry below, lime gable under the tiles
    for (const [c, s, o] of [[g.c0, 0, -1], [g.c1, g.len, 1]]) if (!c) { const N = [g.d[0] * o, g.d[1] * o], p = pos(g, s, 0, g.y); face(-T2, T2, trs(p[0], g.y, p[2], 0, Math.atan2(N[0], N[1])));
      const pr = [[-W + .05, g.top + .01], [-T2 - .03, g.top - .035], [T2 + .03, g.top - .035], [W - .05, g.top + .01], [W - .045, crest(g, s) - SL * (W - .045) + .01], [0, crest(g, s) + .10], [-W + .045, crest(g, s) - SL * (W - .045) + .01]].map(([l, y]) => pos(g, s + o * .02, l, y)); if (o > 0) pr.reverse(); L.face(pr, pr.map((q) => [q[0] + q[2], q[1]]), [.95, .93, .89]); }
    const n = Math.ceil(g.len / .5), R = run(Array.from({ length: n + 1 }, (_, i) => { const s = -.02 + (g.len + .04) * i / n; return pos(g, s, 0, crest(g, s)); }));
    layRidge(R, { K: { ...K, suk: K.sukLo }, L, S }, { n: 2, w: .19, y0: .060, c: .030, cap: .86, seed: 300 + g.i, skirt: .10 }); cushion(S, g);
  }
  return { group: b.build(), colliders: segs.map((g) => { const q = pos(g, g.len, 0, 0), t = T2 + .05; return [Math.min(g.a[0], q[0]) - t, Math.min(g.a[1], q[2]) - t, Math.max(g.a[0], q[0]) + t, Math.max(g.a[1], q[2]) + t]; }).filter((_, i) => !segs[i].far) };
}

/** Snow on the wall cap: one soft roll over the ridge, scalloped by the tile rows towards the eaves, mitred at the corners. */
function cushion(M, g) {
  const sub = g.far ? 3 : 6, n = Math.round(g.len / g.P * sub), m = g.far ? 8 : 16;
  M.grid(n, m, (i, j) => { // every noise is a function of the crest point, so that two runs agree along the mitre
    const q = j / m * 2 - 1, a = Math.abs(q), sg = Math.sign(q), s0 = i / n * g.len, c0 = pos(g, s0, 0, 0), c = c0[0] + c0[2], ce = Math.min(s0, g.len - s0), far = ss(.5, 1.3, ce);
    const e0 = W - .035 + (nh(c * .9 + 40, sg * 4 + 9) - .5) * .11, bald = ss(.71, .78, nw(c * .33 + 40, sg * 3 + 5)) * far, bare = ss(.70, .76, nw(c * .47 + 11, 21.5)) * far, edge = e0 - bald * .20; const x = a < .86 ? a / .86 * (edge - .035) : edge - .035 + (a - .86) / .14 * .040; const end = Math.min(g.c0 ? 9 : s0, g.c1 ? 9 : g.len - s0), l = sg * x * (.72 + .28 * Math.sqrt(ss(-.01, .12, end))), [r0, r1] = range(g, l), s = r0 + (r1 - r0) * i / n;
    const ph = (s - g.len / 2) / g.P, rip = far * (.5 + .5 * Math.cos((ph - Math.round(ph)) * Math.PI * 2)) + (1 - far) * .5, th = .086 + (nh(c * .55 + 40, x * 2 + 7) - .5) * .060 + (nc(c * 2.1 + 40, x * 5) - .5) * .022, edgeK = Math.sqrt(Math.max(0, 1 - Math.pow(clamp((a - .62) / .38, 0, 1), 2.4)));
    const ridge = .125 * Math.exp(-((l / .085) ** 2)), tile = .036 + .062 * rip * ss(.08, .22, x); let y = crest(g, s) - SL * x + ridge * (.85 - .75 * bare) + tile * (.70 + .3 * edgeK) + th * edgeK * (1 - .45 * rip * ss(.10, .28, x)) * (1 - .75 * bare * Math.exp(-((l / .12) ** 2))); if (a > .985) y -= .035; if (end < .07) y -= (th + .03) * (1 - Math.sqrt(ss(-.005, .07, end)));
    return [pos(g, s, l, y), s, l];
  }, { flip: true });
}

/** Coarse cap for the path tracer (the masonry itself is real geometry and needs no stand-in). */
export function capShell(up, lime) {
  for (const g of segments()) { const n = Math.ceil(g.len / 3), P = (i, l, y) => { const [r0, r1] = range(g, l), s = r0 + (r1 - r0) * i / n; return [pos(g, s, l, y), 0, 0]; };
    for (const s of [1, -1]) { lime.grid(n, 1, (i, j) => P(i, s * (j ? W - .05 : T2), g.top), { flip: s < 0 }); up.grid(n, 1, (i, j) => P(i, s * (W - .05), g.top + (j ? .14 : 0)), { flip: s < 0 }); up.grid(n, 1, (i, j) => P(i, j ? 0 : s * (W - .05), j ? g.top + RISE + .22 : g.top + .14), { flip: s < 0 }); } }
}
