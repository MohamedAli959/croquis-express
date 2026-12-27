// Puts everything together: loading, drawing the race, camera, controls, sound cues, rooms.
import * as THREE from 'three';
import { loadGLB, Stamp } from './assets.js';
import { createWorld } from './world.js';
import { loadPeople, Person } from './people.js';
import { Fx } from './fx.js';
import { Game, LANES, ROOF, LIVES, speedAt } from './game.js';
import { Room } from './net.js';
import { createUI, COLORS } from './ui.js';
import { NAME, t } from './text.js';
import * as A from './audio.js';

const params = new URLSearchParams(location.search), view = document.getElementById('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const ui = createUI({
  onSolo: () => { A.initAudio(); solo(); }, onCreate: (n) => { A.initAudio(); room.create(n); }, onJoin: (n, c) => { A.initAudio(); room.join(n, c); }, onLeave: () => { room.leave(); clearHash(); },
  onConfig: (c) => room.config(c), onStart: (c) => { A.initAudio(); room.config(c); room.start(); }, onItem: () => act('use'), onTrap: (type, lane) => game.sabotage(type, lane),
  onPause: () => pause(true), onResume: () => pause(false), onQuit: quit, onRematch: () => (room.net ? room.rematch() : solo()), onMute: (m) => A.setMuted(m), onInvite: invite,
}); A.setMuted(ui.muted);

/* ---------- Rendering ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1200); scene.add(camera);
const steps = [['high', 2], ['mid', 1.75], ['mid', 1.4], ['low', 1.25], ['low', 1], ['low', 0.8]]; let level = clamp(+(params.get('q') ?? 1), 0, 5), world = null;
const portrait = () => camera.aspect < 0.85;
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, steps[level][1])); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.clearViewOffset(); if (game?.me.role === 'saboteur' && mode !== 'menu') { const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, portrait() ? 0 : w * -0.02, portrait() ? h * 0.27 : 0, w, h); } camera.updateProjectionMatrix(); } // the saboteur's panel covers the bottom
var game, mode;
addEventListener('resize', resize); resize();

/* ---------- Loading ---------- */
const urls = ['track', 'trains', 'trains_far', 'cars', 'props', 'world'].map((n) => `assets/${n}.glb`); let done = 0; const tickLoad = () => ui.load((done += 1) / (urls.length + 3) * 0.98);
let fx, wagons, wagonsFar, cars, wheels, props, men, boss, shieldMesh;
async function load() {
  const files = {}; await Promise.all([...urls.map((u) => loadGLB(u).then((g) => { files[u.slice(7, -4)] = g.scene; tickLoad(); })), loadPeople(loadGLB).then(tickLoad)]);
  world = await createWorld({ scene, renderer, loadGLB, quality: steps[level][0] }); tickLoad(); fx = new Fx(scene);
  const skins = {}; files.trains.traverse((o) => o.isMesh && (skins[o.material.name] = o.material)); files.trains_far.traverse((o) => o.isMesh && (o.material = skins[o.material.name] || o.material)); // same paint, fewer triangles
  const stamps = (root, max, opt) => Object.fromEntries(root.children.map((n) => [n.name, new Stamp(scene, n, typeof max === 'function' ? max(n.name) : max, opt)]));
  wagons = stamps(files.trains, 12); wagonsFar = stamps(files.trains_far, 30, { cast: false });
  props = stamps(files.props, (n) => (n === 'coin' ? 110 : 24)); props.coin.parts.forEach(([m]) => (m.castShadow = false));
  cars = {}; wheels = {}; for (const n of files.cars.children) { const isWheel = (o) => { for (let p = o; p && p !== n; p = p.parent) if (/^wheel/.test(p.name)) return true; return false; }; cars[n.name] = new Stamp(scene, n, 16, { skip: isWheel }); n.updateWorldMatrix(true, true); const w = []; n.traverse((o) => /^wheel/.test(o.name) && !/^wheel/.test(o.parent.name) && w.push(o)); const hub = w.map((o) => o.userData.hub ? new THREE.Vector3(...o.userData.hub) : new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)); wheels[n.name] = w.map((o, i) => { const keep = o.matrixWorld.clone(); const s = new Stamp(scene, o, 16); const back = new THREE.Matrix4().makeTranslation(hub[i].clone().negate()); s.parts.forEach((p) => p[1].premultiply(back)); return { s, hub: hub[i], r: hub[i].y, keep }; }); }
  men = COLORS.map((_, c) => { const p = new Person(c); p.root.visible = false; scene.add(p.root); return p; }); boss = new Person('saboteur'); boss.root.visible = false; scene.add(boss.root);
  shieldMesh = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 } }, vertexShader: 'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float f;uniform float a;void main(){gl_FragColor=vec4(.45,.8,1.,(pow(f,3.)*.75+.05)*a);}' })); m.visible = false; m.renderOrder = 4; scene.add(m); return m; });
  tickLoad();
}

