// Real-time path traced global illumination.
// All static geometry -> BVH on the GPU -> progressive compute path tracing into (a) lightmaps for big flat surfaces and
// (b) three nested irradiance volumes (hall interior, the row of courtyards, the whole place) for everything else. Results are HDR (rgba16f) and refine live.
import * as THREE from 'three/webgpu';
import { Fn, If, attribute, texture, texture3D, uniform, vec3, float, vec4, positionWorld, normalWorld, normalWorldGeometry, normalView, positionViewDirection, cameraWorldMatrix, roughness, clearcoatRoughness, clearcoatNormalView, mix, smoothstep, pow4, pmremTexture, luminance } from 'three/tsl';
import { buildBVH } from './bvh.js';
import { gather } from './gather.js';
import { buildCharts } from './lightmap.js';
import { TRACE, RESOLVE_LM, RESOLVE_VOL } from './tracer.wgsl.js';
import { installGI } from '../core/gihooks.js';
import { HALL } from '../core/layout.js';

export const giUniforms = { sky: uniform(new THREE.Color(1, 1, 1)), art: uniform(new THREE.Color(1, 1, 1)), spec: uniform(1), on: uniform(1) };

// Volumes, finest first: each one lies inside the next and blends into it over `blend` metres. They share one set of 3D textures, stacked along z (off = first slice).
const VOLS = {
  int: { min: [-4.7, 2.7, -48.3], max: [4.7, 8.6, -37.5], res: [47, 30, 54], blend: [.5, .3, .6], push: .08, id: 1 },
  mid: { min: [-15, -.35, -50.2], max: [15, 9.1, 8.2], res: [72, 23, 140], blend: [1.2, .6, 1.4], push: .15, id: 2 },
  ext: { min: [-45, -2.7, -56], max: [30, 11.7, 80], res: [88, 17, 160], blend: null, push: .28, id: 3 },
}, ATLAS = [0, 1].map((k) => Math.max(...Object.values(VOLS).map((v) => v.res[k]))); { let z = 0; for (const v of Object.values(VOLS)) { v.off = z; z += v.res[2]; v.excl = null; } ATLAS.push(z); }
/** Fires flicker: their light swells and fades a little; everything else stays steady. One uniform per fire handed to build(). */
export const flicker = Object.fromEntries(['hearth', 'brazier', 'candle', 'lamp', 'paperlamp'].map((k) => [k, uniform(1)]));

