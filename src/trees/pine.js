// Korean red pine: leaning, sinuous, forked trunk (plated grey foot, orange above), few crooked limbs, flat cloud-like needle
// pads that carry the snow. Everything is built in world space; needle tufts are returned as instances.
import * as THREE from 'three/webgpu';
import { mulberry } from '../core/tex.js';
import { Geo, curve, along, tube, branchSnow, snowSheet, heap, n1, n2, sst, mix, clamp, nrm, add, cross } from './mesh.js';
import { pineFoot, pineTop } from './bark.js';
import { S, load, tone } from './lace.js';

const D = Math.PI / 180;
/** Hand drawn gestures. Stems: [dx, y, dz, r]; limbs: [stem, t, azimuth (deg, 0 = +X, 90 = +Z), length, elevation (deg), pads]. */
const GESTURE = {
  41: { near: true, stems: [ // hall yard, leaning north over the wall (20891 h300)
    [[0, -.18, 0, .165], [0, .22, 0, .138], [-.05, .85, -.12, .124], [-.17, 1.55, -.36, .117], [-.28, 2.25, -.62, .111], [-.40, 2.85, -.73, .100], [-.30, 3.45, -.82, .084], [-.43, 4.0, -1.05, .063], [-.36, 4.6, -1.12, .041], [-.46, 5.05, -1.22, .026]],
    [[-.30, 2.4, -.64, .072], [-.12, 2.85, -.52, .067], [.16, 3.3, -.30, .055], [.24, 3.8, -.22, .042], [.42, 4.35, -.06, .027]]],
  limbs: [[0, .54, 243, 2.5, 2, 4], [0, .62, 198, 1.5, 8, 3], [0, .66, 300, 1.9, 5, 3], [0, .74, 232, 2.0, 9, 3], [0, .80, 75, 1.3, 10, 3], [0, .88, 335, 1.3, 13, 2], [0, .95, 160, .9, 18, 2],
    [1, .42, 63, 1.7, 3, 3], [1, .58, 12, 1.7, 6, 3], [1, .72, 112, 1.3, 8, 3], [1, .90, 40, .9, 16, 2]] },
};
const NEEDLE_UNDER = [.95, 1, .9], WOOD = tone(.20, .105, .062); const twig = (L, P, c) => L.rib(S, load(P), c, 0, 0, .002);

