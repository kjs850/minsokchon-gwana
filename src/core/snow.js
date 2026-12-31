// Shared snow: one look everywhere. `snowMat()` for modelled snow, `snowy(material)` lets snow settle on upward faces of any
// material, `pillow()` / `ridgeSnow()` model soft cushions on top of things.
import * as THREE from 'three/webgpu';
import { Fn, texture, vec2, vec3, float, mix, smoothstep, step, positionWorld, normalWorldGeometry, materialColor, materialRoughness, materialNormal, normalView, vertexColor, cameraPosition, transformNormalToView, floor, fract } from 'three/tsl';
import { mat } from './materials.js';
import { ROOFS } from './layout.js';
import { tileNoise, dataTexture, mulberry } from './tex.js';

let _noise; /** RGBA tileable noise, mean .5: r broad fBm, g medium, b fine, a other broad. Sample with uv = metres / size. */
export function noiseTex() {
  if (_noise) return _noise; const N = 512, a = [tileNoise(N, 4, 7, 71), tileNoise(N, 12, 5, 72), tileNoise(N, 64, 3, 73), tileNoise(N, 5, 6, 74)], d = new Uint8Array(N * N * 4);
  for (const [k, n] of a.entries()) { let lo = 1, hi = 0; for (const v of n) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < n.length; i++) d[i * 4 + k] = (n[i] - lo) / (hi - lo) * 255; }
  return (_noise = dataTexture(d, N, N));
}
export const nz = (uv) => texture(noiseTex(), uv);
// Shelter map: which parts of the ground lie under an eave (r) and how high that eave is (g, /12 m). Covers the whole site.
export const SHELTER = { x0: -46, z0: -54, w: 80, h: 148 }; let _sh;
function shelterTex() {
  if (_sh) return _sh; const W = 512, H = 1024, d = new Uint8Array(W * H * 4), R = Object.values(ROOFS).map((r) => ({ ...r, c: Math.cos(r.ry), s: Math.sin(r.ry) })); const st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = SHELTER.x0 + (i + .5) / W * SHELTER.w, z = SHELTER.z0 + (j + .5) / H * SHELTER.h; let k = 0, e = 0; for (const r of R) { const dx = x - r.x, dz = z - r.z, u = dx * r.c - dz * r.s, w = dx * r.s + dz * r.c; const ax = r.hx - Math.abs(u), az = r.hz - Math.abs(w); if (ax < -.4 || az < -.4) continue; const join = r.ends[u < 0 ? 0 : 1] === 'join'; const q = (join ? (ax > 0 ? 1 : 0) : st(-.05, .65, ax)) * st(-.05, .65, az); if (q > k) k = q; if (q > .3) e = Math.max(e, r.eaveY); else if (!e) e = r.eaveY; } const o = (j * W + i) * 4; d[o] = k * 255; d[o + 1] = Math.min(255, (e + .1) / 12 * 255); d[o + 3] = 255; }
  _sh = dataTexture(d, W, H, { repeat: false }); return _sh;
}
/** 1 under an eave (no snow falls there), 0 in the open. Soft, wind-blown edge. p = world position. */
export const sheltered = (p) => { const uv = p.xz.sub(vec2(SHELTER.x0, SHELTER.z0)).div(vec2(SHELTER.w, SHELTER.h)), t = texture(shelterTex(), uv), n = nz(p.xz.mul(1 / 1.7)).g.sub(.5).mul(.35); return smoothstep(.32, .62, t.r.add(n.mul(smoothstep(.02, .2, t.r)))).mul(step(p.y, t.g.mul(12))); };

/** The same without noise, for vertex shaders: 1 below an eave. */
export const underRoof = (p) => { const t = texture(shelterTex(), p.xz.sub(vec2(SHELTER.x0, SHELTER.z0)).div(vec2(SHELTER.w, SHELTER.h))).level(0); return step(.45, t.r).mul(step(p.y, t.g.mul(12).add(.6))); };

