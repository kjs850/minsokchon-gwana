// Yard side of the rows: open shed on the left, rooms with paper and plank doors on the right, east wing, platforms.
import * as THREE from 'three/webgpu';
import { ROW, PLATFORMS } from '../core/layout.js';
import { under } from '../roof/spec.js';
import { trs, rnd, mix, chamfer, beamBox, lathe, rope, platform, column, foot, uid, sheet, blockFace, logGeo, pad, prism } from '../kit/index.js';
import { T } from './gate.js';
import { LX, dullLeaf } from './rows.js';

const P = Object.fromEntries(PLATFORMS.map((p) => [p.id, p])), Z = ROW.zB, Y = ROW.y, TOP = 3.35, YD = .95, YL = 2.79;     // yard line, platform, plaster top, door sill, door head
export const RC = [4.96, 6.88, 9.26, 11.45, 14.0], WZ = [-4.65, -7.10, -9.50, -12.0], WX = ROW.wing.x0;                    // column lines of the yard side, measured in the views

const col = ({ b, M }, x, z, y1 = 3.24, k = 1, r = .095) => column(b, M, { x, z, y0: Y, y1, r, kind: 'square', stone: 'square', sr: .155, sh: .12, k: 1.05 * k });
const box = ({ b }, m, w, h, d, mt, tint, o = {}) => b.add(chamfer(w, h, d, { r: .006, seed: uid(), ...o }), mt, m, { tint });

