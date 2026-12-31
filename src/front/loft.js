// Yongguamun, upper level: carved balustrade, columns, tie beams with carved friezes, bracket arms, cross beams, side walls, drum, name board.
import * as THREE from 'three/webgpu';
import { GATE, ROOFS } from '../core/layout.js';
import { under } from '../roof/spec.js';
import { trs, rnd, mix, chamfer, beamBox, lathe, prism, foot, uid } from '../kit/index.js';
import { carved, carvedMat, friezePts } from './carve.js';
import { T, YF, HOLE } from './gate.js';

const X = GATE.x, B = GATE.balcony, ZF = GATE.zF, ZB = GATE.zB, YT = GATE.beamY, YP = ROOFS.gate.purlinY - .12, CW = .27;
const Q = new THREE.Matrix4();

export function buildLoft({ b, M, W, E }) { balustrade({ b, M, E }); frame({ b, M, W, E }); drum({ b, M, E }); sign({ b, M, E }); floods({ b, M, E }); }

/** Small wooden floodlights standing on the loft floor: [x, z], point aimed at, half angle, penumbra, intensity. Colour: about 2700 K once the warm gain of the app (1, .84, .70) is on it. */
const FLOOD = [
  { at: [-.76, 1.32], to: [-.70, 5.42, .98], angle: .80, penumbra: .9, intensity: 1.2 }, { at: [.80, 1.32], to: [.76, 5.42, .98], angle: .80, penumbra: .9, intensity: 1.2 }, // name board, brackets, first rafters
  { at: [2.42, 1.26], to: [3.10, 4.62, .02], angle: .62, penumbra: 1, intensity: .17 },                                                                                      // drum
  { at: [-.55, -1.30], to: [-.10, 6.2, -.9], angle: 1.25, penumbra: 1, intensity: 1.1 },                                                                                    // roof timbers over the loft
];
const aim = (F) => { const o = new THREE.Vector3(F.at[0], YF + .105, F.at[1]); return { o, d: new THREE.Vector3(...F.to).sub(o).normalize() }; };
/** Spots for the path tracer, one just above the glass of every floodlight. */
export const SPOTS = FLOOD.map((F) => { const { o, d } = aim(F), p = o.clone().addScaledVector(d, .085); return { pos: p.toArray(), dir: d.toArray(), angle: F.angle, penumbra: F.penumbra, intensity: F.intensity, color: [1, .79, .60], skip: .06 }; });
function floods({ b, M, E }) {
  for (const F of FLOOD) { const { o, d } = aim(F), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), m = new THREE.Matrix4().compose(o, q, new THREE.Vector3(1, 1, 1)), g = { gi: false }, add = (geo, mt, x, y, z, k) => b.add(geo, mt, m.clone().multiply(trs(x, y, z)), { tint: T(k) });
    for (const s of [-1, 1]) { add(chamfer(.022, .15, .17, { r: .003, seed: uid() }), M.wood, s * .124, 0, 0, 1.3); add(chamfer(.226, .15, .020, { r: .003, seed: uid() }), M.wood, 0, 0, s * .075, 1.3); b.add(chamfer(.026, .13, .05, { r: .004, seed: uid() }), M.wood, trs(o.x + s * .150, YF + .065, o.z), { tint: T(1.1) }); } add(chamfer(.226, .018, .13, { r: .002, seed: uid() }), M.wood, 0, -.060, 0, 1.2); // case and its two feet
    b.add(chamfer(.33, .022, .12, { r: .004, seed: uid() }), M.wood, trs(o.x, YF + .012, o.z), { tint: T(1.1) }); b.add(new THREE.PlaneGeometry(.226, .13).rotateX(-Math.PI / 2), E.flood, m.clone().multiply(trs(0, .048, 0)), { userData: g }); }
}

