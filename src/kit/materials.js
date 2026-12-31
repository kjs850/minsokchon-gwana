// Materials shared by all buildings. kitMaterials() returns one cached set.
import * as THREE from 'three/webgpu';
import { Fn, texture, uv, vec2, vec3, float, mix, smoothstep, positionWorld, vertexColor, materialColor, materialRoughness, time, sin } from 'three/tsl';
import { mat, glow } from '../core/materials.js';
import * as S from '../core/surf.js';
import { surface, noises } from '../core/surf.js';
import { nz, snowy, snowMat } from '../core/snow.js';
import { drawTexture, makeCanvas, canvasTexture, mulberry, heightToNormal as toNormal } from '../core/tex.js';
import { RAD } from '../core/layout.js';

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mx = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * Dirt that follows the vertex colour written by sheet(): r = mud splashed up from below, g = rain / damp streaks, b = soot. Noise breaks the
 * edges so that it never reads as a gradient. The vertex colour multiplication of the renderer is divided out again.
 */
export function stained(m, { mud = [.42, .33, .24], damp = [.72, .66, .56], soot = [.16, .13, .11], drops = 1, height = null } = {}) { // height: [clean, dirty] world y instead of vertex colours (which then stay free for tints)
  m.vertexColors = true;
  const D = Fn(() => { const p = positionWorld, q = vec2(p.x.add(p.z.mul(.93)), p.y); const a = nz(q.mul(1 / 2.3)).toVar(), b0 = nz(q.mul(1 / 1.37).add(.31)).toVar(), b = vec3(b0.g, b0.b, b0.g).toVar(), r0 = nz(q.mul(vec2(1 / 2.6, 1 / 13))), r1 = nz(q.mul(vec2(1 / 3.7, 1 / 17)).add(.17)), run = vec3(r0.g.mul(.55).add(r1.b.mul(.45))).toVar(); const s = (height ? vec3(smoothstep(height[0], height[1], p.y), smoothstep(height[0], height[1], p.y).mul(.5), 0) : vec3(1).sub(vertexColor().rgb).div(.9)).toVar();
    const w = a.r.sub(.5).mul(.7).add(b.r.sub(.5).mul(.55)); const gate = smoothstep(.0, .12, s);
    const kM = smoothstep(.22, .78, s.x.add(w)).mul(gate.x).mul(.85).add(smoothstep(.80, .86, b.g.add(s.x.mul(.34))).mul(gate.x).mul(.55 * drops)).clamp(0, 1);
    const kD = smoothstep(.25, .85, s.y.add(run.r.sub(.5).mul(1.1)).add(b.b.sub(.5).mul(.2))).mul(gate.y);
    const kS = smoothstep(.12, .95, s.z.add(w.mul(.55))).mul(gate.z);
    return vec3(kM, kD, kS); })().toVar();
  const base = vec3(materialColor.rgb); const c = mix(mix(base, base.mul(vec3(...damp)), D.y), base.mul(.35).add(vec3(...mud).mul(.42)), D.x);
  const o = mix(c, vec3(...soot).mul(.32), D.z.mul(.94)); m.colorNode = height ? o : o.div(vertexColor().rgb.max(.05)); m.roughnessNode = mix(materialRoughness, .72, D.y.mul(.6)); return m;
}

