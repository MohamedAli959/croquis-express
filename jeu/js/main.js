// Puts everything together: loading, drawing the race, camera, controls, sound cues, rooms.
import * as THREE from 'three';
import { loadGLB, Stamp } from './assets.js';
import * as World from './world.js';
import { loadPeople, Person } from './people.js';
import { Fx } from './fx.js';
import { Game, LANES, ROOF, WIRE, CITIES, cityAt, stageAt } from './game.js';
import { Room } from './net.js';
import { createUI, COLORS } from './ui.js';
import { readDefi } from './progress.js';
import { NAME, t } from './text.js';
import * as A from './audio.js';

const params = new URLSearchParams(location.search), view = document.getElementById('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const ui = createUI({
  onSolo: () => { A.initAudio(); solo(); }, onDaily: ({ seed }) => { A.initAudio(); solo({ kind: 'daily', seed }); }, onDefi: ({ seed, time, name }) => { A.initAudio(); clearHash(); solo({ kind: 'defi', seed, rival: { name, time } }); }, onChallenge: challenge,
  onDress: (d, o) => dressUp(d, o), onMission: () => {}, onSound: (n, k) => (n === 'combo' ? A.playCombo(k) : A.play(n)), onCreate: (n) => { A.initAudio(); room.create(n, ui.dress); }, onJoin: (n, c) => { A.initAudio(); room.join(n, c, ui.dress); }, onLeave: () => { room.leave(); clearHash(); },
  onConfig: (c) => room.config(c), onStart: (c) => { A.initAudio(); room.config(c); room.start(); }, onItem: () => act('use'), onTrap: (type, lane) => game.sabotage(type, lane),
  onPause: () => pause(true), onResume: () => pause(false), onQuit: quit, onRematch: () => (room.net ? room.rematch() : solo(last.kind === 'solo' ? {} : last)), onMute: (m) => A.setMuted(m), onInvite: invite,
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
const urls = ['trams', 'trams_far', 'cars', 'props'].map((n) => `assets/${n}.glb`); let done = 0; const tickLoad = () => ui.load((done += 1) / (urls.length + 3) * 0.98);
const start = +params.get('seed') || (Math.random() * 2 ** 31) | 0; // seed of the first course: only its town is loaded before the menu
const fleet = {}, signs = {}; let fx, dressed, glows = [], front = {}, beams, cable, cars, wheels, props, men, boss, shieldMesh;
async function load() {
  const files = {}; await Promise.all([...urls.map((u) => loadGLB(u).then((g) => { files[u.slice(7, -4)] = g.scene; tickLoad(); })), loadPeople(loadGLB).then(tickLoad)]);
  world = await World.createWorld({ scene, renderer, loadGLB, quality: steps[level][0], city: cityAt(0, start).kind }); buildGoal(); world.onflock = (e) => mode === 'play' && e.kind !== 'gull' && setTimeout(() => A.play('crow', 0.8, (e.side || 0) * 0.6), 700); tickLoad(); const worldOwn = new Set(); scene.traverse((o) => o.isMesh && worldOwn.add(o.material)); fx = new Fx(scene);
  const skins = {}; files.trams.traverse((o) => o.isMesh && (skins[o.material.name] = o.material)); files.trams_far.traverse((o) => o.isMesh && (o.material = skins[o.material.name] || o.material)); // same paint, fewer triangles
  const stamps = (root, max, opt) => Object.fromEntries(root.children.map((n) => [n.name, new Stamp(scene, n, typeof max === 'function' ? max(n.name) : max, opt)]));
  fleet.tram = { near: stamps(files.trams, 12), far: stamps(files.trams_far, 30, { cast: false }) }; dressed = (kind, near, far) => { const own = {}; near.traverse((o) => o.isMesh && (own[o.material.name] = o.material)); far.traverse((o) => o.isMesh && (o.material = own[o.material.name] || o.material)); fleet[kind] = { near: stamps(near, 12), far: stamps(far, 30, { cast: false }) }; for (const m of Object.values(own)) { if (/glow/.test(m.name)) glows.push(m); world.lampLit?.(m); } };
  props = stamps(files.props, (n) => (n === 'coin' ? 110 : 24)); props.coin.parts.forEach(([m]) => (m.castShadow = false));
  cars = {}; wheels = {}; for (const n of files.cars.children) front[n.name] = n.userData.front; for (const n of files.cars.children) { const isWheel = (o) => { for (let p = o; p && p !== n; p = p.parent) if (/^wheel/.test(p.name)) return true; return false; }; cars[n.name] = new Stamp(scene, n, 16, { skip: isWheel, cast: n.name !== 'beam_light' }); n.updateWorldMatrix(true, true); const w = []; n.traverse((o) => /^wheel/.test(o.name) && !/^wheel/.test(o.parent.name) && w.push(o)); const hub = w.map((o) => o.userData.hub ? new THREE.Vector3(...o.userData.hub) : new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)); wheels[n.name] = w.map((o, i) => { const keep = o.matrixWorld.clone(); const s = new Stamp(scene, o, 16); const back = new THREE.Matrix4().makeTranslation(hub[i].clone().negate()); s.parts.forEach((p) => p[1].premultiply(back)); return { s, hub: hub[i], r: hub[i].y, keep }; }); }
  for (const f of [files.trams, files.cars, files.props]) f.traverse((o) => { if (o.isMesh && /glow|^props_/.test(o.material.name) && !glows.includes(o.material)) glows.push(o.material); if (o.isMesh && o.material.name === 'beam_light') { beams = o.material; beams.transparent = true; beams.depthWrite = false; beams.blending = THREE.AdditiveBlending; o.castShadow = false; } });
  for (const [k, geo] of [['zone', new THREE.PlaneGeometry(3, 1).rotateX(-Math.PI / 2).translate(0, 0.05, -0.5)], ['beam', new THREE.CylinderGeometry(1.3, 1.3, 7, 20, 1, true).translate(0, 3.5, 0)], ['wall', new THREE.BoxGeometry(2.96, 0.98, 0.1).translate(0, 0.5, 0.42)]]) {
    const m = new THREE.ShaderMaterial({ transparent: k !== 'wall', depthWrite: k === 'wall', side: THREE.DoubleSide, blending: THREE.NormalBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 p;varying vec2 u;void main(){u=uv;p=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: k === 'zone' ? 'varying vec3 p;varying vec2 u;uniform float t;void main(){float s=step(.5,fract((p.x+p.z)*.9+t*1.5)),e=step(.44,abs(u.x-.5));vec3 c=mix(vec3(1.,.13,.07),vec3(1.,.85,.1),max(s,e));gl_FragColor=vec4(c,.55+.35*abs(sin(t*9.)));}' : k === 'beam' ? 'varying vec2 u;uniform float t;void main(){gl_FragColor=vec4(1.,.16,.08,pow(1.-u.y,1.3)*(.5+.3*abs(sin(t*9.))));}' : 'varying vec3 p;varying vec2 u;void main(){float s=step(.5,fract((p.x+p.y)*1.15));vec3 c=mix(vec3(.93,.05,.04),vec3(1.),s);if(u.y>.9||u.y<.07)c=vec3(1.,.78,.05);gl_FragColor=vec4(c,1.);}' }); signs[k] = new Stamp(scene, new THREE.Mesh(geo, m), 10, { cast: false, receive: false }); signs[k].parts[0][0].renderOrder = 3; }
  { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1).translate(0, 0, -0.5), new THREE.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ffae00', emissiveIntensity: 0.9 })); cable = new Stamp(scene, m, 6, { cast: false }); }
  men = []; for (let p = 0; p < 6; p++) man(p, p); boss = new Person('saboteur'); boss.root.visible = false; scene.add(boss.root);
  shieldMesh = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 } }, vertexShader: 'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float f;uniform float a;void main(){gl_FragColor=vec4(.45,.8,1.,(pow(f,3.)*.75+.05)*a);}' })); m.visible = false; m.renderOrder = 4; scene.add(m); return m; });
  const lit = new Set();
  for (const set of [fleet.tram.near, fleet.tram.far, props, cars]) for (const k in set) for (const [m] of set[k].parts) lit.add(m.material); for (const m of lit) if (m.isMeshStandardMaterial && !worldOwn.has(m) && m.name !== 'beam_light' && m.name !== 'oil') world.lampLit?.(m);
  tickLoad();
}

