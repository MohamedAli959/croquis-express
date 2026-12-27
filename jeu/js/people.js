// The people: six runners and the saboteur. One skeleton layout, one set of clips, one small file per person.
import * as THREE from 'three';
import { COLORS } from './course.js';

const DIR = 'assets/', FILES = ['runner_0', 'runner_1', 'runner_2', 'runner_3', 'runner_4', 'runner_5', 'saboteur'];
const LOADED = {}; let clips = null, refHips = null;
// Ground covered by one full cycle (two steps) of each gait, metres, for a leg of the reference length. Measured from the clips.
const GAITS = [['jog', 2.125, 4.5], ['stride', 5, 11], ['run', 8, 17], ['sprint', 12, 28]]; // name, metres per cycle, speed where it is pure
const V = new THREE.Vector3(), clamp = THREE.MathUtils.clamp;

/** Hair cards are lit as part of the volume: both sides keep the same normal. */
function oneNormal(m) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  m.customProgramCacheKey = () => 'hair';
}
// Special cloth: metal, shine (factor on the roughness), own light. Everything else is plain dyed cloth.
const CLOTH = { 10: [0.62, 0.42, 0.05], 11: [0, 0.85, 0.3] }, GRIP = 2; // GRIP: height of the hands above the root while hanging
/** The garment is painted mid grey; alpha of the colour map says where the dye goes (folds, wear, prints and zips stay). */
function dyed(src) {
  const m = src.clone(), u = m.userData.dye = { dyeColor: { value: new THREE.Color(1, 1, 1) }, dyeCloth: { value: new THREE.Vector3(0, 1, 0) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = ('uniform vec3 dyeColor, dyeCloth;\n' + s.fragmentShader)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat dye = diffuseColor.a; float cloth = dot(diffuseColor.rgb, vec3(0.333)); diffuseColor.a = 1.0; diffuseColor.rgb *= mix(vec3(1.0), dyeColor * 2.0, dye);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, dyeCloth.x, dye); roughnessFactor *= mix(1.0, dyeCloth.y, dye);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += dyeColor * dyeCloth.z * dye * cloth;');
  };
  m.customProgramCacheKey = () => 'dyed'; return m;
}
/** Loads clips + every person (or only `ids`: 0..5 and 'saboteur'). */
export async function loadPeople(loadGLB, ids = [0, 1, 2, 3, 4, 5, 'saboteur']) {
  const common = await loadGLB(DIR + 'people_anim.glb'), shared = {};
  common.scene.traverse((o) => { if (o.isMesh) shared[o.material.name] = o.material; });
  common.scene.updateMatrixWorld(true); refHips = common.scene.getObjectByName('hips').position.clone();
  clips = Object.fromEntries(common.animations.map((c) => [c.name, c]));
  await Promise.all(ids.map(async (id) => {
    const k = id === 'saboteur' ? 6 : id, g = await loadGLB(`${DIR}${FILES[k]}.glb`);
    g.scene.traverse((o) => {
      if (!o.isMesh) return; const m = o.material;
      if (m.name === 'hair') { m.map = shared.hair.map; m.normalMap = shared.hair.normalMap; m.alphaTest = 0.4; m.side = THREE.DoubleSide; m.envMapIntensity = 0.7; oneNormal(m); }
      if (m.name === 'skin') m.roughnessMap = shared.skin.roughnessMap, m.roughness = 1;
      for (const t of ['map', 'normalMap']) if (m[t]) m[t].anisotropy = 8;
    });
    // Same angles for everybody; only the height of the hips follows the length of the legs.
    const own = g.scene.getObjectByName('hips').position.clone(), scale = own.y / refHips.y, set = {};
    for (const [n, c] of Object.entries(clips)) set[n] = new THREE.AnimationClip(n, c.duration, c.tracks.map((t) => {
      if (t.name !== 'hips.position') return t; const u = t.clone(), a = u.values = Float32Array.from(t.values);
      for (let i = 0; i < a.length; i += 3) { a[i] = own.x + (a[i] - refHips.x) * scale; a[i + 1] = own.y + (a[i + 1] - refHips.y) * scale; a[i + 2] = own.z + (a[i + 2] - refHips.z) * scale; }
      return u;
    }));
    LOADED[k] = { scene: g.scene, clips: set, scale };
  }));
}
/** Deep copy with its own bones; geometry and materials stay shared. */
function copy(src) {
  const root = src.clone(true), a = [], b = []; src.traverse((o) => a.push(o)); root.traverse((o) => b.push(o));
  a.forEach((o, i) => { if (o.isSkinnedMesh) b[i].bind(new THREE.Skeleton(o.skeleton.bones.map((x) => b[a.indexOf(x)]), o.skeleton.boneInverses), o.bindMatrix); });
  return root;
}

