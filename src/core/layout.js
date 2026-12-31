// Single source of truth for the world layout (metres, +Y up). Every placement comes from here.
// The place: the government office quarter (gwana) of the Korean Folk Village and the ground in front of it, measured from
// satellite imagery (plan) and 360 degree views (heights). Origin = middle of the two-storey gate Yongguamun, y = 0 = earth in front of it.
//   -Z  = in through the gate: middle yard, inner gate Jingwonmun, hall yard, main hall Dongheon, wooded hill.  (a little west of north)
//   +Z  = out into the front yard, the pavilion and the round performance ground.     +X = to the right when looking at the gate (east).
export const EYE = 1.6;

/** Earth levels. The front yard falls gently to the performance ground; three levels climb towards the hall. */
export const LEVEL = { yard: 0, arena: -.85, mid: .45, hall: 1.65, west: -2.05 };

// ------------------------------------------------------------------ roofs (all built by src/roof)
// x,z = centre of the ridge line, ry = turn about Y (0: ridge along X, front slope faces +Z; PI/2: ridge along -Z, front slope faces +X).
// hx,hz = half size of the eave rectangle (hx along the ridge). eaveY = edge of the tile bed at mid-span, ridgeY = tile bed under the ridge at mid-span (ends + sag).
// ends = [local -X end, local +X end]: 'hip' (hip-and-gable, gable plane gx from the centre) | 'gable' (straight gable with rake) | 'join' (open, runs into another roof or wall) | 'corner' (hip at the front, the back half runs into the wing roof).
// wz = [front, back] distance of the outer column lines from the ridge line, wx = [left, right] distance of the end column lines. purlinY = centre height of the outer purlins (columns, beams and brackets stop at purlinY - .12).
// eave: 'disc' round end tiles | 'lime' white lime plugs. inner = rafters are visible from inside. double = second row of square flying rafters. lod 0 walk under, 1 seen across a yard, 2 scenery.
const H = Math.PI / 2;
export const ROOFS = {
  gate:    { x: 0, z: -1.25, ry: 0, hx: 6.0, hz: 4.0, eaveY: 5.62, ridgeY: 7.42, sag: .36, lift: .56, flare: .26, gx: 4.35, ends: ['hip', 'hip'], wz: [1.8, 1.8], wx: [4.6, 4.6], purlinY: 6.02, eave: 'disc', inner: true, lod: 0 },
  rowL:    { x: -21.095, z: -1.0, ry: 0, hx: 16.355, hz: 3.7, eaveY: 3.30, ridgeY: 4.80, sag: .10, lift: .34, flare: .16, gx: 13.855, ends: ['hip', 'join'], wz: [2.35, 2.35], wx: [14.755, 16.355], purlinY: 3.36, eave: 'lime', inner: true, lod: 0 },
  rowR:    { x: 11.92, z: -1.0, ry: 0, hx: 7.18, hz: 3.7, eaveY: 3.30, ridgeY: 4.80, sag: .10, lift: .34, flare: .16, gx: 4.755, ends: ['join', 'corner'], wz: [2.35, 2.35], wx: [7.155, 5.755], purlinY: 3.36, eave: 'lime', lod: 0 },
  wingE:   { x: 16.0, z: -7.15, ry: H, hx: 6.15, hz: 3.1, eaveY: 3.30, ridgeY: 4.58, sag: .08, lift: .30, flare: .14, gx: 4.0, ends: ['join', 'hip'], wz: [2.0, 2.0], wx: [6.15, 4.85], purlinY: 3.27, eave: 'lime', lod: 0 },
  inner:   { x: 0, z: -19.0, ry: 0, hx: 5.75, hz: 4.05, eaveY: 5.42, ridgeY: 7.30, sag: .22, lift: .16, flare: 0, gx: 5.75, ends: ['gable', 'gable'], wz: [2.0, 2.0], wx: [4.25, 4.25], purlinY: 5.79, eave: 'disc', inner: true, lod: 0 },
  inL:     { x: -9.3, z: -19.2, ry: 0, hx: 4.85, hz: 3.5, eaveY: 4.62, ridgeY: 6.06, sag: .06, lift: .30, flare: .14, gx: 2.3, ends: ['corner', 'join'], wz: [2.3, 2.3], wx: [3.4, 4.85], purlinY: 4.63, eave: 'lime', lod: 0 },
  inR:     { x: 9.78, z: -19.2, ry: 0, hx: 5.32, hz: 3.5, eaveY: 4.62, ridgeY: 6.06, sag: .06, lift: .30, flare: .14, gx: 2.75, ends: ['join', 'corner'], wz: [2.3, 2.3], wx: [5.3, 3.9], purlinY: 4.63, eave: 'lime', lod: 0 },
  wingL:   { x: -11.3, z: -24.85, ry: H, hx: 5.65, hz: 2.85, eaveY: 4.62, ridgeY: 5.80, sag: .10, lift: .34, flare: .14, gx: 3.6, ends: ['join', 'hip'], wz: [1.75, 1.75], wx: [5.65, 4.35], purlinY: 4.58, eave: 'lime', lod: 0 },
  wingR:   { x: 11.8, z: -24.85, ry: H, hx: 5.65, hz: 3.3, eaveY: 4.62, ridgeY: 5.98, sag: .10, lift: .34, flare: .14, gx: 3.5, ends: ['join', 'hip'], wz: [2.0, 2.0], wx: [5.65, 4.35], purlinY: 4.66, eave: 'lime', lod: 0 },
  hall:    { x: 0, z: -43.4, ry: 0, hx: 10.6, hz: 6.2, eaveY: 6.60, ridgeY: 9.25, sag: .38, lift: .62, flare: .30, gx: 7.9, ends: ['hip', 'hip'], wz: [4.5, 4.5], wx: [8.925, 8.925], purlinY: 6.67, eave: 'disc', inner: true, double: true, lod: 0 },
  // one-bay side gates in the walls
  sideW:   { x: -14.0, z: -9.0, ry: H, hx: 1.75, hz: 1.05, eaveY: 2.95, ridgeY: 3.62, sag: .05, lift: .07, flare: 0, gx: 1.75, ends: ['gable', 'gable'], wz: [.42, .42], wx: [1.05, 1.05], purlinY: 2.84, eave: 'lime', lod: 0 },
  sideE:   { x: 14.6, z: -36.0, ry: H, hx: 1.75, hz: 1.05, eaveY: 4.15, ridgeY: 4.82, sag: .05, lift: .07, flare: 0, gx: 1.75, ends: ['gable', 'gable'], wz: [.42, .42], wx: [1.05, 1.05], purlinY: 4.04, eave: 'lime', lod: 0 },
  // inner quarters to the west: only seen over walls
  westS:   { x: -25.5, z: -19.2, ry: 0, hx: 10.9, hz: 3.3, eaveY: 4.0, ridgeY: 5.4, sag: .10, lift: .28, flare: .12, gx: 8.4, ends: ['corner', 'hip'], wz: [2.1, 2.1], wx: [9.5, 9.5], purlinY: 4.02, eave: 'lime', lod: 1 },
  westW:   { x: -33.3, z: -24.6, ry: H, hx: 5.4, hz: 3.1, eaveY: 4.0, ridgeY: 5.3, sag: .08, lift: .28, flare: .12, gx: 3.2, ends: ['join', 'hip'], wz: [1.9, 1.9], wx: [5.4, 4.0], purlinY: 4.01, eave: 'lime', lod: 2 },
  westN:   { x: -26.0, z: -42.0, ry: 0, hx: 7.0, hz: 4.0, eaveY: 5.0, ridgeY: 6.75, sag: .12, lift: .34, flare: .16, gx: 4.4, ends: ['hip', 'join'], wz: [2.6, 2.6], wx: [5.6, 7.0], purlinY: 5.12, eave: 'lime', lod: 2 },
  westM:   { x: -18.9, z: -42.0, ry: H, hx: 8.0, hz: 3.6, eaveY: 5.0, ridgeY: 6.55, sag: .12, lift: .34, flare: .16, gx: 5.6, ends: ['hip', 'hip'], wz: [2.3, 2.3], wx: [6.5, 6.5], purlinY: 5.06, eave: 'lime', lod: 2 },
  westC:   { x: -12.9, z: -47.2, ry: 0, hx: 2.9, hz: 2.3, eaveY: 5.0, ridgeY: 5.95, sag: 0, lift: 0, flare: 0, gx: 2.9, ends: ['join', 'join'], wz: [1.3, 1.3], wx: [2.9, 2.9], purlinY: 4.91, eave: 'lime', lod: 2 },
  // round the front yard
  pavilion:{ x: 11.6, z: 26.0, ry: H, hx: 4.7, hz: 3.1, eaveY: 2.35, ridgeY: 3.85, sag: .14, lift: .32, flare: .15, gx: 2.5, ends: ['hip', 'hip'], wz: [1.95, 1.95], wx: [3.6, 3.6], purlinY: 2.41, eave: 'lime', inner: true, lod: 0 },
  stable:  { x: 26.3, z: 35.0, ry: 0, hx: 5.8, hz: 4.4, eaveY: 1.85, ridgeY: 3.85, sag: .12, lift: .16, flare: 0, gx: 5.8, ends: ['gable', 'gable'], wz: [3.0, 3.0], wx: [5.0, 5.0], purlinY: 2.00, eave: 'disc', lod: 1 },
  south:   { x: 9.6, z: 88.2, ry: .17, hx: 7.6, hz: 3.7, eaveY: 2.0, ridgeY: 3.6, sag: .12, lift: .30, flare: .14, gx: 5.0, ends: ['hip', 'hip'], wz: [2.4, 2.4], wx: [6.2, 6.2], purlinY: 2.08, eave: 'lime', lod: 2 },
};

