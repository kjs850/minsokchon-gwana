// Materials of the trees module. One wind field moves every flexible vertex; motion vectors get the same offset at the previous
// time so that temporal anti-aliasing stays sharp.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, varyingProperty, positionLocal, positionPrevious, positionWorld, normalLocal, vec2, vec3, vec4, float, int, mix, smoothstep, step, texture, uv, normalMap, cameraPosition, cameraProjectionMatrix, screenSize, normalViewGeometry, normalWorldGeometry, transformNormalToView, positionViewDirection, select } from 'three/tsl';
import { mat } from '../core/materials.js';
import { snowy, nz } from '../core/snow.js';
import * as bark from './bark.js';
import { HW, SWAY, ID } from './lace.js';

export const wind = { t: uniform(0), prev: uniform(0) };
export function tickWind(t) { wind.prev.value = wind.t.value; wind.t.value = t; }
/** Offset at rest position p, time t: slow gusts travelling over the yard plus a small flutter. Unit amplitude. */
export const gust = (p, t) => { const g = p.x.mul(.23).sub(p.z.mul(.17)), a = t.mul(.55).add(g).sin().mul(.5).add(.5), f = t.mul(1.7).add(p.x.mul(1.3)).add(p.z.mul(1.9)).add(p.y.mul(.8)); return vec3(f.sin().mul(.55).add(a.mul(.6)), f.mul(1.37).cos().mul(.22), f.mul(.83).cos().mul(.45).sub(a.mul(.25))).mul(a.mul(.7).add(.3)); };

/**
 * Ribbons and small solids of lace.js. px = minimum half width in pixels, keep = how much denser than its true cover a crown may look
 * far away (real trees have many times more twigs than the model).
 */
