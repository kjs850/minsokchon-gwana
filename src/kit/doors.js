// Lattice paper doors (tti-sal), paper windows and plank doors. All lit paper shares one atlas and one material.
import * as THREE from 'three/webgpu';
import { RAD } from '../core/layout.js';
import { hanji } from '../core/surf.js';
import { mat } from '../core/materials.js';
import { trs, mix, rnd, chamfer, bars, woodTint, uid, Tri, TAU } from './kit.js';

const CW = 256, CH = 512, COLS = 8;
export class Doors {
  /** rows = atlas rows of 8 sheets each; radiance of the lit paper; cold = paper without a lamp behind it (daylight white) */
  constructor(b, M, { rows = 2, radiance = RAD.hanji * .68 } = {}) {
    this.b = b; this.M = M; this.n = 0; this.ROWS = rows; this.rad = radiance; const c = this.canvas = document.createElement('canvas'); c.width = CW * COLS; c.height = CH * rows; this.x = c.getContext('2d', { willReadFrequently: true });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.paper = mat({ name: 'hanji', color: new THREE.Color(.62, .58, .50), map: t, roughness: .93, emissive: new THREE.Color(1, .43, .125), emissiveIntensity: radiance, emissiveMap: t });
  }
  /** draw one sheet into the atlas: spec { seed, lamp:[u,v] bottom-up, falloff, dim, shadow(ctx,w,h), leaves, tear } */
  cell({ seed = 1, lamp = [.8, .3], falloff = 1.25, dim = 1, shadow = null, flowers = false, tear = false, rows = 3 }) {
    const i = this.n++, X = (i % COLS) * CW, Y = ((i / COLS) | 0) * CH, x = this.x, r = (k) => rnd(seed, k, 9); if (i >= COLS * this.ROWS) console.error('kit: paper atlas full');
    x.save(); x.beginPath(); x.rect(X, Y, CW, CH); x.clip(); x.translate(X, Y); x.drawImage(hanji(seed, lamp, falloff).image, 0, 0);
    if (shadow) { x.save(); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(46,22,8,.40)'; shadow(x, CW, CH); x.restore(); }
    for (let k = 1; k < rows; k++) { const y = CH * k / rows + (r(k) - .5) * 26; x.fillStyle = 'rgba(60,34,14,.20)'; x.save(); x.translate(0, y); x.rotate((r(k + 9) - .5) * .012); x.fillRect(-4, 0, CW + 8, 7); x.restore(); } // overlapping sheets
    { const g = x.createLinearGradient(0, CH, 0, CH * .72); g.addColorStop(0, 'rgba(66,40,18,.42)'); g.addColorStop(1, 'rgba(66,40,18,0)'); x.fillStyle = g; x.fillRect(0, CH * .7, CW, CH * .3); }
    for (let k = 0; k < 3; k++) { const a = r(20 + k) * CW, c = r(30 + k) * CH, R = 24 + r(40 + k) * 46, g = x.createRadialGradient(a, c, R * .55, a, c, R); g.addColorStop(0, 'rgba(90,56,20,.05)'); g.addColorStop(.86, 'rgba(84,48,16,.16)'); g.addColorStop(1, 'rgba(84,48,16,0)'); x.fillStyle = g; x.fillRect(a - R, c - R, R * 2, R * 2); } // old water rings
    { x.fillStyle = 'rgba(48,26,10,.26)'; x.beginPath(); x.ellipse(CW * .93, CH * .52, 26, 52, 0, 0, TAU); x.filter = 'blur(12px)'; x.fill(); x.filter = 'none'; } // fingers
    if (flowers) { x.save(); x.translate(CW * .80, CH * .47); for (let k = 0; k < 7; k++) { x.save(); x.rotate(k * .75 - 1.2 + r(k) * .4); x.fillStyle = `rgba(${70 + k * 8 | 0},${46 + (k % 3) * 14 | 0},16,.62)`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(9 + r(k + 5) * 5, -18, 0, -38 - r(k + 3) * 12); x.quadraticCurveTo(-9 - r(k + 6) * 4, -18, 0, 0); x.fill(); x.restore(); } x.restore(); x.fillStyle = 'rgba(80,48,18,.12)'; x.fillRect(CW * .62, CH * .38, CW * .34, CH * .17); } // leaves pressed between two sheets beside the ring
    if (tear) { const a = CW * (.22 + r(3) * .3), c = CH * (.60 + r(4) * .16); x.fillStyle = 'rgba(38,16,5,.86)'; x.beginPath(); x.moveTo(a, c); x.lineTo(a + 13, c - 24); x.lineTo(a + 20, c - 6); x.lineTo(a + 34, c - 3); x.lineTo(a + 17, c + 13); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,240,205,.8)'; x.lineWidth = 2.5; x.stroke(); }
    if (dim < 1) { x.fillStyle = `rgba(18,8,2,${1 - dim})`; x.fillRect(0, 0, CW, CH); }
    x.restore(); const p = 2; return [(X + p) / this.canvas.width, 1 - (Y + CH - p) / this.canvas.height, (X + CW - p) / this.canvas.width, 1 - (Y + p) / this.canvas.height];
  }
  /**
   * Lattice leaf. Local frame: hinge edge at x = 0, free edge at x = w, bottom y = 0, front +Z.
   * bands: number of cross bars in the three bands (bottom, middle, top). panel: height of a solid wooden panel at the bottom.
   */
  leaf(m, { w, h, int = false, bands = [4, 5, 4], pitch = .040, panel = 0, seed = 1, stile = .046, ring = true, hinge = true, k = 1.25, ...sheet }) {
    const { b, M } = this, F = int ? M.darkI : M.dark, I = int ? M.ironI : M.iron, T = () => woodTint(k * 1.35, uid(), .12), D = .036; const add = (g, mt, x, y, z, o) => b.add(g, mt, m.clone().multiply(trs(x, y, z)), o);
    for (const x of [stile / 2, w - stile / 2]) add(chamfer(stile, h, D, { r: .004, seed: uid() }), F, x, h / 2, 0, { tint: T() });
    const iw = w - 2 * stile, r0 = .055, r1 = .05; const rail = (y, t) => add(chamfer(iw + .004, t, D * .94, { r: .004, seed: uid() }), F, w / 2, y, 0, { tint: T() }); rail(r0 / 2, r0); rail(h - r1 / 2, r1); let y0 = r0; const y1 = h - r1;
    if (panel) { add(chamfer(iw, panel, .014, { r: .002, seed: uid(), grain: 'x' }), F, w / 2, y0 + panel / 2, -.004, { tint: T() }); rail(y0 + panel + .022, .044); y0 += panel + .044; }
    const L = [], nv = Math.max(3, Math.round(iw / pitch) - 1), jit = (a) => (rnd(seed, a, 4) - .5) * .003, H = y1 - y0, bw = .0095, bd = .0145, z = .003;
    for (let i = 1; i <= nv; i++) { const x = stile + iw * i / (nv + 1) + jit(i); L.push([x, (y0 + y1) / 2, z, bw, H, bd]); }
    const ph = pitch * .86; const band = (c, n) => { for (let i = 0; i < n; i++) L.push([w / 2, c + (i - (n - 1) / 2) * ph + jit(i + n * 7 + c), z + .0012, iw, bw, bd]); };
    const [nb, nm, nt] = bands; if (nb) band(y0 + ph * (nb + 1.1) / 2, nb); if (nt) band(y1 - ph * (nt + 1.1) / 2, nt); if (nm) band((y0 + y1) / 2, nm);
    b.add(bars(L, { seed }), F, m, { tint: woodTint(k * 1.55, uid(), .1), userData: { gi: false } });
    const c = this.cell({ seed, ...sheet }), P = new Tri(), zp = z - bd / 2 - .0005, v0 = 0; P.quad([stile, y0, zp], [w - stile, y0, zp], [w - stile, y1, zp], [stile, y1, zp], [c[0], mix(c[1], c[3], v0)], [c[2], mix(c[1], c[3], v0)], [c[2], c[3]], [c[0], c[3]]); b.add(P.geo(), this.paper, m);
    b.add(new THREE.PlaneGeometry(w + .016, h + .012).translate(w / 2, h / 2, 0), M.sootWood, m.clone().multiply(trs(0, 0, -D / 2 - .004)), { tint: [.6, .5, .4] }); // closes the joints: the rooms behind are empty
    this.iron(m, w, h, I, { ring, hinge, D, y: panel ? .50 : .47 });
  }
  iron(m, w, h, I, { ring = true, hinge = true, D = .036, y = .5, R = .030, x = null } = {}) {
    const { b } = this, o = { tint: [.8, .74, .7], userData: { gi: false } }, z = D / 2, X = x ?? w - .023; const add = (g, M4) => b.add(g, I, m.clone().multiply(M4), o);
    if (ring) { add(new THREE.CylinderGeometry(.017, .020, .005, 12).rotateX(Math.PI / 2), trs(X, h * y, z + .002)); add(new THREE.SphereGeometry(.007, 8, 6), trs(X, h * y, z + .010)); add(new THREE.TorusGeometry(R, .0034, 6, 22), trs(X, h * y - R + .003, z + .013, -.12)); }
    if (hinge) for (const t of [.13, .87]) { add(chamfer(.062, .024, .003, { r: .001 }), trs(.030, h * t, z + .001)); add(new THREE.CylinderGeometry(.0065, .0065, .055, 8), trs(-.002, h * t, z + .003)); for (const q of [.016, .046]) add(new THREE.SphereGeometry(.0038, 6, 4), trs(q, h * t, z + .003)); }
  }
  /** Unlit leaf: same lattice in front of plain daylight paper (use for rooms without a lamp and for open leaves). m as in leaf(). */
  dull(m, o) { const keep = this.paper; this.paper = this.M.paper; const n = this.n; this.cell = (() => [0, 0, 1, 1]); this.leaf(m, o); delete this.cell; this.n = n; this.paper = keep; }
  /** Pair of lattice leaves centred on local x = c of a wall. a, b: options per leaf */
  pair(W, c, y, w, h, o = {}, L = {}, R = {}) { const t = o.t ?? .045, l = c * W.s; this.leaf(W.atL(l - w / 2 + .003, y, t), { w: w / 2 - .005, h, ...o, ...L }); this.leaf(W.atL(l + w / 2 - .003, y, t, 0, -1), { w: w / 2 - .005, h, ...o, ...R }); }
  /** Plank leaf (same local frame). side battens on the front. */
  plank(m, { w, h, n = 4, mat: F, k = 1, seed = 1, battens = [.12, .5, .86], ring = true, hinge = true, iron = this.M.iron, both = false, thick = .026, gap = .004 }) {
    const { b } = this; let x = 0; const ws = Array.from({ length: n }, (_, i) => .8 + rnd(seed, i) * .5), S = ws.reduce((a, c) => a + c, 0); const add = (g, x, y, z, t) => b.add(g, F, m.clone().multiply(trs(x, y, z)), { tint: t });
    ws.forEach((q, i) => { const W = w * q / S; add(chamfer(W - gap, h - rnd(seed, i, 3) * .012, thick, { r: .003, seed: seed * 7 + i, jitter: .002 }), x + W / 2, h / 2, (rnd(seed, i, 5) - .5) * .003, woodTint(k, seed * 7 + i, .24)); x += W; });
    for (const t of battens) for (const s of both ? [1, -1] : [1]) add(chamfer(w - .02, .062, .022, { r: .005, seed: seed + t * 50, grain: 'x' }), w / 2, h * t, s * (thick / 2 + .0095), woodTint(k * 1.08, seed + t * 31, .16));
    this.iron(m, w, h, iron, { ring, hinge, D: thick + .044, y: .5 + .035, R: .036, x: w - .055 });
  }
  finish() { // average of the used cells for the path tracer; the bars in front of the paper hide about a third of it
    const s = document.createElement('canvas'); s.width = COLS * 4; s.height = this.ROWS * 8; const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(this.canvas, 0, 0, s.width, s.height); const d = x.getImageData(0, 0, s.width, s.height).data, l = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; let a = [0, 0, 0], n = 0; for (let i = 0; i < s.width * s.height; i++) { const c = ((i % s.width) / 4 | 0) + ((i / s.width / 8) | 0) * COLS; if (c >= this.n) continue; n++; for (let k = 0; k < 3; k++) a[k] += l(d[i * 4 + k]); }
    a = a.map((v) => v / n); const e = this.paper.emissive; this.paper.userData.gi = { albedo: [.42, .37, .29], emissive: [e.r * a[0], e.g * a[1], e.b * a[2]].map((v) => v * this.rad) }; this.paper.map.needsUpdate = true;
  }
}