/* One figure per runner on screen, reused from race to race. */
const troupe = [], litP = new Set();
function man(p, c) { let q = troupe.find((x) => !x.busy && x.p === p); if (!q) { q = new Person(p, c); q.root.traverse((o) => { if (o.isMesh && !litP.has(o.material)) { litP.add(o.material); world.lampLit?.(o.material); } }); q.root.visible = false; scene.add(q.root); troupe.push(q); } q.setColor(c); return q; }
function cast() { troupe.forEach((q) => { q.busy = false; q.root.visible = false; }); men = game.players.map((r) => { if (r.role === 'saboteur') return null; const q = man(r.p ?? r.c % 6, r.c); q.busy = true; return q; }); }
/* ---------- Game, events ---------- */
mode = 'load'; let count = 0, slow = 1, paused = false, endT = 0, camS = 0, camX = 0, camY = ROOF, camK = 0, bells = 0, look = 0, lastPass = new Map(); const you = () => game.me, onScreen = (r) => clamp(1 - Math.abs(r.s - game.focus.s) / 45, 0, 1), panOf = (x) => clamp((x - camX) / 8, -1, 1);
const mine = (r) => r === you(), z = (r) => -r.s;
const on = {
  lane: (r) => mine(r) && A.play('lane', 0.7), jump: (r) => { fx.dust(r.x, r.y, z(r), 3, 0.2); mine(r) && A.play('jump'); }, slide: (r) => mine(r) && A.play('slide'), bump: (r) => mine(r) && A.play('hurt', 0.5),
  land: (r) => { fx.dust(r.x, r.y, z(r), 5); if (mine(r)) { A.play('land'); if (!calm) fx.shake = Math.max(fx.shake, 0.1); } },
  coin: (c) => { A.play('coin', 0.6); fx.spark(c.x, c.y, -c.s, 3, [1.6, 1.1, 0.4]); ui.track('coin', you().combo); }, crate: (r) => { fx.spark(r.x, r.y + 1, z(r), 10, [0.8, 2, 1.4]); if (mine(r)) { A.play('crate'); ui.track('crate'); } },
  use: ({ r, it, to, free }) => {
    if (mine(r) && !free) ui.track('power'); if (mine(r) || mine(to || {}) || it === 'jammer') A.play(it, mine(r) ? 1 : 0.7); if (it === 'jammer') ui.toast('feed.jam', { who: r }, mine(r) ? 'mine' : ''); if (!to) return;
    ui.toast('feed.' + it, { who: r, to }, mine(r) ? 'mine' : mine(to) ? 'bad' : ''); men[r.i]?.toss();
    if (it === 'swap') { for (const q of [r, to]) { fx.spark(q.x, q.y + 1, z(q), 22, [0.6, 2.2, 2.4]); fx.glow.add(q.x, q.y + 1, z(q), 0, 0, 0, 3, 8, 0.3, [0.4, 1.6, 1.8], 1); } if (mine(r) || mine(to)) camS = you().s; } else flying.push({ from: r, to, it, t: -0.27 });
  },
  nouse: ({ r }) => mine(r) && ui.toast('feed.miss', { who: r }),
  zip: ({ r }) => { fx.spark(r.x, WIRE, z(r), 10); if (mine(r)) { ui.track('cable'); navigator.vibrate?.(20); } }, zipend: () => {},
  city: ({ r, n, kind }) => { if (r === game.focus) { ui.city(kind, n * 2000); A.play('gate'); phase = 'day'; } },
  flash: (r) => { fx.flash(r.x, r.y + 1.2, z(r) - 0.6); A.play('flash', onScreen(r), panOf(r.x)); },
  hurt: ({ r, how, soft }) => { fx.dust(r.x, r.y + 0.5, z(r), 8); if (mine(r)) { A.play('hurt'); if (!calm) fx.shake = Math.max(fx.shake, 0.45); navigator.vibrate?.(50); } if (!soft && (onScreen(r) > 0.2 || mine(r))) ui.toast('feed.hurt', { who: r, to: r }, mine(r) ? 'bad' : ''); if (how === 'oil') A.play('slip', onScreen(r)); },
  fall: (r) => { fx.burst(r.x, 0.3, z(r), 8); if (stageAt(r.s, game.seed).kind === 'boat') { for (let i = 0; i < 22; i++) fx.smoke.add(r.x + rnd(-0.5, 0.5), 0, z(r) + rnd(-0.5, 0.5), rnd(-2, 2), rnd(3, 8), rnd(-2, 2), rnd(0.15, 0.4), 0.8, rnd(0.5, 1), [0.8, 0.9, 0.96], 0.7, 14, 0.4); A.play('splash', onScreen(r)); } else mine(r) && A.play('fall'); }, block: (r) => { fx.spark(r.x, r.y + 1, z(r), 20, [0.6, 1.6, 2.6]); mine(r) && A.play('block'); },
  carhit: ({ r, car }) => { A.play('carhit', onScreen(r)); A.play('brake', onScreen(r) * 0.8); r.hitDir = car ? car.dir : 1; fx.burst(r.x, r.y + 0.5, z(r), 10); if (mine(r) && !calm) fx.shake = 1; ui.toast('feed.carhit', { who: r }, mine(r) ? 'bad' : ''); },
  near: ({ r }) => { if (mine(r)) { A.play('near', 1, 0.6); ui.flash('near'); ui.track('near'); } }, checkpoint: (r) => mine(r) && A.play('checkpoint'),
  out: (r) => r.how === 'left' && ui.toast('feed.left', { who: r }),
  done: (r) => { ui.toast('feed.done', { who: r }, mine(r) ? 'mine' : ''); if (mine(r)) { A.play('win'); ui.big('big.arrived'); } },
  trap: (p) => { A.play(p.type === 'smoke' ? 'smoke' : 'trap', 0.8, panOf(LANES[p.lane])); }, takeover: () => ui.toast('feed.takeover', {}),
  trapfire: (p) => { const x = LANES[p.lane], s = -p.s; if (p.type === 'barricade') { fx.burst(x, ROOF, s - 0.4, 9); A.play('barricade', 1, panOf(x)); } if (p.type === 'arc') A.play('arc', 1, panOf(x)); if (p.type === 'oil') A.play('oil', 0.8, panOf(x)); if (p.type === 'decouple') { A.play('decouple', 1, panOf(x)); for (let i = 0; i < p.len; i += 3) { fx.burst(x, 0.4, s - i, 5); fx.spark(x + 1.2, 1, s - i, 6); } } },
  respawn: (r) => fx.dust(r.x, r.y, z(r), 4), end: (res) => finish(res),
};
game = new Game((e, d) => { if (mode === 'menu') return; on[e]?.(d); }); const flying = [];
let towns = null; // in a lobby every town is fetched, so that any race can start at once
const room = new Room(game, { lobby: (s) => { if (mode === 'end' && s.phase === 'room' && !room.racing) toMenu(true); if (s.phase === 'room' && !towns) towns = CITIES.reduce((q, k) => q.then(() => world.preload(k)).catch(() => 0), Promise.resolve()); ui.lobby(s); }, start: () => begin(), left: (p) => ui.toast('feed.left', { who: p }), lost: () => { toMenu(true); }, slow: (v) => ui.net(v ? 'hud.slow' : null) });

