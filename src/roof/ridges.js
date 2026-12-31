// Ridges: lime core, stacked flat tiles with pale joints, round cap row, end plaques and their snow.
import { wobble, at, mulberry, noise, clamp, ss, SUK_R, SUK_Y } from './kit.js';
import { vec, shape } from './shape.js';
import { tint } from './tiles.js';
import { snowStrip } from './snowfield.js';

/** Resample a curve by arc length. pts [[x,y,z],...]. frame(s): Z along the run, Y up and square to it, X across. */
export function run(pts) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + vec.len(vec.sub(pts[i], pts[i - 1]))); const len = L[L.length - 1];
  const pos = (s) => { let i = 0; const q = clamp(s, 0, len); while (i < L.length - 2 && L[i + 1] < q) i++; const t = (s - L[i]) / Math.max(1e-6, L[i + 1] - L[i]); return vec.mix(pts[i], pts[i + 1], t); };
  const frame = (s) => { const e = .05, Z = vec.norm(vec.sub(pos(Math.min(len, s + e)), pos(Math.max(0, s - e)))), X = vec.norm(vec.cross([0, 1, 0], Z)); return { p: pos(s), X, Y: vec.cross(Z, X), Z }; };
  return { len, pos, frame };
}

/**
 * One ridge. K instancers, L lime mesher, S snow mesher. y0 = height of the first course above the tile bed, n courses,
 * w width, cap cover tile scale, rise(s) extra height, snow { h, half, gaps }, skirt = lime below y0 down to -skirt.
 */
export function layRidge(R, { K, L, S }, { n = 5, w = .23, y0 = .10, c = .036, cap = 1, rise = () => 0, seed = 1, snow = null, skirt = .12, roll = false, from = 0, to = R.len } = {}) {
  const r = mulberry(seed * 313 + 7), j = (a) => (r() - .5) * 2 * a, nn = noise(seed + 700), wav = (s) => (nn(s * .8) - .5) * .014; const top = y0 + n * c;
  { // lime core: a little narrower than the tiles so that the joints read as pale lines
    const m = Math.max(2, Math.round((to - from) / .16)), hw = w / 2 - .032, prof = [[-hw - .022, -skirt], [-hw - .012, y0 - .02], [-hw, y0], [-hw, top + .012], [hw, top + .012], [hw, y0], [hw + .012, y0 - .02], [hw + .022, -skirt]].reverse();
    for (let e = 0; e < prof.length - 1; e++) L.grid(m, 1, (i, q) => { const s = from + (to - from) * i / m, f = R.frame(s), a = prof[e + q], up = a[1] > 0 ? rise(s) * (a[1] > y0 ? 1 : 0) + wav(s) : 0, b = (nn(s * 9 + e * 3, q * 2) - .5) * .008; const g = (a[1] < y0 + .001 ? .50 : .66) + nn(s * 2.3, e) * .3; return [at(f, a[0] + b, a[1] + up, 0), s, a[1] + e * .3, [g, g * .985, g * .95]]; }, { flip: true });
    for (const e of [from, to]) { const f = R.frame(e), q = prof.map((a) => at(f, a[0], a[1] + (a[1] > y0 ? rise(e) : 0), 0)); L.face(e === to ? q : q.reverse(), prof, [.92, .90, .86]); }
  }
  for (let k = 0; k < n; k++) { let s = from - r() * .12; const cw = w + (k === 0 ? .03 : 0) - k * .004; while (s < to - .03) { const l = .25 + r() * .03, a = Math.max(from - .012, s), b = Math.min(to + .012, s + l), m = (a + b) / 2; if (b - a > .05) { const f = R.frame(m), q = wobble(f, j(.012), j(.012), j(.012)); K.slab.add(at(f, j(.004), y0 + k * (c + rise(m) / n) + wav(m) + j(.002), 0), q.X, q.Y, q.Z, [cw / .23, 1, (b - a - .004) / .27], tint(r, m, k)); } s += l; } }
  if (roll) for (const side of [1, -1]) { let s = from + .02; while (s < to - .27) { const m = s + .14, f = R.frame(m), q = wobble(f, j(.02), j(.03) - side * .10, j(.01)); K.suk.add(at(f, side * (w / 2 + .004), y0 - roll + j(.003), 0), q.X, q.Y, q.Z, [.80, .80, .28 / .30], tint(r, m, 2)); s += .28; } }
  { let s = from - .01; while (s < to - .06) { const l = Math.min(.30, to + .012 - s), m = s + l / 2, f = R.frame(m), q = wobble(f, j(.016), j(.02), j(.012)); K.suk.add(at(f, j(.003), top + rise(m) - SUK_Y + .034 + wav(m), 0), q.X, q.Y, q.Z, [cap, cap, l / .30], tint(r, m, 9)); s += l; } }
  if (snow) { const H = top - SUK_Y + .034 + SUK_Y + SUK_R * cap, a = snow.from ?? from + .02, b = snow.to ?? to - .04, R2 = SUK_R * cap, hw = snow.half || .135; snowStrip(S, b - a, (s) => { const f = R.frame(a + s); return { p: at(f, 0, H + rise(a + s) + wav(a + s), 0), X: f.X, Y: vec.norm(vec.mix(f.Y, [0, 1, 0], .5)), Z: f.Z }; }, { half: hw, h: snow.h || .07, seed: seed + 50, gaps: snow.gaps || 0, step: .06, m: 12, lump: .5, lean: snow.lean || 0, base: (x) => -(R2 - Math.sqrt(Math.max(0, R2 * R2 - x * x * .72))) }); }
  return top + SUK_R * cap;
}
/** Upright end plaque at the end of a ridge. */
export function plaque(K, f, dir, { y = .06, out = .02, lean = .16, s = 1, seed = 1 } = {}) { const r = mulberry(seed * 19 + 3), z = f.Z.map((v) => v * dir), X = dir > 0 ? f.X : f.X.map((v) => -v); const q = wobble({ X, Y: f.Y, Z: z }, (r() - .5) * .06, (r() - .5) * .05, -lean); K.plaque.add(at({ p: f.p, X, Y: f.Y, Z: z }, 0, y, out), q.X, q.Y, q.Z, [s, s, 1], tint(r, 3, seed)); return { p: at({ p: f.p, X, Y: f.Y, Z: z }, 0, y, out), X: q.X, Y: q.Y, Z: q.Z }; }

