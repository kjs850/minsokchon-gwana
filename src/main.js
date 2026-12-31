import * as THREE from 'three/webgpu';
import { texture, equirectUV, positionWorld, cameraPosition, uniform, mix, smoothstep, vec3, vec4, float, fog } from 'three/tsl';
import { GI, Probe, giUniforms, flicker } from './gi/index.js';
import { PlanarReflection } from './core/planar.js';
import { Detail } from './core/detail.js';
import { loadVisible } from './core/visible.js';
import { walkY, groundY } from './core/terrain.js';
import { Post } from './post/index.js';
import { Walker } from './core/walker.js';
import { Music } from './audio/music.js';
import { createHud } from './ui/hud.js'; import { t as T } from './ui/text.js';
import { HALL, START, BOUNDS, SUN_DIR } from './core/layout.js';
import { createFx } from './fx/index.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d);
const msg = (t, p) => { $('#msg').textContent = t; if (p !== undefined) $('#bar i').style.width = (p * 100).toFixed(1) + '%'; }; const tick = () => new Promise((r) => setTimeout(r, 0));
$('#load h1').textContent = T().title; msg(T().start);
const fatal = (t) => { msg(t); $('#bar').style.display = 'none'; };
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason?.stack || e.reason); if ($('#load')) fatal(T().error(e.reason?.message || e.reason)); });

