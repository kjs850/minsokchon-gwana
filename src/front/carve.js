// Carved timber of the gate: one atlas with real relief (height -> normal, dirt in the grooves, worn crests) and the matching outlines.
// Every motif is drawn once in metres; the geometry uses the same outline, so carving and silhouette always fit.
import * as THREE from 'three/webgpu';
import { mat } from '../core/materials.js';
import { oldWood } from '../core/surf.js';
import { dataTexture, makeCanvas, mulberry } from '../core/tex.js';

const S = 860, AW = 2048, AH = 1024;                                                // atlas: pixels per metre, size
/** Regions in the atlas: x, y (metres, from the top left), w, h, grain 'x' | 'y'. */
const R = {
  frieze: { x: .01, y: .01, w: 1.72, h: .20, grain: 'x' }, leg: { x: .01, y: .23, w: 1.16, h: .20, grain: 'x' }, post: { x: 1.19, y: .23, w: 1.00, h: .22, grain: 'x' },
  cap: { x: .01, y: .47, w: .84, h: .56, grain: 'y' }, arm: { x: .88, y: .47, w: .74, h: .44, grain: 'x' }, lotus: { x: 1.76, y: .01, w: .28, h: .16, grain: 'x' }, plain: { x: 1.66, y: .47, w: .68, h: .68, grain: 'y' }, nose: { x: .88, y: .93, w: .74, h: .24, grain: 'x' }, slab: { x: 2.06, y: .01, w: .30, h: .20, grain: 'x' },
};
const lerp = (a, b, t) => a + (b - a) * t;

/** Scalloped edge: cusp points joined by arcs that bulge to the right of the walking direction (b > 0) by the given share of the chord. */
export function scallop(P, b = .28, n = 6) {
  const o = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1, k = b] = P[i + 1], dx = x1 - x0, dy = y1 - y0; if (Math.abs(k) < 1e-3) { o.push([x1, y1]); continue; } for (let j = 1; j <= n; j++) { const t = j / n, s = Math.sin(t * Math.PI) * k; o.push([x0 + dx * t + dy * s, y0 + dy * t - dx * s]); } } return o;
}
const mirrorX = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
/** Outlines, counter-clockwise, in metres. */
export const OUT = {
  // capital on the pillar: cloud scrolls stepping outwards; a from the middle, b from the pillar top
  cap: mirrorX([...scallop([[.150, 0], [.172, .035, .1], [.232, .100, .42], [.292, .190, .40], [.338, .300, .36], [.368, .410, .30], [.375, .490, .1]], .4, 7)]),
  // bracket arm at the column heads: a = outwards from the column, b up
  arm: scallop([[0, 0], [.13, .000, .10], [.235, .055, .42], [.345, .110, .38], [.470, .125, .34], [.560, .205, .30], [.585, .300, .34], [.520, .262, -.20], [.440, .285, -.25], [.400, .360, .1], [0, .360, 0]], .3, 6),
  nose: scallop([[0, 0], [.20, 0, 0], [.32, .045, .35], [.42, .13, .30], [.40, .20, .1], [0, .20, 0]], .3, 6),
  // balustrade post seen from the side: a = height, b = outwards. S-curve with curled swellings, foot drop at a = 0
  post: [...scallop([[0, .012], [.022, .046, -.30], [.095, .042, -.34], [.175, .052, -.32], [.260, .046, -.30], [.350, .066, -.28], [.440, .060, -.26], [.530, .088, -.24], [.620, .112, -.16], [.710, .150, -.18], [.785, .158, -.22], [.802, .146, -.3]], .3, 6), ...scallop([[.802, .086], [.730, .098, .06], [.650, .066, .05], [.560, .026, .05], [.500, 0, .03], [.030, 0, 0], [0, .012, -.2]], .1, 4)],
  // lotus leaf under the hand rail, seen from the front: a sideways, b up
  lotus: mirrorX([[.024, 0], ...scallop([[.030, .012], [.070, .030, -.25], [.100, .044, .3], [.104, .070, .35], [.070, .078, .30], [.030, .072, .2]], .3, 5)]),
};
/** lower edge of the frieze: distance of the cusp line from the top, a = metres from the middle of the bay */
export const friezePts = (L) => { const n = Math.max(3, Math.round(L / .165)), P = [[0, -.128]]; for (let i = 1; i <= n; i++) P.push([L * i / n, i === n ? -.155 : -.128, -.20]); return [...scallop(P, -.2, 5)]; };
export const LEG = 1.10; // length of the carved boards at the columns
const legEdge = () => scallop([[0, .188], [.14, .165, -.16], [.30, .142, -.16], [.42, .166, -.22], [.58, .138, -.16], [.74, .128, -.16], [.86, .150, -.24], [.99, .112, -.18], [LEG, .030, -.30]], .2, 6);
OUT.leg = (() => { const e = legEdge(); return [[0, 0], [LEG, 0], ...e.slice().reverse()]; })();                    // a = down from the frieze, b = away from the column