/** White lime mass bedded round a ridge end: the bright blobs that mark every ridge end of this place. dir = outwards along the ridge. */
function limeEnd(L, f, dir, { y0 = .05, h = .22, w = .13, d = .15, seed = 1 } = {}) {
  const n = noise(seed + 820); L.grid(9, 12, (i, k) => { const a = Math.PI * (i / 9 - .5), b = Math.PI * 2 * k / 12, q = 1 + (n(Math.cos(b) * 1.7 + 4, Math.sin(b) * 1.7 + i * .6) - .5) * .42, pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e); const x = pw(Math.cos(a), .7) * pw(Math.cos(b), .8) * w * q, z = pw(Math.cos(a), .7) * pw(Math.sin(b), .8) * d * q, y = y0 + h * .5 + pw(Math.sin(a), .8) * h * .5 * (1 + (n(b, a + 3) - .5) * .3); const g = 1.04 + (n(b * 2, a * 3) - .5) * .25; return [at(f, x, y, dir * (z + .03)), b * w, y, [g, g * .985, g * .95]]; }, { flip: dir > 0 });
}
const SIZE = (R) => (R.double ? { n: 9, w: .27, c: .038 } : R.hz > 3.9 ? { n: 7, w: .25, c: .036 } : R.hz < 1.5 ? { n: 3, w: .20, c: .032 } : { n: 5, w: .23, c: .035 });

