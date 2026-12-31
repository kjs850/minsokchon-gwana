// Flatten the three.js scene into a world-space triangle soup + material table + light list for the path tracer.
import * as THREE from 'three/webgpu';
import { averageColor } from '../core/tex.js';

const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function giParams(m, geo, instColor) {
  const u = m.userData.gi; let a, e = [0, 0, 0];
  if (u) { a = [...(u.albedo || [0.5, 0.5, 0.5])]; e = [...(u.emissive || [0, 0, 0])]; }
  else {
    const c = m.color || new THREE.Color(1, 1, 1), t = averageColor(m.map); a = [c.r * t[0], c.g * t[1], c.b * t[2]];
    if (m.vertexColors && geo.attributes.color) { const k = geo.attributes.color; let r = 0, g = 0, b = 0; const s = Math.max(1, (k.count / 256) | 0); let n = 0; for (let i = 0; i < k.count; i += s) { r += k.getX(i); g += k.getY(i); b += k.getZ(i); n++; } a = [a[0] * r / n, a[1] * g / n, a[2] * b / n]; }
    if (m.metalness > 0.5) a = a.map((v) => v * 0.8);
    if (m.emissive && m.emissiveIntensity > 0) { const q = m.emissiveMap ? averageColor(m.emissiveMap) : [1, 1, 1]; e = [m.emissive.r * q[0], m.emissive.g * q[1], m.emissive.b * q[2]].map((v) => v * m.emissiveIntensity); }
  }
  if (instColor) a = a.map((v, i) => v * instColor[i]);
  return { a: a.map((v) => Math.min(0.85, Math.max(0.01, v))), e };
}

export function gather(scene) {
  const tris = [], triMat = [], mats = [], lights = [], matKey = new Map(); let nTri = 0; const skipped = [];
  const v = new THREE.Vector3(), M = new THREE.Matrix4();
  const matId = (p, dbl) => { const k = [...p.a, ...p.e].map((x) => x.toFixed(3)).join() + dbl; let i = matKey.get(k); if (i === undefined) { i = mats.length; mats.push({ ...p, dbl }); matKey.set(k, i); } return i; };
  scene.updateMatrixWorld(true);
  const walk = (o, f) => { if (!o.visible && !o.userData.giOnly) return; f(o); for (const c of o.children) walk(c, f); }; // giOnly: stand-ins that only the path tracer sees
  walk(scene, (o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (o.userData.gi === false || m.transparent || m.userData.isGlass || m.isMeshBasicMaterial || m.isMeshBasicNodeMaterial) { skipped.push(o.name); return; }
    if (o.userData.giProxy) { for (const q of o.userData.giProxy) { const n = q.position.length / 9; if (!n) continue; tris.push(q.position); triMat.push([matId({ a: q.albedo, e: [0, 0, 0] }, 0), n]); nTri += n; } return; } // hand-made stand-in, world space
    const g = o.geometry, pos = g.attributes.position, ix = g.index; let count = ix ? ix.count : pos.count; count -= count % 3;
    const dbl = m.side === THREE.DoubleSide ? 1 : 0; const inst = o.isInstancedMesh ? o.count : 1; if (!inst || !count) return;
    let local = null; // local triangle positions
    if (o.isInstancedMesh && (count / 3) * inst > 20000 && count > 36) { // proxy: bounding box
      if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const bg = new THREE.BoxGeometry(s.x * .94, s.y * .97, s.z * .94).toNonIndexed(); bg.translate(c.x, c.y, c.z); local = bg.attributes.position.array;
    } else { local = new Float32Array(count * 3); for (let i = 0; i < count; i++) { const j = ix ? ix.getX(i) : i; local[i * 3] = pos.getX(j); local[i * 3 + 1] = pos.getY(j); local[i * 3 + 2] = pos.getZ(j); } }
    const n = local.length / 9; const col = new THREE.Color(); let shared = null;
    for (let k = 0; k < inst; k++) {
      M.copy(o.matrixWorld); let ic = null; if (o.isInstancedMesh) { const t = new THREE.Matrix4(); o.getMatrixAt(k, t); M.multiply(t); if (o.instanceColor) { o.getColorAt(k, col); ic = [col.r, col.g, col.b].map((x) => Math.round(x * 12) / 12); } }
      if (Math.abs(M.determinant()) < 1e-12) continue;
      const p = ic || !shared ? giParams(m, g, ic) : shared; if (!ic) shared = p; const id = matId(p, dbl), flip = M.determinant() < 0; const isL = lum(p.e) > 0.02;
      const out = new Float32Array(n * 9); const E = M.elements, L = local;
      for (let i = 0; i < n * 3; i++) { const x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2]; const j = flip ? (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i) : i;
        out[j * 3] = E[0] * x + E[4] * y + E[8] * z + E[12]; out[j * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; out[j * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; }
      tris.push(out); triMat.push([id, n]); nTri += n;
      if (isL) for (let i = 0; i < n; i++) { const q = out.subarray(i * 9, i * 9 + 9); const e1 = [q[3] - q[0], q[4] - q[1], q[5] - q[2]], e2 = [q[6] - q[0], q[7] - q[1], q[8] - q[2]]; const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const area = 0.5 * Math.hypot(...c); if (area > 1e-7) lights.push({ v0: [q[0], q[1], q[2]], e1, e2, area, rad: p.e, dbl, power: area * lum(p.e) }); }
    }
  });
  const P = new Float32Array(nTri * 9), T = new Uint32Array(nTri); let o = 0; tris.forEach((t, i) => { P.set(t, o * 9); T.fill(triMat[i][0], o, o + triMat[i][1]); o += triMat[i][1]; });
  return { P, T, mats, lights, skipped, nTri };
}
