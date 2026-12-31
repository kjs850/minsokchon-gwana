// Bodies under the tiled roofs west of the office yards and south of the lane: plain timber frames on stone plinths, lime plaster, doors with paper, some softly lit. Seen over walls and from a distance only.
import * as THREE from 'three/webgpu';
import { chamfer, trs, woodTint, uid, Wall, wfoot } from './parts.js';
import { bars } from '../kit/index.js';
import { ROOFS } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { NG } from './parts.js';
import { planeM } from './geo.js';

/** kinds per bay: 'p' plaster, 'w' lit paper window, 'd' dark door, 'D' lit double door, 'b' boards, '-' open (runs into another house) */
export function houseBody(b, M, id, S, { yF, base, k = 1.2 } = {}) {
  const R = ROOFS[id], m0 = trs(R.x, 0, R.z, 0, R.ry, 0), [xl, xr] = R.wx, [zf, zb] = R.wz, top = R.purlinY - .12, F = yF ?? base + .45;
  const world = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(m0), gy = (x, z) => { const p = world(x, z); return groundY(p.x, p.z); };
  const side = (mat, len, bays, y0) => { if (!bays) return; const w = new Wall(b, M, '+z', 0); w.m = m0.clone().multiply(mat); w.s = 1; const n = bays.length, bw = len / n, at = (i) => -len / 2 + i * bw, O = { k, wane: 0 };
    w.add(planeM(len, F - y0 + .12), M.stone, trs(0, (F + y0 - .12) / 2, .10), { tint: [1.15, 1.10, 1.0] }); w.panel(-len / 2, len / 2, F, R.purlinY, { off: .0, step: .55, lm: 3, stain: wfoot(.5, .5, R.purlinY) }); w.add(planeM(len, .13), M.stone, trs(0, F, .04, -Math.PI / 2), { tint: [1.25, 1.2, 1.1] });
    for (let i = 0; i <= n; i++) w.add(chamfer(.17, top - F, .17, { r: .012, seed: uid(), grain: 'y' }), M.wood, trs(at(i), (top + F) / 2, .01), { tint: woodTint(k, uid(), .12) }); w.rail(-len / 2, len / 2, top - .20, top, { ...O, th: .10 }); w.rail(-len / 2, len / 2, F + .02, F + .15, { ...O, th: .085 });
    bays.forEach((q, i) => { const a = at(i) + .09, c = at(i + 1) - .09, W = c - a, xm = (a + c) / 2, H = top - F; if (q === 'p' || q === 'w') w.rail(a, c, F + H * .44, F + H * .44 + .09, { ...O, th: .07 }); if (q === 'p') { w.post(xm, .09, F + .15, F + H * .44, { ...O, th: .07 }); return; } if (q === 'b') { const N = 7; for (let j = 0; j < N; j++) w.add(chamfer(W / N - .005, H - .36, .03, { r: .003, seed: uid(), grain: 'y' }), M.wood, trs(a + (j + .5) * W / N, F + .15 + (H - .36) / 2, .03), { tint: woodTint(k * .9, uid(), .18) }); return; }
      const lit = q === 'w' || q === 'D', dw = q === 'w' ? Math.min(.95, W * .5) : Math.min(1.5, W * .74), y0 = q === 'w' ? F + H * .44 + .14 : F + .20, y1 = Math.min(top - .32, y0 + (q === 'w' ? .75 : 1.62)), h = y1 - y0; w.add(new THREE.PlaneGeometry(dw, h), lit ? M.hanji : M.matte, trs(xm, (y0 + y1) / 2, .022), lit ? {} : { tint: [.36, .34, .31] }); w.frame(xm, dw, y0, h, { j: .06, th: .075, k });
      const L = [], nn = Math.round(dw / .105); for (let j = 1; j < nn; j++) L.push([xm - dw / 2 + dw * j / nn, y0 + h / 2, .034, .014, h, .018]); for (const e of h > 1 ? [.12, .17, .48, .53, .84, .89] : [.2, .28, .72, .8]) L.push([xm, y0 + h * e, .036, dw, .012, .016]); for (const x of [xm - dw / 2 + .025, xm - .022, xm + .022, xm + dw / 2 - .025]) L.push([x, y0 + h / 2, .037, .04, h, .024]); for (const e of [.02, .98]) L.push([xm, y0 + h * e, .038, dw, .045, .024]); if (h > 1) L.push([xm, y0 + h * .13, .037, dw, h * .22, .020]); w.add(bars(L, { seed: uid() }), M.dark, null, { tint: woodTint(1.2, uid(), .1), ...NG }); }); };
  side(trs((xr - xl) / 2, 0, zf), xl + xr, S.front, Math.min(gy(-xl, zf), gy(xr, zf), gy(0, zf))); side(trs((xr - xl) / 2, 0, -zb, 0, Math.PI, 0), xl + xr, S.back, Math.min(gy(-xl, -zb), gy(xr, -zb), gy(0, -zb)));
  side(trs(-xl, 0, (zf - zb) / 2, 0, -Math.PI / 2, 0), zf + zb, S.left, Math.min(gy(-xl, zf), gy(-xl, -zb))); side(trs(xr, 0, (zf - zb) / 2, 0, Math.PI / 2, 0), zf + zb, S.right, Math.min(gy(xr, zf), gy(xr, -zb)));
}
export function buildQuarters(west, south, M) {
  const s = (t) => t.split('');
  houseBody(west, M, 'westS', { front: s('pbpwpbpp'), back: s('dDpwdpDp'), left: s('pp'), right: s('wp') }, { yF: 2.05 });
  houseBody(west, M, 'westW', { front: s('pDpdw'), back: s('ppwpp'), right: s('pp') }, { yF: 2.05 });
  houseBody(west, M, 'westN', { front: s('dDpDdp'), back: s('ppwppp'), left: s('wp') }, { yF: 2.15 });
  houseBody(west, M, 'westM', { front: s('pwpDpd'), back: s('dDpdpp'), left: s('pw'), right: s('pp') }, { yF: 2.15 });
  houseBody(west, M, 'westC', { front: s('bb'), back: s('pp') }, { yF: 2.15 });
  houseBody(south, M, 'south', { front: s('dDDdp'), back: s('pwDpwp'), left: s('wp'), right: s('pp') }, { yF: -1.12 });
}