// ------------------------------------------------------------------ buildings (bodies: src/front, src/inner, src/hall, src/around)
/** Yongguamun: two-storey gate. Column lines, pillar rows, levels. The building on top is one open drum loft with a balcony all round. */
export const GATE = {
  x: [-4.6, -1.8, 1.8, 4.6], zF: .55, zB: -3.05, y: .58,                          // y = stone floor
  pillar: { h: 1.84, base: .64, top: .49 },                                       // tapered granite pillars
  floorY: 3.33,                                                                   // loft floor (top of the boards); underside of the edge beams 3.02
  balcony: { x0: -4.60, x1: 4.60, z0: -3.95, z1: 1.45, railH: .72 },              // outer edge of the balcony floor: a front and a rear gallery, no side runs (short returns to the corner columns)
  beamY: 5.43,                                                                    // top of the tie beams between the upper columns; brackets fill the gap up to the purlins
  sign: { x: .03, y: 5.35, z: 1.02, w: 2.86, h: .66, tilt: .16 },                  // name board, white on black, read from right to left
  drum: { x: 3.10, y: 4.54, z: -.55, d: 1.65, len: 1.15 },                        // big drum, axis along Z, in the right hand bay upstairs
  stair: { x: -3.71, w: .98, zTop: -1.35, zBot: -3.0 },                              // steep plank stair in the left bay, foot towards the middle yard
};
/** Long rows either side of the gate. wall lines: outer wall z = +1.35, columns on the yard side z = -3.35. */
export const ROW = { zF: 1.35, zB: -3.35, y: .60, wallTop: 2.50, colTop: 3.24, L: { x0: -35.85, x1: -4.80 }, R: { x0: 4.80, x1: 17.75 }, wing: { x0: 14.0, x1: 18.0, z0: -12.0, z1: -3.35 } };
/** Jingwonmun: inner three-bay gate, y = stone floor. */
export const INNER = { x: [-4.25, -1.7, 1.7, 4.25], zF: -17.0, zB: -21.0, zDoor: -18.35, y: 1.80, colTop: 5.66 };
/** Rows and wings round the hall yard. Outer (south) wall z = -16.9, yard columns z = -21.5; wings run north to z = -29.2. */
export const INROW = { zF: -16.9, zB: -21.5, y: 1.80, colTop: 4.51, L: { x0: -12.7, x1: -4.45 }, R: { x0: 4.45, x1: 13.65 }, wingL: { x0: -13.05, x1: -9.55, z0: -29.2, z1: -21.5 }, wingR: { x0: 9.8, x1: 13.8, z0: -29.2, z1: -21.5 } };
/** Dongheon: seven bays. y = stone platform, floorY = boards. Middle three bays open to the front. */
export const DONG = { x: [-8.925, -6.375, -3.825, -1.275, 1.275, 3.825, 6.375, 8.925], zF: -38.9, zI: -40.7, zB: -47.9, y: 2.55, floorY: 3.08, beamY: 5.72, colTop: 6.25, sign: { x: 0, y: 5.46, z: -38.45, w: 1.9, h: .72, tilt: .2 } };
export const HALL = { x0: -3.825, x1: 3.825, z0: -47.9, z1: -40.7, y0: 3.08, y1: 8.6 };   // lit room behind the open doors