/* ---------- Game, events ---------- */
mode = 'load'; let count = 0, slow = 1, paused = false, endT = 0, camS = 0, camX = 0, camY = ROOF, camK = 0, bells = 0, look = 0, lastPass = new Map(); const you = () => game.me, onScreen = (r) => clamp(1 - Math.abs(r.s - game.focus.s) / 45, 0, 1), panOf = (x) => clamp((x - camX) / 8, -1, 1);
const mine = (r) => r === you(), z = (r) => -r.s;
const on = {
  lane: (r) => mine(r) && A.play('lane', 0.7), jump: (r) => { fx.dust(r.x, r.y, z(r), 3, 0.2); mine(r) && A.play('jump'); }, slide: (r) => mine(r) && A.play('slide'), bump: (r) => mine(r) && A.play('hurt', 0.5),
  land: (r) => { fx.dust(r.x, r.y, z(r), 5); if (mine(r)) { A.play('land'); if (!calm) fx.shake = Math.max(fx.shake, 0.1); } },
  coin: (c) => { A.play('coin', 0.6); fx.spark(c.x, c.y, -c.s, 3, [1.6, 1.1, 0.4]); }, crate: (r) => { fx.spark(r.x, r.y + 1, z(r), 10, [0.8, 2, 1.4]); mine(r) && A.play('crate'); },
  use: ({ r, it, to }) => { if (mine(r) || it === 'jammer') A.play(it, mine(r) ? 1 : 0.6); if (to) ui.toast('feed.flash', { who: r, to }, mine(r) ? 'mine' : mine(to) ? 'bad' : ''); if (it === 'jammer') ui.toast('feed.jam', { who: r }, mine(r) ? 'mine' : ''); if (to) flying.push({ from: r, to, t: 0 }); },
  flash: (r) => { fx.flash(r.x, r.y + 1.2, z(r) - 0.6); A.play('flash', onScreen(r), panOf(r.x)); },
  hurt: ({ r, how, life }) => { fx.dust(r.x, r.y + 0.5, z(r), 8); if (mine(r)) { A.play('hurt'); if (!calm) fx.shake = Math.max(fx.shake, 0.45); navigator.vibrate?.(50); } else if (life) ui.toast('feed.hurt', { who: r, to: r, n: r.lives }); if (how === 'oil') A.play('slip', onScreen(r)); },
  fall: (r) => { fx.burst(r.x, 0.3, z(r), 8); mine(r) && A.play('fall'); }, block: (r) => { fx.spark(r.x, r.y + 1, z(r), 20, [0.6, 1.6, 2.6]); mine(r) && A.play('block'); },
  carhit: ({ r, car }) => { A.play('carhit', onScreen(r)); A.play('brake', onScreen(r) * 0.8); r.hitDir = car ? car.dir : 1; fx.burst(r.x, r.y + 0.5, z(r), 10); if (mine(r) && !calm) fx.shake = 1; ui.toast('feed.carhit', { who: r }, mine(r) ? 'bad' : ''); },
  near: ({ r }) => { if (mine(r)) { A.play('near', 1, 0.6); ui.flash('near'); } }, checkpoint: (r) => mine(r) && A.play('checkpoint'),
  out: (r) => { if (r.how !== 'car') ui.toast(r.how === 'left' ? 'feed.left' : 'feed.out', { who: r }, mine(r) ? 'bad' : ''); if (mine(r)) { A.play('out'); ui.big('big.out', 'bad'); } },
  done: (r) => { ui.toast('feed.done', { who: r }, mine(r) ? 'mine' : ''); if (mine(r)) { A.play('win'); ui.big('big.arrived'); } },
  trap: (p) => { A.play(p.type === 'smoke' ? 'smoke' : 'trap', 0.8, panOf(LANES[p.lane])); }, takeover: () => ui.toast('feed.takeover', {}),
  trapfire: (p) => { const x = LANES[p.lane], s = -p.s; if (p.type === 'barricade') { fx.burst(x, ROOF, s - 0.4, 9); A.play('barricade', 1, panOf(x)); } if (p.type === 'arc') A.play('arc', 1, panOf(x)); if (p.type === 'oil') A.play('oil', 0.8, panOf(x)); if (p.type === 'decouple') { A.play('decouple', 1, panOf(x)); for (let i = 0; i < p.len; i += 3) { fx.burst(x, 0.4, s - i, 5); fx.spark(x + 1.2, 1, s - i, 6); } } },
  respawn: (r) => fx.dust(r.x, r.y, z(r), 4), end: (res) => finish(res),
};
game = new Game((e, d) => { if (mode === 'menu') return; on[e]?.(d); }); const flying = [];
const room = new Room(game, { lobby: (s) => { if (mode === 'end' && s.phase === 'room' && !room.racing) toMenu(true); ui.lobby(s); }, start: () => begin(), left: (p) => ui.toast('feed.left', { who: p }), lost: () => { toMenu(true); }, slow: (v) => ui.net(v ? 'hud.slow' : null) });