// ------------------------------------------------------------------ left row
export function shed(K) {
  const { b, M, E, W } = K, xs = LX.slice(1, 5); // -6.95 ... -14.15
  platform(b, M, { ...P.rowL, z1: 1.2, x0: -21 }, { top: E.floor, foot: .36, sides: 'N', course: .30, w: .34, lm: 8 }); platform(b, M, { ...P.rowL, z1: 1.2, x1: -21 }, { top: E.floor, foot: .36, sides: 'NW', course: .30, w: .34, lm: 4 });
  for (const x of xs) col(K, x, Z);
  const wq = 1.175, yq = under('rowL', wq) - .17 - .105, yr = under('rowL', 0) - .17 - .105, zm = -1.0;
  xs.forEach((x) => { // partition of plaster, posts and rails; cross beam and short posts to the inner purlins
    b.add(beamBox(x - .085, 3.02, Z + .02, x + .085, 3.24, 1.08, { r: .02, wane: .012 }), M.wood, null, { tint: T(1.05) }); for (const s of [-1, 1]) b.add(chamfer(.14, yq - 3.22, .15, { r: .01, seed: uid() }), M.wood, trs(x, (yq + 3.22) / 2, zm + s * wq), { tint: T(1.05) }); b.add(beamBox(x - .06, yq - .16, zm - wq - .1, x + .06, yq + .005, zm + wq + .1, { r: .015, wane: .01 }), M.wood, null, { tint: T(1) }); b.add(chamfer(.13, yr - yq, .16, { r: .01, seed: uid() }), M.wood, trs(x, (yr + yq) / 2, zm), { tint: T(1) });
    for (const dir of ['+x', '-x']) { const w = W(dir, x); w.panel(Z + .10, 1.02, Y, 3.03, { mat: E.ochre, off: .036, stain: foot(.55, .75, 3.03), lm: 7 }); for (const z of [-2.35, -.72]) w.post(z, .125, Y, 3.03, { th: .064, k: 1.05 }); for (const [p, q] of [[Z + .09, -2.41], [-2.29, -.78], [-.66, 1.02]]) { w.rail(p, q, 2.03, 2.14, { th: .052, k: 1.05 }); w.rail(p, q, 1.17, 1.28, { th: .052, k: 1.05 }); w.rail(p, q, Y, Y + .10, { th: .058, k: .9 }); } }
  });
  b.add(beamBox(LX[4], 3.10, Z - .06, -4.75, 3.24, Z + .06, { r: .012, wane: .008 }), M.wood, null, { tint: T(1.1) });
  for (const [a, c, y, dz] of [[-6.85, -4.72, 1.60, .16], [-9.25, -7.05, 1.58, .02]]) b.add(logGeo([a, y + .02, Z + .02], [c, y - .03, Z + dz], .032, .028, 9, uid()), M.wood, null, { tint: T(1.7) }); // barriers of the first two bays
  shedThings(K); closed(K);
}
/** Things standing in the shed: benches, log trough, timber frame with hoist, carriers, straw. */
function shedThings({ b, M }) {
  const w = M.wood, pale = M.pale, t = (k = 1.2) => T(k, uid(), .2), bench = (x, z, L, ry, h = .36, d = .30) => { const m = trs(x, Y, z, 0, ry); b.add(chamfer(L, .045, d, { r: .008, seed: uid(), jitter: .003 }), pale, m.clone().multiply(trs(0, h, 0)), { tint: t(.75) }); for (const s of [-1, 1]) { for (const e of [-1, 1]) b.add(chamfer(.05, h, .05, { r: .006, seed: uid() }), pale, m.clone().multiply(trs(s * (L / 2 - .16), h / 2 - .01, e * (d / 2 - .05), 0, 0, s * .10)), { tint: t(.65) }); b.add(chamfer(.04, .05, d - .06, { r: .005, seed: uid() }), pale, m.clone().multiply(trs(s * (L / 2 - .175), h * .55, 0)), { tint: t(.6) }); } };
  bench(-5.86, -2.55, 1.55, .05); bench(-8.2, -.4, 1.9, -.03, .40, .34);
  { // trough hewn from one log on splayed legs, right behind the columns of the third bay
    const x = -10.72, z = -2.86, L = 2.05, m = trs(x, Y, z, 0, .02); const pts = [[-.20, .56], [-.21, .74], [-.155, .755], [-.125, .63], [.125, .63], [.155, .755], [.21, .74], [.20, .56], [.12, .47], [-.12, .47]]; b.add(prism(pts, L, { plane: 'zy', r: .018, grain: 'x', seed: 3 }), pale, m, { tint: [.62, .60, .58] }); for (const s of [-1, 1]) b.add(chamfer(.10, .24, .27, { r: .02, seed: uid() }), pale, m.clone().multiply(trs(s * (L / 2 - .07), .64, 0)), { tint: [.6, .57, .54] });
    for (const s of [-1, 1]) for (const e of [-1, 1]) b.add(logGeo([x + s * (L / 2 - .28), Y + .50, z + e * .09], [x + s * (L / 2 - .20), Y - .01, z + e * .24], .058, .05, 9, uid()), w, null, { tint: t(1.6) });
  }
  { // timber frame of a loom-like press with cross pieces, a hanging rope and tackle
    const x0 = -11.50, x1 = -10.35, z = -2.30; for (const x of [x0, x1]) b.add(chamfer(.12, 2.15, .12, { r: .012, seed: uid(), jitter: .004 }), w, trs(x, Y + 1.075, z), { tint: t(1.3) }); for (const [y, h] of [[1.98, .13], [1.42, .09], [.40, .10]]) b.add(chamfer(x1 - x0 + .30, h, .09, { r: .01, seed: uid(), jitter: .003 }), w, trs((x0 + x1) / 2, Y + y, z + .015, 0, 0, (rnd(y) - .5) * .02), { tint: t(1.4) });
    for (let i = 0; i < 5; i++) { const L = 1.45 + rnd(i, 2) * .3; b.add(chamfer(.19 + rnd(i) * .05, L, .03, { r: .005, seed: uid() }), pale, trs(x0 + .24 + i * .25, Y + L / 2 * .987 - .012, z - .21 - i * .012, .16, 0, (rnd(i, 4) - .5) * .06), { tint: t(.52) }); } // boards leaning on it
    b.add(rope([[x0 + .45, Y + 1.92, z + .07], [x0 + .46, Y + 1.5, z + .09], [x0 + .52, Y + 1.02, z + .10], [x0 + .50, Y + .86, z + .12]], .011, { seed: 2 }), M.straw, null, { tint: [.62, .60, .56], userData: { gi: false } }); for (let k = 0; k < 4; k++) b.add(new THREE.TorusGeometry(.105 + k * .009, .012, 6, 20), M.straw, trs(x0 + .74, Y + 1.33 - k * .012, z + .075 + k * .012, .1), { tint: [.60, .57, .52], userData: { gi: false } });
  }
  carrier({ b, M }, trs(-13.05, Y, -2.25, -.24, .30)); carrier({ b, M }, trs(-13.75, Y, -1.85, -.22, .75));
  for (const [x, z, r, L, ry] of [[-12.55, -.3, .17, 1.5, .1], [-12.60, .05, .15, 1.35, -.05], [-12.5, -.12, .15, 1.4, .02]]) { const y = Y + (z === -.12 ? .43 : r); b.add(new THREE.CylinderGeometry(r, r, L, 16).rotateZ(Math.PI / 2), M.straw, trs(x, y, z, 0, ry), { tint: [.62, .60, .56] }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(r * (.30 + k * .28), .013, 5, 16).rotateY(Math.PI / 2), M.straw, trs(x + s * (L / 2 + .002), y, z, 0, ry), { tint: [.45, .42, .38], userData: { gi: false } }); } // rolled mats
  { // ox yoke hung on the last column, coil of rope below
    const x = LX[4], z = Z - .115; b.add(new THREE.TorusGeometry(.20, .035, 7, 16, Math.PI * 1.1), pale, trs(x, 2.42, z, 0, 0, -.12), { tint: [.6, .5, .42] }); b.add(chamfer(.03, .03, .12, { r: .004 }), M.iron, trs(x, 2.66, z + .02), { tint: [1, 1, 1] });
    b.add(new THREE.TorusGeometry(.12, .014, 6, 18), M.straw, trs(LX[3], 2.05, z, 0, 0), { tint: [.55, .53, .48], userData: { gi: false } }); }
  // big jar and a wooden mortar at the back of the second bay
  jar({ b, M }, -8.95, .42, .30, .62); jar({ b, M }, -7.55, .55, .24, .46); b.add(lathe([[.17, 0], [.21, .10], [.17, .26], [.20, .46], [.235, .60], [.205, .605], [.12, .40], [0, .34]], 22, { wob: .02, seed: 4 }), pale, trs(-7.45, Y, -.62), { tint: [.6, .55, .5] }); b.add(logGeo([-7.42, Y + .36, -.6], [-7.12, Y + 1.32, -.36], .045, .035, 9, 3), pale, null, { tint: [.8, .75, .68] });
}
function jar({ b, M }, x, z, r, h, y = Y) { b.add(lathe([[r * .55, 0], [r * .80, h * .20], [r, h * .55], [r * .92, h * .80], [r * .68, h * .94], [r * .72, h], [r * .62, h], [r * .6, h * .9]], 26, { wob: .008, seed: x }), M.satin, trs(x, y, z), { tint: [.060, .034, .022] }); b.add(lathe([[r * .76, 0], [r * .78, .03], [r * .5, .06], [.03, .075], [.03, .10], [0, .10]], 22, { seed: 2 }), M.satin, trs(x, y + h, z), { tint: [.055, .032, .022] }); }
/** A-frame carrier (jige) leaning on its stick. */
function carrier({ b, M }, m) { const t = () => T(1.25, uid(), .2), log = (a, c, r, s = r) => b.add(logGeo(a, c, r, s, 8, uid()), M.pale, m, { tint: t().map((v) => v * .55) }); for (const s of [-1, 1]) { log([s * .20, 0, 0], [s * .085, 1.12, 0], .026, .020); log([s * .165, .38, 0], [s * .20, .56, .42], .018, .013); } for (const [y, w] of [[.30, .17], [.55, .145], [.80, .12], [1.0, .10]]) log([-w, y, 0], [w, y, 0], .013); log([.02, 0, -.42], [0, .92, -.02], .016, .014); b.add(chamfer(.24, .42, .035, { r: .012, seed: 3 }), M.straw, m.clone().multiply(trs(0, .66, -.03)), { tint: [.55, .52, .47] }); }

