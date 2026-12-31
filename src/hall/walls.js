// Walls: paper doors between plaster fields behind the porch, transoms over the three open bays, sides and back of the lit room, plain end and back walls.
import * as THREE from 'three/webgpu';
import { X, F, P, ZF, ZI, ZB, RZ, COL, TIE, JANG, LINTEL, HEAD, ZP, NG, bm, blk, roofY, rnd, uid, trs } from './dims.js';
import { foot, blockFace, grille, woodTint, Tri, cl, ss, lathe, rope, mix, chamfer, bars } from '../kit/index.js';
import { stained } from '../kit/materials.js';
import { mat } from '../core/materials.js';

let _o; /** lime mixed with yellow earth: the fields above the doors */
export const ochre = (M) => (_o ||= stained(mat({ name: 'ochre-plaster', map: M.plaster.map, normalMap: M.plaster.normalMap, normalScale: M.plaster.normalScale.x, roughness: M.plaster.roughness, roughnessMap: M.plaster.roughnessMap, color: new THREE.Color(1.02, .82, .52) })));

const ci = COL.inner, SILL = 3.375;
/** Fine diagonal lattice, w x h, centred on the origin, facing +-Z. */
function diagonal(w, h, p = .062, t = .013, d = .018) {
  const T = new Tri(), W = w / 2, H = h / 2, q = t / 2 * Math.SQRT2; for (const s of [-1, 1]) for (let c = -W - H + p * .5; c < W + H; c += p) { // line x = c + s*y
    let y0 = -H, y1 = H; const lim = [(-W - c) / s, (W - c) / s].sort((a, b) => a - b); y0 = Math.max(y0, lim[0]); y1 = Math.min(y1, lim[1]); if (y1 - y0 < .01) continue; const z0 = s > 0 ? -.002 : .004, o = rnd(c, s) * 3, L = (y1 - y0) * 1.414; const A = [c + s * y0, y0], B = [c + s * y1, y1]; const P = (e, k, z) => [e[0] + k * q, e[1], z];
    for (const [a, b2, z, f] of [[A, B, z0 + d / 2, 1], [A, B, z0 - d / 2, -1]]) { const l = [P(a, -1, z), P(a, 1, z), P(b2, 1, z), P(b2, -1, z)], u = [[o, 0], [o + t, 0], [o + t, L], [o, L]]; if (f < 0) { l.reverse(); u.reverse(); } T.quad(...l, ...u); }
    T.quad(P(A, 1, z0 + d / 2), P(A, 1, z0 - d / 2), P(B, 1, z0 - d / 2), P(B, 1, z0 + d / 2), [o, 0], [o + d, 0], [o + d, L], [o, L]); T.quad(P(A, -1, z0 - d / 2), P(A, -1, z0 + d / 2), P(B, -1, z0 + d / 2), P(B, -1, z0 - d / 2), [o, 0], [o + d, 0], [o + d, L], [o, L]); } return T.geo();
}
/** round wooden pull on a cord, as they hang beside the doors */
function pull(W, p, y0, y1) { const { b, M } = W, o = { userData: NG }; W.add(rope([[0, y1, .02], [.004, (y0 + y1) / 2, .026], [0, y0 + .05, .022]], .0042, { sides: 4 }), M.straw, trs(p * W.s, 0, .10), { ...o, tint: [.75, .66, .5] }); W.add(lathe([[.001, -.010], [.052, -.010], [.060, -.004], [.060, .004], [.052, .010], [.001, .010]], 22).rotateX(Math.PI / 2), M.pale, trs(p * W.s, y0, .124, -.05), { ...o, tint: [.85, .72, .55] }); W.add(new THREE.TorusGeometry(.042, .004, 5, 20), M.dark, trs(p * W.s, y0, .134, -.05), { ...o, tint: [1.4, 1.2, 1] }); }

