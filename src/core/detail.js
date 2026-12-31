// What is worth drawing from where the viewer stands. Runs before every frame and only touches `visible` and draw ranges.
//   userData.near = d    drawn only while the viewer is closer than d metres to its box (fine copies, icicles)
//   userData.far = d     drawn only from d metres on (the coarse copy that takes over)
//   userData.fade = [..] sorted critical distances of the triangles (one per triangle, falling): thin twigs that the shader has already
//                        shrunk to nothing at this distance are not sent at all
// What cannot be seen at all from a place because something stands in front of it comes from a table (core/visible.js).
// In the mirror image of the wet ground, which is small, blurred and broken up by snow, small things are left out and every tiled
// roof is replaced by the plain shape the path tracer uses.
import * as THREE from 'three/webgpu';
import { EYE } from './layout.js';
import { walkY } from './terrain.js';

const MIRROR_SKIP = /^(roof:(?!gi-)|trees:(lace|needles|thicket|shrubs|snow)|front:rail|front-gate:(carved|iron)|inner-things:(?!inner|hanji)|hall:iron|hall-room:(matte|cloth|iron|brass|satin|glaze)|around-east:(?!wood|snow|satin)|around-(yard|ring):(a-|iron|matte|stone)|env-fringe)/, MIRROR_SHOW = /^roof:gi-/;

export class Detail {
  /** table: core/visible.js, or null */
  constructor(scene, parts, planar, table) {
    /** < 1 on slow machines: plain copies take over earlier */ this.items = []; this.fades = []; this.table = table; this.set = -1; this.reach = 1; const b = new THREE.Box3(), index = new Map(table ? table.list.map((q) => [q.o, q.i]) : []);
    for (const p of Object.values(parts)) p.group.traverse((o) => {
      if (!o.isMesh) return; if (MIRROR_SHOW.test(o.name)) planar.shown.push(o); else if (MIRROR_SKIP.test(o.name) && !planar.hidden.includes(o)) planar.hidden.push(o);
      const u = o.userData, i = index.has(o) ? index.get(o) : -1; if (u.giOnly || (!u.near && !u.far && !u.fade && i < 0)) return; if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); b.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); } o.updateWorldMatrix(true, false); const box = b.clone().applyMatrix4(o.matrixWorld);
      if (u.near || u.far || i >= 0) this.items.push({ o, box, i, near: u.near || Infinity, far: u.far || 0, on: !u.far, seen: true }); if (u.fade) this.fades.push({ o, box, d: u.fade });
    });
    this.all();
  }
  /** Everything in its fine form (light probes, baking). */
  all() { for (const q of this.items) q.o.visible = !q.far; for (const q of this.fades) q.o.geometry.drawRange.count = Infinity; }
  update(camera, height) {
    const p = camera.position, k = height * camera.projectionMatrix.elements[5] / 1080, n = k * this.reach; // the distances are meant for a picture 1080 high and 90 degrees tall: a sharper or longer lens sees detail farther away
    const T = this.table, set = T && Math.abs(p.y - walkY(p.x, p.z) - EYE) < .4 ? T.at(p.x, p.z) : 0; if (set !== this.set) { this.set = set; for (const q of this.items) q.seen = q.i < 0 || !T || T.has(set, q.i); }
    for (const q of this.items) { const m = q.box.distanceToPoint(p), d = m / n, h = q.on ? .4 : -.4; q.on = q.far ? d > q.far - h : d < q.near + h; q.o.visible = q.on && (q.seen || m < 5); }
    for (const q of this.fades) { const d = q.box.distanceToPoint(p) / k, a = q.d; let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] > d) lo = m + 1; else hi = m; } q.o.geometry.drawRange.count = Math.max(1, lo) * 3; }
  }
}