function earthTex() { // trodden earth and lime (gangdahoe): small gravel, hairline cracks
  const n = noises(), N = 512, r = mulberry(91), G = 40, B = Array.from({ length: G * G }, () => []); for (let i = 0; i < 1500; i++) { const s = [r(), r(), .003 + Math.pow(r(), 3) * .011, r()]; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) B[((Math.floor(s[1] * G) + y + G) % G) * G + (Math.floor(s[0] * G) + x + G) % G].push(s); }
  return surface(512, 1.7, (u, v) => { const i = ((v * N) | 0) * N + ((u * N) | 0), a = n.a[i], b = n.b[i], f = n.s[i]; let k = 0, t = 0; for (const s of B[((v * G) | 0) * G + ((u * G) | 0)]) { let dx = u - s[0], dy = v - s[1]; dx -= Math.round(dx); dy -= Math.round(dy); const d = Math.hypot(dx, dy) / s[2]; if (d < 1 && 1 - d > k) { k = 1 - d; t = s[3]; } } const st = ss(0, .35, k), cr = Math.abs(a - .5) < .004 && b > .45 ? 1 : 0, d = (.78 + a * .34 + (f - .5) * .3) * (1 - cr * .4); return [mx(.205, mx(.15, .30, t), st) * d, mx(.160, mx(.14, .275, t), st) * d, mx(.115, mx(.13, .24, t), st) * d, a * 5 + b * 3 + f * 1.6 + Math.sqrt(k) * 3.2 - cr * 3, .92 - st * .12 + f * .05]; }, .8);
}
/** lime plaster over clay: trowel sweeps, a few long branching hairline cracks, repaired spots. 2.6 m */
function limeTex() { const n = noises(), N = 512, Z = 768, r = mulberry(29), c = makeCanvas(Z, Z), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, Z, Z); x.lineCap = 'round';
  const crack = (X, Y, a, L, w, d) => { while (L > 0) { const s = 5 + r() * 11; a += (r() - .5) * .75; const p = X + Math.cos(a) * s, q = Y + Math.sin(a) * s; x.lineWidth = w * (.6 + r() * .6); x.strokeStyle = `rgba(255,0,0,${.35 + r() * .5})`; for (const ox of [0, -Z, Z]) for (const oy of [0, -Z, Z]) { x.beginPath(); x.moveTo(X + ox, Y + oy); x.lineTo(p + ox, q + oy); x.stroke(); } X = p; Y = q; L -= s; if (d < 2 && r() < .06) crack(X, Y, a + (r() < .5 ? 1 : -1) * (.6 + r() * .7), L * .45, w * .7, d + 1); } };
  for (let i = 0; i < 9; i++) crack(r() * Z, r() * Z, r() * 6.3, 90 + r() * 320, 1.0, 0); const d = x.getImageData(0, 0, Z, Z).data; const st = (g, u, v, su, sv) => { const X = u * su * N, Y = v * sv * N, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, m = N - 1, A = (y0 & m) * N, B = ((y0 + 1) & m) * N, p = x0 & m, q = (x0 + 1) & m; return (g[A + p] * (1 - fx) + g[A + q] * fx) * (1 - fy) + (g[B + p] * (1 - fx) + g[B + q] * fx) * fy; };
  return surface(Z, 2.6, (u, v, i) => { const a = st(n.a, u, v, 1, 1), a2 = st(n.a, v, u, 1, 1), f = st(n.s, u, v, 2, 2), tw = st(n.b, u + a * .12, v, 1, 3), cr = d[i * 4] / 255, thin = ss(.60, .74, a2 * .7 + tw * .34), k = (.93 + (tw - .5) * .10 + (a - .5) * .22 + (f - .5) * .05) * (1 - cr * .55); return [mx(.605, .50, thin) * k, mx(.570, .435, thin) * k, mx(.500, .345, thin) * k, tw * 2.6 + f * 1.1 + a * 5 - cr * 2.6, .90 + f * .08]; }, .55); }
/** fine cloth weave normal (tileable, 6 cm) */
function weaveTex(px = 128, n = 16, deep = 1) { const h = new Float32Array(px * px); for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const u = x / px * n, v = y / px * n, o = ((u | 0) + (v | 0)) & 1; h[y * px + x] = o ? Math.sin((u % 1) * Math.PI) * 1.4 : Math.sin((v % 1) * Math.PI) * 1.2; } return toNormal(h, px, deep); }

