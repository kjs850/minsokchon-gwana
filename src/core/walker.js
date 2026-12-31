// First-person walk that feels like a body-mounted camera: weight, step impacts, breathing, slight roll and lag.
import * as THREE from 'three/webgpu';
import { EYE } from './layout.js';

export class Walker {
  constructor(camera, dom, colliders, bounds) {
    this.cam = camera; this.dom = dom; this.col = colliders; this.b = bounds; this.pos = new THREE.Vector3(-2, 0, 25); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = .05; this.yv = 0; this.pv = 0; this.cy = 0; this.cp = .05; this.phase = 0; this.amp = 0; this.keys = new Set(); this.t = 0; this.floor = .12; this.locked = false; this.free = false; this.bob = 1; this.sway = 1; this.roll = 0;
    /* cmd / ctrl shortcuts never move the camera: macOS drops their keyup, which would leave a key stuck */
    addEventListener('keydown', (e) => { const arrow = e.code.startsWith('Arrow'); if (e.metaKey || e.ctrlKey || e.altKey) { this.keys.clear(); return; } if (arrow && e.target.tagName === 'INPUT') return; this.keys.add(e.code); if (arrow) e.preventDefault(); }); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === dom; });
    let drag = null; dom.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; if (e.pointerType === 'mouse' && !this.locked) { try { const p = dom.requestPointerLock(); p?.catch?.(() => {}); } catch { /* drag look still works */ } } });
    addEventListener('pointermove', (e) => { let dx, dy; if (this.locked) { dx = e.movementX; dy = e.movementY; } else if (drag && e.buttons) { dx = -(e.clientX - drag[0]) * 1.4; dy = -(e.clientY - drag[1]) * 1.4; drag = [e.clientX, e.clientY]; } else return; this.yaw -= dx * .0021; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * .0021, -1.35, 1.35); });
    addEventListener('pointerup', () => { drag = null; });
  }
  look(p, t) { this.pos.set(p[0], 0, p[2]); this.eye = p[1]; const d = new THREE.Vector3(t[0] - p[0], t[1] - p[1], t[2] - p[2]).normalize(); this.yaw = this.cy = Math.atan2(-d.x, -d.z); this.pitch = this.cp = Math.asin(d.y); }
  _hit(x, z) { const r = .28; if (x < this.b[0] + r || z < this.b[1] + r || x > this.b[2] - r || z > this.b[3] - r) return true; for (const c of this.col) if (x > c[0] - r && x < c[2] + r && z > c[1] - r && z < c[3] + r) return true; return false; }
  update(dt, groundY) {
    this.t += dt; const k = this.keys, ax = (a, b) => (k.has(a) ? 1 : 0) - (k.has(b) ? 1 : 0), f = ax('KeyW', 'KeyS'), s = ax('KeyD', 'KeyA');
    // keyboard look: eases in and out so that short taps nudge and holding turns steadily
    const ty = ((k.has('ArrowLeft') || k.has('KeyQ') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyE') ? 1 : 0)) * 1.75, tp = ax('ArrowUp', 'ArrowDown') * 1.05; this.yv += (ty - this.yv) * (1 - Math.exp(-dt * (ty ? 6 : 11))); this.pv += (tp - this.pv) * (1 - Math.exp(-dt * (tp ? 6 : 11))); this.yaw += this.yv * dt; this.pitch = THREE.MathUtils.clamp(this.pitch + this.pv * dt, -1.35, 1.35);
    const run = k.has('ShiftLeft') || k.has('ShiftRight') ? 2.1 : 1, l = Math.hypot(f, s) || 1, sp = 1.42 * run;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); const tx = (-sy * f + cy * s) / l * sp, tz = (-cy * f - sy * s) / l * sp; const a = 1 - Math.exp(-dt * (f || s ? 6 : 8)); this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt; const stuck = this._hit(this.pos.x, this.pos.z); if (stuck || !this._hit(nx, this.pos.z)) this.pos.x = nx; else this.vel.x = 0; if (stuck || !this._hit(this.pos.x, nz)) this.pos.z = nz; else this.vel.z = 0;
    const v = Math.hypot(this.vel.x, this.vel.z); this.amp += (Math.min(1, v / 1.3) - this.amp) * (1 - Math.exp(-dt * 5)); this.phase += dt * (v > .05 ? 1.75 + v * .12 : 0) * Math.PI * (run > 1 ? 1.35 : 1);
    this.floor += (groundY(this.pos.x, this.pos.z) - this.floor) * (1 - Math.exp(-dt * 11));
    const c = 1 - Math.exp(-dt * 16); this.cy += (this.yaw - this.cy) * c; this.cp += (this.pitch - this.cp) * c;
    const T = this.t, n = (a, b) => Math.sin(T * a + b) * .6 + Math.sin(T * a * 2.13 + b * 3.1) * .3 + Math.sin(T * a * 4.7 + b * 1.7) * .1; const A = this.amp * this.bob, ph = this.phase, step = Math.pow(Math.abs(Math.sin(ph)), 1.6); const w = this.sway;
    const up = (step - .55) * .034 * A + n(1.35, 0) * .0035 * w, side = Math.sin(ph) * .017 * A + n(.8, 2) * .004 * w; this.roll += ((Math.sin(ph) * .0055 * A + n(.55, 4) * .0035 * w - (this.yaw - this.cy) * .05) - this.roll) * (1 - Math.exp(-dt * 14));
    const y = this.floor + (this.eye || EYE) - (this.eye ? this.floor : 0) + up; this.cam.position.set(this.pos.x + Math.cos(this.cy) * side, y, this.pos.z - Math.sin(this.cy) * side);
    this.cam.rotation.set(this.cp + (Math.cos(ph * 2) * .0042 * A + n(.9, 1) * .0028 * w), this.cy + (Math.sin(ph) * .0038 * A + n(.7, 3) * .0032 * w), this.roll, 'YXZ');
  }
}
