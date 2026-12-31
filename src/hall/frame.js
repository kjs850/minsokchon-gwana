// Timber frame of the hall: columns, tie beams with the carved band, two tiers of curled bracket arms, flower boards, cross beams, king posts.
import * as THREE from 'three/webgpu';
import { X, F, P, ZF, ZI, ZB, RZ, PUR, COL, TIE, BAND, PLATE, BLOCK, JANG, LINTEL, HEAD, ZP, NG, bm, blk, roofY, rnd, uid, trs } from './dims.js';
import { column, prism, woodTint, sweep, ringRect, paint, mix, cl, ss } from '../kit/index.js';
import { under } from '../roof/spec.js';
import { carvedMat } from './carving.js';

const SEVEN = [0, 1, 2, 3, 4, 5, 6];
/** Bracket arm seen from the side: L = how far the curled tongue stands out, h = height at the column, tail = length behind the column line. */
function armShape(L, h, tail) {
  const s = new THREE.Shape(), a = L / .5; s.moveTo(-tail, .035); s.quadraticCurveTo(-tail + .02, 0, -tail + .09, 0); s.lineTo(.13 * a, 0); s.bezierCurveTo(.27 * a, .004, .39 * a, .05, .475 * a, .165); s.quadraticCurveTo(.515 * a, .235, .462 * a, .262); s.quadraticCurveTo(.418 * a, .272, .420 * a, .224); s.bezierCurveTo(.418 * a, .176, .355 * a, .150, .312 * a, .172); s.bezierCurveTo(.268 * a, .196, .300 * a, .232, .262 * a, .246); s.quadraticCurveTo(.215 * a, .256, .19 * a, h); s.lineTo(-tail + .05, h); s.lineTo(-tail, h - .05); s.closePath(); return s;
}
/** Flower board (hwaban): a symmetrical cloud standing on the plate, H high. */
function flowerShape(H) { const R = [[.115, 0], [.150, .05], [.110, .11], [.105, .17], [.165, .19], [.225, .23], [.235, .30], [.185, .325], [.180, .36], [.235, .375], [.262, .41], [.255, .46]].map(([x, y]) => [x, y * H / .46]); return [...R, ...R.slice().reverse().map(([x, y]) => [-x, y])]; }
/** paint curled tips paler: rain and sun have washed them out */
const washed = (g, z0, z1, k, s) => { const t = woodTint(k, s, .14); return paint(g, (x, y, z) => { const a = ss(z0, z1, z) * .95 + ss(.12, .24, y) * .12, q = 1 + a * .75; return [t[0] * q * (1 - a * .03), t[1] * q * (1 + a * .04), t[2] * q * (1 + a * .16)]; }); };

export function arms(b, M, x, z, ry, { k = 1.5, big = 1, tail = .40, low = true } = {}) { // two tiers over one column, pointing to local +Z
  const m = trs(x, 0, z, 0, ry), put = (y, L, h, t, w) => { const s = uid(); b.add(washed(prism(armShape(L * big, h, t), w, { r: .006, grain: 'z', seed: s, curve: 5 }), .20, .46, k, s), M.wood, m.clone().multiply(trs((rnd(s) - .5) * .008, y, 0))); };
  if (low) put(5.49, .50, .245, tail * .8, .105); put(5.775, .60, .255, tail, .112);
}
/** natural bow: a curved tree laid with its back up, thicker in the middle */
export function bent(b, m, x, z0, z1, y0, h, w, rise, k, seed) { const n = 20, L = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x + Math.sin(t * 5 + seed) * .014, y0 + h / 2 + rise * Math.sin(Math.PI * Math.pow(t, .92)) + Math.sin(t * 9 + seed) * .008, mix(z0, z1, t)]; }); b.add(sweep(L, (t) => ringRect(w * (1 + .09 * Math.sin(Math.PI * t) + .02 * Math.sin(t * 17 + seed)), h * (1 + .15 * Math.sin(Math.PI * t) + .02 * Math.sin(t * 13)), 4.2, 20), { side: [1, 0, 0], seed }), m, null, { tint: woodTint(k, seed, .1) }); }
const soro = (b, M, x, z, k = 1.5, w = .13, d = .15) => b.add(prism([[-w * .36, BLOCK.y0], [w * .36, BLOCK.y0], [w / 2, BLOCK.y0 + .045], [w / 2, BLOCK.y1 + .002], [-w / 2, BLOCK.y1 + .002], [-w / 2, BLOCK.y0 + .045]], d, { plane: 'xy', grain: 'x', r: .004, seed: uid() }), M.wood, [x, 0, z], { tint: woodTint(k, uid(), .14) });

