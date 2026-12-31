// Building parts of this place, shared by the modules front, inner, hall and around. Everything goes into a Batch.
import * as THREE from 'three/webgpu';
import { trs, mix, rnd, ss, cl, chamfer, beamBox, lump, sheet, woodTint, uid, lathe, bars, boxUV, prism } from './kit.js';
import { MASONRY } from './materials.js';

/** Stone tone: grey to warm, k = brightness */
export const stoneTint = (k = 1, s = uid()) => { const a = k * (.80 + rnd(s, 1) * .38), w = (rnd(s, 2) - .5) * .12; return [a * (1 + w), a, a * (1 - w)]; };

/**
 * Column with its foot stone. kind 'round' (slight swelling, hewn) | 'square'. r = radius or half width.
 * stone: 'round' (flat drum) | 'square' (hewn block) | 'none'; sr = its radius, sh = height above y0. y0 = floor the stone stands on, y1 = top of the column.
 */
export function column(b, M, { x, z, y0, y1, r = .17, kind = 'round', stone = 'round', sr = r * 1.95, sh = .13, k = 1, mat = M.wood, seed = uid(), ry = 0 }) {
  const f = stone === 'none' ? y0 : y0 + sh; if (stone === 'round') b.add(lathe([[sr * .92, -.12], [sr, 0], [sr * 1.0, sh * .45], [sr * .90, sh * .86], [sr * .74, sh], [r * .5, sh + .001]], 28, { wob: .018, seed }), M.stone, trs(x, y0, z), { tint: stoneTint(1.5, seed) }); else if (stone === 'square') b.add(lump(sr * 2, sh + .12, sr * 2, { round: .10, bump: .02, seed, seg: 6 }), M.stone, trs(x, y0 + sh / 2 - .06, z, 0, ry + (rnd(seed) - .5) * .05), { tint: stoneTint(1.45, seed) });
  const h = y1 - f + .01, T = woodTint(1.25 * k, seed, .12); if (kind === 'round') { const n = 7, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [r * (1 - .10 * Math.pow(Math.abs(t - .33) / .67, 1.7)) * (1 + (rnd(seed, i) - .5) * .012), h * t]; }); b.add(lathe(P, 22, { wob: .010, seed }), mat, trs(x, f - .01, z, 0, seed), { tint: T }); }
  else b.add(chamfer(r * 2, h, r * 2, { r: .012, seed, jitter: .003 }), mat, trs(x, f - .01 + h / 2, z, 0, ry), { tint: T });
}

/** Tapered granite pillar (gate): h, base and top widths, foot at y0. */
export function stonePillar(b, M, { x, z, y0, h, base, top, seed = uid() }) {
  const n = 8, m = 4, pos = [], uv = [], w = (t) => mix(base, top, t) / 2, q = (c, i, k) => (rnd(seed, c, i * 7 + k) - .5) * .007, C = [[-1, 1], [1, 1], [1, -1], [-1, -1]], e = .018; const P = (s, t, c) => { const a = C[s], d = C[(s + 1) % 4], W = w(t), E = 1 - e / W; const X = mix(a[0], d[0], .5 + (c - .5) * E), Z = mix(a[1], d[1], .5 + (c - .5) * E), o = q(s, Math.round(t * n), Math.round(c * m)); const nx = (a[0] + d[0]) / 2, nz = (a[1] + d[1]) / 2; return [X * W + nx * o, t * h, Z * W + nz * o]; };
  const quad = (A, B, D, E, U) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...[A, B, D, E][i]); uv.push(...U[i]); } };
  for (let s = 0; s < 4; s++) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t0 = i / n, t1 = (i + 1) / n, c0 = j / m, c1 = (j + 1) / m; quad(P(s, t0, c0), P(s, t0, c1), P(s, t1, c1), P(s, t1, c0), [[c0 * base + s, t0 * h], [c1 * base + s, t0 * h], [c1 * base + s, t1 * h], [c0 * base + s, t1 * h]]); } for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; quad(P(s, t0, 1), P((s + 1) % 4, t0, 0), P((s + 1) % 4, t1, 0), P(s, t1, 1), [[0, t0 * h], [.02, t0 * h], [.02, t1 * h], [0, t1 * h]]); } }
  { const T = w(1) - e * .4; quad([-T, h, T], [T, h, T], [T, h, -T], [-T, h, -T], [[0, 0], [top, 0], [top, top], [0, top]]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); b.add(g, M.stone, trs(x, y0, z), { tint: stoneTint(1.62, 3) });
}

/**
 * Block masonry face on a wall line (Wall W, world coordinates p..q along it): UVs start at the foot, so the brick pattern sits right. off = how far the face stands out.
 * kind 'wall' (2.02 m pattern) | 'dam' (1.62 m). cap: sloping lime shoulder of that depth on top, ends: close the open ends (world side -1 | 1).
 */
export function blockFace(W, p, q, y0, y1, { kind = 'wall', off = .16, cap = .10, ends = [], stain = null, lm = 10 } = {}) {
  const M = W.M, a = Math.min(p * W.s, q * W.s), c = Math.max(p * W.s, q * W.s), H = MASONRY[kind].h, st = stain || ((x, y, h) => [.55 * Math.pow(cl(1 - h / .35), 1.5), .25 + .45 * cl(1 - h / .6), 0]); const mt = kind === 'dam' ? M.dam : M.block;
  const g = sheet({ x0: a, x1: c, y0: 0, y1: y1 - y0, z: 0, step: .22, stain: st }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + (H - (y1 - y0)) * (y1 - y0 < H - .3 ? 1 : 0)); W.add(g, mt, trs(0, y0, off), { lm });
  for (const e of ends) { const s = e * W.s, l = s > 0 ? c : a; W.add(sheet({ x0: 0, x1: off, y0: 0, y1: y1 - y0, step: .22, stain: st }), mt, trs(l, y0, s > 0 ? off : 0, 0, s * Math.PI / 2), { lm }); }
  if (cap) W.add(sheet({ x0: a, x1: c, y0: 0, y1: Math.hypot(cap, .045), step: .3 }), M.lime, trs(0, y1, off, -Math.atan2(cap, .045)), { lm: 6 });
}

