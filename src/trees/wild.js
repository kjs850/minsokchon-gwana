// Trees of the woods, all made of ribbons and small lumps (lace.js) at the origin, 1 = metres. lod 1: seen from 8..40 m, 2: up to 130 m,
// 3: beyond. A far tree has fewer but thicker strokes; the ribbon shader keeps every stroke at least a good half pixel wide.
import { mulberry } from '../core/tex.js';
import { Lace, S, sp, tone, shade } from './lace.js';
import { DRY } from './hero.js';
import { mix, clamp } from './mesh.js';
import { Pads } from './pads.js';

/** from/to = where limbs leave the stem (share of h), n = their number, tilt = [low, high] from the vertical, len(t) = limb length / h, top = limbs into which the stem ends */
const FORM = {
  oak: { R: .0135, to: .56, from: .30, n: 3, tilt: [1.05, .75], len: () => .25, top: 4, topLen: .44, wob: .035, bark: [tone(.150, .132, .112), tone(.125, .108, .092)], twig: [tone(.130, .105, .086), tone(.150, .118, .094)] },
  ash: { R: .0105, to: .97, from: .30, n: 10, tilt: [.85, .35], len: (t) => .30 * (1 - t * .72), top: 1, topLen: .10, wob: .022, bark: [tone(.185, .172, .150), tone(.160, .146, .126)], twig: [tone(.150, .110, .090), tone(.165, .130, .108)] },
  vase: { R: .0125, to: .22, from: .20, n: 0, tilt: [.6, .5], len: () => .3, top: 5, topLen: .62, wob: .02, bark: [tone(.170, .158, .140), tone(.200, .186, .164)], twig: [tone(.135, .098, .080), tone(.155, .112, .090)] },
  young: { R: .0095, to: .97, from: .12, n: 14, tilt: [1.15, .55], len: (t) => .27 * (1 - t * .8), top: 1, topLen: .08, wob: .03, brown: .8, bark: [tone(.140, .122, .104), tone(.120, .104, .090)], twig: [tone(.140, .105, .082), tone(.120, .090, .072)] },
  poplar: { R: .0100, to: .97, from: .38, n: 11, tilt: [.62, .38], len: (t) => .22 * (1 - t * .7), top: 1, topLen: .10, wob: .012, bark: [tone(.36, .345, .315), tone(.31, .30, .275)], twig: [tone(.185, .155, .130), tone(.200, .170, .140)] },
  larch: { R: .0098, to: .98, from: .16, n: 20, tilt: [1.62, 1.15], len: (t) => .20 * (1 - t * .92) + .015, top: 1, topLen: .05, wob: .006, bark: [tone(.150, .112, .090), tone(.135, .102, .084)], twig: [tone(.215, .150, .096), tone(.190, .130, .086)] },
  // tall kind for the belts round the office: long clean stem, crown swept upwards
  elm: { R: .0120, to: .46, from: .32, n: 3, tilt: [.8, .55], len: () => .26, top: 4, topLen: .56, wob: .025, bark: [tone(.135, .120, .104), tone(.115, .102, .090)], twig: [tone(.120, .094, .078), tone(.140, .108, .088)] },
};