export class GI {
  constructor(renderer) { this.renderer = renderer; this.dev = renderer.backend.device; this.frame = 0; this.samples = 0; this.vol = {}; this.done = false; }
  _buf(arr, usage) { const b = this.dev.createBuffer({ size: Math.max(16, Math.ceil(arr.byteLength / 4) * 4), usage: usage | GPUBufferUsage.COPY_DST, mappedAtCreation: true }); new Uint8Array(b.getMappedRange()).set(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength)); b.unmap(); return b; }
  _zero(bytes) { return this.dev.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC }); }
  _tex2(w, h) { const t = new THREE.StorageTexture(w, h); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; this.renderer.initTexture(t); return t; }
  _tex3(r) { const t = new THREE.Storage3DTexture(...r); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.generateMipmaps = false; this.renderer.initTexture(t); return t; }
  _view(t) { const g = this.renderer.backend.get(t).texture; return g.createView(); }

  async build(scene, { skyData, spots = [], fires = [] }) {
    this.fires = fires; const d = this.dev, t0 = performance.now(), S = GPUBufferUsage.STORAGE, log = (...a) => console.log('[gi]', ...a);
    this.charts = buildCharts(scene); const c = this.charts; const t1 = performance.now();
    const g = gather(scene); const t2 = performance.now(); const bvh = buildBVH(g.P); const t3 = performance.now();
    const tri = new Float32Array(g.nTri * 12), tu = new Uint32Array(tri.buffer);
    for (let i = 0; i < g.nTri; i++) { const s = bvh.order[i] * 9, o = i * 12, P = g.P; for (let k = 0; k < 3; k++) { tri[o + k] = P[s + k]; tri[o + 4 + k] = P[s + 3 + k] - P[s + k]; tri[o + 8 + k] = P[s + 6 + k] - P[s + k]; } tu[o + 3] = g.T[bvh.order[i]]; }
    const mats = new Float32Array(g.mats.length * 8); g.mats.forEach((m, i) => mats.set([...m.a, m.dbl, ...m.e, 0], i * 8));
    const inHall = (l) => { const c = [0, 1, 2].map((k) => l.v0[k] + (l.e1[k] + l.e2[k]) / 3); return c[0] > HALL.x0 - .1 && c[0] < HALL.x1 + .1 && c[2] < HALL.z1 + .02 && c[2] > HALL.z0 && c[1] > HALL.y0 - .1 ? 1 : 0; };
    for (const l of g.lights) l.zone = inHall(l); g.lights.sort((a, b) => a.zone - b.zone); this.extPower = g.lights.reduce((s, l) => s + (l.zone ? 0 : l.power), 0); // outdoor emitters first, so either zone is one CDF range
    let cum = 0; const L = new Float32Array(Math.max(1, g.lights.length) * 16); g.lights.forEach((l, i) => { cum += l.power; L.set([...l.v0, cum, ...l.e1, l.area, ...l.e2, l.dbl, ...l.rad, l.zone], i * 16); }); this.power = cum;
    log(`tris ${g.nTri}, nodes ${bvh.count} depth ${bvh.depth}, lights ${g.lights.length} (power ${cum.toFixed(0)}, outdoor ${this.extPower.toFixed(0)}), charts ${c.count}, texels ${(c.texels / 1e3) | 0}k atlas ${c.W}x${c.H} scale ${c.scale.toFixed(2)}`);
    log(`ms: charts ${(t1 - t0) | 0} gather ${(t2 - t1) | 0} bvh ${(t3 - t2) | 0}`);
    this.lights = g.lights; this.nLights = g.lights.length;
    // sky
    const sw = skyData.width, sh = skyData.height, half = new Uint16Array(sw * sh * 4); let ga = [0, 0, 0], gn = 0;
    for (let i = 0; i < sw * sh; i++) { for (let k = 0; k < 3; k++) half[i * 4 + k] = THREE.DataUtils.toHalfFloat(skyData.data[i * 4 + k]); half[i * 4 + 3] = 15360; if (((i / sw) | 0) > sh * .52) { gn++; for (let k = 0; k < 3; k++) ga[k] += skyData.data[i * 4 + k]; } }
    this.skyAvg = ga.map((v) => v / gn);
    { // open-country light for everything outside the volumes: irradiance along +-x, +-y, +-z from the sky plus a snowy ground
      const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], E = D.map(() => [0, 0, 0]); const add = (up) => { for (let j = 0; j < sh; j += 2) { const el = ((j + .5) / sh - .5) * Math.PI, dw = Math.cos(el) * (Math.PI / sh) * (2 * Math.PI / sw) * 4; if ((el > 0) === !up) continue; for (let i = 0; i < sw; i += 2) { const a = ((i + .5) / sw - .5) * 2 * Math.PI, d = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], o = (j * sw + i) * 4; D.forEach((n, q) => { const c = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; if (c > 0) for (let k = 0; k < 3; k++) E[q][k] += (up ? skyData.data[o + k] : E[2][k] * .74 / Math.PI) * c * dw; }); } } }; add(true); add(false); this.open = E; } const env = d.createTexture({ size: [sw, sh], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); d.queue.writeTexture({ texture: env }, half, { bytesPerRow: sw * 8 }, [sw, sh]);
    const sp = new Float32Array(24 * 12); this.nSpots = Math.min(24, spots.length);
    spots.slice(0, 24).forEach((s, i) => { const dl = Math.hypot(...s.dir), co = Math.cos(s.angle), ci = Math.cos(s.angle * (1 - (s.penumbra ?? 0.6))); const col = s.color || [1, 1, 1]; sp.set([...s.pos, ci, ...s.dir.map((v) => v / dl), co, ...col.map((v) => v * s.intensity), s.skip ?? 0.3], i * 12); });
    const uni = GPUBufferUsage.UNIFORM;
    const B = { nodes: this._buf(bvh.nodes, S), tris: this._buf(tri, S), mats: this._buf(mats, S), lights: this._buf(L, S), spots: this._buf(sp, uni), texels: this._buf(c.list, S), charts: this._buf(c.chartData, S) };
    this.lmAcc = this._zero(c.texels * 48);
    const mod = d.createShaderModule({ code: TRACE }); const info = await mod.getCompilationInfo(); info.messages.filter((m) => m.type === 'error').forEach((m) => console.error('WGSL', m.lineNum, m.message));
    const smp = d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat' });
    const mk = async (entryPoint) => d.createComputePipelineAsync({ layout: 'auto', compute: { module: mod, entryPoint } });
    const [pl, pp] = await Promise.all([mk('lm'), mk('probe')]);
    const ubo = () => d.createBuffer({ size: 144, usage: uni | GPUBufferUsage.COPY_DST });
    const g0 = (p, u) => d.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: { buffer: B.nodes } }, { binding: 2, resource: { buffer: B.tris } }, { binding: 3, resource: { buffer: B.mats } }, { binding: 4, resource: { buffer: B.lights } }, { binding: 5, resource: env.createView() }, { binding: 6, resource: smp }, { binding: 7, resource: { buffer: B.spots } }] });
    const ul = ubo(); this.jobs = [];
    this.jobs.push({ name: 'lm', pipe: pl, u: ul, g0: g0(pl, ul), g1: d.createBindGroup({ layout: pl.getBindGroupLayout(1), entries: [{ binding: 0, resource: { buffer: B.texels } }, { binding: 1, resource: { buffer: B.charts } }, { binding: 2, resource: { buffer: this.lmAcc } }] }), total: c.texels, pos: 0, passes: 0, weight: 1.5 });
    for (const [k, v] of Object.entries(VOLS)) {
      const n = v.res[0] * v.res[1] * v.res[2]; v.acc = this._zero(n * 64); const u = ubo();
      this.jobs.push({ name: k, vol: v, pipe: pp, u, g0: g0(pp, u), g1: d.createBindGroup({ layout: pp.getBindGroupLayout(1), entries: [{ binding: 2, resource: { buffer: v.acc } }] }), total: n, pos: 0, passes: 0, weight: 2 });
      this.vol[k] = v;
    }
    this.volTex = [0, 1, 2, 3].map(() => this._tex3(ATLAS));
    this.lmTex = [0, 1, 2].map(() => this._tex2(c.W, c.H));
    // resolve pipelines
    const rl = d.createShaderModule({ code: RESOLVE_LM }), rv = d.createShaderModule({ code: RESOLVE_VOL });
    this.rl = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: rl, entryPoint: 'main' } }); this.rv = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: rv, entryPoint: 'main' } });
    this.rlU = d.createBuffer({ size: 16, usage: uni | GPUBufferUsage.COPY_DST });
    this.rlG = d.createBindGroup({ layout: this.rl.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.rlU } }, { binding: 1, resource: { buffer: B.texels } }, { binding: 2, resource: { buffer: B.charts } }, { binding: 3, resource: { buffer: this.lmAcc } }, ...this.lmTex.map((t, i) => ({ binding: 4 + i, resource: this._view(t) }))] });
    for (const v of Object.values(VOLS)) { const u = this._buf(new Uint32Array([...v.res, v.off]), uni); v.rg = d.createBindGroup({ layout: this.rv.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: { buffer: v.acc } }, ...this.volTex.map((t, i) => ({ binding: 2 + i, resource: this._view(t) }))] }); }
    this._install(); log(`ready in ${(performance.now() - t0) | 0} ms`);
  }
  /** Trace up to `paths` paths. Returns when submitted (no CPU wait). */
  step(paths = 400000, bounces = 6) {
    const d = this.dev, enc = d.createCommandEncoder(); const wsum = this.jobs.reduce((s, j) => s + j.weight * j.total, 0); this.frame++;
    for (const j of this.jobs) {
      const want = Math.max(64, Math.floor(paths * j.weight * j.total / wsum)); const per = Math.max(1, Math.floor(want / j.total)); const count = Math.min(j.total - j.pos, Math.max(64, Math.ceil(want / per / 64) * 64));
      const a = new ArrayBuffer(144), u = new Uint32Array(a), f = new Float32Array(a); u.set([this.frame, j.pos, count, per, this.nLights, this.nSpots, bounces]); f[7] = this.power;
      if (j.vol) { const v = j.vol; f.set(v.min, 8); f.set(v.max.map((m, i) => (m - v.min[i]) / v.res[i]), 12); u.set([...v.res, v.id], 16); f.set(v.excl ? v.excl[0] : [1, 1, 1], 20); f.set(v.excl ? v.excl[1] : [-1, -1, -1], 24); }
      f.set(this.skyAvg.map((v) => v * 0.12), 28); f[31] = this.extPower; d.queue.writeBuffer(j.u, 0, a);
      const p = enc.beginComputePass(); p.setPipeline(j.pipe); p.setBindGroup(0, j.g0); p.setBindGroup(1, j.g1); p.dispatchWorkgroups(Math.ceil(count / 64)); p.end();
      j.pos += count; j.spp = (j.spp || 0) + per * count / j.total; if (j.pos >= j.total) { j.pos = 0; j.passes++; }
    }
    d.queue.submit([enc.finish()]); this.samples = this.jobs[0].spp;
  }
  /** resolves when the GPU has finished everything submitted so far */
  idle() { return this.dev.queue.onSubmittedWorkDone(); }
  resolve() {
    const d = this.dev, enc = d.createCommandEncoder(); const sigma = Math.max(0.72, 2.0 / Math.pow(Math.max(1, this.samples), 0.22));
    const a = new ArrayBuffer(16); new Uint32Array(a)[0] = this.charts.texels; new Float32Array(a)[1] = sigma; d.queue.writeBuffer(this.rlU, 0, a);
    const p = enc.beginComputePass(); p.setPipeline(this.rl); p.setBindGroup(0, this.rlG); const wg = Math.ceil(this.charts.texels / 64); p.dispatchWorkgroups(Math.min(65535, wg), Math.ceil(wg / 65535));
    p.setPipeline(this.rv); for (const v of Object.values(VOLS)) { p.setBindGroup(0, v.rg); p.dispatchWorkgroups(...v.res.map((r) => Math.ceil(r / 4))); } p.end(); d.queue.submit([enc.finish()]);
  }
  _install() {
    const gu = giUniforms, lm = this.lmTex, V = this.vol;
    // Geomerics-style non-linear L1 reconstruction: d = mean direction (|d|<=1)
    const near = (p, q, r) => p.sub(vec3(...q)).length().div(r).pow(2).negate().exp(), art = () => { let k = float(1); for (const f of this.fires.slice(0, 8)) if (flicker[f.kind]) k = k.add(near(positionWorld, f.pos, f.reach || 2.2).mul(flicker[f.kind].sub(1))); return gu.art.mul(k); };
    const lobe = (d, n) => { const l = d.length().clamp(1e-4, 0.98).toVar(), a = float(1).sub(l).div(l.add(1)); const q = n.dot(d.div(l)).mul(.5).add(.5).clamp(0, 1); const p = l.mul(2).add(1); return a.add(a.oneMinus().mul(p.add(1)).mul(q.pow(p))); };
    const volE = (v, p, n) => { const r = v.res, q = p.sub(vec3(...v.min)).div(vec3(...v.max.map((m, i) => m - v.min[i]))).mul(vec3(...r)).clamp(vec3(.5), vec3(...r.map((k) => k - .5))), uvw = q.add(vec3(0, 0, v.off)).div(vec3(...ATLAS)).toVar(); const s = (i) => texture3D(this.volTex[i], uvw).level(0);
      return s(0).rgb.mul(lobe(s(2).xyz, n)).mul(gu.sky).add(s(1).rgb.mul(lobe(s(3).xyz, n)).mul(art())).mul(Math.PI); };
    const O = this.open.map((c) => vec3(...c)), open = (n) => { const q = n.mul(n), pick = (a, b, c) => c.greaterThan(0).select(O[a], O[b]); return pick(0, 1, n.x).mul(q.x).add(pick(2, 3, n.y).mul(q.y)).add(pick(4, 5, n.z).mul(q.z)); };
    const edge = (v, p) => { const d = p.sub(vec3(...v.min)).min(vec3(...v.max).sub(p)).div(vec3(...v.blend)); return smoothstep(0, 1, d.x.min(d.y).min(d.z)); };
    this.volumeIrradiance = Fn(([pos, nrm]) => { const E = vec3(0).toVar(), rest = float(1).toVar(); for (const v of [V.int, V.mid]) { const w = edge(v, pos).mul(rest).toVar(); If(w.greaterThan(0), () => { E.addAssign(volE(v, pos.add(nrm.mul(v.push)), nrm).mul(w)); rest.subAssign(w); }); }
      If(rest.greaterThan(0), () => { const X = V.ext, u = smoothstep(0, 1, pos.x.sub(X.min[0]).min(float(X.max[0]).sub(pos.x)).min(pos.z.sub(X.min[2])).min(float(X.max[2]).sub(pos.z)).div(5).min(float(X.max[1]).sub(pos.y).div(2))).toVar(); const e = vec3(0).toVar(); If(u.greaterThan(0), () => { e.assign(volE(X, pos.add(nrm.mul(X.push)), nrm).mul(u)); }); e.addAssign(open(nrm).mul(gu.sky).mul(u.oneMinus())); E.addAssign(e.mul(rest)); }); return E; });
    const lightmapE = (n) => { const uv = attribute('lmuv', 'vec2'); const S = texture(lm[0], uv).level(0).rgb, A = texture(lm[1], uv).level(0).rgb, d = texture(lm[2], uv).level(0).xyz.toVar(); const k = lobe(d, n).div(lobe(d, normalWorldGeometry).max(.05)).clamp(.25, 2.5); return S.mul(gu.sky).add(A.mul(art())).mul(k); };
    this.lightmapE = lightmapE;
    const self = this; self.probes = { ext: null, int: null }; const black = new THREE.CubeTexture(); black.isRenderTargetTexture = true;
    installGI({
      irradiance: () => vec3(0),
      specular(builder, zone) {
        const hasLM = builder.geometry && builder.geometry.hasAttribute('lmuv'); const n = normalWorld;
        const E = (hasLM ? Fn(() => lightmapE(n))() : self.volumeIrradiance(positionWorld, n)).toVar(); E.assign(mix(vec3(...self.skyAvg).mul(gu.sky).mul(Math.PI * .8), E, gu.on)); builder.context.irradiance.addAssign(E);
        const probe = zone === 'int' ? self.probeInt : self.probeExt; const planar = builder.material.planar; const rad = (nv, r) => { const R = pow4(r).mix(positionViewDirection.negate().reflect(nv), nv).normalize().transformDirection(cameraWorldMatrix); return probe.sample(R, r); };
        // reflection normalisation: rough reflections follow the local light level instead of the probe's
        const Ep = probe.irradiance(n); const ratio = luminance(E).div(luminance(Ep).max(1e-3)).clamp(0, 1.6);
        const norm = (r) => mix(float(1), ratio, smoothstep(.12, .6, r)); const spec = rad(normalView, roughness).mul(norm(roughness)).toVar();
        if (planar) spec.assign(planar.radiance({ N: normalWorld, rough: roughness, fallback: spec }));
        builder.context.radiance.addAssign(spec.mul(gu.spec));
        const L = builder.context.lightingModel; if (L && L.clearcoatRadiance) L.clearcoatRadiance.addAssign(rad(clearcoatNormalView, clearcoatRoughness).mul(gu.spec));
      },
    });
  }
}

