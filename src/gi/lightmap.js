// Automatic lightmap charts for flat-faced static meshes flagged with userData.lm = texels per metre.
import * as THREE from 'three/webgpu';

export function buildCharts(scene, atlasW = 4096, maxH = 4096) {
  const meshes = []; scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && o.userData.lm) meshes.push(o); });
  const charts = [], planes = [];
  // height fields: one horizontal chart for the whole mesh, texels lie on the plane y = lmY or follow lmHeight(x, z)
  scene.traverseVisible((o) => { if (!o.isMesh || !o.userData.lmPlane) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; const c = { mesh: o, plane: true, list: [], N: [0, 1, 0], U: [1, 0, 0], V: [0, 0, 1], D: o.userData.lmY || 0, height: o.userData.lmHeight || null, u0: b.min.x, u1: b.max.x, v0: b.min.z, v1: b.max.z, lm: o.userData.lmPlane }; charts.push(c); planes.push(c); });
  for (const mesh of meshes) {
    if (mesh.geometry.index) mesh.geometry = mesh.geometry.toNonIndexed(); else if (mesh.userData._lmShared) mesh.geometry = mesh.geometry.clone();
    const g = mesh.geometry, pos = g.attributes.position, n = pos.count / 3, W = mesh.matrixWorld; const wp = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(W); wp[i * 3] = v.x; wp[i * 3 + 1] = v.y; wp[i * 3 + 2] = v.z; }
    const parent = new Int32Array(n).map((_, i) => i); const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const dead = new Uint8Array(n), nrm = new Float32Array(n * 3), edge = new Map(); const flip = W.determinant() < 0 ? -1 : 1;
    for (let t = 0; t < n; t++) {
      const a = t * 9, e1 = [wp[a + 3] - wp[a], wp[a + 4] - wp[a + 1], wp[a + 5] - wp[a + 2]], e2 = [wp[a + 6] - wp[a], wp[a + 7] - wp[a + 1], wp[a + 8] - wp[a + 2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-10)) { dead[t] = 1; continue; } nx *= flip / l; ny *= flip / l; nz *= flip / l; nrm[t * 3] = nx; nrm[t * 3 + 1] = ny; nrm[t * 3 + 2] = nz;
      const d = nx * wp[a] + ny * wp[a + 1] + nz * wp[a + 2]; const pk = `${Math.round(nx * 50)},${Math.round(ny * 50)},${Math.round(nz * 50)},${Math.round(d * 200)}`;
      for (let k = 0; k < 3; k++) { const key = pk + `|${Math.round(wp[a + k * 3] * 500)},${Math.round(wp[a + k * 3 + 1] * 500)},${Math.round(wp[a + k * 3 + 2] * 500)}`; const o = edge.get(key); if (o === undefined) edge.set(key, t); else { const A = find(t), B = find(o); if (A !== B) parent[A] = B; } }
    }
    const comp = new Map(); for (let t = 0; t < n; t++) { if (dead[t]) continue; const r = find(t); let c = comp.get(r); if (!c) comp.set(r, c = []); c.push(t); }
    for (const list of comp.values()) {
      const t0 = list[0], N = [nrm[t0 * 3], nrm[t0 * 3 + 1], nrm[t0 * 3 + 2]]; const up = Math.abs(N[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      let U = [up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]]; const l = Math.hypot(...U); U = U.map((x) => x / l); const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const q = [wp[t0 * 9], wp[t0 * 9 + 1], wp[t0 * 9 + 2]], D = q[0] * N[0] + q[1] * N[1] + q[2] * N[2];
      for (const t of list) for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3, u = wp[i] * U[0] + wp[i + 1] * U[1] + wp[i + 2] * U[2], w = wp[i] * V[0] + wp[i + 1] * V[1] + wp[i + 2] * V[2]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, w); v1 = Math.max(v1, w); }
      charts.push({ mesh, list, N, U, V, D, u0, u1, v0, v1, wp, lm: mesh.userData.lm });
    }
  }
  // pack (shelf), shrinking density if needed
  let scale = 1, H = 0;
  for (let it = 0; it < 12; it++) {
    for (const c of charts) { const d = c.lm * scale; c.w = Math.max(2, Math.min(atlasW - 2, Math.ceil((c.u1 - c.u0) * d) + 1)); c.h = Math.max(2, Math.min(2046, Math.ceil((c.v1 - c.v0) * d) + 1)); }
    charts.sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0;
    for (const c of charts) { if (x + c.w + 1 > atlasW) { x = 0; y += row + 1; row = 0; } c.x = x; c.y = y; x += c.w + 1; row = Math.max(row, c.h); }
    H = y + row; if (H <= maxH) break; scale *= 0.85;
  }
  H = Math.max(4, Math.ceil(H / 4) * 4); if (charts.length > 65535) console.error('[gi] too many lightmap charts', charts.length);
  // write lmuv and texel list
  const uvs = new Map(); let texels = 0; for (const c of charts) texels += c.w * c.h;
  const list = new Uint32Array(texels * 2), cd = new Float32Array(charts.length * 20), cu = new Uint32Array(cd.buffer); let k = 0;
  charts.forEach((c, ci) => {
    if (c.plane) { const P = c.mesh.geometry.attributes.position, q = new Float32Array(P.count * 2), su = (c.w - 1) / (c.u1 - c.u0), sv = (c.h - 1) / (c.v1 - c.v0); for (let i = 0; i < P.count; i++) { q[i * 2] = (c.x + .5 + (P.getX(i) - c.u0) * su) / atlasW; q[i * 2 + 1] = (c.y + .5 + (P.getZ(i) - c.v0) * sv) / H; } uvs.set(c.mesh, q); }
    let a = uvs.get(c.mesh); if (!a) uvs.set(c.mesh, a = new Float32Array(c.mesh.geometry.attributes.position.count * 2));
    const su = (c.w - 1) / Math.max(1e-5, c.u1 - c.u0), sv = (c.h - 1) / Math.max(1e-5, c.v1 - c.v0);
    for (const t of c.list) for (let j = 0; j < 3; j++) { const i = t * 9 + j * 3, wp = c.wp, u = wp[i] * c.U[0] + wp[i + 1] * c.U[1] + wp[i + 2] * c.U[2], w = wp[i] * c.V[0] + wp[i + 1] * c.V[1] + wp[i + 2] * c.V[2]; a[(t * 3 + j) * 2] = (c.x + 0.5 + (u - c.u0) * su) / atlasW; a[(t * 3 + j) * 2 + 1] = (c.y + 0.5 + (w - c.v0) * sv) / H; }
    const o = ci * 20; cd.set([...c.N, c.D, ...c.U, c.u0, ...c.V, c.v0, c.u1, c.v1, c.w, c.h, c.x, c.y], o); cu[o + 18] = k / 2;
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { list[k++] = (c.x + x) | ((c.y + y) << 16); const lift = c.height ? Math.max(-32e3, Math.min(32e3, Math.round((c.height(c.u0 + (c.u1 - c.u0) * x / (c.w - 1), c.v0 + (c.v1 - c.v0) * y / (c.h - 1)) - c.D) * 1000))) : 0; list[k++] = (ci & 0xffff) | (lift << 16); } // high half: height above the plane in mm
  });
  for (const [m, a] of uvs) m.geometry.setAttribute('lmuv', new THREE.BufferAttribute(a, 2));
  return { W: atlasW, H, texels, list, chartData: cd, count: charts.length, scale };
}
