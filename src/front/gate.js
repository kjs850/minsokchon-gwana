// Yongguamun, ground level: stone floor, steps, granite pillars, carved capitals, girders and joists, loft boards, side walls, stair, bridge.
import * as THREE from 'three/webgpu';
import { GATE, FLIGHTS, PLATFORMS, LEVEL } from '../core/layout.js';
import { trs, rnd, mix, chamfer, beamBox, woodTint, uid, sheet, stoneTint, stonePillar, blockFace, kerb, flight, foot, prism } from '../kit/index.js';
import { carved, carvedMat } from './carve.js';

/** timber tint of this module: a little darker and greyer than the plain wood */
export const T = (k = 1, s = uid(), v = .16) => woodTint(k * .88, s, v).map((c, i) => c * [.95, 1, 1.07][i]);
export const PL = GATE.y + GATE.pillar.h, Y0 = 3.02, YJ = 3.105, YB = 3.285, YF = GATE.floorY;      // pillar top, underside of the girders, joists, boards; loft floor
export const HOLE = { x0: GATE.stair.x - GATE.stair.w / 2 - .10, x1: GATE.stair.x + GATE.stair.w / 2 + .10, z0: GATE.stair.zTop - 1.27, z1: GATE.stair.zTop + .06 };
const X = GATE.x, Z = [GATE.zF, GATE.zB], B = GATE.balcony;