/** Stone platforms (tops): x0,x1,z0,z1,y. Built by the module that owns the building. The walker stands on them. */
export const PLATFORMS = [
  { id: 'gate', x0: -4.96, x1: 4.96, z0: -4.25, z1: 1.55, y: .58 },
  { id: 'rowL', x0: -36.6, x1: -4.96, z0: -4.25, z1: 1.35, y: .60 }, { id: 'rowR', x0: 4.96, x1: 18.5, z0: -4.25, z1: 1.35, y: .60 }, { id: 'wingE', x0: 13.1, x1: 18.5, z0: -12.8, z1: -4.25, y: .60 },
  { id: 'inner', x0: -4.45, x1: 4.45, z0: -22.45, z1: -15.9, y: 1.80 },
  { id: 'inL', x0: -13.4, x1: -4.45, z0: -22.45, z1: -16.7, y: 1.80 }, { id: 'inR', x0: 4.45, x1: 14.4, z0: -22.45, z1: -16.7, y: 1.80 },
  { id: 'wingL', x0: -13.4, x1: -8.7, z0: -30.0, z1: -22.45, y: 1.80 }, { id: 'wingR', x0: 8.95, x1: 14.4, z0: -30.0, z1: -22.45, y: 1.80 },
  { id: 'hall', x0: -9.95, x1: 9.95, z0: -49.0, z1: -37.35, y: 2.55 },
];
/** Stone steps, straight flights facing +Z: from (z0, y0) down to (z1, y1) with n risers. side = sloped side stones. */
export const FLIGHTS = [
  { id: 'gate', x0: -2.7, x1: 4.0, z0: 1.55, z1: 2.25, y0: .58, y1: 0, n: 3 },
  { id: 'inner', x0: -4.42, x1: 4.42, z0: -15.9, z1: -13.92, y0: 1.80, y1: .45, n: 7, side: .42 },
  { id: 'hall', x0: -2.75, x1: 2.75, z0: -37.35, z1: -36.05, y0: 2.55, y1: 1.65, n: 5, side: .40 },
];
/** Plank ramp in front of the left row (wheelchair access) with a rail, landing beside the steps. */
export const RAMP = { x0: -14.2, x1: -4.9, landing: -2.7, z0: 1.75, z1: 3.25, y: .58 };
/** Planted strips behind kerbs along the outer walls (earth .42 under snow), and the bank with shrubs and rocks below the inner rows. */
export const BEDS = [{ x0: 4.05, x1: 18.6, z0: 1.35, z1: 2.55, y: .42, kerb: .50 }, { x0: -36.6, x1: -5.0, z0: 1.35, z1: 1.75, y: .42, kerb: .50 }];
export const BANK = { z0: -15.95, z1: -14.0, y: .86, L: [-13.5, -4.95], R: [4.95, 12.6], wall: { z: -15.95, y1: 1.80 } };   // retaining wall below INROW, bank slopes from y to LEVEL.mid

