// Inner gate Jingwonmun with its flight, the rows left and right of it and the two wings round the hall yard.
import * as THREE from 'three/webgpu';
import { Doors, kitMaterials, stained } from '../kit/index.js';
import { mat } from '../core/materials.js';
import { paperSet, ondolMat } from './paper.js';
import { buildSite } from './site.js';
import { buildGate } from './gate.js';
import { buildSouth, buildYardRow, buildWingL, buildWingR } from './rows.js';
import { buildRooms } from './rooms.js';
import { Part } from './util.js';
import { colliders } from './colliders.js';

/** the warm yellow lime of the gate walls and the yard side (the kit plaster is the whiter one beside the windows) */
const ochre = (M) => { const { map, roughnessMap, normalMap } = M.plaster, m = stained(mat({ name: 'plaster-ochre', map, roughnessMap, normalMap, roughness: 1, color: new THREE.Color(1.06, .92, .70) }), { mud: [.42, .33, .24], damp: [.80, .74, .63] }); return m; };
export async function createInner() {
  const T0 = performance.now(), group = new THREE.Group(); group.name = 'inner'; const M = kitMaterials(), Tk = performance.now(), paper = await paperSet(), T1 = performance.now(); M.ondol ||= ondolMat(); M.ochre ||= ochre(M);
  const bP = new Part('inner-things'), bG = new Part('inner-gate', bP), bL = new Part('inner-left', bP), bR = new Part('inner-right', bP), fires = [], D = new Doors(bP, M, { rows: 1 });
  buildSite(bG, bL, bR, M); buildGate(bG, M, D, paper); buildSouth(bL, M, -1); buildSouth(bR, M, 1); buildYardRow(bL, M, D, -1); buildYardRow(bR, M, D, 1); buildWingL(bL, M, D, paper); buildWingR(bR, M, D, paper); buildRooms({ bL, bR, bP, M, D, group, fires });
  D.finish(); for (const b of [bG, bL, bR, bP]) group.add(b.build());
  group.userData.colliders = colliders(); console.log(`inner: kit materials ${(Tk - T0) | 0} ms, papers and sign ${(T1 - Tk) | 0} ms, geometry ${(performance.now() - T1) | 0} ms`);
  // the light solver knows two kinds of flicker, hearth and lamp; paper lanterns burn steadily
  const KIND = { hearth: 'hearth', brazier: 'lamp', lamp: 'lamp' }; return { group, fires: fires.filter((f) => KIND[f.kind]).map((f) => ({ ...f, kind: KIND[f.kind] })) };
}
