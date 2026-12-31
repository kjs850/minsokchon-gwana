// Which meshes can be seen from which place: a table made by tools/visible.mjs (public/assets/visible.json).
// If names do not match any more (something was rebuilt), the meshes concerned are simply always drawn.

/** All meshes of the modules with a stable key. solid = opaque surface that hides what is behind it. */
export function catalogue(parts) {
  const out = [], n = new Map(); for (const p of Object.values(parts)) p.group.traverse((o) => { if (!o.isMesh || o.userData.giOnly) return; const far = /^roof:.*-far$/.test(o.name), name = far ? o.name.slice(0, -4) : o.name, id = far + name, c = (n.get(id) || 0) + 1; n.set(id, c); const m = o.material; out.push({ o, key: name + '#' + c, solid: !m.transparent && !(m.alphaTest > 0) && !m.opacityNode && !o.userData.fade }); }); return out;
}

export class Visible {
  constructor(data, parts) { Object.assign(this, data); const at = new Map(data.names.map((k, i) => [k, i])); this.list = catalogue(parts).filter((q) => at.has(q.key)).map((q) => ({ o: q.o, i: at.get(q.key) })); this.now = -1; }
  /** Index of the set valid at a place, 0 = unknown: draw everything. */
  at(x, z) { const i = Math.round((x - this.x0) / this.step), j = Math.round((z - this.z0) / this.step); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 0 : this.cells[j * this.nx + i]; }
  has(set, i) { return !set || (this.sets[set - 1][i >> 5] >>> (i & 31) & 1) === 1; }
}
/** Loads the table; null when there is none. */
export async function loadVisible(parts) { try { const r = await fetch(new URL('assets/visible.json', document.baseURI)); return r.ok && /json/.test(r.headers.get('content-type') || '') ? new Visible(await r.json(), parts) : null; } catch { return null; } }
