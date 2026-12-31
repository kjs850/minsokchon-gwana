// Thatched houses (choga): clay and fieldstone body, loaf-shaped rice-straw roof with rope net, braided ridge and a snow cushion.
import * as THREE from 'three/webgpu';
import { boxGeo, timber } from '../core/batch.js';
import { groundY } from '../core/terrain.js';
import { Local, trs, mulberry, lerp, clamp, ss, noise, grid, geom, sealSeam, sweep, rope, pole, stone, dome, jitter, tint, planeM } from './geo.js';

/** Roof as a surface P(s, t): s = metres along the eave line (0 = middle of the front, towards +x), t = 0 ridge .. 1 eave; m > 0 = metres over the edge. */
export function roofForm({ A, B, R, rc, y0, rise, pow = 1.62, seed = 1, sag = .06, ridgeW = .135, ridgeH = .10 }) {
  const sx = A - rc, sz = B - rc, q = Math.PI / 2 * rc, L = 4 * sx + 4 * sz + 4 * q;
  const pn = (s, f, z = 0) => { const a = s / L * 6.283185, q = f * L / 6.283185; return noise(Math.cos(a) * q + 31, Math.sin(a) * q + 17, z); }; // noise along the eave line that closes on itself
  const line = (s) => { s = ((s % L) + L) % L; const arc = (cx, cz, a) => [cx + Math.cos(a) * rc, cz + Math.sin(a) * rc, Math.cos(a), Math.sin(a)]; const H = Math.PI / 2;
    if (s < sx) return [s, B, 0, 1]; s -= sx; if (s < q) return arc(sx, sz, H - s / rc); s -= q; if (s < 2 * sz) return [A, sz - s, 1, 0]; s -= 2 * sz; if (s < q) return arc(sx, -sz, -s / rc); s -= q;
    if (s < 2 * sx) return [sx - s, -B, 0, -1]; s -= 2 * sx; if (s < q) return arc(-sx, -sz, -H - s / rc); s -= q; if (s < 2 * sz) return [-A, -sz + s, -1, 0]; s -= 2 * sz; if (s < q) return arc(-sx, sz, Math.PI - s / rc); s -= q; return [-sx + s, B, 0, 1]; };
  const soft = (x) => { const u = Math.abs(x), k = .45; return Math.sign(x) * (u < R - k ? u : u < R + k ? R - (R + k - u) ** 2 / (4 * k) : R); };
  // eave section below the lip: [outwards, down]. Thick rounded edge, cut face leaning in, then the underside
  const EDGE = [[0, 0], [.045, .05], [.066, .11], [.058, .19], [.02, .285], [-.035, .355], [-.10, .375], [-.42, .27], [-.85, .06]];
  const elen = [0]; for (let i = 1; i < EDGE.length; i++) elen.push(elen[i - 1] + Math.hypot(EDGE[i][0] - EDGE[i - 1][0], EDGE[i][1] - EDGE[i - 1][1]));
  const eaveY = (s) => y0 + pn(s, .32, seed * 3.1) * .035 + pn(s, 1.1, seed) * .014;
  const P = (s, t, m = 0) => { const [ox, oz, nx, nz] = line(s), qx = soft(ox); const lump = noise(ox * .8 + seed * 9, oz * .8, t * 2.2) * .035 * ss(0, .3, t); let x = lerp(qx, ox, t), z = oz * t, y;
    const endLift = -sag * (1 - (qx / R) ** 2); y = lerp(y0, eaveY(s), t) + rise * (1 - Math.pow(t, pow)) + endLift * (1 - t) + lump + ridgeH * lerp(.55, 1, nz * nz) * ss(lerp(ridgeW + .16, ridgeW + .025, nz * nz), lerp(0, ridgeW - .03, nz * nz), t);
    if (m > 0) { let i = 1; while (i < EDGE.length - 1 && elen[i] < m) i++; const f = clamp((m - elen[i - 1]) / (elen[i] - elen[i - 1])), o = lerp(EDGE[i - 1][0], EDGE[i][0], f), d = lerp(EDGE[i - 1][1], EDGE[i][1], f); const w = 1 + pn(s, 1.7, seed * 2) * .10; x += nx * o; z += nz * o; y -= d * w; }
    return [x, y, z]; };
  /** surface normal by finite differences */
  const N = (s, t, m = 0) => { const e = .03, a = new THREE.Vector3(...P(s - e, t, m)), b = new THREE.Vector3(...P(s + e, t, m)); const step = m > 0 ? [P(s, 1, m + .02), P(s, 1, Math.max(0, m - .02))] : [P(s, Math.min(1, t + .02)), P(s, Math.max(.0, t - .02))]; const c = new THREE.Vector3(...step[0]), d = new THREE.Vector3(...step[1]); const n = b.sub(a).cross(c.sub(d)).normalize(); if (n.lengthSq() < .5) n.set(0, 1, 0); if (m < .28 && n.y < 0) n.negate(); return n; };
  const slope = (s) => { const a = P(s, .15), b = P(s, 1); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / .85; };
  return { P, N, L, pn, line, soft, elen, slope, ridgeW, R, y0, A, B, top: y0 + rise };
}

