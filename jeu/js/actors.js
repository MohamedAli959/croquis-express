// Les soldats et l'hélicoptère.
import * as THREE from 'three';
import { Kit, damp } from './kit.js';

export class Soldier {
  constructor(color, dark) {
    const root = (this.root = new THREE.Group()), body = (this.body = new THREE.Group()); root.add(body);
    const cloth = '#34353a', skin = '#a9765a', boot = '#17161a', vest = '#25262b';
    const node = (kit, x, y, z, p = body) => { const g = kit.build(); g.position.set(x, y, z); p.add(g); return g; };
    this.hips = new THREE.Group(); this.hips.position.y = 0.98; body.add(this.hips);
    this.torso = node(new Kit().cap(0.24, 0.3, cloth, 0, 0.28, 0).soft(0.56, 0.5, 0.38, vest, 0, 0.32, 0).soft(0.6, 0.16, 0.4, color, 0, 0.5, 0)
      .soft(0.46, 0.5, 0.24, dark, 0, 0.32, 0.29).soft(0.38, 0.13, 0.08, '#1a1a1f', 0, 0.2, 0.43).cyl(0.09, 0.09, 0.5, '#4a4334', 0, 0.62, 0.3, 0, 0, Math.PI / 2)
      .soft(0.5, 0.1, 0.36, '#17161a', 0, 0.02, 0).soft(0.12, 0.16, 0.1, '#3f3a30', -0.2, 0.02, 0.2).soft(0.12, 0.16, 0.1, '#3f3a30', 0.2, 0.02, 0.2)
      .lamp(0.05, 0.28, 0.02, color, 3.2, -0.14, 0.36, 0.415).lamp(0.05, 0.28, 0.02, color, 3.2, 0.14, 0.36, 0.415)
      .cap(0.075, 0.8, '#141419', 0.08, 0.36, 0.5, 0, 0, 0.75).soft(0.12, 0.3, 0.08, '#141419', 0.02, 0.3, 0.5, 0, 0, 0.75), 0, 0, 0, this.hips);
    this.head = node(new Kit().cyl(0.09, 0.1, 0.14, skin, 0, 0, 0).ball(0.17, skin, 0, 0.17, -0.01).add(new THREE.SphereGeometry(0.225, 18, 12, 0, 7, 0, 1.75), color, 0, 0.2, 0.01).soft(0.44, 0.05, 0.5, dark, 0, 0.18, -0.02)
      .soft(0.08, 0.16, 0.16, '#17161a', -0.22, 0.14, 0).soft(0.08, 0.16, 0.16, '#17161a', 0.22, 0.14, 0).lamp(0.3, 0.09, 0.06, '#ffd9a0', 2.5, 0, 0.17, -0.18).lamp(0.09, 0.05, 0.03, '#ff3420', 5, 0, 0.24, 0.235), 0, 0.68, -0.02, this.hips);
    const limb = (x, side) => {
      const a = node(new Kit().ball(0.13, dark, 0, 0, 0).soft(0.2, 0.17, 0.24, color, side * 0.03, 0.03, 0).cap(0.085, 0.22, cloth, 0, -0.17, 0), x, 0.53, 0, this.hips);
      const f = node(new Kit().cap(0.075, 0.2, cloth, 0, -0.14, 0).soft(0.15, 0.16, 0.16, dark, 0, -0.08, 0).ball(0.085, '#17161a', 0, -0.32, 0), 0, -0.34, 0, a); return [a, f];
    };
    [this.aL, this.fL] = limb(-0.37, -1); [this.aR, this.fR] = limb(0.37, 1);
    const leg = (x) => {
      const a = node(new Kit().cap(0.115, 0.26, cloth, 0, -0.2, 0).soft(0.16, 0.18, 0.12, '#3f3a30', x * 0.7, -0.2, 0.02), x, 0, 0, this.hips);
      const f = node(new Kit().cap(0.09, 0.26, cloth, 0, -0.2, 0).soft(0.2, 0.15, 0.1, dark, 0, -0.02, -0.08).soft(0.2, 0.2, 0.24, boot, 0, -0.42, 0).soft(0.2, 0.11, 0.38, boot, 0, -0.48, -0.07), 0, -0.46, 0, a); return [a, f];
    };
    [this.lL, this.sL] = leg(-0.15); [this.lR, this.sR] = leg(0.15);
    this.gun = node(new Kit().soft(0.09, 0.15, 0.62, '#1b1b20', 0, 0, 0).cyl(0.03, 0.03, 0.44, '#33333b', 0, 0.03, -0.5, Math.PI / 2).soft(0.07, 0.24, 0.1, '#26262c', 0, -0.16, -0.05).soft(0.07, 0.12, 0.26, '#26262c', 0, -0.02, 0.38).lamp(0.03, 0.03, 0.12, color, 5, 0, 0.12, -0.1), 0.25, 0.42, -0.45, this.hips); this.gun.visible = false;
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.2, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec3 n,v,p;void main(){p=position;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec3 n,v,p;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);float b=.5+.5*sin(p.y*14.-t*7.);gl_FragColor=vec4(vec3(.25,.85,1.)*(f*1.05+.015+b*.03),1.);}' }));
    this.bubble.position.y = 1; this.bubble.visible = false; root.add(this.bubble);
    this.p = Math.random() * 6; this.lean = 0;
  }
  animate(r, dt, v, aiming) {
    const p = (this.p += dt * (5.5 + v * 0.36)), S = Math.sin(p), C = Math.cos(p), air = r.y > 0.05, sl = r.slide > 0, k = 18;
    const set = (o, x, z = 0) => { o.rotation.x = damp(o.rotation.x, x, k, dt); o.rotation.z = damp(o.rotation.z, z, k, dt); };
    this.body.rotation.x = damp(this.body.rotation.x, sl ? 1.12 : 0, 16, dt); this.body.position.y = damp(this.body.position.y, sl ? -0.02 : 0, 16, dt); this.body.position.z = sl ? -0.55 : 0;
    this.lean = damp(this.lean, (r.tx - r.x) * -0.14, 14, dt); this.root.rotation.z = this.lean + (r.stun > 0 ? Math.sin(p * 1.6) * 0.22 : 0); this.root.rotation.y = this.lean * 1.4;
    this.hips.position.y = 0.98 + (air || sl ? 0 : Math.abs(C) * 0.09 - 0.05);
    this.hips.rotation.x = damp(this.hips.rotation.x, sl ? -0.35 : r.stun > 0 ? -0.6 : -0.2, 12, dt); this.hips.rotation.y = air || sl ? 0 : S * 0.14; this.head.rotation.x = sl ? -0.4 : 0.14;
    if (sl) { set(this.lL, 0.75); set(this.sL, -0.35); set(this.lR, 0.4); set(this.sR, -0.75); set(this.aL, -0.7, -0.5); set(this.aR, 0.5, 0.4); set(this.fL, 0.4); set(this.fR, 0.8); }
    else if (air) { set(this.lL, 1.35); set(this.sL, -1.5); set(this.lR, -0.35); set(this.sR, -1); set(this.aL, -0.5, -0.8); set(this.aR, 1.4, 0.6); set(this.fL, 0.9); set(this.fR, 0.9); }
    else {
      this.lL.rotation.x = 0.18 + S * 1; this.sL.rotation.x = -(0.22 + 1.45 * Math.max(0, C)); this.lR.rotation.x = 0.18 - S * 1; this.sR.rotation.x = -(0.22 + 1.45 * Math.max(0, -C));
      this.aL.rotation.set(-S * 0.95 + 0.1, 0, -0.12); this.fL.rotation.x = 1.35 + S * 0.25; this.aR.rotation.set(S * 0.95 + 0.1, 0, 0.12); this.fR.rotation.x = 1.35 - S * 0.25;
    }
    this.gun.visible = aiming; if (aiming) { this.aR.rotation.set(0.75, 0, -0.1); this.fR.rotation.x = 0.8; this.aL.rotation.set(1.15, 0, 0.45); this.fL.rotation.x = 0.35; }
    this.bubble.visible = r.shield > 0 && (r.shield > 1.2 || Math.sin(r.shield * 30) > 0); this.bubble.material.uniforms.t.value += dt;
    this.root.position.set(r.x, r.y, -r.s);
  }
}