let last = { kind: 'solo' }, phase = 'day', ghost = null, stage = ''; const anySeed = () => (Math.random() * 2 ** 31) | 0, alone = (seed) => game.reset({ seed, me: 0, host: true, mode: 'solo', roster: [{ name: '', ...ui.dress, bot: false, local: true, role: 'runner' }] });
async function solo({ kind = 'solo', seed, rival } = {}) { room.leave(); seed ??= mode === 'menu' ? game.seed : anySeed(); last = { kind, seed, rival }; const town = cityAt(0, seed).kind; if (kind !== 'solo' || mode !== 'menu') await Promise.race([world.preload(town).catch(() => 0), new Promise((k) => setTimeout(k, 4000))]); alone(seed); begin(); } // from the menu: the town already on screen
function dressUp(d, { preview } = {}) { if (!preview) room.dress(d); if (mode !== 'menu') return; Object.assign(game.me, d); cast(); }
function begin() { cast(); phase = 'day'; stage = '';
  if (room.net) last = { kind: 'race' }; const best = ui.best; ghost = last.rival?.time > 0 ? { name: last.rival.name, time: last.rival.time, c: 7 } : last.kind === 'solo' && best > 0 ? { name: t('mark.best'), time: best, c: 10 } : null;
  ui.begin({ kind: last.kind, role: game.me.role, seed: game.seed, rival: last.rival }); game.auto = false; mode = 'count'; count = 3.2; slow = 1; endT = 0; paused = false; flying.length = 0; lastPass.clear(); camS = game.focus.s - 3; camK = 0; resize(); A.music(false); view.focus?.({ preventScroll: true }); }
