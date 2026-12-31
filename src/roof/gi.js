// Coarse stand-ins that only the path tracer sees: snow on top, plaster and rafters below, the wall caps.
import * as THREE from 'three/webgpu';
import { mat } from '../core/materials.js';
import { ROOFS } from '../core/layout.js';
import { Mesher, place } from './kit.js';
import { shape } from './shape.js';
import { capShell } from './walls.js';

export function standIns() {
  const up = new Mesher(), dn = new Mesher(), cl = new Mesher(), gb = new Mesher();
  for (const id of Object.keys(ROOFS)) {
    const G = shape(id), { R, RA } = G; place(R);
    for (const S of G.slopes) {
      const inset = S.main ? 0 : (R.wx[S.s < 0 ? 0 : 1] - R.wz[0]), out = (S.main ? -S.s : S.s) > 0, step = R.lod ? 1.2 : .62;
      const low = (u, w) => { const e = S.edge(u), q = Math.max(0, w - inset), lift = S.h(u, e) - R.eaveY, t = Math.max(0, Math.min(1, (q - RA.wm) / (RA.w1 - RA.wm))); return Math.min(S.h(u, w) - .06, RA.y(q) + .03 + lift * t); };
      for (const [u0, u1] of S.parts) {
        const n = Math.max(2, Math.round((u1 - u0) / step)), m = R.lod ? 4 : 6, U = (i) => Math.max(u0 + 1e-3, Math.min(u1 - 1e-3, u0 + (u1 - u0) * i / n)), at = (i, j, k) => { const u = U(i), e = S.edge(u) - (k ? .05 : -.02), t = Math.min(e, S.top(u)), w = e + (t - e) * j / m, [x, z] = S.plan(u, w); return [[x, k ? low(u, w) : S.h(u, w) + .13, z], 0, 0]; };
        const keep = (i, j) => { const u = U(i + .5), e = S.edge(u), t = S.top(u); return e - t > .03 && !S.hidden(u, e + (t - e) * (j + .5) / m, 0); };
        up.grid(n, m, (i, j) => at(i, j, 0), { flip: out, keep }); dn.grid(n, m, (i, j) => at(i, j, 1), { flip: !out, keep }); up.grid(n, 1, (i, j) => at(i, 0, j ? 0 : 1), { flip: out, keep: (i) => keep(i, 0) });
      }
    }
    for (const s of [1, -1]) { const e = R.ends[s < 0 ? 0 : 1]; if (e === 'join') continue; const gable = e === 'gable', GX = gable ? R.wx[s < 0 ? 0 : 1] : G.GX - .26, W = gable ? R.wz[0] : G.hipOfX(s * GX) + .1; // gable plaster
      gb.grid(8, 1, (i, j) => { const w = (i / 4 - 1) * W; return [[s * GX, j ? G.hMain(s * GX, w, w < 0 ? -1 : 1) + .05 : gable ? R.purlinY - .05 : G.hSide(e === 'corner' && w < 0 ? 0 : w, GX, s) - .06, w], 0, 0]; }, { flip: s > 0 }); }
  }
  place(null); capShell(up, cl);
  const m = (name, M, albedo, both = true) => { const mt = mat({ name: 'gi-' + name, color: new THREE.Color(...albedo), roughness: .9, side: both ? THREE.DoubleSide : THREE.FrontSide }); mt.userData.gi = { albedo }; const o = M.mesh('gi-' + name, mt, { giOnly: true }); o.visible = false; return o; };
  // snow and underside are one-sided on purpose: light probes caught between them see back faces and are then ignored
  return [m('snow', up, [.70, .72, .75], false), m('under', dn, [.36, .32, .26], false), m('gable', gb, [.42, .38, .31]), m('cap', cl, [.45, .43, .39], false)];
}
