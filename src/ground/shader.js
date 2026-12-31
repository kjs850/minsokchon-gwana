// Materials of the ground: damp masato with puddles and thin ice, swept, trodden and untouched snow, the land outside, the stones of the seats.
import { Fn, texture, vec2, vec3, float, positionWorld, normalWorldGeometry, mix, smoothstep, time, cameraPosition, transformNormalToView, struct, materialColor, materialRoughness, materialNormal, vertexColor } from 'three/tsl';
import { mat } from '../core/materials.js'; import { nz, snowSurface } from '../core/snow.js'; import { granite } from '../core/surf.js';
import { fields, landMap, MAP, OUT } from './fields.js'; import { TILE, earthTexture, footTexture, sweepTexture, iceTexture } from './textures.js';
const Surface = struct({ alb: 'vec3', r: 'float', n: 'vec3' });
const bind = (m, fn) => { const v = fn().toVar(); m.colorNode = v.get('alb'); m.roughnessNode = v.get('r'); m.normalNode = transformNormalToView(v.get('n')); return m; };
const rot = (p, a, s) => vec2(p.x.mul(Math.cos(a)).add(p.y.mul(Math.sin(a))), p.y.mul(Math.cos(a)).sub(p.x.mul(Math.sin(a)))).mul(s);
/** packed tile sampled at angle a: [normal x, normal z (world), height, extra] */
const tile = (T, p, size, a = 0, off = 0) => { const t = texture(T, rot(p, a, 1 / size).add(off)).toVar(), n = t.rg.mul(2).sub(1).toVar(); return { n: a ? vec2(n.x.mul(Math.cos(a)).sub(n.y.mul(Math.sin(a))), n.y.mul(Math.cos(a)).add(n.x.mul(Math.sin(a)))) : n, h: t.b, x: t.a }; };
const mixT = (A, B, k) => ({ n: mix(A.n, B.n, k).toVar(), h: mix(A.h, B.h, k).toVar(), x: mix(A.x, B.x, k).toVar() });
const snowAlbedo = (s) => vec3(s.x, s.y, s.y.mul(1.032));
/** fine bumps of the snow crust */
const crust = (p, near) => { const a = nz(p.mul(1 / .37)), b = nz(p.mul(1 / .37).add(vec2(.03, 0))), c = nz(p.mul(1 / .37).add(vec2(0, .03))); return vec2(a.b.sub(b.b), a.b.sub(c.b)).mul(.26).mul(near); };

let _t; const T = () => (_t ||= { earth: earthTexture(), foot: footTexture(), sweep: sweepTexture(), ice: iceTexture() });
/** light sandy earth of this place at p; damp 0..1. returns albedo, roughness, bump height, normal */
const masato = (p, n1, n2, damp, far) => {
  const e = mixT(tile(T().earth, p, TILE.earth), tile(T().earth, p, TILE.earth * 1.31, .9, .37), smoothstep(.40, .60, n1.g).toVar());
  const base = mix(vec3(.545, .420, .268), vec3(.470, .378, .255), smoothstep(.3, .7, n1.a)).mul(mix(vec3(1.05, .985, .90), vec3(.97, 1.0, 1.04), n2.a));
  const alb = base.mul(mix(e.x.mul(1.32).add(.32), float(.98), far.mul(.8))).mul(n2.r.mul(.30).add(.85)).mul(mix(float(1), float(.64), damp)).toVar();
  return { alb, r: mix(float(.96), float(.70), damp), h: e.h, n: e.n };
};

