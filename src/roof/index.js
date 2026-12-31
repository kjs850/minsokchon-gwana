// Roof module: every tiled roof of the place and the tile-capped walls. Shapes come from ROOFS in core/layout.js through shape.js.
import * as THREE from 'three/webgpu';
import { ROOFS } from '../core/layout.js';
import { shape } from './shape.js';
import { Mesher, Inst, place, sukGeo, amGeo, dripGeo, eaveLoGeo, discGeo, plugGeo, slabGeo, plaqueGeo, icicleGeo } from './kit.js';
import { roofMaterials } from './materials.js';
import { layTiles, hangIcicles } from './tiles.js';
import { snowSlope } from './snowfield.js';
import { roofRidges, rakes, valley } from './ridges.js';
import { buildUnder, underMeshers } from './under.js';
import { buildWalls } from './walls.js';
import { standIns } from './gi.js';

const NEAR = 13;   // from here on the plain copies of the tiles are drawn (core/detail.js: 13 = 23 m in a window 1080 high)
const instancers = (mats, tag) => {
  const I = (n, g, m = mats.tile, lo = null, near = 0) => Object.assign(new Inst(tag + n, g, m), { lo, near }); return { suk: I('cover', sukGeo(), mats.tile, () => sukGeo(.30, 4, true)), sukLo: I('cover-lo', sukGeo(.30, 6, true)), am: I('channel', amGeo(), mats.tile, () => amGeo(.30, .15, 4)), amEave: I('channel-eave', eaveLoGeo()), drip: I('drip', dripGeo(), mats.tile, () => dripGeo(.314, 6, 2)), disc: I('disc', discGeo(24), mats.disc, () => discGeo(10, false)), discLo: I('disc-lo', discGeo(14, false), mats.disc),
    slab: I('slab', slabGeo()), plaque: I('plaque', plaqueGeo()), plug: I('plug', plugGeo(), mats.limeI), ice: [11, 23, 37].map((s, i) => I('ice' + i, icicleGeo(s), mats.ice, null, 14)) };
};
/** Meshes of all shapes; those with a plain copy come twice and share their placement. */
const buildK = (K) => [K.suk, K.sukLo, K.am, K.amEave, K.drip, K.disc, K.discLo, K.slab, K.plaque, K.plug, ...K.ice].flatMap((k) => { const m = k.build(); if (!m) return []; if (k.near) m.userData.near = k.near; if (!k.lo) return [m]; const q = new Inst(k.name + '-far', k.lo(), k.mat); q.m = k.m; q.t = k.t; const f = q.build(); m.userData.near = f.userData.far = NEAR; return [m, f]; });
/** Roofs that are drawn together (one set of meshes each, so that whole groups drop out of view). */
const CHUNKS = { gate: ['gate'], rowL: ['rowL', 'sideW'], rowR: ['rowR', 'wingE'], inner: ['inner'], innerL: ['inL', 'wingL'], innerR: ['inR', 'wingR', 'sideE'], hall: ['hall'], west: ['westS', 'westW', 'westN', 'westM', 'westC'], yard: ['pavilion'], stable: ['stable'], south: ['south'] };
const VALLEYS = { rowR: [['rowR', 'wingE']], innerL: [['inL', 'wingL']], innerR: [['inR', 'wingR']], west: [['westS', 'westW']] };

export async function createRoof() {
  const T0 = performance.now(), group = new THREE.Group(); group.name = 'roof'; const mats = roofMaterials(), T1 = performance.now(), only = typeof location !== 'undefined' && new URLSearchParams(location.search).get('roofs')?.split(',');
  for (const [tag, ids0] of Object.entries(CHUNKS)) {
    const ids = only ? ids0.filter((i) => only.includes(i)) : ids0; if (!ids.length) continue;
    const K = instancers(mats, tag + '-'), L = new Mesher(), S = new Mesher(), U = underMeshers(), ctx = { K, L, S, mats };
    for (const id of ids) {
      const G = shape(id), { R } = G, h = [...id].reduce((a, c) => a * 3 + c.charCodeAt(0), 0) % 500; place(R);
      G.slopes.forEach((s, i) => { layTiles(s, K, { seed: h + i, ends: R.eave, lo: R.lod > 0, rim: s.main ? [0, 1].map((q) => (R.ends[q] === 'gable' ? .24 : 0)) : [0, 0] }); snowSlope(s, S, R.lod > 1 ? { sub: 4, dv: .24 } : R.lod ? { sub: 4, dv: .20 } : id === 'gate' ? { sub: 7, dv: .10 } : id === 'hall' || id === 'inner' ? { sub: 6, dv: .14 } : { sub: 5, dv: .15 }); if (R.lod < 2) hangIcicles(s, K.ice, { seed: h + i, density: R.lod ? .8 : R.hz < 1.5 ? .6 : 1 }); });
      roofRidges(ctx, id); rakes(ctx, id); buildUnder(U, id);
    }
    place(null); if (!only) for (const [a, w] of VALLEYS[tag] || []) { place(ROOFS[w]); valley(ctx, a, w); } place(null);
    const m = (M, n, mt) => (M.nv ? group.add(M.mesh(tag + '-' + n, mt, { gi: false })) : null); group.add(...buildK(K)); m(L, 'lime', mats.lime); m(S, 'snow', mats.snow); m(U.W, 'rafters', mats.wood); m(U.WI, 'rafters-int', mats.woodInt); m(U.E, 'ends', mats.end); m(U.PX, 'plaster', mats.plaster); m(U.PI, 'plaster-int', mats.plasterInt); m(U.B, 'battens', mats.woodD);
  }
  if (!only || only.includes('walls')) { const K = instancers(mats, 'walls-'), L = new Mesher(), S = new Mesher(), W = buildWalls({ K, L, S, mats }); group.add(W.group, ...buildK(K), L.mesh('walls-lime', mats.lime, { gi: false }), S.mesh('walls-snow', mats.snow, { gi: false }, true)); group.userData.colliders = W.colliders; }
  group.add(...standIns());
  /** tile bed height at a world position (highest roof there), -99 where there is none */
  const roofY = (x, z) => { let y = -99; for (const id of Object.keys(ROOFS)) y = Math.max(y, shape(id).heightAt(x, z)); return y; };
  console.log(`roof: textures ${(T1 - T0) | 0} ms, geometry ${(performance.now() - T1) | 0} ms`); return { group, roofY };
}
