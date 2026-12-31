// The real hills of Yongin (Beophwasan, Hyangsusan, Seokseongsan ...) from public elevation data.
// The visible surface is meshed as a depth map around the viewer (columns = azimuth, rows = elevation angle up to the skyline),
// at their true size and bearing (S = 1, no exaggeration). Everything nearer than R0 is modelled terrain (core/hilldata.js).
import * as THREE from 'three/webgpu';
import { wgslFn, texture, sampler, attribute, varying, uniform, vec4, vec3 } from 'three/tsl';
import { W } from './sky.js';
export const farGain = uniform(new THREE.Color(1, 1, 1));
const BASE = import.meta.env?.BASE_URL ?? './', S = 1, R0 = 900, R1 = 14500;

async function load() {
  const r = await fetch(`${BASE}assets/env/hills.bin`); if (!r.ok) throw new Error('hills.bin missing'); const u8 = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const [n, size, unit, view] = new Float32Array(u8.buffer, 0, 4), N = n | 0, P = N * N, hi = u8.subarray(16, 16 + P), lo = u8.subarray(16 + P, 16 + 2 * P), q = new Int32Array(P), h = new Float32Array(P);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const z = (hi[i] << 8) | lo[i], d = (z >>> 1) ^ -(z & 1); q[i] = ((x && y ? q[i - 1] + q[i - N] - q[i - N - 1] : (x ? q[i - 1] : 0) + (y ? q[i - N] : 0)) + d) & 0xffff; h[i] = q[i] * unit; } return { N, size, step: size / N, h, view };
}
const shade = wgslFn(`fn hillShade(P: vec3<f32>, nL: vec3<f32>, info: vec4<f32>, lut: texture_2d<f32>, sL: sampler, sun: vec3<f32>, Rb: f32) -> vec3<f32> {
  // P: metres from the viewer, y above him. info: scene direction, range (m)
  let R = info.w; let d = normalize(info.xyz); let fw = max(length(fwidth(P)), 0.25); let near = clamp(1.0 - fw / 14.0, 0.0, 1.0); let mid = clamp(1.0 - fw / 60.0, 0.0, 1.0);
  let g1 = fbm3(vec3<f32>(P.xz * 0.0042, 1.0), 4); let g2 = fbm3(vec3<f32>(P.xz * 0.014, 5.0), 4); var n = normalize(nL);
  // gullies and spurs below the resolution of the elevation data
  let e = 9.0; let s0 = gn3(vec3<f32>(P.xz * 0.011, 2.0)); n = normalize(n - vec3<f32>(gn3(vec3<f32>((P.xz + vec2<f32>(e, 0.0)) * 0.011, 2.0)) - s0, 0.0, gn3(vec3<f32>((P.xz + vec2<f32>(0.0, e)) * 0.011, 2.0)) - s0) * 3.2 * mid);
  // winter forest seen across the valley: grey bare crowns over a snowy floor, dark pines on spurs and in clumps
  let az = atan2(P.x, -P.z) * Rb; let crown = gn3(vec3<f32>(az * 0.14, P.y * 0.19, 3.0)); let twig = gn3(vec3<f32>(az * 0.55, P.y * 0.30, 7.0)); let trunk = gn3(vec3<f32>(az * 0.33, P.y * 0.42, 11.0));
  let pine = smoothstep(0.06, 0.20, g1 * 0.9 + g2 * 0.55 + crown * 0.22 * near + (n.y - 0.93) * 0.5);
  let floorV = clamp(0.30 + g2 * 0.95 + g1 * 0.5 + twig * 0.55 * near + crown * 0.45 * near + (0.90 - n.y) * 0.5, 0.03, 0.92);
  var bare = mix(vec3<f32>(0.092, 0.079, 0.080), vec3<f32>(0.62, 0.64, 0.67), floorV * floorV * 0.62); 
  var con = mix(vec3<f32>(0.020, 0.030, 0.028), vec3<f32>(0.50, 0.53, 0.56), clamp(0.15 + crown * 0.55 * near + g2 * 0.35 + twig * 0.40 * near, 0.0, 0.5));
  var alb = mix(bare, con, pine); let open = smoothstep(0.34, 0.42, gn3(vec3<f32>(P.xz * vec2<f32>(0.0021, 0.0027), 17.0))) * smoothstep(0.90, 0.97, n.y); alb = mix(alb, vec3<f32>(0.70, 0.72, 0.755), open * 0.6);
  // light: blue zenith, warm wash from the afterglow behind the viewer, earth shadow low down
  let ls = normalize(vec3<f32>(sun.x, 0.22, sun.z)); let wrap = pow(clamp(dot(n, ls) * 0.75 + 0.30, 0.0, 1.0), 1.4); var E = vec3<f32>(0.30, 0.375, 0.74) * (0.5 + 0.5 * n.y); E += vec3<f32>(0.74, 0.40, 0.42) * wrap; E *= 1.0 + crown * 0.6 * near + g2 * 0.35;
  var col = alb * E * 1.05;
  // air: haze takes the colour of the sky low above the ridge; bluer with distance
  let T = exp(-max(R - 1300.0, 0.0) * vec3<f32>(0.000098, 0.000116, 0.000150)); let behind = textureSampleLevel(lut, sL, lutUV(normalize(vec3<f32>(d.x, 0.075, d.z))), 0.0).rgb; let air = mix(behind, vec3<f32>(0.205, 0.225, 0.40), 0.62) * 0.86; col = col * T + air * (1.0 - T);
  // thin mist lying in the valleys, torn at the top
  let mz = P.x * 0.0011 + R * 0.0004; let m1 = fbm3(vec3<f32>(mz * 2.0, P.y * 0.013, R * 0.0004), 4); let top = 34.0 + 80.0 * m1 + smoothstep(2200.0, 5200.0, R) * 80.0; let mist = (1.0 - smoothstep(top - 48.0, top + 40.0, P.y)) * smoothstep(1500.0, 2600.0, R) * 0.62;
  let band = exp(-pow((P.y - 150.0 - 60.0 * m1) / 16.0, 2.0)) * smoothstep(0.0, 0.25, m1) * smoothstep(2800.0, 4200.0, R) * 0.38;
  let mc = mix(textureSampleLevel(lut, sL, lutUV(normalize(vec3<f32>(d.x, 0.12, d.z))), 0.0).rgb, vec3<f32>(0.34, 0.33, 0.47), 0.5); col = mix(col, mc, clamp(mist + band, 0.0, 0.82));
  return col; }`, [W.gn3, W.fbm3, W.lutUV]);
