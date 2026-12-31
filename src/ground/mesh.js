// Height field of the place in four nested grids (.15, .6, 2.4, 9.6 m). Every finer rim is snapped to the coarser grid, so there are no cracks.
import * as THREE from 'three/webgpu';
import { groundY } from '../core/terrain.js'; import { ARENA, BEDS, PLATFORMS, FLIGHTS, RAMP, PLACE } from '../core/layout.js';
import { MAP, OUT, fields, snowDepth, ss, cl, mix } from './fields.js'; import { terrace } from './terrace.js';
const F = PLACE.field, st = .15, GX = Math.round(MAP.w / .3), GZ = Math.round(MAP.h / .3);
/** bare earth without the planted beds (they are separate little meshes behind their kerbs) */
export const earthY = (x, z) => { for (const b of BEDS) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return groundY(x, b.z1 + .02); return groundY(x, z) + terrace(x, z); };
let _g; const lattice = () => { if (_g) return _g; _g = new Float32Array((GX + 1) * (GZ + 1)); for (let j = 0, i = 0; j <= GZ; j++) for (let k = 0; k <= GX; k++, i++) _g[i] = earthY(MAP.x0 + k * .3, MAP.z0 + j * .3); return _g; };
const siteY = (x, z) => { const g = lattice(), u = cl((x - MAP.x0) / .3, 0, GX), v = cl((z - MAP.z0) / .3, 0, GZ), i = Math.min(GX - 1, u | 0), j = Math.min(GZ - 1, v | 0), a = u - i, b = v - j, o = j * (GX + 1) + i; return (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[o + GX + 1] * (1 - a) + g[o + GX + 2] * a) * b; };
// how far a point lies inside something that covers the ground (m, negative outside)
const boxes = [...PLATFORMS, ...FLIGHTS, RAMP].map((p) => [p.x0, p.z0, p.x1, p.z1]);
const covered = (x, z) => { let d = -9; for (const b of boxes) d = Math.max(d, Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z)); return d; };

/** top of the snow or earth in the near grid: the light map texels lie just above it */
export const siteTop = (x, z) => siteY(x, z) + fields().depth(x, z) + .012;
const low = (f, x, z, r) => { let y = 1e9; for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) y = Math.min(y, f(x + a, z + b)); return y; };