/** One thatched roof. o: { form, detail, seed }. Adds straw, edge, ropes, fringe, snow, icicles through the local frame h. */
export function thatchRoof(h, M, o) {
  const F = roofForm(o), r = mulberry(o.seed * 97 + 5), hi = o.detail === 2, { P, N, L, pn } = F, T = hi ? .14 : .13;
  const grey = o.tint || [1, 1, 1], colAt = (s, t, k = 1) => { const n = .86 + pn(s, 1.4, t * 5 + o.seed) * .22 + pn(s, 6, t * 3) * .08, a = pn(s, .5, t * 2 + o.seed * 5) * .5 + .5; return [n * k * grey[0] * lerp(1, .88, a), n * k * grey[1] * lerp(1, .93, a), n * k * grey[2] * lerp(1, 1.06, a)]; };
  // --- straw: top (under the snow), rounded lip, cut face, underside
  const cols = Math.round(L / (hi ? .16 : .4)), S = (i) => i / cols * L; const rows = hi ? [.0, .07, .13, .165, .25, .4, .55, .68, .78, .86, .92, .96, 1] : [0, .13, .17, .4, .65, .85, 1];
  const course = (t, s) => (hi ? .02 * ((t * 7.3 + pn(s, .7, 3) * .12) % 1) * ss(.2, .3, t) : 0);
  h.add(grid(cols, rows.length - 1, (i, j) => { const s = S(i), t = rows[j], p = P(s, t), n = N(s, t), c = course(t, s) - (t > .165 ? .004 : .01); return [p[0] + n.x * c, p[1] + n.y * c, p[2] + n.z * c, s * .92, t * F.slope(s), ...colAt(s, t)]; }, { flip: true, closed: true }), M.straw, null, { userData: { gi: false } });
  const lip = [0, F.elen[1], F.elen[2]], cut = [F.elen[2], F.elen[3], F.elen[4], F.elen[5], F.elen[6]], und = [F.elen[6], F.elen[7], F.elen[8]];
  const strip = (ms, mat, uvm, shade) => h.add(grid(cols, ms.length - 1, (i, j) => { const s = S(i), p = ms[j] ? P(s, 1, ms[j]) : P(s, .985); const w = hi && ms[j] ? pn(s, 9, ms[j] * 14 + o.seed) * .012 : 0, [, , nx, nz] = F.line(s); return [p[0] + nx * w, p[1], p[2] + nz * w, s, ms[j] * uvm, ...colAt(s, 1, shade(j))]; }, { flip: true, closed: true }), mat, null, { userData: { gi: false } });
  strip(lip, M.straw, 1, () => 1); strip(cut, M.ends, 1, (j) => [1, .95, .85, .7, .55][j]); strip(und, M.straw, 1, () => .42);
  // --- braided ridge cover
  if (hi) { const n = Math.round(L / .1), w = F.ridgeW + .02; h.add(grid(n, 4, (i, j) => { const s = i / n * L, t = j / 4 * w, p = P(s, t); const [ox] = F.line(s); return [p[0], p[1] + .012 + .014 * Math.sin(j / 4 * 3.14) + (j === 4 ? -.05 : 0) + pn(s, 5, j) * .006, p[2], F.soft(ox) + (Math.abs(ox) > F.R ? (s % 3) * .6 : 0), j / 4 * .22, ...colAt(s, .1, 1.5)]; }, { flip: true, closed: true }), M.braid, null, { userData: { gi: false } }); }

  // --- straw rope net: ropes over the ridge every ~65 cm, level ropes across them
  const cum = [0], CN = 400; for (let i = 0; i < CN; i++) { const a = P((i) / CN * L, .5), b = P((i + 1) / CN * L, .5); cum.push(cum[i] + Math.hypot(a[0] - b[0], a[2] - b[2]) + .25 * L / CN); } const nr = Math.max(8, Math.round(cum[CN] / .74 / 4) * 4), RS = Array.from({ length: nr }, (_, k) => { const q = (k + .5) / nr * cum[CN]; let i = 1; while (cum[i] < q) i++; return (i - (cum[i] - q) / (cum[i] - cum[i - 1])) / CN * L + jitter(r, .05); }), RT = [.27, .43, .585, .735, .87]; const rw = (k, t) => RS[k] + noise(t * 3.1, k * 1.7, o.seed) * .035, tw = (k, s) => RT[k] + pn(s, .8, k * 3.3 + o.seed) * .014;
  const conv = (s, t) => { const e = .1, a = P(s - e, t), b = P(s + e, t); return Math.hypot(a[0] - b[0], a[2] - b[2]) / (2 * e); };
  // --- snow cushion: thick, smooth, ropes read as soft grooves, melts back from the eave
  const edge = (s) => { const n = pn(s, .55, o.seed * 7.7) * .6 + pn(s, 1.9, o.seed * 2.2) * .28 + pn(s, 5.2, 4.4) * .10; return -.20 + n * .24; }; // border in metres from the lip, < 0 above it
  const sc = Math.round(L / (hi ? .072 : .22)), sr = hi ? 46 : 16;
  const thick = (s, t, m, sl) => { const d = edge(s) - (m > 0 ? m : (t - 1) * sl); if (d < .002) return -.012; const cv = conv(s, t), dm = dome(Math.max(0, d), .15); let g = 0;
    if (hi) { for (let k = 0; k < nr; k++) { let ds = Math.abs(s - RS[k]); ds = Math.min(ds, L - ds); if (ds * cv > .3) continue; ds = Math.abs(s - rw(k, t)); ds = Math.min(ds, L - ds) * cv; g = Math.max(g, Math.exp(-((ds / .055) ** 2)) * ss(.25, .6, cv) * ss(.03, .16, t) * lerp(.45, 1, F.line(s)[3] ** 2)); } for (let k = 0; k < RT.length; k++) g = Math.max(g, .8 * Math.exp(-(((t - tw(k, s)) * sl / .05) ** 2))); g *= clamp(.72 + pn(s, .7, t * 4 + o.seed * 5) * .6, .15, 1); }
    const p = P(s, t), n = noise(p[0] * .9 + o.seed, p[2] * .9) * .28 + noise(p[0] * 3.1, p[2] * 3.1, o.seed) * .10; const blown = hi ? ss(-.20, .12, noise(p[0] * .8 + o.seed * 3, o.seed + ns(s)) + noise(p[0] * 5, t * 22, 3) * .22) * ss(.05 + pn(s, 2.6, 5) * .025, .11, t) * ss(.21 + pn(s, 2.1, 8) * .05, .145, t) : 0; // wind has cleared the flank of the ridge cover here and there
    return T * dm * (1 + n) * (1 - g * .62) - .004 - blown * T * 1.35; }; const ns = (s) => (Math.cos(s / L * 6.283) > 0 ? 0 : 7);
  h.add(grid(sc, sr, (i, j) => { const s = i / sc * L, sl = F.slope(s), v = j / sr * (sl + edge(s) + .004); const t = Math.min(1, v / sl), m = Math.max(0, v - sl), p = P(s, t, m), n = N(s, t, m), k = thick(s, t, m, sl); const ux = n.x * .6, uy = n.y * .6 + .4, uz = n.z * .6; const l = Math.hypot(ux, uy, uz); return [p[0] + ux / l * k, p[1] + uy / l * k, p[2] + uz / l * k, s, v]; }, { flip: true, closed: true }), M.snow, null, { userData: { gi: false } });
  // --- light blocking stand-ins for the path tracer
  const gc = 40; h.add(grid(gc, 5, (i, j) => { const s = i / gc * L, t = j / 5 * .97, p = P(s, t); return [p[0], p[1] + .06, p[2], 0, 0]; }, { flip: true, closed: true }), M.giSnow, null, { userData: { giOnly: true } });
  h.add(grid(gc, 5, (i, j) => { const s = i / gc * L, p = P(s, 1, [1e-5, F.elen[2], F.elen[4], F.elen[6], F.elen[8]][Math.min(j, 4)]); if (j === 5) return [p[0] * .2, p[1] + .25, p[2] * .2, 0, 0]; return [p[0], p[1] + (j ? 0 : .05), p[2], 0, 0]; }, { flip: true, closed: true }), M.giStraw, null, { userData: { giOnly: true } });

  // --- visible rope ends: over the bare lip, down the cut face, tied to a pole under the eave
  const tie = (s) => { const p = P(s, 1, F.elen[7]); return [p[0], p[1] - .055, p[2]]; };
  { const n = hi ? 26 : 12, pts = Array.from({ length: n + 1 }, (_, i) => tie(i / n * L)); pts[n] = pts[0]; h.add(sweep(pts, .021, { sides: 6, seg: n * 3, cap: false, rough: .08, seed: o.seed }), M.wood, null, { tint: [.9, .85, .8], userData: { gi: false } }); }
  for (let k = 0; k < nr; k++) { const off = (s, t, m, d) => { const p = P(s, t, m), n = N(s, t, m); return [p[0] + n.x * d, p[1] + n.y * d, p[2] + n.z * d]; }; const s = RS[k], sl = F.slope(s), a = hi ? .55 : .35, pts = []; for (const q of [a, a * .7, a * .4, a * .15]) pts.push(off(rw(k, 1 - q / sl), 1 - q / sl, 0, .014)); for (const m of [.03, .10, .19, .285]) pts.push(off(rw(k, 1), 1, m, .016)); const e = tie(s), [, , nx, nz] = F.line(s); const p5 = P(s, 1, F.elen[5]); pts.push([p5[0] + nx * .012, p5[1] - .03, p5[2] + nz * .012], [e[0] + nx * .03, e[1] - .035, e[2] + nz * .03], [e[0] - nx * .025, e[1] - .02, e[2] - nz * .025], [e[0] - nx * .01, e[1] + .035, e[2] - nz * .01]);
    h.add(rope(pts, hi ? .0095 : .014, { seg: hi ? 26 : 11, sides: hi ? 5 : 3, seed: k }), M.rope, null, { tint: tint(r, .1, .04, .95), userData: { gi: false } });
    if (hi && r() < .7) { const l = .10 + r() * .22, x = jitter(r, .04); h.add(rope([[e[0] + nx * .03, e[1] - .03, e[2] + nz * .03], [e[0] + nx * .045 + nz * x * .4, e[1] - .03 - l * .5, e[2] + nz * .045 + nx * x * .4], [e[0] + nx * .03 + nz * x, e[1] - .03 - l, e[2] + nz * .03 + nx * x]], .0085, { seg: 5, seed: k + 50, cap: true }), M.rope, null, { userData: { gi: false } }); } }
  if (hi) { const n = Math.round(L / .3), k = RT.length - 1; const pts = Array.from({ length: n + 1 }, (_, i) => { const s = i / n * L, t = tw(k, s), p = P(s, t), q = N(s, t); return [p[0] + q.x * .012, p[1] + q.y * .012, p[2] + q.z * .012]; }); h.add(rope(pts, .0095, { seg: n * 2 }), M.rope, null, { userData: { gi: false } }); }

  // --- shaggy fringe: cards plus loose single stems
  const pos = [], uv = [], col = [], idx = []; const quad = (a, b, c, d, u0, u1, v0, v1, k, mid = null) => { const o0 = pos.length / 3; if (mid) { const [e, f] = mid; pos.push(...a, ...b, ...e, ...f, ...c, ...d); uv.push(u0, v1, u1, v1, u0, (v0 + v1) / 2, u1, (v0 + v1) / 2, u0, v0, u1, v0); idx.push(o0, o0 + 2, o0 + 1, o0 + 1, o0 + 2, o0 + 3, o0 + 2, o0 + 4, o0 + 3, o0 + 3, o0 + 4, o0 + 5); for (let i = 0; i < 6; i++) col.push(...k); } else { pos.push(...a, ...b, ...c, ...d); uv.push(u0, v1, u1, v1, u0, v0, u1, v0); idx.push(o0, o0 + 2, o0 + 1, o0 + 1, o0 + 2, o0 + 3); for (let i = 0; i < 4; i++) col.push(...k); } };
  const card = (s, w, m0, t0, len, out, k) => { const a = t0 !== null ? P(s - w / 2, t0) : P(s - w / 2, 1, m0), b = t0 !== null ? P(s + w / 2, t0) : P(s + w / 2, 1, m0), [, , nx, nz] = F.line(s), q = t0 !== null ? N(s, t0) : { x: nx, y: 0, z: nz }; const u = r() * .72, f = (p, e, g) => [p[0] + nx * e + q.x * .008, p[1] - g + q.y * .008, p[2] + nz * e + q.z * .008]; const dn = Math.sqrt(Math.max(0, 1 - out * out)) * len; const j = jitter(r, .02); quad(f(a, 0, 0), f(b, 0, 0), f(a, out * len + j, dn), f(b, out * len + j, dn), u, u + Math.min(.24, w * .62), .02, 1, k, [f(a, out * len * .62 + .008, dn * .45), f(b, out * len * .62 + .008, dn * .45)]); };
  const sh = (k) => colAt(r() * L, 1, k * (.8 + r() * .45)); const dens = hi ? 1 : .45;
  for (let i = 0, n = L / .19 * dens; i < n; i++) card(i / n * L + jitter(r, .08), .3 + r() * .12, null, 1 - .045 - r() * .03, .15 + r() * .07, .70, sh(1.05)); // lies on the last course and shoots over the lip
  for (let i = 0, n = L / .15 * dens; i < n; i++) card(i / n * L + jitter(r, .08), .28 + r() * .14, .03 + r() * .08, null, .16 + r() * .10, .30 + r() * .15, sh(1)); // hangs over the cut face
  for (let i = 0, n = L / .14 * dens; i < n; i++) card(i / n * L + jitter(r, .08), .26 + r() * .14, .20 + r() * .15, null, .13 + r() * .11, .10 + r() * .12, sh(.72)); // ragged lower edge
  for (let i = 0, n = hi ? 1500 : 0; i < n; i++) { const s = r() * L, low = r() < .5, p = low ? P(s, 1, .20 + r() * .2) : P(s, 1, .01 + r() * .14), [, , nx, nz] = F.line(s), l = .05 + Math.pow(r(), 2) * .20, a = low ? .25 + r() * .5 : .5 + r() * .5, sw = jitter(r, .6), w = .0021; const d = [nx * a - nz * sw, -(1 - a * .7), nz * a + nx * sw], g = Math.hypot(...d); const e = d.map((v, q) => p[q] + v / g * l); e[1] -= l * .12; const tx = -nz * w, tz = nx * w; quad([p[0] - tx, p[1], p[2] - tz], [p[0] + tx, p[1], p[2] + tz], [e[0] - tx * .7, e[1], e[2] - tz * .7], [e[0] + tx * .7, e[1], e[2] + tz * .7], .98, .995, .1, .9, sh(1.05)); }
  h.add(geom(pos, uv, idx, col), M.fringe, null, { userData: { gi: false } });

  // --- icicles in clusters where meltwater runs
  const ice = []; if (hi) for (let i = 0; i < 230; i++) { const s = r() * L, c = pn(s, .9, o.seed * 11) + pn(s, 3.1, 7) * .4; if (c < .12) continue; const p = P(s, 1, .24 + r() * .12), [, , nx, nz] = F.line(s), l = (.05 + Math.pow(r(), 1.8) * .30) * clamp(.4 + c * 1.1, .3, 1.15), w = .005 + l * .032; const g = grid(5, 5, (a, j) => { const q = j / 5, R = w * Math.pow(1 - q, .75) * (1 + Math.sin(q * 19 + i) * .10), t = a / 5 * 6.283; return [p[0] + nx * .012 + Math.cos(t) * R + noise(i, q * 2) * .004, p[1] - q * l + .012, p[2] + nz * .012 + Math.sin(t) * R, a / 5, q]; }, { closed: true, flip: true }); ice.push(g); }
  for (const g of ice) h.add(g, M.icicle, null, { userData: { gi: false } });
  return F;
}

