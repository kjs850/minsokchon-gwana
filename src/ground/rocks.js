// Loose stones: rocks and edging in the bank below the inner rows (view 20890), boulder rows of the west terrace (20923), clods along the shovelled edges.
import * as THREE from 'three/webgpu';
import { groundY } from '../core/terrain.js'; import { ARENA, BANK } from '../core/layout.js'; import { mulberry } from '../core/tex.js'; import { Batch, trs } from '../core/batch.js'; import { mat } from '../core/materials.js'; import { granite } from '../core/surf.js'; import { snowy, snowMat, pillow } from '../core/snow.js';
import { lump } from '../kit/kit.js'; import { boulder } from './stones.js'; import { rowX, LEVELS } from './terrace.js'; import { fields, snowDepth, MAP } from './fields.js'; import { earthY } from './mesh.js';
const tint = (r, k = 1) => { const a = k * (.72 + r() * .55), w = (r() - .4) * .16; return [a * (1 + w), a, a * (1 - w)]; };

/** [x, z, half width, half height, half depth, turn] big rocks between the shrubs */
const BIG = [[-8.95, -14.45, .62, .40, .42, .3], [-7.15, -14.85, .55, .36, .40, -.5], [-7.62, -14.35, .27, .20, .22, 1.1], [-10.15, -14.1, .34, .20, .26, .1], [-5.55, -14.2, .24, .16, .2, .7], [7.9, -14.6, .42, .26, .32, .4], [11.7, -14.7, .46, .30, .36, -.3], [8.9, -14.15, .22, .15, .2, 1.5]];
export function bankRocks() {
  const r = mulberry(17), B = new Batch('ground'), M = snowy(mat({ name: 'rock', ...granite(), vertexColors: true }), { amount: .42, slope: .62, shelter: false }), colliders = [];
  BIG.forEach(([x, z, w, h, d, a], i) => { const y = groundY(x, z); B.add(boulder(w, h, d, 30 + i * 3, { flat: .46, detail: 5 }), M, trs(x, y + h * .12, z, (r() - .5) * .16, a, (r() - .5) * .12), { tint: tint(r, 1.35) }); if (w > .3) { B.add(pillow(w * 1.15, d * 1.05, .075, { shape: 'round', seed: i + 5, lump: .6 }), snowMat(), trs(x + .03, y + h * .57, z - .02, 0, a, 0)); colliders.push([x - w * .8, z - d * .9, x + w * .8, z + d * .9]); } });
  // low edging of small stones between the bank and the swept yard
  for (const [a, b] of [BANK.L, BANK.R]) for (let x = a + .7; x < b - .3; x += .22 + r() * .38) { if (r() < .22) continue; const z = BANK.z1 + .36 + Math.sin(x * 1.3) * .10 + (r() - .5) * .12, s = .07 + r() * .10; B.add(boulder(s * (1.1 + r() * .6), s, s * 1.1, 100 + (x * 31 | 0), { flat: .6, detail: 3 }), M, trs(x, groundY(x, z) + s * .15, z, 0, r() * 6.28, 0), { tint: tint(r, 1.3) }); }
  { const x = -4.98 - .25, z = BANK.z1 - .02; B.add(boulder(.30, .22, .24, 77, { flat: .6, detail: 4 }), M, trs(x, groundY(x, z) + .03, z, 0, .4, 0), { tint: tint(r, 1.4) }); }
  return { meshes: [...B.build().children], material: M, colliders };
}
/** rows of squarish field stones, laid tight, holding the treads of the west terrace */
export function terraceStones(M) {
  const r = mulberry(29), B = new Batch('ground'), T = Array.from({ length: 14 }, (_, i) => lump(1, 1, 1, { round: .16 + (i % 4) * .05, bump: .05 + (i % 3) * .015, seed: 300 + i * 5, seg: 3 }));
  for (const g of T) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .55, u.getY(i) * .34); }
  LEVELS.forEach((_, k) => { let z = 24, off = 0; while (z < 78) {
    const l = .38 + r() * .42, zc = z + l / 2, x = rowX(k, zc); if (x !== null) { const a = Math.atan2((rowX(k, zc + .3) ?? x) - x, .3), h = .34 + r() * .10, d = .40 + r() * .14; off = off * .5 + (r() - .5) * .07; const top = earthY(x + .30, zc) + .015 + (r() - .4) * .07;
      B.add(T[r() * 14 | 0], M, trs(x + .02 + off, top - h / 2, zc, (r() - .5) * .10, a + (r() - .5) * .16, (r() - .5) * .10, d, h, l * 1.02), { tint: tint(r, 1.5) }); } z += l * .99; } });
  return [...B.build().children];
}
/** lumps of snow that rolled off the shovel: one merged mesh, so that they can use the light map of the snow around them */
export function clods(count = 1500) {
  const F = fields(), r = mulberry(88), T = [0, 1].map((d) => [9, 10, 11, 12].map((s) => boulder(1, 1, 1, s * 7, { flat: .7, detail: d, cuts: 7 }))), pos = [], nor = [], idx = [], m = new THREE.Matrix4(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3();
  for (let t = 0, k = 0; t < 400000 && k < count; t++) {
    const x = MAP.x0 + 3 + r() * (MAP.w - 6), z = MAP.z0 + 3 + r() * (MAP.h - 6), w = F.way(x, z); if (w > 1.1 || w < -.75 || Math.hypot(x - ARENA.x, z - ARENA.z) < 12.6 || F.plat(x, z) < .4 || F.eave(x, z) < .3) continue;
    const edge = Math.max(snowDepth(x + .35, z), snowDepth(x - .35, z), snowDepth(x, z + .35), snowDepth(x, z - .35)); if (edge < .11 || r() > edge * 3.2) continue; k++;
    const a = .008 + r() ** 4 * .040, g = T[a > .026 ? 1 : 0][r() * 4 | 0], P = g.attributes.position, N = g.attributes.normal, b = pos.length / 3;
    m.compose(p.set(x, groundY(x, z) + snowDepth(x, z) + a * .06, z), q.setFromEuler(e.set((r() - .5) * .8, r() * 6.28, (r() - .5) * .8)), s.set(a * (1 + r() * .7), a * (.6 + r() * .35), a)); n3.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); } for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const o = new THREE.Mesh(g, snowMat()); o.name = 'ground:clods'; return o;
}
