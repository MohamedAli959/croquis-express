// The course: seeded generator, road traffic and the "is there a way through?" planner. No display code.
export const LANES = [-3.6, 0, 3.6], ROOF = 3.8, FINISH = 10000, STEP_UP = 0.5;
// Cities: a new one every 2 km; the first one depends on the seed. u = metres into the city.
export const CITY = 2000, CITIES = ['port', 'medina', 'neon', 'nord'];
export const cityAt = (s, seed = 0) => { const n = Math.min(FINISH / CITY - 1, Math.max(0, Math.floor(s / CITY))); return { n, kind: CITIES[(((n + seed) % 4) + 4) % 4], u: Math.min(CITY, Math.max(0, s - n * CITY)) }; };
// What one runs on, one kind per km: trams first in every city, then its own kind. A roof section keeps the kind of its start.
export const STAGE = 1000, KINDS = ['tram', 'bus', 'train', 'boat'];
export const stageAt = (s, seed = 0) => { const i = Math.min(FINISH / STAGE - 1, Math.max(0, Math.floor(s / STAGE))), k = cityAt(s, seed).kind; return { kind: i % 2 === 0 ? 'tram' : k === 'port' ? 'boat' : k === 'medina' ? 'bus' : k === 'neon' ? 'train' : seed % 2 === 0 ? 'boat' : 'train', i, u: Math.min(STAGE, Math.max(0, s - i * STAGE)) }; };
// Time of day: its own 3000 m cycle. hourAt = u of the light curve, dark for u = 1050..1850, that is s mod 3000 in 1350..2700.
export const hourAt = (s) => { const x = ((s % 3000) + 3000) % 3000; return x < 1200 ? x * 0.75 : x < 1350 ? 900 + (x - 1200) : x < 2700 ? 1050 + (x - 1350) * 800 / 1350 : 1850 + (x - 2700) * 0.5; };
// 0..1, how dark: at night runners are a little faster and cars 35 % faster.
export const darkAt = (s) => { const u = hourAt(s); return s < 0 ? 0 : Math.min(1, Math.max(0, Math.min((u - 1000) / 100, (1900 - u) / 100))); };
export const paceAt = (s) => 1 + 0.08 * darkAt(s);
// Runner colours: 0-7 free, 8-11 to unlock. orange green white red blue purple yellow pink turquoise black gold lime
export const COLORS = ['#f47a1f', '#22b050', '#eceef0', '#e02424', '#2f62ee', '#9a3fdc', '#f6c915', '#ff5fa8', '#12c2c2', '#23262b', '#d9a521', '#b6ff2e'], FREE_COLORS = 8, PEOPLE = 6;
export const WIRE = 6.35, HANG = 4.35; // overhead cable; height of the feet of a runner hanging from it
export const JUMP = 9.8, GRAV = 27, SLIDE = 0.68, V0 = 14, V1 = 23.5, RAMP_T = 90;
export const WAGON = { coach: 20, box: 14, container: 14, tank: 14, loco: 16, rampdown: 12, rampup: 12 };
// need: what the runner must do; h: height to clear above the local ground
export const OBSTACLE = {
  vent: { need: 'jump', len: 1.2, h: 0.6 }, hvac: { need: 'jump', len: 2.2, h: 0.85 }, pantograph: { need: 'jump', len: 2, h: 0.65 },
  beam: { need: 'slide', len: 0.6, h: 9 }, cratewall: { need: 'dodge', len: 2.6, h: 2.4 }, cone: { need: 'jump', len: 0.5, h: 0.6 }, barrierarm: { need: 'slide', len: 0.3, h: 1.4 },
};
export const CARS = { sedan: { len: 4.6, wid: 1.85, h: 1.4 }, suv: { len: 4.8, wid: 1.95, h: 1.7 }, hatch: { len: 4.1, wid: 1.8, h: 1.45 }, van: { len: 5.6, wid: 2.1, h: 2.2 }, taxi: { len: 4.6, wid: 1.85, h: 1.45 }, truck: { len: 7.8, wid: 2.4, h: 3.2 } };
export const COUPLING = 0.8, VIEW = 190, ROAD_VIEW = 48; // cars exist while |x| <= ROAD_VIEW
export const speedAt = (t) => V0 + (V1 - V0) * Math.min(1, Math.max(0, t) / RAMP_T);
export const speedNear = (s) => Math.min(V1, Math.sqrt(V0 * V0 + 2 * ((V1 - V0) / RAMP_T) * Math.max(0, s))) * paceAt(s); // usual speed at that distance
export const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hardness = (s) => Math.min(1, Math.max(0, (s - 600) / 9000));
const BODY = 0.3; // half width of a runner against cars
const BLOCK = 1000, CELLS = 110;
const FREE = 0, WALL = -1; // other cell values: number of the jump / slide to perform there