/** Fieldstones bedded in clay on a vertical rectangle: x0..x1 along the frame's X, y0..y1, facing +Z. */
export function stoneFace(h, M, x0, x1, y0, y1, { seed = 1, size = .24, mat = M.stone, depth = .10, b = 1 } = {}) {
  const r = mulberry(seed * 31 + 7); let y = y0; while (y < y1 - .05) { const hh = Math.min(y1 - y, size * (.55 + r() * .5)); let x = x0 - r() * .05; while (x < x1 - .03) { let w = size * (.7 + r() * 1.05); if (x + w > x1 - .08) w = x1 - x; const g = stone(r() * 12 | 0, .55, w > .36 && mat !== M.stone ? 2 : 1); h.add(g, mat, trs(x + w / 2, y + hh / 2 + jitter(r, .015), jitter(r, .02), jitter(r, .1), jitter(r, .12), jitter(r, .10), w * 1.0, hh * 1.02, depth * 2 * (.8 + r() * .5)), { tint: tint(r, .26, .07, b), userData: { gi: false } }); x += w * .985; } y += hh * .96; }
}

/** Slat door or window (tti-sal): dark frame, hanji behind dense verticals with bands of horizontals. Centre bottom at (x, y), facing +Z. */
export function slatDoor(h, M, x, y, w, hh, { paper = M.paper[0], seed = 1, bands = 3, z = 0, open = 0 } = {}) {
  const r = mulberry(seed * 13 + 1), f = .055, D = M.dark, t = () => ({ tint: tint(r, .16, .05), userData: { gi: false } }); const L = h.sub(trs(x, y, z));
  for (const s of [-1, 1]) L.add(timber(.065, hh + .13, .10, { seed: seed + s, r: .006 }), D, trs(s * (w / 2 + .032), hh / 2, .012), { tint: tint(r, .1) }); for (const s of [0, 1]) L.add(timber(w + .16, .065, .11, { seed: seed + s + 4, r: .006 }), D, trs(0, s ? hh + .032 : -.032, .014), { tint: tint(r, .1) });
  const Q = L.sub(trs(-w / 2, 0, .035, 0, -open, 0)); const q = (a, b, W, H) => Q.add(timber(W, H, .028, { seed: seed + a * 9 + b, r: .003 }), D, trs(a, b, 0), t());
  q(f / 2, hh / 2, f, hh); q(w - f / 2, hh / 2, f, hh); q(w / 2, hh - f / 2, w - 2 * f, f); q(w / 2, f / 2, w - 2 * f, f); const iw = w - 2 * f, ih = hh - 2 * f, n = Math.max(4, Math.round(iw / .052));
  for (let i = 1; i < n; i++) Q.add(boxGeo(.011, ih, .016), D, trs(f + iw * i / n, hh / 2, .002, 0, 0, jitter(r, .003)), t());
  const by = bands === 3 ? [.10, .5, .90] : bands === 2 ? [.2, .8] : [.5]; for (const c of by) for (let k = -1.5; k <= 1.5; k++) Q.add(boxGeo(iw, .010, .014), D, trs(w / 2, f + ih * c + k * .036, .003, 0, 0, jitter(r, .002)), t());
  const pg = new THREE.PlaneGeometry(iw + .02, ih + .02); Q.add(pg, paper, trs(w / 2, hh / 2, -.010)); // pasted on the inside
  if (paper !== M.darkPaper) Q.add(new THREE.PlaneGeometry(iw, ih), M.dark, trs(w / 2, hh / 2, -.03, 0, Math.PI, 0)); // back
  Q.add(new THREE.TorusGeometry(.022, .0035, 5, 12), M.iron, trs(w - f * .55, hh * .47, .022), { userData: { gi: false } });
}
/** Double plank door of a store room. */
function plankDoor(h, M, x, y, w, hh, seed) {
  const r = mulberry(seed * 7 + 3), D = M.wood; for (const s of [-1, 1]) h.add(timber(.08, hh + .14, .12, { seed: seed + s }), D, trs(x + s * (w / 2 + .04), y + hh / 2, .012), { tint: tint(r, .1) }); for (const s of [0, 1]) h.add(timber(w + .2, .08, .12, { seed: seed + s + 4 }), D, trs(x, s ? y + hh + .04 : y - .03, .014), { tint: tint(r, .1) });
  h.add(boxGeo(w, hh, .02), M.dark, trs(x, y + hh / 2, .002), { tint: [.3, .3, .3] }); const n = 6, pw = w / n; for (let i = 0; i < n; i++) h.add(timber(pw - .006, hh - .02 - r() * .02, .026, { seed: seed * 3 + i, r: .003 }), D, trs(x - w / 2 + (i + .5) * pw, y + hh / 2, .026 + jitter(r, .003), 0, 0, jitter(r, .003)), { tint: tint(r, .22, .05, .95) });
  for (const s of [-1, 1]) for (const v of [.2, .78]) h.add(timber(w / 2 - .05, .07, .03, { seed: seed + v * 9 + s }), D, trs(x + s * w / 4, y + hh * v, .052), { tint: tint(r, .15, .04, .85) }); h.add(sweep([[x - .10, y + hh * .5, .062], [x + .12, y + hh * .5, .064]], .013, { sides: 6 }), M.iron);
}