/** Bare tree of height h. dense = more twigs for trees that are seen singly. */
export function bare(L, form, seed, lod, h, dense = 1) {
  const F = FORM[form], r = mulberry(seed * 977 + 31), bk = F.bark[r() * 2 | 0], tw = F.twig[r() * 2 | 0], R = F.R * h * (.85 + r() * .35), thickT = lod === 1 ? .0036 : lod === 2 ? .013 : .030, sn = lod === 1 ? .026 : lod === 2 ? .055 : .10, brown = F.brown && r() < F.brown;
  const rib = (n, c, id, s0, s1, blunt) => L.rib(S, n, c, id, s0, s1, 0, blunt), snow = (n, k, id, s) => { if (r() < k) L.thread(S, n, sn * (.8 + r() * .5), id, s, s); };
  const turn = (dx, dy, dz, a, tilt) => { // a new direction leaving (dx,dy,dz) by `tilt` towards azimuth a
    let ux = -dz, uz = dx, l = Math.hypot(ux, uz); if (l < .05) { ux = 1; uz = 0; l = 1; } ux /= l; uz /= l; const vx = -uz * dy, vy = uz * dx - ux * dz, vz = ux * dy, c = Math.cos(tilt), s = Math.sin(tilt), p = Math.cos(a) * s, q = Math.sin(a) * s; return [dx * c + ux * p + vx * q, dy * c + vy * q, dz * c + uz * p + vz * q]; };
  const fan = (x, y, z, d, l) => { // last twigs
    const n = lod === 1 ? Math.round((2.6 + r() * 1.8) * dense) : 2 + (lod === 2 && r() < .5 ? 1 : 0); for (let i = 0; i < n; i++) { const e = turn(d[0], d[1], d[2], r() * 6.28, .25 + r() * .75), q = l * (.55 + r() * .75), up = .10 * q; if (lod === 1 && r() < .4) { sp(0, x, y, z, thickT * 1.2); sp(1, x + e[0] * q * .5 + (r() - .5) * q * .12, y + e[1] * q * .5, z + e[2] * q * .5 + (r() - .5) * q * .12, thickT); sp(2, x + e[0] * q, y + e[1] * q + up, z + e[2] * q, .001); rib(3, tw, .15 + r() * .85, .01, .02); snow(3, .4, .3 + r() * .7, .015); }
      else { sp(0, x, y, z, thickT); sp(1, x + e[0] * q, y + e[1] * q + up, z + e[2] * q, .001); rib(2, tw, lod === 1 ? .15 + r() * .85 : lod === 2 ? r() * .6 : r() * .3, .01, .02); }
      if (brown && r() < (lod === 1 ? .9 : .75)) { const m = lod === 1 ? 3 : 1; for (let j = 0; j < m; j++) { const f = .5 + r() * .5, w = lod === 1 ? .019 : lod === 2 ? .055 : .13, c = DRY[r() * 4 | 0], X = x + e[0] * q * f, Y = y + e[1] * q * f, Z = z + e[2] * q * f; sp(0, X, Y, Z, w); sp(1, X + (r() - .5) * w * 3, Y - w * (2 + r() * 2), Z + (r() - .5) * w * 3, .001); rib(2, c, r() * .5, .015, .02); } } } };
  const limb = (x, y, z, d, l, rad, dep) => {
    const n = lod === 1 ? (dep ? 3 : 4) : lod === 2 ? 3 : dep ? 2 : 3; let e = d; const X = [[x, y, z]], D = [d], up = form === 'larch' ? .04 : .16; sp(0, x, y, z, rad); for (let i = 1; i < n; i++) { const a = [e[0] + (r() - .5) * .26, e[1] + up + (r() - .5) * .12, e[2] + (r() - .5) * .26], m = 1 / Math.hypot(...a); e = [a[0] * m, a[1] * m, a[2] * m]; x += e[0] * l / (n - 1); y += e[1] * l / (n - 1); z += e[2] * l / (n - 1); X.push([x, y, z]); D.push(e); sp(i, x, y, z, Math.max(thickT, mix(rad, rad * .35, i / (n - 1)))); }
    rib(n, dep ? tw : bk, 0, .001 + dep * .003, .006 + dep * .004, true); snow(n, dep > 1 ? .4 : dep ? .6 : .9, 0, .004 + dep * .003);
    const last = lod === 1 ? 2 : lod === 2 ? 1 : 0, kids = lod === 1 ? (dep ? 2 : 3) : lod === 2 ? 2 : 0; if (dep >= last) { fan(x, y, z, e, l * (lod === 3 ? .62 : .66) * (dep ? 1 : .8)); if (r() < (lod === 3 ? .6 : lod === 2 ? .3 : .35)) { const i = n - 2, m = X[i]; fan((m[0] + x) / 2, (m[1] + y) / 2, (m[2] + z) / 2, e, l * .5); } return; }
    for (let i = 0; i < kids + (dep || lod > 1 ? 0 : r() < .5 ? 1 : 0); i++) { const f = i === 0 ? 1 : .35 + .6 * r(), k = f * (n - 1), j = Math.min(n - 2, k | 0), g = k - j, a = X[j], b = X[j + 1]; limb(mix(a[0], b[0], g), mix(a[1], b[1], g), mix(a[2], b[2], g), turn(...D[j + 1], r() * 6.28, i ? .5 + r() * .5 : .12 + r() * .25), l * (i ? .5 + r() * .22 : .62), Math.max(thickT, rad * (i ? .42 : .5)), dep + 1); }
  };
  // stem
  const m = lod === 1 ? 6 : lod === 2 ? 4 : 3, T = [], lx = (r() - .5) * .10, lz = (r() - .5) * .10, w0 = r() * 6.28, H = h * F.to, bow = F.wob * h; for (let i = 0; i <= m; i++) { const t = i / m, y = t * H, b = Math.sin(t * 4.2 + w0) - Math.sin(w0); T.push([lx * y + b * bow * .5, y, lz * y + b * bow * .5 * Math.cos(w0 * 2), R * mix(1, F.to > .9 ? .16 : .70, t)]); } const foot = T[0].slice(); foot[1] = -1.1; T.unshift(foot); T[1][3] *= 1.04; if (lod === 1) T.splice(1, 1, [T[1][0], -.05, T[1][2], R * 1.35], [T[1][0], .35, T[1][2], R * 1.05]);
  T.forEach((p, i) => sp(i, ...p)); rib(T.length, bk, 0, 0, F.to > .9 ? .006 : .001, true); const base = T.length - 1 - m, at = (f) => { const k = clamp(f / F.to) * m, i = Math.min(m - 1, k | 0), g = k - i, a = T[base + i], b = T[base + i + 1]; return [mix(a[0], b[0], g), Math.max(0, mix(a[1], b[1], g)), mix(a[2], b[2], g), mix(a[3], b[3], g)]; };
  let az = r() * 6.28; const cut = lod === 3 ? .36 : lod === 2 ? .56 : .9, n = Math.round(F.n * cut * (.85 + r() * .3)); for (let i = 0; i < n; i++) { const t = (i + r() * .7) / n, f = mix(F.from, F.to * .97, t), p = at(f), tilt = mix(F.tilt[0], F.tilt[1], t) * (.85 + r() * .3); az += 2.4 + (r() - .5) * .8; limb(p[0], p[1], p[2], [Math.cos(az) * Math.sin(tilt), Math.cos(tilt), Math.sin(az) * Math.sin(tilt)], F.len(t) * h * (.75 + r() * .5), Math.min(p[3] * .6, R * .42), lod === 1 && F.n > 9 ? 1 : 0); }
  const e = at(F.to); az = r() * 6.28; const tn = lod === 3 ? Math.min(F.top, 3) + (F.top > 3 && r() < .5 ? 1 : 0) : F.top; for (let i = 0; i < tn; i++) { az += 6.283 / F.top + (r() - .5) * .7; const tilt = F.top > 1 ? (form === 'vase' ? .20 + r() * .38 : i ? .32 + r() * .38 : .10) : .1; limb(e[0], e[1], e[2], [Math.cos(az) * Math.sin(tilt), Math.cos(tilt), Math.sin(az) * Math.sin(tilt)], F.topLen * h * (.62 + r() * .3), e[3] * (F.top > 1 ? .68 : .9), 0); }
}