function finish(res) {
  if (res.done && !game.me.party) { game.me.party = true; confetti(game.finish); }
  mode = 'end'; endT = 0; slow = 0.45; A.setSpeed(0); A.setAmbience({ night: 0, zip: false }); A.music(false); A.play(res.won || (res.kind === 'solo' && res.done && (!ui.best || res.time < ui.best)) ? 'win' : 'lose', 0.9);
  ui.end({ ...res, multi: !!room.net, host: room.host }); setTimeout(() => mode === 'end' && ui.screen('end'), 1500);
}
function toMenu(lobby) { alone(mode === 'load' ? start : anySeed()); cast(); mode = 'menu'; ui.arrows([]); A.setAmbience({ night: 0, zip: false }); pointed = false; resize(); paused = false; slow = 1; A.music(false); A.setSpeed(0); ui.net(null); if (lobby) ui.screen('lobby'); else ui.screen('menu'); }
function quit() { room.leave(); clearHash(); toMenu(); }
function pause(p) { if (mode !== 'play' && mode !== 'count') return; if (p) { if (!room.net) { paused = true; A.setSpeed(0); A.music(false); } ui.screen('pause', { multi: !!room.net }); } else { paused = false; if (mode === 'play') A.music(true, 0.4); ui.screen(game.me.role === 'saboteur' ? 'sab' : 'play'); } }
const clearHash = () => location.hash && history.replaceState(null, '', location.pathname + location.search);
async function invite() { const url = `${location.origin}${location.pathname}#${room.code}`, text = t('lobby.share', { game: NAME, code: room.code }); try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); ui.lobby({ note: 'lobby.copied' }); } } catch (e) { if (e.name !== 'AbortError') ui.lobby({ note: url }); } }