/** Block walls with a tiled cap: [x0,z0,x1,z1], y = foot, h = masonry height; the cap adds .55. Built by src/roof. */
export const WALLS = [
  { a: [-14.0, -15.8], b: [-14.0, -10.1], y: .40, h: 1.62 }, { a: [-14.0, -7.9], b: [-14.0, -4.75], y: .40, h: 1.62 },                 // middle yard | west yard, side gate between
  { a: [14.6, -30.6], b: [14.6, -34.9], y: 1.6, h: 1.62 }, { a: [14.6, -37.1], b: [14.6, -50.2], y: 1.6, h: 1.62 },                    // hall yard, east
  { a: [-13.9, -30.6], b: [-13.9, -38.6], y: 1.6, h: 1.62 }, { a: [-13.9, -38.6], b: [-10.2, -38.6], y: 1.6, h: 1.62 },                // hall yard, west
  { a: [19.2, -13.6], b: [19.2, -30.0], y: .5, h: 1.5 }, { a: [-37.6, -15.0], b: [-37.6, -4.8], y: .4, h: 1.5 },
  { a: [-9.0, 80.5], b: [22.0, 77.5], y: -1.5, h: 1.45 },                                                                              // far side of the lane behind the performance ground
];

/** Round performance ground: sand floor, rings of rough stone seats up to the rim, wooden stage with a painted backdrop on the south side. */
export const ARENA = { x: -2, z: 52.6, r0: 7.3, r1: 12.4, n: 5, floor: -1.95, rim: -.85, gap: .60 };   // the seats leave out the half angle `gap` (radians) round +Z, where the stage stands
export const STAGE = { x: -1.6, z0: 59.1, z1: 61.9, w: 8.8, y: -1.35, steps: [-3.25, 3.25], back: { z: 61.7, w: 8.6, h: 2.5 } };

