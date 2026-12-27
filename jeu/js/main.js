// Affichage, commandes et déroulement d'une partie.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World, Pool, FOG, makeSky } from './world.js';
import { Soldier, Heli } from './actors.js';
import { Fx } from './fx.js';
import { Game, CAST, ITEMS, LANES, ROUND } from './game.js';
import { damp, clamp, rnd, canvasTex } from './kit.js';
import * as A from './audio.js';
import { Host, Guest, available, MAX } from './net.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage['debout-' + k]) ?? d; } catch { return d; } }, set(k, v) { try { localStorage['debout-' + k] = JSON.stringify(v); } catch { /* stockage indisponible */ } } };

/* ---------- Rendu ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG, 0.0068); scene.background = new THREE.Color('#0a0810');
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 900);
{ const s = new THREE.Scene(); s.add(makeSky()); const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, 0.02, 1, 1000).texture; scene.environmentIntensity = 0.75; }
scene.add(new THREE.HemisphereLight('#cfd9f2', '#8a5f4c', 1.5));
const key = new THREE.DirectionalLight('#fff0dc', 3.1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
Object.assign(key.shadow.camera, { left: -13, right: 13, top: 34, bottom: -16, near: 1, far: 80 }); scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#ff9a54', 2.6); scene.add(rim, rim.target);

await document.fonts.load('700 92px "Saira Condensed"').catch(() => {});
const world = new World(scene), pool = new Pool(scene), fx = new Fx(scene), heli = new Heli(scene), men = CAST.map((c) => { const m = new Soldier(c.color, c.dark); scene.add(m.root); return m; });
const tags = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffb52e', emissive: '#ff8a10', emissiveIntensity: 1.5, metalness: 0.8, roughness: 0.25 }), 90); tags.frustumCulled = false; scene.add(tags);
const dummy = new THREE.Object3D();

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.5, 1.15); composer.addPass(bloom); composer.addPass(new OutputPass());
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 }, fast: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,hurt,fast;
  void main(){vec2 d=u-.5;float r=dot(d,d);vec2 o=d*r*(.012+.05*fast+.05*hurt);vec3 c=vec3(texture2D(tDiffuse,u-o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u+o).b);
  if(fast>.02){for(int i=1;i<5;i++)c+=texture2D(tDiffuse,u-d*float(i)*.012*fast).rgb*.25*fast;c/=1.+fast;}
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.12);c=mix(c,c*vec3(.9,.98,1.12),(1.-smoothstep(0.,.5,l))*.5);c=pow(c,vec3(.95))*1.03;
  c*=1.-smoothstep(.16,.62,r)*.62;c=mix(c,vec3(.75,.05,.02),hurt*smoothstep(.1,.5,r)*.75);
  c+=(fract(sin(dot(u+fract(t),vec2(12.9,78.2)))*43758.5)-.5)*.022;gl_FragColor=vec4(c,1.);}` }); composer.addPass(grade);

let quality = Math.min(devicePixelRatio || 1, 1.75);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(quality); renderer.setSize(w, h, false); composer.setPixelRatio(quality); composer.setSize(w, h); bloom.setSize(w * quality * 0.5, h * quality * 0.5);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- État ---------- */
let mode = 'menu', count = 0, slow = 1, endT = 0, camX = 0, camS = 0, camY = 0, fast = 0, hurt = 0, lastBeep = 9, paused = false, last = null; const drawn = new Map();
let net = null, players = [], bots = true, silent = 0, sendT = 0;
const focus = () => (game.me.alive || !game.multi ? game.me : game.order[0] || game.me); // éliminé : on suit le premier
const near = (s) => clamp(1 - Math.abs(s - focus().s) / 70, 0, 1);
const say = (html, cls = '') => { const p = document.createElement('p'); p.className = cls; p.append(...html); $('feed').append(p); while ($('feed').children.length > 3) $('feed').firstChild.remove(); setTimeout(() => p.remove(), 2600); };
const who = (r) => { const b = document.createElement('b'); b.textContent = r.name; b.style.color = r.color; return b; };
let bigT; const big = (t, cls = '') => { $('big').textContent = t; $('big').className = 'show ' + cls; clearTimeout(bigT); bigT = setTimeout(() => ($('big').className = ''), 1100); };
const on = {
  lane: (r) => r.me && A.play('lane'), jump: (r) => { fx.dust(r.x, -r.s, 4); r.me && A.play('jump'); }, land: (r) => fx.dust(r.x, -r.s, 7), slide: (r) => r.me && A.play('slide'),
  coin: (c) => { A.play('coin'); fx.spark(c.x, c.y, -c.s, 4, [4, 2.4, 0.6]); }, crate: (r) => { fx.spark(r.x, 1, -r.s, 12, [5, 3.4, 1.2]); r.me && A.play('crate'); },
  use: ({ r, it }) => { if (it === 'rocket') { A.play('rocket', near(r.s)); fx.spark(r.x, 1.3, -r.s, 10); } if (r.me && (it === 'turbo' || it === 'shield')) A.play(it); if (it === 'mine') A.play('slide'); },
  shot: ({ r, o, len, dx }) => { fx.shot(r.x + 0.25, r.y + 1.4, r.s + 1.2, dx, len); A.play('shot', near(r.s)); if (r.me && !calm) fx.shake = Math.max(fx.shake, 0.12); if (o) fx.spark(o.x, o.y + 1.2, -o.s + 0.3, 5); },
  boom: ({ x, y, s, p }) => { fx.boom(x, y, -s, p, near(s)); A.play('boom', p * near(s)); }, block: (r) => { fx.spark(r.x, 1.2, -r.s, 26, [0.8, 3, 5]); r.me && A.play('shield'); },
  smash: ({ r }) => { fx.dust(r.x, -r.s - 0.6, 14); fx.spark(r.x, 0.9, -r.s - 0.6, 14); A.play('hit', near(r.s)); },
  hurt: ({ r, by, how }) => { if (r.me) { hurt = 1; if (!calm) fx.shake = Math.max(fx.shake, 0.55); navigator.vibrate?.(60); } if (by) say(by === r ? [who(r), ' saute sur sa propre mine'] : [who(by), { gun: ' mitraille ', rocket: ' explose ', mine: ' piège ' }[how], who(r)], by.me ? 'mine' : ''); if (by?.me && !r.me) { by.kills++; A.play('crate'); } },
  out: (r) => { fx.boom(r.x, 1, -r.s, 1.7, Math.max(0.4, near(r.s))); A.play('boom', 1); say([who(r), ' est éliminé']); lastBeep = 9; if (!r.me) { if (game.alive.length > 1) big(`${game.alive.length} survivants`); } else if (game.multi) { big('Éliminé'); A.play('lose'); } },
  end: ({ rank }) => finish(rank),
};
const game = new Game((e, d) => on[e]?.(d)); game.auto = true;
game.tell = (m) => net && mode !== 'menu' && net.send({ k: 'e', ...m });