// ------------------------------------------------------------------ relief
function relief() {
  const c = makeCanvas(AW, AH), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, AW, AH); x.lineCap = x.lineJoin = 'round';
  const g = (v) => { v = Math.max(0, Math.min(255, v * 255 | 0)); return `rgb(${v},${v},${v})`; };
  const line = (P, w, hi, lo = .38) => { const n = Math.max(3, Math.min(9, (w * S / 2.2) | 0)); x.globalCompositeOperation = 'lighten'; for (let k = 0; k <= n; k++) { const t = k / n; x.lineWidth = Math.max(.8, w * S * (1 - t * .92)); x.strokeStyle = g(lo + (hi - lo) * Math.sqrt(1 - (1 - t) * (1 - t))); x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S))); x.stroke(); } x.globalCompositeOperation = 'source-over'; };
  const cut = (P, w, d = .16) => { x.globalCompositeOperation = 'darken'; for (let k = 0; k <= 4; k++) { const t = k / 4; x.lineWidth = Math.max(.8, w * S * (1 - t * .8)); x.strokeStyle = g(.58 - (.58 - d) * t); x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S))); x.stroke(); } x.globalCompositeOperation = 'source-over'; };
  const taper = (P, w0, w1, hi, lo = .38) => { const n = P.length; for (let i = 0; i < n - 1; i++) line([P[i], P[i + 1]], lerp(w0, w1, i / (n - 1)), hi, lo); };
  const spiral = (cx, cy, r, turns = 1.6, a0 = 0, dir = 1) => Array.from({ length: 40 }, (_, i) => { const t = i / 39, q = r * Math.pow(1 - t, .85) + r * .06, a = a0 + dir * turns * 6.2832 * t; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
  const bez = (p, q, s, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * p[0] + 2 * u * t * q[0] + t * t * s[0], u * u * p[1] + 2 * u * t * q[1] + t * t * s[1]]; });
  const fill = (P, v) => { x.fillStyle = g(v); x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S))); x.closePath(); x.fill(); };
  for (const r of Object.values(R)) { x.fillStyle = g(.5); x.fillRect((r.x - .006) * S, (r.y - .006) * S, (r.w + .012) * S, (r.h + .012) * S); }
  const rim = (P, w = .010) => { x.globalCompositeOperation = 'lighten'; line([...P, P[0]], w * 2.6, .74, .5); cut(P.map((p) => p), .0001, .5); };
  { // running scroll: a wavy stem with a curled leaf in every bend
    const r = R.frieze, w = .22, o = (a, b) => [r.x + a, r.y + b]; fill([o(0, 0), o(r.w, 0), o(r.w, r.h), o(0, r.h)], .30); line([o(-.02, .012), o(r.w + .02, .012)], .024, .72, .30); const stem = Array.from({ length: 120 }, (_, i) => { const a = i / 119 * r.w; return o(a, .078 + Math.sin(a / w * Math.PI) * .026); }); line(stem, .017, .85, .30);
    for (let i = 0; i < r.w / w; i++) { const up = i % 2 ? -1 : 1, cx = (i + .5) * w; line(spiral(...o(cx, .078 - up * .010), .040, 1.5, up > 0 ? 2.6 : -2.6, up), .015, .95, .30); for (const [q, l, h] of [[-.07, .05, .8], [.06, .06, .9], [.02, .045, .7]]) taper(bez(o(cx + q, .078 + up * .022), o(cx + q + .03, .078 + up * .055), o(cx + q + l, .078 + up * .040)), .024, .006, h, .30); }
  }
  { // boards at the columns: the same scroll hanging down, leaves growing out of each cusp
    const r = R.leg, o = (a, b) => [r.x + a, r.y + b]; fill([o(0, 0), o(r.w, 0), o(r.w, r.h), o(0, r.h)], .30); line([o(-.02, .010), o(r.w, .010)], .020, .72, .30); const e = legEdge().map(([a, b]) => o(a, b - .008)); line(e, .015, .86, .30);
    for (const [a, w, d] of [[.07, .042, 1], [.22, .036, -1], [.36, .034, 1], [.50, .036, 1], [.66, .030, -1], [.80, .028, 1], [.93, .026, 1]]) { line(spiral(...o(a, .072), w, 1.6, d > 0 ? 0 : 3, d), .013, .95, .30); taper(bez(o(a + .03, .05), o(a + .08, .03), o(a + .10, .065)), .020, .005, .8, .30); taper(bez(o(a - .03, .10), o(a + .02, .13), o(a + .07, .105)), .018, .005, .8, .30); }
  }
  { // capital: a big scroll in every step, lotus bud over the pillar
    const r = R.cap, o = (a, b) => [r.x + r.w / 2 + a, r.y + r.h - .03 - b], P = OUT.cap.map(([a, b]) => o(a, b)); fill([o(-.42, -.03), o(.42, -.03), o(.42, .53), o(-.42, .53)], .30); fill(P, .52); line([...P, P[0]], .020, .84, .52);
    for (const s of [-1, 1]) { for (const [a, b, q, t] of [[.300, .385, .050, 1.7], [.262, .272, .052, 1.7], [.206, .165, .046, 1.6], [.142, .080, .034, 1.4]]) { x.globalCompositeOperation = 'source-over'; cut(spiral(...o(s * a, b), q, t, s > 0 ? -.6 : 3.74, s > 0 ? -1 : 1), .017, .10); line(spiral(...o(s * a, b), q * .80, t * .92, s > 0 ? -.2 : 3.34, s > 0 ? -1 : 1), .013, .98, .52); }
      cut(bez(o(s * .20, .47), o(s * .13, .36), o(s * .115, .26)), .014, .12); cut(bez(o(s * .14, .47), o(s * .085, .33), o(s * .075, .20)), .012, .14); }
    for (const [a, w] of [[0, .070], [-.052, .05], [.052, .05]]) { const T = bez(o(a * .4, .005), o(a * 1.7, .07), o(a * 1.1, .150)); taper(T, w, .010, .92, .52); } cut(bez(o(-.09, .16), o(0, .205), o(.09, .16)), .012, .14); for (const y of [.235, .262, .289]) cut(bez(o(-.062, y), o(0, y - .02), o(.062, y)), .010, .2);
  }
  { // bracket arm: tongue with a long volute
    const r = R.arm, o = (a, b) => [r.x + .03 + a, r.y + r.h - .03 - b], P = OUT.arm.map(([a, b]) => o(a, b)); fill([o(-.03, -.03), o(.71, -.03), o(.71, .41), o(-.03, .41)], .30); fill(P, .52); line([...P, P[0]], .020, .86, .52);
    for (const [a, b, q, d] of [[.16, .100, .052, 1], [.285, .170, .052, 1], [.415, .205, .048, 1], [.10, .245, .058, -1], [.255, .295, .040, -1]]) { cut(spiral(...o(a, b), q, 1.7, d > 0 ? 1.2 : -1, d), .016, .10); line(spiral(...o(a, b), q * .78, 1.5, d > 0 ? 1.5 : -.7, d), .013, .98, .52); } taper(bez(o(.47, .16), o(.56, .20), o(.565, .285)), .036, .010, .95, .52); cut(bez(o(.02, .33), o(.2, .36), o(.38, .33)), .010, .2);
  }
  { const r = R.nose, o = (a, b) => [r.x + .03 + a, r.y + r.h - .02 - b], P = OUT.nose.map(([a, b]) => o(a, b)); fill([o(-.03, -.02), o(.71, -.02), o(.71, .22), o(-.03, .22)], .30); fill(P, .52); line([...P, P[0]], .016, .82, .52); for (const [a, b, q] of [[.33, .115, .042], [.21, .10, .040], [.09, .10, .036]]) { cut(spiral(...o(a, b), q, 1.6, 0, 1), .014, .12); line(spiral(...o(a, b), q * .78, 1.4, .3, 1), .011, .95, .52); } }
  { // balustrade post, seen from the side
    const r = R.post, o = (a, b) => [r.x + .10 + a, r.y + .19 - b], P = OUT.post.map(([a, b]) => o(a, b)); fill([o(-.1, -.03), o(.90, -.03), o(.90, .19), o(-.1, .19)], .30); fill(P, .52); line([...P, P[0]], .013, .84, .52);
    for (const [a, b, q, d] of [[.060, .036, .022, 1], [.135, .034, .024, -1], [.210, .036, .023, 1], [.292, .044, .027, -1], [.380, .044, .027, 1], [.470, .052, .030, -1], [.565, .066, .032, 1], [.655, .100, .033, -1], [.745, .130, .026, 1]]) { cut(spiral(...o(a, b), q, 1.5, 1, d), .010, .10); line(spiral(...o(a, b), q * .74, 1.35, 1.3, d), .009, .98, .52); }
  }
  { const r = R.lotus, o = (a, b) => [r.x + r.w / 2 + a, r.y + r.h - .03 - b], P = OUT.lotus.map(([a, b]) => o(a, b)); fill([o(-.14, -.03), o(.14, -.03), o(.14, .13), o(-.14, .13)], .30); fill(P, .5); line([...P, P[0]], .012, .82, .5); for (const a of [-.062, -.034, 0, .034, .062]) { taper(bez(o(a * .25, .004), o(a * .8, .030), o(a * 1.15, .066)), .010, .020, .96, .5); } for (const s of [-1, 1]) line(spiral(...o(s * .084, .058), .015, 1.2, 0, s), .008, .98, .5); }
  x.filter = 'none'; const d = x.getImageData(0, 0, AW, AH).data, H = new Float32Array(AW * AH); for (let i = 0; i < H.length; i++) H[i] = d[i * 4] / 255; return H;
}
const blur = (H, r) => { const A = new Float32Array(H.length), B = new Float32Array(H.length), n = 2 * r + 1; for (let y = 0; y < AH; y++) { let s = 0; for (let k = -r; k <= r; k++) s += H[y * AW + Math.max(0, Math.min(AW - 1, k))]; for (let x = 0; x < AW; x++) { A[y * AW + x] = s / n; s += H[y * AW + Math.min(AW - 1, x + r + 1)] - H[y * AW + Math.max(0, x - r)]; } } for (let x = 0; x < AW; x++) { let s = 0; for (let k = -r; k <= r; k++) s += A[Math.max(0, Math.min(AH - 1, k)) * AW + x]; for (let y = 0; y < AH; y++) { B[y * AW + x] = s / n; s += A[Math.min(AH - 1, y + r + 1) * AW + x] - A[Math.max(0, y - r) * AW + x]; } } return B; };

