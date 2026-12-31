import { HALL as H } from '../core/layout.js';
// Path tracer that solves diffuse global illumination for lightmap texels and irradiance probes.
// Two radiance channels are kept apart ("sky" and "art"ificial light) so that their balance stays live at run time.
export const TRACE = /* wgsl */`
struct Params { frame:u32, start:u32, count:u32, spp:u32, nLights:u32, nSpots:u32, bounces:u32, power:f32,
  vmin:vec4f, vstep:vec4f, vres:vec4u, exclMin:vec4f, exclMax:vec4f, ground:vec4f };
struct Spot { pos:vec4f, dir:vec4f, col:vec4f };
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> nodes: array<vec4f>;
@group(0) @binding(2) var<storage, read> tris: array<vec4f>;
@group(0) @binding(3) var<storage, read> mats: array<vec4f>;
@group(0) @binding(4) var<storage, read> lights: array<vec4f>;
@group(0) @binding(5) var envTex: texture_2d<f32>;
@group(0) @binding(6) var envSmp: sampler;
@group(0) @binding(7) var<uniform> spots: array<Spot, 24>;
@group(1) @binding(0) var<storage, read> texels: array<vec2u>;
@group(1) @binding(1) var<storage, read> charts: array<vec4f>;
@group(1) @binding(2) var<storage, read_write> acc: array<vec4f>;

const PI = 3.14159265;
var<private> rng: vec4u;
fn seed(a:u32, b:u32, c:u32) { rng = vec4u(a, b, c, a ^ (b * 2654435769u)); }
fn rnd4() -> vec4f { rng = rng * 1664525u + 1013904223u; rng.x += rng.y*rng.w; rng.y += rng.z*rng.x; rng.z += rng.x*rng.y; rng.w += rng.y*rng.z; rng = rng ^ (rng >> vec4u(16u)); rng.x += rng.y*rng.w; rng.y += rng.z*rng.x; rng.z += rng.x*rng.y; rng.w += rng.y*rng.z; return vec4f(rng >> vec4u(8u)) / 16777216.0; }
fn lum(c:vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

struct Hit { t:f32, tri:i32, back:bool };
fn trace(o:vec3f, d:vec3f, tmax:f32, anyHit:bool) -> Hit {
  var h = Hit(tmax, -1, false); let inv = 1.0 / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9));
  var stack: array<u32, 48>; var sp = 0; var cur = 0u;
  loop {
    let a = nodes[cur*2u]; let b = nodes[cur*2u+1u]; let cnt = bitcast<u32>(b.w); let ref_ = bitcast<u32>(a.w);
    if (cnt > 0u) {
      for (var i = ref_; i < ref_ + cnt; i++) {
        let v0 = tris[i*3u]; let e1 = tris[i*3u+1u].xyz; let e2 = tris[i*3u+2u].xyz;
        let pv = cross(d, e2); let det = dot(e1, pv); if (abs(det) < 1e-12) { continue; }
        let id = 1.0/det; let tv = o - v0.xyz; let u = dot(tv, pv)*id; if (u < 0.0 || u > 1.0) { continue; }
        let qv = cross(tv, e1); let v = dot(d, qv)*id; if (v < 0.0 || u+v > 1.0) { continue; }
        let t = dot(e2, qv)*id; if (t > 1e-4 && t < h.t) { h.t = t; h.tri = i32(i); h.back = det < 0.0; if (anyHit) { return h; } }
      }
      if (sp == 0) { break; } sp--; cur = stack[sp]; continue;
    }
    let l = cur + 1u; let r = ref_;
    let l0 = (nodes[l*2u].xyz - o)*inv; let l1 = (nodes[l*2u+1u].xyz - o)*inv; let ln = min(l0,l1); let lf = max(l0,l1);
    let r0 = (nodes[r*2u].xyz - o)*inv; let r1 = (nodes[r*2u+1u].xyz - o)*inv; let rn = min(r0,r1); let rf = max(r0,r1);
    let tl = max(max(ln.x, ln.y), max(ln.z, 0.0)); let tr = max(max(rn.x, rn.y), max(rn.z, 0.0));
    let hl = tl <= min(min(lf.x, lf.y), min(lf.z, h.t)); let hr = tr <= min(min(rf.x, rf.y), min(rf.z, h.t));
    if (hl && hr) { let near = select(r, l, tl <= tr); let far = select(l, r, tl <= tr); if (sp < 47) { stack[sp] = far; sp++; } cur = near; }
    else if (hl) { cur = l; } else if (hr) { cur = r; }
    else { if (sp == 0) { break; } sp--; cur = stack[sp]; }
  }
  return h;
}
fn env(d:vec3f) -> vec3f {
  if (d.y < -0.03) { return P.ground.rgb; }
  let uv = vec2f(atan2(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return textureSampleLevel(envTex, envSmp, uv, 0.0).rgb;
}
fn basis(n:vec3f) -> mat3x3f { let s = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0/(s+n.z); let b = n.x*n.y*a; return mat3x3f(vec3f(1.0+s*n.x*n.x*a, s*b, -s*n.x), vec3f(b, s+n.y*n.y*a, -n.y), n); }
fn cosDir(n:vec3f, u:vec2f) -> vec3f { let r = sqrt(u.x); let a = 6.2831853*u.y; return normalize(basis(n) * vec3f(r*cos(a), r*sin(a), sqrt(max(0.0, 1.0-u.x)))); }

struct Light { e:vec3f, w:vec3f };
// Next event estimation with resampled importance sampling over all emissive triangles. sphere=true -> no receiver cosine (probe).
fn nee(x:vec3f, n:vec3f, sphere:bool, M:i32) -> Light {
  var out = Light(vec3f(0.0), vec3f(0.0, 1.0, 0.0)); let nl = P.nLights;
  if (nl > 0u) {
    // half of the candidates come from the receiver's own zone (open hall / everything else)
    let inside = x.x > ${H.x0.toFixed(2)} && x.x < ${H.x1.toFixed(2)} && x.z < ${(H.z1 + .3).toFixed(2)} && x.z > ${H.z0.toFixed(2)} && x.y > ${(H.y0 - .1).toFixed(2)}; let zi = select(0.0, 1.0, inside); let z0 = select(0.0, P.ground.w, inside); let zp = select(P.ground.w, P.power - P.ground.w, inside); let zk = select(0.0, 0.5, zp > P.power * 1e-4);
    var wsum = 0.0; var bestE = vec3f(0.0); var bestP = 0.0; var bestY = vec3f(0.0); var bestL = 0.0;
    for (var c = 0; c < M; c++) {
      let u = rnd4(); var target_ = 0.0; if (u.x < zk) { target_ = z0 + u.x / zk * zp * 0.9999; } else { target_ = (u.x - zk) / (1.0 - zk) * P.power; } var lo = 0u; var hi = nl - 1u;
      while (lo < hi) { let m = (lo+hi)/2u; if (lights[m*4u].w < target_) { lo = m + 1u; } else { hi = m; } }
      let L0 = lights[lo*4u]; let e1 = lights[lo*4u+1u]; let e2 = lights[lo*4u+2u]; let rad = lights[lo*4u+3u];
      let su = sqrt(u.y); let y = L0.xyz + e1.xyz*(1.0-su) + e2.xyz*(su*u.z);
      let d = y - x; let d2 = max(dot(d,d), 0.004); let w = d / sqrt(d2);
      var cl = -dot(normalize(cross(e1.xyz, e2.xyz)), w); if (e2.w > 0.5) { cl = abs(cl); }
      let cx = select(dot(n, w), 1.0, sphere); if (cl <= 0.0 || cx <= 0.0) { continue; }
      let f = rad.rgb * (cx * cl / d2); let ph = lum(f); let pdf = lum(rad.rgb) * ((1.0 - zk) / P.power + select(0.0, zk / zp, zk > 0.0 && abs(rad.w - zi) < 0.5));
      let wi = ph / max(pdf, 1e-12); wsum += wi;
      if (u.w * wsum < wi) { bestE = f; bestP = ph; bestY = y; bestL = lum(rad.rgb); }
    }
    if (bestP > 0.0) {
      let d = bestY - x; let dist = length(d); let w = d/dist;
      if (trace(x, w, dist*0.998 - 0.002, true).tri < 0) { let W = wsum / f32(M) / bestP; out.e = bestE * min(W, 4.0 * bestL / bestP); out.w = w; }
    }
  }
  return out;
}
fn spotLight(x:vec3f, n:vec3f, sphere:bool) -> Light {
  var out = Light(vec3f(0.0), vec3f(0.0,1.0,0.0)); if (P.nSpots == 0u) { return out; }
  let i = min(u32(rnd4().x * f32(P.nSpots)), P.nSpots-1u); let s = spots[i]; let d = s.pos.xyz - x; let d2 = dot(d,d); let dist = sqrt(d2); let w = d/dist;
  let c = -dot(w, s.dir.xyz); let k = smoothstep(s.dir.w, s.pos.w, c); let cx = select(max(dot(n,w),0.0), 1.0, sphere); if (k*cx <= 0.0) { return out; }
  if (trace(x, w, max(dist - s.col.w, 0.01), true).tri >= 0) { return out; }
  out.e = s.col.rgb * (k*cx/max(d2,0.05)) * f32(P.nSpots); out.w = w; return out;
}
struct Rad { sky:vec3f, art:vec3f, back:bool, t:f32 };
fn radiance(o0:vec3f, d0:vec3f) -> Rad {
  var R = Rad(vec3f(0.0), vec3f(0.0), false, 1e9); var beta = vec3f(1.0); var o = o0; var d = d0;
  for (var b = 0u; b < P.bounces; b++) {
    let h = trace(o, d, 1e5, false);
    if (h.tri < 0) { R.sky += beta * env(d); break; }
    let i = u32(h.tri); let tv = tris[i*3u]; var n = normalize(cross(tris[i*3u+1u].xyz, tris[i*3u+2u].xyz)); if (dot(n,d) > 0.0) { n = -n; }
    let m = bitcast<u32>(tv.w); let alb = mats[m*2u]; if (b == 0u) { R.back = h.back && alb.w < 0.5; R.t = h.t; }
    let x = o + d*h.t + n*0.0015; beta *= alb.rgb;
    let l = nee(x, n, false, 3); let s = spotLight(x, n, false); var c = beta * (l.e + s.e) / PI; let q = lum(c); if (q > 3.5) { c *= 3.5/q; } R.art += c;
    if (b > 1u) { let p = clamp(max(beta.x, max(beta.y, beta.z))*1.2, 0.05, 1.0); if (rnd4().x > p) { break; } beta /= p; }
    let u = rnd4(); d = cosDir(n, u.xy); o = x;
  }
  return R;
}
@compute @workgroup_size(64) fn lm(@builtin(global_invocation_id) gid:vec3u) {
  let i = P.start + gid.x; if (gid.x >= P.count) { return; }
  let t = texels[i]; let c = (t.y & 0xffffu) * 5u; let lift = f32(bitcast<i32>(t.y) >> 16u) * 0.001; let N = charts[c]; let U = charts[c+1u]; let V = charts[c+2u]; let e = charts[c+3u]; let q = charts[c+4u];
  let xy = vec2f(f32(t.x & 0xffffu), f32(t.x >> 16u)) - q.xy; seed(i, P.frame, 77u);
  var a = acc[i*3u]; var b = acc[i*3u+1u]; var g = acc[i*3u+2u];
  for (var s = 0u; s < P.spp; s++) {
    let j = rnd4().xy - 0.5; let su = vec2f(e.x - U.w, e.y - V.w); let cell = su / max(e.zw - 1.0, vec2f(1.0));
    let ins = min(su*0.45, max(cell*0.3, vec2f(0.006))); let uv = clamp((xy + j) * cell, ins, su - ins) + vec2f(U.w, V.w);
    let p = N.xyz*(N.w + 0.002 + lift) + U.xyz*uv.x + V.xyz*uv.y; let d = cosDir(N.xyz, rnd4().xy);
    let R = radiance(p, d); let l = nee(p, N.xyz, false, 12); let sp = spotLight(p, N.xyz, false);
    var ind = R.art * PI; let sk = R.sky * PI; let art = ind + l.e + sp.e;
    a += vec4f(sk, 1.0); b += vec4f(art, select(0.0, 1.0, R.back && R.t < 0.4));
    let li = lum(ind + sk); let ll = lum(l.e); let ls = lum(sp.e); g += vec4f(d*li + l.w*ll + sp.w*ls, li+ll+ls);
  }
  acc[i*3u] = a; acc[i*3u+1u] = b; acc[i*3u+2u] = g;
}
@compute @workgroup_size(64) fn probe(@builtin(global_invocation_id) gid:vec3u) {
  let i = P.start + gid.x; if (gid.x >= P.count) { return; } let r = P.vres.xyz;
  let g = vec3f(f32(i % r.x), f32((i / r.x) % r.y), f32(i / (r.x*r.y))); let p = P.vmin.xyz + (g + 0.5) * P.vstep.xyz; seed(i, P.frame, 991u + P.vres.w);
  var a = acc[i*4u]; var b = acc[i*4u+1u]; var sd = acc[i*4u+2u]; var ad = acc[i*4u+3u];
  if (all(p > P.exclMin.xyz) && all(p < P.exclMax.xyz)) { acc[i*4u+1u] = vec4f(0.0, 0.0, 0.0, 1e6); return; }
  for (var s = 0u; s < P.spp; s++) {
    let u = rnd4(); let z = 1.0 - 2.0*u.x; let q = sqrt(max(0.0, 1.0 - z*z)); let d = vec3f(q*cos(6.2831853*u.y), z, q*sin(6.2831853*u.y));
    let R = radiance(p, d); let l = nee(p, d, true, 8); let sp = spotLight(p, d, true); let k = 1.0/(4.0*PI);
    a += vec4f(R.sky, 1.0); b += vec4f(R.art + (l.e + sp.e)*k, select(0.0, 1.0, R.back));
    let ls = lum(R.sky); sd += vec4f(d*ls, ls); let l0 = lum(R.art); let l1 = lum(l.e)*k; let l2 = lum(sp.e)*k; ad += vec4f(d*l0 + l.w*l1 + sp.w*l2, l0+l1+l2);
  }
  acc[i*4u] = a; acc[i*4u+1u] = b; acc[i*4u+2u] = sd; acc[i*4u+3u] = ad;
}`;

