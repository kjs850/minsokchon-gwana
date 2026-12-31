// Environment: winter twilight sky, risen full moon, real ridge lines.
import * as THREE from 'three/webgpu';
import { clearSkyTexture, renderSky, captureSkyData } from './sky.js'; import { createHills, farGain } from './hills.js'; import { createMoon } from './moon.js'; import { SUN_DIR } from '../core/layout.js';
export async function createEnvironment({ renderer }) {
  const lut = clearSkyTexture(), hills = await createHills(lut, SUN_DIR), sky = await renderSky(renderer, lut), skyData = await captureSkyData(renderer, sky, hills.group);
  const group = new THREE.Group(); group.name = 'env'; hills.group.add(createMoon()); group.add(hills.group);
  const update = (t, camera) => { hills.group.position.copy(camera.position).multiplyScalar(.95); };
  return { group, sky, skyData, update, setTint: (r, g, b) => farGain.value.setRGB(r, g, b) };
}