/** Sliding leaf between two rooms: paper drawn over the whole frame on this side, only a square window of lattice left open in the middle. Same local frame as Doors.leaf. */
function papered(D, M, m, w, h, { seed = 1, dim = 1 }) {
  const { b } = D, t = () => woodTint(1.75, uid(), .12), add = (g, mt, x, y, z, o) => b.add(g, mt, m.clone().multiply(trs(x, y, z)), o), st = .040, pn = .25, y0 = .055 + pn + .044, y1 = h - .05, iw = w - 2 * st, ih = y1 - y0, zp = .010;
  for (const x of [st / 2, w - st / 2]) add(chamfer(st, h, .036, { r: .004, seed: uid() }), M.darkI, x, h / 2, 0, { tint: t() }); for (const [y, e] of [[.0275, .055], [y0 - .022, .044], [h - .025, .05]]) add(chamfer(iw + .004, e, .034, { r: .004, seed: uid() }), M.darkI, w / 2, y, 0, { tint: t() }); add(chamfer(iw, pn, .014, { r: .002, seed: uid(), grain: 'x' }), M.darkI, w / 2, .055 + pn / 2, .003, { tint: t() });
  const cw = iw * .66, ch = cw * 1.16, cy = y0 + ih * .54, x0 = w / 2 - cw / 2, x1 = w / 2 + cw / 2, q = .020, fr = [[x0 - q / 2, cy, zp + .006, q, ch + 2 * q, .014], [x1 + q / 2, cy, zp + .006, q, ch + 2 * q, .014], [w / 2, cy - ch / 2 - q / 2, zp + .006, cw, q, .014], [w / 2, cy + ch / 2 + q / 2, zp + .006, cw, q, .014]]; for (let i = 1; i < 6; i++) fr.push([x0 + cw * i / 6, cy, zp + .003, .008, ch, .008]); for (let i = 1; i < 7; i++) fr.push([w / 2, cy - ch / 2 + ch * i / 7, zp + .004, cw, .008, .008]);
  b.add(bars(fr, { seed }), M.darkI, m, { tint: t(), userData: NG }); // frame and lattice of the little window
  const c = D.cell({ seed, dim, lamp: [.6, .46], falloff: .62, rows: 2, shadow: (x, W, H) => { const X = (v) => (v - st) / iw * W, Y = (v) => (y1 - v) / ih * H, a = X(x0), e = X(x1), f = Y(cy + ch / 2), g = Y(cy - ch / 2); x.filter = 'blur(5px)'; x.fillStyle = 'rgba(70,36,12,.20)'; x.beginPath(); x.rect(-20, -20, W + 40, H + 40); x.rect(a, g, e - a, f - g); x.fill('evenodd'); x.fillStyle = 'rgba(60,30,10,.16)'; for (let i = 1; i < 9; i++) for (const [u, v] of [[-9, f], [g, H + 9]]) x.fillRect(W * i / 9 - 4, u, 8, v - u); for (let i = 1; i < 16; i++) { const y = H * i / 16; if (y > f - 6 && y < g + 6) { x.fillRect(-9, y - 4, a + 9, 8); x.fillRect(e, y - 4, W, 8); } else x.fillRect(-9, y - 4, W + 18, 8); } } });
  const P = new Tri(); P.quad([st, y0, zp], [w - st, y0, zp], [w - st, y1, zp], [st, y1, zp], [c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]); b.add(P.geo(), D.paper, m); b.add(new THREE.PlaneGeometry(w + .016, h + .012).translate(w / 2, h / 2, 0), M.darkI, m.clone().multiply(trs(0, 0, -.022)), { tint: [.5, .4, .32] }); D.iron(m, w, h, M.ironI, { ring: true, hinge: false, y: .47, x: w - st / 2, R: .024 });
}