export const RESOLVE_LM = /* wgsl */`
struct Q { count:u32, sigma:f32, pad0:u32, pad1:u32 };
@group(0) @binding(0) var<uniform> q: Q;
@group(0) @binding(1) var<storage, read> texels: array<vec2u>;
@group(0) @binding(2) var<storage, read> charts: array<vec4f>;
@group(0) @binding(3) var<storage, read> acc: array<vec4f>;
@group(0) @binding(4) var outSky: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var outArt: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var outDir: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u) {
  let i = gid.x + gid.y * 4194240u; if (i >= q.count) { return; }
  let t = texels[i]; let c = (t.y & 0xffffu)*5u; let e = charts[c+3u]; let o = charts[c+4u]; let px = vec2i(i32(t.x & 0xffffu), i32(t.x >> 16u)); let xy = px - vec2i(o.xy); let wh = vec2i(e.zw); let base = i32(bitcast<u32>(o.z));
  var S = vec3f(0.0); var A = vec3f(0.0); var D = vec4f(0.0); var W = 0.0; var rad = 2;
  for (var pass_ = 0; pass_ < 3; pass_++) {
    let sg = select(q.sigma, f32(rad)*0.6, pass_ > 0);
    for (var y = -rad; y <= rad; y++) { for (var x = -rad; x <= rad; x++) {
      let s = xy + vec2i(x,y); if (any(s < vec2i(0)) || any(s >= wh)) { continue; }
      let j = u32(base + s.y*wh.x + s.x); let a = acc[j*3u]; let b = acc[j*3u+1u]; if (a.w < 1.0) { continue; }
      let bad = b.w / a.w; let v = 1.0 - smoothstep(0.3, 0.5, bad); if (v <= 0.0) { continue; }
      let w = v * exp(-f32(x*x+y*y)/(2.0*sg*sg)); let n = 1.0/a.w; S += a.rgb*n*w; A += b.rgb*n*w; D += acc[j*3u+2u]*n*w; W += w;
    } }
    if (W > 0.02) { break; } rad *= 3;
  }
  if (W > 0.0) { S /= W; A /= W; D /= W; }
  textureStore(outSky, px, vec4f(S, 1.0)); textureStore(outArt, px, vec4f(A, 1.0)); textureStore(outDir, px, vec4f(D.xyz/max(D.w, 1e-5), 1.0));
}`;