/** part of the near grid, cells [i0,i1) x [j0,j1) of .15 m */
function sitePart(i0, i1, j0, j1) {
  const nx = i1 - i0 + 1, nz = j1 - j0 + 1, NX = Math.round(MAP.w / st), NZ = Math.round(MAP.h / st), id = new Int32Array(nx * nz).fill(-1), pos = [], nor = [], idx = [], D = fields().depth, cov = new Float32Array(nx * nz), Y = (x, z) => siteY(x, z) + D(x, z);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = MAP.x0 + (i + i0) * st, z = MAP.z0 + (j + j0) * st; cov[j * nx + i] = Math.max(covered(x, z), ARENA.r1 + .02 - Math.hypot(x - ARENA.x, z - ARENA.z)); }
  const vert = (i, j) => { const o = j * nx + i; if (id[o] >= 0) return id[o]; const I = i + i0, J = j + j0, x = MAP.x0 + I * st, z = MAP.z0 + J * st; let y;
    if ((I === 0 || I === NX) && J % 4) { const a = MAP.z0 + (J - J % 4) * st; y = mix(Y(x, a), Y(x, a + 4 * st), (J % 4) / 4); } else if ((J === 0 || J === NZ) && I % 4) { const a = MAP.x0 + (I - I % 4) * st; y = mix(Y(a, z), Y(a + 4 * st, z), (I % 4) / 4); } else y = Y(x, z) - .22 * ss(.16, .36, cov[o]);
    const e = .3, S = I < 3 || J < 3 || I > NX - 3 || J > NZ - 3 ? earthY : siteY, gx = (S(x + e, z) - S(x - e, z)) / (2 * e), gz = (S(x, z + e) - S(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz); pos.push(x, y, z); nor.push(-gx * l, l, -gz * l); return (id[o] = pos.length / 3 - 1); };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const o = j * nx + i; if (cov[o] > .4 && cov[o + 1] > .4 && cov[o + nx] > .4 && cov[o + nx + 1] > .4) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); if ((i + j) & 1) idx.push(a, d, c, a, c, b); else idx.push(a, d, b, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** Bands of the near ground, each with one light map chart (y = its reference height). dry = no water, seen from far. */
const X = (x) => Math.round((x - MAP.x0) / st), Z = (z) => Math.round((z - MAP.z0) / st);
export const BANDS = [
  { id: 'hall', x: [-14.4, 16.8], z: [-39.6, -16.8], y: 1.68 }, { id: 'west', x: [-30, -14.4], z: [-39.6, -16.8], y: 1.6, dry: true }, { id: 'mid', x: [-30, 16.8], z: [-16.8, -1.2], y: .48 },
  { id: 'gate', x: [-30, 16.8], z: [-1.2, 8.4], y: .03 }, { id: 'front', x: [-30, 16.8], z: [8.4, 18], y: -.05 }, { id: 'yard', x: [-30, 16.8], z: [18, 28.8], y: -.26 }, { id: 'south', x: [-30, 16.8], z: [28.8, 40.2], y: -.53 }, { id: 'ring', x: [-30, 16.8], z: [40.2, 69.6], y: -.77, lm: 6 },
];
export const bandGeometry = (b) => sitePart(X(b.x[0]), X(b.x[1]), Z(b.z[0]), Z(b.z[1]));

/** Ring of cells of size s between the inner and the outer rectangle [x0,z0,x1,z1]; the outer rim is snapped to cells of size 4 s. */
function ringGeometry(inn, out, s, Y) {
  const nx = Math.round((out[2] - out[0]) / s), nz = Math.round((out[3] - out[1]) / s), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), pos = [], idx = [];
  const vert = (i, j) => { const o = j * (nx + 1) + i; if (id[o] >= 0) return id[o]; const x = out[0] + i * s, z = out[1] + j * s; let y; if (s < 9 && (i === 0 || i === nx) && j % 4) { const a = out[1] + (j - j % 4) * s; y = mix(Y(x, a), Y(x, a + 4 * s), (j % 4) / 4); } else if (s < 9 && (j === 0 || j === nz) && i % 4) { const a = out[0] + (i - i % 4) * s; y = mix(Y(a, z), Y(a + 4 * s, z), (i % 4) / 4); } else y = Y(x, z); pos.push(x, y, z); return (id[o] = pos.length / 3 - 1); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = out[0] + (i + .5) * s, z = out[1] + (j + .5) * s; if (x > inn[0] && x < inn[2] && z > inn[1] && z < inn[3]) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); if ((i + j) & 1) idx.push(a, d, c, a, c, b); else idx.push(a, d, b, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const R0 = [MAP.x0, MAP.z0, MAP.x0 + MAP.w, MAP.z0 + MAP.h], R1 = [OUT.x0, OUT.z0, OUT.x0 + OUT.w, OUT.z0 + OUT.h], R2 = [R1[0] - 96, R1[1] - 96, R1[2] + 100.8, R1[3] + 100.8], R3 = [R2[0] - 547.2, R2[1] - 547.2, R2[2] + 556.8, R2[3] + 556.8];
/** surface with snow; on the rim of the painted map it agrees with the near grid */
const landY = (x, z) => { const e = 1e-4; if (x >= R0[0] - e && x <= R0[2] + e && z >= R0[1] - e && z <= R0[3] + e) return siteY(x, z) + fields().depth(x, z); const w = x > F.x0 && x < F.x1 && z > F.z0 && z < F.z1 ? .30 * ss(1.3, 2.3, Math.min(x - F.x0, F.x1 - x, z - F.z0, F.z1 - z)) : 0; return earthY(x, z) + snowDepth(x, z) - w; };
export const landTop = (x, z) => (x > R0[0] + 1 && x < R0[2] - 1 && z > R0[1] + 1 && z < R0[3] - 1 ? groundY(x, z) + .3 : landY(x, z) + .02);
export const landGeometries = () => [ringGeometry(R0, R1, .6, landY), ringGeometry(R1, R2, 2.4, landY), ringGeometry(R2, R3, 9.6, landY)];

/** Vegetable field in the east: ridges and furrows along X under snow */
const fx0 = F.x0 + .4, fx1 = F.x1 - 1.1, fz0 = F.z0 + .4, fz1 = F.z1 - .4;
export function fieldY(x, z) {
  const e = ss(0, 2.6, x - fx0) * ss(0, 2.6, fx1 - x) * ss(0, 1.9, z - fz0 + .3 * Math.sin(x * .9)) * ss(0, 1.9, fz1 - z + .3 * Math.sin(x * 1.1)), wob = Math.sin(x * .7 + z * .21) * .07, big = z > 18 ? 1 : 1.45, bed = Math.pow(.5 + .5 * Math.cos((z + wob) * Math.PI * 2 / big), .7), alley = Math.abs(x - 32.4) < .55 ? .2 : 1;
  return groundY(x, z) + .02 + e * (.03 + bed * .17 * alley + snowDepth(x, z) * .7) - (1 - e) * .10;
}
export function fieldGeometry() {
  const nx = 30, nz = Math.round((fz1 - fz0) / .17), pos = [], idx = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(fx0, fx1, i / nx), z = mix(fz0, fz1, j / nz); pos.push(x, fieldY(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, c = d + 1; idx.push(a, d, c, a, c, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Planted strips along the outer walls: dry earth under the eaves, blown snow towards the kerb */
export function bedGeometries() { return BEDS.map((b) => { const wide = b.z1 - b.z0 > .8, x0 = b.x0 + (wide ? .02 : 0), x1 = Math.min(b.x1, 18.5), z1 = b.z1 - (wide ? .26 : .10), nx = Math.round((x1 - x0) / .15), nz = Math.max(3, Math.round((z1 - b.z0) / .12)), pos = [], idx = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(b.z0, z1, j / nz); pos.push(x, b.y + (wide ? .02 : -.01) * Math.sin(x * 2.3 + z * 5) + .015 * Math.sin(x * 7.1 - z * 9), z); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, p = a + 1, d = a + nx + 1, c = d + 1; idx.push(a, d, c, a, c, p); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }); }

// ---- stand-ins for the path tracer: flat tiles of the right brightness just under the light map plane
/** tiles over a band, split into snowy and bare ones; top = never higher than this */
export function bandProxy(b, step = 1.2) {
  const L = [[], []], D = fields().depth, nx = Math.round((b.x[1] - b.x[0]) / step), nz = Math.round((b.z[1] - b.z[0]) / step), sx = (b.x[1] - b.x[0]) / nx, sz = (b.z[1] - b.z[0]) / nz, y = (x, z) => low(siteY, x, z, step / 2) - .02; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = b.x[0] + i * sx, z = b.z[0] + j * sz, X1 = x + sx, Z1 = z + sz; if (Math.hypot(x + sx / 2 - ARENA.x, z + sz / 2 - ARENA.z) < ARENA.r1 - .2) continue; let s = 0; for (const u of [.2, .5, .8]) for (const v of [.2, .5, .8]) s += Math.min(1, D(x + sx * u, z + sz * v) / .025) / 9; const a = [x, y(x, z), z], p = [X1, y(X1, z), z], c = [X1, y(X1, Z1), Z1], d = [x, y(x, Z1), Z1]; L[s > .5 ? 0 : 1].push(...a, ...d, ...c, ...a, ...c, ...p); }
  return [{ position: new Float32Array(L[0]), albedo: [.74, .75, .77] }, { position: new Float32Array(L[1]), albedo: [.28, .215, .138] }];
}
export function landProxy() { const L = [], add = (x, z, s) => { const y = (a, b) => low(earthY, a, b, 2.1) + .02, a = [x, y(x, z), z], b = [x + s, y(x + s, z), z], c = [x + s, y(x + s, z + s), z + s], d = [x, y(x, z + s), z + s]; L.push(...a, ...d, ...c, ...a, ...c, ...b); }; const q = 4.2; for (let x = -76.8; x < 63.5; x += q) for (let z = -115.2; z < 132; z += q) { const cx = x + q / 2, cz = z + q / 2; if (cx > R0[0] + 1.9 && cx < R0[2] - 1.9 && cz > R0[1] + 1.9 && cz < R0[3] - 1.9) continue; add(x, z, q); } return [{ position: new Float32Array(L), albedo: [.66, .67, .69] }]; }