/** Pines. form: 'red' (Pinus densiflora: bare orange stem, umbrella of loose clouds), 'lean' (the same grown towards the light), 'white' (Korean white pine: pyramid of whorls) */
export function pine(L, form, seed, lod, h, B) {
  const r = mulberry(seed * 613 + 7), white = form === 'white', R = h * (white ? .0125 : .0145) * (.9 + r() * .3), foot = tone(.135, .110, .094), top = white ? tone(.120, .100, .086) : tone(.225, .125, .078), m = lod === 1 ? 7 : lod === 2 ? 4 : 3, T = [], lean = form === 'lean' ? .22 + r() * .14 : (r() - .5) * .12, la = r() * 6.28, w = r() * 6.28, bow = white ? .004 : .028; for (let i = 0; i <= m; i++) { const t = i / m, y = t * h * .97, s = (Math.sin(t * 5 + w) - Math.sin(w)) * bow * h, q = lean * h * Math.sin(t * 1.5); T.push([Math.cos(la) * q + s * Math.sin(la), y, Math.sin(la) * q - s * Math.cos(la), R * mix(1, .22, t)]); }
  const at = (f) => { const k = clamp(f) * m, i = Math.min(m - 1, k | 0), g = k - i, a = T[i], b = T[i + 1]; return [mix(a[0], b[0], g), mix(a[1], b[1], g), mix(a[2], b[2], g), mix(a[3], b[3], g)]; };
  if (lod < 3) { const cut = Math.max(1, Math.round(m * .38)); sp(0, T[0][0], -1.1, T[0][2], R * 1.1); for (let i = 0; i <= cut; i++) sp(i + 1, ...T[i]); L.rib(S, cut + 2, foot, 0, 0, 0, 0, true); for (let i = cut; i <= m; i++) sp(i - cut, T[i][0], T[i][1], T[i][2], T[i][3] * (i === cut ? .985 : 1)); L.rib(S, m - cut + 1, top, 0, 0, .004); } else { sp(0, T[0][0], -1.1, T[0][2], R * 1.1); for (let i = 0; i <= m; i++) sp(i + 1, ...T[i]); L.rib(S, m + 2, shade(top, .8), 0, 0, .004); }
  const n = lod === 1 ? (white ? 27 : 17) : lod === 2 ? (white ? 19 : 15) : white ? 9 : 8, f0 = white ? .17 : .54 + r() * .12, env = (t) => (white ? .185 * (1 - t * .92) : .185 * Math.sqrt(Math.max(.05, 1 - (t * 1.12 - .30) ** 2 * 1.5))) * h, big = (lod === 1 ? .094 : lod === 2 ? .100 : .122) * h * (white ? .95 : 1); let az = r() * 6.28;
  const pad = (x, y, z, R, H) => { const k = .82 + r() * .4; if (lod === 1) B.cloud(r, x, y, z, R, H, k * 1.22); else B.face(r, x, y, z, R, H, (r() - .5) * .42, k); };
  for (let i = 0; i < n; i++) { const top1 = i === n - 1, t = top1 ? 1 : white ? 1 - Math.pow(1 - (i + r() * .6) / n, 1.5) : (i + r() * .6) / n, f = mix(f0, .975, t), p = at(f); az += 2.4 + (r() - .5); const l = top1 ? 0 : env(t) * (white ? (.55 + r() * .65) * (t > .55 ? .55 : 1) : .72 + r() * .52), k = big * (white ? mix(1.05, .36, t) : mix(1, .72, t)) * (white ? mix(.56 + r() * .80, .95, t) : .56 + r() * .80), x = p[0] + Math.cos(az) * l, z = p[2] + Math.sin(az) * l, y = p[1] + (white ? -.02 * h * (1 - t) : l * (.10 + r() * .25)); if (l > .3 && lod < 3) { sp(0, p[0], p[1] - l * .12, p[2], Math.max(.02, p[3] * .45)); sp(1, mix(p[0], x, .55), p[1] + (y - p[1]) * .25 - l * .02, mix(p[2], z, .55), Math.max(.016, p[3] * .32)); sp(2, x, y - k * .1, z, .012); L.rib(S, 3, top, 0, .001, .006); if (lod === 1 && r() < .4) L.thread(S, 3, .022, 0, .001, .006); }
    pad(x, y - (white && top1 ? k * (lod === 1 ? .3 : 1.0) : 0), z, k * (top1 ? (white ? .72 : 1.4) : 1), k * (top1 ? (white ? (lod === 1 ? 1.8 : 2.5) : .85) : 1) * (lod === 1 ? .70 + r() * .45 : .85 + r() * .60)); if (lod === 1 && !top1 && l > 1 && r() < (white ? .6 : .75)) { const q = k * (.45 + r() * .3); pad(mix(p[0], x, .5) + (r() - .5) * k, y + (r() - .35) * k * .5, mix(p[2], z, .5) + (r() - .5) * k, q, q * .8); } }
  if (!white && lod < 3) for (let i = 0; i < (lod === 1 ? 5 : 2); i++) { const p = at(.2 + r() * .32), a = r() * 6.28, l = .3 + r() * 1.1; sp(0, p[0], p[1], p[2], .022); sp(1, p[0] + Math.cos(a) * l, p[1] + (r() - .4) * .3, p[2] + Math.sin(a) * l, .004); L.rib(S, 2, foot, 0, 0, 0); } // dead snags
}