export function heroPine(tree, y0, G) {
  const g = GESTURE[tree.seed], r = mulberry(tree.seed * 991 + 7), near = !!g.near, O = [tree.x, y0, tree.z], T = [], foot = pineFoot(), top = pineTop(); const w = (p) => [p[0] + O[0], p[1] + O[1], p[2] + O[2], p[3]];
  const stems = g.stems.map((s) => s.map(w)); const pads = [];
  stems.forEach((cp, si) => {
    const lo = near ? .044 : .12, all = curve(cp, lo), pts = si ? all : all.filter((p, i) => p[1] - O[1] < (near ? 2.6 : 0) || i % 3 === 0 || i === all.length - 1); // dense rings only where people stand next to it
    const sides = si ? (near ? 18 : 12) : near ? 38 : 16, H = tree.h; const roots = [r() * 6, r() * 6];
    tube(G.pine, pts, { sides, wraps: 1, v0: r() * 3, color: (s, t, p) => { const y = p[1] - O[1]; return [clamp((y / H - .30) * 1.7 + (si ? .25 : 0)), 1 - sst(.05, .7, y), 0]; },
      disp: (a, s, x, y, z, u, v) => { const h = y - O[1], q = sst(.16, .30, h / H), fl = Math.exp(-Math.max(0, h + .1) / .26); const lob = si ? 0 : fl * (.10 + .10 * Math.max(0, Math.sin(a * 3 + roots[0])) + .07 * Math.max(0, Math.sin(a * 5 + roots[1]))); const big = (n2(a * 1.2 + si * 7, s * 1.6, tree.seed) - .5) * .022 * (1 - s * .05); return lob + big * (a > .3 && a < 5.98 ? 1 : .3) + (near && !si ? mix(foot.height(u, v) * .0115, top.height(u, v) * .003, q) : 0); } });
    branchSnow(G.snow, pts.filter((_, i) => i % 2 === 0 || !near), { h: .045, seed: tree.seed + si, cut: .40, freq: 1.4, wide: .62 }); G.wood.push(cp.map((q, i) => stems[si][i]));
  });
  // old broken stubs below the crown
  for (let i = 0; i < 6; i++) { const q = along(stems[0].slice(0, 7), .35 + r() * .5), a = r() * 6.28, d = nrm([Math.cos(a), .25 + r() * .3, Math.sin(a)]), l = .05 + r() * r() * .24, k = .009 + r() * .012; const P = [0, .3, .7, 1].map((t) => [...add(q.p, d, q.r * .7 + l * t), k * (1 - t * .35)]); P.forEach((p, j) => { p[1] += Math.sin(j) * .012; }); const E = curve(P, .022); E.push([...add(E[E.length - 1], d, k * .35), k * .38]); tube(G.pine, E, { sides: 9, v0: r() * 5, color: () => [.3, .5, 0], disp: (a, s, x, y, z) => (n2(a * 2.4, s * 30, i) - .5) * k * .5 }); branchSnow(G.snow, E, { h: .016, seed: i, cut: .1, arc: 5, wide: .8 }); }

  // crooked limb: a few straight runs with uneven elbows, sagging under the snow, lifting again at the end
  const limb = (p0, az, L, el, r0, rEnd, crook, n = 5) => {
    const a = az * D; let h = a + (r() - .5) * .5, y = p0[1], x = p0[0], z = p0[2], s = 0, turn = r() < .5 ? -1 : 1; const cp = [[x, y, z, r0 * 1.4]], W = Array.from({ length: n }, () => .5 + r()), tot = W.reduce((q, w) => q + w, 0);
    for (let i = 0; i < n; i++) { const l = L * W[i] / tot, m = s + W[i] / tot * .5, e = el * D + (r() - .5) * crook * 5 + .30 * Math.cos(m * 5.2) - .10 + .30 * sst(.7, 1, m); x += Math.cos(h) * Math.cos(e) * l; z += Math.sin(h) * Math.cos(e) * l; y += Math.sin(e) * l; s += W[i] / tot; cp.push([x, y, z, mix(r0, rEnd, Math.pow(s, .75))]); if (r() < .72) turn = -turn; h = a + (h - a) * .25 + turn * (.15 + r() * r() * 1.0) * crook * 9; }
    return cp; };
  const pad = (e, az, R, fr) => { const a = R * (1.05 + r() * .35), k = a * .42; pads.push({ c: [e[0] + Math.cos(az * D) * k, e[1] + .05, e[2] + Math.sin(az * D) * k], az, a, b: R * (.70 + r() * .28), th: .10 + R * .12, from: e, fr, seed: r() * 1000 }); };
  const wood = (cp, sides, v0, snowH) => { const P = curve(cp, near ? .07 : .13); tube(G.pine, P, { sides, v0, color: () => [.95, 0, 0] }); branchSnow(G.snow, P, { h: snowH, seed: r() * 99, cut: .24 }); return P; };
  for (const [si, t, az, L, el, np] of g.limbs) {
    const at = along(curve(stems[si], .1), t), r0 = Math.min(at.r * .62, .02 + L * .022), P = wood(limb(at.p, az, L, el, r0, .018, .085), near ? 10 : 7, r() * 4, .05); G.wood.push([P[0], P[P.length >> 1], P[P.length - 1]]);
    for (let k = 0; k < np; k++) { // pads at the tip and on side branches of the outer two thirds
      if (k === 0) { const e = P[P.length - 1]; pad(e, az, .50 + L * .13 + r() * .1, .016); continue; }
      const q = along(P, 1 - (k + r() * .4) / (np + .6) * .92), s = k % 2 ? 1 : -1, a2 = az + s * (48 + r() * 34), l2 = (.55 + r() * .55) * (.55 + L * .22), B = wood(limb(q.p, a2, l2, 16 + r() * 16, q.r * .62, .011, .10, 4), near ? 7 : 5, r() * 4, .032), e = B[B.length - 1]; pad(e, a2, .40 + L * .10 + r() * .16, .011);
    }
  }
  stems.forEach((s) => { const e = s[s.length - 1]; pad(e, r() * 360, .58 + r() * .12, .022); });
  // keep the clouds apart: pads that overlap in plan get vertical air between them
  for (let it = 0; it < 6; it++) for (let i = 0; i < pads.length; i++) for (let j = i + 1; j < pads.length; j++) { const p = pads[i], q = pads[j], dh = Math.hypot(p.c[0] - q.c[0], p.c[2] - q.c[2]), dv = p.c[1] - q.c[1], need = .46; if (dh < (p.a + q.a) * .62 && Math.abs(dv) < need) { const m = (need - Math.abs(dv)) * .28 * (dv >= 0 ? 1 : -1); p.c[1] += m; q.c[1] -= m; } }
  const cap = O[1] + tree.h; for (const p of pads) p.c[1] = Math.min(p.c[1], cap - .22);
  for (const p of pads) T.push(...cloud(p, r, near, G));
  return T;
}

