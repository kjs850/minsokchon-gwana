// HDR frame: opaque pre-pass (normal, velocity, depth) -> GTAO -> beauty -> TRAA -> bloom -> camera (lens distortion,
// lateral CA, eye-like auto exposure, vignette, tone curve, grain). Optional true-HDR canvas output.
import * as THREE from 'three/webgpu';
import { pass, mrt, output, velocity, normalView, packNormalToRGB, unpackRGBToNormal, sample, screenUV, builtinAOContext, uniform, Fn, Loop, If, vec2, vec3, vec4, float, int, instancedArray, storage, texture, mix, smoothstep, max, min, pow, log2, exp2, dot, agxToneMapping, acesFilmicToneMapping, sRGBTransferOETF, screenSize, select, luminance, frameId, hash, uint, screenCoordinate } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export class Post {
  constructor(renderer, scene, camera, { hdr = false, overlay = null } = {}) {
    this.renderer = renderer; const P = this.p = {
      ev: uniform(0), key: uniform(.17), speedUp: uniform(1.6), speedDown: uniform(.9), dt: uniform(.016), minEV: uniform(-3.2), maxEV: uniform(2.6), snap: uniform(1), auto: uniform(1),
      distort: uniform(.05), ca: uniform(.0006), vignette: uniform(.42), grain: uniform(.026), bloom: uniform(.026), halation: uniform(.010), sat: uniform(1.10), contrast: uniform(1.22), peak: uniform(hdr ? 4 : 1), sharpen: uniform(.22), fade: uniform(1), tint: uniform(new THREE.Vector3(1.0, 1.0, 1.0)), aoAmt: uniform(1), view: uniform(0),
    };
    const pre = this.pre = pass(scene, camera, { type: THREE.UnsignedByteType }); pre.transparent = false; pre.setMRT(mrt({ output: packNormalToRGB(normalView), velocity }));
    const vt = pre.getTexture('velocity'); vt.type = THREE.HalfFloatType; vt.format = THREE.RGFormat;
    const depth = pre.getTextureNode('depth'), nrm = sample((u) => unpackRGBToNormal(pre.getTextureNode().sample(u)));
    this.depth = depth; const over = overlay ? pass(overlay, camera).getTextureNode() : null; // snowflakes: drawn on their own and laid over the resolved frame, temporal AA would average them away
    const gt = this.ao = ao(depth, nrm, camera); gt.radius.value = .55; gt.scale.value = 1.15; gt.thickness.value = .8; gt.samples.value = 12; gt.resolutionScale = .75; gt.useTemporalFiltering = true;
    const beauty = this.beauty = pass(scene, camera); beauty.contextNode = builtinAOContext(mix(1, gt.getTextureNode().sample(screenUV).r, P.aoAmt));
    const aa = this.aa = traa(beauty, depth, pre.getTextureNode('velocity'), camera); aa.useSubpixelCorrection = false;
    const T = aa.getTextureNode(); this.T = T;
    // eye adaptation on the GPU: centre-weighted log average of the resolved HDR frame, highlights compressed
    const st = this.state = instancedArray(new Float32Array([.6, 0, 0, 0]), 'float');
    const MT = this.meterTex = texture(aa._resolveRenderTarget.texture); // plain texture: sampling the pass node here would trigger the whole frame
    this.meter = Fn(() => {
      const s = float(0).toVar(), w = float(0).toVar(); const X = 40, Y = 24;
      Loop({ start: int(0), end: int(X * Y), type: 'int', condition: '<' }, ({ i }) => { const g = vec2(float(i.mod(X)).add(.5).div(X), float(i.div(X)).add(.5).div(Y)); const l = luminance(MT.sample(g).level(0).rgb).clamp(1e-3, 14); const q = g.sub(vec2(.5, .52)).mul(vec2(1.25, 1.35)); const k = q.dot(q).mul(-3.4).exp().add(.12); s.addAssign(log2(l).mul(k)); w.addAssign(k); });
      const avg = s.div(w); const tgt = log2(P.key).sub(avg).mul(.34).add(.15).clamp(P.minEV, P.maxEV); const cur = st.element(int(1)); const sp = select(tgt.greaterThan(cur), P.speedUp, P.speedDown); const nx = mix(cur.add(tgt.sub(cur).mul(P.dt.mul(sp).negate().exp().oneMinus())), tgt, P.snap); st.element(int(1)).assign(nx); st.element(int(0)).assign(exp2(nx));
    })().compute(1);
    const exposure = storage(st.value, 'float', 4).toReadOnly().element(int(0));
    const bIn = Fn(() => { const c = T.sample(screenUV).rgb.toVar(); return vec4(c.div(luminance(c).div(70).add(1)), 1); })(); const bl = this.bloom = bloom(bIn, 1, .55, 0); bl.smoothWidth.value = 3; bl.threshold.value = 2.6;
    const BT = bl.getTextureNode();
    const asp = screenSize.x.div(screenSize.y);
    const tone = (c) => { // filmic curve with soft shoulder; saturation handled in a perceptual-ish way
      const x = agxToneMapping(c, float(1)).toVar(); return x; };
    const out = Fn(() => {
      const q = screenUV.sub(.5).toVar(); const r2 = q.x.mul(asp).mul(q.x.mul(asp)).add(q.y.mul(q.y)).toVar(); const zoom = float(1).add(P.distort.add(P.ca.mul(4)).mul(asp.mul(asp).add(1).mul(.25))).add(.002); // barrel, cropped so that no border shows
      const f = float(1).add(P.distort.mul(r2)).div(zoom).toVar(); const at = (k) => q.mul(f).mul(k).add(.5);
      const u0 = at(1).toVar(); const c = vec3(T.sample(at(P.ca.mul(r2).mul(4).add(1))).r, T.sample(u0).g, T.sample(at(float(1).sub(P.ca.mul(r2).mul(4)))).b).toVar();
      const px = vec2(1).div(screenSize); const nb = T.sample(u0.add(vec2(px.x, 0))).rgb.add(T.sample(u0.sub(vec2(px.x, 0))).rgb).add(T.sample(u0.add(vec2(0, px.y))).rgb).add(T.sample(u0.sub(vec2(0, px.y))).rgb).mul(.25).toVar(); const l0 = luminance(c).max(1e-4), l1 = luminance(nb).max(1e-4); c.mulAssign(l0.div(l1).pow(P.sharpen).clamp(.75, 1.35));
      if (over) { const f = over.sample(u0); c.assign(c.mul(f.a.oneMinus()).add(f.rgb)); }
      const b = BT.sample(u0).rgb; c.addAssign(b.mul(P.bloom)); c.addAssign(vec3(1, .32, .12).mul(luminance(b)).mul(P.halation));
      c.mulAssign(exposure.mul(exp2(P.ev))); const vg = float(1).div(r2.mul(P.vignette).add(1)); c.mulAssign(vg.mul(vg));
      c.mulAssign(P.tint); const Y = luminance(c); c.assign(mix(vec3(Y), c, P.sat).max(0));
      const t = tone(c).toVar(); { const L = luminance(t).max(1e-5); const L2 = pow(L.div(.36), P.contrast).mul(.36); const k = mix(L2, L, smoothstep(.45, .95, L)); t.assign(mix(vec3(L), t, 1.14).max(0).mul(k.div(L))); }
      const hi = smoothstep(.72, 1, luminance(t)).mul(log2(Y.max(1)).mul(.55).clamp(0, 1)); t.mulAssign(mix(1, P.peak, hi)); // HDR headroom for emitters
      const s = sRGBTransferOETF(t).toVar(); const id = uint(screenCoordinate.x).add(uint(screenCoordinate.y).mul(4096)).toVar(), fr = uint(frameId.mod(977)).mul(7919); const g1 = hash(id.add(fr)), g2 = hash(id.add(fr).add(91381)); const n = g1.add(g2).sub(1); const Ls = luminance(s); s.addAssign(n.mul(P.grain).mul(mix(1.25, .35, smoothstep(.05, .8, Ls)))); 
      return vec4(s.max(0).mul(P.fade), 1);
    });
    const pl = this.pipeline = new THREE.RenderPipeline(renderer); pl.outputColorTransform = false; pl.outputNode = out();
  }
  render(dt) { this.p.dt.value = Math.min(.1, dt); if (this.started) { this.meterTex.value = this.aa.getTextureNode().value; this.renderer.compute(this.meter); } this.started = true; this.pipeline.render(); }
}
