// The full moon, just risen: original disc painted from the real layout of the maria, seen through the evening haze.
import * as THREE from 'three/webgpu';
import { texture, uv, vec3, vec4, float, mix, smoothstep, uniform } from 'three/tsl';
import { MOON, MOON_DIR } from '../core/layout.js'; import { tileNoise, dataTexture } from '../core/tex.js';
export const moonGain = uniform(1);
// selenographic: longitude (east +), latitude, radii in degrees, depth
const MARIA = [[-17, 34, 21, 17, .95], [18, 28, 13, 11, .9], [30, 9, 16, 12, 1], [59, 17, 7, 6.5, .95], [51, -5, 9, 14, .8], [35, -15, 7, 7, .7], [-39, -24, 7.5, 7, .8], [-17, -21, 14, 11, .62], [-24, -9, 12, 8, .55], [-56, 20, 17, 26, .85], [-46, 1, 19, 15, .78], [-32, 10, 13, 13, .5], [5, 12, 8, 5, .5], [0, 56, 34, 4, .5], [-62, -10, 10, 13, .55], [23, 19, 9, 8, .75], [43, 3, 9, 9, .8]];
const RAYS = [[-11, -43, 1.6, 34], [-20, 9.6, 1.5, 9], [-38, 8, .9, 6], [-47.5, 23.7, .9, 5], [61, -9, .9, 6], [27, 73, .8, 6], [31, -21, 1.2, 0]];
function disc() {
  const N = 512, d = new Uint8Array(N * N * 4), a = tileNoise(N, 6, 6, 91), b = tileNoise(N, 24, 4, 92), R = Math.PI / 180, vec = (lo, la) => [Math.sin(lo * R) * Math.cos(la * R), Math.sin(la * R), Math.cos(lo * R) * Math.cos(la * R)];
  const M = MARIA.map(([lo, la, rx, ry, k]) => ({ lo, la, rx, ry, k })), Q = RAYS.map(([lo, la, r, l]) => ({ v: vec(lo, la), r, l }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + .5) / N * 2.06 - 1.03, Y = (y + .5) / N * 2.06 - 1.03, r2 = X * X + Y * Y, i = y * N + x, r = Math.sqrt(r2); let v = 0; const Z = Math.sqrt(Math.max(0, 1 - Math.min(1, r2))), lo = Math.atan2(X, Z) / R, la = Math.asin(Math.max(-1, Math.min(1, Y))) / R;
    let m = 0; for (const q of M) { const w = (a[i] - .5) * 2.4 + (b[i] - .5) * .9, dx = (lo - q.lo) * Math.cos(q.la * R) / q.rx, dy = (la - q.la) / q.ry, e = Math.hypot(dx, dy) + w * .55; const t = Math.max(0, Math.min(1, (1.28 - e) / .75)); m = 1 - (1 - m) * (1 - t * t * (3 - 2 * t) * q.k * .8); }
    let ray = 0; for (const q of Q) { const c = Math.acos(Math.max(-1, Math.min(1, X * q.v[0] + Y * q.v[1] + Z * q.v[2]))) / R; ray += Math.exp(-(c * c) / (q.r * q.r * 2.5)) * .55; if (q.l) { const an = Math.atan2(Y - q.v[1], X - q.v[0]); ray += Math.pow(.5 + .5 * Math.sin(an * 7 + q.r * 9 + Math.sin(an * 3) * 2), 5) * Math.exp(-c / q.l * 2.2) * .22 * Math.min(1, c / (q.r * 1.5)); } }
    v = (.86 + (a[i] - .5) * .16 + (b[i] - .5) * .16) * (1 - m * .50) + ray * .32; v *= .82 + .18 * Math.pow(Z, .4); // nearly flat, as a full moon is
    d[i * 4] = Math.min(255, v * 235); d[i * 4 + 1] = Math.min(255, m * 255); d[i * 4 + 2] = 0; d[i * 4 + 3] = Math.max(0, Math.min(1, (1 - r) * N / 2.06 / 1.3 + .5)) * 255;
  }
  return dataTexture(d, N, N, { repeat: false, aniso: 1 });
}
export function createMoon(dist = 1240) {
  const s = Math.tan(MOON.size * Math.PI / 360) * dist * 1.03 * 2, t = texture(disc(), uv()), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  // redder and dimmer towards the lower limb, the maria take the colour of the sky in front of them
  const v = t.r, low = smoothstep(.1, 1, uv().y), c = mix(vec3(1, .74, .50), vec3(1, .86, .68), low).mul(v.mul(v).mul(2.9).add(.18)); m.colorNode = vec4(c.mul(moonGain).add(vec3(.10, .08, .11)), t.a);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m); o.name = 'moon'; o.position.set(...MOON_DIR).multiplyScalar(dist); o.lookAt(0, 0, 0); o.rotateZ(48 * Math.PI / 180); // a rising moon leans to the left
  o.userData.gi = false; o.frustumCulled = false; o.renderOrder = 11; return o;
}
