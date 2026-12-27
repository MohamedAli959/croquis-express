// Particules, traînées, explosions.
import * as THREE from 'three';
import { rnd } from './kit.js';

class Cloud {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = (this.g = new THREE.BufferGeometry()); this.pos = new Float32Array(n * 3); this.dat = new Float32Array(n * 2); this.col = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('dat', new THREE.BufferAttribute(this.dat, 2)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 3));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec2 dat;attribute vec3 col;uniform float h;varying vec3 c;varying float a;varying float s;void main(){c=col;a=dat.y;s=position.x*3.1+position.y;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(h*.6,dat.x*h/max(.1,-m.z));}',
      fragmentShader: additive ? 'varying vec3 c;varying float a;varying float s;void main(){float d=length(gl_PointCoord-.5)*2.;float f=pow(max(0.,1.-d),1.7);gl_FragColor=vec4(c*f*a,1.);}'
        : 'varying vec3 c;varying float a;varying float s;void main(){vec2 u=gl_PointCoord-.5;float d=length(u)*2.+.16*sin(u.x*19.+s)*sin(u.y*17.-s);gl_FragColor=vec4(c*(1.1-u.y*.9),a*smoothstep(1.,.1,d));}' });
    const o = new THREE.Points(g, this.m); o.frustumCulled = false; o.renderOrder = additive ? 6 : 5; scene.add(o);
  }
  add(x, y, z, vx, vy, vz, size, grow, life, r, g, b, alpha = 1, grav = 0, drag = 0) { const i = this.i = (this.i + 1) % this.n; Object.assign(this.p[i], { x, y, z, vx, vy, vz, size, grow, life, max: life, alpha, grav, drag }); this.col.set([r, g, b], i * 3); }
  update(dt) {
    this.p.forEach((q, i) => {
      if (q.life <= 0) { this.dat[i * 2 + 1] = 0; this.dat[i * 2] = 0; return; }
      q.life -= dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.04 && q.grav) { q.y = 0.04; q.vy *= -0.35; } q.size += q.grow * dt;
      const k = Math.max(0, q.life / q.max); this.pos.set([q.x, q.y, q.z], i * 3); this.dat[i * 2] = q.size; this.dat[i * 2 + 1] = q.alpha * k;
    });
    for (const a of ['position', 'dat', 'col']) this.g.attributes[a].needsUpdate = true;
  }
}
export class Fx {
  constructor(scene) {
    this.smoke = new Cloud(scene, 260, false); this.fire = new Cloud(scene, 760, true); this.shake = 0; this.flash = 0;
    this.light = new THREE.PointLight('#ff8a3c', 0, 45, 1.6); scene.add(this.light);
    this.rings = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; }); this.ri = 0;
    this.tr = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 2.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.2, 1.4) }), 40); this.tr.frustumCulled = false; scene.add(this.tr); this.shots = []; this.o = new THREE.Object3D();
  }
  boom(x, y, z, power = 1, near = 1) {
    const F = this.fire, S = this.smoke;
    F.add(x, y, z, 0, 0, 0, 7 * power, 10, 0.16, 5, 3.4, 1.8);
    for (let i = 0; i < 34 * power; i++) { const a = rnd(6.28), v = rnd(2, 11), u = rnd(1, 9); F.add(x, y, z, Math.cos(a) * v, u, Math.sin(a) * v, rnd(0.7, 1.9) * power, 1.6, rnd(0.25, 0.65), 3.2, rnd(0.7, 1.5), 0.2, 1, -3, 3); }
    for (let i = 0; i < 40 * power; i++) { const a = rnd(6.28), v = rnd(5, 19); F.add(x, y, z, Math.cos(a) * v, rnd(3, 14), Math.sin(a) * v, rnd(0.09, 0.2), 0, rnd(0.5, 1.2), 6, 3, 0.9, 1, 24, 0.6); }
    for (let i = 0; i < 12 * power; i++) { const a = rnd(6.28), v = rnd(1, 4), c = rnd(0.03, 0.08); S.add(x, y + 0.4, z, Math.cos(a) * v, rnd(1, 4), Math.sin(a) * v, rnd(1.2, 2.4), 3, rnd(0.8, 1.7), c, c * 0.85, c * 0.9, 0.75, 0, 1.2); }
    const r = this.rings[this.ri = (this.ri + 1) % 4]; r.position.set(x, 0.12, z); r.visible = true; r.userData.t = 0; r.userData.p = power;
    this.light.position.set(x, y + 1.6, z + 1); this.light.intensity = 420 * power; this.shake = Math.max(this.shake, 0.75 * power * near);
  }
  dust(x, z, n = 6) { for (let i = 0; i < n; i++) this.smoke.add(x + rnd(-0.3, 0.3), 0.15, z, rnd(-2, 2), rnd(0.3, 1.6), rnd(-1, 2), 0.35, 1.8, rnd(0.25, 0.5), 0.36, 0.3, 0.3, 0.3, 0, 2); }
  spark(x, y, z, n = 8, c = [6, 3, 1]) { for (let i = 0; i < n; i++) this.fire.add(x, y, z, rnd(-6, 6), rnd(0, 7), rnd(-6, 6), rnd(0.08, 0.2), 0, rnd(0.15, 0.45), ...c, 1, 16, 0.5); }
  shot(x, y, s, dx, len) { this.shots.push({ x, y, s, dx: dx / len, left: len }); if (this.shots.length > 40) this.shots.shift(); this.fire.add(x, y, -s - 1.1, 0, 0, -20, 0.9, 0, 0.06, 5, 3, 1.2); }
  update(dt) {
    this.fire.update(dt); this.smoke.update(dt); this.light.intensity *= Math.exp(-7 * dt); this.shake *= Math.exp(-5 * dt);
    for (const r of this.rings) if (r.visible) { const t = (r.userData.t += dt * 2.3); r.scale.setScalar(1 + t * 9 * r.userData.p); r.material.opacity = Math.max(0, 1 - t); r.visible = t < 1; }
    this.shots = this.shots.filter((b) => { const d = 130 * dt; b.s += d; b.x += b.dx * d; return (b.left -= d) > 0; });
    this.shots.forEach((b, i) => { this.o.position.set(b.x, b.y, -b.s); this.o.rotation.y = Math.atan2(-b.dx, 1); this.o.updateMatrix(); this.tr.setMatrixAt(i, this.o.matrix); }); this.tr.count = this.shots.length; this.tr.instanceMatrix.needsUpdate = true;
  }
}
