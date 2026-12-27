// Rules of the game, without any display: runners, traps, items, network state.
import { Course, LANES, ROOF, FINISH, STEP_UP, JUMP, GRAV, SLIDE, VIEW, RAMP_T, V0, V1, CITY, HANG, cityAt, paceAt, speedAt, seeded } from './course.js';
import { think, plot, SKILL } from './bots.js';
export { LANES, ROOF, FINISH, WAGON, OBSTACLE, CARS, CITY, CITIES, cityAt, COLORS, FREE_COLORS, PEOPLE, WIRE, HANG, STAGE, KINDS, stageAt, hourAt, darkAt, paceAt, speedAt } from './course.js';

export const ITEMS = ['shield', 'turbo', 'jammer', 'flash', 'glue', 'paint', 'swap'];
export const RIVAL = { flash: 60, glue: 60, paint: 60, swap: 40 }; // powers against another runner, and their reach in metres
export const GLUE = 2.5, PAINT = 3, COMBO_T = 6;
export const COST = { oil: 20, smoke: 25, barricade: 30, arc: 35, decouple: 45 };
export const TRAPS = { // hold: seconds of danger; cool: seconds before the same trap again
  oil: { len: 5, hold: 12, cool: 2 }, smoke: { len: 25, hold: 5, cool: 7 }, barricade: { len: 0.8, hold: 10, cool: 1.5, h: 1 }, arc: { len: 8, hold: 3, cool: 4 }, decouple: { len: 20, hold: 12, cool: 6 },
};
export const BOTS = ['Rex', 'Viper', 'Fantôme', 'Taureau', 'Nova', 'Cobra']; // default name per skin
export const ARMS = { oil: 1.2, smoke: 1.1, barricade: 1.9, arc: 1.5, decouple: 1.5 }; // seconds between the warning and the danger
export const REGEN = 5, SAFE = 1.5, BLINK = 2, DOWN = 0.8, TIRED = 5, LAST = 60, COINS_TURBO = 30; // TIRED: seconds from a hit back to full speed; LAST: seconds left after the first arrival
export const goalFor = (n) => Math.floor(5.6 * n); // falls the saboteur needs before the first arrival, for n runners
const WIRE_MAX = 7.5; // nobody grabs from higher
const COYOTE = 0.08, BUFFER = 0.15, STEP = 0.02, TRAP_ID = 1e6, ROW = 20, MERCY = 1.5;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const near = (x) => (x < -1.8 ? 0 : x > 1.8 ? 2 : 1), r2 = (n) => Math.round(n * 100) / 100;
const num = (x, a, b) => typeof x === 'number' && x >= a && x <= b, int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const HOWS = ['obstacle', 'wall', 'fall', 'car', 'barricade', 'arc', 'oil', 'decouple', 'flash', 'left'];
const TIMERS = ['slide', 'stun', 'safe', 'shield', 'turbo', 'lock', 'smoke', 'buf', 'coy', 'glue', 'paint', 'comboT', 'down'];

