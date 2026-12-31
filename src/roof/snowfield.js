// Snow lying on the tiled slopes. One thickness function drives both the snow mesh and which tiles are worth building.
import { SUK_R, SUK_Y, AM_SAG, noise, ss, clamp, mulberry } from './kit.js';

const nA = noise(301), nB = noise(302), nC = noise(303), nD = noise(304);
// Slabs that slid off or melted, a few per slope: [u from, u to, from, to distance above the eave (metres along the slope)]. Warm sides (front, above lit rooms) lose more.
const hash = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }; const info = new Map();
function slopeInfo(S) { let o = info.get(S.id); if (o) return o; const h = hash(S.id), r = mulberry(h), L = []; const len = S.u1 - S.u0, n = Math.round(len / 3.4 * (S.bare ?? 1)); for (let i = 0; i < n; i++) { const w = r() < .35 ? .9 + r() * 1.5 : .3 + r() * .5, c = S.u0 + .3 + (len - .6) * (i + .15 + r() * .7) / n; L.push([c - w / 2, c + w / 2, -.1, (.35 + r() * .5) * (w > .8 ? 1.7 : 1)]); } o = { k: h % 97, slid: L }; info.set(S.id, o); return o; }
export const profile = (d) => (d < SUK_R ? SUK_Y + Math.sqrt(SUK_R * SUK_R - d * d) : AM_SAG * ((d - .15) / .15) ** 2);     // tile surface above the bed, d = distance from a cover row

/** Mean snow thickness (can be negative = bare). d = distance from the eave along the slope, D = distance to the ridge or hip. */
export function thickness(S, u, d, D) {
  const { k, slid } = slopeInfo(S); let t = .098 + (nA(u * .42 + k, d * .42 + k) - .5) * .060 + (nB(u * 1.7 + k, d * 1.2) - .5) * .026;
  t += (S.lee ?? .045) * Math.exp(-D / .55);   // drifts in the lee of the ridges
  t -= .040 * Math.exp(-d / .34) * (.45 + 1.1 * nC(u * .9 + k, 3.1)); // wind and warmth thin it at the eave
  const row = Math.round(u / S.pitch); for (const [a, b, lo, hi] of slid) { const h = hi * (.80 + .42 * nD(row * .73 + k, a * 3)) + (nB(u * 9, d * 3) - .5) * .10, e = (nB(d * 3.1 + k, a) - .5) * .10; t -= .19 * ss(a - .035 + e, a + .035 + e, u) * ss(b + .035 + e, b - .035 + e, u) * ss(h + .05, h - .03, d) * ss(lo - .05, lo + .06, d); }
  return t;
}
/** Snow surface above the tile bed. Cover rows keep less, channels more: soft stripes. */
export function snowTop(S, u, t) { const ph = u / S.pitch - Math.round(u / S.pitch), c = .5 + .5 * Math.cos(ph * Math.PI * 2), f = t * .98, k = t * .78 - .024; return f + Math.pow(c, 1.15) * (SUK_Y + SUK_R + k - f); }
/** True when a tile there is completely buried. */
export function buried(S, u, w, cover) { const f = S.edge(u) - w, d = f * 1.09, D = w - S.top(u); return thickness(S, u, d, D) > (cover ? .066 : .034) && d > .30; }

