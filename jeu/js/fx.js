// Dust, smoke, sparks and electric arcs.
import * as THREE from 'three';
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

class Cloud {
  constructor(scene, n, glow) {
    this.n = n; this.i = 0; this.live = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); const g = (this.g = new THREE.BufferGeometry());
    this.pos = new Float32Array(n * 3); this.dat = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
    for (const [k, a] of [['position', this.pos], ['dat', this.dat], ['col', this.col]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { h: { value: 800 }, lum: { value: 1 } },
      vertexShader: 'attribute vec3 dat,col;uniform float h;varying vec3 c;varying float a,s;void main(){c=col;a=dat.y;s=dat.z;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(h*.55,dat.x*h/max(.1,-m.z));}',
      fragmentShader: glow ? 'varying vec3 c;varying float a,s;void main(){float f=pow(max(0.,1.-length(gl_PointCoord-.5)*2.),2.);gl_FragColor=vec4(c*f*a,1.);}'
        : `uniform float lum;varying vec3 c;varying float a,s;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
          void main(){vec2 u=gl_PointCoord-.5;float t=n(u*5.+s)*.6+n(u*11.+s*2.)*.4,d=length(u)*2.+(t-.5)*.7;float k=smoothstep(1.,.15,d);if(k<.01)discard;gl_FragColor=vec4(lum*c*(.78+.35*t+.25*(-u.y+u.x*.6)),a*k);}` });
    const o = (this.o = new THREE.Points(g, this.m)); o.frustumCulled = false; o.renderOrder = glow ? 6 : 5; scene.add(o);
  }
  add(x, y, z, vx, vy, vz, size, grow, life, c, alpha = 1, grav = 0, drag = 0, floor = -9) { const i = (this.i = (this.i + 1) % this.n); Object.assign(this.p[i], { x, y, z, vx, vy, vz, size, grow, life, max: life, alpha, grav, drag, floor }); this.col.set(c, i * 3); this.dat[i * 3 + 2] = rnd(50); }
  update(dt) {
    let live = 0; this.p.forEach((q, i) => {
      if (q.life <= 0) { this.dat[i * 3] = this.dat[i * 3 + 1] = 0; return; } live++;
      q.life -= dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.floor) { q.y = q.floor; q.vy *= -0.35; } q.size += q.grow * dt;
      const k = Math.max(0, q.life / q.max); this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z; this.dat[i * 3] = q.size; this.dat[i * 3 + 1] = q.alpha * Math.min(1, k * 2.2) * Math.min(1, (q.max - q.life) * 12 + 0.2);
    });
    this.o.visible = live > 0; if (live) for (const a of ['position', 'dat', 'col']) this.g.attributes[a].needsUpdate = true;
  }
}
/* Jagged ribbons of light, rebuilt every frame. */
class Arcs {
  constructor(scene, n = 240) { this.n = n; this.a = new Float32Array(n * 18); this.k = 0; this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage)); this.m = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.4, 6), side: THREE.DoubleSide, toneMapped: false, fog: false })); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m); }
  bolt(x0, y0, z0, x1, y1, z1, w = 0.05, j = 0.35, seg = 9) { let ax = x0, ay = y0, az = z0; for (let i = 1; i <= seg; i++) { const f = i / seg, e = i < seg ? j : 0, bx = x0 + (x1 - x0) * f + rnd(-e, e), by = y0 + (y1 - y0) * f + rnd(-e, e) * 0.5, bz = z0 + (z1 - z0) * f + rnd(-e, e); if (this.k < this.n) this.a.set([ax - w, ay, az, ax + w, ay, az, bx + w, by, bz, ax - w, ay, az, bx + w, by, bz, bx - w, by, bz], this.k++ * 18); ax = bx; ay = by; az = bz; } }
  flush() { this.m.visible = this.k > 0; this.g.setDrawRange(0, this.k * 6); if (this.k) this.g.attributes.position.needsUpdate = true; this.k = 0; }
}
export class Fx {
  constructor(scene) { this.smoke = new Cloud(scene, 320, false); this.glow = new Cloud(scene, 420, true); this.arcs = new Arcs(scene); this.shake = 0; }
  dust(x, y, z, n = 6, size = 0.3, c = [0.62, 0.56, 0.48]) { for (let i = 0; i < n; i++) this.smoke.add(x + rnd(-0.3, 0.3), y + 0.08, z + rnd(-0.2, 0.2), rnd(-1.4, 1.4), rnd(0.2, 1.1), rnd(-1, 1), size * rnd(0.7, 1.3), 1.5, rnd(0.3, 0.6), c, 0.32, 0, 2); }
  spark(x, y, z, n = 10, c = [3, 1.7, 0.6]) { for (let i = 0; i < n; i++) this.glow.add(x, y, z, rnd(-5, 5), rnd(0, 6), rnd(-5, 5), rnd(0.07, 0.17), 0, rnd(0.2, 0.55), c, 1, 17, 0.5, y - 1.2); }
  burst(x, y, z, n = 14) { for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(2, 7); this.smoke.add(x, y + 0.3, z, Math.cos(a) * v, rnd(0.5, 3), Math.sin(a) * v, rnd(0.6, 1.2), 2.6, rnd(0.6, 1.3), [0.6, 0.55, 0.48], 0.5, 0, 2.5); } }
  flash(x, y, z) { this.glow.add(x, y, z, 0, 0, 0, 6, 26, 0.22, [5, 5, 5], 1); this.burst(x, y, z, 8); this.spark(x, y, z, 14, [4, 4, 4]); }
  bank(x, y, z) { const c = rnd(0.72, 0.9); this.smoke.add(x, y, z, rnd(-0.7, 0.7), rnd(0.2, 0.9), rnd(-0.5, 0.5), rnd(2, 3.4), 1.2, rnd(1.6, 2.6), [c, c, c * 1.02], 0.34, 0, 0.6); }
  update(dt) { this.shake *= Math.exp(-7 * dt); this.smoke.update(dt); this.glow.update(dt); this.arcs.flush(); }
}