let _mat; /** material of all carved pieces (atlas UV) */
export function carvedMat() {
  if (_mat) return _mat; const H0 = relief(), H = blur(H0, 1), wide = blur(H0, 9), W = oldWood().map.image, WN = W.width, col = new Uint8Array(AW * AH * 4), nor = new Uint8Array(AW * AH * 4), rou = new Uint8Array(AW * AH * 4), gr = new Uint8Array(AW * AH); // 1 = grain along x
  for (const r of Object.values(R)) if (r.grain === 'x') for (let y = Math.max(0, (r.y - .008) * S | 0); y < Math.min(AH, (r.y + r.h + .008) * S); y++) gr.fill(1, y * AW + Math.max(0, (r.x - .008) * S | 0), y * AW + Math.min(AW, (r.x + r.w + .008) * S | 0));
  const wood = new Float32Array(AW * AH), r = mulberry(7), px = WN / .5 / S, py = WN / 2 / S; const idx = (i, X, Y) => { const u = gr[i] ? Y : X, v = gr[i] ? X : Y; return ((((v * py) | 0) % WN) * WN + (((u * px) | 0) % WN)) * 4; };
  for (let y = 0, i = 0; y < AH; y++) for (let x = 0; x < AW; x++, i++) { const k = idx(i, x, y), h = H[i], c = Math.max(-1, Math.min(1, (h - wide[i]) * 3.4)), t = c < 0 ? 1 + c * .46 : 1 + c * .16, w = c > 0 ? c * 5 : 0; wood[i] = W.data[k + 1] / 255; col[i * 4] = Math.min(255, W.data[k] * t * 1.02 + w); col[i * 4 + 1] = Math.min(255, W.data[k + 1] * t * 1.02 + w * .92); col[i * 4 + 2] = Math.min(255, W.data[k + 2] * t * 1.02 + w * .80); col[i * 4 + 3] = 255; const q = 178 + (c < 0 ? 40 * -c : -26 * c) + (r() - .5) * 14; rou[i * 4] = rou[i * 4 + 1] = rou[i * 4 + 2] = Math.max(90, Math.min(250, q)); rou[i * 4 + 3] = 255; }
  for (let y = 0, i = 0; y < AH; y++) for (let x = 0; x < AW; x++, i++) { const a = x ? i - 1 : i, b = x < AW - 1 ? i + 1 : i, c = y ? i - AW : i, d = y < AH - 1 ? i + AW : i; const k = 8.5, f = 2.4; let nx = (H[a] - H[b]) * k + (wood[a] - wood[b]) * f, ny = -((H[c] - H[d]) * k + (wood[c] - wood[d]) * f); const l = 1 / Math.hypot(nx, ny, 1); nor[i * 4] = (nx * l * .5 + .5) * 255; nor[i * 4 + 1] = (ny * l * .5 + .5) * 255; nor[i * 4 + 2] = (l * .5 + .5) * 255; nor[i * 4 + 3] = 255; }
  const o = { repeat: false }, flip = (a) => { const b = new Uint8Array(a.length), n = AW * 4; for (let y = 0; y < AH; y++) b.set(a.subarray(y * n, y * n + n), (AH - 1 - y) * n); return b; }; // row 0 of a data texture is v = 0
  return (_mat = mat({ name: 'carved-wood', map: dataTexture(flip(col), AW, AH, { srgb: true, ...o }), normalMap: dataTexture(flip(nor), AW, AH, o), roughnessMap: dataTexture(flip(rou), AW, AH, o), roughness: 1, color: 0xffffff, vertexColors: true }));
}
const UV = (r, a, b) => [(r.x + a) * S / AW, 1 - (r.y + b) * S / AH];
const MAP = { // outline coordinates -> atlas
  cap: (a, b) => UV(R.cap, R.cap.w / 2 + a, R.cap.h - .03 - b), arm: (a, b) => UV(R.arm, .03 + a, R.arm.h - .03 - b), nose: (a, b) => UV(R.nose, .03 + a, R.nose.h - .02 - b), post: (a, b) => UV(R.post, .10 + a, .19 - b), lotus: (a, b) => UV(R.lotus, R.lotus.w / 2 + a, R.lotus.h - .03 - b), leg: (a, b) => UV(R.leg, a, b), frieze: (a, b) => UV(R.frieze, a, -b), plain: (a, b) => UV(R.plain, .02 + (((a % .64) + .64) % .64), .02 + (((b % .64) + .64) % .64)),
};

