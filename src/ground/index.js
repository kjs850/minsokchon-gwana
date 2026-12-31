// Ground of the government office quarter: swept wet masato, puddles with thin ice, trodden and untouched snow, the stone seats of the
// performance ground, the west terrace, fields and the snowy land with the hill.
//   fields.js  painted state (snow depth, ways, prints, tracks, puddles)      shader.js  materials       mesh.js  height field grids
//   arena.js   performance ground     rocks.js  bank, terrace, clods          textures.js  tiles         stones.js  stone shapes
import * as THREE from 'three/webgpu';
import { fields, snowDepth } from './fields.js'; import { yardMaterial, landMaterial, stoneMaterial } from './shader.js';
import { BANDS, bandGeometry, bandProxy, siteTop, landGeometries, landTop, landProxy, fieldGeometry, fieldY, bedGeometries, earthY } from './mesh.js';
import { floorGeometry, seatGeometry, seatTop, seatProxy, seatStones } from './arena.js'; import { bankRocks, terraceStones, clods } from './rocks.js';
import { ARENA, STAGE } from '../core/layout.js';
export { walkY } from '../core/terrain.js'; export { snowDepth };

export async function createGround({ planar = null } = {}) {
  const group = new THREE.Group(); group.name = 'ground'; const t0 = performance.now(), log = []; const lap = (k) => log.push(`${k} ${(performance.now() - t0) | 0}`);
  const add = (g, m, name, ud = {}) => { const o = new THREE.Mesh(g, m); o.name = 'ground:' + name; o.matrixAutoUpdate = false; Object.assign(o.userData, { ground: true, noReflect: true }, ud); group.add(o); return o; };
  const stone = (list, ud = {}) => { for (const o of [...list]) { o.name = o.name || 'ground:stone'; o.matrixAutoUpdate = false; Object.assign(o.userData, { rock: true, noReflect: true }, ud); group.add(o); } };
  const lm = (density, height, y = 0) => ({ lmPlane: density, lmY: y, ...(height ? { lmHeight: height } : {}) }); // one light map chart from above, its texels follow the surface
  fields(); lap('fields');
  const yard = yardMaterial({ planar }), dry = yardMaterial({ water: false, name: 'yard-dry' }), land = landMaterial(), seat = stoneMaterial(); lap('materials');
  for (const b of BANDS) add(bandGeometry(b), b.dry ? dry : yard, b.id, { giProxy: bandProxy(b), ...lm(b.lm || (b.dry ? 3 : 8), siteTop, b.y) }); lap('site');
  const far = landGeometries(); far.forEach((g, i) => add(g, land, 'land' + i, i ? { gi: false } : { giProxy: landProxy(), ...lm(1, landTop) })); add(fieldGeometry(), land, 'field', { gi: false, ...lm(2, (x, z) => fieldY(x, z) + .02) }); for (const g of bedGeometries()) { g.computeBoundingBox(); const y = g.boundingBox.max.y + .01; add(g, dry, 'bed', lm(4, () => y, y)); } lap('land');
  const px = seatProxy(); add(floorGeometry(), yard, 'arena', { giProxy: px.floor, ...lm(8, null, ARENA.floor + .012) }); add(seatGeometry(), dry, 'seats', { giProxy: px.seats, ...lm(5, seatTop, -1.4) }); stone(seatStones(seat), { gi: false, ...lm(3, (x, z) => seatTop(x, z) + .02, -1.4) }); lap('arena');
  const bank = bankRocks(); stone(bank.meshes); stone(terraceStones(bank.material), { gi: false, ...lm(2, (x, z) => earthY(x + .2, z) + snowDepth(x, z) + .06, -1.4) }); stone([clods()], { gi: false, ...lm(1, (x, z) => siteTop(x, z) + .02) }); lap('rocks');
  // rocks, the edge of the terrace, the wall that holds the yard behind the stage
  const e = Math.tan(ARENA.gap) * (STAGE.z1 - ARENA.z); group.userData.colliders = [...bank.colliders, [-30.2, 27, -29.4, 72], [ARENA.x - e, STAGE.z1, STAGE.x - STAGE.w / 2, STAGE.z1 + .36], [STAGE.x + STAGE.w / 2, STAGE.z1, ARENA.x + e, STAGE.z1 + .36]];
  console.log('[ground] ms', log.join(', ')); return { group, snowDepth, yardMat: yard, hidden: group.children.filter((o) => !o.userData.rock) };
}
