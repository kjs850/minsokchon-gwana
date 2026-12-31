// Shared original surface textures. All UVs are in METRES (see boxGeo / timber in batch.js); wood grain, straw and planks run along V.
// Each function returns fresh params for mat({ ...wood() , ... }); textures themselves are cached.
import * as THREE from 'three/webgpu';
import { dataTexture, tileNoise, heightToNormal, mulberry, makeCanvas } from './tex.js';
const s8 = (v) => Math.max(0, Math.min(255, v)), srgb = (l) => 255 * (l <= .0031308 ? l * 12.92 : 1.055 * Math.pow(Math.max(0, l), 1 / 2.4) - .055);
/** size (px), metres covered [u,v] or number, fn(u,v,i) -> [r,g,b linear, height (texels), roughness] */
export function surface(size, metres, fn, bump = 1) {
  const c = new Uint8Array(size * size * 4), r = new Uint8Array(size * size * 4), h = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const o = fn(x / size, y / size, i); c[i * 4] = srgb(o[0]); c[i * 4 + 1] = srgb(o[1]); c[i * 4 + 2] = srgb(o[2]); c[i * 4 + 3] = 255; h[i] = o[3]; r[i * 4] = r[i * 4 + 1] = r[i * 4 + 2] = s8(o[4] * 255); r[i * 4 + 3] = 255; }
  const map = dataTexture(c, size, size, { srgb: true }), roughnessMap = dataTexture(r, size, size), normalMap = heightToNormal(h, size, bump), [mu, mv] = Array.isArray(metres) ? metres : [metres, metres];
  for (const t of [map, roughnessMap, normalMap]) t.repeat.set(1 / mu, 1 / mv);
  return { map, roughnessMap, normalMap, color: 0xffffff, roughness: 1 };
}
const N = 512; let _n; export const noises = () => (_n ||= { a: tileNoise(N, 4, 7, 11), b: tileNoise(N, 16, 5, 12), c: tileNoise(N, 64, 3, 13), s: tileNoise(N, 128, 2, 14, .6) });
/** noise lookup stretched along v (su, sv = integer repeats) */
const st = (n, u, v, su, sv) => { const x = u * su * N, y = v * sv * N, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, m = N - 1, a = (y0 & m) * N, b = ((y0 + 1) & m) * N, p = x0 & m, q = (x0 + 1) & m; return (n[a + p] * (1 - fx) + n[a + q] * fx) * (1 - fy) + (n[b + p] * (1 - fx) + n[b + q] * fx) * fy; };
const cache = new Map(), once = (k, f) => () => { if (!cache.has(k)) cache.set(k, f()); return { ...cache.get(k) }; };
const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function timberTex(pal, checks, rough) { // 0.5 x 2 m: long grain, late-wood lines, drying checks, knots, weather greying
  const n = noises(), r = mulberry(checks * 100 | 0), K = Array.from({ length: 5 }, () => [r(), r(), .012 + r() * .016]), C = Array.from({ length: 16 }, () => [r(), r(), .10 + r() * .35, .4 + r() * .8]);
  return surface(1024, [.5, 2], (u, v) => {
    let w = 0, knot = 0; for (const [x, y, s] of K) { let dx = u - x, dy = (v - y) * 4; dx -= Math.round(dx); dy -= Math.round(dy / 4) * 4; const d = Math.hypot(dx, dy * .55), g = Math.exp(-d * d / (s * s * 9)); w += dx * g * 2.2; knot = Math.max(knot, 1 - ss(s * .5, s, d)); }
    const lines = st(n.a, u + w, v, 2, 1), g1 = st(n.b, u + w + lines * .05, v, 3, 1) , fine = st(n.c, u + w * .5, v, 2, 1) * .5 + st(n.s, u, v, 2, 1) * .5; const ring = .5 + .5 * Math.sin((u + w + (lines - .5) * .22) * Math.PI * 2 * 15 + g1 * 5), grain = ring * .45 + st(n.s, u, v, 3, 1) * .3 + g1 * .25;
    let ck = 0; for (const [x, y, l, k] of C) { let dy = v - y; dy -= Math.round(dy); const t = Math.abs(dy) / (l * .5); if (t > 1) continue; let dx = u - x - (st(n.a, y, v, 1, 2) - .5) * .06; dx -= Math.round(dx); const W = .0045 * k * (1 - t * t); ck = Math.max(ck, 1 - ss(W * .4, W, Math.abs(dx))); } ck *= checks;
    const age = ss(.3, .72, n.a[((v * N) | 0) * N + ((u * N) | 0)]), t = cl(grain * .75 + fine * .3 - .08); let c = [0, 1, 2].map((k) => mix(mix(pal[0][k], pal[1][k], t), pal[2][k], age * .55)); const d = (1 - ck * .82) * (1 - knot * .45) * (.86 + fine * .28); c = c.map((x) => x * d);
    return [...c, ring * 1.1 + fine * 1.3 - ck * 7 + knot * 1.2, cl(rough + (fine - .5) * .22 + ck * .2 - grain * .05)]; }, .85);
}
export const oldWood = once('wood', () => timberTex([[.055, .034, .021], [.175, .115, .072], [.150, .128, .105]], 1, .72));     // columns, beams: brown pine gone grey
export const darkWood = once('dark', () => timberTex([[.028, .017, .011], [.082, .050, .031], [.066, .052, .042]], .8, .62));   // doors, lattice, rafters seen from below
export const paleWood = once('pale', () => timberTex([[.15, .098, .058], [.34, .235, .145], [.27, .225, .175]], .55, .70));      // newer timber, tools, bench
/** Polished, worn floor boards (maru). */
export const floorWood = once('floor', () => { const f = timberTex([[.06, .034, .018], [.165, .098, .053], [.12, .09, .062]], .5, .40); return f; });