/** woven split bamboo / willow: colour + normal */
function basketTex() { const px = 256, n = 14, h = new Float32Array(px * px), c = makeCanvas(px, px), x = c.getContext('2d'), im = x.createImageData(px, px), r = mulberry(17), T = Array.from({ length: 4 * n * n }, () => r()); for (let y = 0; y < px; y++) for (let X = 0; X < px; X++) { const u = X / px * n * 2, v = y / px * n, i = (u | 0) & 1, over = ((v | 0) + ((u / 2) | 0)) & 1; const a = i ? .35 : (over ? Math.sin((v % 1) * Math.PI) : .55 * Math.sin((v % 1) * Math.PI)), t = T[((v | 0) % n) * n + (((u / 2) | 0) % n)]; h[y * px + X] = a * 3; const k = (.35 + .75 * a) * (.75 + t * .4), q = (y * px + X) * 4; im.data[q] = 178 * k; im.data[q + 1] = 142 * k; im.data[q + 2] = 92 * k; im.data[q + 3] = 255; } x.putImageData(im, 0, 0); const map = canvasTexture(c, { repeat: true }), normalMap = toNormal(h, px, 1); for (const t of [map, normalMap]) t.repeat.set(1 / .16, 1 / .16); return { map, normalMap }; }

/**
 * Masonry of this place, whole wall height in one texture. UV in metres: u along the wall, v from the foot of the wall upwards.
 * 'wall': outer walls of the rows, 2.02 m: thin grey bricks, five courses of square blocks, thin bricks, all in wide raised lime joints. 'dam': yard walls, 1.62 m, square blocks only.
 */