export function buildGateBase({ b, M, W, E }) {
  const C = carvedMat(), P = PLATFORMS[0], f = FLIGHTS[0], w = M.wood;
  // --- floor: trodden lime floor between granite kerbs; the steps bring their own top stones
  kerb(b, M, [P.x1, P.z0], [P.x0, P.z0], { y: P.y, h: .26, w: .34, inward: [0, 1], len: 1.9, mat: M.graniteSnow });
  for (const [a, c] of [[P.x0, f.x0], [f.x1, P.x1]]) kerb(b, M, [a, P.z1], [c, P.z1], { y: P.y, h: .30, w: .34, inward: [0, -1], mat: M.graniteSnow });
  b.add(sheet({ x0: P.x0, x1: P.x1, y0: 0, y1: P.z1 - P.z0 - .60, step: .8 }), E.floor, trs(0, P.y - .012, P.z1 - .30, -Math.PI / 2), { lm: 10, tint: [1, 1, 1] });
  flight(b, M, f);
  for (const s of [-1, 1]) { const q = (a, c) => [s * a, s * c].sort((m, n) => m - n), [a, c] = q(4.925, 4.995), [d, e] = q(4.88, 5.04); b.add(beamBox(a, .38, P.z0 + .30, c, .5945, 1.18, { r: .006, wane: .004 }), M.stone, null, { tint: [.92, .90, .88] }); b.add(beamBox(d, .34, P.z0 + .03, e, .535, P.z0 + .36, {}), M.stone, null, { tint: [.7, .69, .68] }); } // edge stone taking up the 2 cm step to the floors of the rows, filler under the joint of the kerbs
  { // solid cores inside steps and kerbs: the ground is cut away under the platforms, open joints would show the sky
    const core = (x0, y0, z0, x1, y1, z1) => b.add(beamBox(x0, y0, z0, x1, y1, z1, {}), M.stone, null, { tint: [.55, .54, .53] }), dy = (f.y0 - f.y1) / f.n, dz = (f.z1 - f.z0) / (f.n - 1);
    for (let i = 0; i < f.n; i++) core(f.x0 + .02, f.y0 - dy * (i + 1) - .04, f.z0 + dz * i - .30, f.x1 - .02, f.y0 - dy * i - .035, f.z0 + dz * i - .04);
    core(f.x1 - .03, -.10, 1.40, f.x1 + .07, .365, 1.82); core(f.x1 + .03, -.10, 1.42, f.x1 + .30, .405, 1.95); core(P.x0 + .02, .30, P.z0 + .05, P.x1 - .02, P.y - .04, P.z0 + .28);
    const [, l, rr, e] = PLATFORMS; core(l.x0 + .06, .34, l.z0 + .05, l.x1 - .02, .555, l.z0 + .28); core(rr.x0 + .02, .34, rr.z0 + .05, e.x0 + .10, .555, rr.z0 + .28); core(e.x0 + .05, .34, e.z0 + .06, e.x0 + .28, .555, e.z1 + .02); core(e.x0 + .06, .34, e.z0 + .05, e.x1 - .06, .555, e.z0 + .28);
  }
  { // small board bridge down to the middle yard
    const x0 = -.60, x1 = .60, z0 = P.z0 + .06, z1 = P.z0 - .80, y0 = P.y + .030, y1 = LEVEL.mid + .035, n = 8, a = Math.atan2(y0 - y1, z0 - z1); for (let i = 0; i < n; i++) { const t = (i + .5) / n, d = (z0 - z1) / n; b.add(chamfer(x1 - x0 + (rnd(i, 3) - .5) * .03, .034, d - .010, { r: .005, seed: i + 40, jitter: .002 }), M.paleSnow, trs((rnd(i, 4) - .5) * .02, mix(y0, y1, t), mix(z0, z1, t), -a, (rnd(i, 5) - .5) * .008), { tint: T(1.05, i + 900) }); } for (const x of [x0 + .10, x1 - .10]) b.add(beamBox(x - .035, -.035, z1 - z0, x + .035, .03, 0, {}), w, trs(0, y0 - .045, z0, -a), { tint: T(.8) });
  }
  // --- pillars, capitals
  for (const x of X) for (const z of Z) {
    stonePillar(b, M, { x, z, y0: P.y - .02, h: GATE.pillar.h + .02, base: GATE.pillar.base, top: GATE.pillar.top });
    const k = 1.12 + rnd(x, z) * .2, cap = (ry, t, s) => b.add(carved('cap', { t, r: .010, seed: uid() % 9 }), C, trs(x, PL + .002, z, 0, ry, 0, s, (Y0 - PL) / .49, 1), { tint: T(k, uid(), .1), userData: { gi: false } });
    b.add(chamfer(.31, Y0 - PL + .02, .31, { r: .02, seed: uid() }), w, trs(x, (Y0 + PL) / 2, z), { tint: T(.85) }); cap(0, .19, 1); cap(Math.PI / 2, .19, 1);
    { const g = new THREE.Mesh(new THREE.BoxGeometry(.56, Y0 - PL, .56)); g.position.set(x, (Y0 + PL) / 2, z); g.visible = false; g.material = w; g.userData.giOnly = true; E.stand.push(g); }
  }
  // --- girders over the pillars, cantilevers, joists, edge beams
  for (const z of Z) for (let i = 0; i < 3; i++) b.add(beamBox(i ? X[i] : X[0] - .12, Y0, z - .12, i < 2 ? X[i + 1] : X[3] + .12, YB, z + .12, { r: .016, wane: .008 }), w, null, { tint: T(.95) });
  for (const x of X) { // the cantilevers under the ends of the galleries stay behind the end of the balcony floor
    const q = [[B.z0 + .06, B.z1 - .06, x - .115, x + .115]]; if (Math.abs(x) > 4) { const o = B.x1 - .006, i = Math.abs(x) - .115, c = x > 0 ? [i, o] : [-o, -i]; q[0][0] = Z[1] - .2; q[0][1] = Z[0] + .2; q.push([B.z0 + .06, Z[1] - .2, ...c], [Z[0] + .2, B.z1 - .06, ...c]); }
    for (const [z0, z1, a, c] of q) b.add(beamBox(a, Y0 + .004, z0, c, YB - .004, z1, { r: .016, wane: .008 }), w, null, { tint: T(.95) });
  }
  const js = []; for (let i = 0; i < 3; i++) { const L = X[i + 1] - X[i], n = i === 1 ? 6 : 4; for (let k = 1; k < n; k++) js.push(X[i] + L * k / n); }
  for (const x of js) { const cut = x > HOLE.x0 - .06 && x < HOLE.x1 + .06; for (const [a, c] of cut ? [[B.z0 + .07, HOLE.z0], [HOLE.z1, B.z1 - .07]] : [[B.z0 + .07, B.z1 - .07]]) b.add(beamBox(x - .062, YJ, a, x + .062, YB, c, { r: .012, wane: .010 }), w, null, { tint: T(1.55, uid(), .24) }); }
  for (const z of [HOLE.z0, HOLE.z1]) b.add(beamBox(X[0], YJ - .02, z - .05, X[1], YB, z + .05, { r: .01 }), w, null, { tint: T(1.1) });
  for (const z of [B.z0 + .06, B.z1 - .06]) for (const [a, c] of [[B.x0, -.9], [-.9, B.x1]]) b.add(beamBox(a, Y0 + .012, z - .06, c, 3.20, z + .06, { r: .012, wane: .006 }), w, null, { tint: T(.95) });
  { // boards of the loft: they show from below between the joists
    let z = B.z0 + .012, i = 0; while (z < B.z1 - .05) { const d = Math.min(.20 + rnd(i, 71) * .10, B.z1 - .012 - z), cut = z + d > HOLE.z0 && z < HOLE.z1; const spans = []; let x = B.x0 + .012; const J = [-2.6 + rnd(i, 2) * 1.2, .4 + rnd(i, 3) * 1.6, B.x1 - .012]; for (const e of J) { spans.push([x, e]); x = e; } for (const [a, c] of spans) for (const [p, q] of cut && a < HOLE.x1 && c > HOLE.x0 ? [[a, HOLE.x0], [HOLE.x1, c]] : [[a, c]]) if (q - p > .05) b.add(chamfer(q - p - .004, YF - YB, d - .006, { r: .003, seed: uid() % 997, grain: 'x' }), M.paleSnow, trs((p + q) / 2, (YF + YB) / 2, z + d / 2), { tint: T(.50, uid(), .26) }); z += d; i++; }
  }
  // --- side walls between the pillars: brick foot, ochre plaster, dark post and rail (seen from the passage; the rows lie behind)
  for (const s of [-1, 1]) for (const [dir, off] of [[s > 0 ? '-x' : '+x', 0], [s > 0 ? '+x' : '-x', 1]]) {
    const wl = W(dir, s * X[3]), z0 = GATE.zB + .25, z1 = GATE.zF - .25, zm = -1.25, yb = 1.02; if (!off) blockFace(wl, z0, z1, P.y - .01, yb, { off: .075, cap: .045 });
    wl.panel(z0, z1, off ? P.y : yb - .02, Y0 + .01, { mat: E.ochre, off: .045, stain: foot(.7, off ? .6 : .30, Y0) }); wl.post(zm, .185, P.y, Y0, { th: .115, k: 1.15 }); wl.rail(z0, zm - .09, 2.47, 2.62, { th: .085, k: 1.1 }); wl.rail(zm + .09, z1, 2.47, 2.62, { th: .085, k: 1.1 });
    if (!off) b.add(chamfer(.10, .15, .24, { r: .02, seed: s + 5 }), M.stone, wl.at(zm, P.y + .065, .06, Math.PI / 2), { tint: stoneTint(1.4) });
    for (const z of [z0, z1]) wl.post(z + (z === z0 ? .02 : -.02), .12, PL - .06, Y0, { th: .07, k: 1 });
  }
  stair({ b, M });
}

/** Steep plank stair: two stringers, eleven treads let into them. */
function stair({ b, M }) {
  const S = GATE.stair, y0 = GATE.y, y1 = YF, dz = S.zTop - S.zBot, H = y1 - y0, n = 11, k = .80;
  for (const s of [-1, 1]) { const x = S.x + s * (S.w / 2 + .038), c = [S.zBot, S.zTop], sh = [[c[0] - .135, y0 - .006], [c[0] + .185, y0 - .006], [c[1] + .10, y1 - .09], [c[1] + .10, y1 + .02], [c[1] - .085, y1 + .02]]; b.add(prismZ(sh, .076, s + 9), M.wood, trs(x, 0, 0), { tint: T(k, 70 + s) }); }
  for (let i = 1; i <= n; i++) { const t = i / (n + 1), y = y0 + H * t, z = S.zBot + dz * t; b.add(chamfer(S.w + .03, .040, .225, { r: .008, seed: i, jitter: .002 }), M.wood, trs(S.x, y - .020, z + .02, (rnd(i, 8) - .5) * .02), { tint: T(k * 1.12, i + 310, .2) }); }
}
const prismZ = (pts, t, seed) => prism(pts, t, { plane: 'zy', r: .008, grain: 'y', seed });