/** Near ground. water: puddles, ice and broom marks (needs the planar reflection to be worth it) */
export function yardMaterial({ planar = null, water = true, name = 'yard' } = {}) {
  const F = fields(), t = T();
  const m = bind(mat({ name, roughness: 1 }), Fn(() => {
    const p = positionWorld.xz.toVar(), dist = cameraPosition.sub(positionWorld).length().toVar(), uvM = p.sub(vec2(MAP.x0, MAP.z0)).div(vec2(MAP.w, MAP.h)).toVar();
    const f = texture(F.A, uvM).toVar(), g = texture(F.B, uvM).toVar(); const n1 = nz(rot(p, .4, 1 / 7.7)).toVar(), n2 = nz(rot(p, 1.3, 1 / 2.3)).toVar(), n3 = nz(rot(p, 2.1, 1 / .53)).toVar(); const near = smoothstep(15, 2, dist).toVar(), far = smoothstep(7, 30, dist).toVar();
    // --- earth: dry under the eaves, damp where the snow was swept away, a wet film in the hollows, then open water
    const wetN = n1.r.sub(.5).mul(.55).add(n2.g.sub(.5).mul(.35)).toVar(), damp = smoothstep(.015, .20, f.b.add(wetN.mul(.17)).add(n3.g.sub(.5).mul(.03))).toVar();
    const E = masato(p, n1, n2, damp, far), alb = E.alb, D = f.b.add(wetN.mul(.16)).add(E.h.sub(.45).mul(-.06)).toVar(); const pud = (water ? smoothstep(.440, .468, D) : float(0)).toVar(), film = smoothstep(.20, .45, D.add(wetN.mul(.16)).add(E.h.sub(.5).mul(-.20))).toVar();
    const sw = water ? tile(t.sweep, p, TILE.sweep, .35) : null, ft = mixT(tile(t.foot, p, TILE.foot), tile(t.foot, p, TILE.foot * .87, 1.9, .43), smoothstep(.44, .56, n1.b.mul(.6).add(n2.a.mul(.4))).toVar());
    if (sw) alb.mulAssign(sw.h.sub(.5).mul(f.a).mul(.34).add(1)); alb.mulAssign(mix(1, .70, film)); alb.assign(mix(alb, alb.mul(vec3(.66, .62, .55)), pud)); const bump = mix(mix(1.35, 1.12, damp), .6, film).toVar(); const r = mix(E.r, mix(.24, .50, smoothstep(.3, .7, E.h)), film).toVar();
    // --- prints and tracks: a signed distance made crisp here
    const K = (s) => smoothstep(.42, .66, s), e = .022, k0 = K(g.b).toVar(), kx = K(texture(F.B, uvM.add(vec2(e / MAP.w, 0))).b), kz = K(texture(F.B, uvM.add(vec2(0, e / MAP.h))).b), rim = smoothstep(.22, .40, g.b).mul(k0.oneMinus()).toVar(), dn = vec2(kx.sub(k0), kz.sub(k0)).mul(smoothstep(22, 5, dist)).toVar();
    alb.mulAssign(k0.mul(.20).oneMinus().mul(rim.mul(.10).add(1))); r.assign(mix(r, r.mul(.72), k0)); const tr = g.a.mul(ft.h.oneMinus()).toVar(); // 0 untouched .. 1 pressed down
    // --- snow depth with everything that has happened to it
    const d0 = f.r.mul(.5).toVar(), depth = d0.sub(k0.mul(d0.mul(.80).min(.055))).add(rim.mul(d0.min(.012))).sub(tr.mul(d0.mul(.92).min(.062))).max(smoothstep(.026, .055, d0).mul(.036)).toVar();
    const crumb = n3.b.sub(.5).mul(.034).add(n2.b.sub(.5).mul(.020)).add(n3.g.sub(.5).mul(.018)).toVar(); if (sw) crumb.addAssign(sw.x.sub(.56).mul(f.a).mul(.030)); const thin = depth.add(crumb.mul(smoothstep(.12, .02, depth))).toVar();
    const cov = smoothstep(.010, .024, thin).mul(smoothstep(.15, .5, normalWorldGeometry.y)).toVar(), slush = smoothstep(-.012, .018, thin).mul(cov.oneMinus()).mul(pud.oneMinus()).toVar();
    // --- thin ice on the water: grows in from the shallow rim, cracked and whitened, dark open water in the middle
    const rip = vec2(0).toVar(); if (water) {
      const i1 = texture(t.ice, p.mul(1 / TILE.ice)).toVar(), i2 = texture(t.ice, rot(p, .7, 1 / .47)).toVar(); const edge = smoothstep(.62, .47, D.add(n2.b.sub(.5).mul(.10)).add(i1.b.sub(.5).mul(.14))).mul(pud).toVar(); const frost = edge.mul(smoothstep(.0, .9, i1.g.mul(.55).add(i2.g.mul(.6)))).mul(.55).add(i1.r.mul(edge).mul(.45)).clamp(0, .85).toVar();
      r.assign(mix(r, .022, pud)); alb.assign(mix(alb, vec3(.42, .44, .47), frost.mul(.60))); r.assign(mix(r, frost.mul(.42).add(.05), edge)); const w1 = nz(p.mul(1.1).add(vec2(time.mul(.03), time.mul(.02)))).rg.sub(.5); rip.assign(w1.mul(.0032).mul(edge.oneMinus()).add(vec2(i1.r.sub(i2.g), i1.g.sub(i2.b)).mul(.016).mul(edge)));
    }
    // --- snow colour: clean, packed and greyish where walked on, sandy where the shoes were dirty
    const s = snowSurface(positionWorld, normalWorldGeometry).toVar(), sa = snowAlbedo(s).toVar(); const dirt = f.g.mul(n2.r.mul(.8).add(.4)).add(ft.x.mul(g.a).mul(.55)).mul(smoothstep(.16, .03, d0).mul(.75).add(.25)).clamp(0, 1).toVar(); sa.mulAssign(mix(vec3(1), vec3(.70, .60, .47), dirt.mul(.80))); sa.mulAssign(tr.mul(.20).add(k0.mul(.26)).oneMinus()); sa.mulAssign(nz(p.mul(1 / 61)).g.sub(.5).mul(.12).add(1));
    alb.assign(mix(alb, alb.mul(.45).add(vec3(.225, .215, .205).mul(n3.r.mul(.5).add(.75))), slush.mul(.75))); r.assign(mix(r, .40, slush.mul(.6)));
    alb.assign(mix(alb, sa, cov)); r.assign(mix(r, mix(float(.93), float(.66), dirt.mul(.5).add(tr.mul(.6)).clamp(0, 1)).sub(s.z.mul(.6)), cov));
    // --- normal
    const slope = g.rg.mul(2).sub(1).mul(1.004).toVar(), bare = E.n.mul(bump).mul(far.mul(.85).oneMinus()).toVar(); if (sw) bare.addAssign(sw.n.mul(f.a).mul(.55).mul(near.mul(.7).add(.3))); bare.addAssign(ft.n.mul(.22).mul(smoothstep(.05, .3, damp)).add(dn.mul(.6)));
    const heapN = vec2(n3.g.sub(nz(rot(p, 2.1, 1 / .53).add(vec2(.05, 0))).g), n3.g.sub(nz(rot(p, 2.1, 1 / .53).add(vec2(0, .05))).g)).mul(smoothstep(.115, .20, d0)).mul(1.1); const snow = crust(p, near).add(heapN).add(ft.n.mul(g.a).mul(1.05).mul(smoothstep(.01, .05, d0))).add(dn.mul(smoothstep(.0, .09, d0).mul(.75).add(.15)));
    const nxz = mix(mix(bare, rip, pud), snow, cov).add(slope.mul(mix(pud.oneMinus().mul(.6), 1, cov)));
    r.assign(r.pow(4).add(far.mul(.05).mul(pud.oneMinus())).pow(.25)); return Surface(alb.clamp(.012, .86), r.clamp(.02, 1), vec3(nxz.x, 0, nxz.y).add(normalWorldGeometry).normalize());
  }));
  if (water) m.planar = planar; m.userData.gi = { albedo: [.42, .41, .40] }; return m;
}