function solo() { room.leave(); game.reset({ seed: (Math.random() * 2 ** 31) | 0, me: 0, host: true, mode: 'solo', roster: [{ name: '', c: 0, bot: false, local: true, role: 'runner' }] }); begin(); }
function begin() { game.auto = false; mode = 'count'; count = 3.2; slow = 1; endT = 0; paused = false; flying.length = 0; lastPass.clear(); camS = game.focus.s - 3; camK = 0; resize(); ui.screen(game.me.role === 'saboteur' ? 'sab' : 'play'); A.music(false); view.focus?.({ preventScroll: true }); }
function finish(res) {
  mode = 'end'; endT = 0; slow = 0.45; A.setSpeed(0); A.music(false); A.play(res.won || (res.kind === 'solo' && res.score > ui.best) ? 'win' : 'lose', 0.9); const solo_ = res.kind === 'solo', best = ui.best, record = solo_ && res.score > best; if (record) ui.setBest(res.score);
  ui.end({ ...res, multi: !!room.net, host: room.host, best, record }); setTimeout(() => mode === 'end' && ui.screen('end'), 1500);
}
function toMenu(lobby) { game.reset({ seed: 7 + ((Math.random() * 1e6) | 0), me: 0, host: true, mode: 'solo', roster: [{ name: '', c: 0, bot: false, local: true, role: 'runner' }] }); mode = 'menu'; pointed = false; resize(); paused = false; slow = 1; A.music(false); A.setSpeed(0); ui.net(null); if (lobby) ui.screen('lobby'); else ui.screen('menu'); }
function quit() { room.leave(); clearHash(); toMenu(); }
function pause(p) { if (mode !== 'play' && mode !== 'count') return; if (p) { if (!room.net) { paused = true; A.setSpeed(0); A.music(false); } ui.screen('pause', { multi: !!room.net }); } else { paused = false; if (mode === 'play') A.music(true, 0.4); ui.screen(game.me.role === 'saboteur' ? 'sab' : 'play'); } }
const clearHash = () => location.hash && history.replaceState(null, '', location.pathname + location.search);
async function invite() { const url = `${location.origin}${location.pathname}#${room.code}`, text = t('lobby.share', { game: NAME, code: room.code }); try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); ui.lobby({ note: 'lobby.copied' }); } } catch (e) { if (e.name !== 'AbortError') ui.lobby({ note: url }); } }