/** Branching drying cracks, tileable: Z x Z values 0..1. */
function cracks(Z, seed, count, w0) {
  const r = mulberry(seed), c = makeCanvas(Z, Z), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, Z, Z); x.lineCap = 'round';
  const run = (X, Y, a, L, w, d) => { while (L > 0) { const s = 4 + r() * 12; a += (r() - .5) * .8; const p = X + Math.cos(a) * s, q = Y + Math.sin(a) * s; x.lineWidth = w * (.55 + r() * .6); x.strokeStyle = `rgba(255,0,0,${.3 + r() * .5})`; for (const ox of [0, -Z, Z]) for (const oy of [0, -Z, Z]) { x.beginPath(); x.moveTo(X + ox, Y + oy); x.lineTo(p + ox, q + oy); x.stroke(); } X = p; Y = q; L -= s; if (d < 2 && r() < .07) run(X, Y, a + (r() < .5 ? 1 : -1) * (.6 + r() * .7), L * .5, w * .75, d + 1); } };
  for (let i = 0; i < count; i++) run(r() * Z, r() * Z, r() * 6.3, 80 + r() * 330, w0, 0); const d = x.getImageData(0, 0, Z, Z).data, o = new Float32Array(Z * Z); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o;
}
export const plaster = once('plaster', () => { const n = noises(), C = cracks(1024, 61, 9, 1.5); return surface(1024, 2.4, (u, v, i) => { // lime wash over clay: trowel sweeps, hairline cracks, water marks, clay showing through
  const a = st(n.a, u, v, 1, 1), b = st(n.b, u, v, 1, 1), f = st(n.s, u, v, 2, 2), tw = st(n.b, u + v * .3, v, 1, 3), run = st(n.b, u, v * .12, 2, 1), cr = C[i]; const clay = ss(.66, .74, a * .6 + b * .45), d = (.90 + (tw - .5) * .18 + (a - .5) * .30) * (1 - ss(.55, .8, run) * .22) * (1 - cr * .5);
  return [mix(.60, .33, clay) * d, mix(.565, .235, clay) * d, mix(.49, .145, clay) * d, tw * 3.2 + f * 1.3 - cr * 3 - clay * 2.5, .90 + f * .08]; }, .6); });
export const clayWall = once('clay', () => { const n = noises(), r = mulberry(8), C = cracks(1024, 83, 12, 1.8), S = Array.from({ length: 900 }, () => [r(), r(), r() * 3.14, .004 + r() * .011, r()]); const G = 24, B = Array.from({ length: G * G }, () => []); for (const s of S) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) B[((Math.floor(s[1] * G) + y + G) % G) * G + (Math.floor(s[0] * G) + x + G) % G].push(s);
  return surface(1024, 1.6, (u, v, i) => { // ochre clay mixed with chopped straw
    const a = st(n.a, u, v, 1, 1), b = st(n.b, u, v, 1, 1), f = st(n.s, u, v, 2, 2); let k = 0; for (const [x, y, an, l, t] of B[((v * G) | 0) * G + ((u * G) | 0)]) { let dx = u - x, dy = v - y; dx -= Math.round(dx); dy -= Math.round(dy); const p = dx * Math.cos(an) + dy * Math.sin(an), q = -dx * Math.sin(an) + dy * Math.cos(an); if (Math.abs(p) < l && Math.abs(q) < .0009) k = Math.max(k, .4 + t * .6); }
    const cr = C[i], d = (.72 + a * .4 + (b - .5) * .25 + (f - .5) * .12) * (1 - cr * .5); return [mix(.36, .47, k) * d, mix(.225, .37, k) * d, mix(.125, .21, k) * d, a * 7 + b * 3 + f * 1.4 + k * 1.2 - cr * 4, .93]; }, .6); });
export const granite = once('granite', () => { const n = noises(), r = mulberry(4); const sp = new Float32Array(N * N); for (let i = 0; i < sp.length; i++) sp[i] = r(); return surface(1024, 1.1, (u, v, i) => { // pale Korean granite, bush-hammered, lichen and damp
  const a = st(n.a, u, v, 1, 1), b = st(n.b, u, v, 1, 1), f = st(n.s, u, v, 1, 1), g = sp[((v * N) | 0) * N + ((u * N) | 0)], q = sp[((v * N / 2) | 0) * N + ((u * N / 2) | 0)]; const bl = g > .90 ? .38 : g < .16 ? 1.22 : 1, li = ss(.62, .72, a * .55 + b * .5), d = (.62 + a * .55 + (f - .5) * .22) * bl * (q > .93 ? .8 : 1); return [mix(.285, .20, li) * d, mix(.272, .215, li) * d, mix(.252, .165, li) * d, a * 6 + b * 5 + f * 2.4 - (g > .9 ? .6 : 0), .80 + f * .12]; }, .7); });