/** Undergrowth: azaleas and saplings with caught snow. */
export function brush(L, seed, lod, h) {
  const r = mulberry(seed * 389 + 3), c = tone(.115, .088, .072), n = lod === 1 ? 16 : lod === 2 ? 8 : 5; for (let i = 0; i < n; i++) { const a = r() * 6.28, t = .2 + r() * .7, l = h * (.6 + r() * .5), w = lod === 1 ? .006 : lod === 2 ? .016 : .034, x = Math.cos(a) * .1, z = Math.sin(a) * .1, dx = Math.cos(a) * Math.sin(t), dz = Math.sin(a) * Math.sin(t), dy = Math.cos(t); sp(0, x, -.2, z, w); sp(1, x + dx * l * .5, dy * l * .6, z + dz * l * .5, w * .8); sp(2, x + dx * l, dy * l + .1 * l, z + dz * l, .001); L.rib(S, 3, c, r() * .4, 0, .01); if (r() < .7) L.thread(S, 3, lod === 1 ? .03 : .06, 0, 0, .008);
    if (lod < 3) for (let j = 0; j < (lod === 1 ? 4 : 1); j++) { const f = .4 + r() * .6, q = l * .4 * (.6 + r() * .7), b = a + (r() - .5) * 2.4; sp(0, x + dx * l * f, dy * l * f, z + dz * l * f, w * .7); sp(1, x + dx * l * f + Math.cos(b) * q * .7, dy * l * f + q * .6, z + dz * l * f + Math.sin(b) * q * .7, .001); L.rib(S, 2, c, r() * .7, .006, .012); } }
}