/** Land outside the painted map: fields, riding ground, lanes, forest floor on the hill. */
export function landMaterial() {
  const O = landMap(); const m = bind(mat({ name: 'land', roughness: 1 }), Fn(() => {
    const P = positionWorld, p = P.xz.toVar(), dist = cameraPosition.sub(P).length().toVar(), f = texture(O, p.sub(vec2(OUT.x0, OUT.z0)).div(vec2(OUT.w, OUT.h))).toVar(); const n1 = nz(rot(p, .4, 1 / 7.7)).toVar(), n2 = nz(rot(p, 1.3, 1 / 2.3)).toVar(), n3 = nz(rot(p, 2.1, 1 / .53)).toVar(), n0 = nz(p.mul(1 / 61)).toVar(), n4 = nz(rot(p, .8, 1 / 1.37)).toVar(), n5 = nz(rot(p, .95, 1 / 23.7)).toVar(), n6 = nz(rot(p, 2.4, 1 / 97)).toVar(); const near = smoothstep(16, 3, dist).toVar(), far = smoothstep(12, 60, dist).toVar();
    // woods: everything on the hill and most of the land beyond the village
    const out = smoothstep(.2, .8, p.sub(vec2(OUT.x0 + OUT.w / 2, OUT.z0 + OUT.h / 2)).div(vec2(OUT.w / 2, OUT.h / 2)).abs().sub(.93).div(.07).x.max(p.sub(vec2(OUT.x0 + OUT.w / 2, OUT.z0 + OUT.h / 2)).div(vec2(OUT.w / 2, OUT.h / 2)).abs().sub(.93).div(.07).y).clamp(0, 1)); const steep = smoothstep(.985, .93, normalWorldGeometry.y), wood = out.mul(mix(smoothstep(.34, .60, n0.r.mul(.55).add(n6.g.mul(.45))), 1, steep.mul(.8))).mul(mix(n1.r, n5.r.mul(.6).add(n6.b.mul(.4)), far).mul(.6).add(.66)).toVar();
    const lit = f.g.max(wood).toVar(), t = f.b.toVar(), d = f.r.mul(.25).add(n0.b.sub(.5).mul(.05).mul(out)).toVar(); const E = masato(p, n1, n2, float(.75), far); const leaf = mix(vec3(.095, .072, .050), vec3(.20, .155, .105), n3.g).mul(n3.b.mul(.8).add(.6)); const grass = mix(vec3(.30, .235, .125), vec3(.19, .17, .095), n2.a); const soil = mix(E.alb, mix(leaf, grass, smoothstep(.62, .5, lit).mul(.7)), smoothstep(.25, .45, lit).mul(t.oneMinus())).toVar();
    const crumb = n3.b.sub(.5).mul(.034).add(n4.b.sub(.5).mul(.04)).add(n2.b.sub(.5).mul(.03)).add(n4.g.sub(.5).mul(.045)).add(n2.g.sub(.5).mul(.05)).mul(lit.mul(1.4).add(.55)).toVar(), thin = d.add(crumb).sub(lit.mul(.046)).sub(t.mul(n4.r.mul(.4).add(n2.r.mul(.5)).add(n1.b.mul(.3)).sub(.1)).mul(.05)).toVar(); const cov = smoothstep(.0, .030, thin).toVar(); cov.assign(mix(cov, cov.mul(.35).add(smoothstep(.015, .115, d.sub(lit.mul(.062)).add(n5.g.sub(.5).mul(.05)).add(n1.g.sub(.5).mul(.03)).add(n6.r.sub(.5).mul(.04))).mul(.65)), far));
    const s = snowSurface(P, normalWorldGeometry).toVar(), sa = snowAlbedo(s).mul(mix(vec3(1), vec3(.72, .63, .52), t.mul(n2.r).mul(.8))).mul(n0.g.sub(.5).mul(.12).add(1)); const alb = mix(soil, sa, cov); const bump = crust(p, near).add(vec2(n2.g.sub(n3.g), n2.r.sub(n3.b)).mul(t.mul(.16).add(lit.mul(.10))).mul(far.oneMinus())); const n = mix(E.n.mul(far.oneMinus()), bump, cov);
    return Surface(alb.clamp(.012, .86), mix(float(.92), float(.93).sub(s.z.mul(.6)), cov), vec3(n.x, 0, n.y).add(normalWorldGeometry).normalize());
  })); m.userData.gi = { albedo: [.62, .62, .62] }; return m;
}

