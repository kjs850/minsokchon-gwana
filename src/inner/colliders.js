// Where people cannot walk: [x0, z0, x1, z1]. The three passages of the gate stay open, rooms and porches are closed, the low kerb of the hall yard is free.
import { INNER, INROW, BANK, FLIGHTS, PLATFORMS } from '../core/layout.js';
import { GATE_IN } from './gate.js';
import { SOUTH, WL, WR } from './dims.js';
export function colliders() {
  const C = [], add = (x0, z0, x1, z1) => C.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)].map((v) => +v.toFixed(3))), Z = BANK.wall.z, f = FLIGHTS.find((q) => q.id === 'inner'), pl = Object.fromEntries(PLATFORMS.map((p) => [p.id, p])), rad = Math.PI / 180;
  for (const x of INNER.x) for (const z of [INNER.zF, INNER.zB]) { const r = Math.abs(x) > 3 ? .24 : .20; add(x - r, z - r, x + r, z + r); }
  const wM = GATE_IN.jambM, wS = (GATE_IN.jambO - GATE_IN.jambI) / 2, zd = INNER.zDoor;
  for (const s of [-1, 1]) { add(s * wM, zd - .14, s * GATE_IN.jambI, zd + .14); add(s * GATE_IN.jambO, zd - .14, s * 4.45, zd + .14); add(s * 4.19, INNER.zB, s * 4.45, INNER.zF); // posts, side walls
    for (const [x, d, w, a] of [[wM, -1, wM, 81], [GATE_IN.jambO, -1, wS, 77.5], [GATE_IN.jambI, 1, wS, 85.5]]) { const dx = Math.cos(a * rad) * w, dz = Math.sin(a * rad) * w; for (let i = 0; i < 3; i++) add(s * (x + d * dx * i / 3) - .03, zd - .05 - dz * i / 3, s * (x + d * dx * (i + 1) / 3) + .03, zd - .05 - dz * (i + 1) / 3); } // leaves, in three short pieces because they stand at an angle
    const S = s < 0 ? SOUTH.L : SOUTH.R; add(s * 4.45, INROW.zB - .16, s * S.p1, INROW.zF + .16); // the row itself
    add(s * 4.42, INROW.zF, s * Math.abs(s < 0 ? pl.inL.x0 : pl.inR.x1), Z + .06); // ledge above the retaining wall
    add(s * (f.x1 ?? 4.42), Z - .3, s * ((f.x1 ?? 4.42) + .42), -13.68); } // sloped side stones of the flight
  add(WL.xB - .12, WL.z[3] - .12, WL.xF + .06, WL.z[0]); add(WR.xF - .12, WR.z[3] - .12, WR.xB + .12, WR.z[0]); add(6.20, INROW.zB - .10, WR.xF, INROW.zB); // wings with porch
  add(pl.wingL.x0 - .1, pl.wingL.z0, WL.xB, Z); add(WR.xB, pl.wingR.z0, pl.wingR.x1 + .1, Z); // nobody squeezes in behind the wings
  return C;
}