/** Box/plane parallax-corrected GGX-prefiltered reflection probe captured from the live scene. */
export class Probe {
  constructor(renderer, position, bounds, size = 256) {
    this.renderer = renderer; this.position = new THREE.Vector3(...position); this.bounds = bounds; this.size = size; this.nodes = []; this.gen = new THREE.PMREMGenerator(renderer);
    const c = new THREE.Scene(); c.background = new THREE.Color(0, 0, 0); this.value = this.gen.fromScene(c, 0, .1, 10, { size }).texture; this.i = 0; this.rt = [null, null];
  }
  /** Double buffered: the scene being captured samples the previous capture, which yields multi-bounce specular. */
  capture(scene) { const k = this.i ^= 1; this.rt[k] = this.gen.fromScene(scene, 0, 0.05, 1500, { size: this.size, position: this.position, renderTarget: this.rt[k] }); this.value = this.rt[k].texture; for (const n of this.nodes) n.value = this.value; }
  _node(dir, r) { const n = pmremTexture(this.value, dir, r); this.nodes.push(n); return n; }
  sample(R, r) { const b = this.bounds; let dir = R; if (b) { const p = positionWorld, rr = R; const a = vec3(...b.max).sub(p).div(rr), c = vec3(...b.min).sub(p).div(rr); const m = a.max(c), ahead = (v) => v.lessThan(0).select(1e3, v); /* outside the box a plane can lie behind the ray: ignore it */ const t = ahead(m.x).min(ahead(m.y)).min(ahead(m.z)); dir = p.add(rr.mul(t)).sub(vec3(...this.position.toArray())).normalize(); } return this._node(dir, r); }
  irradiance(n) { return this._node(n, float(1)).mul(Math.PI); }
}