/** West of the side gate wall the row is closed: brick foot, plaster, rails, plank doors and small lattice windows by turns. */
function closed(K) {
  const { b, M, E, W, D } = K, w = W('-z', Z), xs = LX.slice(4), n = xs.length; xs.forEach((x, i) => { if (i) col(K, x, Z, 3.24, 1, .09); });
  for (let i = 0; i < n - 1; i++) {
    const a = xs[i + 1] + .09, c = xs[i] - (i ? .09 : .02), m = (a + c) / 2, lm = i < 5 ? 7 : 0, kind = ['window', 'door', 'plain', 'window', 'door', 'plain'][i % 6]; w.rail(a, c, 3.10, 3.24, { th: .10, k: 1.1 }); w.panel(a, c, 3.23, TOP, { mat: E.ochre, off: .03, lm: 0 });
    if (kind === 'door') { const dw = 1.36; for (const [p, q] of [[a, m - dw / 2 - .10], [m + dw / 2 + .10, c]]) { blockFace(w, p, q, Y - .01, 1.02, { off: .06, cap: .02, lm }); w.panel(p, q, 1.0, 3.11, { mat: E.ochre, off: .036, stain: foot(.35, .6, 3.1), lm }); w.rail(p, q, 2.02, 2.13, { th: .055, k: 1.1 }); } for (const s of [-1, 1]) w.post(m + s * (dw / 2 + .05), .10, Y, 3.11, { th: .08, k: 1.15 }); w.rail(m - dw / 2, m + dw / 2, 2.62, 2.74, { th: .08, k: 1.1 }); w.panel(m - dw / 2, m + dw / 2, 2.73, 3.11, { mat: E.ochre, off: .036, lm: 0 }); w.rail(m - dw / 2, m + dw / 2, Y, Y + .13, { th: .10, k: 1 }); for (const s of [-1, 1]) D.plank(s < 0 ? w.at(m + dw / 2 - .004, Y + .135, .03) : w.at(m - dw / 2 + .004, Y + .135, .03, 0, -1), { w: dw / 2 - .006, h: 2.62 - Y - .14, n: 3, mat: M.wood, k: 1.45, seed: i * 2 + (s > 0 ? 1 : 0) + 60 }); back(K, w, m - dw / 2, m + dw / 2, Y + .1, 2.64); continue; }
    blockFace(w, a, c, Y - .01, 1.02, { off: .06, cap: .02, lm }); w.rail(a, c, 1.00, 1.11, { off: .012, th: .062, k: 1.1 }); w.panel(a, c, 1.10, 3.11, { mat: E.ochre, off: .036, stain: foot(.35, .6, 3.1), lm }); w.post(m, .11, 1.11, 3.11, { th: .058, k: 1.1 }); for (const [p, q] of [[a, m - .055], [m + .055, c]]) w.rail(p, q, 2.02, 2.13, { th: .054, k: 1.1 });
    if (kind === 'window') { const cx = (m + c) / 2, ww = .66, hw = .52; w.frame(cx, ww, 2.24, hw, { j: .05, th: .085, k: 1.1 }); dullLeaf(D, E, w.at(cx + ww / 2 - .003, 2.243, .062), { w: ww - .006, h: hw - .006, bands: [0, 9, 0], pitch: .045, stile: .036, ring: false, hinge: false, seed: 80 + i, k: .9 }); }
  }
  { const e = W('-x', ROW.L.x0); e.panel(Z, 1.1, Y, 3.24, { mat: E.ochre, off: .03, stain: foot(.5, .6, 3.24), lm: 0 }); for (const z of [Z + .08, -1.0, 1.05]) e.post(z, .17, Y, 3.24, { th: .07 }); for (const y of [Y, 2.02, 3.08]) e.rail(Z + .16, .97, y, y + .13, { th: .055 }); }
}