/** House. cfg from THATCH plus { bays:[...], ... }. Returns colliders and local frame. */
export function thatchHouse(batch, M, c, cfg) {
  const r = mulberry(cfg.seed * 211 + 3), hi = c.detail === 2; let gy = 1e9, gt = -1e9; for (const a of [-.5, 0, .5]) for (const b of [-.5, 0, .5]) { const x = c.x + a * c.w * Math.cos(c.ry) + b * c.d * Math.sin(c.ry), z = c.z - a * c.w * Math.sin(c.ry) + b * c.d * Math.cos(c.ry), g = groundY(x, z); gy = Math.min(gy, g); gt = Math.max(gt, g); }
  const h = new Local(batch, trs(c.x, gt, c.z, 0, c.ry, 0)), W = c.w / 2, D = c.d / 2, drop = gt - gy + .25, py = .24, wt = 2.10, fl = .52, zf = D - .02; // py platform top, wt wall top, fl room floor
  // platform (todan) edged with fieldstones
  const px = W + .42, pz0 = -D - .30, pz1 = D + .56, pc = (pz0 + pz1) / 2, pd = pz1 - pz0; h.add(boxGeo(2 * px - .1, py + drop, pd - .1), M.clay, trs(0, (py - drop) / 2 - .012, pc), { tint: [.62, .6, .6], lm: hi ? 8 : 0 });
  const side = (f) => { f(h.sub(trs(0, 0, pz1 - .06)), px, 1); f(h.sub(trs(px - .06, 0, pc, 0, Math.PI / 2, 0)), pd / 2, 2); f(h.sub(trs(-px + .06, 0, pc, 0, -Math.PI / 2, 0)), pd / 2, 3); if (cfg.back) f(h.sub(trs(0, 0, pz0 + .06, 0, Math.PI, 0)), px, 4); };
  side((q, l, k) => stoneFace(q, M, -l, l, hi ? -.04 : -.1, py + .015, { seed: cfg.seed * 5 + k, size: hi ? .27 : .4, depth: .13, mat: M.stoneSnow }));
  h.add(stone(3, .4, 4), M.stoneSnow, trs(cfg.step ?? .2, .10, pz1 + .17, 0, .05, 0, .82, .24, .36), { tint: [1, 1, 1] });
  // walls: clay panels front, ends, back
  const wall = (q, l, k, st, windows = []) => { const y0 = py - .05; q.add(planeM(2 * l, wt + .22 - y0, k * .37 + cfg.seed, k * .21), M.clay, trs(0, (wt + .22 + y0) / 2, 0), { tint: tint(r, .08, .03, 1), lm: hi ? 10 : 0 }); if (st) stoneFace(q, M, -l, l, y0, py + st, { seed: cfg.seed * 9 + k, size: hi ? .23 : .34, depth: .055, b: .95 }); for (const w of windows) slatDoor(q, M, w[0], w[1], w[2], w[3], { paper: w[4], seed: cfg.seed + k * 3, bands: 1, z: .02 }); };
  const n = cfg.bays.length, bw = c.w / n, xs = (i) => -W + i * bw; const E = cfg.ends || [[], []];
  wall(h.sub(trs(0, 0, zf - .05)), W, 1, 0); wall(h.sub(trs(W - .05, 0, 0, 0, Math.PI / 2, 0)), D, 2, .78, E[1]); wall(h.sub(trs(-W + .05, 0, 0, 0, -Math.PI / 2, 0)), D, 3, .78, E[0]); wall(h.sub(trs(0, 0, -D + .05, 0, Math.PI, 0)), W, 4, cfg.back ? .7 : 0);
  // posts on foundation stones, purlins, rails
  const post = (x, z, k, R = .088) => { h.add(pole([x + jitter(r, .012), py + .05, z], [x + jitter(r, .012), wt + .06, z], R * 1.08, R * .92, { seed: k + cfg.seed * 10, wob: .035, sides: hi ? 11 : 7, n: 5, rough: .07 }), M.wood, null, { tint: tint(r, .14, .05, 1.05) }); if (hi) h.add(stone(k, .6), M.stone, trs(x, py + .02, z, 0, r() * 6, 0, .32, .13, .30), { tint: tint(r, .15), userData: { gi: false } }); };
  for (let i = 0; i <= n; i++) { post(xs(i), zf, i); if (cfg.back || i === 0 || i === n) post(xs(i), -D + .02, i + 9); } if (hi) for (const s of [-1, 1]) post(s * W, 0, 20 + s, .075);
  const beam = (a, b, R, k, o = {}) => h.add(pole(a, b, R, R * .95, { seed: k + cfg.seed, wob: .02, sides: hi ? 9 : 6, n: 6, rough: .05 }), M.wood, null, { tint: tint(r, .1, .04, .95), ...o });
  for (const z of [zf, -D + .02]) beam([-W - .5, wt + .10, z], [W + .5, wt + .10, z], .085, 30 + z); for (const s of [-1, 1]) { beam([s * W, wt + .02, -D - .42], [s * W, wt + .02, D + .42], .08, 40 + s); h.add(timber(.07, .09, c.d - .16, { seed: 50 + s }), M.wood, trs(s * (W - .02), py + .86, 0), { tint: tint(r, .1) }); }
  for (let i = 0; i < n; i++) { const a = xs(i) + .07, b = xs(i + 1) - .07, m = (a + b) / 2, l = b - a; const rail = (y, H = .085) => h.add(timber(l + .06, H, .10, { seed: i * 7 + y * 31 + cfg.seed, wane: .008 }), M.wood, trs(m, y, zf - .03, 0, 0, jitter(r, .006)), { tint: tint(r, .14, .05) }); rail(wt - .10); const F = h.sub(trs(0, 0, zf - .045)), kind = cfg.bays[i], y1 = kind === 'plank' ? py + .06 : fl + .02;
    if (kind === 'plank') { rail(py + .03, .1); plankDoor(F, M, m, y1 + .03, Math.min(1.25, l * .7), 1.50, cfg.seed + i); const w = Math.min(1.25, l * .7) / 2 + .1; for (const [p, q] of [[a, m - w], [m + w, b]]) stoneFace(F, M, p, q, py, py + .75, { seed: cfg.seed + i * 3 + p, size: .2, depth: .05 }); }
    else { rail(fl - .02, .1); stoneFace(F, M, a, b, py - .02, fl - .06, { seed: cfg.seed * 3 + i, size: .21, depth: .06, b: .85 }); const [pk, dw, dh] = kind; const pp = pk < 0 ? M.darkPaper : M.paper[pk]; slatDoor(F, M, m + (kind[3] || 0), fl + .06, dw, dh, { paper: pp, seed: cfg.seed * 5 + i, z: .02, open: kind[4] || 0 });
      if (kind[5]) slatDoor(F, M, m + kind[5], fl + .62, .42, .46, { paper: pp, seed: cfg.seed * 5 + i + 40, z: .02, bands: 1 }); if (hi && l > 1.6) h.add(timber(.07, wt - fl - .1, .09, { seed: i + 71 }), M.wood, trs(m + (kind[3] || 0) + (kind[3] > 0 ? -1 : 1) * (dw / 2 + .22), (wt + fl) / 2 - .03, zf - .03), { tint: tint(r, .14) }); } }
  // narrow porch boards (jjokmaru) in front of the rooms
  for (const [i0, i1] of cfg.porch || []) { const a = xs(i0) + .12, b = xs(i1 + 1) - .12, l = b - a, z0 = zf + .06, dp = .40; const nb = 3; for (let k = 0; k < nb; k++) h.add(timber(l + jitter(r, .02), .036, dp / nb - .006, { seed: k * 5 + cfg.seed + i0, r: .005 }), M.wood, trs((a + b) / 2, fl - .035 + jitter(r, .003), z0 + (k + .5) * dp / nb, jitter(r, .008), 0, jitter(r, .002)), { tint: tint(r, .18, .05, 1.25) }); h.add(timber(l, .07, .05, { seed: 8 + i0 }), M.wood, trs((a + b) / 2, fl - .09, z0 + dp - .05), { tint: tint(r, .1) });
    for (let k = 0, m = Math.max(2, Math.round(l / 1.5) + 1); k < m; k++) { const x = lerp(a + .12, b - .12, k / (m - 1)); h.add(pole([x, py - .02, z0 + dp - .06], [x, fl - .06, z0 + dp - .06], .045, .042, { seed: k + 3, wob: .008, sides: 7, n: 2 }), M.wood, null, { tint: tint(r, .15) }); } }
  // rafters: crooked round poles under the thatch
  const ov = .72, F = thatchRoof(h, M, { A: W + ov, B: D + ov, R: W + ov - (D + ov) * .80, rc: 1.05, y0: 2.40, rise: cfg.rise || 1.42, seed: cfg.seed, detail: c.detail, tint: cfg.tint }); const rn = Math.round(F.L / (hi ? .40 : .8));
  for (let i = 0; i < rn; i++) { const s = (i + .5) / rn * F.L + jitter(r, .05), a = F.P(s, 1, F.elen[6]), [, , nx, nz] = F.line(s), q = F.P(s, .45); h.add(pole([a[0] - nx * (.07 + r() * .06), a[1] - .045, a[2] - nz * (.07 + r() * .06)], [lerp(a[0], q[0], .62), a[1] + .29, lerp(a[2], q[2], .62)], .036 + r() * .012, .045, { seed: i, wob: .025, sides: hi ? 7 : 5, n: 3 }), M.wood, null, { tint: tint(r, .18, .05, .9), userData: { gi: false } }); }
  if (cfg.under) h.add(new THREE.PlaneGeometry(2 * W, 2 * D).rotateX(Math.PI / 2), M.clay, trs(0, wt + .2, 0), { userData: { giOnly: true } });
  const C = Math.cos(c.ry), Sn = Math.sin(c.ry), colliders = []; const rect = (x0, z0, x1, z1) => { const N = Math.abs(Sn * C) < .02 ? 1 : 5; const lx = (x1 - x0) / N; for (let i = 0; i < N; i++) { const pts = [[x0 + i * lx, z0], [x0 + (i + 1) * lx, z0], [x0 + i * lx, z1], [x0 + (i + 1) * lx, z1]].map(([x, z]) => [c.x + x * C + z * Sn, c.z - x * Sn + z * C]); const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]); colliders.push([Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]); } }; rect(-px, pz0, px, pz1);
  return { h, F, colliders, py, fl, zf, W, D };
}