/** One closed bay behind the porch: sill board, two paper leaves, white plaster either side, ochre field above. lit: options for D or null */
function doorBay(W, D, x0, x1, { lit = null, off = 0, seed = 1, w = 1.42 }) {
  const c = (x0 + x1) / 2 + off, y1 = LINTEL.y0; W.rail(x0, x1, F - .02, F + .10, { th: .12, k: .95 }); W.panel(x0, x1, F + .09, SILL - .06, { mat: W.M.floor, off: .055, lm: 0, step: .6 }); W.rail(x0, x1, SILL - .075, SILL, { th: .11, k: 1.0 });
  for (const p of [x0 + (x1 - x0) * .25, c, x0 + (x1 - x0) * .75]) W.post(p, .05, F + .09, SILL - .06, { th: .085, k: .9 });
  for (const s of [-1, 1]) W.post(c + s * (w / 2 + .04), .08, SILL, y1, { th: .105, k: 1.05 }); W.rail(x0, x1, y1, LINTEL.y1, { th: .13, k: .95 });
  for (const [a, e] of [[x0, c - w / 2 - .07], [c + w / 2 + .07, x1]]) W.panel(a, e, SILL - .01, y1 + .01, { off: .05, stain: foot(.35, .5, y1), lm: 8, tone: 1.12 });
  const o = { t: .055, panel: .30, bands: [3, 4, 3], pitch: .060 }; if (lit) D.pair(W, c, SILL + .002, w, y1 - SILL - .006, { ...o, ...lit }, { seed }, { seed: seed + 1 }); else { const h = y1 - SILL - .006, l = c * W.s; D.dull(W.atL(l - w / 2 + .003, SILL + .002, .055), { w: w / 2 - .005, h, seed, ...o }); D.dull(W.atL(l + w / 2 - .003, SILL + .002, .055, 0, -1), { w: w / 2 - .005, h, seed: seed + 1, ...o }); }
  pull(W, c + (seed & 1 ? 1 : -1) * (w / 2 + .24), y1 - .72, y1 + .02);
  W.panel(x0, x1, LINTEL.y1 - .01, HEAD.y0 + .01, { mat: ochre(W.M), off: .045, lm: 8, stain: (x, y, h) => [0, .15 + .35 * ss(.2, 0, h), .06] }); W.rail(x0, x1, HEAD.y0, HEAD.y1, { th: .12, k: 1.0 }); W.panel(x0, x1, HEAD.y1 - .01, (x) => roofY(x, ZI) + .05, { mat: ochre(W.M), off: .045, step: .4, lm: 8, stain: () => [0, .15, .18] });
}
export function buildWalls(b, I, M, D, DI, W, WI) {
  const f = W('+z', ZI);
  doorBay(f, D, X[0] + ci, X[1] - ci, { lit: { dim: .34, lamp: [.9, .35] }, seed: 11, off: .10 }); doorBay(f, D, X[1] + ci, X[2] - ci, { lit: { dim: 1, lamp: [.75, .30], falloff: 1.0 }, seed: 14, off: -.10 });
  doorBay(f, D, X[5] + ci, X[6] - ci, { lit: { dim: .88, lamp: [.55, .36], falloff: 1.05 }, seed: 17, off: .10 }); doorBay(f, D, X[6] + ci, X[7] - ci, { lit: null, seed: 20, off: -.10 });
  // ---- over the open bays: lintel, transom of diagonal lattice, rail, plaster up to the rafters (both faces)
  const bi = WI('-z', ZI); for (let i = 2; i < 5; i++) { const p = X[i] + ci, q = X[i + 1] - ci, c = (p + q) / 2; bm(b, M.wood, p, LINTEL.y0, ZI - .07, q, LINTEL.y1, ZI + .085, 1.0, { r: .012 }); bm(b, M.wood, p, HEAD.y0, ZI - .06, q, HEAD.y1, ZI + .075, 1.05); b.add(diagonal(q - p, HEAD.y0 - LINTEL.y1), M.dark, [c, (HEAD.y0 + LINTEL.y1) / 2, ZI], { tint: woodTint(1.9, i, .1), userData: NG }); for (const t of [1 / 3, 2 / 3]) blk(b, M.dark, mix(p, q, t), (HEAD.y0 + LINTEL.y1) / 2, ZI, .035, HEAD.y0 - LINTEL.y1, .045, 1.5);
    f.panel(p, q, HEAD.y1 - .01, roofY(0, ZI) + .05, { mat: ochre(M), off: .035, step: .4, lm: 8, stain: () => [0, .15, .18] }); bi.panel(p, q, HEAD.y1 - .01, roofY(0, ZI) + .05, { off: .035, step: .4, lm: 9, stain: () => [0, .08, .10] }); for (const s of [p, q]) bm(b, M.dark, s === p ? p : q - .05, F, ZI - .055, s === p ? p + .05 : q, LINTEL.y0, ZI + .055, 1.3); }
  // ---- sides of the room: lit paper doors in the two front fields, plaster behind the shelves; ochre plaster and rails up to the roof
  const zs = [ZI - ci, -43.05, -45.45, ZP]; for (const s of [-1, 1]) { const w = WI(s < 0 ? '+x' : '-x', s * (3.825 - .035)), top = (z) => roofY(0, z) + .05;
    zs.slice(1, 3).forEach((z, j) => w.post(z, .20, F, 6.62, { th: .12, k: 1.1, off: -.02 })); w.post(zs[0] - .05, .11, F, 6.62, { th: .10, k: 1.0 });
    for (let j = 0; j < 3; j++) { const p = zs[j] - (j ? .095 : .10), q = zs[j + 1] + (j < 2 ? .095 : 0); w.rail(q, p, F - .01, F + .148, { th: .10, k: 1.05 }); w.rail(q, p, LINTEL.y0 - .02, LINTEL.y1 + .02, { th: .10, k: 1.1 }); w.rail(q, p, 5.78, 5.90, { th: .085, k: 1.05 });
      w.panel(q, p, LINTEL.y1, 5.79, { off: .03, step: .2, lm: 9, stain: (x, y, h) => [0, .12, .10 * ss(.2, .7, h)] }); w.panel(q, p, 5.89, 6.62, { off: .03, step: .3, lm: 9, stain: () => [0, .08, .12] });
      if (j === 2) { w.panel(q, p, F + .12, LINTEL.y0, { off: .03, stain: foot(.4, .35), lm: 9 }); continue; }
      const c = (p + q) / 2, dw = 1.60, y0 = F + .14, h = LINTEL.y0 - .02 - y0 - .004; for (const e of [-1, 1]) w.post(c + e * (dw / 2 + .035), .07, F + .12, LINTEL.y0, { th: .085, k: 1.2 }); for (const [a, e] of [[q, c - dw / 2 - .06], [c + dw / 2 + .06, p]]) w.panel(a, e, F + .12, LINTEL.y0, { off: .03, stain: foot(.4, .35), lm: 9 });
      { const l = c * w.s; for (const e of [1, -1]) papered(DI, M, w.atL(l - e * (dw / 2 - .003), y0, .040, 0, e), dw / 2 - .005, h, { seed: 32 + j * 4 + s + e, dim: [.72, 1][j] }); } }
    w.panel(ZP, ZI - .1, 6.55, top, { off: .02, step: .35, lm: 9, stain: () => [0, .05, .18] }); }
  // ---- back of the room: three bays, paper doors glowing left and right of the screen
  { const w = WI('+z', ZP), top = roofY(0, ZP) + .05; for (const x of [X[3], X[4]]) w.post(x, .20, F, 6.2, { th: .13, k: 1.15, off: -.03 }); w.rail(X[2], X[5], F - .01, F + .148, { th: .10, k: 1.0 }); w.rail(X[2], X[5], LINTEL.y0 - .02, LINTEL.y1 + .02, { th: .105, k: 1.1 }); w.rail(X[2], X[5], 5.78, 5.90, { th: .085, k: 1.0 }); w.panel(X[2], X[5], LINTEL.y1, 5.79, { off: .03, step: .2, lm: 9, stain: (x, y, h) => [0, .12, .10 * ss(.2, .7, h)] }); w.panel(X[2], X[5], 5.89, top, { off: .03, step: .35, lm: 9, stain: () => [0, .08, .15] }); w.panel(X[3] + .1, X[4] - .1, F + .12, LINTEL.y0, { off: .03, stain: foot(.4, .3), lm: 9 });
    for (const s of [-1, 1]) { const c = s * 2.50, dw = 1.60, y0 = F + .14, h = LINTEL.y0 - .02 - y0 - .004; for (const e of [-1, 1]) w.post(c + e * (dw / 2 + .035), .07, F + .12, LINTEL.y0, { th: .085, k: 1.2 }); const lo = Math.min(s * 1.375, s * 3.80), hi = Math.max(s * 1.375, s * 3.80); w.panel(lo, c - dw / 2 - .06, F + .12, LINTEL.y0, { off: .03, stain: foot(.4, .3), lm: 9 }); w.panel(c + dw / 2 + .06, hi, F + .12, LINTEL.y0, { off: .03, stain: foot(.4, .3), lm: 9 });
      DI.pair(w, c, y0, dw, h, { int: true, t: .040, panel: .26, bands: [3, 5, 3], pitch: .050, dim: .9, falloff: .8 }, { seed: 51 + s, lamp: [.7, .5] }, { seed: 54 + s, lamp: [.62, .4] }); } }
  // ---- end walls and back wall: masonry foot, plaster fields between posts, small barred windows
  const zz = [ZI, -43.05, -45.45, ZB], plain = (w, p, q, win) => { const lo = Math.min(p, q), hi = Math.max(p, q); blockFace(w, lo, hi, P, P + .82, { kind: 'dam', off: .10, lm: 5 }); w.rail(lo, hi, P + .86, P + .98, { th: .10, k: 1.0 }); w.rail(lo, hi, 4.42, 4.52, { th: .085, k: 1.0 }); const st = foot(.5, .5, 4.4), c = (lo + hi) / 2;
    if (win) { w.panel(lo, c - .46, P + .96, 4.43, { off: .04, stain: st, lm: 8 }); w.panel(c + .46, hi, P + .96, 4.43, { off: .04, stain: st, lm: 8 }); w.panel(c - .47, c + .47, P + .96, 3.72, { off: .04, stain: st, lm: 8 }); w.frame(c, .80, 3.76, .60, { k: 1.1 }); grille(w, c, 3.76, .80, .60, { pitch: .075, cross: 2, off: .045 }); b.add(new THREE.PlaneGeometry(.82, .62), M.sootWood, w.at(c, 4.06, .02), { tint: [.4, .35, .3] }); } else w.panel(lo, hi, P + .96, 4.43, { off: .04, stain: st, lm: 8 }); w.panel(lo, hi, 4.51, TIE.y0 + .01, { mat: ochre(M), off: .04, stain: () => [0, .2, 0], lm: 8, step: .3 }); };
  for (const s of [-1, 1]) { const w = W(s < 0 ? '-x' : '+x', s * (X[7] + .02)); for (let j = 0; j < 3; j++) plain(w, zz[j] - .10, zz[j + 1] + .10, j === 1); } { const w = W('-z', ZB - .02); for (let i = 0; i < 7; i++) plain(w, X[i] + .115, X[i + 1] - .115, i % 3 === 1); }
}