function start(setup) {
  A.initAudio(); clearModels(); game.reset(setup); label(); dots(); game.auto = false; paused = false; $('pause').hidden = true; document.activeElement?.blur(); mode = 'count'; count = 3.4; slow = 1; endT = 0; hurt = 0; lastBeep = 9; camS = -3; document.body.dataset.mode = 'play'; $('feed').replaceChildren(); $('hint').hidden = true; A.music(false);
}
function finish(rank) {
  const win = rank === 1; for (const r of game.racers) r.shield = r.turbo = r.fire = r.slide = 0; if (win) { game.rows = []; game.items = []; game.coins = []; } mode = 'end'; endT = 0; slow = 0.35; A.music(false); A.setHeli(0); A.play(win ? 'win' : 'lose'); const m = game.me, best = store.get('best', 0), dist = Math.round(m.s), wins = store.get('wins', 0) + win;
  store.set('games', store.get('games', 0) + 1); store.set('wins', wins); if (dist > best) store.set('best', dist);
  $('endTitle').textContent = win ? 'Dernier debout\u00a0!' : 'Éliminé'; $('endText').textContent = win ? 'Tu as survécu à tout le monde.' : `Tu finis ${rank}e sur ${game.racers.length}. L’hélico ne pardonne pas au dernier.`;
  $('board').hidden = !game.multi; $('board').replaceChildren(...(game.multi ? [...game.racers].sort((a, b) => a.rank - b.rank).map((r) => { const li = document.createElement('li'); li.append(who(r)); if (r.me) li.append(' (toi)'); return li; }) : []));
  $('again').hidden = !!net && !net.host; $('again').textContent = net ? 'Retour au salon' : 'Rejouer'; $('waitHost').hidden = !net || net.host; $('home').textContent = net ? 'Quitter' : 'Menu';
  $('stats').replaceChildren(...[[dist + ' m', dist > best && best ? 'nouveau record' : 'parcourus'], [m.kills, 'adversaires touchés'], [wins, wins > 1 ? 'victoires' : 'victoire']].map(([v, l]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(b, l); return d; }));
  setTimeout(() => { if (mode === 'end') document.body.dataset.mode = 'end'; }, 1500);
}
function pause(p) { if (mode !== 'play' && mode !== 'count') return; if (net) { $('pause').hidden = !p; $('pauseTitle').textContent = 'La course continue !'; return; } $('pauseTitle').textContent = 'Pause'; paused = p; $('pause').hidden = !p; A.music(!p && mode === 'play'); if (p) A.setHeli(0); }