/** Trees: type, x, z, h height, seed. 'zelkova' | 'maple' (slender, several limbs) | 'pine' | 'fruit' (small crooked courtyard tree). r = crown radius seen from above. */
export const TREES = [
  { type: 'zelkova', x: 3.6, z: 17.4, h: 8.6, r: 3.2, seed: 3 }, { type: 'maple', x: -5.3, z: 26.2, h: 8.2, r: 3.3, seed: 4 }, { type: 'maple', x: -.8, z: 36.2, h: 7.6, r: 2.9, seed: 5 },
  { type: 'zelkova', x: -12.2, z: 30.6, h: 9.6, r: 4.3, seed: 6 }, { type: 'zelkova', x: -20.4, z: 27.0, h: 8.8, r: 3.4, seed: 7 }, { type: 'zelkova', x: -11.4, z: 13.2, h: 9.8, r: 4.4, seed: 8 },
  { type: 'maple', x: -18.6, z: 15.6, h: 8.8, r: 3.9, seed: 9 }, { type: 'maple', x: -25.0, z: 12.0, h: 7.8, r: 3.2, seed: 10 }, { type: 'zelkova', x: -28.6, z: 21.0, h: 9.8, r: 4.6, seed: 11 },
  { type: 'zelkova', x: -30.4, z: 5.6, h: 9.4, r: 4.6, seed: 12 }, { type: 'zelkova', x: -17.4, z: 45.0, h: 11.5, r: 6.6, seed: 13 }, { type: 'maple', x: 7.6, z: 39.6, h: 8.2, r: 3.4, seed: 14 },
  { type: 'zelkova', x: 15.0, z: 18.8, h: 10.4, r: 5.0, seed: 15 }, { type: 'maple', x: 8.6, z: 12.3, h: 8.4, r: 3.2, seed: 16 }, { type: 'zelkova', x: 13.8, z: 47.5, h: 11.0, r: 5.4, seed: 17 }, { type: 'zelkova', x: 11.2, z: 58.5, h: 11.2, r: 5.2, seed: 18 },
  { type: 'zelkova', x: -14.8, z: 61.0, h: 11.0, r: 5.4, seed: 19 }, { type: 'maple', x: 3.6, z: 67.0, h: 9.4, r: 4.4, seed: 20 }, { type: 'maple', x: -6.8, z: 67.4, h: 9.0, r: 4.2, seed: 21 },
  { type: 'fruit', x: -6.4, z: -14.7, h: 3.7, r: 1.9, seed: 31 }, { type: 'fruit', x: -8.6, z: -14.3, h: 4.6, r: 2.1, seed: 32 }, { type: 'maple', x: -11.8, z: -13.4, h: 5.6, r: 2.8, seed: 33 }, { type: 'fruit', x: 6.3, z: -14.5, h: 4.0, r: 1.9, seed: 34 }, { type: 'fruit', x: 9.6, z: -14.4, h: 4.2, r: 2.0, seed: 35 },
  { type: 'pine', x: -11.4, z: -35.4, h: 5.4, r: 2.5, seed: 41 }, { type: 'fruit', x: -10.6, z: -32.4, h: 4.2, r: 2.4, seed: 42 },
];
/** Tree belts and woods (many trees, not walked into). */
export const BELTS = [{ x0: -43, x1: -29, z0: 26, z1: 64 }, { x0: 14.5, x1: 20, z0: 8, z1: 76 }, { x0: -30, x1: 12, z0: 69, z1: 77 }, { x0: 19.6, x1: 30, z0: -32, z1: 6 }, { x0: -44, x1: -37.5, z0: -14, z1: 24 }, { x0: -24, x1: -15.5, z0: -33, z1: -23.5 }];