/** Row of dressed kerb stones along X or Z: from [x0,z0] to [x1,z1] (outer top edge), w = width inwards, h = height, y = top. inward = [nx,nz] unit vector. */
export function kerb(b, M, [x0, z0], [x1, z1], { y, h = .18, w = .34, inward = [0, -1], mat = M.graniteSnow, len = 1.45, k = 1 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), d = [(x1 - x0) / L, (z1 - z0) / L]; let s = 0; while (s < L - .02) { const id = uid(); let l = len * (.75 + rnd(id) * .55); if (L - s - l < .45) l = L - s; const c = s + l / 2, X = x0 + d[0] * c + inward[0] * w / 2, Z = z0 + d[1] * c + inward[1] * w / 2; b.add(chamfer(l - .008, h, w, { r: .014, seed: id, jitter: .004 }), mat, trs(X, y - h / 2 + (rnd(id, 2) - .5) * .008, Z, 0, -Math.atan2(d[1], d[0]) + (rnd(id, 3) - .5) * .004), { tint: stoneTint(1 * k, id) }); s += l; }
}
/** Stone platform: dressed kerb round the open sides ('N','S','E','W'), courses below down to `foot`, trodden earth on top (lightmapped). */
export function platform(b, M, { x0, x1, z0, z1, y }, { foot = 0, sides = 'NSEW', course = .20, w = .36, top = M.earth, lm = 10 } = {}) {
  const S = { S: [[x0, z1], [x1, z1], [0, -1]], N: [[x1, z0], [x0, z0], [0, 1]], E: [[x1, z1], [x1, z0], [-1, 0]], W: [[x0, z0], [x0, z1], [1, 0]] }; const H = y - foot, n = Math.max(1, Math.round(H / course)), h = H / n; for (const c of sides) for (let i = 0; i < n; i++) kerb(b, M, S[c][0], S[c][1], { y: y - i * h, h: h - .004, w: w - (i ? .02 : 0), inward: S[c][2], mat: i ? M.stone : M.graniteSnow, len: i ? 1.0 : 1.45, k: i ? 1.32 : 1.0 });
  const g = sheet({ x0, x1, y0: 0, y1: z1 - z0, step: .8 }); b.add(g, top, trs(0, y - .010, z1, -Math.PI / 2), { lm, tint: [1.25, 1.22, 1.15] });
}
/** Straight flight of dressed stone steps (see FLIGHTS in layout.js); side = width of the sloped side stones. */
export function flight(b, M, F) {
  const { x0, x1, z0, z1, y0, y1, n, side } = F, r = (y0 - y1) / n, t = (z1 - z0) / (n - 1), L = x1 - x0; for (let i = 0; i < n; i++) { const top = y0 - r * i, zf = z0 + t * i; let x = x0; const back = i === 0 ? .34 : t + .10; while (x < x1 - .02) { const id = uid(); let l = 1.5 * (.7 + rnd(id) * .6); if (x1 - x - l < .5) l = x1 - x; b.add(chamfer(l - .006, r + .02, back, { r: .014, seed: id, jitter: .004 }), M.graniteSnow, trs(x + l / 2, top - (r + .02) / 2 + (rnd(id, 2) - .5) * .006, zf - back / 2 + (rnd(id, 5) - .5) * .008), { tint: stoneTint(1.02, id) }); x += l; } }
  if (side) for (const s of [-1, 1]) { const X = (s < 0 ? x0 : x1) + s * side / 2, a = [[z0 - .30, y0 + .02], [z0 + .06, y0 + .02], [z1 + .24, y1 + .16], [z1 + .24, y1 - .1], [z0 - .30, y1 - .1]]; b.add(prism([...a].reverse(), side, { plane: 'zy', r: .016, grain: 'z', seed: uid() }), M.graniteSnow, trs(X, 0, 0), { tint: stoneTint(1.02, 7 + s) }); }
}
/** Vertical bar grille or fine lattice window in a frame, on a Wall W: centre c, sill y, size w x h. pitch = bar spacing; cross = rows of thin cross bars. */
export function grille(W, c, y, w, h, { pitch = .085, bar = .032, d = .03, cross = 0, off = .03, k = 1.2, mat = W.wood } = {}) {
  const L = [], l = c * W.s, n = Math.round(w / pitch); for (let i = 1; i < n; i++) L.push([l - w / 2 + w * i / n + (rnd(i, c) - .5) * .004, y + h / 2, off, bar, h, d]); for (let i = 0; i < cross; i++) L.push([l, y + h * (i + 1) / (cross + 1), off + .002, w, bar * .8, d * .9]); W.b.add(bars(L, { back: true, seed: uid() }), mat, W.m, { tint: woodTint(k, uid(), .12), userData: { gi: false } });
}
export { trs, mix, rnd, ss, cl, chamfer, beamBox, lump, sheet, woodTint, uid, lathe, bars, boxUV, prism };
