// Cheongsa-chorong: silk lanterns, red over blue, the evening light of the yards. Fifteen heads as instances (three draw calls), hanging from the woodwork on cords or from bent bamboo poles stuck in the snow.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chamfer, trs, uid, rnd, Batch } from '../kit/index.js';
import { PLACE } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { under, rafters } from '../roof/spec.js';
import { NG } from './parts.js';
import { sweep, lathe, rope, stone, drift, snowOnPath, snowCap, lerp, mulberry, noise } from './geo.js';

const R = .135, H = .37, PIV = H / 2 + .125; // PIV: height of the hanging loop above the middle of the lantern
const paintG = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const belly = (t) => R * (.90 + .10 * Math.sin(Math.PI * t));

/** head in local coordinates, hanging loop at the origin */
function head() {
  const prof = Array.from({ length: 9 }, (_, k) => [belly(k / 8), -PIV - H / 2 + H * k / 8]), silk = lathe(prof, 32, { uv01: [0, 1, 1] }), q = silk.attributes.position;
  for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), f = 1 - .040 * Math.pow(Math.abs(Math.cos(a * 4)), 3); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } silk.computeVertexNormals(); // silk pulled in between the eight ribs
  const L = [], WD = [.085, .045, .026], add = (g, c = WD) => L.push(paintG(g, c)), top = -PIV + H / 2, bot = -PIV - H / 2, r = belly(0);
  add(lathe([[r * .5, top - .004], [r + .004, top - .012], [r + .010, top - .006], [r + .010, top + .014], [r * .72, top + .034], [r * .60, top + .046], [.018, top + .050], [.004, top + .052]], 24)); add(lathe([[.004, bot - .030], [.03, bot - .030], [r * .72, bot - .020], [r + .010, bot - .008], [r + .010, bot + .008], [r + .004, bot + .014], [r * .5, bot + .006]], 24));
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28318 + .3927; add(sweep(Array.from({ length: 5 }, (_, i) => { const w = belly(i / 4) + .0015; return [Math.cos(a) * w, bot + H * i / 4, Math.sin(a) * w]; }), .0034, { sides: 4, seg: 6, cap: false })); }
  { const y = -PIV - H / 2 + H * .47, w = belly(.47) + .001; add(new THREE.TorusGeometry(w, .0032, 4, 32).rotateX(Math.PI / 2).translate(0, y, 0), [.20, .15, .07]); }
  add(sweep([[-.055, top + .040, 0], [-.045, top + .080, 0], [0, top + .122, 0], [.045, top + .080, 0], [.055, top + .040, 0]], .0036, { sides: 5, seg: 12 }), [.05, .045, .04]);
  // tassel: knot, cord, threads
  const rr = mulberry(8), c = [.26, .022, .018]; add(sweep([[0, bot - .028, 0], [.002, bot - .062, 0]], .0035, { sides: 5 }), c); add(lathe([[.003, .016], [.012, .008], [.014, 0], [.010, -.012], [.012, -.020], [.003, -.022]].reverse(), 10).translate(.002, bot - .072, 0), [.36, .24, .06]); for (let k = 0; k < 20; k++) { const a = rr() * 6.283, l = .105 + rr() * .028, y = bot - .088; add(sweep([[.002, y, 0], [Math.cos(a) * .010, y - .02, Math.sin(a) * .010], [Math.cos(a) * .014, y - l, Math.sin(a) * .014]], .0024, { sides: 3, seg: 3, cap: false }), c.map((v) => v * (.7 + rr() * .5))); }
  return { silk, frame: mergeGeometries(L.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; })) };
}