/** All ridges of one roof. lod 0 near .. 2 scenery. */
export function roofRidges(ctx, id) {
  const G = shape(id), { R, hMain, hSide, hipOfX, GX, FOOT, HX } = G, { K, L, S } = ctx, N = 40, T = Array.from({ length: N + 1 }, (_, i) => i / N), Z = SIZE(R), far = R.lod > 0, sd = [...id].reduce((a, c) => a * 7 + c.charCodeAt(0), 3) % 900; const uncovered = (pts) => pts.filter((p) => !G.covered(p[0], p[2], p[1], .02));
  // main ridge, running out over the gable edges
  const xe = (s) => { const e = R.ends[s < 0 ? 0 : 1]; return e === 'join' ? HX : e === 'gable' ? HX + .02 : GX + .20; }, x0 = -xe(-1), x1 = xe(1); const pts = uncovered(T.map((t) => { const x = x0 + (x1 - x0) * t, a = G.isHip(G.end(x)) ? Math.max(0, Math.abs(x) - GX) : 0; return [x, hMain(Math.sign(x) * Math.min(Math.abs(x), G.isHip(G.end(x)) ? GX : HX), 0) + a * .06, 0]; }));
  if (pts.length > 3) {
    const main = run(pts), free = [R.ends[0] !== 'join', R.ends[1] !== 'join'], len = main.len, up = (s) => (R.lod > 1 ? 0 : .085 * ss(1.5, 0, Math.min(free[0] ? s : 9, free[1] ? len - s : 9)) ** 1.5); layRidge(main, ctx, { ...Z, y0: .085, cap: 1.06, rise: up, seed: sd, roll: .125, skirt: .13, snow: { h: .082, half: .155, gaps: .24, lean: .1 } });
    for (const d of [1, -1]) if (free[d > 0 ? 1 : 0]) { const f = main.frame(d > 0 ? len : 0), y = .085 + Z.n * Z.c; limeEnd(L, f, d, { y0: .02, h: y + .03, w: Z.w * .56, d: .12, seed: sd + d }); const g = plaque(K, f, d, { y: y - .04, out: .075, lean: .22, s: Z.n > 6 ? 1.12 : .92, seed: sd + 4 + d }); if (!far) capSnow(S, g, .12 * (Z.n > 6 ? 1.12 : .92), .29 * (Z.n > 6 ? 1.12 : .92), sd + 40 + d); }
  }
  let k = 0; for (const sx of [1, -1]) { const e = R.ends[sx < 0 ? 0 : 1]; if (e === 'join') continue; const n1 = Math.max(2, Z.n - 2), n2 = Math.max(2, Z.n - 3), ft = FOOT[sx];
    for (const sz of [1, -1]) { k++; const hidden = e === 'corner' && sz < 0;
      if (e === 'gable') { // descending ridge a little inside the rake, down to the eave
        const xr = HX - .34, z1 = R.hz - .22, des = run(T.map((t) => { const w = .10 + (z1 - .10) * t; return [sx * xr, hMain(sx * xr, w, sz), sz * w]; })); layRidge(des, ctx, { n: n1, w: Z.w - .03, y0: .09, c: Z.c - .001, rise: (s) => .045 * ss(des.len - .7, des.len, s), seed: sd + 10 + k, skirt: .07, snow: { h: .072, half: .135, gaps: .30, lean: sx * .12 * sz } }); const f = des.frame(des.len), y = .09 + n1 * Z.c; limeEnd(L, f, 1, { y0: .03, h: y, w: Z.w * .5, d: .10, seed: sd + 60 + k }); const g = plaque(K, f, 1, { y: y - .04, out: .06, lean: .15, s: R.hz < 1.5 ? .7 : .95, seed: sd + 20 + k }); if (!far) capSnow(S, g, .11, .27, sd + 60 + k); continue; }
      // hip-and-gable: descending ridge along the gable edge, then the hip ridge out to the corner
      const xr = GX - .10, z1 = ft + .34, dp = uncovered(T.map((t) => { const w = .10 + (z1 - .10) * t; return [sx * xr, hMain(sx * xr, w, sz), sz * w]; })); if (dp.length > 6) { const des = run(dp); layRidge(des, ctx, { n: n1, w: Z.w - .03, y0: .09, c: Z.c - .001, rise: (s) => .045 * ss(des.len - .7, des.len, s), seed: sd + 10 + k, skirt: .07, snow: { h: .072, half: .135, gaps: .28, lean: sx * .12 * sz } }); if (!hidden) { const f = des.frame(des.len), y = .09 + n1 * Z.c; limeEnd(L, f, 1, { y0: .03, h: y, w: Z.w * .5, d: .11, seed: sd + 60 + k }); const pe = plaque(K, f, 1, { y: y - .04, out: .07, lean: .15, s: Z.n > 6 ? 1 : .86, seed: sd + 20 + k }); if (!far) capSnow(S, pe, .12, .27, sd + 60 + k); } }
      if (hidden) continue; const cx = sx < 0 ? G.CXl : G.CXr; const hip = run(T.map((t) => { const x = GX - .02 + (cx - .13 - GX) * t, z = hipOfX(sx * x); return [sx * x, (hMain(sx * x, z, sz) + hSide(sz * z, x, sx)) / 2, sz * z]; }));
      layRidge(hip, ctx, { n: n2, w: Z.w - .04, y0: .085, c: Z.c - .001, rise: (s) => .05 * ss(hip.len - 1.0, hip.len, s), seed: sd + 20 + k, skirt: .06, snow: { h: .068, half: .13, gaps: [.27, .33, .25, .36][k - 1], lean: .1 } });
      const f = hip.frame(hip.len), y = .085 + n2 * Z.c; limeEnd(L, f, 1, { y0: .02, h: y, w: Z.w * .48, d: .10, seed: sd + 80 + k }); const ph = plaque(K, f, 1, { y: y - .04, out: .065, lean: .20, s: Z.n > 6 ? .88 : .78, seed: sd + 30 + k }); if (!far) capSnow(S, ph, .105, .25, sd + 80 + k);
      { const r = mulberry(sd + 500 + k), q = { X: f.X, Y: f.Y, Z: f.Z }; for (const [n, z, y] of [['suk', .055, -.012], ['drip', .172, -.030]]) K[n].add(at(f, 0, y, z), q.X, q.Y, q.Z, [n === 'suk' ? 1 : .98, 1, n === 'suk' ? .9 : .7], tint(r, 1, k)); (R.eave === 'lime' ? K.plug : K.disc).add(at(f, 0, SUK_Y - .012, .202), q.X, q.Y, q.Z, [1, 1, 1], tint(r, 2, k)); const q0 = at(f, 0, SUK_Y + SUK_R - .014, -.02), q1 = at(f, 0, SUK_Y + SUK_R - .012, .168), c = run([q0, vec.mix(q0, q1, .5), q1]); if (!far) snowStrip(S, c.len, (s) => c.frame(s), { half: .085, h: .062, seed: sd + 600 + k, step: .022, m: 8, lump: .3, base: (x) => -(SUK_R - Math.sqrt(Math.max(0, SUK_R * SUK_R - x * x * .72))) }); } // corner tile over the hip rafter, with its own cap
    }
  }
}
/** Snow lying in the valley where a wing (local ridge along x, starting at -HX) meets the row it grows out of. */
export function valley(ctx, rowId, wingId) {
  const A = shape(rowId), W = shape(wingId), pts = [], inner = wingId === 'wingL' ? 1 : wingId === 'westW' ? 1 : -1; // side of the wing that faces the yard, in its own z
  for (let i = 0; i <= 24; i++) { const w = (W.HZ - .06) * (1 - i / 24), z = inner * w; let a = -W.HX, b = W.HX; for (let k = 0; k < 24; k++) { const m = (a + b) / 2, [X, Z] = W.toWorld(m, z); if (A.heightAt(X, Z) > W.hMain(m, w, inner)) a = m; else b = m; } pts.push([a, W.hMain(a, w, inner), z]); }
  const R = run(pts); snowStrip(ctx.S, R.len, (s) => { const f = R.frame(s); return { p: f.p, X: f.X, Y: f.Y }; }, { half: .26, h: .075, seed: 700 + rowId.length + wingId.length, step: .08, m: 10, lump: .5, base: (x) => .045 + Math.abs(x) * .42 });
}
/** Little cap of snow on the rounded head of a plaque. */
function capSnow(S, g, w, h, seed) { const n = 12; snowStrip(S, w * 2.1, (s) => { const a = (.5 - (s / (w * 2.1) - .5) * .74) * Math.PI, c = [Math.cos(a), Math.sin(a)]; const p = [0, 1, 2].map((i) => g.p[i] + g.X[i] * c[0] * w * .98 + g.Y[i] * (h * .5 + c[1] * h * .49)); const X = g.Z.map((v) => -v), up = [0, 1, 2].map((i) => g.X[i] * c[0] + g.Y[i] * c[1] + (i === 1 ? .8 : 0)); return { p, X, Y: vec.norm(up) }; }, { half: .034, h: .046, seed, step: w * 2.1 / n, m: 6, lump: .5 }); }