/** gyeja nangan: solid board, band with cloud-shaped openings, S-curved posts, lotus leaves carrying a thin round rail. */
function balustrade({ b, M, E }) {
  const C = carvedMat(), y0 = 3.150, yA = 3.375, yM = 3.405, yT = 3.685, yL = 3.730, rail = YF + B.railH - .026, n1 = 28, n2 = 2, out = .115, zc = [ZF + CW / 2, ZB - CW / 2], xr = B.x1 - .10; // out = hand rail in front of the panel face
  const sides = [ // origin (left end seen from outside), direction, normal, length, intervals
    { o: [B.x0, B.z1], ry: 0, L: B.x1 - B.x0, n: n1 }, { o: [B.x1, B.z0], ry: Math.PI, L: B.x1 - B.x0, n: n1 }, // front and rear gallery, then the four short returns to the corner columns (end = where the free end is)
    { o: [xr, B.z1], ry: Math.PI / 2, L: B.z1 - zc[0], n: n2, free: 0 }, { o: [xr, zc[1]], ry: Math.PI / 2, L: zc[1] - B.z0, n: n2, free: 1 }, { o: [-xr, zc[0]], ry: -Math.PI / 2, L: B.z1 - zc[0], n: n2, free: 1 }, { o: [-xr, B.z0], ry: -Math.PI / 2, L: zc[1] - B.z0, n: n2, free: 0 }];
  const hole = (() => { const s = new THREE.Path(), h = .046, w = .088; s.moveTo(-w, 0); s.quadraticCurveTo(-w * .80, h * .30, -w * .66, h * .42); s.quadraticCurveTo(-w * .60, h * .98, -w * .22, h); s.quadraticCurveTo(0, h * 1.10, w * .22, h); s.quadraticCurveTo(w * .60, h * .98, w * .66, h * .42); s.quadraticCurveTo(w * .80, h * .30, w, 0); s.quadraticCurveTo(w * .80, -h * .30, w * .66, -h * .42); s.quadraticCurveTo(w * .60, -h * .98, w * .22, -h); s.quadraticCurveTo(0, -h * 1.10, -w * .22, -h); s.quadraticCurveTo(-w * .60, -h * .98, -w * .66, -h * .42); s.quadraticCurveTo(-w * .80, -h * .30, -w, 0); return s; })();
  const post = [], head = []; for (const S of sides) {
    const m = trs(S.o[0], 0, S.o[1], 0, S.ry), d = S.L / S.n, at = (g, mt, x, y, z, o, ry = 0, rz = 0) => b.add(g, mt, m.clone().multiply(trs(x, y, z, 0, ry, rz)), o), long = S.n > 20;
    // boards run over several bays; the pierced band is one piece per bay, hidden joints behind the posts
    const cuts = long ? [0, 9, 19, 28] : [0, 2]; for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i] * d + (i ? .002 : .02), c = cuts[i + 1] * d - (i === cuts.length - 2 ? .02 : .002); at(chamfer(c - a, yA - y0, .034, { r: .004, seed: uid(), grain: 'x' }), M.wood, (a + c) / 2, (y0 + yA) / 2, -.017, { tint: T(1.25, uid(), .2) }); for (const [p, q, z, th] of [[yA, yM, .004, .050], [yT, yL, .010, .066]]) at(chamfer(c - a, q - p, th, { r: .006, seed: uid(), grain: 'x' }), p > 3.6 ? E.railSnow : M.wood, (a + c) / 2, (p + q) / 2, z - .020, { tint: T(1.35, uid(), .14) }); }
    for (let i = 0; i < S.n; i++) { const s = new THREE.Shape(); const w = d - .02, h = yT - yM; s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); s.holes.push(hole); at(prism(s, .024, { plane: 'xy', r: .003, grain: 'x', seed: uid() % 97, curve: 4 }), M.wood, (i + .5) * d, (yM + yT) / 2, -.018, { tint: T(1.2, uid(), .2) }); }
    for (let i = 0; i <= S.n; i++) { const end = i === 0 || i === S.n, x = i * d + (i === 0 ? .03 : i === S.n ? -.03 : 0) + (rnd(i, S.ry, 1) - .5) * .008; if (end && !long) continue; post.push([m.clone().multiply(trs(x, y0 - .015, -.001, 0, (rnd(i, S.ry, 2) - .5) * .03, (rnd(i, S.ry, 3) - .5) * .012)), end]); head.push(m.clone().multiply(trs(x, rail - .086, out + .002, 0, (rnd(i, S.ry, 4) - .5) * .05))); }
    { // hand rail: two or three thin poles, a little crooked
      const J = long ? [-.075, S.L * .36, S.L * .69, S.L + .075] : S.free ? [.004, S.L + .15] : [-.15, S.L - .004]; for (let i = 0; i < J.length - 1; i++) { const p = Array.from({ length: 9 }, (_, k) => { const t = k / 8; return new THREE.Vector3(mix(J[i], J[i + 1], t), rail + Math.sin(t * Math.PI) * (rnd(i, S.ry, 7) - .6) * .012, out + (rnd(k, i, S.n) - .5) * .004); }); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, .0255, 9, false), uv = g.attributes.uv, L = J[i + 1] - J[i]; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k) * .16 + i * .21, uv.getX(k) * L + i * .7); at(g, E.railSnow, 0, 0, 0, { tint: T(1.75, uid(), .1) }); }
    }
  }
  // posts and lotus leaves are instanced
  const gp = carved('post', { t: .076, r: .012 }); gp.applyMatrix4(Q.makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); // a up, b outwards, thickness sideways
  const gh = carved('lotus', { t: .058, r: .008 }); const inst = (g, list, name) => { const o = new THREE.InstancedMesh(g, C, list.length), c = new THREE.Color(); list.forEach((e, i) => { const [m4] = Array.isArray(e) ? e : [e]; o.setMatrixAt(i, m4); const t = T(1.35, i * 7 + name.length, .22); o.setColorAt(i, c.setRGB(...t)); }); o.name = 'front:' + name; o.userData.gi = false; E.extra.push(o); };
  for (const g of [gp, gh]) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); inst(gp, post, 'rail-posts'); inst(gh, head, 'rail-lotus');
}