export const PLACE = {
  pavilion: { x: 11.6, z: 26.0, x0: 9.65, x1: 13.55, z: [22.4, 24.8, 27.2, 29.6], floorY: -.02, y: -.50 },   // open pavilion: columns at x0/x1 on the four z lines, raised boards, low rail on three sides, open towards -X
  shop: { x: 12.4, z: 34.6, w: 6.6, d: 4.4, y: -.68 },                             // food stall, shingle roof, w along Z, counter faces -X
  booth: { x: 12.6, z: 14.4, w: 3.4, d: 2.4, y: -.2 },                             // small timber shed
  stable: { x: 26.3, z: 35.0, w: 10, d: 6, y: -1.4 }, ring: { x: 33, z: 55, r: 9.5, y: -1.6 },   // riding ground: lawn circle, brown rail fence
  noticeGate: { x: 6.1, z: 3.1, ry: 0 },                                           // small roofed notice board right of the gate steps
  boards: [{ x: -4.5, z: 25.1, ry: Math.PI, w: 1.28 }, { x: -7.6, z: 30.2, ry: .4, w: 1.28 }],   // brown roofed information boards beside trees
  bins: [{ x: 6.1, z: 12.4 }, { x: 2.2, z: 32.0 }],                                 // brown wooden litter boxes
  poles: [{ x: 3.5, z: 32.0, h: 8.5, posts: true }, { x: 7.4, z: 41.4, h: 7.5 }, { x: -13.6, z: 41.0, h: 7.5 }, { x: 8.6, z: 60.5, h: 7.5 }, { x: -12.6, z: 65.0, h: 7.5 }],   // grey wooden masts; posts = held between four short granite posts
  speakers: [{ x: 3.4, z: 40.9, ry: 0 }, { x: -6.4, z: 40.9, ry: 0 }, { x: -13.0, z: 46.4, ry: 1.0 }, { x: 9.2, z: 46.8, ry: -1.0 }],   // brown wooden boxes on thin posts
  logs: [{ x: -16.6, z: 40.6, ry: .5, l: 2.4 }, { x: -19.4, z: 42.4, ry: -.3, l: 2.6 }, { x: -20.8, z: 47.8, ry: 1.2, l: 2.4 }, { x: 9.6, z: 42.6, ry: -.7, l: 2.5 }, { x: 12.4, z: 53.2, ry: 1.4, l: 2.4 }, { x: -14.0, z: 27.2, ry: .2, l: 2.2 }],   // split log benches
  boulders: [{ x: -15.4, z: 43.2, s: .75 }, { x: -18.9, z: 46.6, s: .6 }, { x: 4.5, z: 17.2, s: .36 }, { x: 3.5, z: 16.4, s: .34 }, { x: -1.7, z: 36.9, s: .35 }, { x: -13.4, z: 31.6, s: .55 }, { x: -10.2, z: 14.4, s: .5 }, { x: 12.9, z: 46.4, s: .6 }],
  thatch: [{ x: 49, z: 50, ry: -1.2, w: 6, d: 3.6 }, { x: 33, z: 82.5, ry: .15, w: 12, d: 6 }, { x: 28, z: 96, ry: .2, w: 6, d: 3.6 }, { x: -40, z: 80, ry: .05, w: 8, d: 4.6 }, { x: 24, z: -10, ry: .3, w: 6.5, d: 4.2 }, { x: 33, z: -18, ry: -.3, w: 7, d: 4.2 }],
  field: { x0: 20.5, x1: 43, z0: 6, z1: 28 },
  hallYard: { racks: [{ x: 5.0, z: -32.6, ry: .25 }, { x: -4.1, z: -33.0, ry: -.35 }], chair: { x: -6.5, z: -33.6, ry: .5 }, frame: { x: -6.6, z: -30.6, ry: 1.1 }, hearth: { x: -5.0, z: -36.3 }, board: { x: 7.4, z: -36.6, ry: -.15 } },
  // evening light (not there by day): cheongsa-chorong lanterns. x, y (middle of the lantern), z; pole = stands on its own bamboo pole
  lanterns: [{ x: -1.8, y: 2.55, z: 1.32 }, { x: 1.8, y: 2.55, z: 1.32 }, { x: -1.7, y: 4.35, z: -16.55 }, { x: 1.7, y: 4.35, z: -16.55 }, { x: -1.275, y: 5.05, z: -38.45 }, { x: 1.275, y: 5.05, z: -38.45 }, { x: 9.45, y: 1.75, z: 26.0 },
    { x: -4.4, y: 1.62, z: 8.2, pole: true }, { x: 5.2, y: 1.60, z: 9.0, pole: true }, { x: -6.6, y: 1.25, z: 21.4, pole: true }, { x: 5.4, y: 1.2, z: 23.2, pole: true }, { x: -7.0, y: .95, z: 38.8, pole: true }, { x: 3.0, y: .95, z: 41.0, pole: true },
    { x: -5.45, y: .42, z: 60.25, pole: true }, { x: 2.25, y: .42, z: 60.25, pole: true }],   // the last two stand on the stage,
};