async function challenge({ url, text }) { try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); ui.tell('defi.copied', 2500); } } catch (e) { if (e.name !== 'AbortError') ui.tell('defi.copied', 10); } }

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
const put = (stamp, x, y, s, ry = 0, rx = 0, rz = 0, color) => { if (!stamp) return; O.position.set(x, y, -s); O.rotation.set(rx, ry, rz); O.updateMatrix(); stamp.add(O.matrix, color); };
const paints = {}; // one colour per tram: same track, same stretch of roofs
function livery(w) { const k = cityAt(w.s, game.seed).kind, set = (paints[k] ||= (World.LIVERY?.[k] || ['#1f9c86', '#c8453a', '#7a4fb0', '#e58a2f', '#3f78b5']).map((c) => new THREE.Color(c))), q = game.course.sections.find((x) => w.s >= x.s - 1 && w.s < x.end), h = Math.floor((q ? q.s : 0) * 0.37 + game.seed % 97); return set[(h + w.lane * 2) % set.length]; }
const sets = () => [...Object.values(fleet).flatMap((f) => [f.near, f.far]), props, cars];
/* The other vehicles are fetched once the menu is there. */
async function garage() { for (const [kind, n] of [['boat', 'boats'], ['bus', 'buses'], ['train', 'trains']]) try { const [a, b] = await Promise.all([loadGLB(`assets/${n}.glb`), loadGLB(`assets/${n}_far.glb`)]); dressed(kind, a.scene, b.scene); await new Promise((k) => setTimeout(k, 60)); } catch (e) { console.warn(kind, e.message); } }
function draw(dt) {
  drawGoal();
  const t0 = game.t, from = camS - 26, to = camS + 185; for (const set of sets()) for (const k in set) set[k].begin(); for (const k in wheels) for (const w of wheels[k]) w.s.begin();
  for (const w of game.wagons) {
    if (w.s + w.len < from || w.s > to) continue; let y = 0, rx = 0, rz = 0, x = LANES[w.lane]; const trap = game.traps.find((p) => p.wagon === w.id);
    if (w.gone) { const k = clamp((t0 - (w.cut ?? t0 - 9)) * 1.5, 0, 1), e = k * k; if (k >= 1 && w.s < camS - 5) continue; y = -2.7 * e; rx = -0.05 * e; rz = 0.1 * e * (w.lane ? 1 : -1); } else if (trap && t0 < trap.arm) { x += Math.sin(t0 * 70) * 0.025; if (Math.random() < dt * 20) fx.spark(x + rnd(-1.2, 1.2), 0.9, -w.s, 3); }
    const f = fleet[w.kind] || fleet.tram, set = w.s - camS > 48 && f.far[w.type] ? f.far : f.near; if (f === fleet.boat && !w.gone) { rz += Math.sin(t0 * 0.9 + w.id) * 0.012; y += Math.sin(t0 * 1.1 + w.id * 2) * 0.03; }
    put(set[variant(w, set)] || set[w.type], x, y, w.s, 0, rx, rz, (w.col ||= livery(w)));
  }
  for (const o of game.obstacles) { if (o.gone || o.s < camS - 12 || o.s > to) continue; put(props[o.type], LANES[o.lane], o.y ?? ROOF, o.s, o.type === 'barrierarm' && o.lane === 2 ? 0 : 0); }
  for (const i of game.items) if (!i.dead && i.s > camS - 8 && i.s < to) put(props.crate, i.x, i.y - 0.4 + Math.sin(t0 * 3 + i.s) * 0.08, i.s, t0 * 1.4);
  for (const c of game.coins) if (!c.dead && c.s > camS - 1.5 && c.s < camS + 95) put(props.coin, c.x, c.y, c.s, t0 * 3.2 + c.s * 0.3);
  for (let i = flying.length; i--; ) { const f = flying[i]; f.t += dt; const k = f.t / 0.45; if (k < 0) continue; if (k >= 1) { flying.splice(i, 1); splat(f); continue; } put(props[f.it] || props.flash, f.from.x + (f.to.x - f.from.x) * k, f.from.y + 1.4 + Math.sin(k * Math.PI) * 1.8, f.from.s + (f.to.s - f.from.s) * k, 0, t0 * 14); }
  cable.begin(); for (const k of game.cables) if (k.s + k.len > camS - 6 && k.s < camS + 120) { const s0 = Math.max(k.s, camS + 1), n = k.s + k.len - s0; if (n > 0) { O.scale.set(1, 1, n); put(cable, LANES[k.lane], WIRE + 0.6, s0); } O.scale.setScalar(1); if (game.focus.cable !== k.id) put(props.handle, LANES[k.lane], WIRE, k.s); } cable.end();
  for (const r of game.racers) if (r.alive && r.zip > 0) { put(props.handle, r.x, WIRE, r.s); if (Math.random() < dt * 30) fx.spark(r.x, WIRE + 0.6, -r.s, 2); }
  traffic(t0); trapsFx(t0, dt);
  for (const set of sets()) for (const k in set) set[k].end(); for (const k in wheels) for (const w of wheels[k]) w.s.end();
}
function splat({ to, it }) { // a power reaches its victim
  if ((it === 'paint' || it === 'glue') && !(to[it] > 0)) return; // stopped by a shield
  if (it === 'paint') { const c = [0.95, 0.25, 0.5]; for (let i = 0; i < 16; i++) fx.smoke.add(to.x, to.y + 1.2, -to.s, rnd(-3, 3), rnd(0, 3), rnd(-3, 3), rnd(0.15, 0.4), 0.6, rnd(0.4, 0.8), c, 0.9, 9, 0.5, to.y); if (mine(to)) ui.splash(Math.max(1, to.paint), '#ff4d8d'); }
  if (it === 'glue') fx.dust(to.x, to.y, -to.s, 10, 0.3, [0.35, 0.75, 0.2]);
}
const variant = (w, set) => ((w.id * 7919) % 5 < 2 && set[w.type + '_b'] ? w.type + '_b' : w.type);
function traffic(t0) {
  for (const c of game.crossings) {
    if (c.s > camS + 170 || c.s + c.len < camS - 15) continue; const close = c.s - camS < 70 && c.s + c.len > camS;
    for (const k of game.carsAt(c, t0)) {
      const st = cars[k.kind]; if (!st) continue; O.position.set(k.x, 0, -k.s); O.rotation.set(0, k.dir > 0 ? 0 : Math.PI, 0); O.updateMatrix(); W.copy(O.matrix); st.add(W, k.kind === 'taxi' ? YELLOW : k.kind === 'van' || k.kind === 'truck' ? WHITE : CAR[(k.key * 31) % CAR.length]); if (night > 0.15 && k.speed && cars.beam_light) { O.position.set(front[k.kind] || 2, 0, 0); O.rotation.set(0, 0, 0); O.updateMatrix(); cars.beam_light.add(R.multiplyMatrices(W, O.matrix)); }
      for (const w of wheels[k.kind]) { O.position.copy(w.hub); O.rotation.set(0, 0, -((k.x * k.dir) / Math.max(0.25, w.r)) % 6.283); O.updateMatrix(); w.s.add(R.multiplyMatrices(W, O.matrix)); }
      if (close && mode === 'play' && Math.abs(k.s - camS - 6) < 14 && Math.abs(k.x) < 9 && lastPass.get(k.key) === undefined && lastPass.size < 60) { lastPass.set(k.key, t0); if (k.speed) A.play(k.kind === 'truck' ? 'truckpass' : 'carpass', 0.55, -k.dir); }
    }
  }
  if (lastPass.size > 50) for (const [k, v] of lastPass) if (t0 - v > 8) lastPass.delete(k);
}
function trapsFx(t0, dt) {
  for (const k in signs) { signs[k].begin(); signs[k].parts[0][0].material.uniforms.t.value = t0 % 100; }
  for (const p of game.traps) {
    const x = LANES[p.lane], left = p.arm - t0, k = clamp(1 - left / Math.max(0.5, p.arm - p.born), 0, 1); if (p.s < camS - 30) continue;
    if (left > 0 && p.type !== 'smoke') { const len = Math.max(5, p.len), s1 = p.s - (len - p.len) / 2; O.scale.set(1, 1, len); put(signs.zone, x, ROOF, s1); O.scale.setScalar(1); put(signs.beam, x, ROOF, p.s + p.len / 2); } // where it will come down
    if (p.type === 'barricade') { const drop = left > 0.18 ? 0 : clamp((0.18 - left) / 0.18, 0, 1); put(props.barricade, x, ROOF + (1 - drop * drop) * 7, p.s, 0, (1 - drop) * 0.25); put(signs.wall, x, ROOF + (1 - drop * drop) * 7, p.s, 0, (1 - drop) * 0.25); if (left <= 0 && t0 < p.end) for (const d of [-1.1, 1.1]) if (Math.sin(t0 * 10) > 0) fx.glow.add(x + d, ROOF + 1.15, -p.s, 0, 0, 0, 0.9, 0, 0.05, [2.6, 0.8, 0.1], 1); }
    if (p.type === 'oil') { O.position.set(x, ROOF + 0.05, -p.s - (p.len * (0.7 - 0.7 * k)) / 2); O.rotation.set(0, 0, 0); O.scale.set(0.86 * (0.3 + 0.7 * k), 1, 0.3 + 0.7 * k); O.updateMatrix(); props.oil?.add(O.matrix); O.scale.setScalar(1); }
    if (p.type === 'arc') { const n = left > 0 ? (Math.random() < k * 0.7 ? 1 : 0) : 5; for (let i = 0; i < n; i++) { const s = p.s + rnd(0, p.len); fx.arcs.bolt(x + rnd(-0.1, 0.1), 6.3, -s, x + rnd(-1.1, 1.1), left > 0 ? rnd(5, 5.8) : ROOF + 0.03, -s + rnd(-1, 1), left > 0 ? 0.018 : 0.035); if (left <= 0) { fx.glow.add(x, 5, -s, 0, 0, 0, 3.4, 0, 0.08, [0.35, 0.5, 1], 0.8); if (Math.random() < 0.3) fx.spark(x + rnd(-1, 1), ROOF + 0.1, -s, 3, [1.4, 1.8, 3]); } } }
    if (p.type === 'smoke' && t0 < p.end) { const want = dt * (left > 0 ? 25 : 50); for (let i = Math.floor(want + Math.random()); i--; ) fx.bank(rnd(-5.4, 5.4), ROOF + rnd(0.2, 2.2), -p.s - rnd(0, p.len)); }
  }
  for (const k in signs) signs[k].end();
}
function people(dt) {
  const menu = mode === 'menu'; for (const q of troupe) q.root.visible = false; shieldMesh.forEach((m) => (m.visible = false)); boss.root.visible = false;
  for (const r of game.racers) {
    const p = men[r.i]; if (!p || (mode !== 'menu' && game.me.role === 'runner' && r !== game.focus && r.s < camS - 2.4) || r.s < camS - 14 || r.s > camS + 120) continue; if (!r.alive) r.deadT = (r.deadT || 0) + dt; else r.deadT = 0; if (r.deadT > 4) continue;
    p.root.visible = true; p.root.position.set(r.x, r.y, -r.s); const run = mode === 'count' || menu || paused ? 0 : game.v * r.mul; p.update(r, dt, r.alive ? run : 0, { menu: menu || mode === 'count', win: r.done || (game.over && game.result?.winner === 'runners') });
    if (menu) p.root.rotation.y = Math.PI * 0.9 + (calm ? 0 : Math.sin(performance.now() / 1900) * 0.4); else { p.root.rotation.y = r.done && run < 2 ? damp(p.root.rotation.y, Math.PI, 5, dt) : clamp((r.x - r.tx) * 0.11, -0.4, 0.4); }
    if (r.alive && r.shield > 0) { const m = shieldMesh[r.i % 6]; m.visible = true; m.position.set(r.x, r.y + 0.95, -r.s); m.material.uniforms.a.value = r.shield < 1.5 ? 0.4 + 0.6 * Math.abs(Math.sin(r.shield * 9)) : 1; }
    if (r.alive && r.turbo > 0 && Math.random() < dt * 40) fx.smoke.add(r.x + rnd(-0.3, 0.3), r.y + rnd(0.1, 1.2), -r.s + 0.6, 0, 0.2, rnd(2, 5), 0.25, 1.5, 0.35, [0.9, 0.92, 0.95], 0.3);
    if (r.alive && r.slide > 0 && !r.air && Math.random() < dt * 40) { fx.spark(r.x, r.y + 0.06, -r.s, 1); fx.dust(r.x, r.y, -r.s, 1, 0.2); }
    if (r.alive && r.glue > 0 && Math.random() < dt * 25) fx.dust(r.x, r.y, -r.s, 1, 0.22, [0.35, 0.75, 0.2]);
    if (r.safe > 0 && r.alive && !menu) p.root.visible = Math.sin(r.safe * 34) > -0.55; // blinks while protected
  }
}
/* The saboteur shows up on the roof ahead during the countdown, points at the runners and vanishes. */
const VILLAIN = { alive: true, air: false, slide: 0, stun: 0, vy: 0, lane: 1, x: 0, tx: 0, mul: 1, shield: 0, turbo: 0, y: ROOF, ground: ROOF, lives: 3, c: 0 }; let pointed = false;
function villain(dt) {
  const s = game.focus.s + 9, l = game.focus.lane === 1 ? 2 : 1, x = LANES[l], y = Math.max(0, game.heightAt(l, s)); if (mode === 'count' && (!game.saboteur || game.saboteur.none)) return; if (mode !== 'count') { if (pointed) { pointed = false; fx.burst(x, y, -s, 12); for (let i = 0; i < 10; i++) fx.bank(x + rnd(-0.4, 0.4), y + rnd(0.2, 1.8), -s); } return; }
  boss.root.visible = true; boss.root.position.set(x, y, -s); boss.root.rotation.y = Math.PI - Math.atan2(x - game.focus.x, 9) - 0.12; if (!pointed && count < 1.9) { pointed = true; boss.point(); } boss.update(VILLAIN, dt, 0, { menu: true });
}
/* ---------- Camera ---------- */
const P = new THREE.Vector3(), L = new THREE.Vector3();
function moveCamera(dt) {
  const p = portrait(), f = game.focus; let fov;
  if (mode === 'menu' || mode === 'load') { const s = world.menuSpot, a = performance.now() / 1000, q = calm ? 0 : Math.sin(a * 0.25) * 0.35; camS = f.s; P.set(s.camera.x + q, s.camera.y, s.camera.z + s.s - f.s); L.set(s.look.x + (p ? 0.5 : 1.7), s.look.y - (p ? 1.05 : 0), s.look.z + s.s - f.s); fov = p ? s.fov.portrait : s.fov.landscape;
   }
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
/* ---------- The finish: a deck, a chequered line, an arch ---------- */
let goal = null;
function buildGoal() {
  const pic = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; if (rep) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(...rep); } return x; };
  const chess = (g, x0, y0, w, h, q) => { for (let y = 0; y < h / q; y++) for (let x = 0; x < w / q; x++) { g.fillStyle = (x + y) % 2 ? '#f6f4ee' : '#15182e'; g.fillRect(x0 + x * q, y0 + y * q, q, q); } };
  const planks = pic(256, 256, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(30 ${26 + (i * 5) % 9}% ${42 + (i * 7) % 11}%)`; g.fillRect(0, i * 32, 256, 32); g.fillStyle = '#0006'; g.fillRect(0, i * 32, 256, 2); g.fillStyle = '#0002'; for (let k = 0; k < 9; k++) g.fillRect((k * 71 + i * 37) % 256, i * 32 + 5 + ((k * 13) % 24), 50, 1); } }, [3, 1]);
  const sign = pic(1024, 192, (g) => { g.fillStyle = '#ff5f45'; g.fillRect(0, 0, 1024, 192); chess(g, 0, 0, 1024, 32, 16); chess(g, 0, 160, 1024, 32, 16); g.fillStyle = '#fff'; g.font = '800 104px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('goal.sign'), 512, 99); });
  const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }), box = (w, h, d, m, x, y, z0, to = goal) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z0); b.receiveShadow = b.castShadow = true; to.add(b); return b; };
  goal = new THREE.Group(); goal.deck = box(10.9, 0.3, 1, M({ map: planks }), 0, -0.16, 0); goal.deck.castShadow = false;
  box(10.6, 0.02, 2, M({ map: pic(512, 96, (g) => chess(g, 0, 0, 512, 96, 32)) }), 0, 0.005, -1); const iron = M({ color: '#1f2546', metalness: 0.4, roughness: 0.5 }); for (const x of [-5.6, 5.6]) box(0.34, 7, 0.34, iron, x, 3.5, 0);
  const face = M({ map: sign, emissive: '#fff', emissiveMap: sign, emissiveIntensity: 0.35 }); box(11.6, 2.1, 0.3, [iron, iron, iron, iron, face, iron], 0, 6.6, 0); scene.add(goal);
}
let goalKey = '';
function drawGoal() {
  goal.visible = camS > game.finish - 260 && mode !== 'menu'; if (!goal.visible) return; const last = game.wagons.reduce((m, w) => Math.max(m, w.s + w.len), 0), a = last > game.finish - 90 && last < game.finish ? last : game.finish - 40, b = game.finish + 27, k = a + '|' + b;
  goal.position.z = -game.finish; if (k !== goalKey) { goalKey = k; goal.deck.scale.z = b - a; goal.deck.position.z = game.finish - (a + b) / 2; goal.deck.material.map.repeat.set(3, (b - a) / 3); goal.deck.material.map.needsUpdate = true; }
}
const PAPER = [[1, 0.37, 0.27], [1, 0.75, 0.24], [0.1, 0.6, 0.5], [0.96, 0.96, 0.92], [0.3, 0.4, 0.95]];
const confetti = (s) => { for (let i = 0; i < 90; i++) fx.smoke.add(rnd(-5.5, 5.5), rnd(1.5, 6.5), -s - rnd(0, 9), rnd(-1.5, 1.5), rnd(1, 4), rnd(-3, 0), rnd(0.16, 0.3), 0, rnd(1.6, 3), PAPER[i % 5], 1, 3.2, 0.6, 0.05); };
/* ---------- Where are the others? ---------- */
const A3 = new THREE.Vector3();
function arrows() {
  const f = game.focus, list = [], spot = (i, name, c, x, y, s) => { A3.set(x, y + 2.1, -s).project(camera); const on = A3.z < 1 && Math.abs(A3.x) < 0.94 && Math.abs(A3.y) < 0.9 && s > camS - 2; list.push({ i, name, c, x: (A3.x * 0.5 + 0.5) * innerWidth, y: (0.5 - A3.y * 0.5) * innerHeight, off: on && s - camS < 90 ? false : s > f.s ? 'ahead' : 'behind', dist: s - f.s }); };
  if (game.me.role !== 'saboteur') { for (const r of game.racers) if (r !== f && r.alive && !r.done) spot(r.i, r.name, r.c, r.x, r.y, r.s); if (ghost && !f.done && game.t > 1) { const s = Math.min(game.finish, (game.finish * game.t) / ghost.time); spot(90, ghost.name, ghost.c, 0, ROOF, s); } } ui.arrows(list);
}
const HORN = { boat: 'boathorn', bus: 'bushorn', train: 'trainhorn', tram: 'bell' };
function journey(dt) { // stages, finish
  for (const r of game.racers) if (r.done && r.alive && !r.party) { r.party = true; confetti(game.finish); }
  const k = stageAt(game.focus.s, game.seed).kind; if (k !== stage) { if (stage) { ui.stage(k); A.play(HORN[k], 0.8); } stage = k; }
}
/* ---------- Day and night ---------- */
let night = 0;
function daylight() {
  const l = world.light || { day: 1, dusk: 0, night: 0 }; night = clamp(l.dusk * 0.7 + l.night, 0, 1); renderer.toneMappingExposure = world.exposure ?? 0.9; for (const m of glows) m.emissiveIntensity = m.name === 'car_glow' ? 0.12 + night * 2.4 : /^props/.test(m.name) ? 1 + night : night * 1.5; if (beams) beams.opacity = night * 0.75; fx.smoke.m.uniforms.lum.value = 1 - 0.68 * night;
  if (mode !== 'play') return; const now = l.night > 0.6 ? 'night' : l.dusk > 0.5 ? (phase === 'night' ? 'morning' : 'evening') : phase; if (now !== phase && !(phase === 'morning' && now === 'evening')) { phase = now; ui.city(now); } A.setAmbience({ night, zip: game.playing && game.me.zip > 0 });
}
/* ---------- Frame ---------- */
function update(dt) {
  if (mode === 'count') { const a = Math.ceil(count); count -= dt; const b = Math.ceil(count); if (a !== b || a > 3) { if (count > 0) { ui.big(String(Math.min(3, Math.max(1, b)))); A.play('count'); } else { mode = 'play'; ui.big('big.go'); A.play('go'); A.music(true, 0.35); if (game.me.role === 'runner') ui.hint('hud.hint', 5000); } } }
  else if (mode === 'play' || mode === 'end') { if (!game.over) game.step(dt); }
  const f = game.focus; people(dt); villain(dt); draw(dt); fx.update(dt); moveCamera(dt); if (world.runner) world.runner.set(f.x, f.y, -f.s); world.update(camS, dt, game.t, game); daylight(); const h = (innerHeight * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)); fx.smoke.m.uniforms.h.value = fx.glow.m.uniforms.h.value = h;
  if (mode === 'play' || mode === 'count') { if (game.me.role === 'saboteur') ui.sab(game); else ui.hud(game); }
  if (mode === 'play') {
    journey(dt); arrows();
    const own = game.playing; A.setSpeed(game.v * f.mul, f.air ? 'air' : f.ground < 0.5 ? 'street' : 'roof', own && !(f.slide > 0));
    let near = 99; for (const c of game.crossings) if (c.s + c.len > f.s) { near = c.s - f.s; break; } if (near < 45 && (bells -= dt) <= 0) { bells = 0.5; A.play('bell', 0.35 * clamp(1 - near / 60, 0, 1)); }
  }
}
let lastT = 0, acc = 0, frames = 0;
function measure(raw) { if (document.hidden || raw > 0.4 || mode === 'load') return; acc += raw; if (++frames < 80) return; const fps = frames / acc; acc = frames = 0; if (fps > 48 || level >= steps.length - 1 || params.has('q')) return; level++; world.setQuality(steps[level][0]); resize(); }
function frame(now) { requestAnimationFrame(frame); const raw = (now - lastT) / 1000; lastT = now; if (window.jeu.hold) return; measure(raw); room.tick(Math.min(raw, 0.25)); if (paused) return; update(Math.min(raw, 0.05) * slow); renderer.render(scene, camera); }
window.jeu = { snap: () => { camS = game.focus.s; camX = game.focus.x * 0.72; camY = Math.min(game.focus.ground, ROOF); camK = game.crossings.some((c) => c.s + c.len > camS && c.s - camS < 24) ? 1 : 0; }, game, room, ui, act, update, solo, begin, scene, camera, renderer, render: () => renderer.render(scene, camera), get world() { return world; }, get mode() { return mode; }, set mode(m) { mode = m; }, hold: false };

try {
  await load(); toMenu(); update(0.016); renderer.compile(scene, camera); ui.load(1); const code = location.hash.slice(1).toUpperCase(); const defi = readDefi(location.hash); if (defi) ui.openDefi(defi); else if (/^[A-Z]{4}$/.test(code)) ui.openLobby(code); if (!window.RTCPeerConnection) ui.setMultiplayer(false);
  garage(); requestAnimationFrame((n) => { lastT = n; frame(n); });
} catch (e) { console.error(e); ui.fail(e.message); }