// ------------------------------------------------------------------ right row and east wing
/** Door leaf papered white on the side one sees when it stands open. Local frame like Doors.leaf (hinge at x = 0). */
function whiteLeaf({ b, M, E }, m, w, h, seed, panel = .50) {
  const t = (k = 1) => T(k * .95, uid(), .14), add = (g, mt, x, y, z, o) => b.add(g, mt, m.clone().multiply(trs(x, y, z)), o), D = .032; for (const x of [.018, w - .018]) add(chamfer(.036, h, D, { r: .004, seed: uid() }), M.dark, x, h / 2, 0, { tint: t(1.5) }); for (const y of [.022, panel, h - .018]) add(chamfer(w - .07, .042, D - .002, { r: .004, seed: uid() }), M.dark, w / 2, y, 0, { tint: t(1.5) });
  add(chamfer(w - .07, panel - .03, .012, { r: .002, seed: uid(), grain: 'x' }), M.dark, w / 2, panel / 2 + .01, 0, { tint: t(1.7) }); const g = new THREE.PlaneGeometry(w - .008, h - panel - .004, 1, 1), uv = g.attributes.uv, c = seed % 4; for (let i = 0; i < uv.count; i++) uv.setX(i, (c + .01 + uv.getX(i) * .98) / 4); add(g, E.leaf, w / 2, (h + panel) / 2, D / 2 + .0015, { tint: [1, 1, 1] }); add(new THREE.PlaneGeometry(w - .06, h - panel - .06).rotateY(Math.PI), E.leaf, w / 2, (h + panel) / 2, -.004, { tint: [.9, .88, .84] });
  add(new THREE.TorusGeometry(.026, .0036, 6, 18), M.iron, w - .055, h - .10, D / 2 + .010, { tint: [1, .9, .8], userData: { gi: false } }); add(new THREE.CylinderGeometry(.013, .015, .006, 10).rotateX(Math.PI / 2), M.iron, w - .055, h - .076, D / 2 + .003, { tint: [1, .9, .8], userData: { gi: false } });
}
/** Two sagging white ropes across an open door. */
function ropes({ b, M }, w, x0, x1, ys, t = .03) { for (const y of ys) { const P2 = Array.from({ length: 9 }, (_, i) => { const u = i / 8, v = new THREE.Vector3().setFromMatrixPosition(w.at(mix(x0, x1, u), y - Math.sin(u * Math.PI) * .10, t)); return [v.x, v.y, v.z]; }); b.add(rope(P2, .0062, { seg: 20, sides: 6 }), M.cloth, null, { tint: [.60, .58, .53], userData: { gi: false } }); } }
/** Closed room behind an opening: plaster on three sides, boards, dark ceiling. Box in world coordinates; `open` = side without a wall. */
function room({ b, M, E, W }, x0, x1, z0, z1, y0, y1, open, { lm = 6, tone = 1 } = {}) {
  const S = { '-z': [W('-z', z1), x0, x1, '-z'], '+z': [W('+z', z0), x0, x1, '+z'], '-x': [W('-x', x1), z0, z1, '-x'], '+x': [W('+x', x0), z0, z1, '+x'] }; for (const [k, [w, p, q]] of Object.entries(S)) { if ({ '-z': '+z', '+z': '-z', '-x': '+x', '+x': '-x' }[k] === open) continue; w.panel(p, q, y0, y1, { mat: E.ochre, off: 0, stain: foot(.3, .35, y1), lm, tone }); w.rail(p, q, y0 + (y1 - y0) * .56, y0 + (y1 - y0) * .56 + .11, { th: .05, k: .95 }); w.post((p + q) / 2, .12, y0, y1, { th: .055, k: .95 }); w.rail(p, q, y0, y0 + .10, { th: .05, k: .9 }); }
  const n = Math.round((x1 - x0) / .24); for (let i = 0; i < n; i++) b.add(chamfer((x1 - x0) / n - .004, .04, z1 - z0, { r: .003, seed: uid() % 991, skip: ['-y'] }), M.pale, trs(x0 + (i + .5) * (x1 - x0) / n, y0 - .02, (z0 + z1) / 2), { tint: T(.42, uid(), .2) }); b.add(sheet({ x0, x1, y0: 0, y1: z1 - z0, step: 1.2, flip: true }), M.dark, trs(0, y1, z1, -Math.PI / 2), { tint: [1, 1, 1] });
}
/** Paper box lamp on the floor: the light of a room. */
function lamp({ b, M, E }, x, y, z, s = 1) { const w = .21 * s, h = .40 * s; b.add(new THREE.BoxGeometry(w - .02, h - .06, w - .02), E.lampPaper, trs(x, y + h / 2 + .03, z)); for (const a of [-1, 1]) { for (const c of [-1, 1]) b.add(chamfer(.016, h + .05, .016, { r: .003 }), M.dark, trs(x + a * w / 2, y + h / 2 + .02, z + c * w / 2), { tint: [1.2, 1.1, 1], userData: { gi: false } }); } for (const q of [.03, h * .5, h + .03]) { for (const a of [-1, 1]) { b.add(chamfer(w, .012, .012, { r: .002 }), M.dark, trs(x, y + q, z + a * w / 2), { tint: [1.2, 1.1, 1], userData: { gi: false } }); b.add(chamfer(.012, .012, w, { r: .002 }), M.dark, trs(x + a * w / 2, y + q, z), { tint: [1.2, 1.1, 1], userData: { gi: false } }); } } }
/** Low chest with iron fittings. */
function chest({ b, M }, x, y, z, w, h, d, ry = 0, k = 1.6) { const m = trs(x, y, z, 0, ry), add = (g, mt, a, c, e, o) => b.add(g, mt, m.clone().multiply(trs(a, c, e)), o); add(chamfer(w, h, d, { r: .006, seed: uid() }), M.dark, 0, h / 2 + .06, 0, { tint: T(k) }); add(chamfer(w + .06, .028, d + .04, { r: .006, seed: uid() }), M.dark, 0, h + .074, 0, { tint: T(k * 1.1) }); for (const s of [-1, 1]) add(chamfer(.06, .07, d, { r: .005 }), M.dark, s * (w / 2 - .05), .03, 0, { tint: T(k) }); for (const s of [1, -1]) { add(chamfer(.10, .12, .004, { r: .001 }), M.iron, 0, h * .62, s * (d / 2 + .003), { tint: [2.2, 1.6, .9], userData: { gi: false } }); for (const e of [-1, 1]) add(chamfer(.05, .09, .004, { r: .001 }), M.iron, e * w * .36, h * .8, s * (d / 2 + .003), { tint: [2.2, 1.6, .9], userData: { gi: false } }); } }
const seat = ({ b, M }, x, y, z, c, ry = 0) => b.add(pad(.52, .09, .52, { seed: x * 7, nx: 10, nd: 10, ny: 3 }), M.cloth, trs(x, y + .045, z, 0, ry), { tint: c });

