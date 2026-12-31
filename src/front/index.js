// Front quarter: two-storey gate Yongguamun, the long rows either side of it, east wing, ramp, side gate.
import * as THREE from 'three/webgpu';
import { GATE, RAMP, BEDS, PLACE, ROOFS, ROW } from '../core/layout.js';
import { Batch, Wall, Doors, kitMaterials } from '../kit/index.js';
import { extras } from './mats.js';
import { buildGateBase } from './gate.js';
import { buildLoft, SPOTS } from './loft.js';
import { rowLeft, rowRight } from './rows.js';
import { shed, rooms } from './yard.js';
import { buildRamp, sideGate } from './ramp.js';

/** Keeps the number of draw calls down: few lightmap densities, small ironwork, straw, ropes and snow cushions stay out of the path tracer altogether. */
function tidy(b, M, E) {
  const add = b.add.bind(b), out = new Set([M.iron, M.snow, M.straw, M.cloth, E.greyPaper]); b.add = (g, m, mx, o = {}) => { const lm = m === E.floor ? 9 : m === M.block ? (o.lm > 5 ? 8 : 5) : !o.lm || m === M.lime ? 0 : m === E.ochre ? (o.lm > 5 ? 8 : 0) : o.lm; return add(g, m, mx, { tint: o.tint, lm, userData: out.has(m) || o.userData?.gi === false ? { gi: false } : {} }); }; return b;
}

export async function createFront() {
  const t0 = performance.now(), M = kitMaterials(), t1 = performance.now(), E = { ...extras(M), extra: [], stand: [] }, group = new THREE.Group(); group.name = 'front';
  const part = (name, rows = 1) => { const b = tidy(new Batch('front-' + name), M, E), D = new Doors(b, M, { rows }); return { b, M, E, D, W: (dir, at) => new Wall(b, M, dir, at) }; }; // one batch per place: culling
  const G = part('gate'), L = part('left'), R = part('right', 2);
  const tm = [(t1 - t0) | 0]; for (const f of [() => 0, () => buildGateBase(G), () => buildLoft(G), () => buildRamp(G), () => { rowLeft(L); shed(L); sideGate(L); }, () => rowRight(R), () => rooms(R), () => R.D.finish()]) { f(); tm.push((performance.now() - t0) | 0); } G.t = tm.join(' ');
  for (const k of [G, L, R]) group.add(k.b.build()); for (const o of [...E.extra, ...E.stand]) group.add(o);
  group.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });

  // ---- what the walker cannot pass
  const c = [], P = GATE.pillar.base / 2, S = GATE.stair, p = (x, z, r) => c.push([x - r, z - r, x + r, z + r]);
  for (const x of GATE.x) for (const z of [GATE.zF, GATE.zB]) p(x, z, P);
  for (const s of [-1, 1]) c.push([s * 4.6 - .14, GATE.zB, s * 4.6 + .14, GATE.zF]); c.push([S.x - S.w / 2 - .08, S.zBot - .14, S.x + S.w / 2 + .08, S.zTop - .55]);
  c.push([-36.6, ROW.zB - .16, -4.75, ROW.zF + .05], [4.75, ROW.zB - .16, 18.5, ROW.zF + .05], [ROW.wing.x0 - .16, -12.1, 18.5, ROW.zB]);           // rows and wing
  c.push([BEDS[0].x0, BEDS[0].z0, BEDS[0].x1, BEDS[0].z1], [BEDS[1].x0, BEDS[1].z0, BEDS[1].x1, BEDS[1].z1 + .02], [4.0, 1.35, 4.96, 1.75]);          // planted strips
  c.push([RAMP.x0, RAMP.z1 - .09, RAMP.landing, RAMP.z1], [RAMP.landing - .09, 2.30, RAMP.landing, RAMP.z1], [RAMP.landing - .04, 1.95, RAMP.landing, 2.30]); // rails of the ramp
  p(PLACE.noticeGate.x - .435, PLACE.noticeGate.z, .06); p(PLACE.noticeGate.x + .435, PLACE.noticeGate.z, .06); c.push([PLACE.noticeGate.x - .43, PLACE.noticeGate.z - .05, PLACE.noticeGate.x + .43, PLACE.noticeGate.z + .05]);
  { const g = ROOFS.sideW; for (const s of [-1, 1]) { const zl = g.z + s * (g.wx[0] - .13); p(g.x, g.z + s * g.wx[0], .13); c.push([g.x - g.wx[0] + .05, zl - .05, g.x - .1, zl + .05]); } }
  group.userData.colliders = c;
  console.log('front', G.t, (performance.now() - t0) | 0, 'ms'); return { group, colliders: c, spots: SPOTS };
}