// see-through crowns standing on the skyline
const fringeFn = wgslFn(`fn fringe(q: vec3<f32>) -> f32 { // x: metres along the ridge, y: 0..1 height, z: tree type noise
  let t = gn3(vec3<f32>(q.x * 0.085, 1.0, 0.0)) * 0.5 + 0.5; let c = gn3(vec3<f32>(q.x * 0.23, q.y * 1.1, 4.0)); let f = gn3(vec3<f32>(q.x * 0.95, q.y * 3.0, 9.0)); let top = clamp(0.30 + t * 0.62 + c * 0.42, 0.08, 1.0);
  return clamp((top - q.y) * 2.6 + f * 0.85 - 0.10, 0.0, 1.0) * smoothstep(1.0, 0.82, q.y); }`, [W.gn3]);

export async function createHills(lut, sunDir) {
  const D = await load(), bil = (x, z) => { let u = (x + D.size / 2) / D.step - .5, v = (z + D.size / 2) / D.step - .5; const m = D.N - 1.001; u = u < 0 ? 0 : u > m ? m : u; v = v < 0 ? 0 : v > m ? m : v; const i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * D.N + i, h = D.h; return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + D.N] * (1 - fx) + h[k + D.N + 1] * fx) * fy; };
  const sst = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, dsc = (r) => 380 + 720 * (1 - Math.exp(-(r - R0) / 5200)); // compressed range, inside camera.far
  const dirOf = (phi) => { const tx = Math.sin(phi) / S, tz = -Math.cos(phi) / 1, L = Math.hypot(tx, tz); return [tx / L, tz / L]; }, soft = (e) => (e < .15 ? e : .15 + .085 * (1 - Math.exp(-(e - .15) / .085))), gain = () => 1;
  // one layer: only the ground between r0 and r1, so every ridge keeps a clean edge with its own trees
  const patch = (a0, a1, cols, rows, r0, r1) => {
    const V = (cols + 1) * (rows + 1), pos = new Float32Array(V * 3), wp = new Float32Array(V * 3), nor = new Float32Array(V * 3), info = new Float32Array(V * 4), er = [], rr = [], sky = [];
    for (let c = 0; c <= cols; c++) {
      const phi = a0 + (a1 - a0) * c / cols, p0 = phi > Math.PI ? phi - 2 * Math.PI : phi, [ux, uz] = dirOf(p0), g = gain(p0); let em = -1; er.length = rr.length = 0; const sx = Math.sin(phi), sz = -Math.cos(phi);
      for (let r = r0; r < r1; r += r < 4000 ? 16 : 34) { const near = sst((r - R0) / 220), y = (bil(ux * r, uz * r) - D.view - r * r / 14.8e6) * near - (1 - near) * 25, e = soft(y * g / r); if (e > em) { em = e; er.push(e); rr.push(r); } }
      const e0 = Math.min(-.02, em - .001); let k = 0; for (let j = 0; j <= rows; j++) {
        const f = j / rows, e = e0 + (em - e0) * (1 - Math.pow(1 - f, 1.35)); while (k < er.length - 2 && er[k + 1] < e) k++; let t = er.length > 1 ? Math.max(0, Math.min(1, (e - er[k]) / Math.max(1e-9, er[k + 1] - er[k]))) : 0; if (rr[k + 1] - rr[k] > 160) t = t < .5 ? 0 : 1; const r = rr[k] + ((rr[k + 1] ?? rr[k]) - rr[k]) * t, x = ux * r, z = uz * r, i = c * (rows + 1) + j, w = 32, gx = (bil(x + w, z) - bil(x - w, z)) / (2 * w), gz = (bil(x, z + w) - bil(x, z - w)) / (2 * w);
        const s = dsc(r); pos.set([sx * s, e * s, sz * s], i * 3); wp.set([x, bil(x, z) - D.view, z], i * 3); // normal: turn the real frame into the scene frame (azimuth is stretched)
        const rl = Math.atan2(ux, -uz), da = p0 - rl, ca = Math.cos(da), sa = Math.sin(da), l = 1 / Math.hypot(gx, .8, gz), nx = -gx * l, nz = -gz * l; nor.set([nx * ca - nz * sa, .8 * l, nx * sa + nz * ca], i * 3); info.set([sx, e, sz, r], i * 4); if (j === rows) sky.push([phi, e, r, s, g, ux, uz]);
      }
    }
    const idx = new Uint32Array(cols * rows * 6); let q = 0; for (let c = 0; c < cols; c++) for (let j = 0; j < rows; j++) { const a = c * (rows + 1) + j, b = a + rows + 1; idx.set([a, b, b + 1, a, b + 1, a + 1], q); q += 6; }
    const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['wp', wp, 3], ['info', info, 4]]) g.setAttribute(n, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return { g, sky };
  };
  const fringeGeo = (sky) => { const pos = [], wp = [], nor = [], info = [], qv = [], idx = []; let run = 0, prev = null; sky.forEach(([phi, e, r, s, g, ux, uz], i) => { const H = 13 * g / r; if (prev) run += Math.abs(phi - prev[0]) * r / S; const cut = prev && Math.abs(r - prev[1]) > 500; prev = [phi, r]; for (const k of [0, 1]) { const E = e - H * .12 + H * k; pos.push(Math.sin(phi) * (s - 2), E * (s - 2), -Math.cos(phi) * (s - 2)); wp.push(ux * r, bil(ux * r, uz * r) - D.view + 6, uz * r); nor.push(0, .9, .3); info.push(Math.sin(phi), E, -Math.cos(phi), r); qv.push(run, k, 0); } if (i && !cut) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); } });
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['wp', wp, 3], ['info', info, 4], ['qv', qv, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g; };
  const uLut = texture(lut), uSun = uniform(new THREE.Vector3(...sunDir)), args = (Rb) => ({ P: varying(attribute('wp', 'vec3')), nL: varying(attribute('normal', 'vec3')), info: varying(attribute('info', 'vec4')), lut: uLut, sL: sampler(lut), sun: uSun, Rb: uniform(Rb) });
  const group = new THREE.Group(); group.name = 'env-far'; const A = 1.15; const add = (g, m, n, order = 0) => { const o = new THREE.Mesh(g, m); o.name = n; o.frustumCulled = false; o.userData.gi = false; o.renderOrder = order; group.add(o); };
  const layer = (name, r0, r1, rows) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); m.name = 'env-hills'; m.colorNode = shade(args((r0 + Math.min(r1, r0 * 1.6)) / 2)).mul(farGain); const f = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false }); f.name = 'env-fringe'; f.colorNode = vec4(shade(args(r0)).mul(farGain).mul(vec3(.80, .78, .80)), fringeFn({ q: varying(attribute('qv', 'vec3')) }).mul(.92));
    for (const [k, a0, a1, cols, rw] of [['front', -A, A, 760, rows], ['back', A, 2 * Math.PI - A, 420, 14]]) { const { g, sky } = patch(a0, a1, cols, rw, r0, r1); add(g, m, `env-hills-${name}-${k}`); add(fringeGeo(sky), f, `env-fringe-${name}-${k}`, 14 - r0 / 2000); } };
  layer('near', R0, 2700, 52); layer('mid', 2700, 4700, 44); layer('far', 4700, R1, 44);
  return { group };
}