/* ---------- Controls ---------- */
function act(a) { if (mode !== 'play' || paused || game.me.role !== 'runner') return; if (!game.playing) { if (a === 'left' || a === 'right') game.watch(a === 'left' ? -1 : 1); return; } const m = you(); if (a === 'left') game.move(m, -1); if (a === 'right') game.move(m, 1); if (a === 'up') game.jump(m); if (a === 'down') game.duck(m); if (a === 'use') game.use(m); }
let touch = null;
view.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
view.addEventListener('pointermove', (e) => { if (!touch || touch.id !== e.pointerId) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24 || touch.done) return; act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down'); touch.done = true; });
addEventListener('pointerup', (e) => { if (touch?.id === e.pointerId) { if (!touch.done && performance.now() - touch.t < 260 && e.target === view) act('use'); touch = null; } }); addEventListener('pointercancel', () => (touch = null));
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'use' };
addEventListener('keydown', (e) => { if (ui.current === 'play' && KEYS[e.code]) { e.preventDefault(); if (!e.repeat) act(KEYS[e.code]); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && !room.net) pause(true); });

/* ---------- Drawing the course ---------- */
const O = new THREE.Object3D(), CAR = ['#8d1b1f', '#1d3557', '#d8dadc', '#24262a', '#7b8794', '#0f4c4a', '#b9b2a3', '#5b6b7b'].map((c) => new THREE.Color(c)), YELLOW = new THREE.Color('#e8a90c'), WHITE = new THREE.Color('#e9e9e6'), W = new THREE.Matrix4(), R = new THREE.Matrix4();
const put = (stamp, x, y, s, ry = 0, rx = 0, rz = 0) => { if (!stamp) return; O.position.set(x, y, -s); O.rotation.set(rx, ry, rz); O.updateMatrix(); stamp.add(O.matrix); };
function draw(dt) {
  const t0 = game.t, from = camS - 26, to = camS + 185; for (const set of [wagons, wagonsFar, props, cars]) for (const k in set) set[k].begin(); for (const k in wheels) for (const w of wheels[k]) w.s.begin();
  for (const w of game.wagons) {
    if (w.s + w.len < from || w.s > to) continue; let y = 0, rx = 0, rz = 0, x = LANES[w.lane]; const trap = game.traps.find((p) => p.wagon === w.id);
    if (w.gone) { const k = clamp((t0 - (w.cut ?? t0 - 9)) * 1.5, 0, 1), e = k * k; if (k >= 1 && w.s < camS - 5) continue; y = -2.7 * e; rx = -0.05 * e; rz = 0.1 * e * (w.lane ? 1 : -1); } else if (trap && t0 < trap.arm) { x += Math.sin(t0 * 70) * 0.025; if (Math.random() < dt * 20) fx.spark(x + rnd(-1.2, 1.2), 0.9, -w.s, 3); }
    put((w.s - camS > 48 && wagonsFar[w.type] ? wagonsFar : wagons)[variant(w)] || wagons[w.type], x, y, w.s, 0, rx, rz);
  }
  for (const o of game.obstacles) { if (o.gone || o.s < camS - 12 || o.s > to) continue; put(props[o.type], LANES[o.lane], o.y ?? ROOF, o.s, o.type === 'barrierarm' && o.lane === 2 ? 0 : 0); }
  for (const i of game.items) if (!i.dead && i.s > camS - 8 && i.s < to) put(props.crate, i.x, i.y - 0.4 + Math.sin(t0 * 3 + i.s) * 0.08, i.s, t0 * 1.4);
  for (const c of game.coins) if (!c.dead && c.s > camS - 1.5 && c.s < camS + 95) put(props.coin, c.x, c.y, c.s, t0 * 3.2 + c.s * 0.3);
  for (let i = flying.length; i--; ) { const f = flying[i]; f.t += dt; const k = f.t / 0.45; if (k >= 1) { flying.splice(i, 1); continue; } put(props.flash, f.from.x + (f.to.x - f.from.x) * k, f.from.y + 1.4 + Math.sin(k * Math.PI) * 1.8, f.from.s + (f.to.s - f.from.s) * k, 0, t0 * 14); }
  traffic(t0); trapsFx(t0, dt);
  for (const set of [wagons, wagonsFar, props, cars]) for (const k in set) set[k].end(); for (const k in wheels) for (const w of wheels[k]) w.s.end();
}
const variant = (w) => ((w.id * 7919) % 5 < 2 && wagons[w.type + '_b'] ? w.type + '_b' : w.type);
function traffic(t0) {
  for (const c of game.crossings) {
    if (c.s > camS + 170 || c.s + c.len < camS - 15) continue; const close = c.s - camS < 70 && c.s + c.len > camS;
    for (const k of game.carsAt(c, t0)) {
      const st = cars[k.kind]; if (!st) continue; O.position.set(k.x, 0, -k.s); O.rotation.set(0, k.dir > 0 ? 0 : Math.PI, 0); O.updateMatrix(); W.copy(O.matrix); st.add(W, k.kind === 'taxi' ? YELLOW : k.kind === 'van' || k.kind === 'truck' ? WHITE : CAR[(k.key * 31) % CAR.length]);
      for (const w of wheels[k.kind]) { O.position.copy(w.hub); O.rotation.set(0, 0, -((k.x * k.dir) / Math.max(0.25, w.r)) % 6.283); O.updateMatrix(); w.s.add(R.multiplyMatrices(W, O.matrix)); }
      if (close && mode === 'play' && Math.abs(k.s - camS - 6) < 14 && Math.abs(k.x) < 9 && lastPass.get(k.key) === undefined && lastPass.size < 60) { lastPass.set(k.key, t0); if (k.speed) A.play(k.kind === 'truck' ? 'truckpass' : 'carpass', 0.55, -k.dir); }
    }
  }
  if (lastPass.size > 50) for (const [k, v] of lastPass) if (t0 - v > 8) lastPass.delete(k);
}
function trapsFx(t0, dt) {
  for (const p of game.traps) {
    const x = LANES[p.lane], left = p.arm - t0, k = clamp(1 - left / 1.1, 0, 1); if (p.s < camS - 30) continue;
    if (p.type === 'barricade') { const drop = left > 0.18 ? 0 : clamp((0.18 - left) / 0.18, 0, 1); put(props.barricade, x, ROOF + (1 - drop * drop) * 7, p.s, 0, (1 - drop) * 0.25); }
    if (p.type === 'oil') { O.position.set(x, ROOF + 0.05, -p.s - (p.len * (0.7 - 0.7 * k)) / 2); O.rotation.set(0, 0, 0); O.scale.set(0.86 * (0.3 + 0.7 * k), 1, 0.3 + 0.7 * k); O.updateMatrix(); props.oil?.add(O.matrix); O.scale.setScalar(1); }
    if (p.type === 'arc') { const n = left > 0 ? (Math.random() < k * 0.7 ? 1 : 0) : 5; for (let i = 0; i < n; i++) { const s = p.s + rnd(0, p.len); fx.arcs.bolt(x + rnd(-0.1, 0.1), 6.3, -s, x + rnd(-1.1, 1.1), left > 0 ? rnd(5, 5.8) : ROOF + 0.03, -s + rnd(-1, 1), left > 0 ? 0.018 : 0.035); if (left <= 0) { fx.glow.add(x, 5, -s, 0, 0, 0, 3.4, 0, 0.08, [0.35, 0.5, 1], 0.8); if (Math.random() < 0.3) fx.spark(x + rnd(-1, 1), ROOF + 0.1, -s, 3, [1.4, 1.8, 3]); } } }
    if (p.type === 'smoke' && t0 < p.end) { const want = dt * (left > 0 ? 40 : 95); for (let i = Math.floor(want + Math.random()); i--; ) fx.bank(rnd(-5.4, 5.4), ROOF + rnd(0.2, 2.2), -p.s - rnd(0, p.len)); }
  }
}
function people(dt) {
  const menu = mode === 'menu'; men.forEach((p) => (p.root.visible = false)); shieldMesh.forEach((m) => (m.visible = false)); boss.root.visible = false;
  for (const r of game.racers) {
    const p = men[r.c]; if (!p || (mode !== 'menu' && game.me.role === 'runner' && r !== game.focus && r.s < camS - 2.4) || r.s < camS - 14 || r.s > camS + 120) continue; if (!r.alive) r.deadT = (r.deadT || 0) + dt; else r.deadT = 0; if (r.deadT > 4) continue;
    p.root.visible = true; p.root.position.set(r.x, r.y, -r.s); const run = mode === 'count' || menu || paused ? 0 : game.v * r.mul; p.update(r, dt, r.alive ? run : 0, { menu: menu || mode === 'count', win: r.done || (game.over && game.result?.winner === 'runners') });
    if (menu) p.root.rotation.y = Math.PI * 0.86; else { p.root.rotation.y = r.done && run < 2 ? damp(p.root.rotation.y, Math.PI, 5, dt) : clamp((r.x - r.tx) * 0.11, -0.4, 0.4); }
    if (r.alive && r.shield > 0) { const m = shieldMesh[r.c]; m.visible = true; m.position.set(r.x, r.y + 0.95, -r.s); m.material.uniforms.a.value = r.shield < 1.5 ? 0.4 + 0.6 * Math.abs(Math.sin(r.shield * 9)) : 1; }
    if (r.alive && r.turbo > 0 && Math.random() < dt * 40) fx.smoke.add(r.x + rnd(-0.3, 0.3), r.y + rnd(0.1, 1.2), -r.s + 0.6, 0, 0.2, rnd(2, 5), 0.25, 1.5, 0.35, [0.9, 0.92, 0.95], 0.3);
    if (r.alive && r.slide > 0 && !r.air && Math.random() < dt * 40) { fx.spark(r.x, r.y + 0.06, -r.s, 1); fx.dust(r.x, r.y, -r.s, 1, 0.2); }
    if (r.safe > 0 && r.alive && !menu) p.root.visible = Math.sin(r.safe * 34) > -0.55; // blinks while protected
  }
}
/* The saboteur shows up on the roof ahead during the countdown, points at the runners and vanishes. */
const VILLAIN = { alive: true, air: false, slide: 0, stun: 0, vy: 0, lane: 1, x: 0, tx: 0, mul: 1, shield: 0, turbo: 0, y: ROOF, ground: ROOF, lives: 3, c: 0 }; let pointed = false;
function villain(dt) {
  const s = game.focus.s + 9, l = game.focus.lane === 1 ? 2 : 1, x = LANES[l], y = Math.max(0, game.heightAt(l, s)); if (mode !== 'count') { if (pointed) { pointed = false; fx.burst(x, y, -s, 12); for (let i = 0; i < 10; i++) fx.bank(x + rnd(-0.4, 0.4), y + rnd(0.2, 1.8), -s); } return; }
  boss.root.visible = true; boss.root.position.set(x, y, -s); boss.root.rotation.y = Math.PI - Math.atan2(x - game.focus.x, 9) - 0.12; if (!pointed && count < 1.9) { pointed = true; boss.point(); } boss.update(VILLAIN, dt, 0, { menu: true });
}
/* ---------- Camera ---------- */
const P = new THREE.Vector3(), L = new THREE.Vector3();
function moveCamera(dt) {
  const p = portrait(), f = game.focus; let fov;
  if (mode === 'menu' || mode === 'load') { const s = world.menuSpot, a = performance.now() / 1000, q = calm ? 0 : Math.sin(a * 0.25) * 0.35; camS = f.s; P.set(s.camera.x + q, s.camera.y, s.camera.z + s.s - f.s); L.set(s.look.x, s.look.y, s.look.z + s.s - f.s); fov = p ? s.fov.portrait : s.fov.landscape; }
  else {
    const sab = game.me.role === 'saboteur', gap = f.s - camS; camS = Math.abs(gap) > 12 ? f.s : damp(camS, f.s, 20, dt); camX = damp(camX, f.x * (sab ? 0.3 : 0.72), 9, dt); camY = damp(camY, f.ground > 0.2 || f.y > ROOF ? Math.min(f.ground, ROOF) : 0, 5, dt);
    let ahead = 99; for (const c of game.crossings) if (c.s + c.len > f.s) { ahead = c.s - f.s; break; } camK = damp(camK, ahead < 24 ? 1 : 0, 2.6, dt); // stand back to show the cars
    const intro = mode === 'count' ? clamp((count - 0.6) / 2.4, 0, 1) ** 2 : 0, hop = (f.y - Math.max(0, f.ground)) * 0.28;
    P.set(camX * (1 - camK * 0.35) + intro * 3.4, camY + (p ? 4.35 : 3.7) + camK * (p ? 2.6 : 1.4) + hop - intro * 2.4, -camS + (p ? 5.9 : 5.6) + camK * (p ? 3.4 : 2) - intro * 10.5); L.set(camX * (0.85 - camK * 0.35), camY + (p ? 1.2 : 1.35) + hop * 0.6 + intro * 0.2, -camS - (p ? 6.5 : 8) + intro * 6);
    if (sab) { P.set(camX, camY + (p ? 10.5 : 9.5), -camS + (p ? 15 : 12)); L.set(camX * 0.5, camY, -camS - (p ? 9 : 14)); } fov = (p ? 70 : 54) + camK * 8 + (game.v - 17) * 0.45 + (f.turbo > 0 && !calm ? 9 : 0);
    if (mode === 'end') { endT += dt; if (f.done || game.over) { const a = Math.min(endT * 0.25, 0.8); P.x += Math.sin(a) * 2.4; P.y -= a * 1.2; } }
  }
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = damp(camera.fov, fov, 5, dt); camera.updateProjectionMatrix(); }
  const q = calm ? 0 : fx.shake * 0.35; camera.position.set(P.x + rnd(-q, q), P.y + rnd(-q, q), P.z); camera.lookAt(L); if (!calm && mode === 'play') { look = damp(look, (f.tx - f.x) * -0.007, 8, dt); camera.rotateZ(look); }
}
/* ---------- Frame ---------- */
function update(dt) {
  if (mode === 'count') { const a = Math.ceil(count); count -= dt; const b = Math.ceil(count); if (a !== b || a > 3) { if (count > 0) { ui.big(String(Math.min(3, Math.max(1, b)))); A.play('count'); } else { mode = 'play'; ui.big('big.go'); A.play('go'); A.music(true, 0.35); if (game.me.role === 'runner') ui.hint('hud.hint', 5000); } } }
  else if (mode === 'play' || mode === 'end') { if (!game.over) game.step(dt); }
  const f = game.focus; people(dt); villain(dt); draw(dt); fx.update(dt); moveCamera(dt); world.update(camS, dt, game.t, game); const h = (innerHeight * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)); fx.smoke.m.uniforms.h.value = fx.glow.m.uniforms.h.value = h;
  if (mode === 'play' || mode === 'count') { if (game.me.role === 'saboteur') ui.sab(game); else ui.hud(game); }
  if (mode === 'play') {
    const own = game.playing; A.setSpeed(game.v * f.mul, f.air ? 'air' : f.ground < 0.5 ? 'street' : 'roof', own && !(f.slide > 0));
    let near = 99; for (const c of game.crossings) if (c.s + c.len > f.s) { near = c.s - f.s; break; } if (near < 45 && (bells -= dt) <= 0) { bells = 0.5; A.play('bell', 0.35 * clamp(1 - near / 60, 0, 1)); }
  }
}
let lastT = 0, acc = 0, frames = 0;
function measure(raw) { if (document.hidden || raw > 0.4 || mode === 'load') return; acc += raw; if (++frames < 80) return; const fps = frames / acc; acc = frames = 0; if (fps > 48 || level >= steps.length - 1 || params.has('q')) return; level++; world.setQuality(steps[level][0]); resize(); }
function frame(now) { requestAnimationFrame(frame); const raw = (now - lastT) / 1000; lastT = now; if (window.jeu.hold) return; measure(raw); room.tick(Math.min(raw, 0.25)); if (paused) return; update(Math.min(raw, 0.05) * slow); renderer.render(scene, camera); }
window.jeu = { snap: () => { camS = game.focus.s; camX = game.focus.x * 0.72; camY = Math.min(game.focus.ground, ROOF); camK = game.crossings.some((c) => c.s + c.len > camS && c.s - camS < 24) ? 1 : 0; }, game, room, ui, act, update, solo, begin, scene, camera, renderer, render: () => renderer.render(scene, camera), get mode() { return mode; }, set mode(m) { mode = m; }, hold: false };

try {
  await load(); toMenu(); update(0.016); renderer.compile(scene, camera); ui.load(1); const code = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{4}$/.test(code)) ui.openLobby(code); if (!window.RTCPeerConnection) ui.setMultiplayer(false);
  requestAnimationFrame((n) => { lastT = n; frame(n); });
} catch (e) { console.error(e); ui.fail(e.message); }
