// Belts round the site, the wooded hill behind the hall and the woods on the horizon. Every tree is a turned, scaled, tinted copy of
// one of some ninety models (wild.js) and stands on the real ground; copies are baked into one mesh per sector and distance, so a
// whole sector costs one draw call. What no visitor can see (behind a ridge, tested from eleven standpoints) is not made at all.
import { mulberry } from '../core/tex.js';
import { BOUNDS, BELTS, ROOFS, WALLS, TREES, PLACE, MOON, START, ARENA } from '../core/layout.js';
import { groundY, walkY } from '../core/terrain.js';
import { Lace } from './lace.js';
import { pools } from './wild.js';
import { heroTree } from './hero.js';
import { n2, mix, clamp, sst } from './mesh.js';
import { Pads } from './pads.js';

const [BX0, BZ0, BX1, BZ1] = BOUNDS, dB = (x, z) => Math.hypot(Math.max(BX0 - x, x - BX1, 0), Math.max(BZ0 - z, z - BZ1, 0));
const box = (x, z, ry, hx, hz) => { const c = Math.cos(ry), s = Math.sin(ry); return (X, Z, q) => { const a = X - x, b = Z - z; return Math.abs(a * c - b * s) < hx + q && Math.abs(a * s + b * c) < hz + q; }; };
const HOUSES = [...Object.values(ROOFS).map((r) => box(r.x, r.z, r.ry, r.hx, r.hz)), ...PLACE.thatch.map((t) => box(t.x, t.z, t.ry, t.w / 2 + .6, t.d / 2 + .6)), box(PLACE.shop.x, PLACE.shop.z, 0, PLACE.shop.d / 2 + .5, PLACE.shop.w / 2 + .5), box(PLACE.booth.x, PLACE.booth.z, 0, 2, 1.6)];
const segD = (x, z, [ax, az], [bx, bz]) => { const u = bx - ax, v = bz - az, t = clamp(((x - ax) * u + (z - az) * v) / (u * u + v * v)); return Math.hypot(x - ax - u * t, z - az - v * t); };
/** Is there something built (or a lawn, a lane, a hero tree) within q metres? */
function taken(x, z, q) {
  for (const h of HOUSES) if (h(x, z, q)) return true; for (const w of WALLS) if (segD(x, z, w.a, w.b) < q * .7 + .3) return true;
  const f = PLACE.field; if (x > f.x0 - q * .5 && x < f.x1 + 1 && z > f.z0 - 1 && z < f.z1 + 1) return true; if (Math.hypot(x - PLACE.ring.x, z - PLACE.ring.z) < PLACE.ring.r + 1.5) return true;
  if (x > -14 && x < 26 && z > 77 && z < 83.5) return true; if (Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r1 + 3) return true;                       // lane behind the performance ground
  for (const t of TREES) if (Math.hypot(x - t.x, z - t.z) < t.r * .62 + q * .5) return true; return false;
}

/** Height grid of the land and the skyline of the bare ground from the places where people stand. */
function skyline() {
  const H = 460, s = 7, n = Math.ceil(2 * H / s) + 1, g = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = groundY(i * s - H, j * s - H);
  const at = (x, z) => { const u = clamp((x + H) / s, 0, n - 1.001), v = clamp((z + H) / s, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i; return (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[o + n] * (1 - a) + g[o + n + 1] * a) * b; };
  const A = 360, Q = 64, R = Array.from({ length: Q }, (_, i) => 24 * Math.pow(480 / 24, i / (Q - 1))), eyes = [START.pos, [0, 0, -33], [9.5, 0, -35], [0, 0, -9], [-24, 0, 6], [-26, 0, 28], [-2, 0, 46], [12.5, 0, 44], [0, 0, 66], [-24, 0, 64], [12, 0, 20]].map((p) => { const y = walkY(p[0], p[2]) + 1.75, m = new Float32Array(A * Q); for (let a = 0; a < A; a++) { const c = Math.cos(a / A * 6.28318), d = Math.sin(a / A * 6.28318); let top = -1; for (let q = 0; q < Q; q++) { m[a * Q + q] = top; const x = p[0] + c * R[q], z = p[2] + d * R[q]; top = Math.max(top, (at(x, z) - y) / R[q]); } } return { x: p[0], y, z: p[2], m }; });
  return { at, sees(x, y, z) { for (const e of eyes) { const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), a = ((Math.atan2(dz, dx) / 6.28318 * A + A) | 0) % A, q = clamp(Math.floor(Math.log(d / 24) / Math.log(20) * (Q - 1)), 0, Q - 1); if ((y - e.y) / d > e.m[a * Q + q] + .002) return true; } return false; } };
}
/** From the first view the rising moon must stay free: greatest height of a tree at x, z. */
const MX = Math.sin(MOON.az * Math.PI / 180), MZ = -Math.cos(MOON.az * Math.PI / 180);
function moonCap(x, z, y) { const u = x - START.pos[0], v = z - START.pos[2], along = u * MX + v * MZ; if (along < 5) return 99; const off = Math.abs(Math.atan2(u * MZ - v * MX, along)) * 57.3; return off > 9 ? 99 : START.pos[1] - y + along * mix(.165, .30, sst(4.5, 9, off)); }