export class Game {
  // on(event, data): for display and sound. tell(message): to be sent reliably to the other phones.
  constructor(on = () => {}) { this.on = on; this.tell = () => {}; this.cost = COST; this.auto = false; this.reset(); }
  // roster: [{name, c, bot, local, role}]; me: index in roster; host: this phone decides traps and the end.
  reset({ seed = (Math.random() * 2 ** 31) | 0, roster = [{ name: '', c: 0, bot: false, local: true, role: 'runner' }], me = 0, host = true, mode = 'solo', saboteur = 'cpu' } = {}) { // saboteur: 'none' = no traps at all
    this.seed = seed | 0; this.mode = mode; this.host = host; this.finish = FINISH; this.endAt = 0; this.falls = 0; this.rnd = seeded(seed ^ (0x51ed + me * 7919));
    this.course = new Course(this.seed, this.finish); for (const k of ['wagons', 'obstacles', 'crossings', 'coins', 'items', 'cables']) this[k] = this.course[k];
    this.traps = []; this.trapId = 0; this.t = 0; this.v = V0; this.over = false; this.result = null; this.energy = 40; this.jam = 0; this.cool = { oil: 0, smoke: 0, barricade: 0, arc: 0, decouple: 0 }; this.pause = 0; this.watched = -1; this.sweep = 0; this.doneCount = 0;
    const grid = [1, 0, 2, 1, 0, 2]; let n = 0; // starting grid: two rows of three
    this.players = roster.map((q, i) => {
      const p = { i, name: q.name || BOTS[q.c] || '', c: q.c, p: q.c % 6, bot: !!q.bot, local: !!q.local, human: !q.bot, me: i === me, role: q.role === 'saboteur' ? 'saboteur' : 'runner' }; if (p.role === 'saboteur') return Object.assign(p, { s: 0, x: 0, y: ROOF, alive: true, wait: 0, hits: 0 });
      const k = n++, lane = grid[k % 6], s = k < 3 ? 0 : -3; return Object.assign(p, { lane, from: lane, x: LANES[lane], tx: LANES[lane], y: ROOF, ground: ROOF, vy: 0, air: false, s, ns: s, nt: -1, mul: 1, slide: 0, stun: 0, safe: 0, shield: 0, turbo: 0, lock: 0, smoke: 0, buf: 0, coy: 0, dive: false, flash: 0, lives: 3, tired: 0, falls: 0, down: 0, back: null, hurtAt: -9, coins: 0, near: 0, zip: 0, cable: 0, leap: false, glue: 0, paint: 0, mercy: 0, ep: 0, fx: -1, combo: 1, comboT: 0, picked: 0, row: 0, rowN: 0, city: 0, st: { near: 0, cables: 0, coins: 0, powers: 0, cities: 0, metres: 0, jumps: 0, slides: 0, hits: 0 }, item: null, hold: 0, alive: true, done: false, doneAt: 0, rank: 0, how: '', hit: 0, skid: 0, brush: 0, gates: 0, wait: 0, skill: SKILL[i % SKILL.length], auto: false, sway: (i * 2.4) % 6 });
    });
    this.racers = this.players.filter((p) => p.role === 'runner'); this.me = this.players[me] || this.players[0];
    this.saboteur = this.players.find((p) => p.role === 'saboteur') || this.robot(); if (saboteur === 'none') this.saboteur.none = true; this.goal = mode === 'race' && saboteur !== 'none' ? goalFor(this.racers.length) : 0; this.course.grow(VIEW + 60);
  }
  robot() { return { i: -1, name: '', c: -1, bot: true, local: this.host, human: false, me: false, role: 'saboteur', alive: true, wait: 0, hits: 0, s: 0, x: 0, y: ROOF }; }
  get alive() { return this.racers.filter((r) => r.alive); }
  get running() { return this.racers.filter((r) => r.alive && !r.done); }
  get order() { return [...this.racers].sort((a, b) => b.done - a.done || (a.done ? a.doneAt - b.doneAt : b.s - a.s)); } // arrived first, then by distance
  get playing() { return this.me.role === 'runner' && this.me.alive && !this.me.done; } // false: this phone only watches (or sabotages)
  score(r) { return Math.max(0, Math.floor(r.s)) + r.coins; }
  /* Who the camera follows: me, or the runner being watched. watch(±1) changes runner (also the saboteur's target). */
  get focus() { const m = this.me; if (m.role === 'runner' && (m.alive || this.mode === 'solo') && this.watched < 0) return m; const w = this.players[this.watched]; if (w?.role === 'runner' && w.alive && !w.done) return w; let b = null; for (const r of this.racers) if (r.alive && !r.done && (!b || r.s > b.s)) b = r; return b || (m.role === 'runner' ? m : this.order[0] || m); }
  watch(d) { const a = this.running, i = a.indexOf(this.focus); if (a.length && !this.playing) this.watched = a[(i + d + a.length) % a.length].i; }
  heightAt(lane, s) { return this.course.heightAt(lane, s); }
  carsAt(c, t = this.t) { return this.course.carsAt(c, t); }
  /* ----- Actions of a runner ----- */
  move(r, d) { if (!r.alive || r.done || r.down > 0 || r.lock > 0) return; const l = clamp(r.lane + Math.sign(d), 0, 2); if (l === r.lane) return; r.from = r.lane; r.lane = l; r.tx = LANES[l]; this.on('lane', r); }
  jump(r) {
    if (!r.alive || r.done || r.down > 0) return;
    if (r.zip > 0) { if (r.zip < this.v * r.mul * 0.55) r.leap = true; return; } // at the end of the cable: big jump
    if (r.air && r.coy <= 0) { r.buf = BUFFER; r.dive = false; return; }
    const up = r.air ? 0 : clamp(this.heightAt(near(r.x), r.s + 0.5) - this.heightAt(near(r.x), r.s), 0, 0.2) * 0.8 * this.v * r.mul; // a little help uphill
    r.vy = JUMP + up; r.air = true; r.coy = r.buf = r.slide = 0; r.dive = false; r.st.jumps++; this.on('jump', r);
  }
  duck(r) { if (!r.alive || r.done || r.down > 0) return; r.buf = 0; if (r.zip > 0) { this.letGo(r); r.vy = -4; return; } if (r.air) { r.vy = Math.min(r.vy, -16); r.coy = 0; r.dive = true; } else if (r.slide <= 0.2) { r.slide = SLIDE; r.st.slides++; this.on('slide', r); } }
  ahead(r, max) { let b = null; for (const o of this.racers) if (o !== r && o.alive && !o.done && o.s > r.s + 1 && o.s - r.s < max && (!b || o.s < b.s)) b = o; return b; }
  /* The runner a power would hit: just ahead, else the nearest within reach. swap only trades with somebody ahead. */
  target(r, it) { const max = RIVAL[it]; if (!max) return null; let b = this.ahead(r, max); if (!b && it !== 'swap') for (const o of this.racers) if (o !== r && o.alive && !o.done && Math.abs(o.s - r.s) < max && (!b || Math.abs(o.s - r.s) < Math.abs(b.s - r.s))) b = o; return b; }
  use(r) { // without anybody in reach a rival power is kept ('nouse')
    const it = r.item; if (!it || !r.alive || r.done || r.down > 0) return; const to = this.target(r, it); if (RIVAL[it] && !to) return this.on('nouse', { r, it });
    if (it === 'swap') { if (this.host) { if (this.swap(r, to)) r.st.powers++; else this.on('nouse', { r, it }); return; } } else this.apply(r, it, to);
    r.item = null; r.st.powers++; this.tell({ e: 'use', r: r.i, it, w: to ? to.i : -1 });
  }
  apply(r, it, to) {
    if (it === 'shield') r.shield = 8; if (it === 'turbo') r.turbo = 2.3; if (it === 'jammer') this.jam = 5;
    if (to && !this.parry(to)) { to.fx = this.t; if (it === 'flash') to.flash = 0.45; if (it === 'glue') to.glue = GLUE; if (it === 'paint') to.paint = PAINT; to.mercy = Math.max(to.mercy, (it === 'flash' ? 0.95 : it === 'glue' ? GLUE : PAINT) + MERCY); }
    this.on('use', { r, it, to });
  }
  parry(r) { if (r.shield <= 0) return false; r.shield = 0; this.on('block', r); return true; }
  /* Two runners trade their whole state of motion, so the new place is as safe as it was for the other. Host only; everybody else hears the result. */
  swap(a, b) {
    if (!a.alive || a.done || !b.alive || b.done || a.down > 0 || b.down > 0 || Math.abs(a.s - b.s) > 55 || Math.max(a.s, b.s) > this.finish - 60) return false; a.item = null;
    if (this.parry(b)) { this.tell({ e: 'swap', r: a.i, w: b.i, x: 1 }); this.on('use', { r: a, it: 'swap', to: b }); return true; }
    const q = (r) => [r2(r.local ? r.s : r.ns), r.lane, r2(r.y), r2(r.vy), r.air ? 1 : 0, r2(Math.max(0, r.zip))], A = q(a), B = q(b);
    this.tell({ e: 'swap', r: a.i, w: b.i, t: r2(this.t), A, B }); this.trade(a, b, A, B, 0); return true;
  }
  trade(a, b, A, B, age) { this.land(a, B, age); this.land(b, A, age); this.on('use', { r: a, it: 'swap', to: b }); }
  land(r, q, age) {
    r.ep++; r.nt = -1; if (!r.alive || r.done) return; const d = age * this.v; r.s = r.ns = q[0] + d; r.lane = r.from = q[1]; r.x = r.tx = LANES[q[1]]; r.vy = q[3] - (q[4] && q[5] <= 0 ? GRAV * age : 0); r.air = !!q[4]; r.zip = Math.max(0, q[5] - d); if (r.air && q[5] > 0 && r.zip <= 0) r.vy = 0;
    const g = this.heightAt(r.lane, r.s); r.y = r.air ? Math.max(g, q[2] + (r.zip > 0 ? 0 : q[3] * age)) : g || q[2]; if (!g && !r.air && q[2] > 1) r.air = true; r.slide = r.stun = r.lock = r.buf = r.coy = 0; r.dive = r.leap = false; r.down = 0; r.mul = Math.max(r.mul, 0.5); r.safe = Math.max(r.safe, SAFE); r.mercy = Math.max(r.mercy, SAFE + MERCY);
  }
  /* ----- Combo of the player of this phone ----- */
  raise(r) { if (!r.me) return; r.comboT = COMBO_T; if (r.combo < 5) { r.combo++; this.on('combo', r); } }
  /* ----- Cable ----- */
  grab(r) {
    if (!r.air || r.y < ROOF - 0.2 || r.y > WIRE_MAX) return; for (const k of this.cables) if (k.id !== r.cable && k.lane === r.lane && r.s > k.s - 4 && r.s < k.s + 1.5 && Math.abs(r.x - LANES[k.lane]) < 1.6) { r.cable = k.id; r.zip = k.s + k.len - r.s; r.vy = r.slide = r.buf = r.stun = 0; r.dive = r.leap = false; r.st.cables++; this.on('zip', { r, cable: k }); this.raise(r); return; }
  }
  letGo(r, end) { r.zip = 0; r.air = true; r.coy = 0; r.vy = end && r.leap ? 11.5 : 0; if (end) r.safe = Math.max(r.safe, r.leap ? 1.2 : 0.35); r.leap = false; this.on('zipend', r); }
  hang(r, d, dt) { r.zip -= d; r.air = true; r.vy = 0; r.y = damp(r.y, HANG, 14, dt); r.ground = this.heightAt(near(r.x), r.s); if (r.zip <= 0) this.letGo(r, true); }
  /* ----- Hits: nobody is eliminated, a hit costs time ----- */
  // Returns 0 (no effect), 1 stumble or slip, 2 real fall: tired, slow start again. A rival's power (mercy) only makes one stumble.
  hurt(r, how, hard = true, what = how) {
    if (!r.alive || r.done || r.safe > 0 || r.down > 0) return 0; const spared = r.mercy > 0, trap = !!TRAPS[how] && !spared, full = hard && !spared;
    if (r.shield > 0 && !spared) { r.shield = 0; r.safe = 1; this.on('block', r); this.tell({ e: 'block', r: r.i }); return 0; }
    r.turbo = 0; r.slide = 0; if (full) { r.tired = 1; r.stun = DOWN; r.mul = Math.min(r.mul, 0.25); r.safe = BLINK + DOWN; } else { r.tired = Math.max(r.tired, trap ? 0.6 : 0.5); r.stun = 0.4; r.safe = 0.8; if (spared) r.mercy = Math.max(r.mercy, 1.3); }
    if (full || trap) { r.falls++; r.st.hits++; } if (r.combo > 1) { r.combo = 1; r.comboT = 0; this.on('combo', r); } if (trap) this.count();
    this.on('hurt', { r, how, what, life: false, soft: !full }); this.tell({ e: 'hurt', r: r.i, h: how, b: full ? 2 : trap ? 1 : 0, n: r.falls }); return full ? 2 : 1;
  }
  /* A fall caused by a trap; only those before the first arrival count for the saboteur. */
  count() { this.saboteur.hits++; if (this.host && !this.doneCount) this.setFalls(this.falls + 1); }
  setFalls(n) { const was = this.falls; this.falls = n; if (this.goal && was < this.goal && n >= this.goal) this.on('goal', this.saboteur); }
  out(r, how) { if (!r.alive || r.done) return; r.alive = false; r.how = how; r.shield = r.turbo = r.slide = r.zip = r.glue = r.paint = r.down = 0; r.item = null; if (r.local || this.host) this.tell({ e: 'out', r: r.i, h: how, s: r2(r.s) }); this.on('out', r); } // left the room
  /* On the ground for DOWN seconds, then back on a roof, or just after the road (back = that crossing). */
  lie(r, back) { r.down = DOWN; r.back = back; r.mul = 0; r.vy = Math.min(r.vy, 0); r.slide = r.buf = r.coy = 0; r.dive = false; r.air = true; }
  respawn(r) {
    const v = this.v, c = this.course, q = r.back; r.back = null; c.grow(r.s + VIEW); let best = -1, at = r.s;
    if (q) { at = Math.max(at, q.roads.at(-1).s + 2.2); best = [r.lane, 1, r.lane ? 0 : 2, 2].find((l) => q.ramps & (1 << l)) ?? r.lane; }
    else for (let d = 0; d < 90 && best < 0; d += 2) for (const l of [r.lane, 1, r.lane ? 0 : 2, 2]) { let ok = true; for (let k = 0; ok && k <= v * 0.7; k += 2) ok = c.heightAt(l, r.s + d + k) >= (k > 8 ? 0.01 : ROOF) && !this.falling(l, r.s + d + k); if (ok) { best = l; at = r.s + d; break; } }
    if (best < 0) best = r.lane; r.s = at; r.lane = r.from = best; r.x = r.tx = LANES[best]; r.y = q ? c.heightAt(best, at) + 0.3 : Math.max(ROOF, c.heightAt(best, at)) + 0.7; r.vy = 0; r.air = true; r.coy = r.slide = r.buf = r.stun = 0; r.dive = false; r.mul = Math.max(r.mul, 0.25); r.safe = Math.max(r.safe, BLINK); this.on('respawn', r);
  }
  falling(l, s) { for (const p of this.traps) if (p.type === 'decouple' && p.lane === l && s > p.s - 2 && s < p.s + p.len + 2) return true; return false; }
  /* ----- Main loop ----- */
  step(dt) { if (!(dt > 0)) return; dt = Math.min(dt, 0.25); const n = Math.ceil(dt / STEP - 1e-6); for (let i = 0; i < n && !this.over; i++) this.tick(dt / n); }
  tick(dt) {
    this.t += dt; const v = (this.v = speedAt(this.t)); this.jam = Math.max(0, this.jam - dt); this.pause = Math.max(0, this.pause - dt); for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    if (this.jam <= 0) this.energy = Math.min(100, this.energy + REGEN * dt);
    let lead = -1e9, ref = 0, hum = 0, back = 1e9, front = 0, left = 0; for (const r of this.racers) { if (r.s > front) front = r.s; if (!r.alive) continue; if (!r.done) { left++; if (r.s > lead) lead = r.s; if (r.human) { ref += r.s; hum++; } } if (r.s < back) back = r.s; } ref = hum ? ref / hum : lead - 6;
    this.course.advance(front + VIEW + 60); if ((this.sweep -= dt) <= 0) { this.sweep = 0.3; if (back < 1e8) this.course.drop(back - 30); }
    if (this.host && this.saboteur.bot && !this.saboteur.none && !this.over) plot(this, dt); this.runTraps();
    for (const r of this.racers) {
      if (!r.alive) continue; const was = r.down; for (let i = 0; i < TIMERS.length; i++) if (r[TIMERS[i]] > 0) r[TIMERS[i]] = Math.max(0, r[TIMERS[i]] - dt);
      if (r.mercy > 0) r.mercy = Math.max(r.air || r.stun > 0 || r.safe > 0 ? 0.1 : 0, r.mercy - dt); if (r.combo > 1 && r.comboT <= 0 && !r.done) { r.combo--; r.comboT = r.combo > 1 ? COMBO_T / 2 : 0; this.on('combo', r); }
      if (r.done) { r.mul = damp(r.mul, 0, v / (15 - 1.5 * r.rank), dt); r.s += v * r.mul * dt; r.x = damp(r.x, r.tx, 6, dt); this.fall(r, dt); continue; }
      if (was > 0 && r.local) { r.safe = BLINK; r.mul = 0; this.fall(r, dt); if (r.down <= 0) this.respawn(r); continue; }
      if (r.stun <= 0 && was <= 0) r.tired = Math.max(0, r.tired - (dt / TIRED) * (r.turbo > 0 ? 3 : 1));
      if (r.flash > 0 && (r.flash -= dt) <= 0) { r.flash = 0; this.on('flash', r); if (r.local) this.hurt(r, 'flash', false); if (!r.alive) continue; }
      const e = 1 - r.tired, band = r.human ? clamp((lead - r.s - 8) * 0.003, 0, 0.14) : clamp((ref - r.s) * 0.003, -0.12, 0.14) + Math.sin(this.t * 0.35 + r.sway) * 0.02; // e: rest after a hit, smooth from 25 % to 100 %
      const target = was > 0 ? 0 : (0.25 + 0.75 * e * e * (3 - 2 * e)) * (1 + band) * paceAt(r.s) * (r.turbo > 0 ? 1.35 : 1) * (r.zip > 0 ? 1.25 : 1) * (r.glue > 0 ? 0.7 : 1);
      r.mul = damp(r.mul, target, 4.5, dt); if (!r.local) { this.ghost(r, dt); continue; }
      if (r.bot || (this.auto && r.me)) { r.auto = !r.bot; think(this, r, dt); }
      this.run(r, dt);
    }
    if (this.host && !this.over && (left === 0 || (this.mode === 'solo' ? this.me.done || !this.me.alive : this.endAt && this.t > this.endAt))) this.conclude();
  }
  // One runner of this phone. Everything a runner can hit is checked over the distance covered.
  run(r, dt) {
    const c = this.course, old = r.s, lane = near(r.x); let s = old + this.v * r.mul * dt;
    if (r.zip > 0) { r.x = damp(r.x, r.tx, 9, dt); r.s = s; this.hang(r, s - old, dt); this.passed(r); this.collect(r, old); return; } // nothing can touch a runner on the cable
    if (r.lock <= 0 || r.air) { const x = damp(r.x, r.tx, 13, dt), l = near(x); if (l !== lane && c.heightAt(l, old) > r.y + STEP_UP) this.bump(r, lane); else r.x = x; }
    const l = near(r.x); if (c.heightAt(l, s) > r.y + STEP_UP) { // straight into the end of a wagon
      const pit = c.inHole(l, old); if (r.safe > 0 && !pit) r.safe = Math.max(r.safe, 0.2); if (pit) this.pit(r, l); else if (this.hurt(r, 'wall') === 2) this.lie(r, null); else { r.s = s; this.respawn(r); } return;
    }
    r.s = s; this.fall(r, dt); this.grab(r); if (r.zip > 0) return; if (r.y < ROOF - 1.4 && r.air && c.inHole(l, s)) return this.pit(r, l);
    let deep = false; // still inside something harmful while protected
    for (const o of c.obstacles) {
      if (o.s > s + 0.3 || o.s + o.len < old - 0.2 || o.gone || Math.abs(r.x - LANES[o.lane]) > (o.need === 'dodge' ? 1.35 : 1.25)) continue; const h = r.y - o.y; if (h < -1 || h >= o.h - 0.05 || (o.need === 'slide' && r.slide > 0 && h < 0.35)) continue;
      if (r.safe > 0) { if (r.hit !== o.id && o.need === 'dodge') deep = true; continue; } if (r.hit === o.id) continue; r.hit = o.id;
      if (this.hurt(r, 'obstacle', true, o.type) && o.y === 0) o.gone = true; if (o.need === 'dodge') this.shove(r, o.lane, o.s);
    }
    if (this.hazards(r, old, l)) deep = true;
    for (const q of c.crossings) if (s > q.s - 2) {
      if (r.safe > 0 && r.tired > 0.3 && s < q.roads.at(-1).s + 1.5) deep = true; // still slow: protected until the road is behind
      if (s < q.s + q.len) for (const k of c.carsAt(q, this.t)) {
        const ds = Math.max(0, Math.abs(k.s - s) - k.wid / 2), dx = Math.abs(k.x - r.x) - k.len / 2; if (ds > 0.25 || r.y > k.hei - 0.12) continue;
        if (dx < 0.18) { if (r.safe > 0) { deep = true; continue; } if (this.hurt(r, 'car') < 2) continue; this.on('carhit', { r, car: { ...k } }); this.lie(r, q); return; }
        if (dx < 1.1 && r.brush !== k.key && r.safe <= 0) { r.brush = k.key; r.near++; r.st.near++; this.on('near', { r, car: k }); this.raise(r); }
      }
    }
    this.passed(r);
    if (deep) r.safe = Math.max(r.safe, 0.12); this.collect(r, old);
    if (s >= this.finish) this.arrive(r, this.t);
  }
  passed(r) { // crossings and city gates left behind
    for (const q of this.crossings) if (r.gates < q.n && r.s > q.s + q.len) { r.gates = q.n; this.on('checkpoint', r); }
    if (r.me && (r.city + 1) * CITY < this.finish && r.s >= (r.city + 1) * CITY) { r.city++; r.st.cities++; const c = cityAt(r.s, this.seed); this.on('city', { r, n: c.n, kind: c.kind }); }
  }
  fall(r, dt) { // ground and vertical move
    const g = (r.ground = this.heightAt(near(r.x), r.s));
    if (!r.air) { if (g >= r.y - 0.08 - this.v * r.mul * dt * 0.5) { r.y = g; r.vy = 0; } else { r.air = true; r.vy = 0; r.coy = COYOTE; } }
    if (r.air) {
      r.vy -= GRAV * dt; r.y += r.vy * dt; if (r.y > g || r.vy > 0) return; r.y = g; r.vy = 0; r.air = false; this.on('land', r); if (!r.local) return;
      if (r.dive) { r.dive = false; r.slide = 0; this.duck(r); } else if (r.buf > 0) this.jump(r);
    }
  }
  pit(r, l) { const cut = this.falling(l, r.s); this.on('fall', r); if (this.hurt(r, cut ? 'decouple' : 'fall') === 2) this.lie(r, null); else this.respawn(r); }
  bump(r, lane) { r.lane = lane; r.from = lane; r.tx = LANES[lane]; r.lock = 0.12; if (r.safe <= 0) { r.stun = Math.max(r.stun, 0.2); r.mul = Math.min(r.mul, 0.8); } this.on('bump', r); }
  shove(r, lane, s) { // pushed to a free track, in front of a solid obstacle
    r.s = Math.min(r.s, s - 0.3); r.mul = Math.min(r.mul, 0.5); const free = (l) => l >= 0 && l < 3 && this.heightAt(l, s + 1) >= ROOF && !this.obstacles.some((o) => o.lane === l && o.need === 'dodge' && Math.abs(o.s - s) < 4) && !this.falling(l, s + 1);
    const l = [r.from, lane - 1, lane + 1, lane - 2, lane + 2].find((k) => k !== lane && Math.abs(k - lane) < 3 && free(k)); if (l !== undefined) { r.lane = r.from = l; r.tx = LANES[l]; }
  }
  collect(r, old) {
    for (const it of this.items) { if (it.dead || it.s < old - 0.8 || it.s > r.s + 0.6 || (r.item && !(RIVAL[r.item] && !this.target(r, r.item))) || Math.abs(it.x - r.x) > 1.3 || Math.abs(r.y + 0.9 - it.y) > 1.5) continue; it.dead = true; this.give(r); this.on('crate', r); this.tell({ e: 'crate', r: r.i, id: it.id, it: r.item }); }
    if (r.me) for (const c of this.coins) if (!c.dead && c.s > old - 0.6 && c.s < r.s + 0.6 && Math.abs(c.x - r.x) < 1.25 && Math.abs(c.y - r.y - 0.8) < 1.1 && !(c.zip && r.zip <= 0 && r.y < ROOF + 0.4)) {
      c.dead = true; r.coins += r.combo; r.st.coins = r.coins; r.picked++; this.on('coin', c); if (r.row !== c.row) { r.row = c.row; r.rowN = 0; } if (++r.rowN === c.n && c.n > 3) this.raise(r); // a whole line
      if (r.picked % COINS_TURBO === 0) { r.turbo = 2.3; this.on('use', { r, it: 'turbo', to: null, free: true }); }
    }
  }
  /* What is in the chest: the further behind, the better. */
  give(r) {
    const run = this.running, n = run.length, traps = !this.saboteur.none; let a, before = 0; for (const o of run) if (o.s > r.s) before++;
    if (n < 2) a = traps ? ['shield', 'jammer', 'turbo'] : ['shield', 'turbo']; else if (!before) a = ['shield', 'shield', 'paint', 'glue', traps ? 'jammer' : 'shield'];
    else { a = before === n - 1 ? ['turbo', 'turbo', 'glue', 'flash', 'paint'] : ['turbo', 'shield', 'glue', 'flash', 'paint', traps ? 'jammer' : 'flash']; if (this.ahead(r, RIVAL.swap)) a.push('swap', ...(before === n - 1 ? ['swap'] : [])); }
    r.item = a[Math.floor(this.rnd() * a.length)]; r.hold = 0.8 + this.rnd() * 3;
  }
  arrive(r, t) { if (r.done || !r.alive) return; r.done = true; r.doneAt = t; r.rank = ++this.doneCount; this.endAt ||= t + LAST; r.slide = r.stun = r.down = r.tired = r.zip = r.glue = r.paint = 0; if (r.local) this.tell({ e: 'done', r: r.i, t: r2(t) }); this.on('done', r); }
  /* ----- Traps ----- */
  seen(r) { const a = (r.see ||= []); a.length = 0; for (const p of this.traps) if (this.t > p.born + 0.35 && this.t < p.end && p.type !== 'smoke') a.push(p); return a; } // what a bot has had time to notice
  runTraps() {
    const a = this.traps; let n = 0; for (const p of a) {
      if (!p.fired && this.t >= p.arm) { p.fired = true; const w = p.type === 'decouple' && this.wagons.find((q) => q.id === p.wagon); if (w) { this.course.cut(w, p.id); w.cut = p.arm; } this.on('trapfire', p); }
      if (this.t < p.end) a[n++] = p;
    } a.length = n;
  }
  hazards(r, old, lane) {
    let deep = false; for (const p of this.traps) {
      if (this.t < p.arm || r.s + 0.2 < p.s || old > p.s + p.len) continue; if (p.type === 'smoke') { r.smoke = 0.4; continue; } if (p.lane !== lane || Math.abs(r.x - LANES[p.lane]) > 1.3) continue; const h = r.y - ROOF;
      if (p.type === 'oil') { if (!r.air && r.skid !== p.id && r.safe <= 0) { r.skid = p.id; if (this.hurt(r, 'oil', false)) { r.lock = 0.3; r.slide = 0; } } }
      else if (p.type === 'arc') { if (r.safe > 0) deep = true; else this.hurt(r, 'arc'); }
      else if (p.type === 'barricade' && h < TRAPS.barricade.h - 0.05 && h > -1 && r.hit !== p.id && r.safe <= 0) { r.hit = p.id; this.hurt(r, 'barricade'); }
    }
    return deep;
  }
  /* Why a trap may not be put at s ('' = allowed). A way out must remain from every lane and for every runner nearby. */
  refuse(type, lane, s, len, id = 0) {
    if (this.traps.length >= 16) return 'many';
    if (s < 40 || s + len > this.finish - 45 || !this.course.onRoof(s, s + len, type === 'smoke' ? 25 : 6)) return 'place';
    for (const r of this.racers) if (r.alive && !r.done) { const far = (type === 'smoke' || type === 'oil' ? 25 : this.v * Math.max(0.6, r.mul) * ARMS[type] + (type === 'barricade' ? 30 : 12)) + (r.local ? 0 : this.v * 0.15); if (s + len > r.s - 1 && s < r.s + far) return 'close'; }
    let n = 0, back = 1e9; for (const r of this.racers) if (r.alive && !r.done && r.s < back) back = r.s; for (const p of this.traps) { if (p.type !== 'smoke' && p.s + p.len > back && ++n >= 7) return 'many'; if ((type === 'smoke') === (p.type === 'smoke') && s < p.s + p.len + 4 && s + len + 4 > p.s && (type === 'smoke' || p.lane === lane)) return 'place'; }
    for (const k of this.cables) if (type !== 'smoke' && s < k.s + k.len + this.v * 0.7 && s + len > k.s + k.len - 4) return 'place'; // landing of a cable
    if (type === 'smoke') return ''; for (let q = s - 1; q <= s + len + 1; q += 1.5) if (this.heightAt(lane, q) < ROOF && !(type === 'decouple')) return 'place';
    let shut = 0; for (let l = 0; l < 3; l++) if (l !== lane && (this.obstacles.some((o) => o.lane === l && o.need === 'dodge' && o.s < s + len + 1 && o.s + o.len > s - 1) || this.traps.some((p) => p.lane === l && p.type !== 'oil' && p.type !== 'smoke' && p.s < s + len + 1 && p.s + p.len > s - 1))) shut++; if (shut >= 2) return 'blocked';
    const c = this.course, now = this.traps.filter((p) => p.type !== 'smoke' && this.t < p.end), all = [...now, { id, type, lane, s, len }], from = Math.max(s - 32, 0), to = s + len + 28;
    if (!c.passable(from, to, all, this.v)) return 'blocked';
    for (const r of this.racers) if (r.alive && !r.done && s - r.s < 75 && r.s < s) { const v = this.v * clamp(r.mul, 0.8, 1.35), at = (x) => { const k = c.fill(r.s, Math.ceil(to - r.s), v, x); c.solve(k, v); return c.val[r.lane][0]; }; if (at(all) >= 1000 && at(now) < 1000) return 'blocked'; }
    return '';
  }
  /* Where the trap would land: {s, len, wagon, why}. to: runner aimed at. */
  aim(type, lane, to = this.focus) {
    const base = to.s + Math.max(32, this.v * Math.max(0.6, to.mul) * (ARMS[type] || 1.2) + (type === 'barricade' ? 37 : 16)); let why = 'place'; if (type === 'smoke') lane = 1;
    if (type === 'decouple') { for (const w of this.course.lanes[lane]) { if (w.s < base || w.s > base + 45 || w.type.startsWith('ramp') || w.gone) continue; why = this.refuse(type, lane, w.s, w.len) || ''; if (!why) return { s: w.s, len: w.len, wagon: w.id, why }; } return { s: base, len: 20, wagon: 0, why }; }
    const len = TRAPS[type].len; for (let d = 0; d <= (type === 'barricade' ? 16 : 36); d += 4) { why = this.refuse(type, lane, base + d, len); if (!why) return { s: base + d, len, wagon: 0, why }; if (why === 'many') break; } return { s: base, len, wagon: 0, why };
  }
  /* Cheap test for the buttons: '' or the reason. */
  canUse(type) { return !has(COST, type) || this.over ? 'over' : this.jam > 0 ? 'jam' : this.cool[type] > 0 || this.pause > 0 ? 'cool' : this.energy < COST[type] ? 'poor' : ''; }
  /* From the saboteur's phone. true = accepted (host) or sent (guest); otherwise the reason. */
  sabotage(type, lane, to = this.focus) {
    if (this.me.role !== 'saboteur') return 'role'; const no = this.canUse(type); if (no) return no; if (!int(lane, 0, 2)) return 'place';
    if (this.host) return this.command(type, lane, to); const a = this.aim(type, lane, to); if (a.why) return a.why; this.pause = 0.35; this.tell({ e: 'sab', ty: type, l: lane, w: to.i }); return true;
  }
  command(type, lane, to) { // host only: checks everything, pays, and announces the trap
    const no = this.canUse(type); if (no) return no; if (!to || to.role !== 'runner' || !to.alive || to.done) return 'place'; const a = this.aim(type, lane, to); if (a.why) return a.why;
    this.energy -= COST[type]; this.cool[type] = TRAPS[type].cool; this.pause = 0.3; const p = { id: TRAP_ID + ++this.trapId, type, lane: type === 'smoke' ? 1 : lane, s: r2(a.s), len: a.len, wagon: a.wagon, born: r2(this.t) };
    if (a.wagon) p.s = a.s; this.spring(p); this.tell({ e: 'trap', id: p.id, ty: p.type, l: p.lane, s: p.s, b: p.born, w: p.wagon }); return true;
  }
  spring(p) { p.arm = p.born + ARMS[p.type]; p.end = p.arm + TRAPS[p.type].hold; p.fired = false; this.traps.push(p); this.on('trap', p); }
  /* ----- End ----- */
  conclude() {
    const list = [...this.racers].sort((a, b) => b.done - a.done || (a.done ? a.doneAt - b.doneAt : b.s - a.s)); list.forEach((r, i) => (r.rank = i + 1));
    const winner = this.goal && this.falls >= this.goal ? 'saboteur' : 'runners'; this.tell({ e: 'over', w: winner, f: this.falls, o: list.map((r) => [r.i, r.done ? r2(r.doneAt) : -1, r2(r.s)]) }); this.end(winner);
  }
  end(winner) { this.over = true; const ranks = [...this.racers].sort((a, b) => a.rank - b.rank); const m = this.me, run = m.role === 'runner'; const at = run ? { time: m.done ? r2(m.doneAt) : null, metres: Math.floor(clamp(m.s, 0, this.finish)), done: m.done } : { time: null, metres: 0, done: false };
    this.result = { kind: this.mode === 'solo' ? 'solo' : winner, winner, ranks, duel: !!this.saboteur.none && this.mode === 'race', ...at, goal: this.goal, falls: this.falls, ...(this.mode === 'race' && !this.saboteur.none ? { saboteur: this.saboteur } : {}), ...(run ? { coins: m.coins, near: m.near, stats: { ...m.st, metres: at.metres, falls: m.falls } } : { traps: m.hits, stats: { traps: m.hits } }), won: !run ? winner === 'saboteur' : this.mode === 'solo' ? m.done : this.saboteur.none ? m.rank === 1 : winner === 'runners', score: run ? this.score(m) : 0 }; this.on('end', this.result); }
  /* A human left (host side). */
  quit(i) { const p = this.players[i]; if (!p || this.over) return; if (p.role === 'saboteur') { this.takeover(); this.tell({ e: 'ai' }); } else this.out(p, 'left'); }
  takeover() { const hits = this.saboteur.hits; this.saboteur = this.robot(); this.saboteur.hits = hits; this.on('takeover', this.saboteur); }
  /* ----- Network ----- */
  // A runner of another phone: carries on from its last known state.
  ghost(r, dt) {
    const d = this.v * r.mul * dt; r.ns += d; r.s = Math.abs(r.ns - r.s) > 14 ? r.ns : damp(r.s + d, r.ns, 9, dt); r.x = damp(r.x, r.tx, 13, dt); const g = this.heightAt(near(r.x), r.s);
    if (r.zip > 0) this.hang(r, d, dt); else if (r.air) this.fall(r, dt); else { r.ground = g; if (g > r.y - 1) r.y = Math.abs(g - r.y) < 0.6 ? g : damp(r.y, g, 14, dt); }
    if (this.host && r.ns > this.finish + 60) this.arrive(r, this.t);
  }
  pack() { // sent ~15 times a second on the lossy channel; the host sends everybody, a guest only itself
    const o = []; for (const r of this.racers) if (r.alive && !r.done && (this.host || r.local)) o.push([r.i, r2(r.local ? r.s : r.ns), r.lane, r2(r.y), r2(r.vy), r2(r.slide), r2(r.stun), r2(r.mul), r2(r.shield), r2(r.turbo), r2(r.safe), r.air ? 1 : 0, r2(Math.max(0, r.zip)), r2(r.glue), r2(r.paint), r2(r.mercy), r.ep, r2(r.tired), r.falls, r2(r.down)]);
    const m = { k: 's', t: r2(this.t), r: o }; if (this.host) { m.n = r2(this.energy); m.j = r2(this.jam); m.f = this.falls; } return m;
  }
  reach(t) { const k = Math.min(t, RAMP_T); return (V0 * k + ((V1 - V0) / RAMP_T / 2) * k * k + V1 * Math.max(0, t - RAMP_T)) * 1.6 + 25; } // nobody can be further than that
  unpack(m, from = null) { // from: the only runner this sender may move (null = the host, any)
    if (!m || !num(m.t, 0, 1e5) || !Array.isArray(m.r) || m.r.length > 6) return; const age = clamp(this.t - m.t, 0, 0.4);
    if (from === null) { if (num(m.n, 0, 100)) this.energy = m.n; if (num(m.j, 0, 5)) this.jam = m.j; if (int(m.f, 0, 9999) && m.f > this.falls) this.setFalls(m.f); }
    for (const a of m.r) {
      if (!Array.isArray(a) || a.length !== ROW || !a.every(Number.isFinite)) continue; const r = this.racers.find((q) => q.i === a[0]); if (!r || r.local || !r.alive || r.done || (from !== null && from !== r.i) || m.t < r.nt || a[16] !== r.ep) continue; // ep: rows sent before a swap are void
      if (!int(a[2], 0, 2) || !num(a[1], -10, Math.min(this.finish + 40, this.reach(Math.max(this.t, m.t) + 0.5))) || !num(a[3], -1, 9)) continue; if (from !== null && m.t > this.t + 2) continue;
      r.nt = m.t; r.lane = a[2]; r.tx = LANES[a[2]]; r.vy = clamp(a[4], -40, 14); r.slide = clamp(a[5], 0, SLIDE); r.stun = clamp(a[6], 0, 1.5); r.mul = clamp(a[7], 0, 1.9); r.shield = clamp(a[8], 0, 8); r.turbo = clamp(a[9], 0, 2.5); r.safe = clamp(a[10], 0, 3); r.tired = clamp(a[17], 0, 1); r.falls = clamp(Math.round(a[18]), r.falls, r.falls + 3); r.down = clamp(a[19], 0, DOWN); r.ns = a[1] + age * this.v * r.mul;
      const air = a[11] === 1; if (air) { const y = a[3] + r.vy * age - 0.5 * GRAV * age * age; r.vy -= GRAV * age; r.y = Math.max(y, this.heightAt(near(r.x), r.ns)); } r.air = air;
      const zip = clamp(a[12], 0, 100) - age * this.v * r.mul; if (zip > 0) { r.air = true; r.vy = 0; if (r.zip <= 0) { r.y = Math.max(ROOF, a[3]); const k = this.cables.find((q) => r.ns > q.s - 8 && r.ns < q.s + q.len + 4); this.on('zip', { r, cable: k || null }); } r.zip = zip; } else if (r.zip > 0) { r.zip = 0; this.on('zipend', r); }
      if (this.t - r.fx > 0.5) { r.glue = clamp(a[13], 0, GLUE); r.paint = clamp(a[14], 0, PAINT); r.mercy = clamp(a[15], 0, 6); }
    }
  }
  /* Event of another phone. from: index of the sending player, null for the host. Returns true when the host must pass it on. */
  hear(m, from = null) {
    if (!m || typeof m !== 'object' || this.over) return false; const boss = from === null && !this.host, r = this.racers.find((q) => q.i === m.r), mine = r && !r.local && (boss || (this.host && m.r === from));
    switch (m.e) {
      case 'hurt': {
        if (!mine || !r.alive || r.done || !HOWS.includes(m.h) || m.h === 'left' || !int(m.b, 0, 2) || !int(m.n, 0, 9999)) return false; const full = m.b === 2, fresh = this.t - r.hurtAt > 0.7; r.hurtAt = this.t;
        r.falls = clamp(m.n, r.falls, r.falls + 3); r.stun = full ? DOWN : 0.4; r.tired = Math.max(r.tired, full ? 1 : m.b ? 0.6 : 0.5); r.safe = full ? BLINK + DOWN : 0.8; r.turbo = r.zip = r.slide = 0; if (full) r.mul = Math.min(r.mul, 0.25); if (m.b && TRAPS[m.h] && fresh) this.count();
        if (m.h === 'car' && full) this.on('carhit', { r, car: null }); this.on('hurt', { r, how: m.h, what: m.h, life: false, soft: !full }); if (m.h === 'fall' || m.h === 'decouple') this.on('fall', r); return true;
      }
      case 'block': if (!mine) return false; r.shield = 0; this.on('block', r); return true;
      case 'out': if (!mine || !HOWS.includes(m.h) || !r.alive || r.done) return false; if (num(m.s, -10, this.reach(this.t + 1))) r.s = r.ns = m.s; this.out(r, 'left'); m.h = 'left'; return true;
      case 'done': if (!mine || !num(m.t, 0, 1e5) || r.done || !r.alive || (this.host && (r.ns < this.finish - 75 || this.reach(this.t + 0.5) < this.finish))) return false; r.ns = r.s = Math.max(r.s, this.finish); this.arrive(r, this.host ? clamp(m.t, this.t - 0.5, this.t) : m.t); if (this.host) m.t = r2(r.doneAt); return true;
      case 'crate': { const it = this.items.find((q) => q.id === m.id); if (!mine || !r.alive || !ITEMS.includes(m.it) || !it || it.dead || Math.abs(it.s - r.ns) > 45) return false; it.dead = true; r.item = m.it; this.on('crate', r); return true; }
      case 'use': {
        if (!mine || !r.alive || r.done || !ITEMS.includes(m.it) || (this.host && r.item !== m.it) || (!this.host && m.it === 'swap')) return false; const max = RIVAL[m.it], to = (max && this.racers.find((q) => q.i === m.w && q !== r && q.alive && !q.done && Math.abs(q.s - r.s) < max + 15)) || null;
        if (this.host && (m.it === 'swap' ? !to || !this.swap(r, to) : max && !to)) { this.tell({ e: 'back', r: r.i, it: m.it }); return false; } if (m.it === 'swap') return false; r.item = null; this.apply(r, m.it, to); return true;
      }
      case 'back': if (boss && r && r.local && RIVAL[m.it] && r.alive && !r.done) { r.item ||= m.it; this.on('nouse', { r, it: m.it }); } return false;
      case 'swap': {
        const to = this.racers.find((q) => q.i === m.w), fine = (q) => Array.isArray(q) && q.length === 6 && num(q[0], -10, Math.min(this.finish, this.reach(this.t + 1))) && int(q[1], 0, 2) && num(q[2], -1, 9) && num(q[3], -40, 14) && int(q[4], 0, 1) && num(q[5], 0, 100); if (!boss || !r || !to || r === to) return false;
        if (m.x === 1) { r.item = null; to.shield = 1; this.parry(to); this.on('use', { r, it: 'swap', to }); } else if (fine(m.A) && fine(m.B) && num(m.t, 0, 1e5)) { r.item = null; this.trade(r, to, m.A, m.B, clamp(this.t - m.t, 0, 0.4)); } return false;
      }
      case 'sab': if (this.host && from !== null && this.saboteur.i === from && has(COST, m.ty) && int(m.l, 0, 2)) this.command(m.ty, m.l, this.racers.find((q) => q.i === m.w)); return false;
      case 'trap': { if (!boss || this.saboteur.none || this.traps.length > 20 || !has(TRAPS, m.ty) || !int(m.id, TRAP_ID, TRAP_ID * 2) || !int(m.l, 0, 2) || !num(m.s, 0, this.reach(this.t + 1) + 150) || !num(m.b, 0, 1e5) || this.traps.some((p) => p.id === m.id)) return false; this.course.grow(m.s + 60); const w = m.ty === 'decouple' ? this.wagons.find((q) => q.id === m.w && q.lane === m.l) : null; if (m.ty === 'decouple' && !w) return false; this.cool[m.ty] = TRAPS[m.ty].cool; this.spring({ id: m.id, type: m.ty, lane: m.l, s: w ? w.s : m.s, len: w ? w.len : TRAPS[m.ty].len, wagon: w ? w.id : 0, born: m.b }); return false; }
      case 'ai': if (boss) this.takeover(); return false;
      case 'over': { if (!boss || !Array.isArray(m.o) || !['runners', 'saboteur'].includes(m.w)) return false; m.o.slice(0, 6).forEach((a, k) => { const q = Array.isArray(a) && this.racers.find((x) => x.i === a[0]); if (!q) return; q.rank = k + 1; if (num(a[2], -50, 1e6) && !q.local) q.s = q.ns = a[2]; if (num(a[1], 0, 1e5) && !q.done) { q.done = q.alive = true; q.doneAt = a[1]; } }); if (int(m.f, 0, 9999)) this.falls = m.f; this.end(m.w); return false; }
    }
    return false;
  }
}
