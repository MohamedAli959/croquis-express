// Règles du jeu, sans affichage : course, obstacles, armes, adversaires.
import { LENGTH, NEED } from './world.js';
import { rnd, pick, clamp, damp } from './kit.js';

// Même graine sur tous les téléphones = même parcours.
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const LANES = [-3, 0, 3], ROUND = 22;
export const ITEMS = { gun: 'Mitrailleuse', rocket: 'Roquette', mine: 'Mine', shield: 'Bouclier', turbo: 'Turbo' };
export const CAST = [
  { name: 'Toi', color: '#ff5a1f', dark: '#7a2a12' }, { name: 'Viper', color: '#7ac943', dark: '#2f4a1e' }, { name: 'Fantôme', color: '#d9dde2', dark: '#50545c' },
  { name: 'Taureau', color: '#e0293a', dark: '#5a1219' }, { name: 'Nova', color: '#2fa8ff', dark: '#153f66' }, { name: 'Cobra', color: '#b45cff', dark: '#45206b' },
];
const JUMP = 9.8, GRAV = 27, SLIDE = 0.68;

export class Game {
  // on(event, données) : prévient l'affichage et le son
  // tell(message) : à transmettre aux autres téléphones
  constructor(on) { this.on = on; this.tell = () => {}; this.reset(); }
  // roster : [{ name, c (couleur), bot, local }] ; host : décide des éliminations
  reset({ seed = (Math.random() * 2 ** 31) | 0, roster = CAST.slice(0, 5).map((c, i) => ({ name: c.name, c: i, bot: i > 0, local: true })), me = 0, host = true, multi = false } = {}) {
    this.rand = seeded(seed); this.host = host; this.multi = multi; this.rid = 0;
    this.t = 0; this.v = 18; this.round = ROUND; this.over = false; this.rows = []; this.items = []; this.coins = []; this.shots = []; this.id = 0; this.nextRow = 48; this.kind = 0;
    this.racers = roster.map((q, i) => ({ ...CAST[q.c], ...q, i, me: i === me, human: !q.bot, lane: [1, 0, 2, 0, 2, 1][i], x: 0, tx: 0, y: 0, vy: 0, s: [0, 1.4, 1.4, -1.4, -1.4, 2.8][i], ns: 0, mul: 1, slide: 0, stun: 0, safe: 0, shield: 0, turbo: 0, item: null, fire: 0, cd: 0, coins: 0, kills: 0, alive: true, skill: [1, 0.93, 0.9, 0.86, 0.95, 0.9][i], wait: 0, wob: rnd(6) }));
    this.racers.forEach((r) => { r.x = r.tx = LANES[r.lane]; r.ns = r.s; }); this.me = this.racers[me]; this.spawn();
  }
  get alive() { return this.racers.filter((r) => r.alive); }
  get order() { return this.alive.sort((a, b) => b.s - a.s); }
  spawn() {
    const rnd01 = this.rand, pick = (a) => a[Math.floor(rnd01() * a.length)];
    const front = Math.max(...this.racers.map((r) => (r.alive ? r.s : 0)));
    while (this.nextRow < front + 175) {
      const s = this.nextRow, easy = s < 160, cells = [null, null, null], lanes = [0, 1, 2].map((l) => [rnd01(), l]).sort((a, b) => a[0] - b[0]).map((a) => a[1]);
      let dodge = 0; const n = easy ? pick([1, 2]) : pick([1, 2, 2, 3, 3]);
      for (const l of lanes.slice(0, n)) { let t = pick(['barrier', 'tires', 'beam', 'bus', 'box', 'beam', 'barrier']); if (NEED[t] === 'dodge' && ++dodge > 2) t = pick(['barrier', 'beam']); cells[l] = t; }
      const row = { id: ++this.rid, s, cells, gone: [false, false, false] }; this.rows.push(row);
      const len = Math.max(0, ...cells.map((c) => (c ? LENGTH[c] : 0))), gap = Math.max(17, (18 + Math.min(14, s / 26 * 0.16)) * 1.02), mid = s + len + (gap - len) * 0.5 + 1;
      if (++this.kind % 4 === 0) for (const l of [0, 1, 2]) this.items.push({ id: 'c' + s.toFixed(1) + l, type: 'crate', lane: l, x: LANES[l], s: mid + 2, y: 0.95 });
      else { const l = pick([0, 1, 2]), c = cells[l]; if (!c || NEED[c] === 'jump') for (let i = -3; i <= 3; i++) { const d = i * 1.5; this.coins.push({ x: LANES[l], s: s + 0.35 + d, y: c ? 0.8 + Math.max(0, 1.5 - d * d * 0.085) : 0.8 }); } }
      this.nextRow += len * 0.55 + gap;
    }
    const back = Math.min(...this.alive.map((r) => r.s)) - 30;
    this.rows = this.rows.filter((r) => r.s > back); this.items = this.items.filter((r) => r.s > back && !r.dead); this.coins = this.coins.filter((c) => c.s > back && !c.dead);
  }
  /* ----- Actions ----- */
  move(r, d) { if (!r.alive || r.stun > 0.55) return; const l = clamp(r.lane + d, 0, 2); if (l !== r.lane) { r.from = r.lane; r.lane = l; r.tx = LANES[l]; this.on('lane', r); } }
  jump(r) { if (r.alive && r.y <= 0.02) { r.vy = JUMP; r.y = 0.03; r.slide = 0; this.on('jump', r); } }
  duck(r) { if (!r.alive) return; if (r.y > 0.1) { r.vy = -16; r.slideNext = true; } else if (r.slide <= 0) { r.slide = SLIDE; this.on('slide', r); } }
  ahead(r, max, wide = 1.6) { return this.alive.filter((o) => o !== r && o.s > r.s + 1 && o.s - r.s < max && Math.abs(o.x - r.x) < wide).sort((a, b) => a.s - b.s)[0]; }
  use(r) {
    const it = r.item; if (!it || !r.alive || r.stun > 0) return; r.item = null; const id = r.i + '-' + ++this.id; this.launch(r, it, id, r.x, r.s); this.tell({ e: 'use', r: r.i, it, id, x: r.x, s: r.s });
  }
  launch(r, it, id, x, s) {
    this.on('use', { r, it });
    if (it === 'gun') { r.fire = 1.25; r.cd = 0; r.burst = 0; }
    if (it === 'shield') r.shield = 6; if (it === 'turbo') r.turbo = 2.3;
    if (it === 'mine') this.items.push({ id, type: 'mine', own: r, x, s: s - 1.6, y: 0, arm: 0.25 });
    if (it === 'rocket') this.shots.push({ id, own: r, x, y: 1.25, s: s + 1.4, v: this.v + 38, to: this.ahead(r, 95, 9), life: 2.2 });
  }
  hurt(r, stun, mul, by, how) {
    if (!r.alive || r.safe > 0) return false;
    if (r.shield > 0) { r.shield = 0; r.safe = 0.5; this.on('block', r); this.tell({ e: 'block', r: r.i }); return false; }
    r.stun = stun; r.mul = mul; r.safe = stun + 0.7; r.turbo = 0; r.fire = 0; r.slide = 0; this.on('hurt', { r, by, how }); this.tell({ e: 'hurt', r: r.i, b: by ? by.i : -1, h: how, st: stun }); return true;
  }
  /* ----- Boucle ----- */
  step(dt) {
    if (this.over) return; this.t += dt; this.v = 18 + Math.min(14, this.t * 0.16); this.round = Math.max(0, this.round - dt); const hum = this.alive.filter((r) => r.human), ref = hum.length ? hum.reduce((a, r) => a + r.s, 0) / hum.length : this.me.s;
    for (const r of this.alive) {
      if (r.local && (r.bot || this.auto)) this.think(r, dt);
      for (const k of ['slide', 'stun', 'safe', 'shield', 'turbo', 'fire', 'cd', 'wait']) r[k] = Math.max(0, r[k] - dt);
      const lead = this.order[0], band = r.human ? clamp((lead.s - r.s - 12) * 0.0018, 0, 0.06) : clamp((ref - r.s) * 0.0032, -0.07, 0.08) + Math.sin(this.t * 0.35 + r.wob) * 0.025 + (r.skill - 0.92) * 0.25;
      const target = (r.stun > 0 ? 0.5 : 1 + band) * (r.turbo > 0 ? 1.38 : 1); r.mul = damp(r.mul, target, r.stun > 0 ? 3 : 4.5, dt);
      if (!r.local) { // coureur d'un autre téléphone : on prolonge sa dernière position connue
        r.ns += this.v * r.mul * dt; r.s = Math.abs(r.ns - r.s) > 15 ? r.ns : damp(r.s + this.v * r.mul * dt, r.ns, 9, dt); r.x = damp(r.x, r.tx, 13, dt);
        if (r.y > 0 || r.vy > 0) { r.vy -= GRAV * dt; r.y = Math.max(0, r.y + r.vy * dt); if (!r.y) r.vy = 0; } if (r.fire > 0 && r.cd <= 0) this.shoot(r); continue;
      }
      const old = r.s; r.s += this.v * r.mul * dt; r.x = damp(r.x, r.tx, 13, dt);
      if (r.y > 0 || r.vy > 0) { r.vy -= GRAV * dt; r.y += r.vy * dt; if (r.y <= 0) { r.y = 0; r.vy = 0; this.on('land', r); if (r.slideNext) { r.slideNext = false; this.duck(r); } } }
      this.collide(r, old); this.collect(r, old);
      if (r.fire > 0 && r.cd <= 0) this.shoot(r);
    }
    this.flyRockets(dt); for (const m of this.items) if (m.arm > 0) m.arm -= dt;
    if (this.round <= 0 && this.host) { this.round = ROUND; this.strike(this.order.at(-1)); }
    this.spawn();
  }
  collide(r, old) {
    for (const w of this.rows) {
      if (w.s > r.s + 0.4 || w.s + 9 < old) continue;
      for (let l = 0; l < 3; l++) {
        const c = w.cells[l]; if (!c || w.gone[l] || Math.abs(r.x - LANES[l]) > (NEED[c] === 'dodge' ? 1.55 : 1.45)) continue;
        const L = LENGTH[c]; if (r.s < w.s - 0.3 || old > w.s + L) continue;
        const need = NEED[c]; if (need === 'jump' && r.y > 0.72) continue; if (need === 'slide' && r.slide > 0 && r.y < 0.3) continue;
        if (need !== 'dodge') { if (r.hit === w.id) continue; r.hit = w.id; if (this.hurt(r, 0.75, 0.42, null, 'obstacle')) this.on('smash', { r, c }); continue; }
        // Bus et conteneurs sont solides : on est repoussé vers une voie libre.
        const side = old > w.s + 0.5; let go = side && r.from !== undefined && r.from !== l ? r.from : [l - 1, l + 1].filter((k) => k >= 0 && k < 3).sort((a, b) => (NEED[w.cells[a]] === 'dodge' && !w.gone[a]) - (NEED[w.cells[b]] === 'dodge' && !w.gone[b]))[0];
        if (r.hit !== w.id || !side) { if (r.hit !== w.id && this.hurt(r, side ? 0.5 : 0.95, side ? 0.6 : 0.2, null, 'obstacle')) this.on('smash', { r, c }); r.hit = w.id; }
        if (!side) r.s = Math.min(r.s, w.s - 0.3); r.lane = go; r.from = undefined; r.tx = LANES[go]; r.x = damp(r.x, r.tx, 24, 1 / 60);
      }
    }
  }
  collect(r, old) {
    for (const it of this.items) {
      if (it.dead || it.s < old - 0.8 || it.s > r.s + 0.6 || Math.abs(it.x - r.x) > 1.3) continue;
      if (it.type === 'crate') { if (r.y > 1.6) continue; if (!r.me || !r.item) { const last = this.order.at(-1) === r, first = this.order[0] === r; r.item = pick(first ? ['mine', 'mine', 'shield', 'gun'] : last ? ['rocket', 'turbo', 'turbo', 'gun', 'rocket'] : ['gun', 'rocket', 'mine', 'shield', 'turbo', 'gun']); r.wait = rnd(0.8, 3); this.on('crate', r); this.tell({ e: 'crate', id: it.id }); it.dead = true; } }
      else if (it.type === 'mine' && it.arm <= 0 && r.y < 0.7) { it.dead = true; this.tell({ e: 'mine', id: it.id }); this.on('boom', { x: it.x, y: 0.4, s: it.s, p: 0.9 }); this.hurt(r, 1.15, 0.2, it.own, 'mine'); }
    }
    if (r.me) for (const c of this.coins) if (!c.dead && c.s > old - 0.6 && c.s < r.s + 0.6 && Math.abs(c.x - r.x) < 1.2 && Math.abs(c.y - r.y - 0.8) < 1.1) { c.dead = true; r.coins++; this.on('coin', c); if (r.coins % 30 === 0) { r.turbo = 2.3; this.on('use', { r, it: 'turbo', free: true }); } }
  }
  shoot(r) {
    r.cd = 0.075; const o = this.ahead(r, 60, 3.4), len = o ? o.s - r.s : 45, hit = o && Math.random() < 0.62; this.on('shot', { r, o: hit ? o : null, len, dx: o ? o.x - r.x : 0 });
    if (hit && r.local) { if (o.safe > 0) return; if (o.shield <= 0) o.mul *= 0.955; if ((r.burst = (r.burst || 0) + 1) >= 7) { r.burst = 0; if (o.local) this.hurt(o, 0.7, 0.45, r, 'gun'); else this.tell({ e: 'hit', r: o.i, b: r.i }); } }
  }
  flyRockets(dt) {
    for (const k of this.shots) {
      const old = k.s; k.s += k.v * dt; k.life -= dt; if (k.to?.alive) { k.x = damp(k.x, k.to.x, 5, dt); k.y = damp(k.y, 1 + k.to.y, 5, dt); k.v = Math.max(k.v, this.v * k.to.mul + 32); }
      const h = this.alive.find((o) => o !== k.own && o.s > old - 0.8 && o.s < k.s + 0.6 && Math.abs(o.x - k.x) < 1.3);
      if (h) { k.dead = true; this.on('boom', { x: h.x, y: 1, s: h.s, p: 1 }); if (h.local) this.hurt(h, 1.3, 0.15, k.own, 'rocket'); continue; }
      // Sans cible, la roquette ouvre un passage dans les obstacles.
      if (!k.to?.alive && k.own.local) for (const w of this.rows) if (w.s > old && w.s <= k.s) for (let l = 0; l < 3; l++) if (w.cells[l] && !w.gone[l] && Math.abs(LANES[l] - k.x) < 1.4) { w.gone[l] = true; k.dead = true; this.tell({ e: 'gone', w: w.id, l, id: k.id }); this.on('boom', { x: LANES[l], y: 1, s: w.s, p: 1.1 }); }
      if (k.life <= 0 && !k.dead) { k.dead = true; this.on('boom', { x: k.x, y: k.y, s: k.s, p: 0.6 }); }
    }
    this.shots = this.shots.filter((k) => !k.dead);
  }
  strike(r) {
    if (!r?.alive || this.over) return; this.out(r, this.alive.length); this.tell({ e: 'out', r: r.i, n: r.rank }); const left = this.alive;
    if ((!this.multi && r.me) || left.length === 1 || !left.some((q) => q.human)) { this.order.forEach((q, i) => (q.rank = i + 1)); this.tell({ e: 'over', n: this.racers.map((q) => q.rank) }); this.end(); }
  }
  out(r, rank) { r.rank = rank; r.alive = false; this.on('out', r); }
  end() { this.over = true; this.on('end', { rank: this.me.rank }); }
  /* ----- Réseau ----- */
  pack(all) { const f = (n) => Math.round(n * 100) / 100; return { k: 's', t: f(this.t), q: f(this.round), r: this.alive.filter((r) => all || r.local).map((r) => [r.i, f(r.local ? r.s : r.ns), r.lane, f(r.y), f(r.vy), f(r.slide), f(r.stun), f(r.mul), f(r.shield), f(r.turbo), f(r.safe)]) }; }
  unpack(m, from) { // from : indices acceptés (null = tous)
    const age = clamp(this.t - m.t, 0, 0.4);
    for (const a of m.r) { const r = this.racers[a[0]]; if (!r || r.local || !r.alive || (from !== null && from !== r.i) || a.length !== 11 || !a.every(Number.isFinite) || !(a[2] in LANES)) continue; r.lane = a[2]; r.tx = LANES[a[2]]; [r.y, r.vy, r.slide, r.stun, r.mul, r.shield, r.turbo, r.safe] = a.slice(3); r.ns = a[1] + age * this.v * r.mul; }
  }
  hear(m, from) { // événement d'un autre téléphone
    const r = this.racers[m.r], by = this.racers[m.b], mine = from === null || m.r === from;
    if (m.e === 'use' && r && !r.local && r.alive && mine && ITEMS[m.it] && Number.isFinite(m.x + m.s)) this.launch(r, m.it, m.id, m.x, m.s);
    if (m.e === 'hurt' && r && !r.local && mine) { r.stun = clamp(+m.st || 0, 0, 1.5); r.fire = 0; this.on('hurt', { r, by, how: m.h }); }
    if (m.e === 'block' && r && !r.local && mine) { r.shield = 0; this.on('block', r); }
    if (m.e === 'hit' && r?.local && by) this.hurt(r, 0.7, 0.45, by, 'gun');
    if (m.e === 'crate' || m.e === 'mine') { const i = this.items.find((q) => q.id === m.id); if (i && !i.dead) { i.dead = true; if (m.e === 'mine') this.on('boom', { x: i.x, y: 0.4, s: i.s, p: 0.9 }); } }
    if (m.e === 'gone') { const w = this.rows.find((q) => q.id === m.w), k = this.shots.find((q) => q.id === m.id); if (k) k.dead = true; if (w && m.l in LANES && !w.gone[m.l]) { w.gone[m.l] = true; this.on('boom', { x: LANES[m.l], y: 1, s: w.s, p: 1.1 }); } }
    if (from !== null) return; // la suite ne vient que de l'hôte
    if (m.e === 'out' && r?.alive) this.out(r, m.n);
    if (m.e === 'over') { this.racers.forEach((q, i) => (q.rank = m.n[i])); this.end(); }
  }
  think(r, dt) {
    if (r.stun > 0) return; const w = this.rows.filter((q) => q.s > r.s + 0.4).sort((a, b) => a.s - b.s)[0], busy = this.rows.some((q) => r.s > q.s - 1 && r.s < q.s + 9 && [0, 1, 2].some((l) => NEED[q.cells[l]] === 'dodge' && r.s < q.s + LENGTH[q.cells[l]] + 1));
    if (w && r.plan !== w.id && w.s - r.s < this.v * 0.75 && !busy) {
      r.plan = w.id; r.good = Math.random() < r.skill; const ok = [0, 1, 2].filter((l) => NEED[w.cells[l]] !== 'dodge' || w.gone[l]).sort((a, b) => Math.abs(a - r.lane) - Math.abs(b - r.lane) + rnd(-0.9, 0.9));
      if (r.good && ok.length) { const to = ok[0]; if (to !== r.lane) { this.move(r, Math.sign(to - r.lane)); if (Math.abs(to - r.lane) > 0) this.move(r, Math.sign(to - r.lane)); } }
    }
    if (w && r.good) { const c = w.gone[r.lane] ? null : w.cells[r.lane], d = w.s - r.s, v = this.v * r.mul; if (NEED[c] === 'jump' && d < v * 0.24) this.jump(r); if (NEED[c] === 'slide' && d < v * 0.2) this.duck(r); }
    if (r.item && r.wait <= 0) { const k = r.item; if (k === 'gun' ? this.ahead(r, 50, 3.4) : k === 'rocket' ? this.ahead(r, 80, 9) : true) this.use(r); }
  }
}
