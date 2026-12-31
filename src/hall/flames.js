// Small living fires of the hall, on the GPU clock: candle flame and glowing charcoal.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, float, mix, smoothstep, time, sin, positionLocal, positionGeometry, positionWorld } from 'three/tsl';
import { mat } from '../core/materials.js';
import { nz } from '../core/snow.js';
import { RAD } from '../core/layout.js';

export function emberMat(radiance = RAD.ember, avg = .32) {
  const m = mat({ name: 'embers', color: 0x15100d, roughness: .95, emissive: 0x000000, zone: 'int' }); const k = Fn(() => { const p = positionWorld; const a = nz(p.xz.mul(1 / .13).add(p.y.mul(3.1)).add(vec2(time.mul(.006), 0))), b = nz(p.zx.mul(1 / .5).add(p.y).sub(time.mul(.045))); return smoothstep(.40, .74, a.r.mul(.7).add(a.b.mul(.3))).mul(b.g.mul(.9).add(.45)); })().toVar();
  m.emissiveNode = mix(vec3(.9, .045, .004), vec3(1, .23, .025), k).mul(k.mul(radiance)); m.userData.gi = { albedo: [.03, .025, .02], emissive: [1, .24, .038].map((v) => v * radiance * avg) }; return m;
}
/** Teardrop flames, one mesh for all candles. pts = [[x,y,z],...] foot of each flame, s = scale (1 = 3.6 cm high). */
export function candleFlames(pts, s = 1.5) {
  const P = [[0, 0], [.0032, .0015], [.0052, .006], [.0056, .010], [.0047, .016], [.0030, .023], [.0014, .030], [.0002, .036]].map((p) => new THREE.Vector2(p[0] * s, p[1] * s)), m = mat({ name: 'candle-flame', color: 0x050403, roughness: 1, emissive: 0x000000, zone: 'int' }), H = .036 * s;
  const y = positionGeometry.y.div(H), w = vec2(sin(time.mul(7.1)).mul(.35).add(sin(time.mul(3.3)).mul(.65)), sin(time.mul(5.7).add(2)).mul(.4).add(sin(time.mul(2.1)).mul(.6))).mul(y.mul(y)).mul(.0032 * s); m.positionNode = positionLocal.add(vec3(w.x, y.mul(sin(time.mul(8.3)).mul(.0011 * s).add(sin(time.mul(13.1)).mul(.0006 * s))), w.y));
  m.emissiveNode = mix(vec3(.45, .30, .40).mul(.22), vec3(1, .60, .22), smoothstep(.02, .38, y)).mul(RAD.flame).mul(sin(time.mul(11)).mul(.04).add(1)); m.userData.gi = { albedo: [.02, .02, .02], emissive: [1, .58, .21].map((v) => v * RAD.flame * .8) };
  const o = new THREE.InstancedMesh(new THREE.LatheGeometry(P, 12), m, pts.length); pts.forEach((p, i) => o.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); o.name = 'hall:flames'; o.frustumCulled = false; return o;
}