export class Course {
  constructor(seed, finish = Infinity) {
    this.rnd = seeded(seed); this.seed = seed; this.finish = finish; this.id = 0;
    this.wagons = []; this.obstacles = []; this.crossings = []; this.coins = []; this.items = [];
    this.cables = []; this.cableAt = 215; // {id, lane, s, len, y}: a handle to grab in that lane; the wires themselves hang over all three
    this.lanes = [[], [], []]; // the same wagons, per lane, sorted by s
    this.sections = []; // roof sections {s, end, a:[first wagon start per lane], b:[last wagon end per lane]}
    this.todo = []; this.next = -44; this.count = 0; this.closed = false; this.ramps = 7; this.crate = 2;
    this.st = [0, 1, 2].map(() => new Int32Array(CELLS)); this.hs = [0, 1, 2].map(() => new Float32Array(CELLS)); this.val = [0, 1, 2].map(() => new Float64Array(CELLS + 1)); this.go = [0, 0, 0];
  }
  /* ----- Shape of the ground ----- */
  wagonAt(lane, s) {
    const a = this.lanes[lane]; if (!a) return null;
    for (let i = 0; i < a.length; i++) { const w = a[i]; if (s < w.s) return null; if (s < w.s + w.len + w.link) return w.gone ? null : w; }
    return null;
  }
  heightAt(lane, s) {
    const w = this.wagonAt(lane, s); if (!w) return 0;
    if (w.type === 'rampup') return ROOF * Math.min(1, (s - w.s) / w.len);
    if (w.type === 'rampdown') return ROOF * Math.max(0, 1 - (s - w.s) / w.len);
    return ROOF;
  }
  inHole(lane, s) { for (const q of this.sections) if (s > q.a[lane] && s < q.b[lane]) return !this.wagonAt(lane, s); return false; }
  /* Whole stretch s..end inside one roof section, on the flat part, with `before` metres left before the way down? */
  onRoof(s, end, before = 0) { for (const q of this.sections) if (s >= q.s + 14 && end <= q.end - 12 - before) return true; return false; }
  cut(w, by = 0) { // the wagon is gone for good
    w.gone = true; const a = this.lanes[w.lane], i = a.indexOf(w); if (i > 0 && a[i - 1].link) a[i - 1].link = 0; if (a[i + 1]) a[i + 1].after = by;
  }
  /* ----- Traffic: pure function of the shared time ----- */
  carsAt(c, t) { // the returned array and its cars are reused by the next call for the same crossing
    const out = c.out; let n = 0;
    c.roads.forEach((r, ri) => {
      const u = r.stop ? -r.phase : r.speed * t + r.phase, k0 = r.stop ? 0 : Math.ceil((u - ROAD_VIEW) / r.gap), k1 = Math.floor((u + ROAD_VIEW) / r.gap), m = r.kinds.length;
      for (let k = k0; k <= k1; k++) {
        const kind = r.kinds[((k % m) + m) % m]; if (!kind) continue;
        const q = (c.pool[n] ||= {}), d = CARS[kind]; q.key = (c.id * 8 + ri) * 1e5 + (((k % 1e5) + 1e5) % 1e5); q.kind = kind; q.x = r.dir * (u - k * r.gap); q.s = r.s; q.dir = r.dir; q.len = d.len; q.wid = d.wid; q.hei = d.h; q.speed = r.stop ? 0 : r.speed; out[n++] = q;
      }
    });
    out.length = n; return out;
  }
  /* Would a runner in `lane` crossing this road around time t meet a car? `margin` in metres. */
  busy(r, t, v, lane, margin, worst) {
    const u = r.stop ? -r.phase : r.speed * t + r.phase, x = LANES[lane] * r.dir, m = r.kinds.length, k = Math.round((u - x) / r.gap); // nearest car
    for (let j = k - 1; j <= k + 1; j++) {
      if (r.stop && j < 0) continue; const kind = r.kinds[((j % m) + m) % m]; if (!kind && (!worst || r.stop)) continue;
      const d = CARS[worst && !r.stop ? r.big : kind], half = d.len / 2 + BODY + margin + (r.stop ? 0 : (r.speed * (d.wid + 0.6)) / (2 * v));
      if (Math.abs(u - j * r.gap - x) < half) return true;
    }
    return false;
  }
  /* Bit mask of lanes from which the remaining roads can all be crossed, arriving at road i0 at time t. */
  crossMask(c, i0, t, v, margin, worst, exits = 7) {
    let ok = exits; const n = c.roads.length;
    for (let i = n - 1; i >= i0; i--) {
      const r = c.roads[i], ti = t + (r.s - c.roads[i0].s) / v; let here = 0, reach = ok;
      if (i < n - 1) { const dt = (c.roads[i + 1].s - r.s) / v; if (dt > 0.22) reach |= (ok << 1) | (ok >> 1); if (dt > 0.42) reach = ok ? 7 : 0; }
      for (let l = 0; l < 3; l++) if (reach & (1 << l) && !this.busy(r, ti, v, l, margin, worst)) here |= 1 << l;
      ok = here;
    }
    return ok;
  }
  /* ----- Planner: 1 m cells, 3 lanes ----- */
  // Fills the grid from s on. extra: traps; skip(id): hazards to ignore (a bot's mistake).
  fill(s, n, v, extra, skip) {
    const { st, hs } = this; n = Math.min(n, CELLS); let act = 0;
    const mark = (l, a, b, x) => { const c = st[l], i1 = Math.min(n - 1, Math.floor(b - s)); for (let i = Math.max(0, Math.floor(a - s)); i <= i1; i++) c[i] = x === WALL || (c[i] !== FREE && c[i] !== x) ? WALL : x; };
    const jump = (l, a, b) => mark(l, a - 0.27 * v, b + 0.4 * v, ++act), slide = (l, a, b) => mark(l, a - 0.16 * v, b + 0.22 * v, ++act);
    for (let l = 0; l < 3; l++) {
      st[l].fill(FREE); hs[l].fill(0); let last = null;
      for (const w of this.lanes[l]) {
        if (w.gone) continue; const e = w.s + w.len + w.link; if (e < s - 12) { last = w; continue; } if (w.s > s + n) { if (last && last.type !== 'rampdown' && w.type !== 'rampup') this.gapMark(mark, jump, l, last, w, skip); break; }
        for (let i = Math.max(0, Math.floor(w.s - s)); i < n && s + i < e; i++) { const d = Math.max(0, s + i - w.s) / w.len; hs[l][i] = w.type === 'rampup' ? ROOF * Math.min(1, d) : w.type === 'rampdown' ? ROOF * Math.max(0, 1 - d) : ROOF; }
        if (last && last.type !== 'rampdown' && w.type !== 'rampup') this.gapMark(mark, jump, l, last, w, skip, hs, s, n);
        last = w;
      }
    }
    for (const o of this.obstacles) if (!o.gone && o.s < s + n + 12 && o.s + o.len > s - 16 && !(skip && skip(o.id))) { if (o.need === 'jump') jump(o.lane, o.s, o.s + o.len); else if (o.need === 'slide') slide(o.lane, o.s, o.s + o.len); else mark(o.lane, o.s - 1, o.s + o.len + 0.5, WALL); }
    if (extra) for (const p of extra) if (p.s < s + n + 12 && p.s + p.len > s - 16 && !(skip && skip(p.id))) { if (p.type === 'barricade' || p.type === 'oil') jump(p.lane, p.s, p.s + p.len); else if (p.type === 'arc' || p.type === 'decouple') mark(p.lane, p.s - 1.5, p.s + p.len + 1, WALL); }
    return n;
  }
  gapMark(mark, jump, l, a, b, skip, hs, s, n) {
    const from = a.s + a.len + a.link, d = b.s - from; if (d < 0.3) return;
    if (hs) for (let i = Math.max(0, Math.floor(from - s)); i < n && s + i < b.s; i++) hs[l][i] = ROOF;
    if (skip && skip(b.after || b.id)) return; if (d <= 9) jump(l, from, b.s); else mark(l, from - 1, b.s, WALL);
  }
  // Cheapest way through the filled grid; val[l][i] >= BLOCK means "no way from there". go[l] = -1|0|1 : first move.
  solve(n, v, bonus) {
    const { st, hs, val, go } = this, k = Math.max(2, Math.ceil(0.17 * v));
    for (let l = 0; l < 3; l++) val[l][n] = bonus ? bonus[l] : 0;
    for (let i = n - 1; i >= 0; i--) for (let l = 0; l < 3; l++) {
      if (st[l][i] === WALL) { val[l][i] = BLOCK * 2 - i; continue; }
      const up = i + 1 < n && hs[l][i + 1] - hs[l][i] > STEP_UP; let best = up ? BLOCK * 2 - i : val[l][i + 1] + (st[l][i] > 0 && (i === 0 || st[l][i - 1] !== st[l][i]) ? 0.6 : 0), dir = 0;
      if (st[l][i] === FREE) for (let d = -1; d <= 1; d += 2) {
        const o = l + d; if (o < 0 || o > 2) continue; let ok = true;
        for (let j = i; j <= i + k && j < n; j++) if (st[o][j] !== FREE || hs[o][j] - hs[l][j] > STEP_UP - 0.1 || (j < i + k / 2 && st[l][j] !== FREE)) { ok = false; break; }
        if (ok) { const c = val[o][Math.min(n, i + k)] + 0.5 + i * 0.004; if (c < best - 1e-9) { best = c; dir = d; } }
      }
      val[l][i] = best; if (i === 0) go[l] = dir;
    }
  }
  /* From every lane where one can stand at `from`, is there a way to `to`? At slow, usual and fast speed.
     Also refuses dead ends: a lane that looks fine but was already lost more than 0.9 s before the obstacle. */
  passable(from, to, extra, v = speedNear(from)) {
    for (const k of [0.8, 1, 1.15]) for (let a = from; a < to; a += CELLS - 30) {
      const n = this.fill(a, Math.min(CELLS, Math.ceil(to - a) + 1), v * k, extra); this.solve(n, v * k); let any = false;
      for (let l = 0; l < 3; l++) if (this.st[l][0] === FREE) { any = true; if (this.val[l][0] >= BLOCK) return false; }
      if (!any && a === from) return false;
      for (let l = 0; l < 3; l++) for (let i = n - 1, end = n; i >= 0; i--) { if (this.st[l][i] === WALL) end = i; else if (this.val[l][i] >= BLOCK && end - i > 0.9 * v * k) return false; }
    }
    return true;
  }
  /* ----- Generator ----- */
  grow(to) { while (this.advance(to)); }
  advance(to) { // one piece of work: wagons, then obstacles, then the next crossing (so that no frame pays for all)
    if (this.todo.length) { this.todo.shift()(); return true; } if (this.next >= to || this.closed) return false; this.section(); return true;
  }
  drop(back) { // forget what is behind, keeping the arrays themselves
    const cut = (a, end) => { let n = 0; for (let i = 0; i < a.length; i++) if (end(a[i]) > back) a[n++] = a[i]; if (n < a.length) a.length = n; }, e = (q) => q.s + (q.len || 0);
    cut(this.wagons, e); cut(this.obstacles, e); cut(this.cables, e); cut(this.crossings, e); cut(this.sections, (q) => q.end); for (const l of this.lanes) cut(l, e);
    cut(this.items, (q) => (q.dead ? -1e9 : q.s)); cut(this.coins, (q) => (q.dead ? -1e9 : q.s));
  }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  between(a, b) { return a + this.rnd() * (b - a); }
  section() {
    const s0 = this.next, first = this.count === 0, v = speedNear(s0 + 60), left = this.finish - 30 - s0, last = left <= 240, hard = hardness(s0);
    // Length of the body between two ramps, on the grid of real wagon lengths so that trains fit exactly.
    // The city gates (every 2 km) need roofs from 75 m before to 75 m after: sections and crossings are sized so that one falls right.
    const next = (Math.floor(s0 / CITY) + 1) * CITY, gate = next >= this.finish ? 1e9 : next - s0, size = (want, k) => { const N = Math.max(5, k ? Math.ceil(want / k) : Math.floor(want / this.between(15.6, 20))); return 14.8 * N + 2 * Math.min(3 * N - 3, Math.max(3, Math.round((want - 14.8 * N) / 2))); };
    const good = (len) => (gate <= 170 ? len >= gate + 75 && len < gate + 100 : gate - len - 46 >= 240 || (gate - len - 46 >= 77 && gate - len - 34 <= 168)); let T;
    if (last) T = left - 24.8; else for (let k = 0; k < 60; k++) { T = gate <= 170 ? size(gate + 78 - 24.8 + k, 19) : size(Math.max(first ? 150 : 100, Math.min(first ? 175 : k < 15 ? this.between(110, 188) : this.between(98, 225), left - 150)) - 24.8, k < 15 ? 0 : 18.5); if (good(T + 24.8)) break; }
    const s1 = s0 + T + 24.8, up = first ? 0 : this.ramps, drop = !last && s0 > 1500 && this.rnd() < 0.3 ? Math.floor(this.rnd() * 3) : -1; let lanes;
    for (let k = 0; k < 10; k++) {
      lanes = [0, 1, 2].map((l) => this.train(l, s0, T, first || !(up & (1 << l)), l === drop, last ? 1 : s0 < 1500 ? 0 : Math.floor(this.rnd() * (1.25 + 0.75 * hard)) * (k < 7), v));
      this.lanes.forEach((a, l) => a.push(...lanes[l])); if (this.passable(Math.max(s0 + (first ? 44 : 13), 0), s1 - 14, null, v)) break;
      if (k < 9) this.lanes.forEach((a, l) => (a.length -= lanes[l].length));
    }
    const kind = stageAt(Math.max(0, s0), this.seed).kind; for (const w of lanes.flat().sort((a, b) => a.s - b.s)) { w.id = ++this.id; w.kind = kind; this.wagons.push(w); }
    this.sections.push({ kind, s: s0, end: s1, a: lanes.map((a) => a[0].s), b: lanes.map((a) => a.at(-1).s + a.at(-1).len) });
    this.next = s1; this.count++; if (last) this.closed = true;
    this.todo.push(() => this.dress(s0, s1, v, hard, first), () => this.rig(s0, s1)); if (!last) this.todo.push(() => this.crossing(s1));
  }
  train(l, s0, T, flat, drop, holes, v) { // one lane: [ramp] wagons and holes [ramp]
    const room = T + (flat ? COUPLING + 12 : 0) + (drop ? COUPLING + 12 : 0), list = []; let gaps, n, b, c;
    // room = 14.8 n + 2 b + 6 c + holes : n wagons, b of them locos (16 m), c coaches (20 m), the others freight (14 m)
    for (let t = 0; t < 30; t++) {
      gaps = []; let total = room; for (let i = 0; i < holes; i++) { const h = this.between(4.5, 5); gaps.push(h); total -= h - COUPLING; }
      const lo = Math.ceil((total - 0.05) / 20.8), hi = Math.floor((total + 0.05) / 14.8); if (lo > hi) continue; n = t > 3 ? lo + (t % (hi - lo + 1)) : this.rnd() < 0.4 ? lo : this.rnd() < 0.7 ? hi : lo + Math.floor(this.rnd() * (hi - lo + 1));
      const k = Math.floor((total - 14.8 * n + 0.05) / 2); c = Math.min(n, Math.floor(k / 3)); b = k - 3 * c; if (b > n - c) b = n - c;
      const rest = total - 14.8 * n - 2 * b - 6 * c; for (let i = 0; i < holes; i++) gaps[i] += rest / holes; if (holes ? gaps.every((h) => h <= (t < 25 ? 6.2 : 7.2)) : rest < 0.1) break;
    }
    const freight = ['box', 'container', 'tank'], main = this.pick(freight), locos = b; let body = [];
    for (let i = 0; i < c; i++) body.push('coach'); const cargo = []; for (let i = 0; i < n - b - c; i++) cargo.push(this.rnd() < 0.6 ? main : this.pick(freight));
    body = this.rnd() < 0.5 ? [...body, ...cargo] : [...cargo, ...body]; if (locos > 0) body.unshift('loco'); if (locos > 1) body.push('loco'); for (let i = 2; i < locos; i++) body.splice(1 + Math.floor(this.rnd() * (body.length - 1)), 0, 'loco');
    const at = new Set(); for (let t = 0; at.size < holes && t < 60; t++) { const i = 1 + Math.floor(this.rnd() * (body.length - 1)); if (t > 40 || (i > 1 && i < body.length - 1 && !at.has(i - 1) && !at.has(i + 1))) at.add(i); }
    let s = s0; const add = (type, link) => { const w = { id: 0, type, lane: l, s, len: WAGON[type], link, gone: false, cut: 0 }; list.push(w); s += w.len + link; return w; };
    if (!flat) add('rampup', COUPLING); body.forEach((type, i) => { const hole = at.has(i + 1), end = i === body.length - 1; add(type, hole || (end && drop) ? 0 : COUPLING); if (hole) s += gaps.pop(); });
    if (!drop) add('rampdown', 0); return list;
  }
  put(type, lane, s, y) { const o = { id: ++this.id, type, lane, s, y, len: OBSTACLE[type].len, h: OBSTACLE[type].h, need: OBSTACLE[type].need, gone: false }; this.obstacles.push(o); return o; }
  dress(s0, s1, v, hard, first) { // rows of obstacles, coins and crates on a roof section
    const mine = []; let s = first ? 52 : s0 + 14 + v * 0.75; const end = s1 - 13 - v * 0.35;
    while (s < end) {
      const easy = s < 400, lanes = [0, 1, 2].map((l) => [this.rnd(), l]).sort((a, b) => a[0] - b[0]).map((a) => a[1]), n = easy ? 1 : hard > 0.45 && this.rnd() < 0.25 ? 3 : this.rnd() < 0.3 + hard * 0.4 ? 2 : 1, row = [null, null, null]; let dodge = 0;
      for (const l of lanes.slice(0, n)) {
        let type = this.pick(['vent', 'hvac', 'beam', 'cratewall', 'pantograph', 'beam', 'vent']); if (type === 'cratewall' && ++dodge > (hard < 0.7 ? 1 : 2)) type = this.pick(['vent', 'beam']);
        const at = this.fit(l, s, OBSTACLE[type].len, v); if (at !== null) { mine.push((row[l] = this.put(type, l, at, ROOF))); }
      }
      const gap = v * (easy ? 2.5 : 2.3 - 0.65 * hard), l = this.pick([0, 1, 2]), o = row[l];
      if (--this.crate <= 0 && s > 60) { this.crate = 3; const c = s + gap * 0.52; for (const k of lanes.slice(0, 2)) if (this.fit(k, c, 1, 0) !== null) this.items.push({ id: ++this.id, type: 'crate', lane: k, x: LANES[k], s: c, y: ROOF + 0.9, dead: false }); }
      else if (!o || o.need === 'jump') { const list = [], id = ++this.id; for (let i = -3; i <= 3; i++) { const d = i * 0.09 * v, c = (o ? o.s + o.len / 2 : s) + d; if (this.heightAt(l, c) >= ROOF || o) list.push({ id: ++this.id, x: LANES[l], lane: l, s: c, y: ROOF + 0.8 + (o ? Math.max(0, 1.6 - 13.5 * (i * 0.09) ** 2) : 0), dead: false, row: id, n: 0, zip: false }); } for (const c of list) { c.n = list.length; this.coins.push(c); } }
      s += gap;
    }
    // Leave only what can be passed from any lane, at any likely speed.
    const from = Math.max(s0 + 13, first ? 30 : 0); for (let k = 0; mine.length && !this.passable(from, s1 - 2, null, v) && k < 60; k++) {
      let bad = mine.length - 1; for (let i = 0; i < mine.length; i++) if (!this.passable(from, Math.min(s1 - 2, mine[i].s + 0.6 * v), null, v)) { bad = i; break; }
      let j = bad; if (mine[j].need !== 'dodge') for (let i = 0; i < mine.length; i++) if (mine[i].need === 'dodge' && Math.abs(mine[i].s - mine[bad].s) < 1.5 * v) j = i;
      this.obstacles.splice(this.obstacles.indexOf(mine[j]), 1); mine.splice(j, 1);
    }
  }
  /* Cables: about one every 300 m, 30-60 m long over the roofs, or up to 90 m when it flies over a whole crossing. Never needed to pass.
     Under it nothing tall is left (one can swing to any lane), and the landing is kept clear in the three lanes. */
  rig(s0, s1) {
    if (this.cableAt > s1 - 45) return; const v = speedNear(s1), flat = (l, a, b) => { for (let x = a; x <= b; x += 1) if (this.heightAt(l, x) < ROOF) return false; return true; };
    const calm = (l, a, b) => !this.obstacles.some((o) => o.lane === l && o.s < b && o.s + o.len > a), over = this.sections.length > 1 && this.rnd() < 0.45, prev = this.sections.at(-2), order = [0, 1, 2].map((l) => [this.rnd(), l]).sort((a, b) => a[0] - b[0]).map((a) => a[1]); let best = null;
    const seek = (from, to, len) => { for (let a = from; a <= to && !best; a += 2) for (const l of order) { const e = a + len(a); if (flat(l, a - 11, a + 2) && calm(l, a - 12, a + 1) && [0, 1, 2].every((q) => flat(q, e - 4, e + 0.6 * v))) { best = { l, a, len: e - a }; break; } } };
    if (over && prev.end - 15 > this.cableAt) seek(Math.max(this.cableAt, prev.end - 34), prev.end - 14, (a) => s0 + 17 - a);
    const want = this.between(34, 58); if (!best) seek(Math.max(this.cableAt, s0 + 25), s1 - 12 - 0.6 * v - want, () => want); if (!best) seek(Math.max(this.cableAt, s0 + 25), s1 - 12 - 0.6 * v - 31, () => 31); if (!best) return;
    const { l, a, len } = best, e = a + len; for (let i = this.obstacles.length - 1; i >= 0; i--) { const o = this.obstacles[i]; if (o.y > 0 && ((o.s < e + 1 && o.s + o.len > a - 1 && o.h > 1) || (o.s < e + 0.6 * v && o.s + o.len > e - 4))) this.obstacles.splice(i, 1); }
    this.cables.push({ id: ++this.id, lane: l, s: a, len, y: WIRE }); this.cableAt = a + this.between(215, 290);
    for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i].s > e - 2 && this.items[i].s < e + 4) this.items.splice(i, 1);
    // The coins swing from lane to lane: following them is the game.
    const row = this.id, list = []; let q = l; for (let x = a + 6, k = 0; x < e - 3; x += 3, k++) { if (k && k % 5 === 0) q = q === 1 ? (this.rnd() < 0.5 ? 0 : 2) : 1; list.push({ id: ++this.id, x: LANES[q], lane: q, s: x, y: HANG + 1, dead: false, row, n: 0, zip: true }); } for (const c of list) { c.n = list.length; this.coins.push(c); }
  }
  fit(l, s, len, v) { // nearest place fully on one wagon and away from the holes of that lane, or null
    const a = this.lanes[l]; for (const w of a) if (w.s + w.len > s && w.s < s + len + 3) {
      if (w.type === 'rampup' || w.type === 'rampdown') return null; const at = Math.min(Math.max(s, w.s + 0.4), w.s + w.len - len - 0.4); if (Math.abs(at - s) > 3) continue;
      const i = a.indexOf(w), p = a[i - 1], q = a[i + 1]; if (v) { const pad = v * 0.72; if (p && !p.link && at - w.s < pad) return null; if (q && !w.link && w.s + w.len - at - len < pad) return null; for (let j = i + 1, e; j < a.length && (e = a[j - 1].s + a[j - 1].len) - at < pad; j++) if (!a[j - 1].link) return null; for (let j = i - 1; j >= 0 && at - a[j + 1].s < pad; j--) if (!a[j].link) return null; }
      return at;
    }
    return null;
  }
  crossing(s) {
    const v = speedNear(s), k = this.count, hard = hardness(s), n = this.pick(hard < 0.2 ? [2] : hard < 0.55 ? [2, 2, 3] : [2, 3, 4]), night = darkAt(s + 20) > 0.5;
    const zs = []; let z = s + (n === 4 ? 8 : 9.5) + 1.7; for (let i = 0; i < n; i++) { zs.push(z); z += 3.4 + (n > 2 && i === 1 ? 5 : 0); }
    const need = s < 1200 ? 7 : this.pick(hard < 0.4 ? [7, 7, 3, 6, 5] : hard < 0.8 || n > 2 ? [7, 3, 6, 5] : [2, 5, 3, 6, 7]); this.ramps = need; // which lanes go back up by a ramp
    const single = need === 1 || need === 2 || need === 4, out = z - 1.7, len = Math.round(10 * Math.min(46, Math.max(34, out - s + (single ? 1.05 : 0.65) * v))) / 10, c = { id: ++this.id, s, len, roads: [], out: [], pool: [], n: k, ramps: need, night };
    // Traffic: two neighbouring roads share the same period and their cars take turns in front of the tracks, so that one can always
    // run straight across both; the central island leaves time to change lane. One period checked = any arrival time.
    let P = 8 - 2.3 * hard, good = false; // sparse at first
    for (let t = 0; t < 30 && !good; t++, P *= 1.02) {
      let beat = 0, jam = false; c.roads = zs.map((q, i) => {
        const dir = i < n / 2 ? 1 : -1, second = i % 2 === 1; if (!second) { beat = this.rnd() * P; jam = hard > 0.25 && i + 1 < n && this.rnd() < 0.22; }
        // Waiting queue: short of the tracks, or (both roads together) standing across an outer track.
        if (jam || (k === 1 && second) || (n > 2 && this.rnd() < 0.2)) return { s: q, dir, speed: 0, gap: 9.4, stop: true, phase: jam ? (this.rnd() < 0.7 ? 6.3 : 10) : 10, kinds: [this.pick(['truck', 'van', 'suv']), 'taxi', 'sedan', this.pick(['truck', 'hatch'])] };
        const slow = hard > 0.3 && this.rnd() < 0.3, speed = (slow ? this.between(4.6, 5.2) : this.between(5.6, 6.8 + 0.8 * hard)) * (night ? 1.35 : 1), gap = speed * P, at = beat + (second ? P * this.between(0.46, 0.54) : 0);
        return { s: q, dir, speed, gap, big: slow ? 'van' : 'suv', phase: (Math.ceil((speed * at) / gap) - (speed * at) / gap) * gap, kinds: [0, 1, 2, 3, 4].map((i) => (i && this.rnd() < 0.12 ? null : this.pick(slow ? ['van', 'van', 'suv', 'sedan'] : ['sedan', 'suv', 'hatch', 'taxi', 'sedan', 'hatch']))) };
      });
      good = true; for (const q of [0.75, 0.9, 1, 1.12, 1.35]) { for (let i = 0; i < 60 && good; i++) if (!this.crossMask(c, 0, (i * P) / 60, v * q, 0.15, true)) good = false; if (!good) break; }
    }
    if (!good) for (let i = 1; i < n; i++) c.roads[i] = { ...c.roads[i], speed: 0, stop: true, gap: 9.4, phase: 10, kinds: ['sedan', 'van', 'taxi'] };
    this.crossings.push(c);
    // Street furniture: a half-lowered gate before the road, cones after it.
    if (s > 350 && this.rnd() < 0.55) this.put('barrierarm', this.pick([0, 1, 2]), s + (n === 4 ? 5 : 6), 0);
    if (s > 350 && this.rnd() < 0.5) { const l = this.pick([0, 1, 2].filter((q) => need & (1 << q))); this.put('cone', l, out + 4.5, 0); }
    if (need !== 7) { const l = need & 2 ? 1 : need & 1 ? 0 : 2; const row = ++this.id; for (let i = 0; i < 5; i++) this.coins.push({ id: ++this.id, x: LANES[l], lane: l, s: out + 3 + i * 2, y: 0.8, dead: false, row, n: 5, zip: false }); } // coins point to a ramp
    this.next = s + len;
  }
}
