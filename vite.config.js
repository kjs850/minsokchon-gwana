import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  resolve: { alias: [{ find: /^three$/, replacement: 'three/webgpu' }] }, // one single three.js instance
  optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/controls/OrbitControls.js', 'three/addons/tsl/display/TRAANode.js', 'three/addons/tsl/display/BloomNode.js', 'three/addons/tsl/display/GTAONode.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/math/ColorSpaces.js', 'three/addons/math/ImprovedNoise.js'] },
  server: { hmr: false, host: '127.0.0.1' },
  build: { target: 'esnext', chunkSizeWarningLimit: 4000 },
});