/** Snow surface terms at world position p: [albedo, roughness, world normal offset xz] */
export const snowSurface = Fn(([p, n]) => {
  const a = nz(p.xz.mul(1 / 1.9)).toVar(), b = nz(p.xz.mul(1 / .37).add(vec2(p.y.mul(.9), .3))).toVar();
  const dist = cameraPosition.sub(p).length(), near = smoothstep(9, 1.5, dist);
  // wind crust, grain clumps, tiny melt pits; clean snow is ~.85, never paint-white
  const wide = smoothstep(10, 40, dist), big = nz(p.xz.mul(1 / 17.3)); const g = mix(a.r.sub(.5).mul(.10), big.r.sub(.5).mul(.12).add(big.b.sub(.5).mul(.05)), wide).add(b.b.sub(.5).mul(.13).mul(near)).add(b.g.sub(.5).mul(.06)); const alb = vec3(.79, .805, .83).mul(g.add(1));
  // sparkling crystals: a few cells per square metre face the light
  const c = p.mul(420), id = floor(c), h = fract(id.x.mul(.1031).add(id.y.mul(.11369)).add(id.z.mul(.13787)).add(fract(id.x.mul(id.z).mul(.0071))).mul(43.7585)); const sp = step(.9965, h).mul(near).mul(.55);
  return vec3(alb.x.add(sp.mul(.1)), alb.y.add(sp.mul(.1)), sp);
});
const snowAlb = (p) => { const s = snowSurface(p, normalWorldGeometry); return vec3(s.x, s.y, s.y.mul(1.032)).clamp(0, .88); };
/** Bumps for snow, as a view-space normal. */
const snowNormal = (amount = 1) => Fn(() => { const p = positionWorld, e = .012; const f = (q) => nz(q.mul(1 / .37)).b.mul(.55).add(nz(q.mul(1 / .11)).b.mul(.22)).add(nz(q.mul(1 / 1.9)).g.mul(1.1)); const q = p.xz.add(p.y.mul(.7)); const h = f(q).toVar(); const dx = f(q.add(vec2(e, 0))).sub(h), dz = f(q.add(vec2(0, e))).sub(h); const k = smoothstep(16, 2, cameraPosition.sub(p).length()).mul(.42 * amount); return transformNormalToView(normalWorldGeometry.add(vec3(dx.negate().mul(k), 0, dz.negate().mul(k))).normalize()); })();

let _snow; /** Material for modelled snow (cushions, banks, drifts). Shared instance. */
export function snowMat() {
  if (_snow) return _snow; const m = mat({ name: 'snow', color: 0xe6e8ec, roughness: .92, specularIntensity: .6 }); m.colorNode = snowAlb(positionWorld); m.normalNode = snowNormal(1); m.roughnessNode = float(.94).sub(snowSurface(positionWorld, normalWorldGeometry).z.mul(.9)).clamp(.25, 1);
  m.userData.gi = { albedo: [.79, .805, .83] }; return (_snow = m);
}
/**
 * Let snow lie on the upward-facing parts of a material made with mat(). Call once, after setting maps.
 * amount: -1 none .. 0 dusting in the hollows .. 1 thick, only steep faces stay clear. shelter: keep clear under the eaves of every roof in layout.js.
 */
