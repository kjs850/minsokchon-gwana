// In front of the rows: plank ramp with rails, kerbs of the planted strips, brown gateposts, notice board; side gate W.
import * as THREE from 'three/webgpu';
import { RAMP, BEDS, PLACE, ROOFS, LEVEL } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { pillow, ridgeSnow } from '../core/snow.js';
import { trs, rnd, mix, chamfer, beamBox, kerb, prism, uid } from '../kit/index.js';
import { T } from './gate.js';

const rampY = (x) => mix(0, RAMP.y, Math.max(0, Math.min(1, (x - RAMP.x0) / (RAMP.x1 - RAMP.x0))));
export function buildRamp({ b, M, E }) {
  const R = RAMP, br = E.brownSnow, tb = (k = 1) => T(k * .52, uid(), .10), grey = (k) => T(k, uid(), .18).map((v, i) => v * [1.30, 1.42, 1.62][i]), slope = Math.atan2(R.y, R.x1 - R.x0);
  // --- surface: boards across the way, side: upright planks
  { let x = R.x0; while (x < R.landing - .01) { const l = Math.min(R.landing - x, .135 + rnd(x) * .012), c = x + l / 2, flat = c > R.x1; const z0 = c > R.x1 + .02 ? 1.56 : R.z0; b.add(chamfer(l - .007, .036, R.z1 - z0, { r: .004, seed: uid() % 991, jitter: .0015 }), M.paleSnow, trs(c, rampY(c) - .016, (R.z1 + z0) / 2, 0, 0, flat ? 0 : slope), { tint: grey(1.0) }); x += l; } }
  { let x = R.x0 + 1.1; while (x < R.landing - .01) { const l = Math.min(R.landing - x, .125 + rnd(x, 2) * .02), y1 = rampY(x + l / 2) - .036; b.add(chamfer(l - .005, y1 + .12, .024, { r: .003, seed: uid() % 991, skip: ['-z', '-y'] }), M.paleSnow, trs(x + l / 2, (y1 - .12) / 2, R.z1 - .022 + (rnd(x, 3) - .5) * .004), { tint: grey(1.12) }); x += l; } }
  { let z = 1.56; while (z < R.z1 - .02) { const l = Math.min(R.z1 - z, .13); b.add(chamfer(.024, R.y + .08, l - .005, { r: .003, seed: uid() % 991, skip: ['-x', '-y'] }), M.paleSnow, trs(R.landing - .014, (R.y - .15) / 2, z + l / 2), { tint: grey(1.12) }); z += l; } }
  b.add(beamBox(R.landing - .06, R.y - .16, 1.56, R.landing - .012, R.y - .036, 2.26, {}), M.paleSnow, null, { tint: grey(.9) });
  { const g = new THREE.Mesh(new THREE.BoxGeometry(R.landing - R.x1, R.y, R.z1 - R.z0), M.paleSnow); g.position.set((R.landing + R.x1) / 2, R.y / 2 - .03, (R.z0 + R.z1) / 2); g.visible = false; g.userData.giOnly = true; E.stand.push(g); }
  // --- rails on both sides: thin square posts, flat hand rail
  const H = .86, post = (x, z) => b.add(chamfer(.036, H + .06, .036, { r: .004, seed: uid() % 97 }), br, trs(x, rampY(x) + H / 2 - .03, z), { tint: tb(.95) });
  const railX = (x0, x1, z) => { const n = Math.max(1, Math.round((x1 - x0) / 3)); for (let i = 0; i < n; i++) { const a = mix(x0, x1, i / n), c = mix(x0, x1, (i + 1) / n), ya = rampY(a) + H, yc = rampY(c) + H; const L = Math.hypot(c - a, yc - ya); b.add(chamfer(L + .004, .042, .052, { r: .010, seed: uid() }), br, trs((a + c) / 2, (ya + yc) / 2 + .02, z, 0, 0, Math.atan2(yc - ya, c - a)), { tint: tb(1.05) }); } };
  const zf = R.z1 - .06, zb = R.z0 + .07, xe = R.landing - .06; railX(R.x0, R.x1, zf); railX(R.x1, xe, zf); railX(R.x0 + .35, R.x1, zb); { const n = 11; for (let i = 0; i <= n; i++) post(mix(R.x0 + .04, xe, i / n), zf); for (let i = 0; i <= 8; i++) post(mix(R.x0 + .55, R.x1 - .03, i / 8), zb); }
  b.add(chamfer(.052, .042, zf - 2.34, { r: .010, seed: 4 }), br, trs(xe, R.y + H + .02, (zf + 2.34) / 2), { tint: tb(1.05) }); for (const z of [2.36, 2.80]) post(xe, z);
  { const seg = [[R.x0 + .1, R.x0 + 3.4], [R.x0 + 3.55, R.x0 + 6.9], [R.x0 + 7.0, R.x1 + .6], [R.x1 + .7, xe]]; for (const [a, c] of seg) { const L = c - a, m = (a + c) / 2; b.add(ridgeSnow(L, .048, .026, { seed: uid(), step: .06, lump: .55 }), M.snow, trs(m, rampY(m) + H + .040, zf, 0, 0, m > R.x1 ? 0 : slope), { userData: { gi: false } }); } }
  // --- kerbs of the planted strips
  const [BR, BL] = BEDS; for (const [y, h, w] of [[BR.kerb, .246, .24], [BR.kerb - .25, .34, .22]]) { const m = y === BR.kerb ? M.graniteSnow : M.stone, k = y === BR.kerb ? 1 : 1.3; kerb(b, M, [BR.x0, BR.z1], [BR.x1, BR.z1], { y, h, w, inward: [0, -1], len: 1.25, mat: m, k }); kerb(b, M, [BR.x0, 1.90], [BR.x0, BR.z1 - w], { y, h, w, inward: [1, 0], len: 1.2, mat: m, k }); kerb(b, M, [BR.x1, BR.z1 - w], [BR.x1, BR.z0], { y, h, w, inward: [-1, 0], len: 1.2, mat: m, k }); }
  kerb(b, M, [BL.x0, BL.z1], [BL.x1 + .1, BL.z1], { y: BL.kerb, h: .56, w: .16, inward: [0, -1], len: 1.9 }); kerb(b, M, [BL.x0, BL.z0], [BL.x0, BL.z1 - .16], { y: BL.kerb, h: .56, w: .16, inward: [1, 0] });
  // --- brown gateposts: a pair of posts and two rails closing the gap beside the outer pillars
  for (const s of [-1, 1]) { const z = 1.50; for (const k of [0, 1]) b.add(postGeo(.092, 1.50, uid()), br, trs(s * (5.05 + k * .125), .30, z + (rnd(s, k) - .5) * .012, 0, (rnd(s, k, 3) - .5) * .03), { tint: tb(.95) }); for (const y of [1.07, 1.44]) b.add(chamfer(.30, .085, .042, { r: .006, seed: uid() }), br, trs(s * 4.87, y, z - .02, 0, 0, (rnd(s, y) - .5) * .015), { tint: tb(1.02) }); for (const k of [0, 1]) b.add(pillow(.085, .085, .035, { seed: k + 3 + s, seg: 7 }), M.snow, trs(s * (5.05 + k * .125), 1.795, z), { userData: { gi: false } }); }
  notice({ b, M, E });
}
/** post with a sloped, weathered head */
const postGeo = (w, h, seed) => prism([[-w / 2, 0], [w / 2, 0], [w / 2, h - .035], [w / 2 - .022, h], [-w / 2 + .022, h], [-w / 2, h - .035]], w, { plane: 'xy', r: .006, grain: 'y', seed });