/* ---------- Commandes ---------- */
const act = (a) => { if (mode !== 'play' || paused) return; const m = game.me; ({ left: () => game.move(m, -1), right: () => game.move(m, 1), up: () => game.jump(m), down: () => game.duck(m), fire: () => game.use(m) })[a](); };
let touch = null; const view = $('view');
view.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
view.addEventListener('pointermove', (e) => { // le geste compte dès 26 px, sans attendre que le doigt se lève
  if (!touch || touch.id !== e.pointerId || touch.done) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down'); touch.done = true;
});
addEventListener('pointerup', (e) => { if (touch && touch.id === e.pointerId) { if (!touch.done && performance.now() - touch.t < 260 && e.target === view) act('fire'); touch = null; } }); addEventListener('pointercancel', () => (touch = null));
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
$('fire').addEventListener('pointerdown', (e) => { e.preventDefault(); act('fire'); });
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'fire' };
addEventListener('keydown', (e) => { if (e.code === 'Escape') return pause(!paused); if (KEYS[e.code] && mode === 'play') { e.preventDefault(); if (!e.repeat) act(KEYS[e.code]); } });
$('play').onclick = () => start(); $('again').onclick = () => (net ? backToLobby() : start()); $('pauseBtn').onclick = () => pause(true); $('resume').onclick = () => pause(false);
$('quit').onclick = $('home').onclick = () => { leave(); toMenu(); };
function toMenu() { paused = false; $('pause').hidden = $('silence').hidden = true; A.music(false); A.setHeli(0); clearModels(); game.reset(); label(); dots(); game.auto = true; mode = 'menu'; slow = 1; hurt = 0; document.body.dataset.mode = 'menu'; }
const sound = () => { $('mute').setAttribute('aria-pressed', A.muted); $('mute').setAttribute('aria-label', A.muted ? 'Remettre le son' : 'Couper le son'); }; A.setMuted(store.get('muted', false)); sound(); $('mute').onclick = () => { A.setMuted(!A.muted); store.set('muted', A.muted); sound(); };
document.addEventListener('visibilitychange', () => document.hidden && !net && pause(true));