export const START = { pos: [-.2, EYE, 20.4], look: [-.1, 2.75, 0] };                // where the official 360 degree photo of the gate was taken
export const BOUNDS = [-27.5, -38.45, 13.2, 66.5];                                   // walkable rectangle (buildings, trees and walls add their own colliders)

/** Things with an explanation. x,z = middle, r = reach (m), y = height the marker points at. Texts: src/ui/text.js. */
export const SPOTS = [
  { id: 'yard', x: -4, z: 23, r: 6.5, y: 1.0 }, { id: 'gate', x: 0, z: 1.5, r: 9.5, y: 5.5 }, { id: 'drum', x: 3.2, z: -3.2, r: 4.2, y: 4.5 }, { id: 'rows', x: -11, z: -7.5, r: 6.0, y: 2.3 },
  { id: 'inner', x: 0, z: -14.6, r: 5.2, y: 5.0 }, { id: 'yamen', x: -5.6, z: -32.6, r: 4.2, y: 2.2 }, { id: 'hall', x: 0, z: -36.6, r: 6.4, y: 6.0 }, { id: 'wing', x: 8.2, z: -26.0, r: 4.0, y: 3.2 },
  { id: 'arena', x: -2, z: 47, r: 11, y: -.6 }, { id: 'pavilion', x: 9.0, z: 26.0, r: 5.2, y: 1.4 }, { id: 'hill', x: 9.6, z: -34.5, r: 4.5, y: 6 },
];

// Light. 1.0 scene unit = 100 cd/m^2, everything linear HDR. Directions are the real ones for a January full-moon evening here.
const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
export const SUN_DIR = dir(-108, -2.0);                                              // degrees right of -Z: the sun has set to the left of the gate, over the west yard
export const MOON = { az: 72, el: 13.5, size: 1.3 };                                 // rising on the right; angular diameter in degrees (a little larger than life)
export const MOON_DIR = dir(MOON.az, MOON.el);
export const RAD = { hanji: 2.6, hanjiFar: 1.7, lantern: 2.5, flame: 60, ember: 14, lampPaper: 5 };   // lit paper door | the same far away | lantern silk | flame | embers | lamp paper
export function insideHall(x, y, z) { return x > HALL.x0 && x < HALL.x1 && z > HALL.z0 && z < HALL.z1 && y > HALL.y0; }
