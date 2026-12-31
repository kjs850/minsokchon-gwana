// Collect many small static geometries and merge them per material -> few draw calls.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function trs(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

export class Batch {
  constructor(name = 'batch') { this.name = name; this.items = new Map(); this.matrix = new THREE.Matrix4(); }
  /**
   * @param geometry BufferGeometry (needs position/normal/uv; index optional). It is cloned.
   * @param material Material
   * @param matrix   Matrix4 | [x,y,z] | null
   * @param opts     { lm: texelsPerMetre, tint:[r,g,b] (needs material.vertexColors), userData:{} }
   */
  add(geometry, material, matrix = null, opts = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (Array.isArray(matrix)) matrix = _m.makeTranslation(...matrix);
    if (matrix) { g.applyMatrix4(matrix); if (matrix.determinant() < 0) flip(g); }
    if (material.vertexColors) {
      if (!g.attributes.color || opts.tint) { const n = g.attributes.position.count, c = new Float32Array(n * 3), t = opts.tint || [1, 1, 1]; for (let i = 0; i < n; i++) { c[i * 3] = t[0]; c[i * 3 + 1] = t[1]; c[i * 3 + 2] = t[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    } else g.deleteAttribute('color');
    const key = material.uuid + '|' + (opts.lm || 0) + '|' + (opts.userData ? JSON.stringify(opts.userData) : '');
    let e = this.items.get(key); if (!e) this.items.set(key, e = { material, lm: opts.lm || 0, userData: opts.userData || {}, list: [] });
    e.list.push(g); return this;
  }
  /** Axis-aligned box from min corner to max corner with UVs in METRES (u,v = world size). */
  box(x0, y0, z0, x1, y1, z1, material, opts) { return this.add(boxGeo(x1 - x0, y1 - y0, z1 - z0), material, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), opts); }
  build() {
    const group = new THREE.Group(); group.name = this.name;
    for (const e of this.items.values()) {
      const g = mergeGeometries(e.list, false); if (!g) { console.error('Batch merge failed', this.name, e.material.name); continue; }
      const m = new THREE.Mesh(g, e.material); m.name = this.name + ':' + (e.material.name || 'mat'); Object.assign(m.userData, e.userData);
      if (e.lm) m.userData.lm = e.lm; m.matrixAutoUpdate = false; group.add(m);
    }
    return group;
  }
}
function flip(g) { for (const a of Object.values(g.attributes)) { const s = a.itemSize, d = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++) { const t = d[(i + 1) * s + k]; d[(i + 1) * s + k] = d[(i + 2) * s + k]; d[(i + 2) * s + k] = t; } } }

/** Box with UVs scaled in metres, so tiling textures keep a constant texel density. */
export function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * dims[f][0], uv.getY(f * 4 + i) * dims[f][1]);
  return g;
}
/** Box with bevelled edges (small chamfers catch light and kill the CG look). */
export function bevelBox(w, h, d, r = 0.01, seg = 2) {
  const x = w / 2 - r, y = h / 2 - r; const s = new THREE.Shape(); s.moveTo(-x, -y - r); s.lineTo(x, -y - r); s.absarc(x, -y, r, -Math.PI / 2, 0, false); s.lineTo(x + r, y); s.absarc(x, y, r, 0, Math.PI / 2, false); s.lineTo(-x, y + r); s.absarc(-x, y, r, Math.PI / 2, Math.PI, false); s.lineTo(-x - r, -y); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, d - 2 * r), bevelEnabled: true, bevelSize: 0, bevelThickness: r, bevelSegments: 1, curveSegments: seg, steps: 1, bevelOffset: 0 });
  g.translate(0, 0, -d / 2 + r); return g;
}
/**
 * Timber with chamfered edges, grain (V) along its longest side and a random texture offset. Centred on the origin.
 * wane > 0 makes it slightly uneven (hand hewn).
 */
export function timber(w, h, d, { r = .008, seed = 1, wane = .004 } = {}) {
  const ax = w >= h && w >= d ? 0 : h >= d ? 1 : 2, L = [w, h, d][ax], a = [w, h, d][(ax + 1) % 3], b = [w, h, d][(ax + 2) % 3]; const rnd = (k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const n = Math.max(1, Math.round(L / .5)), c = Math.min(r, a * .3, b * .3), A = a / 2, B = b / 2; const ring = [[-A + c, -B], [A - c, -B], [A, -B + c], [A, B - c], [A - c, B], [-A + c, B], [-A, B - c], [-A, -B + c]]; const pos = [], uv = [], ou = rnd(1), ov = rnd(2);
  const pt = (i, j) => { const t = i / n - .5, [p, q] = ring[j % 8], k = 1 + (Math.sin(t * 5.1 + seed) * .6 + Math.sin(t * 13.7 + seed * 2.3) * .4) * wane / Math.max(.02, Math.min(a, b)) * 1.5; const v = [0, 0, 0]; v[ax] = t * L; v[(ax + 1) % 3] = p * k; v[(ax + 2) % 3] = q * k; return v; };
  let per = 0; for (let j = 0; j < 8; j++) { const s = Math.hypot(ring[(j + 1) % 8][0] - ring[j][0], ring[(j + 1) % 8][1] - ring[j][1]); for (let i = 0; i < n; i++) { const P = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)], v0 = i / n * L + ov, v1 = (i + 1) / n * L + ov, U = [[per + ou, v0], [per + s + ou, v0], [per + s + ou, v1], [per + ou, v1]]; for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); uv.push(...U[k]); } } per += s; }
  for (const e of [0, 1]) for (let j = 1; j < 7; j++) for (const k of e ? [0, j, j + 1] : [0, j + 1, j]) { pos.push(...pt(e * n, k)); uv.push(ring[k][0] + ou, ring[k][1] * .25 + ov); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** Round log between two points ([x,y,z]), grain along it. */
export function logGeo(a, b, r0, r1 = r0, sides = 10, seed = 1) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(), g = new THREE.CylinderGeometry(r1, r0, l, sides, Math.max(1, Math.round(l / .6))); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r0 * 6.283 + seed * .37, uv.getY(i) * l + seed * .71);
  g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())); g.translate(...a); return g;
}
/** Vertical-ish tube along points [[x,y,z],...] */
export function tubeGeo(points, radius = 0.02, radial = 8, tubular = null, closed = false) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.0);
  return new THREE.TubeGeometry(c, tubular || Math.max(2, (points.length - 1) * 6), radius, radial, closed);
}
