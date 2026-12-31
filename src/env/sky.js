// Twilight sky: spherical Rayleigh/Mie/ozone single scattering on the CPU (low-res, smooth), blended with an
// art-directed colour script, then clouds ray-marched once on the GPU into a linear HDR equirect.
import * as THREE from 'three/webgpu';
import { wgslFn, texture, sampler, screenUV, uniform, cubeTexture, vec4, equirectDirection } from 'three/tsl';
import { SUN_DIR, MOON_DIR } from '../core/layout.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const SUN_AZ = Math.atan2(SUN_DIR[0], -SUN_DIR[2]);

// ------------------------------------------------------------------ clear sky
const EL = [-6, 0, 3, 7, 12, 20, 30, 45, 65, 90];
const KEY = [ // azimuth distance to the sun (deg) -> colour per elevation
  [0,   [2.5, .92, .28], [2.75, 1.05, .33], [2.35, 1.06, .44], [1.62, .88, .56], [1.02, .67, .60], [.56, .42, .58], [.30, .28, .52], [.155, .185, .415], [.094, .13, .31], [.07, .108, .265]],
  [30,  [2.0, .80, .29], [2.2, .90, .33], [1.92, .90, .44], [1.36, .75, .54], [.90, .57, .58], [.50, .385, .58], [.285, .265, .52], [.148, .18, .415], [.092, .13, .31], [.07, .108, .265]],
  [58,  [1.15, .60, .34], [1.26, .66, .37], [1.18, .66, .42], [.96, .56, .50], [.72, .44, .55], [.43, .32, .57], [.25, .24, .52], [.132, .172, .415], [.09, .127, .31], [.07, .108, .265]],
  [105, [.48, .36, .37], [.52, .385, .40], [.54, .385, .42], [.52, .365, .45], [.46, .335, .48], [.335, .275, .49], [.205, .215, .45], [.118, .158, .38], [.084, .122, .30], [.07, .108, .265]],
  [150, [.20, .225, .325], [.215, .245, .36], [.24, .26, .39], [.33, .285, .43], [.49, .335, .475], [.44, .315, .495], [.245, .235, .455], [.12, .158, .375], [.082, .119, .292], [.07, .108, .265]],
  [180, [.165, .20, .315], [.18, .22, .35], [.20, .235, .38], [.28, .265, .42], [.47, .325, .475], [.46, .32, .50], [.255, .24, .46], [.12, .158, .372], [.081, .118, .29], [.07, .108, .265]],
];
function keyColour(azd, el, o) {
  let k = 0; while (k < KEY.length - 2 && azd > KEY[k + 1][0]) k++;
  let ta = clamp((azd - KEY[k][0]) / (KEY[k + 1][0] - KEY[k][0]), 0, 1);
  let e = 0; while (e < EL.length - 2 && el > EL[e + 1]) e++;
  const te = clamp((el - EL[e]) / (EL[e + 1] - EL[e]), 0, 1);
  const cr = (f, i, t, n) => { const p0 = f(Math.max(0, i - 1)), p1 = f(i), p2 = f(i + 1), p3 = f(Math.min(n - 1, i + 2)); return p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); };
  for (let c = 0; c < 3; c++) o[c] = Math.exp(cr((kk) => cr((ee) => Math.log(KEY[kk][1 + ee][c]), e, te, EL.length), k, ta, KEY.length));
  return o;
}
function physical(dir, o) { // single scattering, km units, sun at the actual SUN_DIR
  const R = 6371, T = 6461, br = [5.8e-3, 13.5e-3, 33.1e-3], bm = 5e-3, oz = [.65e-3, 1.88e-3, .085e-3], S = SUN_DIR;
  const mu = dir[0] * S[0] + dir[1] * S[1] + dir[2] * S[2], pr = .0597 * (1 + mu * mu), g = .78, pm = .1194 * (1 - g * g) * (1 + mu * mu) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
  const ry = R + .86, b = ry * dir[1], tmax = -b + Math.sqrt(b * b - ry * ry + T * T), n = 28; let oR = 0, oM = 0, oO = 0; o[0] = o[1] = o[2] = 0; let tp = 0;
  const ozd = (h) => Math.max(0, 1 - Math.abs(h - 25) / 15);
  for (let i = 0; i < n; i++) {
    const t1 = tmax * Math.pow((i + 1) / n, 2), t = (tp + t1) / 2, dt = t1 - tp; tp = t1; const x = dir[0] * t, y = ry + dir[1] * t, z = dir[2] * t, r = Math.hypot(x, y, z), h = r - R;
    const dR = Math.exp(-h / 8), dM = Math.exp(-h / 1.2), dO = ozd(h); oR += dR * dt; oM += dM * dt; oO += dO * dt;
    const bs = x * S[0] + y * S[1] + z * S[2], q = bs * bs - r * r + R * R; const graze = bs < 0 ? Math.sqrt(Math.max(0, r * r - bs * bs)) - R : 99; if (graze < 0 && q > 0) { if (graze < -6) continue; }
    const ts = -bs + Math.sqrt(bs * bs - r * r + T * T), m = 12; let sR = 0, sM = 0, sO = 0;
    for (let j = 0; j < m; j++) { const u = ts * (j + .5) / m, hh = Math.max(0, Math.hypot(x + S[0] * u, y + S[1] * u, z + S[2] * u) - R); sR += Math.exp(-hh / 8); sM += Math.exp(-hh / 1.2); sO += ozd(hh); }
    const k = ts / m, soft = graze < 0 ? Math.exp(graze * .5) : 1;
    for (let c = 0; c < 3; c++) o[c] += dt * soft * (br[c] * dR * pr + bm * dM * pm) * Math.exp(-(br[c] * (oR + sR * k) + bm * 1.1 * (oM + sM * k) + oz[c] * (oO + sO * k)));
  }
  return o;
}
const LW = 256, LH = 160; // u: azimuth like equirect, v: sqrt-warped elevation -6..90
const vToEl = (v) => -6 + 96 * v * v, elToV = (e) => Math.sqrt(clamp((e + 6) / 96, 0, 1));
let LUT = null;
function buildLUT() {
  const PW = 48, PH = 40, ph = new Float32Array(PW * PH * 3), o = [0, 0, 0]; // physical part is symmetric about the sun azimuth
  for (let j = 0; j < PH; j++) { const el = Math.max(.3, vToEl(j / (PH - 1))) * Math.PI / 180; for (let i = 0; i < PW; i++) { const a = SUN_AZ + i / (PW - 1) * Math.PI; physical([Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)], o); ph.set(o, (j * PW + i) * 3); } }
  const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b, z = (PH - 1) * PW * 3, scale = .112 / Math.max(1e-9, lum(ph[z], ph[z + 1], ph[z + 2]));
  const d = new Float32Array(LW * LH * 4), k = [0, 0, 0];
  for (let j = 0; j < LH; j++) { const v = j / (LH - 1), el = vToEl(v); for (let i = 0; i < LW; i++) {
    const th = ((i + .5) / LW - .5) * 2 * Math.PI, az = Math.atan2(Math.cos(th), -Math.sin(th)); let da = Math.abs(az - SUN_AZ); if (da > Math.PI) da = 2 * Math.PI - da;
    keyColour(da * 180 / Math.PI, el, k); const x = da / Math.PI * (PW - 1), y = v * (PH - 1), x0 = Math.min(PW - 2, x | 0), y0 = Math.min(PH - 2, y | 0), fx = x - x0, fy = y - y0, p = (y0 * PW + x0) * 3;
    for (let c = 0; c < 3; c++) { const q = lerp(lerp(ph[p + c], ph[p + 3 + c], fx), lerp(ph[p + PW * 3 + c], ph[p + PW * 3 + 3 + c], fx), fy) * scale; k[c] = k[c] * Math.pow(clamp(q / k[c], .4, 2.2), .22); }
    { const g = 1 + .34 * Math.exp(-Math.pow((el - 23) / 17, 2)), l = lum(k[0], k[1], k[2]), s = 1.30; for (let c = 0; c < 3; c++) d[(j * LW + i) * 4 + c] = Math.max(.004, l + (k[c] - l) * s) * g; }
    d[(j * LW + i) * 4 + 3] = 1; } }
  return d;
}
/** Clear-sky radiance for a world direction. */
export function clearSky(x, y, z) {
  LUT ||= buildLUT(); const u = Math.atan2(z, x) / (2 * Math.PI) + .5, v = elToV(Math.asin(clamp(y, -1, 1)) * 180 / Math.PI);
  const fx0 = u * LW - .5, fy0 = v * (LH - 1), x0 = Math.floor(fx0), y0 = Math.min(LH - 2, fy0 | 0), fx = fx0 - x0, fy = fy0 - y0, at = (i, j, c) => LUT[(j * LW + ((i + LW) % LW)) * 4 + c];
  return [0, 1, 2].map((c) => lerp(lerp(at(x0, y0, c), at(x0 + 1, y0, c), fx), lerp(at(x0, y0 + 1, c), at(x0 + 1, y0 + 1, c), fx), fy));
}
export function clearSkyTexture() {
  LUT ||= buildLUT(); const h = new Uint16Array(LUT.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(LUT[i]);
  const t = new THREE.DataTexture(h, LW, LH, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

// ------------------------------------------------------------------ WGSL helpers (shared with the hills)
export const W = {};
W.hash3 = wgslFn(`fn hash3(p0: vec3<f32>) -> vec3<f32> { var q = vec3<u32>(vec3<i32>(p0)) * vec3<u32>(1597334673u, 3812015801u, 2798796415u); let n = (q.x ^ q.y ^ q.z); q = vec3<u32>(n) * vec3<u32>(1597334673u, 3812015801u, 2798796415u); q = q ^ (q >> vec3<u32>(16u)); q = q * vec3<u32>(2246822519u, 3266489917u, 668265263u); return vec3<f32>(q >> vec3<u32>(8u)) * (1.0 / 16777216.0); }`);
W.gn3 = wgslFn(`fn gn3(p: vec3<f32>) -> f32 { let i = floor(p); let f = p - i; let u = f*f*f*(f*(f*6.0-15.0)+10.0);
  let a = dot(hash3(i)*2.0-1.0, f); let b = dot(hash3(i+vec3<f32>(1.,0.,0.))*2.0-1.0, f-vec3<f32>(1.,0.,0.)); let c = dot(hash3(i+vec3<f32>(0.,1.,0.))*2.0-1.0, f-vec3<f32>(0.,1.,0.)); let d = dot(hash3(i+vec3<f32>(1.,1.,0.))*2.0-1.0, f-vec3<f32>(1.,1.,0.));
  let e = dot(hash3(i+vec3<f32>(0.,0.,1.))*2.0-1.0, f-vec3<f32>(0.,0.,1.)); let g = dot(hash3(i+vec3<f32>(1.,0.,1.))*2.0-1.0, f-vec3<f32>(1.,0.,1.)); let h = dot(hash3(i+vec3<f32>(0.,1.,1.))*2.0-1.0, f-vec3<f32>(0.,1.,1.)); let k = dot(hash3(i+vec3<f32>(1.,1.,1.))*2.0-1.0, f-vec3<f32>(1.,1.,1.));
  return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y), mix(mix(e,g,u.x),mix(h,k,u.x),u.y), u.z); }`, [W.hash3]);
W.worley = wgslFn(`fn worley(p: vec3<f32>) -> f32 { let i = floor(p); let f = p - i; var m = 1.0; for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = vec3<f32>(f32(x), f32(y), f32(z)); let r = o + hash3(i + o) - f; m = min(m, dot(r, r)); } } } return 1.0 - sqrt(m); }`, [W.hash3]);
W.fbm3 = wgslFn(`fn fbm3(p0: vec3<f32>, oct: i32) -> f32 { var p = p0; var a = 0.5; var s = 0.0; for (var i = 0; i < oct; i++) { s += a * gn3(p); p = vec3<f32>(p.x*1.6 + p.z*1.2, p.y*2.03 + 7.1, p.z*1.6 - p.x*1.2) + vec3<f32>(3.7, 1.3, 9.2); a *= 0.5; } return s; }`, [W.gn3]);
W.lutUV = wgslFn(`fn lutUV(d: vec3<f32>) -> vec2<f32> { let el = degrees(asin(clamp(d.y, -1.0, 1.0))); return vec2<f32>(atan2(d.z, d.x) / 6.2831853 + 0.5, (sqrt(clamp((el + 6.0) / 96.0, 0.0, 1.0)) * 159.0 + 0.5) / 160.0); }`);

// smooth (B-spline) LUT lookup: no visible facets in the gradient
W.lutSmooth = wgslFn(`fn lutSmooth(lut: texture_2d<f32>, ls: sampler, d: vec3<f32>) -> vec3<f32> { let sz = vec2<f32>(256.0, 160.0); let p = lutUV(d) * sz - 0.5; let i = floor(p); let f = p - i;
  let w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0; let w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0; let w3 = f * f * f / 6.0; let w2 = 1.0 - w0 - w1 - w3; let g0 = w0 + w1; let g1 = w2 + w3; let h0 = (i - 0.5 + w1 / g0) / sz; let h1 = (i + 1.5 + w3 / g1) / sz;
  return g0.y * (g0.x * textureSampleLevel(lut, ls, h0, 0.0).rgb + g1.x * textureSampleLevel(lut, ls, vec2<f32>(h1.x, h0.y), 0.0).rgb) + g1.y * (g0.x * textureSampleLevel(lut, ls, vec2<f32>(h0.x, h1.y), 0.0).rgb + g1.x * textureSampleLevel(lut, ls, h1, 0.0).rgb); }`, [W.lutUV]);

// azimuth of d relative to Fuji's direction etc. is art-directed through "placed" cloud masks.
const cover = wgslFn(`fn cover(p: vec2<f32>, az: f32, el: f32) -> f32 {
  // p: km on the cloud deck, az: degrees right of -Z, el: degrees
  let big = fbm3(vec3<f32>(p.x * 0.055 + 3.1, 0.7, p.y * 0.10 + 1.7), 3) * 1.6;
  var c = big - 0.16;
  var a2 = az; if (a2 > 60.0) { a2 -= 360.0; }                                                         // -300 .. 60, the glow sits at -152
  let e1 = (vec2<f32>(a2 + 128.0, el - 24.0)) / vec2<f32>(26.0, 6.5); c += 0.50 * exp(-dot(e1, e1));      // bank over the afterglow
  let e2 = (vec2<f32>(a2 + 158.0, el - 12.5)) / vec2<f32>(30.0, 2.8); c += 0.48 * exp(-dot(e2, e2));      // low streaks in the glow
  let e3 = (vec2<f32>(a2 + 21.0, el - 20.5)) / vec2<f32>(9.5, 2.3); c += 0.60 * exp(-dot(e3, e3));        // thin pink cloud left of the roof ridge
  let e6 = (vec2<f32>(a2 - 50.0, el - 24.0)) / vec2<f32>(15.0, 3.2); c += 0.42 * exp(-dot(e6, e6));       // another one far right
  let e4 = (vec2<f32>(a2 + 66.0, el - 30.0)) / vec2<f32>(28.0, 9.0); c += 0.34 * exp(-dot(e4, e4));
  let e5 = (vec2<f32>(a2 - 22.0, el - 15.0)) / vec2<f32>(17.0, 12.0); c -= 0.95 * exp(-dot(e5, e5) * 1.1); // clear window round the moon
  let e7 = (vec2<f32>(az - 96.0, el - 18.0)) / vec2<f32>(42.0, 26.0); c -= 0.75 * exp(-dot(e7, e7));     // no lonely dark puffs in the clear eastern sky
  return c; }`, [W.fbm3]);
const dens = wgslFn(`fn dens(p: vec3<f32>, hn: f32, cv: f32, lod: i32) -> f32 {
  // p in km. rounded tops, flatter bases, wind-sheared
  let prof = smoothstep(0.0, 0.22, hn) * (1.0 - smoothstep(0.35, 1.0, hn));
  let q = vec3<f32>(p.x + hn * 0.35, p.y, p.z + hn * 0.1);
  let w = vec3<f32>(gn3(q * 0.55), 0.0, gn3(q * 0.55 + 17.0)) * 0.9;
  let sx = vec3<f32>(q.x * 0.82 - q.z * 0.57, q.y, q.x * 0.57 + q.z * 0.82) + w; var n = cv + (worley(sx * vec3<f32>(0.34, 0.8, 0.72)) - 0.55) * 0.50 + fbm3(sx * vec3<f32>(0.62, 1.5, 1.45), lod) * 1.05;
  n = n * prof - (1.0 - prof) * 0.22;
  if (n <= 0.0) { return 0.0; }
  if (lod > 3) { let wd = worley(q * vec3<f32>(3.1, 4.2, 3.9) + w * 2.0); n -= (1.0 - wd) * 0.13 * (1.0 - smoothstep(0.1, 0.55, n)); n -= (fbm3(q * 7.5, 2) + 0.1) * 0.12; }
  return clamp(n * 1.5, 0.0, 1.0); }`, [W.worley, W.fbm3, W.gn3]);
const skyFn = wgslFn(`fn skyMain(uv: vec2<f32>, lut: texture_2d<f32>, ls: sampler, sun: vec3<f32>, moon: vec3<f32>) -> vec4<f32> {
  let th = (uv.x - 0.5) * 6.2831853; let ph = (uv.y - 0.5) * 3.14159265; let d = vec3<f32>(cos(ph) * cos(th), sin(ph), cos(ph) * sin(th));
  let clear = lutSmooth(lut, ls, d);
  if (d.y < -0.004) { let g = smoothstep(0.0, -0.12, d.y); return vec4<f32>(mix(clear, vec3<f32>(0.16, 0.165, 0.21), g), 1.0); }
  let az = degrees(atan2(d.x, -d.z)); let el = degrees(asin(d.y)); let sh = normalize(vec3<f32>(sun.x, 0.0, sun.z)); let mu = dot(d, sh); let R = 6371.0;
  let side = dot(normalize(d.xz + vec2<f32>(1e-5)), sh.xz); let warm = smoothstep(-0.55, 0.85, side);
  var col = clear;
  // a handful of first stars, hardly visible
  { let sp = d * 210.0; let c = floor(sp); let h = hash3(c); if (h.x > 0.99955 && d.y > 0.45) { let s = length(sp - c - 0.5 - (h - 0.5) * 0.5); col += vec3<f32>(0.16, 0.18, 0.22) * exp(-s * s * 60.0) * h.y * smoothstep(0.45, 0.8, d.y) * (1.0 - warm * 0.6); } }
  let haze = lutSmooth(lut, ls, normalize(vec3<f32>(d.x, max(d.y, 0.03), d.z)));
  // ---- cirrus, 9 km
  { let H = 9.0; let t = R * (-d.y + sqrt(d.y * d.y + 2.0 * H / R)); let p = d.xz * t; let a = 0.42; let r = vec2<f32>(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
    let w = vec2<f32>(gn3(vec3<f32>(r * 0.045, 1.0)), gn3(vec3<f32>(r * 0.045, 9.0))) * 5.0 + vec2<f32>(gn3(vec3<f32>(r * 0.21, 3.0)), gn3(vec3<f32>(r * 0.21, 6.0))) * 2.2 + vec2<f32>(gn3(vec3<f32>(r * 0.7, 3.0)), gn3(vec3<f32>(r * 0.7, 6.0))) * 0.7; let q = r + w;
    let mask = smoothstep(-0.05, 0.34, gn3(vec3<f32>(q * vec2<f32>(0.016, 0.030), 4.2)) + 0.02 + 0.20 * exp(-pow((az + 60.0) / 60.0, 2.0) - pow((el - 38.0) / 16.0, 2.0)));
    let curl = vec2<f32>(gn3(vec3<f32>(q * 0.11, 2.0)), gn3(vec3<f32>(q * 0.11, 5.0))) * 2.2;
    let f1 = fbm3(vec3<f32>((q.x + curl.x) * 0.13, (q.y + curl.y) * 0.42, 3.0), 6); let f2 = fbm3(vec3<f32>((q.x + curl.x * 1.6) * 0.45, (q.y + curl.y * 1.1) * 1.9, 8.0), 6);
    var c = smoothstep(-0.10, 0.62, f1 * 1.25 + f2 * 0.75) * mask; c = c * (1.0 - 0.85 * exp(-pow((az - 24.0) / 16.0, 2.0) - pow((el - 16.0) / 11.0, 2.0)));
    c *= smoothstep(2.0, 9.0, el); let ext = exp(-t * 0.006);
    let lit = mix(vec3<f32>(0.33, 0.26, 0.40), vec3<f32>(1.75, 0.82, 0.56), warm) * mix(0.55, 1.0, smoothstep(60.0, 14.0, el)) * (0.75 + 0.7 * pow(max(mu, 0.0), 6.0));
    col = mix(col, mix(haze, lit + clear * 0.35, ext), clamp(c * 0.50, 0.0, 0.6)); }
  // ---- broken altocumulus / rain cloud remnants, ray-marched slab 3.0 - 3.75 km
  { let h0 = 3.0; let h1 = 3.75; let t0 = R * (-d.y + sqrt(d.y * d.y + 2.0 * h0 / R)); let t1 = min(R * (-d.y + sqrt(d.y * d.y + 2.0 * h1 / R)), t0 + 9.0);
    if (t0 < 90.0) {
      let pm = d * (t0 + t1) * 0.5; let cv = cover(pm.xz, az, el);
      if (cv > -0.42) {
        let N = 44; let dt = (t1 - t0) / f32(N); let j = hash3(vec3<f32>(uv * vec2<f32>(4096.0, 2048.0), 3.0)).x; var T = 1.0; var L = vec3<f32>(0.0);
        let g1 = 0.62; let g2 = -0.15; let hg = 0.65 * (1.0 - g1*g1) / pow(1.0 + g1*g1 - 2.0*g1*mu, 1.5) + 0.35 * (1.0 - g2*g2) / pow(1.0 + g2*g2 - 2.0*g2*mu, 1.5);
        let sunC = mix(vec3<f32>(0.50, 0.22, 0.26), vec3<f32>(4.2, 1.22, 0.42), warm) * smoothstep(75.0, 12.0, el * (1.15 - 0.3 * warm)); let lowRed = smoothstep(18.0, 4.0, el);
        let amb = mix(vec3<f32>(0.125, 0.135, 0.215), clear, 0.30) * vec3<f32>(1.0, 0.92, 1.0);
        let ld = normalize(vec3<f32>(sh.x, -0.05, sh.z));
        for (var i = 0; i < N; i++) { let t = t0 + (f32(i) + j) * dt; let p = d * t; let hh = p.y + t * t / (2.0 * R); let hn = clamp((hh - h0) / (h1 - h0), 0.0, 1.0);
          let ro = dens(p, hn, cv, 5); if (ro > 0.002) { var od = 0.0; var s = 0.09; var lp = p; for (var k = 0; k < 5; k++) { lp += ld * s; let hk = clamp((lp.y + t * t / (2.0 * R) - h0) / (h1 - h0), 0.0, 1.0); od += dens(lp, hk, cv, 2) * s; s *= 1.7; }
            let sg = 6.5; let tau = od * sg; let li = exp(-tau) * hg * 0.5 + exp(-tau * 0.28) * 0.42 + exp(-tau * 0.08) * 0.10; let pow1 = 1.0 - 0.6 * exp(-ro * 5.0);
            let S = sunC * li * pow1 * mix(vec3<f32>(1.0), vec3<f32>(1.05, 0.74, 0.55), lowRed * 0.7) + amb * mix(0.62, 1.05, hn);
            let a = exp(-ro * sg * dt * 1.25); L += T * (1.0 - a) * S; T *= a; if (T < 0.02) { break; } } }
        let ext = exp(-t0 * 0.014); let alpha = (1.0 - T); if (alpha > 0.001) { col = col * T + mix(haze * alpha, L, ext); } } } }
  { let a = degrees(acos(clamp(dot(d, moon), -1.0, 1.0))); col += vec3<f32>(1.0, 0.80, 0.62) * (0.15 * exp(-a / 1.5) + 0.040 * exp(-a / 7.0)); }
  return vec4<f32>(col, 1.0); }`, [W.hash3, W.gn3, W.fbm3, W.lutUV, W.lutSmooth, cover, dens]);

export async function renderSky(renderer, lut) {
  const rt = new THREE.RenderTarget(4096, 2048, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  const m = new THREE.NodeMaterial(); m.fragmentNode = skyFn({ uv: screenUV, lut: texture(lut), ls: sampler(lut), sun: uniform(new THREE.Vector3(...SUN_DIR)), moon: uniform(new THREE.Vector3(...MOON_DIR)) }); m.depthTest = m.depthWrite = false;
  const q = new THREE.QuadMesh(m), old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.setRenderTarget(rt); renderer.autoClear = false;
  const n = 8; rt.scissorTest = true; // strips keep each GPU submission short
  for (let i = 0; i < n; i++) { rt.scissor.set(0, i * 2048 / n, 4096, 2048 / n); q.render(renderer); }
  rt.scissorTest = false; renderer.setRenderTarget(old); renderer.autoClear = ac;
  const t = rt.texture; t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.name = 'env-sky'; m.dispose();
  return t;
}

/** Low-res radiance copy (sky + far scenery) for the path tracer. row 0 = straight down, column u as in three's equirectUV. */
export async function captureSkyData(renderer, sky, farGroup, width = 256, height = 128) {
  const s = new THREE.Scene(); s.background = sky; const parent = farGroup.parent; s.add(farGroup);
  const crt = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), cam = new THREE.CubeCamera(.5, 1500, crt); cam.position.set(0, 1.62, 5); s.add(cam);
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cam.update(renderer, s);
  const rt = new THREE.RenderTarget(width, height, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false });
  const m = new THREE.NodeMaterial(); m.fragmentNode = vec4(cubeTexture(crt.texture, equirectDirection(screenUV)).rgb, 1); m.depthTest = m.depthWrite = false;
  const q = new THREE.QuadMesh(m), old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); q.render(renderer); renderer.setRenderTarget(old); renderer.toneMapping = tm;
  const px = await renderer.readRenderTargetPixelsAsync(rt, 0, 0, width, height), data = new Float32Array(width * height * 4), stride = px.length / height; // rows may be padded
  for (let j = 0; j < height; j++) data.set(px.subarray(j * stride, j * stride + width * 4), j * width * 4);
  s.remove(farGroup); if (parent) parent.add(farGroup); rt.dispose(); crt.dispose(); m.dispose();
  return { width, height, data };
}
