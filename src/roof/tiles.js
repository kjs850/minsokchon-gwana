// Lays cover and channel tiles, eave ends and icicles on a slope.
import { SUK_Y, wobble, at, mulberry, noise, clamp } from './kit.js';
import { buried, thickness } from './snowfield.js';
import { vec } from './shape.js';

const patch = noise(77), fine = noise(78);
export const tint = (r, u = 0, v = 0) => { const p = patch(u * .5 + 5, v * .5 + 9); return [clamp(.62 + r() * .55 + (p - .5) * .5 + (r() < .06 ? .35 : 0) - (r() < .05 ? .22 : 0), .38, 1.6), clamp(p * .6 + r() * .5 - .1, 0, 1), clamp(r() * .7 + fine(u, v) * .6 - .2, 0, 1), r()]; };

/** K = { suk, am, drip, disc, discLo, plug }: instancers. ends: 'disc' | 'lime'. rim = distance kept from open gable ends. */
export function layTiles(S, K, { seed = 1, ends = 'disc', lo = false, L = .30, expo = .145, cull = true, rim = [0, 0], max = 80, seen = null } = {}) {
  const r = mulberry(seed * 977 + 5), P = S.pitch, k0 = Math.ceil(S.u0 / P), k1 = Math.floor(S.u1 / P), j = (a) => (r() - .5) * 2 * a, sx = P / .30;
  for (let k = k0 - 1; k <= k1; k++) for (const cover of [true, false]) {
    const u = (cover ? k : k + .5) * P, m = cover ? .03 : .10; if (u < S.u0 + m + rim[0] || u > S.u1 - m - rim[1]) continue; const e = S.edge(u), top = S.top(u); let w = e, idx = 0; const drift = j(.007); if (e - top < .04) continue;
    const run = cover ? L : expo;
    while (w > top + .03 && idx < max) {
      const c = S.frame(u, Math.max(top, w - run * .4)).cos, room = (w - top) / c, len = Math.min(run, room + .05), mid = w - len * c / 2; const tone = tint(r, u + S.s * 9, mid);
      if (!(cull && idx > 1 && !(S.main && S.roof && ((S.roof.free[0] && u < S.u0 + .5) || (S.roof.free[1] && u > S.u1 - .5))) && buried(S, u, mid - len * .5, cover) && buried(S, u, mid + len * .5, cover)) && !S.hidden(u, mid)) {
        const f = S.frame(u + drift + j(.0035), mid), q = wobble(f, j(.014), j(.028), j(.010));
        if (cover) (lo ? K.sukLo : K.suk).add(at(f, 0, j(.003), 0), q.X, q.Y, q.Z, [sx < .95 ? .94 : 1 + j(.02), 1 + j(.03), len / .30], tone);
        else if (idx === 0) (lo ? K.amEave : K.drip).add(at(f, 0, j(.002), len / 2), q.X, q.Y, q.Z, [sx, 1, clamp((room - .02) / .36, .35, 1)], tone); else K.am.add(at(f, 0, j(.002), 0), q.X, q.Y, q.Z, [sx, 1, len / .145], tone);
        if (cover && idx === 0) { const g = at(f, 0, SUK_Y + .001, len / 2 + .010); if (ends === 'disc') { const a = wobble(q, j(.03), r() * 6.28, j(.03)); (lo ? K.discLo : K.disc).add(g, a.X, a.Y, a.Z, [1, 1, 1], tint(r, u, 3)); } else K.plug.add(at(f, 0, SUK_Y - .002, len / 2 - .004), q.X, q.Y, q.Z, [sx < .95 ? .94 : 1, 1, 1 + j(.4)], [.8 + r() * .4, r(), 0, r()]); }
      }
      w -= len * c; idx++;
    }
  }
}

/** Icicles below the channel tongues, in irregular clusters. */
export function hangIcicles(S, I, { seed = 1, density = 1, max = .35 } = {}) {
  const r = mulberry(seed * 131 + 9), c = noise(seed + 900), P = S.pitch;
  for (let k = Math.ceil(S.u0 / P); k < Math.floor(S.u1 / P); k++) {
    const u0 = (k + .5) * P; if (u0 < S.u0 + .12 || u0 > S.u1 - .12 || S.hidden(u0, S.edge(u0) - .1)) continue; const cl = c(u0 * .75 + 3.3) * .72 + c(u0 * 2.4 + 9) * .28, m = cl * density; let q = m > .60 ? 2 + (r() * 3 | 0) : m > .47 ? 1 + (r() * 2 | 0) : r() < .13 ? 1 : 0; const bare = thickness(S, u0, .2, 2) < 0; if (bare) q = Math.min(q + 1, 4);
    for (let i = 0; i < q; i++) {
      const big = i === 0, s = big ? (r() - .5) * .3 : (r() - .5) * 1.7, f = S.frame(u0, S.edge(u0)), as = Math.abs(s), y = .046 * as * as + .012 - .020 - .074 * Math.pow(Math.max(0, 1 - as ** 2.6), .8); const p = at(f, s * P / 2, y + .010, -.006 - r() * .012);
      const len = clamp((big ? .07 + Math.pow(r(), 1.7) * .34 : .03 + r() * r() * .16) * (.55 + m * .95), .03, max), rad = clamp(.0045 + len * .034 * (.8 + r() * .5), .004, .0165), a = r() * 6.28; I[(r() * I.length) | 0].add(p, [Math.cos(a), 0, Math.sin(a)], vec.norm([(r() - .5) * .05, 1, (r() - .5) * .05]), [-Math.sin(a), 0, Math.cos(a)], [rad, len, rad]);
    }
  }
}
