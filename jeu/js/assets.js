// Loading and instanced drawing of the 3D models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
export const loadGLB = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); };

const M = new THREE.Matrix4(), HIDE = new THREE.Color();
/* All copies of one model: one draw call per material. Every frame: begin(), add(matrix, colour?)…, end(). */
export class Stamp {
  constructor(scene, node, max, { cast = true, receive = true, skip } = {}) {
    this.max = max; this.n = 0; this.parts = []; node.updateWorldMatrix(true, true);
    node.traverse((o) => {
      if (!o.isMesh || skip?.(o)) return; const m = new THREE.InstancedMesh(o.geometry, o.material, max); m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.count = 0; m.visible = false;
      if (/^paint/.test(o.material.name)) { m.material = o.material; for (let i = 0; i < max; i++) m.setColorAt(i, HIDE.set('#fff')); this.paint = m; }
      for (const t of ['map', 'normalMap', 'roughnessMap']) if (o.material[t]) o.material[t].anisotropy = 8;
      scene.add(m); this.parts.push([m, o.matrixWorld.clone()]);
    });
  }
  begin() { this.n = 0; }
  add(matrix, color) { if (this.n >= this.max) return; for (const [m, local] of this.parts) m.setMatrixAt(this.n, M.multiplyMatrices(matrix, local)); if (color && this.paint) this.paint.setColorAt(this.n, color); this.n++; }
  end() { for (const [m] of this.parts) { m.visible = this.n > 0; m.count = this.n; if (this.n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } }
}