/** Rake (gable edge): short tile rows square to the edge, discs facing out, and their strip of snow. */
export function rakes(ctx, id) {
  const G = shape(id), { R } = G, { K, S } = ctx; let k = 0; const list = [];
  for (const sx of [1, -1]) { const e = R.ends[sx < 0 ? 0 : 1]; if (e === 'join') continue; for (const sz of [1, -1]) { if (e === 'corner' && sz < 0) continue; const gable = e === 'gable'; list.push({ sx, sz, gable, h: (w) => G.hMain(sx * (gable ? G.HX : G.GX), w, sz), x0: gable ? G.HX - .20 : G.GX - .02, w0: gable ? .11 : .15, w1: gable ? G.HZ - .17 : G.FOOT[sx] - .02, out: gable ? .20 : .22 }); } }
  for (const g of list) {
    k++; const r = mulberry(k * 71 + id.length * 13), j = (a) => (r() - .5) * 2 * a, P = .27, pt = (w) => [g.sx * g.x0, g.h(w), g.sz * w]; let i = 0; const R1 = run(Array.from({ length: 13 }, (_, q) => pt(g.w0 + (g.w1 - g.w0) * q / 12)));
    for (let s = 0; s < R1.len; s += P / 2, i++) { const f = R1.frame(s), out = [g.sx, 0, 0], Y = f.Y, Zs = vec.norm(vec.add(out, Y, -.20)), Yn = vec.norm(vec.add(Y, out, .20)), X = vec.cross(Yn, Zs), F = wobble({ X, Y: Yn, Z: Zs }, j(.03), j(.04), j(.02)), t = tint(r, s, k); const o = { p: f.p, X, Y: Yn, Z: Zs };
      if (i % 2) { K.suk.add(at(o, 0, .006, g.out - (g.gable ? .10 : .15)), F.X, F.Y, F.Z, [.94, .94, g.gable ? .67 : 1], t); (R.eave === 'lime' ? K.plug : K.disc).add(at(o, 0, SUK_Y + .006, g.out + .008), ...Object.values(wobble(F, 0, R.eave === 'lime' ? 0 : r() * 6.28, j(.03))), [.95, .95, 1], tint(r, s, 5)); } else K.drip.add(at(o, 0, 0, g.out), F.X, F.Y, F.Z, [P / .30, 1, .8], t); }
    const rs = run(Array.from({ length: 13 }, (_, q) => { const p = pt(g.w0 - .02 + (g.w1 + (g.gable ? .02 : .08) - g.w0) * q / 12); p[0] += g.sx * (g.out * .52); return p; }));
    snowStrip(S, rs.len, (s) => { const f = rs.frame(s); return { p: f.p, X: f.X, Y: f.Y }; }, { half: g.out * .50, h: .050, seed: 90 + k + (g.gable ? 20 : 0), step: P / 8, m: 10, lump: .5, gaps: .22, base: () => .080 });
  }
}