function frame({ b, M, W, E }) {
  const C = carvedMat(), w = M.wood, h = CW / 2, zm = (ZF + ZB) / 2, U = (d) => under('gate', d);
  for (const x of X) for (const z of [ZF, ZB]) b.add(chamfer(CW, YP - YF, CW, { r: .018, seed: uid(), jitter: .003 }), w, trs(x, (YP + YF) / 2, z), { tint: T(1.25, uid(), .12) });
  for (const [z, s] of [[ZF, 1], [ZB, -1]]) {
    for (let i = 0; i < 3; i++) { const a = X[i] + h, c = X[i + 1] - h, L = (c - a) / 2, m = (a + c) / 2; // tie beam, soro blocks with daylight between them, purlin support
      b.add(beamBox(a, YT - .185, z - .075, c, YT, z + .075, { r: .012, wane: .007 }), w, null, { tint: T(1.45) }); b.add(beamBox(a, 5.615, z - .055, c, YP - .002, z + .055, { r: .012, wane: .006 }), w, null, { tint: T(1.05) }); const n = i === 1 ? 7 : 5; for (let k = 1; k < n; k++) b.add(prism([[-.075, 0], [.075, 0], [.105, .085], [.105, 5.615 - YT], [-.105, 5.615 - YT], [-.105, .085]], .125, { plane: 'xy', r: .008, grain: 'x', seed: k }), w, trs(a + (c - a) * k / n, YT, z), { tint: T(1.15) });
      // carved frieze and the hanging boards beside the columns (front only: the back is plain, as the views show)
      if (s > 0) for (const e of [-1, 1]) { b.add(carved('frieze', { t: .058, r: .006, pts: [...friezePts(L), [L, 0], [0, 0]] }), C, trs(m, YT - .186, z + .012, 0, 0, 0, e, 1, 1), { tint: T(2.0, uid(), .10), userData: { gi: false } }); b.add(carved('leg', { t: .058, r: .006 }), C, trs(e < 0 ? a : c, YT - .186 - .10, z + .012, 0, 0, -Math.PI / 2).multiply(trs(0, 0, 0, 0, 0, 0, 1, e < 0 ? 1 : -1, 1)), { tint: T(2.1, uid(), .12), userData: { gi: false } }); }
    }
    for (const x of X) { // bracket arms at the heads
      const o = z + s * (h - .01), arm = (px, pz, ry, y, k = 1, t = .115, kind = 'arm') => b.add(carved(kind, { t, r: .008, seed: uid() % 7 }), C, trs(px, y, pz, 0, ry, 0, k, k, 1), { tint: T(1.3, uid(), .12), userData: { gi: false } });
      arm(x, o, -s * Math.PI / 2, 5.245, 1.0); arm(x, o, -s * Math.PI / 2, 5.675, 1.05, .20, 'nose'); // tongue, head of the cross beam
      for (const e of [-1, 1]) { const corner = x * e > 4; if (corner) { arm(x + e * (h - .01), z, e > 0 ? 0 : Math.PI, 5.245, .95); arm(x + e * (h - .01), z, e > 0 ? 0 : Math.PI, 5.675, .95, .11, 'nose'); } else arm(x + e * (h - .01), z, e > 0 ? 0 : Math.PI, 5.665, .92, .095, 'nose'); }
      b.add(prism([[-.13, 0], [.13, 0], [.17, .075], [.17, .16], [-.17, .16], [-.17, .075]], .30, { plane: 'xy', r: .01, grain: 'x', seed: 5 }), w, trs(x, YT - .02, z), { tint: T(1.1) });
    }
  }
  // cross beams, short posts and the second tier carrying the inner purlins and the ridge
  const wq = 0.9, yQ = U(wq) - .17 - .13, yR = U(0) - .17 - .13; for (const x of X) {
    const end = Math.abs(x) > 4; if (end) { b.add(beamBox(x - .075, YT - .185, ZB + h, x + .075, YT, ZF - h, { r: .012, wane: .007 }), w, null, { tint: T(1.2) }); b.add(beamBox(x - .055, 5.615, ZB + h, x + .055, YP - .002, ZF - h, { r: .012 }), w, null, { tint: T(1.05) }); for (let k = 1; k < 6; k++) b.add(prism([[-.075, 0], [.075, 0], [.105, .085], [.105, 5.615 - YT], [-.105, 5.615 - YT], [-.105, .085]], .125, { plane: 'zy', r: .008, grain: 'z', seed: k }), w, trs(x, YT, mix(ZB + h, ZF - h, k / 6)), { tint: T(1.15) }); continue; }
    b.add(beamBox(x - .145, 5.535, ZB + h, x + .145, 5.875, ZF - h, { r: .045, wane: .016 }), w, null, { tint: T(1.15) }); for (const s of [-1, 1]) b.add(chamfer(.20, yQ - .20 - 5.86, .22, { r: .015, seed: uid() }), w, trs(x, (yQ - .20 + 5.86) / 2, zm + s * wq), { tint: T(1.1) }); b.add(beamBox(x - .10, yQ - .21, zm - wq - .17, x + .10, yQ + .01, zm + wq + .17, { r: .03, wane: .01 }), w, null, { tint: T(1.1) });
    b.add(prism([[-.24, yQ], [.24, yQ], [.17, mix(yQ, yR, .55)], [.10, yR], [-.10, yR], [-.17, mix(yQ, yR, .55)]], .12, { plane: 'zy', r: .01, grain: 'y', seed: 3 }), w, trs(x, 0, zm), { tint: T(1.1) });
  }
  // plaster walls of the two ends, both faces
  for (const s of [-1, 1]) for (const [dir, inn] of [[s > 0 ? '-x' : '+x', 1], [s > 0 ? '+x' : '-x', 0]]) {
    const wl = W(dir, s * X[3]), a = ZB + h - .01, c = ZF - h + .01; wl.panel(a, c, YF, YT - .18, { mat: E.ochre, off: .030, stain: foot(.35, .35, YT - .18), lm: inn ? 8 : 0 }); wl.post(zm, .15, YF, YT - .185, { th: .075, k: 1.15 }); wl.rail(a, zm - .075, 4.28, 4.41, { th: .060, k: 1.1 }); wl.rail(zm + .075, c, 4.28, 4.41, { th: .060, k: 1.1 }); wl.rail(a, c, YF, YF + .14, { th: .070, k: 1.0 });
  }
  // low rail round the stair opening
  { const H = HOLE, y = YF + .62; for (const [p, q] of [[H.x0 - .03, H.z0], [H.x1 + .03, H.z0], [H.x1 + .03, H.z1]]) b.add(chamfer(.07, .66, .07, { r: .008, seed: uid() }), w, trs(p, YF + .33, q), { tint: T(1.2) }); b.add(beamBox(H.x1 + .005, y, H.z0, H.x1 + .055, y + .05, H.z1, {}), w, null, { tint: T(1.2) }); b.add(beamBox(H.x0, y, H.z0 - .025, H.x1, y + .05, H.z0 + .025, {}), w, null, { tint: T(1.2) }); }
}