export function buildFrame(b, I, M) {
  const W = M.wood, C = carvedMat(), R = COL.r;
  // ---- front columns on granite drums
  X.forEach((x, i) => column(b, M, { x, z: ZF, y0: P, y1: 5.80, r: R, sr: COL.drum, sh: COL.drumH, k: [1.02, 1.08, 1.0, 1.16, 1.10, 1.02, 1.12, .98][i], seed: 300 + i }));
  // ---- front line, bay by bay
  for (const i of SEVEN) { const x0 = X[i] + R - .03, x1 = X[i + 1] - R + .03, w = x1 - x0, cx = (x0 + x1) / 2;
    bm(b, W, x0, TIE.y0 + (rnd(i, 3) - .5) * .008, ZF - .095, x1, TIE.y1, ZF + .095, [1.25, 1.05, 1.18, 1.32, 1.12, 1.22, 1.08][i], { r: .022, wane: .006 });
    { const g = new THREE.PlaneGeometry(w, BAND.y1 - BAND.y0), cy = (BAND.y0 + BAND.y1) / 2, k = .9 + rnd(i, 7) * .3; b.add(g, C, [cx, cy, ZF + .058], { tint: [k, k, k] }); b.add(g, C, trs(cx, cy, ZF - .058, 0, Math.PI), { tint: [k * .8, k * .8, k * .8] }); b.box(x0, BAND.y0, ZF - .055, x1, BAND.y1, ZF + .055, W, { tint: [.8, .75, .7] }); }
    bm(b, W, x0, PLATE.y0, ZF - .085, x1, PLATE.y1, ZF + .085, 1.25, { r: .010 });
    // recessed boards behind the flower boards, blocks, slim timber under the purlin
    b.box(x0, PLATE.y1, ZF - .035, x1, JANG.y0 + .01, ZF - .010, W, { tint: woodTint(.62, i + 60, .1) }); bm(b, W, X[i], JANG.y0, ZF - .055, X[i + 1], JANG.y1, ZF + .055, 1.15, { r: .007 });
    [-1, 0, 1].forEach((s) => { const hx = cx + s * w * .272 + (rnd(i, s + 4) - .5) * .02, mid = i === 3, id = uid(); b.add(prism(flowerShape(BLOCK.y0 - PLATE.y1 + .002), .075, { plane: 'xy', grain: 'x', r: .005, seed: id }), W, trs(hx, PLATE.y1 - .001, ZF + .045), { tint: woodTint(1.02, id, .16) }); if (!mid || Math.abs(hx) > 1.2) { const g = washed(prism(armShape(.34, .215, .02), .075, { r: .005, grain: 'z', seed: id }), .12, .32, 1.18, id); b.add(g, W, trs(hx, PLATE.y1 + .155, ZF + .07)); } soro(b, M, hx, ZF + .045); if (s < 1) soro(b, M, hx + w * .136, ZF + .045, 1.3); }); }
  // ---- heads: bracket arms, capital block, end of the porch beam
  X.forEach((x, i) => { arms(b, M, x, ZF, 0, { k: 1.22 + rnd(i) * .2 }); blk(b, W, x, 6.075, ZF, .34, .095, .34, 1.4, { r: .02 }); blk(b, W, x, 6.165, ZF, .40, .075, .12, 1.35);
    { const s = uid(), g = washed(prism([[-.30, 6.20], [.16, 6.20], [.21, 6.225], [.27, 6.29], [.36, 6.325], [.40, 6.37], [.40, 6.50], [-.30, 6.50]], .20, { r: .010, grain: 'z', seed: s }), .25, .42, 1.35, s); b.add(g, W, trs(x, 0, ZF)); } // head of the porch beam under the purlin
    for (const s of [-1, 1]) if (X[i + s] !== undefined) b.add(prism([[0, 0], [.10, 0], [.28, .05], [.40, .115], [.40, .165], [0, .165]].map(([u, v]) => [u * s, v]), .085, { plane: 'xy', grain: 'x', r: .005, seed: uid() }), W, [x, 6.165, ZF], { tint: woodTint(1.3) }); // lateral arm
    if (i > 0 && i < 7) bent(b, W, x, ZF - .1, ZI, 6.17, .30, .19, .015, 1.15, 20 + i); });
  for (const s of [-1, 1]) { arms(b, M, X[s < 0 ? 0 : 7], ZF, s * Math.PI / 2, { k: 1.25 }); arms(b, M, X[s < 0 ? 0 : 7], ZF, s * Math.PI / 4, { k: 1.2, big: 1.22, low: false }); } // corners: arms to the side and diagonally
  // ---- ends of the building: tie beams and boards along Z over the open porch bay and the side walls, back line plain
  for (const s of [-1, 1]) { const x = s * X[7]; for (const [z0, z1] of [[ZF - R + .03, ZI + .1], [ZI - .1, -43.05], [-43.05, -45.45], [-45.45, ZB + .1]]) { bm(b, W, x - .08, TIE.y0, z1, x + .08, TIE.y1, z0, 1.1, { r: .018 }); b.box(x - .045, BAND.y0, z1, x + .045, JANG.y0 + .01, z0, W, { tint: woodTint(.8, uid(), .1) }); bm(b, W, x - .075, PLATE.y0, z1, x + .075, PLATE.y1, z0, 1.15); }
    bm(b, W, x - .055, JANG.y0, ZB, x + .055, JANG.y1, ZF, 1.1); for (const z of [ZI + .9]) b.add(prism(flowerShape(BLOCK.y0 - PLATE.y1), .07, { plane: 'zy', grain: 'z', r: .005, seed: uid() }), W, [x + s * .03, PLATE.y1, z], { tint: woodTint(1.0) }); }
  for (const i of SEVEN) { bm(b, W, X[i], TIE.y0, ZB - .08, X[i + 1], TIE.y1, ZB + .08, 1.0, { r: .015 }); b.box(X[i], BAND.y0, ZB - .04, X[i + 1], JANG.y0 + .01, ZB + .04, W, { tint: [.9, .8, .7] }); bm(b, W, X[i], JANG.y0, ZB - .055, X[i + 1], JANG.y1, ZB + .055, 1.0); }
  // ---- square columns: inner line of the porch, back line, ends. The two free ones in the middle carry the big beams
  const post = (x, z, y1, h, k, m = W, B = b) => { const s = uid(); column(B, M, { x, z, y0: P, y1, r: h, kind: 'square', stone: 'square', sr: h * 1.75, sh: .12, k, mat: m, seed: s }); };
  X.forEach((x, i) => post(x, ZI, i > 1 && i < 6 ? 6.20 : 6.62, COL.inner, .82)); X.forEach((x) => post(x, ZB, 6.30, .115, .85)); for (const s of [-1, 1]) for (const z of [-43.05, -45.45]) post(s * X[7], z, 5.9, .10, .85);
  // ---- inside: big curved beams, short posts, upper beams, king posts of stacked planks
  const WI = M.woodI; for (const [x, k, rise] of [[X[3], 1.5, .11], [X[4], 1.42, .13], [X[2], 1.3, .05], [X[5], 1.35, .05]]) { const free = Math.abs(x) < 2, y1 = under('hall', 2.25) - .17 - .13; bent(I, WI, x, ZI + .32, ZB, 6.10, free ? .38 : .32, free ? .30 : .22, rise, k, x * 3 + 50);
    for (const s of [-1, 1]) { const z = RZ + s * 2.25; blk(I, WI, x, 6.80, z, .19, .56, .21, 1.25); blk(I, WI, x, 7.085, z, .24, .07, .44, 1.3, { r: .012 }); blk(I, WI, x, y1 - .06, z, .10, .20, .34, 1.2); }
    bent(I, WI, x, RZ + 2.62, RZ - 2.62, 7.01, .235, .19, .045, 1.3, x * 5 + 70); let y = 7.27; [[.86, .20], [.72, .20], [.58, .20], [.44, .19]].forEach(([w, h], i) => { const q = .02; I.add(prism([[-w / 2, y], [w / 2, y], [w / 2 - q, y + h - .05], [w / 2 - q - .03, y + h], [-w / 2 + q + .03, y + h], [-w / 2 + q, y + h - .05]], .115, { r: .006, grain: 'z', seed: uid() }), WI, [x, 0, RZ], { tint: woodTint(1.15 + i * .05, uid(), .2) }); y += h - .003; }); blk(I, WI, x, 8.13, RZ, .10, .17, .42, 1.2); }
  for (const w of [2.25, 0, -2.25]) { const y = under('hall', w) - .17 - .125; for (const [p, q] of [[X[2], X[3]], [X[3], X[4]], [X[4], X[5]]]) bm(I, WI, p + .05, y - .17, RZ + w - .045, q - .05, y + .008, RZ + w + .045, 1.15); }
}
