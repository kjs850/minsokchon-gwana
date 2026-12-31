// Where walls, columns and openings of the rows and wings stand (world metres), read off views 20890 h0/h60/h300 and 20891 h120/h180/h240.
import { INROW, ROOFS } from '../core/layout.js';
export const Y = INROW.y, ZS = INROW.zF, ZY = INROW.zB;                       // platform, outer south wall, yard columns
export const TOP = { row: ROOFS.inL.purlinY - .12, wingL: ROOFS.wingL.purlinY - .12, wingR: ROOFS.wingR.purlinY - .12 };
/** south wall, distances from the axis: posts and window centres; the row starts beside the gate column */
export const SOUTH = { p0: 4.42, L: { p1: 12.7, posts: [6.64, 8.74, 10.72], win: [5.51, 7.63, 9.74] }, R: { p1: 13.65, posts: [6.64, 8.74, 10.95], win: [5.51, 7.63, 9.86, 12.2] }, ww: 1.14, sill: 3.475, wh: .465, foot: 3.30 };
export const YARD = { sill: 1.99, lintel: 3.51, band: 3.63, beam: 3.87, colL: [-4.50, -6.26, -8.60, -9.55], colR: [4.50, 6.20], opL: [[-5.80, -4.58], [-7.97, -6.79]], opR: [[4.58, 5.81]], back: -18.95 };
/** left wing: columns on x = xF, one open boarded bay, two heated rooms */
export const WL = { xF: INROW.wingL.x1, xB: INROW.wingL.x0, z: [-21.5, -24.0, -26.58, -29.2], fl: 2.08, room: 2.17, op: [[-25.82, -24.78], [-28.42, -27.30]], back: -12.75, dais: -12.15 };
/** right wing: columns on x = xF, narrow boarded porch, room fronts on x = xW, open corner hall towards the row */
export const WR = { xF: INROW.wingR.x0, xW: 10.8, xB: INROW.wingR.x1, z: [-21.5, -23.5, -26.36, -29.2], fl: 2.17, op: [[-28.36, -27.04], [-25.62, -24.36]], back: 13.45, hallB: 12.7, zW: -20.5, opRow: [6.95, 8.12] };