/** One foliage pad: fan of shoots, needle tufts, snow cushion with needles breaking through. Returns tuft instances. */
export function cloud(p, r, near, G, { coarse = false } = {}) {
  const out = [], ca = Math.cos(p.az * D), sa = Math.sin(p.az * D), [cx, cy, cz] = p.c, sd = p.seed, tilt = [(r() - .5) * .16, (r() - .5) * .16];
  const loc = (x, z) => [(x - cx) * ca + (z - cz) * sa, -(x - cx) * sa + (z - cz) * ca], rim = (a) => .80 + .42 * n1(a * 1.35 + 20, sd) + .16 * (n1(a * 4.2 + 50, sd) - .5);
  const Q = (x, z) => { const [u, v] = loc(x, z), a = Math.atan2(v / p.b, u / p.a), k = Math.abs(a) > 2.6 ? mix(rim(a), rim(-a), (Math.abs(a) - 2.6) / 1.083) : rim(a); return Math.hypot(u / p.a, v / p.b) / k; };
  const base = (x, z) => { const q = Math.min(1.02, Q(x, z)); return cy + p.th * (.8 - 1.05 * q * q) + (n2(x * 3.1, z * 3.1, sd) - .5) * .10 + (x - cx) * tilt[0] + (z - cz) * tilt[1]; };
  const lev = (x, z) => .80 - Q(x, z) + (n2(x * 5.5, z * 5.5, sd + 3) - .5) * .56 + (n2(x * 13, z * 13, sd + 5) - .5) * .30; const R = Math.max(p.a, p.b) * 1.2;
  snowSheet(G.snow, { x0: cx - R, x1: cx + R, z0: cz - R, z1: cz + R, step: near ? .074 : .110, L: lev, base: (x, z) => base(x, z) + .035, H: (l, x, z) => (.070 + .085 * n2(x * 4, z * 4, sd + 9) + .035 * n2(x * 11, z * 11, sd)) * Math.sqrt(1 - (1 - Math.min(1, l / .34)) ** 2), under: G.under, underCol: NEEDLE_UNDER, underDrop: .035 });
  // the branch runs on through the pad and gives off alternate side shoots that sweep forward
  const f = p.from, inv = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca], [fu, fv] = loc(f[0], f[2]), on = (u, v, dy = -.05) => { const [x, z] = inv(u, v); return [x, base(x, z) + dy, z]; }, SP = [[f[0], f[1], f[2], p.fr]], wv = r() * 6; const ns = near ? 6 : 4; for (let i = 1; i <= ns; i++) { const t = i / ns, q = on(mix(fu, p.a * .86, t), fv * (1 - t) + Math.sin(t * 5 + wv) * p.b * .13 * t, -.055); if (i < 3) q[1] = mix(f[1], q[1], i / 3); SP.push([...q, p.fr * (1 - t * .78)]); } twig(G.lace, SP, WOOD);
  const m = near ? 13 : 7; for (let i = 0; i < m; i++) { const t = .04 + (i + r() * .6) / m * .86, s = along(SP, t), side = i % 2 ? 1 : -1, [u0, v0] = loc(s.p[0], s.p[2]), room = Math.sqrt(Math.max(.08, 1 - (u0 / p.a) ** 2)) * p.b * (.72 + r() * .25), fw = (.35 + r() * .7) * room, k0 = s.r * .62, P = [0, .35, .7, 1].map((q) => { const e = on(u0 + fw * q * (.6 + .4 * q), v0 + side * room * Math.pow(q, .85) + (q && q < 1 ? (r() - .5) * .05 : 0), -.05 + .02 * q); return [e[0], q ? mix(s.p[1], e[1], Math.min(1, q * 1.6)) : s.p[1], e[2], Math.max(.0022, k0 * (1 - q * .65))]; }); twig(G.lace, P, WOOD);
    for (let j = 1; j <= (near ? 2 : 1); j++) { const b = along(P, .12 + j * .16 + r() * .08), g = j % 2 ? 1 : -1, a = Math.atan2(b.d[2], b.d[0]) + g * (.5 + r() * .4), a2 = a - g * .35, l = .13 + r() * .17, k = Math.min(.004, b.r * .8), m1 = [b.p[0] + Math.cos(a) * l * .5, b.p[1] + b.d[1] * l * .3 + .008, b.p[2] + Math.sin(a) * l * .5]; twig(G.lace, [[...b.p, k], [...m1, k * .8], [m1[0] + Math.cos(a2) * l * .55, m1[1] + b.d[1] * l * .3 + .03, m1[2] + Math.sin(a2) * l * .55, .002]], WOOD); } }
  const st = near ? .128 : .165; for (let x = cx - R; x < cx + R; x += st) for (let z = cz - R; z < cz + R; z += st) {
    const X = x + (r() - .5) * st * .9, Z = z + (r() - .5) * st * .9, q = Q(X, Z) + (r() - .5) * .16; if (q > 1.04) continue; const l = lev(X, Z), deep = l > .14; if (deep && r() < .22) continue;
    const [u, v] = loc(X, Z), o = nrm([(u / p.a) * ca - (v / p.b) * sa + .25 * ca, 0, (u / p.a) * sa + (v / p.b) * ca + .25 * sa]), e = sst(.4, 1, q), y = base(X, Z); let d; if (deep) d = nrm([o[0] * (.7 + r() * .6) + (r() - .5) * .7, -.30 + r() * .55, o[2] * (.7 + r() * .6) + (r() - .5) * .7]); else d = nrm([o[0] * e * 1.25 + (r() - .5) * .6, .72 - e * .5 + r() * .3, o[2] * e * 1.25 + (r() - .5) * .6]);
    out.push([X, y - (deep ? .085 : .012), Z, d, (.80 + r() * .42) * (deep ? .92 : 1), r()]); if (!deep && r() < .30) heap(G.snow, X + d[0] * .05, y + .025 + d[1] * .02, Z + d[2] * .05, .04 + r() * .045, .022 + r() * .03, .04 + r() * .045, sd + X * 9, undefined, near ? 6 : 5);
  }
  G.pads.push([cx, cy, cz, p.a, p.b, p.th + .08, p.az * D]); return out;
}