export const MASONRY = { wall: { h: 2.02, courses: [.03, .11, .11, .11, .11, .20, .20, .20, .20, .20, .11, .11, .11, .11, .11, .01] }, dam: { h: 1.62, courses: [.231, .231, .231, .231, .231, .231, .234] } };
function masonryTex(kind) {
  const n = noises(), N = 512, SZ = 2048, W = 4, { h: H, courses } = MASONRY[kind], y0 = []; let y = 0; for (const c of courses) { y0.push(y); y += c; } const seedK = kind === 'dam' ? 50 : 0, R = (a, b) => { const x = Math.sin((a + seedK) * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
  const rows = courses.map((p, c) => { const thin = p < .15, plain = p < .05, L = thin ? .285 : kind === 'dam' ? .262 : .232, k = Math.round(W / L), X = []; let s = 0; const w = Array.from({ length: k }, (_, i) => .84 + R(c, i) * .32 + (kind === 'dam' && R(c, i + 90) < .14 ? .5 : 0)), t = w.reduce((a, b) => a + b, 0); for (let i = 0; i < k; i++) { X.push([s, s + w[i] / t * W]); s += w[i] / t * W; } return { p, thin, plain, X, off: R(c, 777) * L, jx: thin ? .017 : .020, jy: thin ? .024 : .019 }; });
  const at = (g, u, v, k) => g[(((v * N * k) | 0) & (N - 1)) * N + (((u * N * k) | 0) & (N - 1))]; const rowOf = new Uint8Array(SZ); for (let j = 0; j < SZ; j++) { const Y = (j + .5) / SZ * H; let c = 0; while (c < courses.length - 1 && Y >= y0[c + 1]) c++; rowOf[j] = c; }
  return surface(SZ, [W, H], (u, v) => {
    const a = at(n.a, u, v * .5, 1), b = at(n.b, u, v * .5, 2), f = at(n.s, u, v * .5, 4), c0 = at(n.c, u, v * .5, 2), Y = v * H, c = rowOf[Math.min(SZ - 1, (v * SZ) | 0)], q = rows[c]; let X = (u * W + q.off) % W; let i = Math.min(q.X.length - 1, (X / W * q.X.length) | 0); while (i > 0 && X < q.X[i][0]) i--; while (i < q.X.length - 1 && X >= q.X[i][1]) i++; const [x0, x1] = q.X[i];
    const dy = Math.min(Y - y0[c], y0[c] + q.p - Y) - q.jy - (R(c, i + 31) - .3) * .006, dx = Math.min(X - x0, x1 - X) - q.jx; let d = q.plain ? -1 : Math.min(dx, dy); if (dx < .02 && dy < .02 && !q.plain) d = Math.min(d, .018 - Math.hypot(.02 - dx, .02 - dy)); d += (b - .5) * .010 + (c0 - .5) * .006;
    const s = ss(-.002, .003, d), r0 = R(c, i + 7), r1 = R(c, i + 13), sp = at(n.s, v, u, 6); let col; const age = (.80 + a * .36), low = ss(.42, .0, Y) * (.35 + a * .5);
    if (q.thin) { const dark = r0 < .72; const k = (dark ? .15 + r1 * .10 : .27 + r1 * .10) * (.8 + b * .4); col = [k * 1.05, k * .97, k * .86]; } else if (kind === 'dam') { const k = (.165 + r0 * .15) * (.72 + b * .5) * (sp > .72 ? .7 : 1); const w = r1; col = [k * (1.0 + w * .22), k * .97, k * (.86 - w * .16)]; } else { const k = (.385 + r0 * .13) * (.82 + b * .34) * (sp > .75 ? .82 : 1), w = r1 < .03 ? .4 : 0; col = [k * (1.03 + w * .5), k * (.955 - w * .1), k * (.83 - w * .3)]; }
    const lk = (.56 + a * .12) * (.90 + f * .16) * (1 - (b < .30 ? .10 : 0)), lime = [lk, lk * .955, lk * .865]; const o = [0, 1, 2].map((k) => mx(lime[k], col[k], s) * age * (1 - low * (k === 0 ? .34 : k === 1 ? .40 : .48)));
    return [...o, (1 - s) * 5.5 + b * 2.4 + f * 1.6 + (s ? (r1 - .5) * 1.5 : 0), .88 + f * .08 - s * .05]; }, .8);
}
let _M; /** the shared set (cached) */ export const kitMaterials = () => (_M ||= createMaterials());

function createMaterials() {
  const W = () => S.oldWood(), v = { vertexColors: true }, I = { zone: 'int' }; const weave = weaveTex(); weave.repeat.set(1 / .05, 1 / .05); const bask = basketTex(), earth = earthTex(), lime = limeTex();
  // weathering of exposed timber: greyer and dustier in patches
  const weather = (m) => { const D = Fn(() => { const p = positionWorld, q = vec2(p.x.add(p.z), p.y); const a = nz(q.mul(vec2(1 / .9, 1 / 2.2))), b = nz(q.mul(vec2(1 / .12, 1 / .6))); return vec2(smoothstep(.50, .82, a.r.mul(.75).add(b.r.mul(.25))), b.b); })().toVar(); const base = vec3(materialColor.rgb); const g = base.dot(vec3(.3, .5, .2)); m.colorNode = mix(base, vec3(g).mul(vec3(1.55, 1.48, 1.38)).add(.008), D.x.mul(.5)); return m; };
  const M = {
    // outside
    wood: weather(mat({ name: 'wood', ...W(), ...v })),
    dark: mat({ name: 'door-wood', ...S.darkWood(), ...v }),
    pale: mat({ name: 'pale-wood', ...S.paleWood(), ...v }),
    floor: mat({ name: 'porch-boards', ...S.paleWood(), ...v }),
    plaster: stained(mat({ name: 'plaster', ...lime })),
    clay: stained(mat({ name: 'clay', ...S.clayWall(), color: new THREE.Color(.84, .93, 1.08) })),
    granite: stained(mat({ name: 'granite', ...S.granite(), color: new THREE.Color(1.32, 1.28, 1.20) }), { mud: [.36, .27, .19], damp: [.6, .59, .55] }),
    graniteSnow: snowy(mat({ name: 'granite-snow', ...S.granite(), color: new THREE.Color(1.32, 1.28, 1.20), ...v }), { amount: -.10 }),
    stone: mat({ name: 'stone', ...S.granite(), ...v }),
    earth: mat({ name: 'platform-earth', ...earth, ...v }),
    straw: mat({ name: 'straw', ...S.straw(), ...v }),
    strawLeaf: mat({ name: 'straw-cards', ...S.straw(), ...v, side: THREE.DoubleSide }),
    matte: mat({ name: 'matte', color: 0xffffff, roughness: .85, ...v }),
    leaf: mat({ name: 'dry-leaf', color: 0xffffff, roughness: .9, ...v, side: THREE.DoubleSide }),
    clay2: mat({ name: 'clay-tinted', ...S.clayWall(), ...v }),
    paleD: mat({ name: 'pale-wood-thin', ...S.paleWood(), ...v, side: THREE.DoubleSide }),
    fruit: mat({ name: 'fruit', color: 0xffffff, roughness: .55, ...v }),
    tileIn: mat({ name: 'tile-both', ...S.giwa(), ...v, side: THREE.DoubleSide }),
    shard: snowy(mat({ name: 'tile-shard', ...S.giwa(), ...v }), { amount: -.52, shelter: false }),
    tileSnow: snowy(mat({ name: 'tile-snow', ...S.giwa(), ...v }), { amount: -.05, shelter: false }),
    satin: mat({ name: 'satin', color: 0xffffff, roughness: .42, ...v }),
    iron: mat({ name: 'iron', color: 0x2a2624, roughness: .62, metalness: .35, ...v }),
    tile: mat({ name: 'tile', ...S.giwa(), ...v }),
    basket: mat({ name: 'basket', ...bask, color: 0xffffff, roughness: .8, ...v, side: THREE.DoubleSide }),
    snow: snowMat(),
    block: stained(mat({ name: 'block-wall', ...masonryTex('wall') })), dam: stained(mat({ name: 'yard-wall', ...masonryTex('dam') })),
    lime: mat({ name: 'lime', ...S.plaster(), color: 0xe9e4d8, ...v }),
    paper: mat({ name: 'paper', color: 0xd9d2c2, roughness: .93, ...v, side: THREE.DoubleSide }),                                 // white door paper in daylight, papers on doors
    cloth: mat({ name: 'cloth', color: 0xffffff, roughness: .82, normalMap: weave, normalScale: .5, ...v, side: THREE.DoubleSide }),
    woodSnow: snowy(mat({ name: 'wood-snow', ...W(), ...v }), { amount: .05 }), paleSnow: snowy(mat({ name: 'pale-snow', ...S.paleWood(), ...v }), { amount: .05 }), // timber lying in the open
    brown: mat({ name: 'brown-paint', ...S.oldWood(), color: new THREE.Color(1.9, 1.25, 1.0), ...v }),                                // reddish brown stained rails, boards, posts of the visitor furniture
    // open hall
    woodI: mat({ name: 'wood-int', ...W(), ...v, ...I }),
    darkI: mat({ name: 'door-wood-int', ...S.darkWood(), ...v, ...I }),
    plasterI: stained(mat({ name: 'plaster-int', ...lime, ...I })),
    floorI: mat({ name: 'hall-boards', ...S.floorWood(), ...v, ...I }),
    satinI: mat({ name: 'satin-int', color: 0xffffff, roughness: .38, ...v, ...I }),
    matteI: mat({ name: 'matte-int', color: 0xffffff, roughness: .85, ...v, ...I }),
    glazeI: mat({ name: 'glaze-int', color: 0xffffff, roughness: .16, ...v, ...I }),
    clothI: mat({ name: 'cloth-int', color: 0xffffff, roughness: .78, normalMap: weave, normalScale: .5, sheen: .35, sheenRoughness: .6, sheenColor: new THREE.Color(.5, .45, .4), ...v, ...I }),
    ironI: mat({ name: 'iron-int', color: 0x2c2826, roughness: .5, metalness: .5, ...v, ...I }),
    brassI: mat({ name: 'brass-int', color: 0x8a6430, roughness: .38, metalness: .9, ...v, ...I }),
    basketI: mat({ name: 'basket-int', ...bask, color: 0xffffff, roughness: .8, ...v, ...I, side: THREE.DoubleSide }),
    // sooty kitchen
    sootWood: mat({ name: 'soot-wood', ...S.darkWood(), color: 0x8a8078, ...v }),
    ember: glow(new THREE.Color(1, .36, .08), RAD.ember, null, { name: 'ember' }),
  };
  return M;
}
export { snowy, glow, mat, S, RAD, drawTexture, canvasTexture, makeCanvas, mulberry, Fn, texture, uv, vec2, vec3, float, mix, smoothstep, time, sin, positionWorld };