/** Pools of ready trees: pool[lod] = { bare: [...], tall: [...], pine: [...], brush: [...] }, each { g: Lace, h }. */
export function pools() {
  const make = (h, fn, solid) => { const g = new Lace(1 << 9), b = solid ? new Pads(1 << 7) : null; fn(g, b); return { g, h, b }; }, out = {};
  for (const lod of [1, 2, 3]) {
    const k = lod === 3 ? 3 : 2, B = [], T = [], P = [], U = []; for (let i = 0; i < k; i++) { for (const [f, h] of [['oak', 11], ['oak', 12.5], ['ash', 12], ['vase', 10], ['young', 7]]) B.push(make(h, (g) => bare(g, f, i * 31 + B.length * 7 + lod, lod, h))); if (i < 2) { B.push(make(13, (g) => bare(g, i ? 'larch' : 'poplar', i * 5 + lod, lod, 13))); P.push(make(11, (g, b) => pine(g, 'white', i * 9 + lod, lod, 11, b), true)); } for (let j = 0; j < 3; j++) T.push(make(j === 1 ? 14 : 15.5, (g) => bare(g, j === 1 ? 'vase' : 'elm', 60 + i * 13 + j * 3 + lod, lod, j === 1 ? 14 : 15.5, 1.6))); for (let j = 0; j < 3; j++) P.push(make(j ? 11 : 13, (g, b) => pine(g, j === 2 ? 'lean' : 'red', i * 17 + j * 5 + lod, lod, j ? 11 : 13, b), true)); U.push(make(1.5, (g) => brush(g, i + lod * 3, lod, 1.5)), make(2.2, (g) => brush(g, i + 40 + lod * 3, lod, 2.2))); }
    out[lod] = { bare: B, tall: T, pine: P, brush: U };
  }
  return out;
}
