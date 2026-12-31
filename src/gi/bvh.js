// Binned-SAH BVH2 over a triangle soup. Flat depth-first layout for the GPU:
// node = 8 x f32/u32: min.xyz, a | max.xyz, b   leaf: b = count (>0), a = first triangle; inner: b = 0, a = right child (left = self + 1)
export function buildBVH(P /* Float32Array 9 per tri */, maxLeaf = 4) {
  const n = P.length / 9, idx = new Uint32Array(n), B = new Float32Array(n * 6), C = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    idx[i] = i;
    for (let k = 0; k < 3; k++) { const a = P[i * 9 + k], b = P[i * 9 + 3 + k], c = P[i * 9 + 6 + k]; const lo = Math.min(a, b, c), hi = Math.max(a, b, c); B[i * 6 + k] = lo; B[i * 6 + 3 + k] = hi; C[i * 3 + k] = (lo + hi) * 0.5; }
  }
  const buf = new ArrayBuffer(Math.max(1, n * 2) * 32), F = new Float32Array(buf), U = new Uint32Array(buf); let nodes = 0, depth = 0;
  const NB = 12, cnt = new Uint32Array(NB), bb = new Float32Array(NB * 6), ra = new Float32Array(NB);
  const stack = [[0, n, -1, 0]];
  while (stack.length) {
    const [s, e, parent, d] = stack.pop(); if (d > depth) depth = d;
    const me = nodes++; if (parent >= 0) U[parent * 8 + 3] = me;
    let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30, cx0 = 1e30, cy0 = 1e30, cz0 = 1e30, cx1 = -1e30, cy1 = -1e30, cz1 = -1e30;
    for (let i = s; i < e; i++) { const t = idx[i], b = t * 6, c = t * 3;
      if (B[b] < x0) x0 = B[b]; if (B[b + 1] < y0) y0 = B[b + 1]; if (B[b + 2] < z0) z0 = B[b + 2]; if (B[b + 3] > x1) x1 = B[b + 3]; if (B[b + 4] > y1) y1 = B[b + 4]; if (B[b + 5] > z1) z1 = B[b + 5];
      if (C[c] < cx0) cx0 = C[c]; if (C[c] > cx1) cx1 = C[c]; if (C[c + 1] < cy0) cy0 = C[c + 1]; if (C[c + 1] > cy1) cy1 = C[c + 1]; if (C[c + 2] < cz0) cz0 = C[c + 2]; if (C[c + 2] > cz1) cz1 = C[c + 2]; }
    F.set([x0, y0, z0], me * 8); F.set([x1, y1, z1], me * 8 + 4);
    const N = e - s; const leaf = () => { U[me * 8 + 3] = s; U[me * 8 + 7] = N; };
    if (N <= maxLeaf) { leaf(); continue; }
    const ext = [cx1 - cx0, cy1 - cy0, cz1 - cz0], c0 = [cx0, cy0, cz0]; let best = 1e30, bAx = -1, bSp = 0;
    for (let ax = 0; ax < 3; ax++) {
      if (ext[ax] < 1e-7) continue; const k = NB * 0.99999 / ext[ax]; cnt.fill(0);
      for (let i = 0; i < NB; i++) { const o = i * 6; bb[o] = bb[o + 1] = bb[o + 2] = 1e30; bb[o + 3] = bb[o + 4] = bb[o + 5] = -1e30; }
      for (let i = s; i < e; i++) { const t = idx[i], o = ((C[t * 3 + ax] - c0[ax]) * k | 0) * 6, b = t * 6; cnt[o / 6]++;
        if (B[b] < bb[o]) bb[o] = B[b]; if (B[b + 1] < bb[o + 1]) bb[o + 1] = B[b + 1]; if (B[b + 2] < bb[o + 2]) bb[o + 2] = B[b + 2]; if (B[b + 3] > bb[o + 3]) bb[o + 3] = B[b + 3]; if (B[b + 4] > bb[o + 4]) bb[o + 4] = B[b + 4]; if (B[b + 5] > bb[o + 5]) bb[o + 5] = B[b + 5]; }
      let a0 = 1e30, a1 = 1e30, a2 = 1e30, a3 = -1e30, a4 = -1e30, a5 = -1e30, c = 0; const area = () => { const X = a3 - a0, Y = a4 - a1, Z = a5 - a2; return X * Y + Y * Z + Z * X; };
      const grow = (o) => { a0 = Math.min(a0, bb[o]); a1 = Math.min(a1, bb[o + 1]); a2 = Math.min(a2, bb[o + 2]); a3 = Math.max(a3, bb[o + 3]); a4 = Math.max(a4, bb[o + 4]); a5 = Math.max(a5, bb[o + 5]); };
      for (let i = NB - 1; i > 0; i--) { grow(i * 6); c += cnt[i]; ra[i] = c ? c * area() : 0; }
      a0 = a1 = a2 = 1e30; a3 = a4 = a5 = -1e30; c = 0;
      for (let i = 0; i < NB - 1; i++) { grow(i * 6); c += cnt[i]; if (!c || c === N) continue; const cost = c * area() + ra[i + 1]; if (cost < best) { best = cost; bAx = ax; bSp = i; } }
    }
    const X = x1 - x0, Y = y1 - y0, Z = z1 - z0, sa = X * Y + Y * Z + Z * X;
    if (bAx < 0 || (N <= 12 && best >= N * sa)) { if (N <= 24) { leaf(); continue; } }
    let m;
    if (bAx < 0) m = (s + e) >> 1;
    else { const k = NB * 0.99999 / ext[bAx], o = c0[bAx]; let i = s, j = e - 1; while (i <= j) { if (((C[idx[i] * 3 + bAx] - o) * k | 0) <= bSp) i++; else { const t = idx[i]; idx[i] = idx[j]; idx[j] = t; j--; } } m = i; if (m === s || m === e) m = (s + e) >> 1; }
    U[me * 8 + 7] = 0; stack.push([m, e, me, d + 1]); stack.push([s, m, -1, d + 1]);
  }
  return { nodes: new Float32Array(buf, 0, nodes * 8), order: idx, count: nodes, depth };
}