const back = (K, w, p, q, y0, y1, t = -.03) => K.b.add(sheet({ x0: Math.min(p * w.s, q * w.s), x1: Math.max(p * w.s, q * w.s), y0, y1, step: 3 }), K.M.wood, w.at(0, 0, t), { tint: [.25, .25, .25] });
/** Front of a bay on a yard wall: brick foot, sill, head rail, plaster above; plaster left and right of the opening [o0, o1]. */
function bay({ E }, w, a, c, o0, o1, { sill = YD, head = YL, lm = 9 } = {}) {
  blockFace(w, a, c, Y - .01, sill - .10, { off: .07, cap: .02, lm }); w.rail(a, c, sill - .115, sill, { off: -.02, th: .125, k: 1.15 }); w.rail(a, c, head, head + .115, { th: .095, k: 1.15 }); w.panel(a, c, head + .10, TOP, { mat: E.ochre, off: .040, stain: foot(.1, .3, TOP), lm }); for (const [p, q, s] of [[a, o0, -1], [o1, c, 1]]) if (q - p > .05) { w.panel(p, q, sill - .01, head + .01, { mat: E.ochre, off: .040, stain: foot(.3, .5, head), lm }); w.post(s < 0 ? q - .035 : p + .035, .07, sill, head, { th: .085, k: 1.2 }); }
}