/** Small roofed notice board: two posts, framed print, shallow plank roof. */
function notice({ b, M, E }) {
  const N = PLACE.noticeGate, y = groundY(N.x, N.z), m = trs(N.x, y, N.z, 0, N.ry), br = E.brownSnow, add = (g, mt, x, Y, z, o, rx = 0, rz = 0) => b.add(g, mt, m.clone().multiply(trs(x, Y, z, rx, 0, rz)), o), t = (k = 1) => ({ tint: T(k * .62, uid(), .10) });
  for (const s of [-1, 1]) { add(chamfer(.075, 1.66, .075, { r: .008, seed: uid() }), br, s * .435, .73, 0, t(.95)); add(chamfer(.06, .06, .50, { r: .008, seed: uid() }), br, s * .435, 1.49, .02, t(.9)); }
  for (const [Y, h] of [[1.385, .06], [.815, .06], [.70, .045]]) add(chamfer(.80, h, .046, { r: .006, seed: uid() }), br, 0, Y, 0, t(1.0)); add(new THREE.PlaneGeometry(.80, .51), E.notice, 0, 1.10, .008); add(chamfer(.80, .52, .012, { r: .002, seed: 3 }), br, 0, 1.10, -.002, t(.9));
  for (const s of [-1, 1]) { const a = .20; add(chamfer(1.18, .022, .335, { r: .005, seed: uid() }), br, 0, 1.560, .02 + s * .160, t(1.0), s * a); add(chamfer(1.20, .020, .10, { r: .005, seed: uid() }), br, 0, 1.505, .02 + s * .318, t(.85), s * (a + .02)); } add(chamfer(1.20, .035, .07, { r: .008, seed: 9 }), br, 0, 1.605, .02, t(.9));
  { const g = pillow(1.16, .62, .085, { seed: 12, lump: .3, over: .012 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.abs(p.getZ(i)) * .20); g.computeVertexNormals(); add(g, M.snow, 0, 1.590, .02); }
}

/** Side gate W between the yards: two posts, lintel, threshold, two plank leaves standing open to the west. Its little roof comes from src/roof. */
export function sideGate({ b, M, D }) {
  const R = ROOFS.sideW, x = R.x, y = LEVEL.mid, z0 = R.z - R.wx[0], z1 = R.z + R.wx[1], yt = R.purlinY - .09, w = M.wood;
  for (const z of [z0, z1]) { b.add(chamfer(.23, yt - y + .12, .22, { r: .016, seed: uid(), jitter: .004 }), w, trs(x, (yt + y - .12) / 2, z), { tint: T(1.2) }); b.add(chamfer(1.06, .15, .13, { r: .02, seed: uid() }), w, trs(x, yt - .075, z), { tint: T(1.1) }); b.add(chamfer(.34, .22, .34, { r: .03, seed: uid(), jitter: .008 }), M.stone, trs(x, y - .02, z), { tint: [1.3, 1.28, 1.22] }); }
  b.add(beamBox(x - .07, 2.36, z0 - .34, x + .07, 2.52, z1 + .34, { r: .014, wane: .01 }), w, null, { tint: T(1.15) }); b.add(beamBox(x - .10, y - .06, z0 + .11, x + .10, y + .045, z1 - .11, { r: .02 }), w, null, { tint: T(1.3) });
  for (const s of [-1, 1]) { const z = s < 0 ? z0 + .13 : z1 - .13; D.plank(trs(x - .10, y + .06, z, 0, s < 0 ? Math.PI + .06 : Math.PI - .06, 0, 1, 1, 1), { w: R.wx[0] - .17, h: 1.82, n: 4, mat: M.wood, k: 1.5, seed: 70 + s, both: true }); }
}
