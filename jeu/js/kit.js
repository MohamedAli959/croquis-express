// Outils de modélisation : on assemble des formes simples colorées en un seul maillage.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Matière commune : les salissures sont calculées sur la position, sans texture.
export const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25 });
solidMat.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vObj;
    float h3(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    float dirt = n3(vObj*2.3+4.)*.6 + n3(vObj*9.)*.4;
    diffuseColor.rgb *= .62 + .62*dirt;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (dirt-.5)*.55, .12, 1.);');
};
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export class Kit {
  solid = []; glow = [];
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, power = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const c = new THREE.Color(color).multiplyScalar(power || 1), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (power ? this.glow : this.solid).push(g);
    return this;
  }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  soft(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.32), c, x, y, z, rx, ry, rz); }
  lamp(w, h, d, c, p, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, p); }
  cyl(r1, r2, h, c, x, y, z, rx, ry, rz, n = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), c, x, y, z, rx, ry, rz); }
  cap(r, l, c, x, y, z, rx, ry, rz) { return this.add(new THREE.CapsuleGeometry(r, l, 4, 10), c, x, y, z, rx, ry, rz); }
  ball(r, c, x, y, z, p) { return this.add(new THREE.SphereGeometry(r, 16, 12), c, x, y, z, 0, 0, 0, p); }
  // mirror : copie renversée des lumières, vue à travers la route mouillée
  build({ mirror = false, shadow = true } = {}) {
    const g = new THREE.Group();
    if (this.solid.length) { const m = new THREE.Mesh(mergeGeometries(this.solid), solidMat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
    if (this.glow.length) {
      const geo = mergeGeometries(this.glow); g.add(new THREE.Mesh(geo, glowMat));
      if (mirror) { const m = new THREE.Mesh(geo, glowMat); m.scale.y = -1; g.add(m); }
    }
    return g;
  }
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