export class Heli {
  constructor(scene) {
    const g = (this.g = new THREE.Group()), k = new Kit(), a = '#2a2d31', b = '#1a1b20';
    k.add(new THREE.SphereGeometry(1, 20, 14).scale(1.05, 1, 2.1), a, 0, 0, 0).add(new THREE.SphereGeometry(0.86, 18, 12).scale(1, 0.85, 1.2), '#0b0e15', 0, 0.12, -1.35).box(0.45, 0.5, 4.2, a, 0, 0.3, 3.4, 0.04).box(0.12, 1.5, 0.9, b, 0, 1, 5.3, -0.4).box(1.9, 0.1, 0.5, b, 0, 0.45, 4.9).box(0.9, 0.6, 1.8, b, 0, 1, 0.1).cyl(0.1, 0.1, 0.6, '#444', 0, 1.5, 0)
      .box(3.8, 0.12, 0.7, b, 0, -0.1, 0.1); for (const s of [-1, 1]) { k.cyl(0.26, 0.26, 1.3, b, s * 1.75, -0.35, 0, Math.PI / 2).box(0.08, 0.08, 3, '#333', s * 0.8, -1.4, -0.2).box(0.06, 0.8, 0.06, '#333', s * 0.7, -1, -1).box(0.06, 0.8, 0.06, '#333', s * 0.7, -1, 0.8); k.add(new THREE.SphereGeometry(0.1, 8, 6), s < 0 ? '#ff2010' : '#30ff70', s * 1.95, 0, 0.1, 0, 0, 0, 9); }
    k.add(new THREE.SphereGeometry(0.24, 12, 8), '#fff0cf', 0, -0.95, -1.1, 0, 0, 0, 14); g.add(k.build({ shadow: false }));
    this.rotor = new Kit().box(10, 0.05, 0.3, '#0e0e12', 0, 0, 0).box(0.3, 0.05, 10, '#0e0e12', 0, 0, 0).build({ shadow: false }); this.rotor.position.y = 1.8; g.add(this.rotor);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(5, 40), new THREE.MeshBasicMaterial({ color: '#241c22', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = Math.PI / 2; disc.position.y = 1.8; g.add(disc);
    this.tail = new Kit().box(0.05, 1.5, 0.14, '#111', 0.2, 0, 0).box(0.05, 0.14, 1.5, '#111', 0.2, 0, 0).build({ shadow: false }); this.tail.position.set(0.1, 1, 5.5); g.add(this.tail); g.scale.setScalar(1.15);
    const cone = new THREE.CylinderGeometry(0.05, 1, 1, 32, 1, true).translate(0, -0.5, 0);
    this.beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffe0b0') }, a: { value: 0.2 } },
      vertexShader: 'varying float h;varying vec3 n,v;void main(){h=-position.y;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float h;varying vec3 n,v;uniform vec3 c;uniform float a;void main(){float e=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*a*pow(e,1.6)*(1.-h*.75),1.);}' }));
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: this.beam.material.uniforms.c }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;void main(){float d=length(u);gl_FragColor=vec4(c*(1.-smoothstep(.55,1.,d))*.34,1.);}' }));
    this.pool.rotation.x = -Math.PI / 2; this.beam.frustumCulled = this.pool.frustumCulled = false; scene.add(g, this.beam, this.pool);
    this.pos = new THREE.Vector3(0, 17, -45); this.aim = new THREE.Vector3(0, 0, -30); this.t = 0;
  }
  update(dt, camS, target, hunt) {
    this.t += dt; const t = this.t;
    const want = hunt ? [target.x * 0.4 + 3, 12.5, Math.max(target.s, camS - 2) + 15] : [Math.sin(t * 0.5) * 6, 15.5 + Math.sin(t * 0.9), camS + 40 + Math.sin(t * 0.33) * 5];
    this.rs = this.rs === undefined || Math.abs(this.rs - camS) > 150 ? camS + 40 : this.rs + (camS - (this.last ?? camS)); this.last = camS;
    this.rs = damp(this.rs, want[2], 2.4, dt); this.pos.x = damp(this.pos.x, want[0], 1.8, dt); this.pos.y = damp(this.pos.y, want[1], 2, dt); this.pos.z = -this.rs;
    this.g.position.copy(this.pos); this.g.rotation.set(0.1, Math.PI + 0.35 + Math.sin(t * 0.4) * 0.35, Math.sin(t * 0.7) * 0.1); this.rotor.rotation.y += dt * 34; this.tail.rotation.x += dt * 40;
    const ax = hunt ? target.x : Math.sin(t * 0.8) * 5, as = hunt ? target.s : camS + 22 + Math.sin(t * 0.6) * 9;
    this.as = (this.as ?? as) + (camS - (this.last2 ?? camS)); this.last2 = camS; if (Math.abs(this.as - as) > 120) this.as = as; this.as = damp(this.as, as, 5, dt); this.aim.x = damp(this.aim.x, ax, 5, dt); this.aim.z = -this.as;
    const from = this.g.localToWorld(new THREE.Vector3(0, -0.95, -1.1)), d = this.aim.clone().sub(from), L = d.length();
    this.beam.position.copy(from); this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); this.beam.scale.set(2.3, L, 2.3); this.pool.position.set(this.aim.x, 0.04, this.aim.z); this.pool.scale.setScalar(2.6);
    this.beam.material.uniforms.c.value.set(hunt ? '#ff3a22' : '#ffe0b0'); this.beam.material.uniforms.a.value = hunt ? 0.42 : 0.2;
  }
}