export function rooms(K) {
  const { b, M, E, W, D } = K, w = W('-z', Z);
  platform(b, M, { ...P.rowR, z1: 1.2 }, { top: E.floor, foot: .36, sides: 'N', course: .30, w: .34, lm: 8 }); platform(b, M, { ...P.wingE, z1: -4.25 - .34 }, { top: E.floor, foot: .36, sides: 'NW', course: .30, w: .34, lm: 8 }); b.add(chamfer(.334, .236, .336, { r: .014, seed: 77, jitter: .004 }), M.graniteSnow, trs(13.27, .480, -4.42), { tint: [.98, .97, .95] }); b.add(sheet({ x0: 13.44, x1: 18.5, y0: 0, y1: .36, step: 1 }), E.floor, trs(0, .589, -4.25, -Math.PI / 2), { tint: [1.25, 1.22, 1.15] });
  for (const x of RC.slice(1, 4)) col(K, x, Z, 3.36); for (const z of WZ) col(K, WX, z, 3.27, 1);
  // bay 1, beside the gate: white leaves folded back, lamp-lit room behind two ropes
  bay(K, w, RC[0] - .30, RC[1] - .08, 5.42, 6.26); room(K, 4.72, 6.80, Z + .03, -.75, YD, 3.12, '-z'); whiteLeaf(K, w.at(6.28, YD + .01, .105, .10, -1), .50, YL - YD - .03, 1); whiteLeaf(K, w.at(5.40, YD + .01, .105, -.06), .47, YL - YD - .03, 2); ropes(K, w, 5.43, 6.25, [1.62, 1.28]);
  lamp(K, 6.35, YD, -1.35); chest(K, 5.55, YD, -1.02, .95, .62, .42, 0); seat(K, 5.75, YD, -2.0, [.17, .035, .035], .1); chest(K, 5.05, YD, -1.9, .5, .24, .38, 1.5, 1.3);
  // bay 2: white leaves open, lattice doors behind them closed and lit
  bay(K, w, RC[1] + .08, RC[2] - .08, 7.62, 8.62); whiteLeaf(K, w.at(8.64, YD + .01, .105, .05, -1), .52, YL - YD - .03, 3); whiteLeaf(K, w.at(7.60, YD + .01, .105, -.22), .52, YL - YD - .03, 4); D.pair(w, 8.12, YD + .004, .99, YL - YD - .008, { t: -.02, panel: .30, bands: [3, 5, 3], k: 1.0 }, { seed: 31, lamp: [.85, .3] }, { seed: 32, lamp: [.9, .35], flowers: true }); back(K, w, 7.55, 8.70, YD - .02, YL + .02, -.062);
  // bay 3: narrow plank door, one leaf open into a dark store
  bay(K, w, RC[2] + .08, RC[3] - .08, 9.62, 10.62); room(K, RC[2] + .02, RC[3] - .02, Z + .03, -1.2, YD, 3.12, '-z', { lm: 0 }); D.plank(w.at(10.60, YD + .008, .03), { w: .485, h: YL - YD - .016, n: 3, mat: M.dark, k: 2.0, seed: 91, both: true }); D.plank(w.at(9.64, YD + .008, .06, 1.9, -1), { w: .485, h: YL - YD - .016, n: 3, mat: M.dark, k: 2.0, seed: 92, both: true }); jar(K, 10.05, -1.7, .26, .52, YD); jar(K, 9.62, -1.95, .20, .38, YD);
  corner(K); wing(K);
}
/** Inner corner: raised boards under the valley, open towards the yard, doors at the back. */
function corner({ b, M, E, W, D }) {
  const K = { b, M, E, W, D }, x0 = RC[3] + .05, x1 = 15.7, z0 = WZ[0] + .02, z1 = -1.75, y = YD; for (let i = 0; i < 18; i++) { const d = (x1 - x0) / 18, x = x0 + (i + .5) * d, zf = x < WX - .1 ? Z + .02 : z0; b.add(chamfer(d - .004, .05, z1 - zf, { r: .004, seed: uid() % 991, skip: ['-y'] }), M.pale, trs(x, y - .025, (z1 + zf) / 2), { tint: T(.50, uid(), .2) }); }
  b.add(beamBox(x0, y - .20, Z - .05, WX - .06, y - .045, Z + .07, { r: .01 }), M.wood, null, { tint: T(1.2) }); b.add(beamBox(WX - .06, y - .20, z0 - .02, WX + .06, y - .045, Z + .07, { r: .01 }), M.wood, null, { tint: T(1.2) }); const w = W('-z', z1); w.panel(x0, x1, y, 3.3, { mat: E.ochre, off: 0, stain: foot(.3, .4, 3.2), lm: 6 }); w.rail(x0, x1, YL, YL + .11, { th: .07 }); w.post(12.9, .14, y, 3.3, { th: .07 }); D.plank(w.at(12.68, y + .01, .03), { w: .62, h: 1.80, n: 3, mat: M.dark, k: 1.8, seed: 95 }); w.post(12.72, .06, y, YL, { th: .06 }); w.post(12.03, .06, y, YL, { th: .06 }); whiteLeaf(K, w.at(14.25, y + .01, .05), .56, 1.80, 6);
  const e = W('-x', x1); e.panel(z0, z1, y, 3.3, { mat: E.ochre, off: 0, stain: foot(.3, .4, 3.2), lm: 0 }); const s = W('+x', RC[3] + .06); s.panel(Z, z1, y, 3.3, { mat: E.ochre, off: 0, stain: foot(.3, .4, 3.2), lm: 6 }); s.rail(Z, z1, 1.98, 2.09, { th: .05 }); const n = W('+z', WZ[0] + .03); n.panel(WX, x1, y, 3.3, { mat: E.ochre, off: 0, lm: 0 }); b.add(sheet({ x0: RC[3], x1, y0: 0, y1: z1 - WZ[0], step: 1.5, flip: true }), M.dark, trs(0, 3.24, z1, -Math.PI / 2), { tint: [1, 1, 1] }); b.add(beamBox(RC[3], 3.10, Z - .06, WX + .06, 3.24, Z + .06, { r: .01 }), M.wood, null, { tint: T(1.1) }); b.add(beamBox(WX - .06, 3.10, WZ[0], WX + .06, 3.24, Z, { r: .01 }), M.wood, null, { tint: T(1.1) }); chest(K, 13.7, y, -2.05, .8, .34, .4, 0, 1.4); chest(K, 15.25, y, -3.9, .85, .40, .42, -Math.PI / 2, 1.3); whiteLeaf(K, W('-z', Z).at(11.57, y + .01, .02, .10, -1), .50, YL - y - .03, 8); e.rail(z0, z1, YL - .2, YL - .09, { th: .06 }); D.plank(e.at(-2.72, y + .01, .03), { w: .66, h: 1.72, n: 3, mat: M.dark, k: 1.7, seed: 99 });
}
/** East wing, facing the yard (-X): lit room with white leaves, open cell with a table, closed plank door. */
function wing(K) {
  const { b, M, E, W, D } = K, w = W('-x', WX), [z0, z1, z2, z3] = WZ, hw = YL - YD - .03;
  bay(K, w, z1 + .08, z0 - .08, -6.38, -5.36); room(K, WX + .03, 16.2, z1 + .05, z0 - .05, YD, 3.12, '-x'); whiteLeaf(K, w.at(-5.34, YD + .01, .105, -.07), .54, hw, 5); whiteLeaf(K, w.at(-6.40, YD + .01, .105, .10, -1), .54, hw, 7); ropes(K, w, -6.36, -5.38, [1.50]);
  lamp(K, 15.55, YD, -5.25, 1.1); chest(K, 15.85, YD, -6.15, 1.0, .95, .45, -Math.PI / 2, 1.2); chest(K, 14.75, YD, -6.7, .62, .26, .42, 0, 1.5); seat(K, 14.9, YD, -5.9, [.045, .055, .085], .2);
  // open cell: table with a pale top, plaster and beam behind
  bay(K, w, z2 + .08, z1 - .08, -9.05, -7.62); room(K, WX + .03, 16.0, z2 + .05, z1 - .05, YD, 3.12, '-x', { lm: 6 }); D.plank(w.at(-7.60, YD + .008, .07, -.35), { w: .70, h: hw, n: 3, mat: M.dark, k: 2.2, seed: 96, both: true }); D.plank(w.at(-9.07, YD + .008, .07, .12, -1), { w: .70, h: hw, n: 3, mat: M.dark, k: 2.2, seed: 97, both: true });
  { const x = 14.42; box(K, trs(x, YD + .66, -8.33), .52, .045, 1.38, M.pale, T(.8)); box(K, trs(x - .22, YD + .32, -8.33), .03, .60, 1.30, M.dark, T(1.2)); for (const [z, s] of [[-7.85, 1], [-8.2, .8], [-8.72, 1.1]]) b.add(lathe([[.05 * s, 0], [.09 * s, .02], [.115 * s, .075 * s], [.105 * s, .078 * s], [.07 * s, .03], [0, .025]], 18, {}), M.satin, trs(x - .02, YD + .683, z), { tint: [.50, .47, .40] }); box(K, trs(x + .05, YD + .74, -8.50), .24, .11, .3, M.pale, T(.55)); jar(K, 15.55, -9.05, .24, .5, YD); jar(K, 15.6, -8.5, .20, .4, YD); }
  // plaster field and closed plank leaf at the north end
  bay(K, w, z3 + .08, z2 - .08, -10.58, -9.62); D.plank(w.at(-9.64, YD + .008, .05, 0, -1), { w: .93, h: hw, n: 4, mat: M.dark, k: 2.2, seed: 98 }); back(K, w, -10.62, -9.60, YD - .02, YL + .02);
  const n = W('-z', z3); blockFace(n, WX + .1, 18, Y - .01, YD - .1, { off: .06, cap: .02, lm: 6 }); n.rail(WX + .1, 18, YD - .115, YD, { th: .09 }); n.panel(WX + .09, 18, YD - .01, 3.3, { mat: E.ochre, off: .036, stain: foot(.3, .5, 3.3), lm: 6 }); for (const x of [16, 17.92]) n.post(x, .16, Y, 3.24, { th: .085 }); n.rail(WX + .1, 15.92, 2.05, 2.16, { th: .055 }); n.rail(16.08, 17.84, 2.05, 2.16, { th: .055 }); n.rail(WX + .1, 18, 3.10, 3.24, { th: .09 });
  for (const [d, at, p, q] of [['+x', 18, z3, 1.1], ['+x', ROW.R.x1 + .05, Z, 1.1]]) W(d, at).panel(p, q, Y, 3.3, { mat: E.ochre, off: 0, step: .6, lm: 0 });
}
