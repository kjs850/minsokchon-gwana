// Embers, the small flame of an oil lamp and the paper floor lantern (adapted from the neighbour scene).
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, mix, smoothstep, time, sin, positionLocal, positionWorld } from 'three/tsl';
import { mat } from '../core/materials.js';
import { nz } from '../core/snow.js';
import { RAD } from '../core/layout.js';
/** glowing charcoal: brightest in the cracks, breathing slowly */
export function emberMat(radiance = RAD.ember, avg = .32) {
  const m = mat({ name: 'inner-embers', color: 0x15100d, roughness: .95, emissive: 0x000000 }); const k = Fn(() => { const p = positionWorld; const a = nz(p.xz.mul(1 / .13).add(p.y.mul(3.1)).add(vec2(time.mul(.006), 0))), b = nz(p.zx.mul(1 / .5).add(p.y).sub(time.mul(.045))); return smoothstep(.40, .74, a.r.mul(.7).add(a.b.mul(.3))).mul(b.g.mul(.9).add(.45)); })().toVar();
  m.emissiveNode = mix(vec3(.9, .045, .004), vec3(1, .23, .025), k).mul(k.mul(radiance)); m.userData.gi = { albedo: [.03, .025, .02], emissive: [1, .24, .038].map((v) => v * radiance * avg) }; return m;
}
let _g, _m; /** teardrop flame of a wick, about 3.6 cm; radiance from the layout */
export function wickFlame() {
  if (!_g) { const P = [[0, 0], [.0032, .0015], [.0052, .006], [.0056, .010], [.0047, .016], [.0030, .023], [.0014, .030], [.0002, .036]].map((p) => new THREE.Vector2(...p)); _g = new THREE.LatheGeometry(P, 12); _m = mat({ name: 'inner-flame', color: 0x050403, roughness: 1, emissive: 0x000000 });
    const y = positionLocal.y.div(.036), s = vec2(sin(time.mul(7.1)).mul(.35).add(sin(time.mul(3.3)).mul(.65)), sin(time.mul(5.7).add(2)).mul(.4).add(sin(time.mul(2.1)).mul(.6))).mul(y.mul(y)).mul(.0032); _m.positionNode = positionLocal.add(vec3(s.x, y.mul(sin(time.mul(8.3)).mul(.0011)), s.y)); _m.emissiveNode = mix(vec3(.45, .30, .40).mul(.22), vec3(1, .60, .22), smoothstep(.02, .38, y)).mul(RAD.flame).mul(sin(time.mul(11)).mul(.04).add(1)); _m.userData.gi = { albedo: [.02, .02, .02], emissive: [1, .58, .21].map((v) => v * RAD.flame * .8) }; }
  const o = new THREE.Mesh(_g, _m); o.name = 'inner-flame'; o.userData.gi = false; return o;
}
/** invisible stand-in that carries the light of something small through the path tracer */
export function lightProxy(geo, color, radiance, name) { const o = new THREE.Mesh(geo, mat({ name, color: 0x111111, emissive: new THREE.Color(...color), emissiveIntensity: radiance })); o.visible = false; o.userData.giOnly = true; o.name = name; return o; }
