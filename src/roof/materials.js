// Materials of the roof module.
import * as THREE from 'three/webgpu';
import { Fn, attribute, texture, uv, vec2, vec3, float, mix, smoothstep, positionWorld, normalWorldGeometry, positionViewDirection, normalView, vertexColor } from 'three/tsl';
import { mat } from '../core/materials.js';
import { oldWood, darkWood, paleWood, plaster, clayWall, granite, giwa } from '../core/surf.js';
import { snowMat, snowy, nz } from '../core/snow.js';
import { makeCanvas, canvasTexture, mulberry } from '../core/tex.js';

/** Sawn log end: rings, radial drying cracks, grey weathering. UV 0..1 across the log. */
function endGrain() {
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true }), r = mulberry(5); x.fillStyle = '#ab9b84'; x.fillRect(0, 0, S, S); const ox = 118, oy = 134;
  for (let i = 34; i > 0; i--) { x.beginPath(); for (let k = 0; k <= 60; k++) { const a = k / 60 * 6.2832, q = i * 5.2 * (1 + .05 * Math.sin(a * 2 + 1) + .03 * Math.sin(a * 3 + i * .2)); x.lineTo(ox + Math.cos(a) * q, oy + Math.sin(a) * q); } x.closePath(); x.fillStyle = i % 2 ? `rgba(96,80,62,${.10 + r() * .20})` : `rgba(196,182,160,${.10 + r() * .22})`; x.fill(); }
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, l = 50 + r() * 90, q = r() * 26; x.strokeStyle = `rgba(28,19,12,${.5 + r() * .4})`; x.lineWidth = .8 + r() * 2.2; x.beginPath(); x.moveTo(ox + Math.cos(a) * q, oy + Math.sin(a) * q); x.lineTo(ox + Math.cos(a + .05) * (q + l * .5), oy + Math.sin(a + .05) * (q + l * .5)); x.lineTo(ox + Math.cos(a - .02) * (q + l), oy + Math.sin(a - .02) * (q + l)); x.stroke(); }
  for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${r() < .5 ? '40,32,26' : '190,180,165'},${r() * .16})`; x.fillRect(r() * S, r() * S, 1 + r() * 5, 1 + r() * 3); }
  return canvasTexture(c, { repeat: true });
}

/** Worn relief of the eave discs: raised parts rubbed pale, dirt in the grooves. */
function discMask() {
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true }), r = mulberry(17), C = S / 2, px = (v) => v * S; x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, S, S); x.filter = 'blur(1.6px)';
  const ring = (a, b, col) => { x.beginPath(); x.arc(C, C, px(b), 0, 7); x.arc(C, C, px(a), 0, 7, true); x.fillStyle = col; x.fill(); }; ring(.395, .475, '#d2d2d2'); ring(.355, .392, '#181818'); ring(.475, .52, '#8c8c8c');
  for (let i = 0; i < 8; i++) { x.save(); x.translate(C, C); x.rotate(i * Math.PI / 4); x.beginPath(); x.moveTo(px(.115), 0); x.bezierCurveTo(px(.17), px(-.10), px(.30), px(-.115), px(.34), 0); x.bezierCurveTo(px(.30), px(.115), px(.17), px(.10), px(.115), 0); x.fillStyle = '#bcbcbc'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#141414'; x.stroke(); x.beginPath(); x.moveTo(px(.16), 0); x.lineTo(px(.27), 0); x.lineWidth = 2.5; x.strokeStyle = '#4a4a4a'; x.stroke(); x.restore(); }
  ring(0, .085, '#c8c8c8'); ring(.085, .108, '#161616'); x.filter = 'none'; for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '210,210,210'},${r() * .16})`; x.beginPath(); x.arc(r() * S, r() * S, r() * 5, 0, 7); x.fill(); } return canvasTexture(c, { srgb: false });
}
export function roofMaterials() {
  const M = {}; const P = positionWorld;
  // ---- fired grey tiles: tone, warmth, lichen and texture offset vary per tile
  const tile = (name, extra = null) => {
    const g = giwa(), a = attribute('aT', 'vec4'), k = 1 / .9, m = mat({ name, ...g, normalScale: .30 });
    const st = uv().mul(extra ? .16 : 1).mul(k).add(vec2(a.w.mul(7.31), a.w.mul(3.17))), base = texture(g.map, st).rgb, n = nz(P.xz.mul(1 / .83).add(P.y.mul(.41))), q = uv().mul(extra ? .16 : 1).add(vec2(a.w.mul(5.7), a.w.mul(9.1))), n2 = nz(q.mul(1 / .16)), n3 = nz(q.mul(1 / .45));
    // crusts of pale lichen in small spots, more on some tiles; soot and rain streaks; a little moss in damp places
    const li = smoothstep(.50, .80, n2.g.mul(.5).add(n2.b.mul(.22)).add(n3.r.mul(.28)).add(a.z.mul(.12)).sub(.05)).mul(smoothstep(.36, .66, n.g)).toVar(), moss = smoothstep(.52, .78, n3.a.mul(.55).add(n2.b.mul(.45))).mul(smoothstep(.48, .7, n.b)).mul(.5);
    let c = base.mul(a.x).mul(mix(vec3(.95, 1, 1.07), vec3(1.10, 1, .88), a.y)); c = mix(c, vec3(.185, .19, .17), li.mul(.75)); c = mix(c, vec3(.075, .090, .042), moss); c = c.mul(smoothstep(.25, .65, n.r).mul(.28).add(.80)); if (extra) c = c.mul(extra);
    m.colorNode = c; m.roughnessNode = texture(g.roughnessMap, st).r.sub(smoothstep(.52, .70, n.a).mul(.26)).add(li.mul(.2)).clamp(.30, .95);
    snowy(m, { amount: -.22, shelter: false, slope: .62 }); m.userData.gi = { albedo: [.09, .095, .10] }; return m;
  };
  M.tile = tile('giwa-tiles'); M.disc = tile('giwa-discs', mix(float(.62), float(1.42), texture(discMask(), uv()).r));
  const vc = { vertexColors: true };
  // lime mortar of the joints, eave plugs and ridge ends: chalk white here, with grey rain marks
  const lime = (name, extra, tint) => { const g = plaster(), m = mat({ name, ...g, ...extra }), t = texture(g.map, uv().mul(1 / 2.4)).rgb.dot(vec3(.3, .5, .2)), n = nz(P.xz.add(P.y.mul(vec2(.6, 1.1))).mul(1 / .9)); m.colorNode = vec3(.76, .745, .70).mul(smoothstep(.05, .55, t).mul(.42).add(.62)).mul(smoothstep(.62, .40, n.g).mul(.30).add(.72)).mul(tint); m.userData.gi = { albedo: [.56, .55, .51] }; return m; };
  M.lime = lime('lime', vc, vertexColor().rgb); M.limeI = lime('lime-plugs', {}, float(1));
  M.plaster = mat({ name: 'rafter-plaster', ...plaster(), side: THREE.DoubleSide, ...vc }); M.plasterInt = mat({ name: 'rafter-plaster-int', ...plaster(), side: THREE.DoubleSide, zone: 'int', ...vc });
  M.wood = mat({ name: 'roof-wood', ...oldWood(), ...vc, normalScale: .7 }); M.woodInt = mat({ name: 'roof-wood-int', ...oldWood(), zone: 'int', ...vc }); M.woodD = mat({ name: 'roof-wood-2s', ...oldWood(), side: THREE.DoubleSide, ...vc });
  M.plank = mat({ name: 'gate-planks', ...oldWood(), ...vc });
  M.end = mat({ name: 'rafter-ends', map: endGrain(), roughness: .82, ...vc });
  M.iron = mat({ name: 'gate-iron', color: 0x241d19, roughness: .52, metalness: .75 });
  M.base = snowy(mat({ name: 'gate-base', ...granite(), ...vc }), { amount: -.05, shelter: false });
  { // ---- field stones: granite grain, big tone differences per stone (vertex colour), damp and mud-splashed foot
    const g = granite(); M.stone = mat({ name: 'wall-stone', ...g, ...vc, normalScale: 1.1 }); const ts = texture(g.map, uv().mul(1 / 1.1)), t = mix(ts.rgb, texture(g.map, uv().mul(1 / 1.1)).bias(3.5).rgb, .55), n = nz(P.xz.add(P.y.mul(vec2(.7, 1.3))).mul(1 / .7)); const foot = smoothstep(.42, .02, P.y.add(n.r.sub(.5).mul(.35))), mud = smoothstep(.5, .72, n.g).mul(.5);
    M.stone.colorNode = mix(t.mul(1.05), vec3(.115, .080, .050), foot.mul(.45).add(mud.mul(.35)).clamp(0, .7)).mul(foot.mul(-.25).add(1)); M.stone.roughnessNode = texture(g.roughnessMap, uv().mul(1 / 1.1)).r.sub(foot.mul(.22)).clamp(.35, .95);
    snowy(M.stone, { amount: -.62, shelter: false, slope: .45 }); M.stone.userData.gi = { albedo: [.19, .17, .145] };
    const c = clayWall(); M.clay = mat({ name: 'wall-clay', ...c, ...vc }); const ct = texture(c.map, uv().mul(1 / 1.6)).rgb; M.clay.colorNode = ct.mul(vec3(.90, 1.0, 1.22)).mul(foot.mul(-.48).add(1)).mul(n.b.mul(.35).add(.82)); M.clay.userData.gi = { albedo: [.26, .165, .09] };
  }
  M.snow = snowMat();
  { // ---- icicles: clear core, milky rim, wet
    const f = float(1).sub(normalView.dot(positionViewDirection).abs()).toVar(); M.ice = mat({ name: 'icicle', color: 0xd7e4ee, roughness: .06, transparent: true, opacity: 1, side: THREE.FrontSide, specularIntensity: 1, ior: 1.31 });
    const cloud = nz(P.xz.mul(9).add(P.y.mul(5))).g; M.ice.colorNode = mix(vec3(.60, .68, .75), vec3(.80, .84, .88), f); M.ice.opacityNode = mix(float(.34), float(.92), smoothstep(.25, .95, f)).add(cloud.sub(.5).mul(.35)).clamp(.2, .95);
  }
  return M;
}