/* ---------- Scène ---------- */
function clearModels() { drawn.forEach((m) => pool.put(m)); drawn.clear(); }
function sync(dt) {
  const seen = new Set(), show = (id, type, x, y, s) => { if (s < camS - 14 || s > camS + 165) return; seen.add(id); let m = drawn.get(id); if (!m) drawn.set(id, (m = pool.get(type))); m.position.set(x, y, -s); return m; };
  for (const w of game.rows) w.cells.forEach((c, l) => { if (c && !w.gone[l] && !(c === 'beam' && mode === 'play' && w.s < camS - 1.2 && Math.abs(LANES[l] - focus().x) < 2)) { const m = show(w.id + '-' + l, c, LANES[l], 0, w.s); if (m && c === 'tires' && Math.random() < dt * 34) { fx.fire.add(LANES[l] + rnd(-0.8, 0.8), 0.9, -w.s - 0.3, 0, rnd(1.5, 3), 0, rnd(0.6, 1.1), -0.6, 0.45, 2.4, 0.8, 0.15); if (Math.random() < 0.4) fx.smoke.add(LANES[l], 1.4, -w.s, 0.4, 2.2, 0, 0.8, 1.2, 1.5, 0.03, 0.025, 0.03, 0.45); } } });
  for (const i of game.items) { const m = show(i.id, i.type, i.x, i.type === 'crate' ? 0.95 + Math.sin(game.t * 3 + i.s) * 0.12 : 0, i.s); if (m && i.type === 'crate') m.rotation.y = game.t * 1.8; }
  for (const k of game.shots) { show(k.id, 'rocket', k.x, k.y, k.s); for (let i = 0; i < 2; i++) fx.smoke.add(k.x, k.y, -k.s + 0.5 + i * 0.4, rnd(-0.4, 0.4), rnd(0.1, 0.6), 2, 0.35, 1.3, 0.7, 0.3, 0.26, 0.26, 0.5); fx.fire.add(k.x, k.y, -k.s + 0.6, 0, 0, 4, 1, -1, 0.14, 5, 2.4, 0.7); }
  drawn.forEach((m, id) => { if (!seen.has(id)) { pool.put(m); drawn.delete(id); } });
  let n = 0; for (const c of game.coins) { if (n >= 90 || c.dead || c.s < camS - 8 || c.s > camS + 95) continue; dummy.position.set(c.x, c.y, -c.s); dummy.rotation.y = game.t * 4 + c.s * 0.3; dummy.updateMatrix(); tags.setMatrixAt(n++, dummy.matrix); } tags.count = n; tags.instanceMatrix.needsUpdate = true;
}
const portrait = () => camera.aspect < 0.8;
function moveCamera(dt) {
  const m = focus(), p = portrait(); let x, y, z, lx, ly, lz, fov = p ? 74 : 58;
  if (mode === 'menu') { const a = Math.sin(game.t * 0.22) * 0.5 + 0.55; camS = m.s; x = m.x + Math.sin(a) * 4.4; y = 1.15; z = -m.s + Math.cos(a) * 4.6; lx = m.x - (p ? 0 : 1.5); ly = p ? 0.95 : 1.4; lz = -m.s; fov = p ? 66 : 50; }
  else if (mode === 'end' && m.rank === 1) { endT += dt; const a = Math.min(3.6, endT * 0.9) + 0.2; camS = m.s; x = m.x + Math.sin(a) * 4.2; y = 1.3; z = -m.s + Math.cos(a) * 4.8; lx = m.x; ly = p ? -0.1 : 0.4; lz = -m.s; fov = p ? 68 : 55; }
  else { const k = mode === 'count' ? clamp((count - 0.9) / 2.5, 0, 1) : 0, e = k * k; camS = damp(camS, m.s, 22, dt); if (Math.abs(camS - m.s) > 6) camS = m.s; camX = damp(camX, m.x * 0.62, 9, dt); camY = damp(camY, m.y * 0.35, 8, dt); x = camX + e * 5; y = (p ? 4.5 : 3.7) + camY - e * 2.6; z = -camS + (p ? 6.9 : 6.4) - e * 9; lx = camX * 0.9; ly = p ? 1.25 : 1.5; lz = -camS - 7 + e * 6; fov += (game.v - 18) * 0.35; }
  fast = damp(fast, m.turbo > 0 && mode === 'play' ? 1 : 0, 6, dt); fov += fast * (calm ? 4 : 15); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = damp(camera.fov, fov, 7, dt); camera.updateProjectionMatrix(); }
  const q = calm ? 0 : fx.shake * 0.5; camera.position.set(x + rnd(-q, q), Math.max(0.5, y + rnd(-q, q)), z + rnd(-q, q)); camera.lookAt(lx, ly, lz); if (!calm) camera.rotation.z += (m.tx - m.x) * -0.008;
}
function hud() {
  const o = game.order; if (!o.length) return; const m = game.me, r = Math.max(0, game.round), hunt = mode === 'play' && r < 6, last_ = o.at(-1) === m && m.alive, pos = m.alive ? o.indexOf(m) + 1 : m.rank;
  const key_ = [pos, Math.ceil(r), m.item, m.coins % 30, last_ && hunt, o.length].join(); if (key_ !== last) {
    last = key_; $('pos').firstChild.textContent = pos; $('pos').lastChild.textContent = pos === 1 ? 'er' : 'e'; $('of').textContent = `sur ${o.length}`; $('time').textContent = Math.ceil(r); $('clock').classList.toggle('hot', hunt);
    $('fire').dataset.item = m.item || ''; $('fire').disabled = !m.item; $('fire').querySelector('use').setAttribute('href', '#i-' + (m.item || 'none')); $('itemName').textContent = m.item ? ITEMS[m.item] : 'Vide'; $('bar').style.transform = `scaleX(${(m.coins % 30) / 30})`; $('coins').textContent = `${m.coins % 30}/30`; $('danger').hidden = !(last_ && hunt);
  }
  const a = o[0].s, span = Math.max(26, a - o.at(-1).s); $('spect').hidden = m.alive; if (!m.alive) $('spectName').textContent = o[0].name; game.racers.forEach((q, i) => { const d = $('dots').children[i]; d.hidden = !q.alive; d.style.left = clamp(100 - ((a - q.s) / span) * 100, 0, 100) + '%'; });
  if (hunt && Math.ceil(r) !== lastBeep) { lastBeep = Math.ceil(r); A.play('alarm'); } if (!hunt) lastBeep = 9; A.setHot(hunt || o.length <= 2);
}
const dots = () => $('dots').replaceChildren(...game.racers.map((r) => { const i = document.createElement('i'); i.style.background = r.color; i.title = r.name; if (r.me) i.className = 'me'; return i; })); dots();
/* Prénoms au-dessus des têtes. */
function label() {
  men.forEach((m) => { if (m.tag) { m.root.remove(m.tag); m.tag.material.map.dispose(); m.tag.material.dispose(); m.tag = null; } });
  for (const r of game.racers) { if (r.me) continue; const t = canvasTex(256, 64, (g) => { g.font = '700 40px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(20,10,12,.85)'; g.lineJoin = 'round'; g.strokeText(r.name, 128, 32, 240); g.fillStyle = r.human ? '#fff' : r.color; g.fillText(r.name, 128, 32, 240); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(2.2, 0.55, 1); s.position.y = 2.35; men[r.c].root.add(s); men[r.c].tag = s; }
}

/* ---------- Jouer à plusieurs ---------- */
const cleanName = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 12);
const note = (t) => { $('netMsg').textContent = t || ''; };
function openLobby(code) { A.initAudio(); document.body.dataset.mode = 'lobby'; $('name').value ||= store.get('name', ''); if (code) $('code').value = code; showRoom(); note(available() ? '' : 'Le jeu à plusieurs ne marche pas dans ce navigateur.'); }
function showRoom() {
  const inn = !!net?.code && players.length > 0; $('door').hidden = inn; $('room').hidden = !inn; if (!inn) return; $('roomCode').textContent = net.code;
  $('players').replaceChildren(...players.map((p, i) => { const li = document.createElement('li'), d = document.createElement('i'); d.style.background = CAST[p.c].color; li.append(d, p.name + (i === 0 ? ' (hôte)' : '')); return li; }));
  $('botsRow').hidden = !net.host; $('bots').checked = bots; $('launch').hidden = !net.host; $('launch').disabled = players.length < 2 && !bots; $('waitGo').hidden = !!net.host;
}
const share = () => net.host && (net.send({ k: 'lobby', players: players.map(({ name, c }) => ({ name, c })) }), showRoom());
function leave() { const n = net; net = null; players = []; n?.close(); note(''); if (location.hash) history.replaceState(null, '', location.pathname); }
function myName() { const n = cleanName($('name').value); if (!n) { $('name').focus(); note('Mets ton prénom d’abord.'); return null; } store.set('name', n); return n; }
async function work(fn) { const b = [$('create'), $('join')]; b.forEach((x) => (x.disabled = true)); try { await fn(); } catch (e) { leave(); note(e.message); } b.forEach((x) => (x.disabled = false)); showRoom(); }
$('create').onclick = () => { const name = myName(); if (name) work(async () => {
  note('Création de la partie…'); const h = (net = new Host({
    join: () => {}, trouble: (t) => net === h && note(t),
    leave: (l) => { const i = players.findIndex((p) => p.id === l.id); if (i < 0 || net !== h) return; const gone = players[i]; if (mode === 'play' || mode === 'count') { const r = game.racers.find((q) => q.peer === l.id); if (r?.alive) { say([who(r), ' a quitté la partie']); game.strike(r); } } players.splice(i, 1); share(); if (mode === 'menu') note(`${gone.name} est parti.`); },
    msg: (m, l) => {
      if (m.k === 'hello' && !players.some((p) => p.id === l.id)) { const c = CAST.findIndex((_, i) => !players.some((p) => p.c === i)); players.push({ id: l.id, name: cleanName(m.name) || 'Joueur', c }); note(''); A.play('crate'); return share(); }
      if (mode !== 'play' && mode !== 'count') return; const r = game.racers.find((q) => q.peer === l.id); if (!r) return;
      if (m.k === 's' && Array.isArray(m.r)) game.unpack(m, r.i); if (m.k === 'e' && ['use', 'hurt', 'block', 'hit', 'crate', 'mine', 'gone'].includes(m.e) && (m.e !== 'hit' || m.b === r.i)) { game.hear(m, r.i); h.send(m, false, l); }
    } }));
  await h.create(); if (net !== h) return h.close(); players = [{ id: null, name, c: 0 }]; note(''); }); };
$('join').onclick = () => { const name = myName(), code = $('code').value.trim().toUpperCase(); if (!name) return; if (!/^[A-Z]{4}$/.test(code)) { note('Le code fait 4 lettres.'); return $('code').focus(); } work(async () => {
  note('Connexion à la partie…'); const g = (net = new Guest({
    lost: () => { if (net !== g) return; leave(); toMenu(); openLobby(); note('La connexion avec l’hôte est coupée.'); },
    msg: (m) => { if (net !== g) return;
      if (m.k === 'full') { leave(); openLobby(); return note('La partie est complète ou déjà lancée.'); }
      if (m.k === 'lobby') { players = m.players; if (mode === 'end') { toMenu(); document.body.dataset.mode = 'lobby'; } note(''); showRoom(); }
      if (m.k === 'go') start({ seed: m.seed, roster: m.roster.map((q, i) => ({ ...q, local: i === m.you })), me: m.you, host: false, multi: true });
      if (mode !== 'play' && mode !== 'count') return;
      if (m.k === 's') { if (mode === 'play') { const d = m.t + g.link.rtt / 2 - game.t; game.t += Math.abs(d) > 1 ? d : d * 0.08; game.round = Math.max(0, m.q - g.link.rtt / 2); } game.unpack(m, null); } if (m.k === 'e') game.hear(m, null);
    } })); await g.join(code); if (net !== g) return; g.send({ k: 'hello', name }); note('Connecté !'); }); };
$('launch').onclick = () => {
  const roster = players.map((p) => ({ name: p.name, c: p.c, bot: false, peer: p.id })); if (bots) for (let c = 0; c < CAST.length && roster.length < 5; c++) if (!roster.some((q) => q.c === c)) roster.push({ name: c ? CAST[c].name : 'Rex', c, bot: true });
  const seed = (Math.random() * 2 ** 31) | 0; net.open(false); for (const l of net.links.values()) { const you = roster.findIndex((q) => q.peer === l.id); if (you > 0) l.send({ k: 'go', seed, you, roster: roster.map(({ name, c, bot }) => ({ name, c, bot })) }); }
  start({ seed, roster: roster.map((q) => ({ ...q, local: !q.peer })), me: 0, host: true, multi: true });
};
function backToLobby() { toMenu(); document.body.dataset.mode = 'lobby'; net.open(true); share(); }
$('bots').onchange = (e) => { bots = e.target.checked; showRoom(); };
$('friends').onclick = () => openLobby(); $('backMenu').onclick = () => { leave(); document.body.dataset.mode = 'menu'; }; $('leaveRoom').onclick = () => { leave(); showRoom(); };
$('invite').onclick = async () => { const url = `${location.origin}${location.pathname}#${net.code}`, text = `Viens jouer à Dernier Debout ! Code : ${net.code}`; try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); note('Lien copié, envoie-le à tes potes.'); } } catch (e) { if (e.name !== 'AbortError') note(url); } };
$('friends').hidden = !available();
function network(dt) { // 15 envois par seconde
  if (!net || (mode !== 'play' && mode !== 'count')) { $('silence').hidden = true; return; }
  if (net.host) for (const l of [...net.links.values()]) if (performance.now() - l.last > 6000) l.close();
  if (!net.host) { $('silence').hidden = net.silence < 2.5; if (net.silence > 10) return net.link.close(); }
  sendT += dt; if (sendT > 0.066 && mode === 'play' && !game.over) { sendT = 0; if (net.host || game.me.alive) net.send(game.pack(net.host), true); }
}

