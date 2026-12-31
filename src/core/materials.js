// Scene materials. All opaque surfaces use GIMaterial: it has NO dependency on three.js lights.
// Diffuse light comes from the path traced lightmap / irradiance volume, specular from captured probes.
import * as THREE from 'three/webgpu';
import { giHooks } from './gihooks.js';

const IrradianceNode = class extends THREE.LightingNode {
  static get type() { return 'GIIrradianceNode'; }
  constructor(zone) { super(); this.zone = zone; }
  setup(builder) { builder.context.irradiance.addAssign(giHooks.irradiance(builder, this.zone)); }
};
const SpecularNode = class extends THREE.LightingNode {
  static get type() { return 'GISpecularNode'; }
  constructor(zone) { super(); this.zone = zone; }
  setup(builder) { giHooks.specular(builder, this.zone); }
};

export class GIMaterial extends THREE.MeshPhysicalNodeMaterial {
  static get type() { return 'GIMaterial'; }
  constructor(p = {}) { super(); this.giZone = p.zone || 'ext'; delete p.zone; this.setValues(p); }
  setupLightMap() { return new IrradianceNode(this.giZone); }
  setupEnvironment() { return new SpecularNode(this.giZone); }
  customProgramCacheKey() { return super.customProgramCacheKey() + this.giZone + giHooks.version; }
  copy(s) { super.copy(s); this.giZone = s.giZone; return this; }
}

/**
 * Opaque / alpha-tested surface.
 * @param p { name, color, map, roughness, roughnessMap, metalness, normalMap, normalScale, emissive, emissiveMap,
 *            emissiveIntensity, vertexColors, side, alphaTest, clearcoat, clearcoatRoughness, zone:'ext'|'int', ...*Node }
 * `zone:'int'` = lives inside the open hall (uses the interior reflection probe).
 */
export function mat(p = {}) {
  const q = { ...p }; if (typeof q.normalScale === 'number') q.normalScale = new THREE.Vector2(q.normalScale, q.normalScale);
  if (q.color === undefined) q.color = 0xffffff; q.color = new THREE.Color(q.color);
  if (q.emissive !== undefined) q.emissive = new THREE.Color(q.emissive); else if (q.emissiveMap) q.emissive = new THREE.Color(1, 1, 1);
  return new GIMaterial(q);
}
/** Emissive surface. radiance in scene units (see RAD in layout.js). map is multiplied by it. Albedo is dark. */
export function glow(color, radiance, map = null, extra = {}) {
  return mat({ name: 'glow', color: 0x111111, roughness: 0.35, emissive: color, emissiveIntensity: radiance, emissiveMap: map, ...extra });
}
/** Thin architectural / vehicle glass. Blended, no refraction. tint = transmitted colour, opacity = extra absorption. */
export function glass({ name = 'glass', tint = 0x0a0f10, opacity = 0.08, roughness = 0.03, zone = 'ext', side = THREE.FrontSide, ...rest } = {}) {
  const m = mat({ name, color: tint, roughness, metalness: 0, transparent: true, opacity, zone, side, depthWrite: false, ...rest });
  m.userData.isGlass = true; return m;
}
