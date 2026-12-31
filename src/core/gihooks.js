// Indirection between materials and the GI solution. Until the real GI installs itself, a cheap preview is used
// (dev viewer): hemisphere light outside, warm lamp light inside the hall.
import { vec3, float, mix, normalWorld, positionWorld, normalView, positionViewDirection, roughness, cameraWorldMatrix, smoothstep, step } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { HALL } from './layout.js';

const inside = () => { const p = positionWorld; return step(HALL.x0, p.x).mul(step(p.x, HALL.x1)).mul(step(HALL.z0, p.z)).mul(step(p.z, HALL.z1)).mul(step(HALL.y0 - .05, p.y)).mul(step(p.y, HALL.y1)); };

export const giHooks = {
  version: 0,
  irradiance(builder, zone) {
    // plain bright preview: cool sky from above, warm low light from the left front (towards the sunset), so that shape and texture can be judged
    const n = normalWorld, up = n.y.mul(.5).add(.5); const ext = mix(vec3(.80, .76, .80), vec3(1.25, 1.36, 1.75), up).add(vec3(1.5, .95, .65).mul(n.x.mul(-.62).add(n.z.mul(.62)).add(.12).clamp(0, 1)));
    return mix(ext, vec3(3.2, 1.75, .75).mul(n.y.mul(.2).add(.7)), inside());
  },
  specular(builder, zone) {
    const refl = positionViewDirection.negate().reflect(normalView).transformDirection(cameraWorldMatrix);
    const sky = mix(vec3(.42, .34, .48), vec3(.12, .17, .36), smoothstep(-.02, .5, refl.y)); const gnd = vec3(.12, .12, .14);
    const e = mix(gnd, sky, smoothstep(-.12, .08, refl.y));
        const it = mix(vec3(.9, .5, .22), vec3(.5, .28, .13), smoothstep(-.3, .6, refl.y));
    const v = mix(e, it, inside());
    builder.context.radiance.addAssign(v);
    const lm = builder.context.lightingModel; if (lm && lm.clearcoatRadiance) lm.clearcoatRadiance.addAssign(v);
  },
};
export function installGI(h) { Object.assign(giHooks, h); giHooks.version++; }