function update(dt) {
  if (mode === 'count') { const b = Math.ceil(count - 0.4); count -= dt; const n = Math.ceil(count - 0.4); if (n !== b || count > 3.4 - dt * 1.5) { if (n > 0) { big(n); A.play('beep'); } } if (count <= 0.4) { mode = 'play'; big('Cours !', 'go'); A.play('go'); A.music(true); if (store.get('games', 0) < 3) setTimeout(() => { $('hint').hidden = mode !== 'play'; setTimeout(() => ($('hint').hidden = true), 5000); }, 1100); } }
  else if (mode === 'end') { if (!game.over) game.step(dt); else for (const r of game.alive) { r.s += game.v * dt; r.y = damp(r.y, 0, 9, dt); r.x = damp(r.x, r.tx, 9, dt); } }
  else { game.step(dt); if (mode === 'menu') { if (game.over || game.round < 3) { clearModels(); const s = game.t; game.reset(); game.t = s % 40; } } }
  const v = mode === 'count' ? 0 : game.v; men.forEach((m, i) => { if (!game.racers.some((r) => r.c === i)) m.root.visible = false; }); game.racers.forEach((r) => { const m = men[r.c]; m.root.visible = r.alive && (r === focus() || (mode === 'menu' ? Math.hypot(r.x - camera.position.x, -r.s - camera.position.z) > 5.5 : mode === 'end' ? Math.abs(r.s - camS) > 7 : r.s > camS - (Math.abs(r.x - focus().x) < 2 ? 1.6 : 4))); m.animate(r, dt, v * r.mul, r.fire > 0); if (r.alive && r.slide > 0 && Math.random() < dt * 30) { fx.dust(r.x, -r.s, 1); fx.spark(r.x, 0.1, -r.s, 1); } if (r.turbo > 0 && r.alive) for (const s of [-0.14, 0.14]) fx.fire.add(r.x + s, r.y + 1.3, -r.s + 0.55, rnd(-0.4, 0.4), rnd(-0.5, 0.2), rnd(2, 5), 0.55, -0.9, 0.2, 1.4, 2.6, 5); });
  sync(dt); fx.update(dt);
  const low = game.order.at(-1) || game.me; heli.update(dt, camS, low, mode === 'play' && game.round < 6);
  moveCamera(dt); world.update(-camS, dt, v); if (mode === 'play') { hud(); A.setHeli(game.round < 6 ? 0.55 : 0.2); }
  const z = -Math.round(camS); key.position.set(-9, 24, z + 14); key.target.position.set(0, 0, z - 9); rim.position.set(5, 7, z - 40); rim.target.position.set(0, 0, z);
  hurt = damp(hurt, 0, 2.6, dt); const u = grade.uniforms; u.t.value += dt; u.hurt.value = Math.max(hurt, $('danger').hidden || mode !== 'play' ? 0 : 0.35 + 0.25 * Math.sin(game.t * 9)); u.fast.value = calm ? 0 : fast; fx.smoke.m.uniforms.h.value = fx.fire.m.uniforms.h.value = innerHeight * quality / (2 * Math.tan(camera.fov * Math.PI / 360));
}
/* Adapte la finesse de l'image si l'appareil peine. */
let lastT = 0, acc = 0, frames = 0, cuts = 0;
function measure(raw) {
  if (document.hidden || raw > 0.4) return; acc += raw; if (++frames < 70) return; const fps = frames / acc; acc = frames = 0; if (fps > 46 || cuts > 4) return; cuts++;
  if (cuts === 3) { renderer.shadowMap.enabled = false; key.castShadow = false; } else quality = Math.max(0.7, quality * 0.8); resize();
}
function frame(now) { requestAnimationFrame(frame); const raw = (now - lastT) / 1000; lastT = now; if (window.jeu.hold) return; if (paused) return; measure(raw); network(Math.min(raw, 0.2)); tick(Math.min(raw, 0.05)); composer.render(); }
function tick(dt) { dt *= slow; const n = Math.ceil(dt / 0.017) || 1; if (n > 1 && mode === 'play') for (let i = 1; i < n; i++) game.step(dt / n); update(mode === 'play' && n > 1 ? dt / n : dt); }
window.jeu = { game, network, get net() { return net; }, tick, start, act, render: () => composer.render(), get mode() { return mode; }, info: renderer.info, hold: false };
update(0.016); composer.render(); document.body.dataset.mode = 'menu'; const wins = store.get('wins', 0), best = store.get('best', 0); if (best) $('record').textContent = `Record : ${best} m, ${wins} victoire${wins > 1 ? 's' : ''}`;
label(); { const c = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{4}$/.test(c) && available()) openLobby(c); }
requestAnimationFrame((t) => { lastT = t; frame(t); });
