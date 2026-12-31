// One import for building modules:  const { b, M, D, W } = createKit('front');
import { Batch } from '../core/batch.js';
import { kitMaterials } from './materials.js';
import { Doors } from './doors.js';
import { Wall } from './wall.js';
export * from './kit.js'; export { Wall, foot, wainscot } from './wall.js'; export { Doors } from './doors.js'; export { column, stonePillar, stoneTint, blockFace, kerb, platform, flight, grille } from './parts.js'; export { kitMaterials, stained, MASONRY } from './materials.js'; export { Batch, timber, logGeo, tubeGeo, boxGeo, bevelBox } from '../core/batch.js';
/** b = Batch, M = materials, D = lattice doors with their own paper atlas (call D.finish() before b.build()), W(dir, at) = wall helper on the line z = at ('+z','-z') or x = at ('+x','-x'), dir = outside. */
export function createKit(name, { rows = 2, radiance } = {}) { const M = kitMaterials(), b = new Batch(name), D = new Doors(b, M, { rows, radiance }); return { M, b, D, W: (dir, at, int = false) => new Wall(b, M, dir, at, int) }; }