export function snowy(m, { amount = .35, shelter = true, bump = 1, slope = .55 } = {}) {
  const p = positionWorld, n = normalWorldGeometry; const base = m.colorNode || materialColor, r0 = m.roughnessNode || materialRoughness, n0 = m.normalNode || (m.normalMap ? materialNormal : normalView);
  const c = Fn(() => { const a = nz(p.xz.mul(1 / 1.3).add(p.y.mul(.31))), b = nz(p.xz.mul(1 / .21).add(p.y.mul(.77))); let k = n.y.sub(slope).mul(1.6).add(a.r.sub(.5).mul(1.1)).add(b.b.sub(.5).mul(.55)).add(amount - .25); k = smoothstep(0, .22, k).mul(smoothstep(.05, .3, n.y)); return shelter ? k.mul(sheltered(p).oneMinus()) : k; })().toVar();
  const s = snowAlb(p); m.colorNode = mix(vec3(base.rgb ?? base), m.vertexColors ? s.div(vertexColor().rgb.max(.05)) : s, c); m.roughnessNode = mix(r0, .93, c); m.normalNode = mix(n0, snowNormal(bump), c).normalize();
  m.userData.snowy = amount; return m;
}

/** Soft cushion of snow w x d (metres), h high in the middle, lying on y = 0 with a slight overhang. shape: 'rect' | 'round'. */
export function pillow(w, d, h, { seed = 1, shape = 'rect', seg = null, lump = .35, over = .02, soft = null } = {}) {
  const r = mulberry(seed), P = Array.from({ length: 6 }, () => [r() * 6.28, r() * 6.28, 1.5 + r() * 5, 1.5 + r() * 5]); const lumps = (x, z) => { let s = 0; for (const [a, b, u, v] of P) s += Math.sin(x * u + a) * Math.sin(z * v + b); return s / 6; };
  const edge = soft ?? Math.min(w, d) * .5, e = Math.max(.02, Math.min(edge, h * 1.5)); const nx = seg || Math.max(6, Math.min(48, Math.round(w / .07))), nd = seg || Math.max(6, Math.min(48, Math.round(d / .07)));
  const g = new THREE.PlaneGeometry(1, 1, nx, nd).rotateX(-Math.PI / 2), p = g.attributes.position; const W = w / 2 + over, D = d / 2 + over;
  for (let i = 0; i < p.count; i++) { let u = p.getX(i) * 2, v = p.getZ(i) * 2, k, x, z; const den = (t) => Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.6)); u = den(u); v = den(v);
    if (shape === 'round') { const q = Math.max(Math.abs(u), Math.abs(v)), l = Math.hypot(u, v) || 1; const X = u / l * q, Z = v / l * q; x = X * W; z = Z * D; k = 1 - q; k *= Math.min(W, D); } else { x = u * W; z = v * D; k = Math.min(W - Math.abs(x), D - Math.abs(z)); }
    const t = Math.min(1, k / e), dome = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))); const wob = 1 + lumps(x * 2.2, z * 2.2) * lump; p.setXYZ(i, x * (1 + lumps(z * 4, x * 4) * .02), dome * h * wob - (t <= 0 ? .012 : 0), z * (1 + lumps(x * 4, z * 4) * .02)); }
  g.computeVertexNormals(); return g;
}
/** Rounded strip of snow along +X (length l, width w, height h) for wall caps, rails, branches, ropes. Lies on y = 0. sag(t) optional height offset along 0..1 */
export function ridgeSnow(l, w, h, { seed = 1, step: st = .12, lump = .3, sag = null } = {}) {
  const r = mulberry(seed), n = Math.max(2, Math.round(l / st)), m = 7, ph = [r() * 9, r() * 9, r() * 9]; const pos = [], idx = [], uv = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = (t - .5) * l, end = Math.min(1, Math.min(t, 1 - t) * l / Math.max(.02, h)), k = (1 + (Math.sin(x * 3.1 + ph[0]) * .5 + Math.sin(x * 7.7 + ph[1]) * .3 + Math.sin(x * 15 + ph[2]) * .2) * lump) * Math.sqrt(Math.max(0, 1 - (1 - end) * (1 - end))), y0 = sag ? sag(t) : 0;
    for (let j = 0; j <= m; j++) { const a = Math.PI * j / m; pos.push(x, y0 + Math.pow(Math.sin(a), .75) * h * k, -Math.cos(a) * w / 2 * (.82 + .18 * k)); uv.push(x, j / m * w); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