async function main() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!adapter) return fatal(T().noGpu);
  const L = adapter.limits, hdr = q.has('hdr') ? q.get('hdr') === '1' : matchMedia('(dynamic-range: high)').matches;
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance', outputType: hdr ? THREE.HalfFloatType : undefined, requiredLimits: { maxStorageBufferBindingSize: Math.min(L.maxStorageBufferBindingSize, 1 << 30), maxBufferSize: Math.min(L.maxBufferSize, 1 << 30) } });
  let dpr = Math.min(devicePixelRatio, num('dpr', 1.5)); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight); document.body.prepend(renderer.domElement); await renderer.init(); renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num('fov', 58), innerWidth / innerHeight, .05, 1500), ctx = { renderer, scene, camera };

  const parts = {}, mods = (q.get('m') || 'env,ground,roof,front,inner,hall,around,trees').split(','); const planar = new PlanarReflection(renderer, { scale: num('refl', .6) }); ctx.planar = planar;
  const defs = { env: () => import('./env/index.js').then((m) => m.createEnvironment(ctx)), ground: () => import('./ground/index.js').then((m) => m.createGround(ctx)), roof: () => import('./roof/index.js').then((m) => m.createRoof(ctx)), front: () => import('./front/index.js').then((m) => m.createFront(ctx)), inner: () => import('./inner/index.js').then((m) => m.createInner(ctx)), hall: () => import('./hall/index.js').then((m) => m.createHall(ctx)), around: () => import('./around/index.js').then((m) => m.createAround(ctx)), trees: () => import('./trees/index.js').then((m) => m.createTrees(ctx)) };
  let i = 0; for (const k of mods) { msg(T().build(T().parts[k]), .05 + .38 * i++ / mods.length); await tick(); const t = performance.now(); parts[k] = await defs[k](); scene.add(parts[k].group); console.log(`[build] ${k} ${(performance.now() - t) | 0} ms`); }
  const ground = parts.ground || { hidden: [] }; scene.traverse((o) => { if (o.isMesh && ((o.userData.ground && !o.userData.rock) || o.userData.noReflect)) planar.hidden.push(o); });

  // sky dome (own mesh so that it has correct motion vectors)
  const skyGain = uniform(new THREE.Color(1, 1, 1)); let dome = null; const skyData = parts.env?.skyData || fallbackSky();
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: true, fog: false }); const dir = positionWorld.sub(cameraPosition).normalize(); const tex = parts.env?.sky || skyDataTex(skyData); const el = dir.y.clamp(0, 1); m.colorNode = texture(tex, equirectUV(dir)).level(0).rgb.mul(skyGain).mul(mix(vec3(1), vec3(.32, .50, .78), smoothstep(.12, .72, el))); dome = new THREE.Mesh(new THREE.SphereGeometry(1300, 48, 32), m); dome.name = 'sky'; dome.frustumCulled = false; dome.renderOrder = 10; scene.add(dome); }

  { // evening haze: air takes the colour of the low sky, warmer towards the afterglow
    const v = positionWorld.sub(cameraPosition), d = v.length(), w = v.xz.normalize().dot(vec3(SUN_DIR[0], 0, SUN_DIR[2]).normalize().xz).mul(.5).add(.5); const c = mix(vec3(.27, .255, .40), vec3(1.05, .62, .40), w.pow(4)).mul(skyGain).mul(1.15); const k = d.sub(9).max(0).mul(num('haze', .0034)).negate().exp().oneMinus().mul(positionWorld.y.max(0).mul(-.045).exp().mul(.75).add(.25)); scene.fogNode = fog(c, k.clamp(0, .8)); }

  const all = (k) => Object.values(parts).flatMap((p) => p[k] || []), spots = all('spots'), fires = all('fires');
  const gi = new GI(renderer); gi.probeExt = new Probe(renderer, [-1, 1.5, 12], { min: [-34, -.4, 2.6], max: [16, 40, 66] }); gi.probeInt = new Probe(renderer, [.3, 4.75, -42.6], { min: [HALL.x0, HALL.y0, HALL.z0], max: [HALL.x1, HALL.y1 - .8, -30] });
  msg(T().light0, .45); await tick(); await gi.build(scene, { skyData, spots, fires });
  const whole = !q.has('m') && !q.has('skip') && !q.has('roofs') && q.get('visible') !== '0', detail = new Detail(scene, parts, planar, whole ? await loadVisible(parts) : null); let tris = 0, draws = 0; scene.traverse((o) => { if (o.isMesh) { draws++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); console.log(`[scene] ${(tris / 1e3) | 0}k tris, ${draws} meshes, ${spots.length} spots`);

  const overlay = new THREE.Scene(), post = new Post(renderer, scene, camera, { hdr, overlay }); const cols = collect(scene); for (const p of Object.values(parts)) cols.push(...(p.group.userData.colliders || []));
  const walker = new Walker(camera, renderer.domElement, cols, BOUNDS); 
  walker.look(START.pos, START.look); walker.eye = null; if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); walker.look(c.slice(0, 3), c.slice(3, 6)); }
  const fx = createFx({ skyGain, smoke: all('smoke').length ? all('smoke') : null, overlay, depth: post.depth }); scene.add(fx.group);

  // one hidden frame compiles the pipelines, then the light converges while loading
  const target = num('spp', 768), reveal = Math.min(target, num('reveal', 96)); let budget = num('paths', 900000);
  const capture = () => { detail.all(); planar.on.value = 0; const v = ground.hidden.map((o) => o.visible); gi.probeExt.capture(scene); gi.probeInt.capture(scene); ground.hidden.forEach((o, i) => { o.visible = v[i]; }); planar.on.value = 1; };
  const t0 = performance.now(); let marks = [6, 24, reveal * .98]; scene.updateMatrixWorld(true); parts.env?.update?.(0, camera);
  while (gi.samples < reveal) { const t = performance.now(); gi.step(budget); await gi.idle(); const ms = performance.now() - t; if (gi.frame > 2 && !q.has('paths')) budget = THREE.MathUtils.clamp(budget * THREE.MathUtils.clamp(70 / ms, .6, 1.5), 60000, 8e6); if (gi.samples >= marks[0]) { marks.shift(); gi.resolve(); capture(); } msg(T().light(Math.min(reveal, gi.samples | 0), reveal), .5 + .48 * gi.samples / reveal); }
  gi.resolve(); capture(); await gi.idle(); console.log(`[gi] ${gi.samples | 0} spp in ${(performance.now() - t0) | 0} ms, budget ${(budget / 1e3) | 0}k paths/step`);
  const start = performance.now(); let eco = q.get('eco') === '1', slow = 0, snapOff = -1, last = performance.now(), frame = 0, fps = 60, sound = null, hud = null, finalised = false, tod = 0, todT = num('tod', 0), giOn = 1; if (eco) detail.reach = .6; const live = Math.min(budget * .1, 500000);
  giUniforms.art.value.setRGB(1, .84, .70).multiplyScalar(num('art', 7)); { const P = post.p; P.ev.value = num('ev', .55); P.contrast.value = 1.4; P.sat.value = 1.14; P.tint.value.set(.975, 1.012, .99); } // candle light carried further than it would in life, the way the eye remembers it
  const applyTod = () => { const k = tod, c = [.475 + (.125 - .475) * k, .505 + (.165 - .505) * k, .626 + (.35 - .626) * k]; skyGain.value.setRGB(...c); giUniforms.sky.value.setRGB(c[0] * .80, c[1] * 1.02, c[2] * 1.14); parts.env?.setTint?.(c[0] * 1.2, c[1] * 1.2, c[2] * 1.2); }; applyTod();
  const loop = () => {
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000), t = now / 1000; last = now; frame++; fps += (1 / Math.max(dt, 1e-3) - fps) * .05;
    if (!walker.free) walker.update(dt, walkY);
    { const n = (a, b) => Math.sin(t * a + b) * .5 + Math.sin(t * a * 2.31 + b * 1.7) * .3 + Math.sin(t * a * 5.13 + b * 2.9) * .2; flicker.hearth.value = 1 + .26 * n(7.3, 1); flicker.brazier.value = 1 + .16 * n(3.1, 5); flicker.candle.value = 1 + .13 * n(5.9, 2); flicker.lamp.value = 1 + .07 * n(4.1, 3); flicker.paperlamp.value = 1 + .04 * n(3.3, 7); } // fire
    fx.update(t, dt, camera); sound?.update(dt, camera, walker);
    if (Math.abs(tod - todT) > .001) { tod += (todT - tod) * (1 - Math.exp(-dt * .8)); applyTod(); }
    for (const p of Object.values(parts)) p.update?.(t, camera); dome.position.copy(camera.position); scene.updateMatrixWorld(); camera.updateMatrixWorld(); detail.update(camera, renderer.domElement.height);
    if (gi.samples < target) { gi.step(live); if (frame % 12 === 0) gi.resolve(); } else if (!finalised) { finalised = true; gi.resolve(); capture(); console.log('[gi] converged', gi.samples | 0); }
    if (!q.has('dpr') && !q.has('shot') && !document.hidden) { // slower machines: trade sharpness for smooth walking, never below 0.75
      slow = dt > .0205 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 1.4 && now - start > 5000 && dpr > .76) { dpr = Math.max(.75, dpr * .85); slow = 0; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight); post.p.snap.value = 1; snapOff = frame + 3; } if (frame === snapOff) post.p.snap.value = 0; if (slow > 1.4 && dpr <= .76) { eco = true; detail.reach = .6; slow = -1e9; } }
    { const c = camera.position, d = planar.dir || (planar.dir = new THREE.Vector3()); camera.getWorldDirection(d); const y = groundY(c.x + d.x * 4, c.z + d.z * 4); planar.y += (y - planar.y) * (post.p.snap.value ? 1 : 1 - Math.exp(-dt * 4)); } if (!eco || frame % 2) planar.update(scene, camera); post.render(dt); if (hud && frame % 10 === 0) hud.update(camera.position); if (frame === 6) post.p.snap.value = 0;
    if (stat.on && frame % 15 === 0) $('#stat').textContent = `${fps.toFixed(0)} fps  ${renderer.domElement.width}x${renderer.domElement.height}\nGI ${gi.samples | 0} spp  ${(tris / 1e6).toFixed(2)}M tris\n${hdr ? 'HDR' : 'SDR'}  ${camera.position.toArray().map((v) => v.toFixed(1)).join(' ')}`;
  };
  const stat = { on: false }; post.p.snap.value = 1; loop(); await gi.idle();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  if (!q.has('shot')) { const music = new Music(), { Ambience } = await import('./audio/ambience.js'); sound = new Ambience(music, { fire: fires.find((f) => f.kind === 'hearth' || f.kind === 'brazier')?.pos }); hud = createHud({ music, actions: { KeyN: () => fx.toggleSnow(), KeyT: () => { todT = todT > .5 ? 0 : 1; return todT > .5; }, KeyG: () => { giOn ^= 1; giUniforms.on.value = giOn; return !!giOn; }, KeyI: () => { stat.on = !stat.on; $('#stat').style.display = stat.on ? 'block' : 'none'; return stat.on; } } }); window.__hud = hud; window.__music = music; window.__sound = sound; }
  renderer.setAnimationLoop(loop); if (q.has('shot')) $('#load').remove(); else { $('#load').style.opacity = 0; $('#load').style.pointerEvents = 'none'; setTimeout(() => $('#load')?.remove(), 1700); }

  // look-dev API used by tools/shot.mjs
  window.__setCam = (p, t, fov) => { walker.free = true; camera.position.set(...p); camera.lookAt(...t); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } post.p.snap.value = 1; };
  window.__wait = (n) => new Promise((r) => { const f = frame + n; const k = () => (frame >= f ? r() : setTimeout(k, 16)); k(); });
  window.__app = { detail, fx, flicker, THREE, scene, camera, renderer, parts, gi, giUniforms, post, planar, walker, ground, capture, setTod: (v) => { todT = tod = v; applyTod(); }, fps: () => fps, tick: loop }; window.__ready = true;
}
function collect(scene) { const o = [], b = new THREE.Box3(); scene.traverse((m) => { if (m.userData.collide === true) { b.setFromObject(m); o.push([b.min.x, b.min.z, b.max.x, b.max.z]); } }); return o; }
function fallbackSky() { const w = 256, h = 128, d = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const el = (y + .5) / h * Math.PI - Math.PI / 2, a = ((x + .5) / w - .5) * 2 * Math.PI, X = Math.cos(a) * Math.cos(el), Z = Math.sin(a) * Math.cos(el), s = Math.pow(Math.max(0, (X * -.47 + Z * .88) / Math.max(.05, Math.cos(el)) * .5 + .5), 5), k = Math.exp(-Math.max(0, el) * 4.5); const i = (y * w + x) * 4; d[i] = .10 + k * (.35 + 2.2 * s); d[i + 1] = .15 + k * (.28 + 1.0 * s); d[i + 2] = .34 + k * (.32 + .35 * s); d[i + 3] = 1; if (el < 0) for (let c = 0; c < 3; c++) d[i + c] = .05; } return { width: w, height: h, data: d }; }
function skyDataTex(s) { const t = new THREE.DataTexture(s.data, s.width, s.height, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
main();
