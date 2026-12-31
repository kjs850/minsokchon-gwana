// Helpers to author original textures (canvas 2D or raw arrays).
import * as THREE from 'three/webgpu';

export const BRUSH_FONT = '"Nanum Myeongjo","AppleMyungjo","Batang","Songti SC","Noto Serif CJK KR",serif';
export const LATIN_FONT = '"Helvetica Neue","Avenir Next",Arial,sans-serif';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Canvas -> texture. srgb=true for colour, false for roughness/normal/etc. */
export function canvasTexture(canvas, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}
/** draw(ctx,w,h) -> texture */
export function drawTexture(w, h, draw, opts) { const c = makeCanvas(w, h); draw(c.getContext('2d', { willReadFrequently: true }), w, h); return canvasTexture(c, opts); }

/** Tileable value-noise fBm in [0,1]. period = lattice cells over the texture. */
export function tileNoise(size, period, octaves = 5, seed = 1, gain = 0.5) {
  const out = new Float32Array(size * size); let amp = 1, tot = 0, p = period;
  for (let o = 0; o < octaves && p <= size; o++, p *= 2, amp *= gain) {
    const r = mulberry(seed + o * 101), g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r();
    tot += amp;
    for (let y = 0; y < size; y++) { const fy = y / size * p, y0 = fy | 0, y1 = (y0 + 1) % p; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) { const fx = x / size * p, x0 = fx | 0, x1 = (x0 + 1) % p; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * p + x0], b = g[y0 * p + x1], c = g[y1 * p + x0], d = g[y1 * p + x1];
        out[y * size + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty); } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
/** Height field (Float32Array size*size) -> tangent-space normal map (tileable). strength in texels. */
export function heightToNormal(h, size, strength = 2) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const xm = (x - 1 + size) % size, xp = (x + 1) % size, ym = (y - 1 + size) % size, yp = (y + 1) % size;
    let nx = (h[y * size + xm] - h[y * size + xp]) * strength, ny = (h[ym * size + x] - h[yp * size + x]) * strength, nz = 1;
    const l = 1 / Math.hypot(nx, ny, nz); const i = (y * size + x) * 4;
    d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (nz * l * .5 + .5) * 255; d[i + 3] = 255;
  }
  return dataTexture(d, size, size, { srgb: false, repeat: true });
}
export function dataTexture(data, w, h, { srgb = false, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

/** Average linear RGB of a texture image (used by the GI path tracer). */
const _avg = new WeakMap();
export function averageColor(tex) {
  if (!tex || !tex.image) return [1, 1, 1];
  if (_avg.has(tex)) return _avg.get(tex);
  let px; const img = tex.image;
  if (img.data && img.width) { px = img.data; }
  else { const c = makeCanvas(32, 32), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 32, 32); px = x.getImageData(0, 0, 32, 32).data; }
  const lin = tex.colorSpace === THREE.SRGBColorSpace ? (v) => (v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)) : (v) => v;
  let r = 0, g = 0, b = 0, n = 0; const step = Math.max(1, (px.length / 4 / 4096) | 0) * 4;
  for (let i = 0; i < px.length; i += step) { const a = px[i + 3] / 255; r += lin(px[i] / 255) * a; g += lin(px[i + 1] / 255) * a; b += lin(px[i + 2] / 255) * a; n += 1; }
  const o = [r / n, g / n, b / n]; _avg.set(tex, o); return o;
}
