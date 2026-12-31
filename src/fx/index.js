// Air: smoke from the brazier or a chimney, a few stray flakes shaken from roofs and branches, optional snowfall.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, vec2, vec3, vec4, float, positionLocal, uv, time, fract, sin, cos, mix, smoothstep, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, varying, max, screenUV, perspectiveDepthToViewZ, cameraNear, cameraFar } from 'three/tsl';
import { nz, underRoof } from '../core/snow.js';

export function createFx({ skyGain, smoke, overlay, depth }) {
  const group = new THREE.Group(); group.name = 'fx'; const quad = (n, fill) => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(fill(i), i * 4); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
  const add = (g, m, name, order) => { const o = new THREE.Mesh(g, m); o.name = name; o.frustumCulled = false; o.userData.gi = false; o.userData.noReflect = false; o.renderOrder = order; group.add(o); return o; };
  const wind = vec3(.34, 0, .16); // towards the right and the viewer, slow
  for (const src of smoke ? (typeof smoke[0] === 'number' ? [smoke] : smoke) : []) { // soft billboards that rise, swell, bend with the wind and thin out
    const N = 64, T = 21, o = vec3(...src), seed = attribute('seed', 'vec4'); const life = varying(fract(time.div(T).add(seed.x))), age = fract(time.div(T).add(seed.x)); const s = age.mul(T);
    const m = new THREE.NodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide;
    const c = o.add(vec3(wind.x.mul(s.pow(1.35)).mul(.36), s.pow(.82).mul(.74), wind.z.mul(s.pow(1.35)).mul(.36))).add(vec3(sin(s.mul(.8).add(seed.y.mul(6.28))).mul(s).mul(.030), 0, cos(s.mul(.7).add(seed.z.mul(6.28))).mul(s).mul(.030))); const size = s.pow(.85).mul(.20).add(.22).mul(seed.w.mul(.5).add(.75));
    const an = seed.y.mul(6.28).add(s.mul(seed.z.sub(.5)).mul(.35)), q = vec2(positionLocal.x.mul(cos(an)).sub(positionLocal.y.mul(sin(an))), positionLocal.x.mul(sin(an)).add(positionLocal.y.mul(cos(an)))); const v = cameraViewMatrix.mul(vec4(c, 1)); m.vertexNode = cameraProjectionMatrix.mul(vec4(v.xy.add(q.mul(size)), v.z, v.w));
    const sd = varying(seed); m.fragmentNode = Fn(() => { const p = uv().sub(.5).mul(2).toVar(), r = p.length(); const n = nz(uv().mul(.33).add(sd.yz.mul(3)).add(vec2(0, life.mul(-.25)))).r.mul(.65).add(nz(uv().mul(.9).add(sd.zy.mul(5)).sub(vec2(0, life.mul(.5)))).g.mul(.35)); const a = smoothstep(1, .15, r.add(n.sub(.5).mul(1.1))).mul(smoothstep(0, .05, life)).mul(smoothstep(1, .30, life)).mul(.23); const col = mix(vec3(.46, .42, .50), vec3(.66, .56, .60), p.y.mul(.5).add(.5)).mul(skyGain).mul(1.25); return vec4(col, a.clamp(0, 1)); })();
    add(quad(N, (i) => [i / N, Math.random(), Math.random(), Math.random()]), m, 'fx:smoke', 20);
  }
  // flakes: a box of points that wraps round the camera
  const amount = uniform(.02), near = uniform(1), BOX = new THREE.Vector3(26, 12, 26), N = 11000; { const seed = attribute('seed', 'vec4'), t = time, sp = seed.w.mul(.45).add(.55); const B = vec3(BOX.x, BOX.y, BOX.z); const p0 = seed.xyz.mul(B).add(vec3(t.mul(wind.x).mul(1.2), t.mul(sp).mul(-.85), t.mul(wind.z).mul(1.2))).add(vec3(sin(t.mul(sp).mul(1.7).add(seed.x.mul(40))).mul(.22), 0, cos(t.mul(sp).mul(1.3).add(seed.z.mul(50))).mul(.22)));
    const o = cameraPosition.sub(B.mul(.5)), w = o.add(fract(p0.sub(o).div(B)).mul(B)); const v = cameraViewMatrix.mul(vec4(w, 1)), size = seed.y.mul(seed.y).mul(.022).add(.013), px = v.z.negate().mul(.0011), sz = max(size, px); const m = new THREE.NodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.vertexNode = cameraProjectionMatrix.mul(vec4(v.xy.add(positionLocal.xy.mul(sz)), v.z, v.w));
    const fade = varying(size.div(sz).mul(smoothstep(13, 9, v.z.negate())).mul(smoothstep(near.mul(.35), near.mul(.9), v.z.negate())).mul(underRoof(w).oneMinus()).mul(seed.x.mul(977).fract().lessThan(amount).select(1, 0))); const vz = varying(v.z), clear = depth ? smoothstep(-.02, .06, vz.sub(perspectiveDepthToViewZ(depth.sample(screenUV).r, cameraNear, cameraFar))) : float(1); m.fragmentNode = vec4(vec3(.62, .62, .74).mul(skyGain).mul(2.1), smoothstep(.5, .10, uv().sub(.5).length()).mul(fade).mul(clear).mul(.9));
    const s = add(quad(N, () => [Math.random(), Math.random(), Math.random(), Math.random()]), m, 'fx:flakes', 21); s.userData.noReflect = true; if (overlay) overlay.add(s); }
  let target = .02;
  return { group, /** flakes closer than about this many metres are left out */ near, toggleSnow() { target = target > .1 ? .02 : 1; return target > .1; }, get snowing() { return target > .1; }, update(t, dt) { amount.value += (target - amount.value) * (1 - Math.exp(-dt * .7)); } };
}