/**
 * Carved board: outline [[a,b],..] (counter-clockwise) in the local XY plane, thickness t along Z (centred), bevelled rim.
 * kind = motif on both faces. scale: [sa, sb] stretches the motif together with the outline.
 */
export function carved(kind, { t = .06, r = .006, pts = OUT[kind], scale = [1, 1], back = true, seed = 1 } = {}) {
  let P = pts.map(([a, b]) => [a, b]); { let A = 0; P.forEach(([x, y], i) => { const [u, v] = P[(i + 1) % P.length]; A += x * v - u * y; }); if (A < 0) P.reverse(); } P = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
  const n = P.length, E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }), [sa, sb] = scale; const N = P.map((_, i) => { const a = E[(i + n - 1) % n], b = E[i], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l, a[0] * b[0] + a[1] * b[1]]; });
  const In = P.map((p, i) => [p[0] - N[i][0] * r, p[1] - N[i][1] * r]), pos = [], nor = [], uv = [], f = MAP[kind], z = t / 2, w = z - r; const put = (x, y, zz, nn, u) => { pos.push(x * sa, y * sb, zz); nor.push(...nn); uv.push(...u); };
  const T = THREE.ShapeUtils.triangulateShape(In.map((p) => new THREE.Vector2(...p)), []); for (const s of back ? [1, -1] : [1]) for (const [a, b, c] of T) for (const k of s > 0 ? [a, b, c] : [a, c, b]) put(In[k][0], In[k][1], s * z, [0, 0, s], f(...In[k]));
  let L = seed * .137; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), na = N[i][2] > .55 ? N[i] : E[i], nb = N[j][2] > .55 ? N[j] : E[i], g = MAP.plain, q = [[P[i], -w, na, 0], [P[j], -w, nb, l], [P[j], w, nb, l], [P[i], w, na, 0]]; const o = Math.floor(L / .5) * .5; for (const k of [0, 1, 2, 0, 2, 3]) { const [p, zz, m, d] = q[k]; put(p[0], p[1], zz, [m[0], m[1], 0], g(zz + .1 + (seed % 3) * .14, L - o + d)); }
    for (const s of back ? [1, -1] : [1]) { const c = [[P[i], s * w, na], [P[j], s * w, nb], [In[j], s * z, nb], [In[i], s * z, na]]; for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const [p, zz, m] = c[k]; put(p[0], p[1], zz, [m[0] * .707, m[1] * .707, s * .707], f(p[0], p[1])); } } L += l; if (L > 40) L = 0; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return G;
}