/** b: batch of the yard (poles, stones), returns { group, update } */
export function buildLanterns(b, M, col) {
  const P = PLACE.lanterns, n = P.length, group = new THREE.Group(); group.name = 'around-lanterns'; const go = new Batch('around-lantern-gi'), own = { add: (g, m, mm, o) => (o?.userData?.giOnly ? go : b).add(g, m, mm, o) }, { silk, frame } = head();
  const Z = P.map((p, i) => ({ x: p.x, y: p.y + PIV, z: p.z, a: i * 1.7 + .2, ph: rnd(i, 3) * 6.28, w: 1.15 + rnd(i, 4) * .35, k: p.z < 5 ? .45 : 1 }));
  const inst = (g, m, idx, name) => { const o = new THREE.InstancedMesh(g, m, idx.length); o.name = 'around-' + name; o.userData.gi = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.userData.idx = idx; group.add(o); return o; };
  const all = P.map((_, i) => i), pol = all.filter((i) => P[i].pole), M3 = [inst(silk, M.silk, all, 'silk'), inst(frame, M.matte, all, 'lantern-frames'), inst(snowCap(R * .80, .046, 5, { segs: 18, rings: 5, over: .004 }).translate(0, -PIV + H / 2 + .036, 0), M.snow, pol, 'lantern-snow')];
  const e = new THREE.Euler(), q = new THREE.Quaternion(), p0 = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), m = new THREE.Matrix4();
  const place = (t) => { for (const o of M3) { o.userData.idx.forEach((i, k) => { const c = Z[i], g = .55 + .45 * Math.sin(t * .23 + c.x * .3); e.set(Math.sin(t * c.w + c.ph) * .030 * c.k * g, c.a + Math.sin(t * .31 + c.ph) * .10, Math.sin(t * c.w * .87 + c.ph * 2) * .038 * c.k * g + .008); o.setMatrixAt(k, m.compose(p0.set(c.x, c.y, c.z), q.setFromEuler(e), s1)); }); o.instanceMatrix.needsUpdate = true; } };
  place(0); for (const o of M3) o.computeBoundingSphere();
  // coarse lit bodies for the path tracer only
  for (const [i, p] of P.entries()) { const g = new THREE.CylinderGeometry(R, R * .95, H, 8, 1, true); own.add(g, M.giSilk, [p.x, p.y, p.z], { userData: { giOnly: true } }); own.add(new THREE.CylinderGeometry(R * .5, R, .04, 8, 1, false), M.giWood, [p.x, p.y + H / 2 + .02, p.z], { userData: { giOnly: true } }); }

  P.forEach((p, i) => { const y0 = p.y + PIV, cord = (a, c, k = 7) => own.add(rope(Array.from({ length: k }, (_, j) => a.map((v, q) => lerp(v, c[q], j / (k - 1)) + (q < 2 && j && j < k - 1 ? (rnd(i, j, q) - .5) * .004 : 0))), .0048, { seg: Math.max(6, Math.round((c[1] - a[1]) / .06)) }), M.rope, null, NG);
    if (!p.pole) {
      const hook = (x, y, z) => own.add(sweep([[x, y + .02, z], [x, y - .028, z], [x + .014, y - .050, z], [x + .002, y - .062, z], [x - .012, y - .050, z]], .0042, { sides: 5, seg: 14 }), M.iron, null, { tint: [1.2, 1.1, 1], ...NG });
      if (p.z > 20) { // under the eave of the pavilion: peg out of the bearer above the columns
        const x0 = PLACE.pavilion.x0, y = 2.205; b.add(chamfer(.42, .042, .046, { r: .008, seed: 31, grain: 'x' }), M.wood, trs((x0 + p.x) / 2 - .02, y, p.z, 0, 0, -.02), { tint: [1.45, 1.36, 1.28], ...NG }); own.add(new THREE.TorusGeometry(.030, .0055, 5, 14).rotateY(Math.PI / 2), M.rope, [p.x, y + .001, p.z], NG); cord([p.x, y0 - .004, p.z], [p.x, y - .028, p.z], 4);
      } else if (p.z > 0) { hook(p.x, 3.026, p.z); cord([p.x + .001, y0 - .004, p.z], [p.x + .001, 3.026 - .060, p.z], 4); }
      else if (p.z < -30) { // hall: cord slung twice round the lower bracket arm above the column (arm at this z: y 5.627 .. 5.753, 105 mm thick)
        for (const [dz, lo, hi] of [[.006, 5.622, 5.762], [-.007, 5.606, 5.755]]) own.add(rope([[0, lo], [.045, lo - .001], [.0590, lo + .014], [.0592, (lo + hi) / 2], [.0585, hi - .010], [.044, hi + .003], [0, hi + .004], [-.044, hi + .003], [-.0585, hi - .010], [-.0592, (lo + hi) / 2], [-.0590, lo + .014], [-.045, lo - .001], [0, lo]].map(([x, y]) => [p.x + x, y, p.z + dz]), .0050, { seg: 40 }), M.rope, null, NG);
        own.add(new THREE.SphereGeometry(.0115, 8, 6), M.rope, [p.x, 5.606, p.z], NG); cord([p.x, y0 - .004, p.z], [p.x, 5.604, p.z], 5);
      } else { const id = 'inner', w = 19.0 + p.z, y = under(id, w) - rafters(id).r - .013; own.add(sweep([[p.x - .42, y, p.z], [p.x, y - .003, p.z], [p.x + .42, y + .002, p.z]], .015, { sides: 8, seg: 6, seed: i }), M.wood, null, { tint: [1.3, 1.2, 1.1], ...NG }); own.add(new THREE.TorusGeometry(.019, .0055, 5, 14).rotateY(Math.PI / 2), M.rope, [p.x, y - .003, p.z], NG); cord([p.x, y0 - .004, p.z], [p.x, y - .022, p.z], 9); } // light bar tied below the rafters
      own.add(new THREE.TorusGeometry(.0085, .0045, 5, 10), M.rope, [p.x, y0 + .002, p.z], NG); return;
    }
    // ---- bent bamboo pole in the snow
    const r = mulberry(i + 60), an = rnd(i, 8) * 6.28, side = p.x < 0 ? -1 : 1, dx = side * .30, dz = (rnd(i, 9) - .5) * .22, px = p.x + dx, pz = p.z + dz, g = groundY(px, pz), top = y0 + .10, h = top - g; const at = (t, f, o = 0) => [px - dx * f + Math.cos(an) * o, g + h * t, pz - dz * f + Math.sin(an) * o];
    const arc = [[px + dx * .06, g - .25, pz], at(.02, -.02, 0), at(.34, .01, .02), at(.66, .0, .025), at(.88, .06, .012), at(.985, .34, 0), [p.x + dx * .32, top + .035, p.z + dz * .3], [p.x, top - .012, p.z], [p.x - dx * .16, top - .055, p.z - dz * .1]], cv = new THREE.CatmullRomCurve3(arc.map((v) => new THREE.Vector3(...v)), false, 'centripetal'), len = cv.getLength();
    const node = .235, rad = (t) => { const d = Math.abs((((t * len + .1 * i) / node) % 1) - .5) * node, base = lerp(.0195, .0085, Math.pow(t, 1.1)); return base * (1 + .20 * Math.exp(-((d / .006) ** 2)) - .03 * Math.exp(-((d / .03) ** 2))); };
    { const G = sweep(arc, rad, { sides: 9, seg: 170, seed: i + 2 }), n = G.attributes.position.count, C = new Float32Array(n * 3), base = [[.30, .25, .12], [.34, .27, .13], [.27, .25, .13]][i % 3]; for (let v = 0; v < n; v++) { const t = Math.min(1, Math.floor(v / 10) / 170), d = Math.abs((((t * len + .1 * i) / node) % 1) - .5) * node, k = (1 - .55 * Math.exp(-(((d - .010) / .008) ** 2))) * (1 + .25 * Math.exp(-((d / .006) ** 2))) * (.86 + .28 * noise(t * 31 + i, (v % 10) * .7)); C.set(base.map((c, q) => c * k * (q === 2 ? .9 : 1)), v * 3); } G.setAttribute('color', new THREE.BufferAttribute(C, 3)); b.add(G, M.satin, null, NG); } // nodes with a dark line below them
    b.add(snowOnPath(Array.from({ length: 9 }, (_, k) => { const t = lerp(.80, .985, k / 8), v = cv.getPoint(t); return [v.x, v.y + rad(t) * .7, v.z]; }), .026, .017, { seed: i + 2, seg: 30 }), M.snow, null, NG);
    cord([p.x, y0 - .004, p.z], [p.x, top - .006, p.z], 3); own.add(new THREE.TorusGeometry(.0125, .0045, 5, 12).rotateY(Math.PI / 2 + Math.atan2(dz, dx) * -1), M.rope, [p.x, top - .012, p.z], NG); own.add(new THREE.TorusGeometry(.0085, .0045, 5, 10), M.rope, [p.x, y0 + .002, p.z], NG);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + r(), s = .085 + r() * .06; b.add(stone(k + i * 6, .7), M.stoneSnow, trs(px + Math.cos(a) * .115, g + s * .30, pz + Math.sin(a) * .115, 0, r() * 6, 0, s * 1.35, s, s), { tint: [1.3, 1.26, 1.18].map((v) => v * (.8 + r() * .4)), ...NG }); } b.add(drift(.34, .13, i + 8), M.snow, [px, g + .01, pz], NG);
    col.push([px - .07, pz - .07, px + .07, pz + .07]); });
  group.add(go.build()); return { group, update: place };
}