/** Build the cushion of one slope into a Mesher. sub = samples per tile row, dv = spacing along the slope. */
export function snowSlope(S, M, { sub = 8, dv = .085 } = {}) {
  const open = S.roof ? [0, 1].map((k) => S.roof.R.ends[k] === 'gable' || !!S.roof.free[k]) : [true, true];
  for (const [u0, u1] of S.parts) {
    const n = Math.max(2, Math.round((u1 - u0) / S.pitch * sub)); let L = 0; const U = [];
    for (let i = 0; i <= n; i++) { let u = u0 + (u1 - u0) * i / n; const uh = clamp(u, u0 + 1e-3, u1 - 1e-3); const e = S.edge(uh), top = S.top(uh); L = Math.max(L, e - top); U.push([uh, e, top]); }
    const lip = 6, nj = lip + Math.ceil((L - .042) / dv), ok = new Uint8Array((n + 1) * (nj + 1));
    M.grid(n, nj, (i, j) => {
      const [u, e, top] = U[i], du = Math.abs(u / S.pitch - Math.round(u / S.pitch)) * S.pitch, base = profile(du); let d, q = 1;
      if (j < lip) d = [.012, .0, .0, .0, .012, .045][j]; else d = .045 + (j - lip + 1) * dv; let w = e - d * (j < lip ? .92 : 1); d *= 1.09; let D = Math.max(0, w - top); if (w <= top) { w = top; D = 0; } const t = thickness(S, u, Math.max(0, d), D); let H = snowTop(S, u, t); const tap = ss(-.02, .26, e - top); H = base + (H - base) * tap; const th = H - base;
      if (S.main && (open[0] || open[1])) { const g = Math.min(open[0] ? u - u0 : 9, open[1] ? u1 - u : 9); H -= Math.max(0, H - base + .01) * (1 - Math.sqrt(ss(-.01, .07, g))); }
      if (j < lip) { const over = clamp(th * .75, 0, .062) * (.55 + .9 * nC(u * 2.3, 9.7)), a = [[-.012, .10], [-.55, .02], [-1, .30], [-.95, .62], [-.45, .90], [0, .985]][j]; w = e + .010 - over * a[0] - (j === 0 ? .03 : j === 4 ? .006 : j === 5 ? .035 : 0); H = th > 0 ? base - .012 + (th + .012) * a[1] : base - .02; if (th > 0 && j === 1) H = base - .018 - over * .25; }
      ok[i * (nj + 1) + j] = th > -.004 && !S.hidden(u, w, .10) ? 1 : 0; const f = S.frame(u, w); return [[f.p[0] + f.Y[0] * H, f.p[1] + f.Y[1] * H, f.p[2] + f.Y[2] * H], u, w];
    }, { flip: (S.main ? -S.s : S.s) > 0, keep: (i, j) => { const a = i * (nj + 1) + j, b = a + nj + 1; if (!(ok[a] | ok[a + 1] | ok[b] | ok[b + 1])) return false; if (j < lip) return true; const d = .045 + (j - lip) * dv, w = Math.max(U[i][1] - U[i][2], U[i + 1][1] - U[i + 1][2]); return d < w + .02; } });
  }
}

/** Soft rounded strip along a run (ridge caps, wall caps). at(s) -> {p,X,Y}; X across, Y up. half width a, thickness h(s), profile base b(x). */
export function snowStrip(M, len, at, { half = .15, h = .07, seed = 1, step = .07, m = 10, gaps = 0, base = () => 0, lump = .35, ends = true, lean = 0 } = {}) {
  const n = Math.max(3, Math.round(len / step)), a = noise(seed * 7 + 400), b = noise(seed * 7 + 401), T = [], on = [], ds = len / n;
  for (let i = 0; i <= n; i++) { const s = i * ds; on.push((!gaps || a(s * .9 + 31.7 + seed) > gaps) && (!ends || (i > 0 && i < n)) ? 1e9 : 0); }
  for (let i = 1; i <= n; i++) on[i] = Math.min(on[i], on[i - 1] + ds); for (let i = n - 1; i >= 0; i--) on[i] = Math.min(on[i], on[i + 1] + ds);          // distance to the next bare spot
  for (let i = 0; i <= n; i++) { const s = i * ds, e = clamp(on[i] / .13, 0, 1); T.push([(1 + (a(s * 1.4 + seed) - .5) * lump * 1.6 + (b(s * 5.3 + seed) - .5) * lump * .7) * Math.sqrt(1 - (1 - e) ** 2), Math.sqrt(1 - (1 - e) ** 2)]); }
  M.grid(n, m, (i, j) => { const s = i / n * len, f = at(s), q = j / m * 2 - 1, [k, e] = T[i], wob = 1 + (b(s * 3.1 + q * 2, seed + 5) - .5) * .22; const x = Math.sin(q * Math.PI / 2) * half * (.25 + .75 * e) * wob, dome = Math.pow(Math.max(0, 1 - q * q), .42); const y = base(x) - .016 + (h * k * (1 + lean * q) + .016) * dome - (Math.abs(q) > .99 ? .008 : 0); return [[f.p[0] + f.X[0] * x + f.Y[0] * y, f.p[1] + f.X[1] * x + f.Y[1] * y, f.p[2] + f.X[2] * x + f.Y[2] * y], s, x]; }, { keep: (i) => on[i] > 0 || on[i + 1] > 0 });
}
