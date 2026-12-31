// Tiles for the ground, all drawn in code. Packed as r,g = surface normal xz (z = +v), b = height, a = extra. Metres per tile in TILE.
import { mulberry, tileNoise, dataTexture, makeCanvas } from '../core/tex.js';
export const TILE = { earth: 1.5, foot: 4.8, sweep: 3.6, ice: 1.3 };
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** height + extra channel -> packed texture; k = slope gain (texels) */
function pack(h, extra, N, k) {
  const d = new Uint8Array(N * N * 4), M = N - 1;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const nx = (h[y * N + ((x - 1) & M)] - h[y * N + ((x + 1) & M)]) * k, nz = (h[((y - 1) & M) * N + x] - h[((y + 1) & M) * N + x]) * k, l = 1 / Math.hypot(nx, 1, nz), o = i * 4;
    d[o] = (nx * l * .5 + .5) * 255; d[o + 1] = (nz * l * .5 + .5) * 255; d[o + 2] = cl(h[i]) * 255; d[o + 3] = cl(extra[i]) * 255;
  }
  return dataTexture(d, N, N);
}

/** Masato: decomposed granite, rolled and trodden hard. Quartz and feldspar grit, a little fine gravel, faint cracks. a = brightness (.5 = mean) */
export function earthTexture(N = 1024) {
  const r = mulberry(5), h = new Float32Array(N * N), alb = new Float32Array(N * N), fine = tileNoise(N, 170, 3, 9), mid = tileNoise(N, 30, 4, 29), broad = tileNoise(N, 6, 5, 19);
  for (let i = 0; i < h.length; i++) { h[i] = .16 + fine[i] * .20 + mid[i] * .26 + broad[i] * .22; alb[i] = .47 + (fine[i] - .5) * .42 + (mid[i] - .5) * .34 + (broad[i] - .5) * .16; }
  for (let s = 0; s < 26000; s++) {
    const k = r(), rad = .75 + k ** 9 * 5.2, cx = r() * N, cy = r() * N, top = (.035 + r() * .055) * Math.min(2.6, rad * .55), t = r(), c = t < .13 ? .78 + r() * .34 : t < .22 ? .16 + r() * .12 : t < .34 ? .62 + r() * .12 : .40 + r() * .24;
    const an = r() * 3.14, ca = Math.cos(an), sa = Math.sin(an), sq = .6 + r() * .4, R = Math.ceil(rad), base = h[((cy | 0) % N) * N + ((cx | 0) % N)];
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const X = (x * ca + y * sa) / rad, Y = (-x * sa + y * ca) / (rad * sq), d = X * X + Y * Y; if (d > 1) continue; const i = ((cy + y + N | 0) % N) * N + ((cx + x + N | 0) % N), q = base + top * Math.sqrt(1 - d); if (q > h[i]) { h[i] = q; alb[i] = c; } }
  }
  return pack(h, alb, N, 3.2);
}

/** Snow trodden by many shoes: overlapping prints with different soles, squeezed-up rims, crumbs. b = height (1 = untouched), a = dirt carried in */
export function footTexture(N = 1024) {
  const r = mulberry(23), h = new Float32Array(N * N), dirt = new Float32Array(N * N), px = TILE.foot / N, a = tileNoise(N, 10, 5, 81), b = tileNoise(N, 90, 3, 82), M = N - 1;
  for (let i = 0; i < h.length; i++) h[i] = .80 + (a[i] - .5) * .30 + (b[i] - .5) * .10;
  const print = (cx, cz, an, L, W, sole, lvl, dk) => {
    const c = Math.cos(an), s = Math.sin(an), R = Math.ceil((L * .5 + .04) / px); const i0 = Math.round(cx / px), j0 = Math.round(cz / px);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const x = i * px, z = j * px, u = (x * c + z * s) / L, v = (-x * s + z * c) / W; if (Math.abs(u) > .62 || Math.abs(v) > .85) continue;
      const w = u > .06 ? 1.0 : u > -.12 ? .80 + (u + .12) * 1.1 : .86, e = Math.hypot(Math.max(0, Math.abs(u) - .5 + W / L * .5) / (W / L * .5) , v / (w * .5)); if (e > 1.35) continue; const o = ((j0 + j) & M) * N + ((i0 + i) & M);
      if (e < 1) { const p = sole === 0 ? ss(.35, .5, Math.abs(((u * 11 + Math.abs(v) * 2.2) % 1 + 1) % 1 - .5) * 2) : sole === 1 ? ss(.3, .55, Math.abs(((u * 17) % 1 + 1) % 1 - .5) * 2) : sole === 2 ? ss(.30, .20, Math.hypot(((u * 8) % 1 + 1) % 1 - .5, ((v * 3) % 1 + 1) % 1 - .5)) : .4; const heel = u < -.16 ? -.05 : 0; const t = lvl + heel + p * .085 * (Math.abs(u + .10) < .05 ? .2 : 1) + (b[o] - .5) * .12, k = ss(1, .86, e); h[o] = h[o] * (1 - k) + Math.min(t, h[o] + .1) * k; dirt[o] = Math.max(dirt[o] * .6, dk * k * (.6 + b[o] * .8)); } else h[o] += ss(1.35, 1.05, e) * .10 * (.4 + b[o]);
    }
  };
  for (let k = 0; k < 120; k++) { // short walks of two to five steps
    let x = r() * TILE.foot, z = r() * TILE.foot; const an = r() * 6.283, st = .58 + r() * .16, child = r() < .16, L = child ? .19 : .255 + r() * .05, W = L * (.35 + r() * .04), n = 2 + (r() * 4 | 0), sole = r() * 4 | 0, dk = r() < .4 ? .35 + r() * .6 : r() * .2; let side = r() < .5 ? 1 : -1;
    for (let q = 0; q < n; q++) { const ox = -Math.sin(an) * .085 * side, oz = Math.cos(an) * .085 * side; print(x + ox, z + oz, an + side * .11 + (r() - .5) * .2, L, W, sole, .26 + r() * .26, dk); x += Math.cos(an) * st * (child ? .7 : 1); z += Math.sin(an) * st * (child ? .7 : 1); side *= -1; }
  }
  return pack(h, dirt, N, 5.2);
}