/** Big barrel drum on a low trestle, axis along Z: two hides with the three-part swirl, brown staves, rows of studs. */
function drum({ b, M, E }) {
  const D = GATE.drum, R = D.d / 2, L = D.len, n = 24; const body = lathe(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.abs(t * 2 - 1); return [R * (1 + .075 * (1 - a * a)) - (a > .985 ? .012 : 0), (t - .5) * L]; }), 56); body.rotateX(Math.PI / 2); b.add(body, M.wood, trs(D.x, D.y, D.z), { tint: [1.15, .74, .56] });
  { const S = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832; S.push([Math.cos(a), Math.sin(a), a]); } for (const [c, s, a] of S) b.add(chamfer(.006, .004, L * .90, { r: .001 }), M.iron, trs(D.x + c * R * 1.0605, D.y + s * R * 1.0605, D.z, 0, 0, a), { tint: [.5, .4, .35], userData: { gi: false } }); } // joints between the staves
  for (const s of [1, -1]) {
    const g = new THREE.CircleGeometry(R - .004, 56), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getY(i)) / R; p.setZ(i, .016 * (1 - d * d)); } g.computeVertexNormals(); b.add(g, E.drum, trs(D.x, D.y, D.z + s * (L / 2 + .004), 0, s > 0 ? 0 : Math.PI, s > 0 ? 0 : .5)); b.add(new THREE.TorusGeometry(R - .004, .013, 8, 56), M.matte, trs(D.x, D.y, D.z + s * (L / 2 - .003)), { tint: [.62, .54, .42] });
    const band = new THREE.CylinderGeometry(R + .012, R + .006, .085, 56, 1, true).rotateX(Math.PI / 2 * s); b.add(band, M.matte, trs(D.x, D.y, D.z + s * (L / 2 - .045)), { tint: [.60, .52, .40] }); // hide pulled over the rim, wavy lower edge under the studs
    const st = new THREE.SphereGeometry(.0135, 7, 4, 0, 6.2832, 0, Math.PI / 2).rotateX(0); for (const [off, m] of [[.060, 58], [.105, 58]]) for (let i = 0; i < m; i++) { const a = (i + (off > .08 ? .5 : 0)) / m * 6.2832, r = R + (off > .08 ? .016 : .010); b.add(st, M.iron, trs(D.x + Math.cos(a) * r, D.y + Math.sin(a) * r, D.z + s * (L / 2 - off), 0, 0, a - Math.PI / 2), { tint: [1.1, .95, .8], userData: { gi: false } }); }
    b.add(new THREE.TorusGeometry(.055, .008, 6, 18), M.iron, trs(D.x + s * (R * 1.075 + .04), D.y + .12, D.z, 0, 0), { tint: [1, 1, 1], userData: { gi: false } });
  }
  const yb = YF, w = M.wood, k = 1.1; for (const s of [-1, 1]) { const z = D.z + s * .36; b.add(prism([[-.80, .16], [.80, .16], [.80, .42], [.70, .50], [.575, .52], [.36, .378], [0, .305], [-.36, .378], [-.575, .52], [-.70, .50], [-.80, .42]], .11, { plane: 'xy', r: .01, grain: 'x', seed: 6 }), w, trs(D.x, yb, z), { tint: T(k) }); for (const e of [-1, 1]) b.add(chamfer(.12, .20, .13, { r: .01, seed: uid() }), w, trs(D.x + e * .66, yb + .10, z), { tint: T(k) }); }
  for (const e of [-1, 1]) b.add(beamBox(D.x + e * .66 - .045, yb + .05, D.z - .46, D.x + e * .66 + .045, yb + .13, D.z + .46, {}), w, null, { tint: T(k) });
}

