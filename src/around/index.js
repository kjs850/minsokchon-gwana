// Everything round the front yard: pavilion, food stall, booth, performance stage, lanterns, boards, masts, benches, stable, riding ground, fields, thatched houses, bodies of the inner quarters to the west.
import * as THREE from 'three/webgpu';
import { Batch } from '../kit/index.js';
import { materials } from './mats.js';
import { buildPavilion } from './pavilion.js';
import { buildStage } from './stage.js';
import { buildLanterns } from './lanterns.js';
import { buildProps } from './props.js';
import { buildStall, buildBooth } from './stall.js';
import { buildStable, buildRiding, buildField, buildThatch } from './scenery.js';
import { buildQuarters } from './quarters.js';

/** Batch that keeps the number of draw calls down: one path tracer flag and one lightmap density per material, rare materials replaced by a similar one that is there anyway. swap: [from, to, tint factor], noGI: materials without lightmap and path tracing, lm: [material, texels per metre for all]. */
class Tidy extends Batch {
  constructor(name, { swap = [], noGI = [], lm = [] }) { super('around-' + name); this.swap = new Map(swap.map(([a, b, k = [1, 1, 1]]) => [a, [b, k]])); this.noGI = new Set(noGI); this.lm = new Map(lm); }
  add(geo, mat, m = null, o = {}) {
    if (o.userData?.giOnly) return super.add(geo, mat, m, o); const s = this.swap.get(mat); let tint = o.tint; if (s) { mat = s[0]; if (tint || !geo.attributes.color) tint = (tint || [1, 1, 1]).map((v, i) => v * s[1][i]); }
    const no = this.noGI.has(mat), lm = this.lm.has(mat) ? this.lm.get(mat) : o.lm; return super.add(geo, mat, m, { tint, lm: no ? 0 : lm, userData: no ? { gi: false } : undefined });
  }
}

/** Returns { group, update(t), steam: [x,y,z] over the cauldron of the food stall, smoke: [[x,y,z],[x,y,z]] over two chimneys }. */
export async function createAround() {
  const M = materials(), colliders = [], group = new THREE.Group(); group.name = 'around'; const thin = [M.snow, M.iron, M.satin, M.rope, M.end, M.icicle, M.fringe, M.brass, M.weave, M.shingle];
  const yard = new Tidy('yard', { noGI: thin, swap: [[M.basket, M.pale, [.9, .78, .6]], [M.leaf, M.satin], [M.floor, M.boards, [1.7, 1.65, 1.6]], [M.straw, M.weave]], lm: [[M.clay, 6], [M.boards, 10], [M.pic, 12], [M.earth, 5]] });
  const ring = new Tidy('ring', { noGI: [...thin, M.matte, M.dark], swap: [[M.wood, M.pale, [.46, .46, .48]], [M.cloth, M.matte], [M.straw, M.weave]], lm: [[M.floor, 8], [M.pic, 8], [M.brown, 0]] });
  const far = { noGI: [...thin, M.stone, M.stoneSnow, M.wood, M.brown, M.dark, M.straw], swap: [[M.earth, M.stone, [.62, .5, .38]], [M.woodSnow, M.wood], [M.pale, M.wood, [1.7, 1.6, 1.5]], [M.floor, M.wood, [1.7, 1.6, 1.5]], [M.shingle, M.stoneSnow, [.35, .35, .36]], [M.tile, M.matte, [.05, .05, .055]], [M.iron, M.dark, [.6, .6, .6]], [M.ends, M.straw, [.8, .8, .82]]] }, east = new Tidy('east', far), west = new Tidy('west', far);
  buildPavilion(yard, M, colliders); buildProps(yard, M, colliders); const lanterns = buildLanterns(yard, M, colliders), { steam } = buildStall(yard, M, colliders); buildBooth(yard, M, colliders);
  buildStage(ring, M, colliders); buildStable(east, M, colliders); buildRiding(east, M); buildField(east, M); const smoke = buildThatch(east, west, M, colliders); buildQuarters(west, east, M);
  for (const b of [yard, ring, east, west]) group.add(b.build()); group.add(lanterns.group);
  group.traverse((o) => { if (o.userData.giOnly) o.visible = false; }); group.userData.colliders = colliders; return { group, update: (t) => lanterns.update(t), steam, smoke };
}