/** Needle tuft around +Y, unit scale: n needles, each one slim triangle; green with paler tips, a few brown. */
export function tuftGeo(n, width, seed, L = .105) {
  // needles sit along the last centimetres of the shoot and sweep forward like a brush
  const g = new Geo(), r = mulberry(seed); for (let i = 0; i < n; i++) {
    const t = (i + r()) / n, a = i * 2.39996 + r() * .8, sp = mix(1.22, .30, Math.pow(t, 1.15)) + (r() - .5) * .34, l = L * (.78 + r() * .44) * (1 - .15 * t), c = Math.cos(a), s = Math.sin(a), d = [Math.sin(sp) * c, Math.cos(sp), Math.sin(sp) * s], o = [c * .004, mix(-.085, .035, t), s * .004], tw = r() * 3.14, e1 = nrm(cross(d, [c, .3, s])), e2 = cross(d, e1), w = width * (.75 + r() * .5), sx = [0, 1, 2].map((k) => (e1[k] * Math.cos(tw) + e2[k] * Math.sin(tw)) * w * .5), N = nrm([d[0] * .6, d[1] * .4 + .55, d[2] * .6]);
    const old = r() < .05, h = r() * .3, b = old ? [.17, .088, .036] : [.046, .066, .027], q = old ? [.24, .135, .058] : [.078 + h * .08, .116 + h * .08, .040 + h * .02];
    const i0 = g.v(o[0] - sx[0], o[1] - sx[1], o[2] - sx[2], ...N, 0, 0, b, 1, 0), i1 = g.v(o[0] + sx[0], o[1] + sx[1], o[2] + sx[2], ...N, 0, 0, b, 1, 0), i2 = g.v(o[0] + d[0] * l, o[1] + d[1] * l - .12 * l * sp, o[2] + d[2] * l, ...N, 0, 0, q, 1, .0035); g.t(i0, i1, i2);
  }
  return g.build();
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _c = new THREE.Color();
export function tuftMesh(geo, mat, list, name) {
  const o = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, d, s, t], i) => { _q.setFromUnitVectors(_u, _d.set(...d)); _q2.setFromAxisAngle(_u, t * 6.283); _m.compose(_p.set(x, y, z), _q.multiply(_q2), _s.set(s, s, s)); o.setMatrixAt(i, _m); const k = .78 + ((t * 7.13) % 1) * .5; o.setColorAt(i, _c.setRGB(k * (1 + ((t * 3.7) % 1) * .22), k, k * .95)); }); o.name = name; o.userData.gi = false; o.computeBoundingSphere(); return o;
}