/** Name board under the eave: black boards, purple-red frame with a moulded inner edge, tilted forward, resting on two arms and hung from hooks. */
function sign({ b, M, E }) {
  const S = GATE.sign, m = trs(S.x, S.y, S.z, S.tilt), f = .070, w = S.w, h = S.h, add = (g, mt, x, y, z, o) => b.add(g, mt, m.clone().multiply(trs(x, y, z)), o), red = [.27, .23, .34];
  add(new THREE.PlaneGeometry(w - 2 * f + .004, h - 2 * f + .004), E.sign, 0, 0, .010, { lm: 40 }); add(chamfer(w - .04, h - .04, .024, { r: .003, seed: 8 }), M.wood, 0, 0, -.014, { tint: [.5, .5, .5] });
  const bev = (L, seed) => prism([[-.020, -f / 2 - .004], [.020, -f / 2 - .004], [.034, -f / 2 + .016], [.040, f / 2 - .010], [.028, f / 2 + .004], [-.020, f / 2 + .004]], L, { plane: 'zy', r: .002, grain: 'x', seed }); // section: z forward, y towards the outside
  for (const [L, x, y, rz] of [[w, 0, h / 2 - f / 2, 0], [w, 0, -h / 2 + f / 2, Math.PI], [h - f * .9, w / 2 - f / 2, 0, -Math.PI / 2], [h - f * .9, -w / 2 + f / 2, 0, Math.PI / 2]]) b.add(bev(L, uid() % 9), E.brownSnow, m.clone().multiply(trs(x, y, .004, 0, 0, rz)), { tint: red });
  for (const s of [-1, 1]) { b.add(beamBox(S.x + s * .95 - .04, S.y - h / 2 - .080, ZF + .06, S.x + s * .95 + .04, S.y - h / 2 - .008, S.z + .030, { r: .008 }), M.wood, null, { tint: T(1.1) }); b.add(new THREE.CylinderGeometry(.008, .008, .46, 6).rotateX(Math.PI / 2 - .25), M.iron, trs(S.x + s * 1.05, S.y + h / 2 + .06, .92), { tint: [1, 1, 1], userData: { gi: false } }); }
}
