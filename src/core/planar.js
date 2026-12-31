// Planar reflection for the (almost) flat wet ground (plane y = this.y, set to the ground level near the viewer). The mirrored scene is rendered once in HDR with depth and mips;
// surfaces then integrate a GGX lobe over it stochastically (hit distance from the reflected depth buffer), which gives
// contact hardening and the long vertical streaks of real wet asphalt. TRAA resolves the noise.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniform, texture, vec2, vec3, vec4, float, int, positionWorld, cameraPosition, screenCoordinate, interleavedGradientNoise, fract, mix, smoothstep, normalize, cross, select, sqrt, max, log2 } from 'three/tsl';

export class PlanarReflection {
  constructor(renderer, { scale = 0.6 } = {}) {
    this.renderer = renderer; this.scale = scale; this.hidden = []; this.shown = [];
    const rt = this.rt = new THREE.RenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 0 }); rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.name = 'planar'; rt.depthTexture = new THREE.DepthTexture(8, 8, THREE.FloatType);
    this.cam = new THREE.PerspectiveCamera(); this.vp = uniform(new THREE.Matrix4()); this.ivp = uniform(new THREE.Matrix4()); this.on = uniform(0); this.frame = uniform(0); this.resY = uniform(600); this.samples = 7; this.y = 0;
  }
  update(scene, camera) {
    const r = this.renderer, s = r.getDrawingBufferSize(new THREE.Vector2()); const w = Math.max(8, Math.round(s.x * this.scale)), h = Math.max(8, Math.round(s.y * this.scale)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); this.resY.value = h;
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), f = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld), u = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    v.coordinateSystem = camera.coordinateSystem; const h2 = this.y * 2; v.position.set(p.x, h2 - p.y, p.z); v.up.set(u.x, -u.y, u.z); v.lookAt(p.x + f.x, h2 - (p.y + f.y), p.z + f.z); v.near = camera.near; v.far = camera.far; v.updateMatrixWorld();
    // widen the frustum a little so rough lobes near the screen edge still find data
    const P = v.projectionMatrix.copy(camera.projectionMatrix); P.elements[0] /= 1.06; P.elements[5] /= 1.06; const j = this.frame.value % 8; P.elements[8] = (halton(j + 1, 2) - .5) * 2 / w; P.elements[9] = (halton(j + 1, 3) - .5) * 2 / h;
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.004 - this.y).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = new THREE.Vector4(); const e = P.elements;
    q.x = (Math.sign(c.x) + e[8]) / e[0]; q.y = (Math.sign(c.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; c.multiplyScalar(1 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z; e[14] = c.w; v.projectionMatrixInverse.copy(P).invert();
    this.vp.value.multiplyMatrices(P, v.matrixWorldInverse); this.ivp.value.copy(this.vp.value).invert();
    const vis = this.hidden.map((o) => o.visible); this.hidden.forEach((o) => { o.visible = false; }); this.shown.forEach((o) => { o.visible = true; }); const on = this.on.value; this.on.value = 0; const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, v); r.setRenderTarget(old); r.autoClear = ac; this.hidden.forEach((o, i) => { o.visible = vis[i]; }); this.shown.forEach((o) => { o.visible = false; }); this.on.value = on; this.frame.value++;
  }
  /** Average radiance over the GGX lobe around N. */
  radiance({ N, rough, fallback }) {
    const T = this.rt.texture, D = this.rt.depthTexture, S = this.samples;
    return Fn(() => {
      const out = vec3(fallback).toVar();
      If(this.on.greaterThan(.5).and(rough.lessThan(.8)), () => {
        const P = positionWorld, V = cameraPosition.sub(P).normalize().toVar(), n = vec3(N).toVar(); const a = rough.mul(rough).max(.0004).toVar();
        const proj = (q) => { const c = this.vp.mul(vec4(q, 1)).toVar(); return vec2(c.x.div(c.w).mul(.5).add(.5), float(.5).sub(c.y.div(c.w).mul(.5))); };
        const hit = (uv) => { const d = texture(D, uv).level(0).r; const w = this.ivp.mul(vec4(uv.x.mul(2).sub(1), float(1).sub(uv.y.mul(2)), d, 1)).toVar(); return select(d.greaterThan(.99999), vec4(0, 0, 0, 0), vec4(w.xyz.div(w.w), 1)); };
        const uv0 = proj(P).clamp(.002, .998).toVar(), h0 = hit(uv0).toVar(); const t0 = select(h0.w.greaterThan(.5), h0.xyz.sub(P).length(), float(900)).toVar();
        // tangent frame + view in tangent space for visible-normal sampling
        const tx = normalize(cross(vec3(0, 0, 1), n)).toVar(), ty = cross(n, tx).toVar(); const Ve = vec3(V.dot(tx), V.dot(ty), V.dot(n).max(.02)).toVar();
        const Vh = normalize(vec3(a.mul(Ve.x), a.mul(Ve.y), Ve.z)).toVar(); const ls = Vh.x.mul(Vh.x).add(Vh.y.mul(Vh.y)).toVar(); const T1 = select(ls.greaterThan(1e-7), vec3(Vh.y.negate(), Vh.x, 0).div(sqrt(max(ls, 1e-7))), vec3(1, 0, 0)).toVar(), T2 = cross(Vh, T1).toVar();
        const n0 = interleavedGradientNoise(screenCoordinate.xy.add(this.frame.mod(64).mul(5.588238))).toVar(), n1 = interleavedGradientNoise(screenCoordinate.yx.add(vec2(37.2, 11.7)).add(this.frame.mod(61).mul(3.7821))).toVar();
        const lod = log2(a.mul(this.resY).mul(.30).div(Math.sqrt(S)).add(1)).clamp(0, 5).toVar(); const sum = vec3(0).toVar(), wt = float(0).toVar();
        Loop({ start: int(0), end: int(S), type: 'int', condition: '<' }, ({ i }) => {
          const fi = float(i); const u1 = fi.add(n0).div(S), u2 = fract(n1.add(fi.mul(.61803399))); const r = sqrt(u1).toVar(), ph = u2.mul(6.2831853).toVar(); const t1 = r.mul(ph.cos()).toVar(); const s = Vh.z.add(1).mul(.5).toVar(); const t2 = s.oneMinus().mul(sqrt(max(t1.mul(t1).oneMinus(), 0))).add(s.mul(r.mul(ph.sin()))).toVar();
          const Nh = T1.mul(t1).add(T2.mul(t2)).add(Vh.mul(sqrt(max(float(1).sub(t1.mul(t1)).sub(t2.mul(t2)), 0)))).toVar(); const He = normalize(vec3(a.mul(Nh.x), a.mul(Nh.y), Nh.z.max(1e-4))); const H = tx.mul(He.x).add(ty.mul(He.y)).add(n.mul(He.z)).toVar();
          const R = V.negate().reflect(H).toVar(); R.y.assign(R.y.abs().max(.004)); R.assign(R.normalize());
          const uv1 = proj(P.add(R.mul(t0))).clamp(.002, .998).toVar(); const h1 = hit(uv1).toVar(); const t = select(h1.w.greaterThan(.5), h1.xyz.sub(P).length(), float(900)); const uv = proj(P.add(R.mul(t))).toVar();
          const c = texture(T, uv.clamp(.002, .998)).level(lod).rgb.toVar(); const l = c.dot(vec3(.2126, .7152, .0722)); const w = float(1).div(l.mul(.035).add(1)); sum.addAssign(c.mul(w)); wt.addAssign(w);
        });
        out.assign(mix(sum.div(wt.max(1e-4)), fallback, smoothstep(.62, .8, rough)));
      });
      return out;
    })();
  }
}
function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