export class Person {
  /** p: person 0..5 or 'saboteur'; c: colour index 0..11 (default: the person's own). The caller places `root` (origin between the feet, facing -Z). */
  constructor(p, c = p) {
    const k = p === 'saboteur' ? 6 : p, src = LOADED[k]; if (!src) throw new Error('person not loaded: ' + p);
    this.p = p; this.c = null; this.boss = k === 6; this.scale = src.scale; this.root = new THREE.Group(); this.lean = new THREE.Group(); this.body = copy(src.scene); this.lean.add(this.body); this.root.add(this.lean);
    this.body.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.isSkinnedMesh) o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); } });
    if (!this.boss) { this.body.traverse((o) => { if (o.isMesh && o.material.name === 'outfit') this.outfit = o.material = dyed(o.material); }); this.setColor(c); }
    this.mixer = new THREE.AnimationMixer(this.body); this.act = {}; this.w = {};
    for (const [n, clip] of Object.entries(src.clips)) { const a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); a.enabled = true; a.paused = true; this.act[n] = a; this.w[n] = 0; }
    this.sway = [0, 1, 2].map((i) => this.body.getObjectByName('sway' + i)); this.swing = this.sway.map(() => ({ x: 0, z: 0, vx: 0, vz: 0 }));
    this.head = this.body.getObjectByName('head'); this.phase = Math.random(); this.t = Math.random() * 4; this.state = ''; this.since = 0; this.v = 0; this.tilt = 0; this.px = null; this.hx = new THREE.Vector3(); this.air = false; this.pointing = -1;
    this.tossing = -1; this.pitch = 0; this.vp = 0; this.fix = src.fix ||= this.reach();
  }
  /** Main garment in any of the 12 COLORS (the saboteur keeps the petrol jacket). */
  setColor(c) {
    if (this.boss || c === this.c || !COLORS[c]) return; this.c = c; const d = this.outfit.userData.dye;
    d.dyeColor.value.set(COLORS[c]); d.dyeCloth.value.set(...(CLOTH[c] || [0, 1, 0]));
  }
  /** Where the hands of this person are in the hang clip: offset that brings them exactly to the grip. */
  reach() {
    const a = this.act.hang; a.setEffectiveWeight(1); a.time = 0; this.mixer.update(0); this.body.updateMatrixWorld(true); const p = new THREE.Vector3();
    for (const s of 'lr') for (const [b, w] of [['hand_', 0.45], ['grip1_', 0.55]]) p.addScaledVector(this.body.getObjectByName(b + s).getWorldPosition(V), w / 2);
    a.setEffectiveWeight(0); return new THREE.Vector3(0, GRIP - p.y, -p.z);
  }
  /** Throw something ahead once (0.6 s, upper body only: the legs go on running). Leaves the hand after 0.27 s. */
  toss() { this.tossing = 0; }
  /** Saboteur: point ahead once. */
  point() { this.pointing = 0; }
  /** r: runner state; speed: m/s along the track; opts {menu, win, clip, at}. clip/at force one frame of one clip (tests). */
  update(r, dt, speed = 0, opts = {}) {
    dt = Math.min(dt, 0.1); this.t += dt; r ||= {};
    const h = (r.y || 0) - (r.ground || 0), fly = r.air ?? h > 0.12, still = opts.menu || this.boss || speed < 0.6;
    // ---- what is going on
    let s = 'go';
    if (r.alive === false && !opts.menu) s = 'thrown';
    else if (opts.win && speed < 2) s = 'celebrate';
    else if (opts.menu || this.boss) s = this.pointing >= 0 ? 'point' : this.boss ? 'menace' : 'idle';
    else if (r.zip > 0) s = 'hang';
    else if (fly) s = (r.vy || 0) > 1.5 || (this.state === 'jump' && (r.vy || 0) > -3.5) ? 'jump' : 'fall';
    else if (r.slide > 0) s = 'slide';
    else if (r.stun > 0.05 && speed > 0.6 && (this.state === 'stumble' ? this.since < 0.68 : (r.stun || 0) > (this.stun || 0) + 0.05)) s = 'stumble';
    else if (this.state === 'stumble' && this.since < 0.68) s = 'stumble';
    else if ((this.state === 'fall' || this.state === 'jump' || this.state === 'land') && speed > 2 && (this.state !== 'land' || this.since < 0.3)) s = 'land';
    else if (still) s = 'idle';
    this.stun = r.stun || 0;
    if (s !== this.state) { if (this.state === 'land' && s === 'go') this.phase = Math.min(this.since, 0.42) * 2.05; if (this.state === 'stumble' && s === 'go') this.phase = 0.55 + this.since * 2.3; this.state = s; this.since = 0; if (s === 'celebrate') this.t = 0; if (s === 'hang') this.vp = 3.4; } else this.since += dt;
    if (this.pointing >= 0 && (this.pointing += dt) > 1.75) this.pointing = -1;
    // ---- gait: weights from the speed, one shared phase, cadence that keeps the planted foot still
    this.v += (speed - this.v) * (1 - Math.exp(-dt * 12)); const v = this.v, goal = {}; let per = 0; const g = [0, 0, 0, 0];
    if (v <= GAITS[0][2]) g[0] = 1; else if (v >= GAITS[3][2]) g[3] = 1; else { const i = GAITS.findIndex((q) => v < q[2]) - 1, x = (v - GAITS[i][2]) / (GAITS[i + 1][2] - GAITS[i][2]); g[i] = 1 - x; g[i + 1] = x; }
    GAITS.forEach((q, i) => (per += g[i] * q[1])); this.phase = (this.phase + (dt * Math.min(speed / (per * this.scale), 3.1))) % 1;
    if (s === 'go') GAITS.forEach((q, i) => (goal[q[0]] = g[i])); else goal[s] = 1;
    // ---- cross-fade
    const quick = { land: 22, slide: 20, jump: 18, stumble: 20, thrown: 30, hang: 18, fall: 9, go: 14 }[s] || 7, k = opts.snap ? 1 : 1 - Math.exp(-dt * quick); let sum = 0;
    for (const n in this.w) { this.w[n] += ((goal[n] || 0) - this.w[n]) * k; if (this.w[n] < 0.004) this.w[n] = 0; sum += this.w[n]; }
    for (const n in this.act) {
      const a = this.act[n], d = a.getClip().duration, on = this.w[n] / (sum || 1); a.setEffectiveWeight(on); if (!on) continue;
      if (n === 'jog' || n === 'stride' || n === 'run' || n === 'sprint') a.time = this.phase * d;
      else if (n === 'idle' || n === 'menace' || n === 'fall' || n === 'slide' || n === 'hang' || n === 'celebrate') a.time = this.t % d;
      else if (n === 'point') a.time = clamp(this.pointing < 0 ? d : this.pointing, 0, d);
      else if (n === s) a.time = Math.min(this.since, d - 1e-3); else a.time = Math.min(a.time + dt, d - 1e-3);
    }
    // ---- throw: laid over whatever the arm was doing (the mixer divides by the sum of the weights)
    if (this.tossing >= 0 && (this.tossing += dt) > 0.6) this.tossing = -1;
    if (this.tossing >= 0 && s !== 'hang' && s !== 'thrown') { const t = this.tossing, e = Math.min(0.985, THREE.MathUtils.smoothstep(t, 0, 0.09) * (1 - THREE.MathUtils.smoothstep(t, 0.42, 0.6))); this.act.throw.setEffectiveWeight(e / (1 - e)); this.act.throw.time = t; }
    if (opts.clip) for (const n in this.act) { const a = this.act[n]; a.setEffectiveWeight(n === opts.clip ? 1 : 0); if (n === opts.clip) a.time = Math.min(opts.at, a.getClip().duration - 1e-4); }
    this.mixer.update(0);
    // ---- lean into lane changes
    const x = r.x ?? 0, vx = this.px === null || dt <= 0 ? 0 : clamp((x - this.px) / dt, -14, 14); this.px = x;
    // Hanging: the body swings around the grip (forward kick when grabbing, dragged back by the wind, sideways in a lane change).
    const hw = opts.clip ? +(opts.clip === 'hang') : this.w.hang / (sum || 1), hang = s === 'hang';
    this.tilt += ((hang ? clamp(-vx * 0.05, -0.5, 0.5) : clamp(-vx * 0.026, -0.3, 0.3)) - this.tilt) * (1 - Math.exp(-dt * (hang ? 6 : 11)));
    for (let i = 0, h = dt / 4; i < 4; i++) { this.vp += (((hang ? -0.16 : 0) - this.pitch) * (hang ? 24 : 90) - this.vp * (hang ? 3.2 : 16)) * h; this.pitch += this.vp * h; }
    const L = this.lean; L.rotation.set(this.pitch, 0, r.alive === false || opts.menu ? 0 : this.tilt); L.position.set(0, GRIP * hw, 0).sub(V.set(0, GRIP * hw, 0).applyEuler(L.rotation)); this.body.position.copy(this.fix).multiplyScalar(hw);
    this.dangle(dt, speed, vx, r.vy || 0);
  }
  /** Pony tail / coat tails: three damped pendulums pushed by wind, bounce and turns. */
  dangle(dt, speed, vx, vy) {
    if (!this.sway[0] || dt <= 0) return; this.head.getWorldPosition(V); V.sub(this.root.position); const up = clamp((V.y - this.hx.y) / dt, -5, 5); this.hx.copy(V);
    const wind = this.boss ? 0.10 + 0.07 * Math.sin(this.t * 1.3) + 0.05 * Math.sin(this.t * 3.1) : clamp(speed / 26, 0, 1) * 0.62, n = Math.min(4, Math.ceil(dt / 0.012)), h = dt / n;
    for (let j = 0; j < n; j++) this.swing.forEach((q, i) => {
      const flap = Math.sin(this.t * (9 + 2 * i) - i * 1.1) * wind * (0.10 + 0.09 * i), tx = -wind * (0.75 - 0.12 * i) + flap + clamp(up * 0.13 + vy * 0.018, -0.5, 0.5), tz = clamp(-vx * 0.035, -0.4, 0.4) + Math.sin(this.t * 6.3 + i) * wind * 0.12;
      const st = 90 - i * 18, dm = 9 - i; q.vx += ((tx - q.x) * st - q.vx * dm) * h; q.vz += ((tz - q.z) * st - q.vz * dm) * h; q.x += q.vx * h; q.z += q.vz * h;
    });
    this.sway.forEach((b, i) => b.rotation.set(clamp(this.swing[i].x, -1.1, 0.35), 0, clamp(this.swing[i].z, -0.6, 0.6)));
  }
}