export const RESOLVE_VOL = /* wgsl */`
struct Q { res:vec4u };
@group(0) @binding(0) var<uniform> q: Q;
@group(0) @binding(1) var<storage, read> acc: array<vec4f>;
@group(0) @binding(2) var oS: texture_storage_3d<rgba16float, write>;
@group(0) @binding(3) var oA: texture_storage_3d<rgba16float, write>;
@group(0) @binding(4) var oSD: texture_storage_3d<rgba16float, write>;
@group(0) @binding(5) var oAD: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size(4,4,4) fn main(@builtin(global_invocation_id) g:vec3u) {
  if (any(g >= q.res.xyz)) { return; } let r = vec3i(q.res.xyz); var S = vec3f(0.0); var A = vec3f(0.0); var SD = vec4f(0.0); var AD = vec4f(0.0); var W = 0.0; var rad = 0;
  loop {
    for (var z = -rad; z <= rad; z++) { for (var y = -rad; y <= rad; y++) { for (var x = -rad; x <= rad; x++) {
      let s = vec3i(g) + vec3i(x,y,z); if (any(s < vec3i(0)) || any(s >= r)) { continue; }
      let j = u32(s.x + r.x*(s.y + r.y*s.z)); let a = acc[j*4u]; let b = acc[j*4u+1u]; if (a.w < 1.0 || b.w > a.w*0.22) { continue; }
      let w = 1.0/f32(1 + x*x + y*y*2 + z*z); let n = w/a.w; S += a.rgb*n; A += b.rgb*n; SD += acc[j*4u+2u]*n; AD += acc[j*4u+3u]*n; W += w;
    } } }
    if (W > 0.0 || rad >= 4) { break; } rad++;
  }
  if (W > 0.0) { S /= W; A /= W; SD /= W; AD /= W; }
  let o = g + vec3u(0u, 0u, q.res.w); textureStore(oS, o, vec4f(S, 1.0)); textureStore(oA, o, vec4f(A, 1.0)); textureStore(oSD, o, vec4f(SD.xyz/max(SD.w,1e-5), 1.0)); textureStore(oAD, o, vec4f(AD.xyz/max(AD.w,1e-5), 1.0));
}`;
