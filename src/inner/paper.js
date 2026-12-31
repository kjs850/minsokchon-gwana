// Paper things of the inner quarter in one atlas (one material, one draw call): papers with brush letters on the gate leaves, couplet strips on the
// columns, the white papered backs of the open room doors. Also the carved name board and oiled floor paper.
import * as THREE from 'three/webgpu';
import { mat } from '../core/materials.js';
import { makeCanvas, canvasTexture, dataTexture, mulberry } from '../core/tex.js';
const load = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('inner: missing ' + n)); i.src = import.meta.env.BASE_URL + 'assets/inner/' + n + '.png'; });
const TAU = Math.PI * 2;
/** paper ground: fibres, foxing, water rings, dirt from below */
function sheetOf(x, X, Y, w, h, r, tone, { rings = 3, mud = .3 } = {}) {
  x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = `rgb(${tone})`; x.fillRect(X, Y, w, h);
  for (let i = 0; i < 26; i++) { const a = X + r() * w, b = Y + r() * h, R = (.12 + r() * .45) * w, g = x.createRadialGradient(a, b, 0, a, b, R), c = r() < .6 ? '120,92,52' : '255,250,236'; g.addColorStop(0, `rgba(${c},${.03 + r() * .07})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(X, Y, w, h); }
  for (let i = 0; i < w * h / 700; i++) { x.strokeStyle = r() < .5 ? 'rgba(96,72,42,.10)' : 'rgba(255,255,250,.14)'; x.lineWidth = .7; const a = X + r() * w, b = Y + r() * h, t = r() * TAU; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * 6, b + Math.sin(t) * 6, a + Math.cos(t + .7) * 13, b + Math.sin(t + .7) * 13); x.stroke(); }
  for (let i = 0; i < rings; i++) { const a = X + r() * w, b = Y + r() * h, R = 20 + r() * w * .25, g = x.createRadialGradient(a, b, R * .6, a, b, R); g.addColorStop(0, 'rgba(120,84,40,.04)'); g.addColorStop(.88, 'rgba(120,84,40,.15)'); g.addColorStop(1, 'rgba(120,84,40,0)'); x.fillStyle = g; x.fillRect(a - R, b - R, 2 * R, 2 * R); }
  { const g = x.createLinearGradient(0, Y + h, 0, Y + h * .75); g.addColorStop(0, `rgba(84,62,38,${mud})`); g.addColorStop(1, 'rgba(84,62,38,0)'); x.fillStyle = g; x.fillRect(X, Y, w, h); } x.restore();
}
/** ink mask -> warm black ink on transparent ground */
function inkOf(img, k = .93) { const c = makeCanvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = a[i]; a[i] = 24; a[i + 1] = 21; a[i + 2] = 19; a[i + 3] = v * k; } x.putImageData(d, 0, 0); return c; }

export async function paperSet() {
  const [papers, strips, sign] = await Promise.all(['papers', 'strips', 'sign'].map(load)), r = mulberry(8123);
  // ---- atlas 2048 x 1024: papers 0..1000, strips 1008..1520, leaves 1528..2040
  const W = 2048, H = 1024, c = makeCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#b8ac95'; x.fillRect(0, 0, W, H);
  for (const X of [0, 500]) { sheetOf(x, X, 0, 500, 580, r, [214, 204, 180], { mud: .12 }); x.strokeStyle = 'rgba(110,84,50,.20)'; x.lineWidth = 2; for (const f of [.5]) { x.beginPath(); x.moveTo(X + 500 * f, 0); x.lineTo(X + 500 * f + 3, 580); x.stroke(); } x.beginPath(); x.moveTo(X, 290); x.lineTo(X + 500, 292); x.stroke(); } { const k = inkOf(papers, .97); for (const [a, d] of [[-1.6, 0], [1.6, 0], [0, 1.6], [0, -1.2]]) x.drawImage(k, a, d); }
  for (let i = 0; i < 4; i++) sheetOf(x, 1008 + i * 128, 0, 128, 1024, r, [208, 199, 178], { rings: 0, mud: .2 }); { const k = inkOf(strips, .92); for (const a of [-.7, .7]) x.drawImage(k, 1008 + a, 0); }
  for (let i = 0; i < 2; i++) { const X = 1528 + i * 256; sheetOf(x, X, 0, 256, 1024, r, [226, 222, 211], { mud: .16, rings: 0 }); // the lattice shows faintly through the paper
    for (let k = 1; k < 14; k++) { const a = X + 256 * k / 14 + (r() - .5) * 2; x.fillStyle = `rgba(88,82,74,${.05 + r() * .06})`; x.fillRect(a - 2.5, 26, 5, 972); if (r() < .7) { const y = 300 + r() * 560, h = 60 + r() * 260, g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(120,112,98,0)'); g.addColorStop(.5, 'rgba(112,104,92,.16)'); g.addColorStop(1, 'rgba(120,112,98,0)'); x.fillStyle = g; x.fillRect(a - 2, y, 4, h); } }
    x.fillStyle = 'rgba(92,84,72,.09)'; for (const y of [120, 150, 480, 510, 540, 870, 900]) x.fillRect(X + 8, y + r() * 4, 240, 4); x.fillStyle = 'rgba(100,90,74,.16)'; for (const y of [340 + r() * 30, 690 + r() * 30]) x.fillRect(X, y, 256, 3); x.strokeStyle = 'rgba(70,60,46,.4)'; x.lineWidth = 5; x.strokeRect(X + 2, 2, 252, 1020);
    if (i) { x.fillStyle = 'rgba(40,30,22,.85)'; x.beginPath(); x.moveTo(X + 150, 640); x.lineTo(X + 163, 628); x.lineTo(X + 160, 646); x.lineTo(X + 172, 652); x.lineTo(X + 156, 656); x.closePath(); x.fill(); } }
  const map = canvasTexture(c), M = mat({ name: 'inner-paper', map, roughness: .92, side: THREE.DoubleSide }); M.userData.gi = { albedo: [.63, .59, .50], emissive: [0, 0, 0] };
  const rect = (a, b, w, h) => [(a + 1) / W, 1 - (b + h - 1) / H, (a + w - 1) / W, 1 - (b + 1) / H]; const R = { left: rect(0, 0, 500, 580), right: rect(500, 0, 500, 580), strip: [0, 1, 2, 3].map((i) => rect(1008 + i * 128, 0, 128, 1024)), leaf: [0, 1].map((i) => rect(1528 + i * 256, 0, 256, 1024)) };
  /** plane w x h centred, facing +Z, showing one rectangle of the atlas; curl lifts the lower corners a little */
  const piece = (q, w, h, curl = 0) => { const g = new THREE.PlaneGeometry(w, h, curl ? 4 : 1, curl ? 6 : 1), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const a = u.getX(i), b = u.getY(i); u.setXY(i, q[0] + (q[2] - q[0]) * a, q[1] + (q[3] - q[1]) * b); if (curl) p.setZ(i, curl * (Math.pow(1 - b, 3) * (.3 + Math.abs(a - .5) * 1.4) + .12 * Math.sin(b * 7 + a * 3))); } g.computeVertexNormals(); return g; };

  // ---- name board: dark ground, raised letters in old gilt with a pale chalk line round them
  const SW = 1024, SH = 332, s = makeCanvas(SW, SH), y = s.getContext('2d', { willReadFrequently: true }); y.drawImage(sign, 0, 0); const ink = y.getImageData(0, 0, SW, SH).data; y.filter = 'blur(3px)'; y.drawImage(sign, 0, 0); y.filter = 'none'; const soft = y.getImageData(0, 0, SW, SH).data, col = new Uint8Array(SW * SH * 4), ro = new Uint8Array(SW * SH * 4), ht = new Float32Array(SW * SH), q = mulberry(5);
  const gr = Array.from({ length: SH }, (_, j) => .82 + .22 * Math.sin(j * .19 + 2 * Math.sin(j * .031)) * Math.sin(j * .047)); for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const k = j * SW + i, a = ink[k * 4] / 255, e = soft[k * 4] / 255, n = q(), line = Math.max(0, 1 - Math.abs(e - .42) / .30) * (i > 90 ? 1 : 0), seal = i < 90 ? 1 : 0; const g = gr[j] * (.9 + n * .2), wood = [34 * g, 33 * g, 30 * g], gilt = [158 * (.78 + n * .16), 122 * (.78 + n * .16), 80 * (.76 + n * .16)], pale = [206, 186, 150], sl = [128, 112, 90]; for (let m = 0; m < 3; m++) { let v = wood[m] + ((seal ? sl[m] : gilt[m]) - wood[m]) * a; v += (pale[m] - v) * line * .95; col[(SH - 1 - j) * SW * 4 + i * 4 + m] = v; } col[(SH - 1 - j) * SW * 4 + i * 4 + 3] = 255; const f = ((SH - 1 - j) * SW + i); ht[f] = e * 9 + g * 1.2 + n * .5 - line * 1.2; ro[f * 4] = ro[f * 4 + 1] = ro[f * 4 + 2] = 255 * (.80 - a * .18); ro[f * 4 + 3] = 255; }
  const nr = new Uint8Array(SW * SH * 4); for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const a = ht[j * SW + Math.max(0, i - 1)] - ht[j * SW + Math.min(SW - 1, i + 1)], b = ht[Math.max(0, j - 1) * SW + i] - ht[Math.min(SH - 1, j + 1) * SW + i], l = 1 / Math.hypot(a * .7, b * .7, 1), k = (j * SW + i) * 4; nr[k] = (a * .7 * l * .5 + .5) * 255; nr[k + 1] = (b * .7 * l * .5 + .5) * 255; nr[k + 2] = (l * .5 + .5) * 255; nr[k + 3] = 255; }
  const board = mat({ name: 'inner-sign', map: dataTexture(col, SW, SH, { srgb: true, repeat: false }), normalMap: dataTexture(nr, SW, SH, { repeat: false }), roughnessMap: dataTexture(ro, SW, SH, { repeat: false }), roughness: 1 });
  return { M, R, piece, board };
}

/** Oiled paper floor of a heated room: sheets of 75 x 95 cm glued with narrow laps, amber, darker near the fire end. UV in metres, vertex colours = tint. */
export function ondolMat() {
  const S = 512, c = makeCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true }), r = mulberry(77); x.fillStyle = '#a87a3c'; x.fillRect(0, 0, S, S);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = i * S / 2 + (j ? S / 4 : 0), k = .88 + r() * .2; x.fillStyle = `rgb(${172 * k | 0},${124 * k | 0},${62 * k | 0})`; for (const o of [0, -S]) x.fillRect(X + o, j * S / 2, S / 2, S / 2); }
  for (let i = 0; i < 60; i++) { const a = r() * S, b = r() * S, R = 12 + r() * 90, g = x.createRadialGradient(a, b, 0, a, b, R), t = r() < .6 ? '92,54,18' : '226,178,102'; g.addColorStop(0, `rgba(${t},${.05 + r() * .10})`); g.addColorStop(1, `rgba(${t},0)`); x.fillStyle = g; for (const u of [0, S, -S]) for (const v of [0, S, -S]) { x.save(); x.translate(u, v); x.fillRect(a - R, b - R, 2 * R, 2 * R); x.restore(); } }
  for (let j = 0; j < 2; j++) { x.fillStyle = 'rgba(80,46,14,.42)'; x.fillRect(0, j * S / 2, S, 3); x.fillStyle = 'rgba(80,46,14,.14)'; x.fillRect(0, j * S / 2 + 3, S, 12); for (let i = 0; i < 2; i++) { const X = (i * S / 2 + (j ? S / 4 : 0)) % S; x.fillStyle = 'rgba(80,46,14,.42)'; x.fillRect(X, j * S / 2, 3, S / 2); x.fillStyle = 'rgba(80,46,14,.14)'; x.fillRect(X + 3, j * S / 2, 12, S / 2); } }
  for (let i = 0; i < 900; i++) { x.strokeStyle = r() < .5 ? 'rgba(60,34,10,.10)' : 'rgba(255,220,150,.10)'; x.lineWidth = .8; const a = r() * S, b = r() * S, t = r() * TAU; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * 14, b + Math.sin(t) * 14); x.stroke(); }
  const map = canvasTexture(c, { repeat: true }); map.repeat.set(1 / 1.8, 1 / 1.8); return mat({ name: 'floor-paper', map, roughness: .46, vertexColors: true });
}