/** Field stones of the seats and terraces: pale rough granite; the painted snow map decides where dust of snow lies on them. */
export function stoneMaterial() {
  const F = fields(), m = mat({ name: 'seat-stone', ...granite(), vertexColors: true }), P = positionWorld, p = P.xz; const c = Fn(() => {
    const f = texture(F.A, p.sub(vec2(MAP.x0, MAP.z0)).div(vec2(MAP.w, MAP.h))), n = nz(p.mul(1 / .53)), n2 = nz(p.mul(1 / 1.7)); const crumb = n.b.sub(.5).mul(.032).add(n2.b.sub(.5).mul(.02)).add(n.g.sub(.5).mul(.016)); return smoothstep(.006, .020, f.r.mul(.5).add(crumb).sub(normalWorldGeometry.y.oneMinus().mul(.05))).mul(smoothstep(.62, .86, normalWorldGeometry.y)); })().toVar();
  const w = nz(vec2(P.x.add(P.y.mul(1.7)), P.z.sub(P.y.mul(1.3))).mul(1 / .9)), damp = smoothstep(.42, .66, w.r.mul(.6).add(w.g.mul(.4))), s = snowSurface(P, normalWorldGeometry); const wet = mix(vec3(1), vec3(.74, .72, .69), damp);
  m.colorNode = mix(vec3(materialColor.rgb).mul(wet), snowAlbedo(s).div(vertexColor().rgb.max(.05)), c); m.roughnessNode = mix(mix(materialRoughness, float(.55), damp), .93, c); m.normalNode = mix(materialNormal, transformNormalToView(normalWorldGeometry), c.mul(.8)).normalize(); m.userData.gi = { albedo: [.42, .42, .42] }; return m;
}