export function laceMat({ px = .32, keep = 2.2, name = 'tree-lace' } = {}) {
  const m = mat({ name, roughness: .9, side: THREE.DoubleSide, specularIntensity: .4 }), up = vec3(0, 1, 0);
  const vS = varyingProperty('float', 'vLaceS'), vN = varyingProperty('vec3', 'vLaceN'), vB = varyingProperty('vec3', 'vLaceB'), vK = varyingProperty('vec2', 'vLaceK');
  m.positionNode = Fn((_, builder) => {
    const aux = attribute('aux', 'vec4'), p = positionLocal.toVar(), hw = aux.x.mul(HW).toVar(), id = aux.z.mul(ID), kind = aux.w, sway = aux.y.mul(SWAY); const to = cameraPosition.sub(p).toVar(), dist = to.length().toVar(), V = to.div(dist).toVar(), ax = normalLocal.normalize().toVar();
    const c = ax.cross(V).toVar(), side = c.div(c.length().max(.02)).toVar(), solid = step(.75, kind);
    const w = dist.mul(px * 2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y)), r = hw.abs().toVar(), wide = r.max(w), live = smoothstep(id.mul(.8), id.mul(1.2).add(.001), r.div(wide).mul(keep)), h = wide.mul(live).mul(hw.sign()).toVar();
    vS.assign(hw.sign()); vN.assign(mix(V.sub(ax.mul(ax.dot(V))).add(vec3(0, .02, 0)).normalize(), ax, solid)); vB.assign(side); vK.assign(vec2(kind, r));
    const off = side.mul(h).mul(solid.oneMinus()).add(gust(p, wind.t).mul(sway)).toVar(); if (builder.needsPreviousData()) positionPrevious.addAssign(off.add(gust(p, wind.prev).sub(gust(p, wind.t)).mul(sway)));
    return p.add(off);
  })();
  const kind = vK.x, thick = smoothstep(.02, .07, vK.y), n = Fn(() => { const s = vS.clamp(-1, 1), rod = vN.mul(s.mul(s).oneMinus().max(.04).sqrt()).add(vB.mul(s)), snow = rod.add(up.mul(.9)); return mix(mix(rod, snow, smoothstep(.2, .4, kind)), vN, step(.75, kind)).normalize(); })();
  // trunks of the wood: long streaks and patches of paler bark
  const p = positionWorld, streak = nz(vec2(p.x.add(p.z).mul(2.6), p.y.mul(.42))).r.sub(.5).mul(1.1).add(nz(vec2(p.x.sub(p.z).mul(.9), p.y.mul(.6))).g.sub(.5).mul(.9)); const t = attribute('tone', 'vec4').rgb;
  m.colorNode = Fn(() => { const c = t.mul(t); return vec4(c.mul(streak.mul(thick).mul(step(.25, kind).oneMinus()).add(1).clamp(.45, 1.6)), 1); })();
  m.normalNode = Fn(() => { const v = transformNormalToView(n).normalize().toVar(), d = v.dot(positionViewDirection); return v.add(positionViewDirection.mul(float(.12).sub(d).max(0))).normalize(); })();
  m.userData.gi = { albedo: [.15, .13, .11] }; return m;
}
/** Pine needles made of single triangles, instanced: soft normals that never face away from the viewer. */
export function needleMat(name = 'tree-needle') {
  const m = mat({ name, vertexColors: true, roughness: .62, specularIntensity: .45, side: THREE.DoubleSide }); m.positionNode = Fn((_, builder) => { const aux = attribute('aux', 'vec2'), p = positionLocal.toVar(), off = gust(p, wind.t).mul(aux.y).toVar(); if (builder.needsPreviousData()) positionPrevious.addAssign(gust(p, wind.prev).mul(aux.y)); return p.add(off); })();
  const n = normalViewGeometry, v = positionViewDirection; m.normalNode = n.add(v.mul(float(.35).sub(n.dot(v)).max(0))).normalize(); m.userData.gi = { albedo: [.05, .07, .03] }; return m;
}
/** Red pine: grey plates at the foot, orange papery bark above. Vertex colour: red = blend 0..1, green = damp dark foot. */
export function pineBark() {
  const A = bark.pineFoot(), B = bark.pineTop(), m = mat({ name: 'pine-bark', roughness: .93, specularIntensity: .5 }), k = Fn(() => { const c = attribute('color', 'vec3'), n = nz(uv().mul(vec3(1, 1, 0).xy.mul(1.7))); return smoothstep(.32, .68, c.r.add(n.g.sub(.5).mul(.75)).add(n.r.sub(.5).mul(.5))); })().toVar(); const u2 = uv();
  m.colorNode = Fn(() => { const c = attribute('color', 'vec3'), a = texture(A.map, u2).rgb, b = texture(B.map, u2).rgb, n = nz(positionWorld.xy.add(positionWorld.zy).mul(.31)); return vec4(mix(a, b, k).mul(n.r.sub(.5).mul(.7).add(1)).mul(mix(float(1), float(.62), c.g)), 1); })();
  m.normalNode = normalMap(mix(texture(A.normalMap, u2), texture(B.normalMap, u2), k), float(1.1)); m.userData.gi = { albedo: [.17, .10, .07] }; return snowy(m, { amount: -.12, shelter: false });
}
/** Underside of the needle pads (closed by a sheet that carries a needle picture, real tufts hang in front of it). */
export function underMat() { const m = mat({ name: 'tree-under', vertexColors: true, roughness: .85, specularIntensity: .4 }), t = bark.thicket(); m.colorNode = texture(t, positionWorld.xz.add(positionWorld.y.mul(.6)).mul(1.35)); m.userData.gi = { albedo: [.06, .07, .04] }; return m; }
/** All broad-leaved bark: projected from three sides (no seams on forks and roots). aux.x = layer of the array, aux.y = damp and moss 0..1, colour = tint. */
export function barkMat() {
  const T = bark.barkArray(), m = mat({ name: 'tree-bark', roughness: .93, specularIntensity: .45 }), n = normalWorldGeometry, aux = attribute('aux', 'vec2'), tint = attribute('color', 'vec3'), layer = int(aux.x.add(.5)), q = positionWorld.mul(select(aux.x.greaterThan(1.5), float(1.9), float(.95)));
  const w0 = n.abs().pow(4), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar(), U = [q.zy.add(.37), q.xz.add(.11), q.xy], tap = (t) => U.map((u) => texture(t, u).depth(layer).rgb); const c = tap(T.map), k = tap(T.normal).map((x) => x.xy.mul(2).sub(1));
  m.colorNode = Fn(() => { const p = positionWorld, wet = aux.y, moss = smoothstep(.52, .72, nz(p.xz.add(p.y.mul(.4)).mul(.8)).r.add(n.z.mul(-.06))).mul(wet).mul(.55), big = nz(vec2(p.x.add(p.z).mul(.5), p.y.mul(.33))).r.sub(.5).mul(.5).add(1); const b = c[0].mul(w.x).add(c[1].mul(w.y)).add(c[2].mul(w.z)).mul(tint).mul(big); return vec4(mix(b.mul(wet.mul(.42).oneMinus()), vec3(.070, .082, .036), moss), 1); })();
  const wn = n.add(vec3(0, k[0].y, k[0].x).mul(w.x).add(vec3(k[1].x, 0, k[1].y).mul(w.y)).add(vec3(k[2].x, k[2].y, 0).mul(w.z)).mul(1.15)).normalize(); m.normalNode = transformNormalToView(wn).normalize(); m.userData.gi = { albedo: [.15, .135, .115] }; return snowy(m, { amount: -.02, shelter: false, slope: .5 });
}
