// Trees and plants. createTrees() -> { group, update(time) }. group.userData.colliders: trunks and hedge inside BOUNDS.
import * as THREE from 'three/webgpu';
import { TREES, BOUNDS } from '../core/layout.js';
import { groundY } from '../core/terrain.js';
import { snowMat } from '../core/snow.js';
import { mat } from '../core/materials.js';
import { Geo, tube } from './mesh.js';
import { Lace } from './lace.js';
import { laceMat, needleMat, underMat, pineBark, barkMat, tickWind } from './materials.js';
import { heroPine, tuftGeo, tuftMesh } from './pine.js';
import { heroTree } from './hero.js';
import { HABITS } from './habits.js';
import { Pads, padMat } from './pads.js';
import { forest } from './forest.js';
import { plants } from './plants.js';

/** Regions: everything of one kind in a region is one mesh, so that what lies behind the camera is skipped. */
const REGIONS = [['court', (x, z) => z < 1], ['yardE', (x, z) => x > -7.5 && z < 43], ['yardW', (x, z) => z < 43], ['arena', () => true]];
const plain = () => new Geo({ color: false, aux: false });

/** Coarse closed shapes that only the path tracer sees: trunks, limbs, needle pads (snow above, dark green below). */
function standIns(G, add) {
  const wood = plain(), top = plain(), low = plain(); for (const P of G.wood) tube(wood, P, { sides: 4, tip: false });
  for (const [x, y, z, a, b, h, az] of G.pads) { const c = Math.cos(az), s = Math.sin(az), ring = [], n = 6; for (let i = 0; i < n; i++) { const q = i / n * 6.28318, u = Math.cos(q) * a * .95, v = Math.sin(q) * b * .95; ring.push([x + u * c - v * s, y - h * .15, z + u * s + v * c]); } for (const [g, dy, f] of [[top, h, 1], [low, -h * .55, 0]]) { const o = g.v(x, y + dy, z, 0, f ? 1 : -1, 0), b0 = g.n; for (const p of ring) g.v(...p, 0, f ? 1 : -1, 0); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (f) g.t(o, b0 + j, b0 + i); else g.t(o, b0 + i, b0 + j); } } }
  for (const [g, name, c] of [[wood, 'gi-wood', [.14, .12, .10]], [top, 'gi-pad-snow', [.62, .64, .65]], [low, 'gi-pad-needles', [.05, .065, .035]]]) if (g.m) add(g, mat({ name, color: new THREE.Color(...c), roughness: 1 }), name, { gi: true, giOnly: true }).visible = false;
}

export async function createTrees() {
  const T0 = performance.now(), log = [], lap = (n) => { log.push(`${n} ${(performance.now() - T0) | 0}`); };
  const group = new THREE.Group(); group.name = 'trees'; const wood = [], pads = [], rects = [];
  const R = REGIONS.map(([name, test]) => ({ name, test, bark: new Geo({ color: true, aux: true }), lace: new Lace(1 << 17), snow: plain(), wood, pads, rects })), region = (x, z) => R.find((q) => q.test(x, z));
  const add = (geo, material, name, ud = {}) => { const o = new THREE.Mesh(geo.build(), material); o.name = 'trees:' + name; Object.assign(o.userData, { gi: false }, ud); o.matrixAutoUpdate = false; group.add(o); return o; };
  const lace = laceMat(), bark = barkMat(); lap('mat'); const pine = new Geo({ uv: true, aux: false }), under = new Geo(), near = [];
  for (const t of TREES) { const y = groundY(t.x, t.z), G = region(t.x, t.z); if (t.type === 'pine') near.push(...heroPine(t, y, { ...G, pine, under })); else heroTree(t, y, G, HABITS[t.seed]); }
  lap('heroes');
  const pm = padMat(), shrubs = new Pads(); const skip = new URLSearchParams(globalThis.location?.search || '').get('skip') || '';
  if (!skip.includes('forest')) { const F = forest(region, wood); lap('forest'); for (const k of ['padN', 'padF']) F[k].forEach((q, i) => { if (q.m) add(q, pm, `pines-${k}${i}`, { noReflect: true }); }); lap('atlas'); for (const k of ['near', 'far']) F[k].forEach((q, i) => { if (q.m) { const fade = q.order(); add(q, lace, `wood-${k}${i}`, { noReflect: true, fade }); } }); }
  if (!skip.includes('plants')) { const depth = await import('../ground/fields.js').then((m) => (m.snowDepth(0, 10), m.snowDepth)).catch(() => () => .10); lap('depth'); plants(region, depth, under, shrubs); lap('plants'); if (shrubs.m) add(shrubs, pm, 'shrubs'); }
  if (under.m) add(under, underMat(), 'thicket'); if (near.length) { add(pine, pineBark(), 'pine-bark'); group.add(tuftMesh(tuftGeo(17, .0070, 3, .140), needleMat(), near, 'trees:needles')); }
  for (const q of R) { if (q.bark.m) add(q.bark, bark, 'bark-' + q.name); if (q.lace.m) { const fade = q.lace.order(); add(q.lace, lace, 'lace-' + q.name, { fade }); } if (q.snow.m) add(q.snow, snowMat(), 'snow-' + q.name); }
  standIns({ wood, pads }, add); group.userData.colliders = rects; lap('build');
  if (import.meta.env?.DEV) { let s = 0, c = 0; const n = {}; group.traverse((o) => { if (!o.isMesh || !o.visible) return; const k = o.geometry.index.count / 3000 * (o.isInstancedMesh ? o.count : 1); n[o.name.slice(6)] = k; s += k; c++; }); console.log(`trees ${s | 0}k tris, ${c} draws: ` + Object.entries(n).map(([k, v]) => k + ' ' + v.toFixed(0)).join(', ')); console.log(`trees ms: ${log.join(', ')}; ${rects.length} colliders, ${rects.filter((b) => b[2] > BOUNDS[0] && b[0] < BOUNDS[2] && b[3] > BOUNDS[1] && b[1] < BOUNDS[3]).length} in reach, longest side ${Math.max(...rects.map((b) => Math.max(b[2] - b[0], b[3] - b[1]))).toFixed(2)} m`); }
  return { group, update(t) { tickWind(t); } };
}
