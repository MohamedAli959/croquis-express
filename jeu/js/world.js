// Le décor : ciel, ville en ruine, route mouillée, pluie, obstacles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, rnd, pick, canvasTex } from './kit.js';

export const FOG = new THREE.Color('#c98a72');
const CHUNK = 48, SLOTS = 9;

const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, fogC: { value: FOG } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t;uniform vec3 fogC;${NOISE}
    void main(){ vec3 v=normalize(d); float y=v.y, front=max(0.,-v.z);
      vec3 c=mix(vec3(1.05,.56,.3),vec3(.62,.42,.45),smoothstep(.0,.24,y));
      c=mix(c,vec3(.13,.27,.5),smoothstep(.14,.7,y));
      float sun=pow(max(0.,dot(v,normalize(vec3(.16,.075,-1.)))),9.);
      c+=vec3(1.5,.5,.12)*sun*.5;
      c+=vec3(3.2,1.5,.6)*smoothstep(.9968,.9984,dot(v,normalize(vec3(.16,.105,-1.))));
      vec2 q=v.xz/(abs(y)+.14)*1.1+vec2(t*.012,t*.02);
      float cl=smoothstep(.42,.8,fbm(q))*smoothstep(.01,.2,y);
      c=mix(c,mix(vec3(.5,.4,.46),vec3(1.5,.72,.42),pow(front,2.)*(1.-smoothstep(.05,.6,y))),cl*.8);
      c=mix(fogC,c,smoothstep(-.01,.075,y));
      if(y<0.) c=mix(fogC*.55,vec3(.06,.055,.07),smoothstep(0.,-.12,y));
      gl_FragColor=vec4(c,1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 40, 24), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

/* ---------- Façades et enseignes ---------- */
function facades() {
  const N = 1024, cols = 8, rows = 8, cw = N / cols, ch = N / rows, lit = [];
  for (let i = 0; i < 64; i++) lit.push(Math.random() < 0.17 ? pick(['#ffb45e', '#ff9640', '#ffd9a0', '#7fd4e8']) : null);
  const map = canvasTex(N, N, (g) => {
    g.fillStyle = '#a8988e'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${pick(['20,16,20', '170,150,140', '60,40,34'])},${rnd(0.03, 0.12)})`; g.fillRect(rnd(N), rnd(N), rnd(4, 90), rnd(2, 40)); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw + 24, y = r * ch + 22, w = cw - 48, h = ch - 46;
      g.fillStyle = '#3b3435'; g.fillRect(x - 8, y - 8, w + 16, h + 20);
      g.fillStyle = '#0b0c12'; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(120,140,170,.16)'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.5); g.lineTo(x + w * 0.5, y + h); g.fill();
      if (Math.random() < 0.3) { g.fillStyle = '#5b463a'; for (let k = 0; k < 3; k++) { g.save(); g.translate(x + w / 2, y + rnd(10, h - 10)); g.rotate(rnd(-0.25, 0.25)); g.fillRect(-w / 2 - 6, -6, w + 12, 13); g.restore(); } }
      g.fillStyle = '#8b7d76'; g.fillRect(x - 12, y + h + 6, w + 24, 8);
      const s = g.createLinearGradient(0, y + h, 0, y + h + 70); s.addColorStop(0, 'rgba(10,8,10,.55)'); s.addColorStop(1, 'rgba(10,8,10,0)'); g.fillStyle = s; g.fillRect(x + rnd(w * 0.5), y + h + 14, rnd(8, 30), 60);
    }
    for (let k = 0; k < 9; k++) { const x = rnd(N), y = rnd(N), R = rnd(25, 80); const s = g.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, 'rgba(8,6,8,.95)'); s.addColorStop(0.6, 'rgba(20,14,14,.7)'); s.addColorStop(1, 'rgba(20,14,14,0)'); g.fillStyle = s; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
  });
  const em = canvasTex(N, N, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
    lit.forEach((col, i) => { if (!col) return; const x = (i % 8) * cw + 24, y = Math.floor(i / 8) * ch + 22, w = cw - 48, h = ch - 46; const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, col); s.addColorStop(1, '#3a1c0c'); g.fillStyle = s; g.fillRect(x, y, w, h); g.fillStyle = '#000'; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h * 0.4, w, 5); });
  });
  for (const t of [map, em]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 1.1, bumpMap: map, bumpScale: 2, roughness: 0.85, metalness: 0.05 });
}
const SIGNS = [['HÔTEL', '#ff3b30'], ['CAFÉ', '#ffb020'], ['CINÉMA', '#35d6ff'], ['GARAGE', '#ff6a2b'], ['TABAC', '#ff2f55'], ['BAR 24H', '#4dffd0'], ['MÉTRO', '#ffd23f'], ['CASINO', '#ff4fa0']];
function signs() {
  const t = canvasTex(1024, 1024, (g) => {
    SIGNS.forEach(([txt, col], i) => {
      const y = i * 128; g.fillStyle = '#0a0709'; g.fillRect(0, y, 1024, 128);
      g.save(); g.beginPath(); g.rect(0, y, 1024, 128); g.clip();
      g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(14, y + 13, 996, 102);
      g.font = '700 92px "Saira Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = col; g.shadowBlur = 26; g.fillStyle = col; g.letterSpacing = '34px'; g.fillText(txt, 525, y + 68); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(txt, 525, y + 68); g.restore();
    });
  });
  return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(2.1, 2.1, 2.1), side: THREE.DoubleSide });
}
function signGeo(i, L, H, x, y, z, ry, rz) {
  const g = new THREE.PlaneGeometry(L, H), uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / 8);
  g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g;
}
function tower(w, h, d, x, z, y0 = 0) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, o = Math.floor(rnd(8)) / 8, o2 = Math.floor(rnd(8)) / 8, S = 26;
  g.translate(x, y0 + h / 2, z);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(nn.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i); if (Math.abs(nn.getY(i)) > 0.5) uv.setXY(i, 0.005, 0.005); else uv.setXY(i, a / S + o, p.getY(i) / S + o2); }
  return g;
}

/* ---------- Tronçons de ville ---------- */
function makeChunk(kind, facadeMat, signMat) {
  const walls = [], sg = [], k = new Kit();
  for (const side of [-1, 1]) {
    k.box(4.2, 0.28, CHUNK, '#8d827c', side * 8.7, 0.14, 0); k.box(0.3, 0.34, CHUNK, '#b9ada4', side * 6.65, 0.17, 0);
    let z = -CHUNK / 2;
    while (z < CHUNK / 2 - 3) {
      const d = Math.min(rnd(10, 17), CHUNK / 2 - z), h = rnd(13, 34), x = side * (10.8 + 7), c = z + d / 2;
      if (Math.random() < 0.8) {
        walls.push(tower(14, h, d - 0.5, x, c));
        // étages effondrés : dalles et ferraille à nu
        const n = Math.floor(rnd(1, 4));
        for (let f = 0; f < n; f++) { const s = rnd(0.35, 0.95) * (1 - f * 0.22); k.box(13.5 * s, 0.35, (d - 1) * s, '#4a4242', x + side * rnd(0, 2), h + 0.2 + f * 3, c + rnd(-1, 1)); k.box(0.6, 3, 0.6, '#3c3536', x - side * 5 * s, h + 1.5 + f * 3, c + rnd(-3, 3)); }
        for (let r = 0; r < 5; r++) k.cyl(0.05, 0.05, rnd(1.5, 4), '#5c3826', x - side * rnd(4, 7), h + rnd(0.5, 2), c + rnd(-d / 2, d / 2) * 0.8, rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4), 5);
        if (Math.random() < 0.6) for (let b = 1; b < h / 3.25 - 1; b += pick([1, 2, 3])) { k.box(1.1, 0.18, 2.6, '#4f4745', side * 10.4, b * 3.25, c); k.box(0.06, 0.9, 2.6, '#2a2628', side * 9.9, b * 3.25 + 0.5, c); }
        const roll = Math.random(), si = Math.floor(rnd(SIGNS.length));
        if (roll < 0.5) { sg.push(signGeo(si, 6.2, 1.15, side * 9.6, rnd(6, 10), c, 0, Math.PI / 2)); k.box(1.8, 0.12, 0.12, '#222', side * 10.2, 7.5, c - 0.1); }
        else if (roll < 0.85) sg.push(signGeo(si, 6, 1.1, side * 10.72, 4.1, c, -side * Math.PI / 2, 0));
        k.box(0.8, 0.14, d * 0.7, pick(['#6b2a22', '#2b4a4a', '#5a4a2c']), side * 10.3, 3.1, c, 0, 0, side * 0.35);
      } else { for (let r = 0; r < 16; r++) k.box(rnd(0.6, 3), rnd(0.4, 2), rnd(0.6, 3), pick(['#544a48', '#6b5f5a', '#3b3435']), side * rnd(10, 18), rnd(0, 2.4), c + rnd(-d / 2, d / 2), rnd(3), rnd(3), rnd(3)); k.lamp(1.6, 0.5, 1.6, '#ff5a14', 3.5, side * 13, 0.6, c, 0.3, 0.6, 0); }
      z += d;
    }
    walls.push(tower(22, rnd(38, 82), 20, side * rnd(36, 44), rnd(-12, -8)), tower(20, rnd(30, 70), 18, side * rnd(34, 46), rnd(10, 14)));
    // lampadaires
    for (const lz of [-14, 10]) { const x = side * 7.4, dead = Math.random() < 0.25; k.cyl(0.07, 0.12, 6.4, '#26252b', x, 3.4, lz, 0, 0, side * rnd(-0.03, 0.05), 8); k.box(1.9, 0.1, 0.14, '#26252b', x - side * 0.9, 6.55, lz); if (!dead) k.lamp(0.85, 0.07, 0.24, '#ffa348', 7, x - side * 1.5, 6.47, lz); }
    for (let r = 0; r < 9; r++) k.box(rnd(0.2, 1), rnd(0.15, 0.6), rnd(0.2, 1), pick(['#5b504d', '#40393a', '#7a6c64']), side * rnd(7.2, 10), 0.35, rnd(-CHUNK / 2, CHUNK / 2), rnd(3), rnd(3), rnd(3));
    if (Math.random() < 0.8) wreck(k, side * 8.6, rnd(-18, 18), rnd(-0.25, 0.25));
  }
  for (let c = 0; c < 3; c++) { const z = rnd(-22, 22), n = 9; for (let i = 0; i < n; i++) { const a = i / n - 0.5 + 0.5 / n; k.box(21 / n + 0.1, 0.05, 0.05, '#15131a', a * 21, 9.2 + 7 * a * a, z, 0, 0, 14 * a / 21 * 0.98); } }
  if (kind === 0) { // passerelle en travers de la rue
    k.box(22, 1.1, 4.5, '#5d5350', 0, 9.4, 0); k.box(22, 0.9, 0.2, '#3a3334', 0, 10.3, 2.2); for (const s of [-1, 1]) k.box(1.2, 9, 3, '#4c4442', s * 9, 4.5, 0);
    sg.push(signGeo(6, 7, 1.2, 0, 9.4, 2.3, 0, 0)); for (const s of [-1, 1]) k.lamp(0.16, 0.16, 4, '#ff3018', 5, s * 5, 8.8, 0);
  }
  const g = k.build({ mirror: true, shadow: false });
  const w = new THREE.Mesh(mergeGeometries(walls.map((x) => x.toNonIndexed())), facadeMat); w.receiveShadow = false; g.add(w);
  if (sg.length) { const s = mergeGeometries(sg), a = new THREE.Mesh(s, signMat), b = new THREE.Mesh(s, signMat); b.scale.y = -1; g.add(a, b); }
  return g;
}
function wreck(k, x, z, ry) {
  const c = pick(['#6e2f24', '#38505a', '#6a5a3a', '#3d3a40']);
  k.box(1.8, 0.6, 4, c, x, 0.8, z, 0, ry, 0).box(1.6, 0.55, 2, '#17161c', x, 1.35, z + 0.2, 0, ry, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.36, 0.36, 0.26, '#101014', x + a * 0.85, 0.5, z + b * 1.25, 0, 0, Math.PI / 2);
}

/* ---------- Route ---------- */
function makeRoad() {
  const N = 1024, puddles = Array.from({ length: 20 }, () => [rnd(N), rnd(N), rnd(40, 150), rnd(60, 230)]);
  const blot = (g, f) => puddles.forEach(([x, y, a, b]) => { for (const dy of [-N, 0, N]) { g.save(); g.translate(x, y + dy); g.scale(a, b); const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); f(s); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); } });
  const map = canvasTex(N, N, (g) => {
    g.fillStyle = '#55525a'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 14000; i++) { const v = rnd(20, 105) | 0; g.fillStyle = `rgba(${v},${v},${v + 6},.35)`; g.fillRect(rnd(N), rnd(N), rnd(1, 4), rnd(1, 4)); }
    g.strokeStyle = 'rgba(8,8,12,.8)'; for (let i = 0; i < 16; i++) { g.lineWidth = rnd(1, 4); g.beginPath(); let x = rnd(N), y = rnd(100, 700); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += rnd(-36, 36), y += rnd(6, 34)); g.stroke(); }
    g.fillStyle = 'rgba(226,212,184,.72)'; for (const x of [N * 0.385, N * 0.615]) for (const y of [90, 602]) g.fillRect(x - 6, y, 12, 250);
    g.fillStyle = 'rgba(236,160,52,.7)'; for (const x of [22, N - 34]) g.fillRect(x, 0, 11, N);
    for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(40,38,45,.7)'; g.fillRect(rnd(N), rnd(N), rnd(2, 16), rnd(1, 5)); }
    g.globalCompositeOperation = 'destination-out'; // plus transparent = plus de reflets
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, N, N);
    blot(g, (s) => { s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(0.75, 'rgba(0,0,0,.4)'); s.addColorStop(1, 'rgba(0,0,0,0)'); });
  });
  const rough = canvasTex(512, 512, (g) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 512, 512); g.scale(0.5, 0.5); blot(g, (s) => { s.addColorStop(0, 'rgba(18,18,18,1)'); s.addColorStop(0.75, 'rgba(24,24,24,.9)'); s.addColorStop(1, 'rgba(60,60,60,0)'); }); }, false);
  for (const t of [map, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 420 / 26); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 420), new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0.1, transparent: true, envMapIntensity: 1.3 }));
  // Le soleil rasant éblouirait : on ne garde qu'un peu de son éclat direct.
  m.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular * .1, vec3(.35));'); };
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.frustumCulled = false;
  m.userData.move = (z) => { m.position.z = z - 180; const o = -m.position.z / 26; map.offset.y = rough.offset.y = o - Math.floor(o); };
  return m;
}
function makeRain() {
  const n = 900, p = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = rnd(-14, 14), y = rnd(16), z = rnd(-34, 6); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, v: { value: 20 }, z0: { value: 0 } },
    vertexShader: 'attribute float e;uniform float t,v,z0;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*21.,16.);p.z=mod(p.z+z0,40.)-34.;p.y+=e*.62;p.x+=e*.05;p.z-=e*v*.018;a=e;gl_Position=projectionMatrix*viewMatrix*vec4(p.x+cameraPosition.x*.8,p.y-1.,p.z+cameraPosition.z,1.);}',
    fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.75,.6,.62,1.)*(.025+.06*(1.-a));}' });
  const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; return m;
}

export class World {
  constructor(scene) {
    this.sky = makeSky(); this.road = makeRoad(); this.rain = makeRain(); scene.add(this.sky, this.road, this.rain);
    const f = facades(), s = signs(); this.mats = { f, s };
    this.chunks = Array.from({ length: SLOTS }, (_, i) => { const c = makeChunk(i % 5, f, s); scene.add(c); return c; });
  }
  update(z, dt, v) {
    const base = Math.floor(-z / CHUNK) - 1;
    this.chunks.forEach((c, i) => { const n = base + ((((i - base) % SLOTS) + SLOTS) % SLOTS); c.position.z = -(n + 0.5) * CHUNK; });
    this.road.userData.move(z); this.sky.position.set(0, 0, z); this.sky.material.uniforms.t.value += dt;
    const u = this.rain.material.uniforms; u.t.value += dt; u.v.value = v; u.z0.value = -z % 40;
    this.mats.s.color.setScalar(Math.random() < 0.012 ? 0.9 : 2.1);
  }
}

/* ---------- Obstacles (avant en z=0, longueur vers -z) ---------- */
const stripes = (k, w, x, y, z, h = 0.24) => { const n = 7; for (let i = 0; i < n; i++) k.box(w / n, h, 0.05, i % 2 ? '#16141a' : '#f0a020', x + (i + 0.5 - n / 2) * w / n, y, z); };
export const MODELS = {
  barrier() { // à sauter
    const k = new Kit(); k.box(2.5, 0.62, 0.55, '#8b807a', 0, 0.42, -0.3).box(2.6, 0.24, 0.85, '#6f6560', 0, 0.12, -0.3).box(2.4, 0.16, 0.3, '#9b8f88', 0, 0.8, -0.3);
    stripes(k, 2.4, 0, 0.56, 0.0); for (const s of [-1, 1]) k.cyl(0.05, 0.05, 0.25, '#222', s * 1.05, 0.98, -0.3).add(new THREE.SphereGeometry(0.11, 10, 8), '#ff4a12', s * 1.05, 1.13, -0.3, 0, 0, 0, 4.5); return k.build({ mirror: true });
  },
  tires() { // à sauter
    const k = new Kit(); for (const x of [-0.8, 0, 0.8]) for (let i = 0; i < 2; i++) k.add(new THREE.TorusGeometry(0.33, 0.15, 8, 16), '#141318', x + rnd(-0.06, 0.06), 0.16 + i * 0.29, -0.35, Math.PI / 2);
    k.add(new THREE.ConeGeometry(0.17, 0.42, 7), '#ff5a10', -0.8, 0.72, -0.35, 0, 0, 0.1, 2.4).add(new THREE.ConeGeometry(0.14, 0.36, 7), '#ff8a1c', 0.1, 0.7, -0.35, 0, 0, -0.1, 3).add(new THREE.ConeGeometry(0.17, 0.4, 7), '#ff5a10', 0.8, 0.7, -0.35, 0, 0, 0, 2.4); return k.build({ mirror: true });
  },
  beam() { // à passer dessous
    const k = new Kit(); for (const s of [-1, 1]) k.box(0.22, 3, 0.22, '#3d3a44', s * 1.3, 1.5, -0.2).box(0.5, 0.2, 0.7, '#2b2930', s * 1.3, 0.1, -0.2);
    k.box(2.8, 1.15, 0.28, '#5a2620', 0, 2, -0.2); stripes(k, 2.7, 0, 1.55, -0.03, 0.22); stripes(k, 2.7, 0, 2.46, -0.03, 0.18);
    k.lamp(2.5, 0.07, 0.07, '#ff2415', 7, 0, 1.38, -0.05); for (const s of [-1, 0, 1]) k.add(new THREE.ConeGeometry(0.22, 0.26, 3), '#ffb52c', s * 0.75, 2.02, 0, Math.PI, 0, 0, 3); return k.build({ mirror: true });
  },
  bus() { // à contourner
    const k = new Kit(), L = 8.5; k.box(2.45, 2.2, L, '#7d2f22', 0, 1.65, -L / 2).box(2.5, 0.16, L, '#c9b9a4', 0, 1.28, -L / 2).box(2.3, 0.2, L - 0.4, '#8f8078', 0, 2.82, -L / 2).box(2.2, 0.85, 0.08, '#0c0d13', 0, 2.1, 0.02).box(2.5, 0.4, 0.2, '#25232a', 0, 0.62, 0.02);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(0.05, 0.8, 1.2, '#0b0c12', s * 1.24, 2.1, -1.1 - i * 1.55);
    for (const z of [-1.4, -L + 1.6]) for (const s of [-1, 1]) k.cyl(0.46, 0.46, 0.3, '#0e0e12', s * 1.1, 0.46, z, 0, 0, Math.PI / 2, 16);
    for (const s of [-1, 1]) k.lamp(0.34, 0.2, 0.06, '#ff2a18', 6, s * 0.95, 0.95, 0.09); k.lamp(1.5, 0.2, 0.05, '#ff9d2e', 2.6, 0, 2.66, 0.06).box(0.9, 0.5, 0.1, '#5e554f', -0.5, 1.7, 0.05, 0, 0, 0.4); return k.build({ mirror: true });
  },
  box() { // conteneur, à contourner
    const k = new Kit(), L = 5.5; k.box(2.4, 2.5, L, '#27505a', 0, 1.3, -L / 2); for (let i = 0; i < 9; i++) k.box(0.09, 2.3, 0.08, '#38707c', -1.05 + i * 0.262, 1.3, 0.03); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) k.box(0.08, 2.3, 0.14, '#38707c', s * 1.21, 1.3, -0.3 - i * 0.44);
    for (const s of [-1, 1]) k.box(0.16, 2.6, 0.16, '#1b3339', s * 1.15, 1.3, 0.02); stripes(k, 2.3, 0, 0.3, 0.1, 0.3); k.lamp(0.5, 0.1, 0.05, '#ff4a12', 6, 0, 2.4, 0.1); return k.build({ mirror: true });
  },
  crate() { // caisse d'arme
    const k = new Kit(); k.box(0.8, 0.8, 0.8, '#3c4632', 0, 0, 0); for (const a of [-1, 1]) { k.box(0.88, 0.12, 0.88, '#20251c', 0, a * 0.36, 0); for (const b of [-1, 1]) k.lamp(0.07, 0.62, 0.07, '#ffc44d', 6, a * 0.41, 0, b * 0.41); }
    for (const [x, z, r] of [[0, 0.41, 0], [0.41, 0, 1], [0, -0.41, 0], [-0.41, 0, 1]]) k.lamp(r ? 0.03 : 0.34, 0.1, r ? 0.34 : 0.03, '#ffe3a0', 4, x, 0, z).lamp(r ? 0.03 : 0.1, 0.34, r ? 0.1 : 0.03, '#ffe3a0', 4, x, 0, z); return k.build({ mirror: false });
  },
  mine() { const k = new Kit(); k.cyl(0.42, 0.52, 0.16, '#26262c', 0, 0.09, 0, 0, 0, 0, 16).cyl(0.2, 0.24, 0.12, '#3b3b44', 0, 0.21, 0); k.add(new THREE.SphereGeometry(0.1, 10, 8), '#ff1d10', 0, 0.3, 0, 0, 0, 0, 10).add(new THREE.TorusGeometry(0.47, 0.025, 6, 24), '#ff2a18', 0, 0.12, 0, Math.PI / 2, 0, 0, 5); return k.build({ mirror: true }); },
  rocket() { const k = new Kit(); k.cyl(0.11, 0.11, 0.8, '#55604a', 0, 0, 0, Math.PI / 2).add(new THREE.ConeGeometry(0.11, 0.3, 12), '#a33a22', 0, 0, -0.55, -Math.PI / 2); for (let i = 0; i < 4; i++) k.box(0.02, 0.34, 0.2, '#30362a', 0, 0, 0.36, 0, 0, i * Math.PI / 4); k.add(new THREE.SphereGeometry(0.13, 10, 8), '#ff9a30', 0, 0, 0.48, 0, 0, 0, 12); return k.build(); },
};
export const LENGTH = { barrier: 0.7, tires: 0.7, beam: 0.4, bus: 8.5, box: 5.5 };
export const NEED = { barrier: 'jump', tires: 'jump', beam: 'slide', bus: 'dodge', box: 'dodge' };
export class Pool {
  constructor(scene) { this.scene = scene; this.free = {}; }
  get(type) { const l = (this.free[type] ??= []); const m = l.pop() || Object.assign(MODELS[type](), { name: type }); m.visible = true; m.rotation.set(0, 0, 0); m.scale.setScalar(1); this.scene.add(m); return m; }
  put(m) { this.scene.remove(m); (this.free[m.name] ??= []).push(m); }
}
