// Tall lattice doors of the three open bays, folded in pairs and lifted onto iron hooks under the porch ceiling; name board.
import * as THREE from 'three/webgpu';
import { DONG } from '../core/layout.js';
import { mat } from '../core/materials.js';
import { X, F, ZF, ZI, COL, LINTEL, NG, blk, roofY, rnd, uid, trs } from './dims.js';
import { rope, prism, chamfer, woodTint } from '../kit/index.js';
import { signTexture } from './art.js';

export function buildLifted(b, M0, D0) {
  const M = { ...M0, dark: M0.pale }, D = Object.create(D0); D.M = M; // bleached wood, lighter than the doors under the roof
  const H = 1.88, w = .565, zh = ZI + .13, y0 = LINTEL.y0 - .035; for (let i = 2; i < 5; i++) for (const s of [-1, 1]) { const id = i * 4 + s, c = s < 0 ? X[i] + COL.inner + .075 + w / 2 : X[i + 1] - COL.inner - .075 - w / 2, tilt = .012 + (rnd(id) - .5) * .02, slip = (rnd(id, 2) - .5) * .02;
    for (const q of [0, 1]) { // lowest leaf shows its lattice to the ground, the uppermost one to the roof, a third lies between them
      const y = y0 + q * .084, m = new THREE.Matrix4().makeBasis(new THREE.Vector3(q ? 1 : -1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, q ? 1 : -1, 0)); const t = trs(c + slip * q, y, zh, -tilt * 1, (rnd(id, q + 5) - .5) * .008).multiply(trs((q ? -1 : 1) * w / 2, 0, H)).multiply(m); D.dull(t, { w, h: H, panel: .30, bands: [3, 5, 3], pitch: .047, seed: id * 3 + q, k: 1.0 + rnd(id, q) * .16, ring: !q, hinge: !q }); }
    { const m = trs(c + slip * .5, y0 + .042, zh + .006, -tilt).multiply(trs(0, 0, H / 2)); for (const e of [-1, 1]) { b.add(chamfer(.046, .034, H - .004, { r: .004, seed: id + e }), M.pale, m.clone().multiply(trs(e * (w / 2 - .023), 0, 0)), { tint: woodTint(1.3, id + e, .12) }); b.add(chamfer(w - .094, .034, .05, { r: .004, seed: id + e + 5 }), M.pale, m.clone().multiply(trs(0, 0, e * (H / 2 - .03))), { tint: woodTint(1.35, id + e + 5, .12) }); } }
    // two hooks per pair: iron rod from the porch beam zone, bent foot under the leaves
    for (const e of [-1, 1]) { const hx = c + e * w * .34, hz = zh + H * .80 + (rnd(id, e) - .5) * .05, y1 = roofY(0, hz) - .05, o = { tint: [.9, .82, .76], userData: NG }; b.add(rope([[hx, y1, hz], [hx + .004, (y1 + y0) / 2, hz + .004], [hx, y0 + .09, hz]], .0062, { sides: 6 }), M.iron, null, o); b.add(rope([[hx, y0 + .10, hz], [hx, y0 - .015, hz], [hx + e * .010, y0 - .032, hz], [hx + e * .055, y0 - .034, hz], [hx + e * .075, y0 - .015, hz]], .0075, { sides: 6 }), M.iron, null, o); b.add(new THREE.TorusGeometry(.024, .0045, 6, 16), M.iron, trs(hx, y0 + .115, hz, 0, .5), o); } }
}
export function buildSign(b, M) {
  const S = DONG.sign, m = trs(S.x, S.y, S.z, S.tilt), W = S.w, H = S.h, f = .115, T = mat({ name: 'name-board', ...signTexture(), roughness: .72, vertexColors: true }), red = (k) => [1.05 * k, .40 * k, .30 * k]; const put = (g, mt, a, o) => b.add(g, mt, m.clone().multiply(a), o);
  put(new THREE.PlaneGeometry(W - f * 1.7, H - f * 1.7), T, trs(0, 0, .012)); put(chamfer(W - f, H - f, .026, { r: .003, seed: 4 }), M.wood, trs(0, 0, -.004), { tint: [.8, .7, .6] });
  // frame boards lean outwards like a shallow tray, mitred by overlapping ears
  for (const s of [-1, 1]) { put(chamfer(W + .02, f, .030, { r: .006, seed: 9 + s, grain: 'x' }), M.brown, trs(0, s * (H / 2 - f / 2 + .004), .032, s * .42, 0, 0), { tint: red(1.0 + s * .06) }); put(chamfer(f, H - .03, .030, { r: .006, seed: 19 + s, grain: 'y' }), M.brown, trs(s * (W / 2 - f / 2 + .004), 0, .029, 0, -s * .42, 0), { tint: red(.95 + s * .05) }); }
  for (const x of [-.62, .62]) { put(prism([[-.03, -.05], [.03, -.05], [.04, .04], [-.04, .04]], .05, { plane: 'xy', r: .004, seed: 3 }), M.wood, trs(x, -H / 2 - .015, .0), { tint: woodTint(1.3, 8) }); const o = { tint: [.9, .82, .76], userData: NG }; put(rope([[x, H / 2 - .02, .01], [x, H / 2 + .10, -.03], [x, H / 2 + .24, -.12]], .006, { sides: 6 }), M.iron, trs(), o); }
}