/** Rice-straw thatch / rope / mats: strands along V. */
export const straw = once('straw', () => { const c = makeCanvas(1024, 1024), x = c.getContext('2d', { willReadFrequently: true }), r = mulberry(33), n = noises(); x.fillStyle = '#3b2f1f'; x.fillRect(0, 0, 1024, 1024); const hh = new Float32Array(1024 * 1024);
  for (let i = 0; i < 9500; i++) { const k = i / 9500, X = r() * 1024, Y = r() * 1024, L = 90 + r() * 260, W = 1.6 + r() * 2.6, t = r(), g = r() < .22; const base = g ? [118, 108, 94] : [150 + t * 48, 122 + t * 42, 74 + t * 30], q = .36 + k * .64; const lean = (r() - .5) * 26; for (const oy of [0, -1024]) for (const ox of [0, X > 980 ? -1024 : X < 44 ? 1024 : 0]) { if (oy && Y + L < 1024) continue; x.lineWidth = W; x.strokeStyle = `rgb(${base.map((v) => v * q | 0)})`; x.beginPath(); x.moveTo(X + ox, Y + oy); x.lineTo(X + ox + lean, Y + oy + L); x.stroke(); x.lineWidth = W * .35; x.strokeStyle = `rgba(255,238,200,${.10 + q * .16})`; x.beginPath(); x.moveTo(X + ox - W * .22, Y + oy); x.lineTo(X + ox + lean - W * .22, Y + oy + L); x.stroke(); } }
  const d = x.getImageData(0, 0, 1024, 1024).data; const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return surface(1024, 1.0, (u, v, i) => { const a = st(n.a, u, v, 1, 1), k = i * 4, m = .74 + a * .5; return [lin(d[k]) * m, lin(d[k + 1]) * m, lin(d[k + 2]) * m, d[k + 1] / 255 * 9, .92]; }, .8); });
/** Fired grey roof tile clay (giwa). */
export const giwa = once('giwa', () => { const n = noises(); return surface(512, .9, (u, v) => { const a = st(n.a, u, v, 1, 1), b = st(n.b, u, v, 1, 1), f = st(n.s, u, v, 1, 1), li = ss(.64, .76, a * .5 + b * .55), sil = ss(.5, .8, st(n.a, v, u, 1, 1)); const d = .72 + a * .5 + (f - .5) * .3; return [mix(.088, .135, li) * d + sil * .018, mix(.092, .150, li) * d + sil * .02, mix(.098, .105, li) * d + sil * .024, a * 3 + f * 2.2 + li * 1.4, .66 + f * .16 + li * .15 - sil * .1]; }, .5); });
/** Backlit door paper (use as emissiveMap and map): fibres, yellowing, a patched tear or two. seed varies the sheet; lamp = [u,v] of the light behind it, 0..1 across the sheet. */
export function hanji(seed = 1, lamp = [.5, .35], falloff = 1.25) {
  const c = makeCanvas(256, 512), x = c.getContext('2d', { willReadFrequently: true }), r = mulberry(seed * 77), n = noises(); const im = x.createImageData(256, 512), ox = (r() * N) | 0, oy = (r() * N) | 0;
  for (let y = 0; y < 512; y++) for (let X = 0; X < 256; X++) { const u = X / 256, v = 1 - y / 512, d = Math.hypot((u - lamp[0]) * .9, (v - lamp[1]) * 1.5), g = mix(.30, 1, Math.exp(-d * d * falloff * 1.9)), i = ((y + oy) % N) * N + (X + ox) % N, f = .90 + n.a[i] * .12 + (n.s[i] - .5) * .10, yl = ss(.45, .8, n.b[i] * .5 + n.a[i] * .5) * .16 + (1 - g) * .22; const q = (y * 256 + X) * 4, e = srgb(g * f); im.data[q] = e; im.data[q + 1] = e * (1 - yl * .35); im.data[q + 2] = e * (1 - yl); im.data[q + 3] = 255; }
  x.putImageData(im, 0, 0); for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(${r() < .5 ? '60,34,12' : '255,236,200'},${.05 + r() * .09})`; x.lineWidth = .6; const X = r() * 256, Y = r() * 512, a = r() * 6.3; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * 9, Y + Math.sin(a) * 9, X + Math.cos(a + .8) * 20, Y + Math.sin(a + .8) * 20); x.stroke(); }
  for (let i = 0, k = r() * 2.4 | 0; i < k; i++) { const X = r() * 200, Y = 120 + r() * 340, w = 20 + r() * 34, h = 18 + r() * 34; x.save(); x.translate(X + w / 2, Y + h / 2); x.rotate((r() - .5) * .2); x.fillStyle = 'rgba(70,40,14,.26)'; x.fillRect(-w / 2, -h / 2, w, h); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