/**
 * region(x, z) -> { bark, lace, snow, wood, rects } for the front row of the belts (real bark, textured like the big trees).
 * Returns { near, far: Lace[6], padN, padF: Pads[6] } with one entry per sector of 60 degrees.
 */
export function forest(region, wood) {
  const r = mulberry(4711), P = pools(), near = Array.from({ length: 6 }, () => new Lace(1 << 14)), far = Array.from({ length: 6 }, () => new Lace(1 << 15)), padN = near.map(() => new Pads(1 << 11)), padF = near.map(() => new Pads(1 << 12)), sky = skyline(), done = [], stat = { front: 0, 1: 0, 2: 0, 3: 0, brush: 0 };
  const sector = (x, z) => ((Math.atan2(z - 12, x) / 6.28318 * 6 + 6.5) | 0) % 6, crowd = (x, z, q) => done.some((d) => (d[0] - x) ** 2 + (d[1] - z) ** 2 < q * q);
  const put = (x, z, y, set, h, lod, k = 1) => { const pool = P[lod][set], m = pool[r() * pool.length | 0]; let H = h * (.86 + r() * .28); if (set !== 'brush') { const c = moonCap(x, z, y); if (H > c) { if (c < h * .45) return false; H = c; } } const s = H / m.h, w = s * (.9 + r() * .22), a = r() * 6.283, lx = (r() - .5) * .07, lz = (r() - .5) * .07, t = (n2(x * .045, z * .045, 8) - .5) * .5 + .92 + (r() - .5) * .28; (lod === 3 ? far : near)[sector(x, z)].stamp(m.g, x, y, z, a, w, s, t * k, lx, lz); if (m.b) (lod === 3 ? padF : padN)[sector(x, z)].stamp(m.b, x, y, z, a, w, s, t * k, lx, lz); stat[set === 'brush' ? 'brush' : lod]++; return true; };
  // ---- belts
  const BELT = [{ pine: .55, set: 'bare', h: 10.5 }, { pine: .10, set: 'bare', h: 10 }, { pine: .22, set: 'bare', h: 10.5 }, { pine: .12, set: 'tall', h: 15 }, { pine: .30, set: 'bare', h: 11 }, { pine: 0, set: 'tall', h: 13 }];
  let seed = 200; BELTS.forEach((b, bi) => { const K = BELT[bi], s = bi === 3 ? 3.5 : 3.0; for (let x = b.x0 + s / 2; x < b.x1; x += s) for (let z = b.z0 + s / 2; z < b.z1; z += s) {
    const X = clamp(x + (r() - .5) * s * .85, b.x0, b.x1), Z = clamp(z + (r() - .5) * s * .85, b.z0, b.z1), d = bi === 5 ? (X > -19 ? 3 : 9) : dB(X, Z); if (taken(X, Z, bi === 5 ? .9 : 1.5) || crowd(X, Z, 1.9)) continue; const y = groundY(X, Z), ps = d < 6 ? 0 : K.pine; done.push([X, Z]);
    if (d < (bi === 1 ? 4.2 : 3.7) && stat.front < 44) { const h = Math.min(K.h * (.72 + r() * .4), moonCap(X, Z, y)); if (h < 4) { put(X, Z, y, 'brush', 1.8, 1); continue; } heroTree({ type: r() < .5 ? 'zelkova' : 'maple', x: X, z: Z, h, r: h * (.24 + r() * .08), seed: seed++ }, y, region(X, Z), frontHabit(r, h)); stat.front++; continue; }
    const pine = r() < ps * 2 * sst(.35, .65, n2(X * .11, Z * .11, 3)); if (put(X, Z, y, pine ? 'pine' : K.set, pine ? K.h * .95 : K.h, 1)) if (d < 45) wood.push([[X, y, Z, .20], [X, y + K.h * .55, Z, .14]]);
  } });
  // ---- loose trees, groves and undergrowth up to some 45 m from the paths
  const inBelt = (x, z) => BELTS.some((b) => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1), office = (x, z) => x > -38.5 && x < 19.8 && z > -51 && z < 3, open = (x, z) => x > -39 && x < 14.5 && z > -51 && z < 69;
  const grove = (x, z) => n2(x / 34 + 3, z / 34, 5), clear = (x, z) => n2(x / 27, z / 27, 11);
  const kindAt = (x, z, up) => { const g = grove(x, z) + up * .06; return r() < (g > .60 ? .82 : g > .5 ? .3 : .07) ? 'pine' : 'bare'; };
  { const s = 4.7; for (let x = -82; x < 78; x += s) for (let z = -102; z < 134; z += s) { const X = x + (r() - .5) * s * .95, Z = z + (r() - .5) * s * .95, d = dB(X, Z); if (d > 46 || open(X, Z) || office(X, Z) || inBelt(X, Z)) continue; const hill = Z < -50, c = clear(X, Z); if (c > (hill ? .80 : Z > 95 ? .66 : .52) || taken(X, Z, 1.6)) { if (r() < .3 && !taken(X, Z, .8)) put(X, Z, groundY(X, Z), 'brush', 1.6, 1); continue; } const y = groundY(X, Z), k = kindAt(X, Z, 0), h = hill ? 11.5 : Z > 60 ? 11 : 10; if (put(X, Z, y, k, h, d < (k === 'pine' ? 45 : 19) ? 1 : 2) && hill && r() < .55) { const a = r() * 6.28, bx = X + Math.cos(a) * 2, bz = Z + Math.sin(a) * 2; put(bx, bz, groundY(bx, bz), 'brush', 1.7, d < 21 ? 1 : 2); } } }
  // ---- the hill and the woods all round
  for (const [d0, d1, s, lod] of [[46, 92, 6.8, 2], [92, 440, 9.2, 3]]) for (let x = -455; x < 455; x += s) for (let z = -455; z < 455; z += s) { const d = dB(x, z); if (d < d0 || d >= d1 || Math.hypot(x, z) > 450) continue; const X = x + (r() - .5) * s, Z = z + (r() - .5) * s, hill = Z < -50 && Math.abs(X) < -Z * 1.6 + 40, y = sky.at(X, Z); if (clear(X, Z) > (hill ? .86 : .62) || taken(X, Z, 2) || !sky.sees(X, y + 11, Z)) continue; const k = kindAt(X, Z, 1); put(X, Z, lod === 2 ? groundY(X, Z) : y - .15, k, hill ? 12.5 : 11.5, lod, mix(1, .94, (d - d0) / (d1 - d0))); }
  return { near, far, padN, padF, stat };
}

/** Habit of a tree in the front row of a belt: same growth as the big trees, a fraction of the twigs. */
function frontHabit(r, h) {
  const R = h * (.0125 + r() * .006), layer = r() < .5 ? 1 : 0, v = .85 + r() * .3, a = r() * 360, multi = r() < .3; const tint = [v, v * .985, v * .95]; if (multi) return { lite: true, R: R * .8, hf: h * .24, layer, tint, stems: [[a, 6 + r() * 6, 1, 0], [a + 150 + r() * 60, 8 + r() * 8, .85, 0]], leaves: r() < .5 ? 14 : 0, rich: .8, knots: 0 };
  const n = 3 + (r() * 2 | 0); return { lite: true, R, hf: h * (.22 + r() * .16), layer, tint, limbs: Array.from({ length: n }, (_, i) => [a + i * 360 / n + (r() - .5) * 40, 18 + r() * 20, .56 + r() * .16, -.25 * r()]), leaves: r() < .5 ? 12 : 0, rich: .8, knots: r() * 2 | 0 };
}
