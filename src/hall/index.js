// Dongheon, the main hall of the gwana: stone platform, porch, seven bays, lit middle room, things in its yard and the body of the east side gate.
import * as THREE from 'three/webgpu';
import { RAD } from '../core/layout.js';
import { Batch, Doors, Wall, kitMaterials } from '../kit/index.js';
import { ZF, X } from './dims.js';
import { buildBase, baseColliders } from './base.js';
import { buildFrame } from './frame.js';
import { buildFloor } from './floor.js';
import { buildWalls } from './walls.js';
import { buildLifted, buildSign } from './lifted.js';
import { buildRoom } from './room.js';
import { buildYard } from './yard.js';
import { buildSideGate } from './sidegate.js';

export async function createHall() {
  const T0 = performance.now(), t = {}, lap = (k, f) => { const a = performance.now(), r = f(); t[k] = (performance.now() - a) | 0; return r; };
  const M = lap('materials', kitMaterials), b = new Batch('hall'), I = new Batch('hall-room'), G = new Batch('hall-yard'), D = new Doors(b, M, { rows: 1 }), DI = new Doors(I, M, { rows: 2, radiance: RAD.hanji * .40 });
  const W = (dir, at) => new Wall(b, M, dir, at), WI = (dir, at) => new Wall(I, M, dir, at, true), group = new THREE.Group(); group.name = 'hall';
  lap('base', () => buildBase(b, M)); lap('frame', () => buildFrame(b, I, M)); lap('floor', () => buildFloor(b, I, M)); lap('walls', () => buildWalls(b, I, M, D, DI, W, WI)); lap('lifted', () => { buildLifted(b, M, D); buildSign(b, M); });
  const room = lap('room', () => buildRoom(I, M, group)), yard = lap('yard', () => buildYard(G, M)), gate = lap('gate', () => buildSideGate(b, M, D)); D.finish(); DI.finish();
  lap('merge', () => { for (const q of [b, I, G]) group.add(...q.build().children); }); group.userData.colliders = [...baseColliders(), ...yard.colliders, ...gate.colliders].map((r) => r.map((v) => +v.toFixed(3)));
  console.log('hall ms', JSON.stringify(t), (performance.now() - T0) | 0);
  return { group, fires: room.fires, lanternHooks: [X[3], X[4]].map((x) => [x, 5.76, ZF + .45]), update() {} };
}