/** Marks of a bamboo broom: fans of fine curved scratches. b = height, a = snow dust left between the strokes */
export function sweepTexture(N = 1024) {
  const r = mulberry(61), c = makeCanvas(N, N), x = c.getContext('2d', { willReadFrequently: true }), px = N / TILE.sweep; x.fillStyle = '#808080'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
  for (let s = 0; s < 74; s++) {
    const cx = r() * N, cy = r() * N, R = (1.0 + r() * .7) * px, a0 = r() < .75 ? -.5 + (r() - .5) * .9 : r() * 6.28, da = .55 + r() * .6, n = 30 + r() * 16 | 0, wide = (.34 + r() * .22) * px;
    for (let k = 0; k < n; k++) { const q = R + (r() - .5) * wide, e0 = a0 + (r() - .5) * .22, e1 = a0 + da + (r() - .5) * .30, g = r() < .5 ? 70 + r() * 40 : 150 + r() * 80; x.strokeStyle = `rgba(${g},${g},${g},${.25 + r() * .5})`; x.lineWidth = .8 + r() * r() * 4.2; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const X = cx + ox, Y = cy + oy; if (X + R + wide < 0 || X - R - wide > N || Y + R + wide < 0 || Y - R - wide > N) continue; x.beginPath(); x.arc(X, Y, q, e0, e1); x.stroke(); } }
  }
  const d = x.getImageData(0, 0, N, N).data, h = new Float32Array(N * N), m = new Float32Array(N * N), n = tileNoise(N, 40, 4, 63); for (let i = 0; i < h.length; i++) { h[i] = d[i * 4] / 255; m[i] = cl(.5 + (h[i] - .5) * 1.1 + (n[i] - .5) * .9); } return pack(h, m, N, 1.5);
}

export function iceTexture(N = 512) { // r: cracks, g: bubbles and frost, b: plates
  const r = mulberry(44), c = makeCanvas(N, N), x = c.getContext('2d', { willReadFrequently: true }); const n = tileNoise(N, 8, 5, 61), m = tileNoise(N, 48, 3, 62); x.lineCap = 'round';
  for (let i = 0; i < 26; i++) { let X = r() * N, Y = r() * N, a = r() * 6.28; for (let k = 0; k < 24; k++) { const nx = X + Math.cos(a) * 11, ny = Y + Math.sin(a) * 11; x.strokeStyle = `rgba(255,0,0,${.35 + r() * .6})`; x.lineWidth = .6 + r() * 1.2; for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { x.beginPath(); x.moveTo(X + ox, Y + oy); x.lineTo(nx + ox, ny + oy); x.stroke(); } X = nx; Y = ny; a += (r() - .5) * .9; } }
  const d = x.getImageData(0, 0, N, N).data, o = new Uint8Array(N * N * 4); for (let i = 0; i < n.length; i++) { o[i * 4] = d[i * 4] * d[i * 4 + 3] / 255; o[i * 4 + 1] = cl((m[i] - .45) * 3 + (n[i] - .5) * 1.4) * 255; o[i * 4 + 2] = n[i] * 255; o[i * 4 + 3] = 255; } return dataTexture(o, N, N);
}
