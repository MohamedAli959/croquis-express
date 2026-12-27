// Computer players: runners and the AI saboteur. They only use the same actions as a human.
import { ROOF, LANES } from './course.js';

const hash = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77, 0xc2b2ae35) ^ c; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
const RIVALS = ['flash', 'glue', 'paint', 'swap'], BONUS = [0, 0, 0];
export const SKILL = [0.62, 0.52, 0.46, 0.55, 0.4, 0.58]; // 1 = never wrong
export const WRONG = { obstacle: 0.04, hole: 0.025, trap: 0.45, car: 0.06, smoke: 1.4, cap: 0.75 };

export function think(g, r, dt) {
  r.wait -= dt; const v = Math.max(8, g.v * r.mul), c = g.course, clumsy = (r.auto ? 0.15 : 1 - r.skill) * 2 * (r.smoke > 0 || r.paint > 0 ? WRONG.smoke : 1); if (r.zip > 0) return;
  // A mistake is decided once per hazard: the bot simply does not see it.
  const wrong = (id, p) => hash(id, r.i, g.seed) < Math.min(WRONG.cap, p * clumsy), unseen = (id) => wrong(id, id >= 1e6 ? WRONG.trap : WRONG.obstacle);
  if (r.wait <= 0 && r.stun < 0.4) {
    r.wait = 0.08 + g.rnd() * 0.05; let dir = 0, road = null;
    for (const q of c.crossings) if (q.roads.at(-1).s + 1.2 >= r.s && q.roads[0].s - r.s < v * 1.7) road = q;
    const cars = road && !wrong(road.id, WRONG.car), gap = road ? road.roads[0].s - 1.5 - r.s : 1e9;
    if (road && gap < v * 0.35) {
      if (cars) {
        let i = 0; while (road.roads[i].s + 1.2 < r.s) i++; const at = g.t + Math.max(0, road.roads[i].s - r.s) / v; let m = c.crossMask(road, i, at, v, 0.2, false, road.ramps) || c.crossMask(road, i, at, v, 0.2);
        if (!m) m = c.crossMask(road, i, at, v, 0); if (!(m & (1 << r.lane)) && m) { const l = [1, -1].map((k) => r.lane + k).find((k) => m & (1 << k)); dir = l !== undefined ? l - r.lane : r.lane === 0 ? 1 : -1; }
        if (dir && c.heightAt(r.lane + dir, r.s) > r.y + 0.5) dir = 0;
      }
    } else { // roofs: follow the planner, aiming at a lane from which the road can be crossed
      const n = c.fill(r.s, Math.ceil(Math.min(v * 1.9, gap)), v, g.seen(r), unseen); const bonus = BONUS; bonus[0] = bonus[1] = bonus[2] = 0;
      if (cars && n >= gap) { const m = c.crossMask(road, 0, g.t + (gap + 1.5) / v, v, 0.2, false, road.ramps); for (let l = 0; l < 3; l++) bonus[l] = m & (1 << l) ? 0 : 20; }
      for (const o of g.racers) if (o.i < r.i && o.alive && !o.done && Math.abs(o.s - r.s) < 6) bonus[o.lane] += 2.5; // do not all follow the same line
      for (const k of c.cables) if (k.s > r.s + 8 && k.s < r.s + n) bonus[k.lane] -= 1.2;
      c.solve(n, v, bonus); dir = c.go[r.lane];
    }
    if (dir) g.move(r, dir);
  }
  if (r.air || r.stun > 0.55) return;
  for (const k of c.cables) if (k.lane === r.lane && k.id !== r.cable && k.s - r.s < 3 && k.s > r.s && hash(k.id, r.i, g.seed) < 0.75) return g.jump(r);
  for (const o of c.obstacles) { if (o.lane !== r.lane || o.gone || o.s + o.len < r.s || o.need === 'dodge') continue; const d = o.s - r.s; if (d < v * 0.24 && Math.abs(o.y - r.y) < 2 && !unseen(o.id)) { if (o.need === 'jump') g.jump(r); else if (d < v * 0.13) g.duck(r); } }
  for (const p of g.traps) if ((p.type === 'barricade' || p.type === 'oil') && p.lane === r.lane && p.s + p.len > r.s && p.s - r.s < v * 0.22 && g.t > p.born + 0.35 && !unseen(p.id)) g.jump(r);
  if (r.y > ROOF - 0.1) { const a = r.s + v * 0.09; if (c.inHole(r.lane, a) && !hashHole(c, r, a, wrong)) g.jump(r); }
  if (r.item && (r.hold -= dt) <= 0) { if (RIVALS.includes(r.item) && !g.target(r, r.item)) r.hold = 0.5; else { r.hold = 0.5; g.use(r); } }
}
const hashHole = (c, r, a, wrong) => { for (const w of c.lanes[r.lane]) if (w.s > a) return wrong(w.id, WRONG.hole); return false; };

/* The AI saboteur: a plan every now and then, aimed at a runner still in good shape. */
const EASY = ['barricade', 'barricade', 'oil', 'smoke'], TYPES = ['barricade', 'barricade', 'barricade', 'arc', 'arc', 'arc', 'decouple', 'decouple', 'oil', 'oil', 'smoke'];
export const SAB = { race: { from: 6, slow: 2.9, fast: 1.9 }, solo: { from: 30, slow: 4.4, fast: 1.3 } };
export function plot(g, dt) {
  const b = g.saboteur, k = SAB[g.mode]; if (g.t < k.from || g.jam > 0) return; b.wait -= dt; if (b.wait > 0) return;
  const level = g.mode === 'solo' ? Math.min(1, (g.t - k.from) / 110) : Math.min(1, g.t / 45), run = g.running; if (!run.length) return;
  let to = run[Math.floor(g.rnd() * run.length)]; for (const r of run) if (r.s > to.s && g.rnd() < 0.45) to = r; if (g.mode === 'solo' && g.me.alive && g.rnd() < 0.75) to = g.me;
  // Pick the next trap first, then save energy for it; now and then give up waiting for a good spot.
  const types = level < 0.25 && g.mode === 'solo' ? EASY : TYPES; b.plan ||= types[Math.floor(g.rnd() * types.length)]; const no = g.canUse(b.plan); if (no) { b.wait = 0.2; if (no === 'cool' && g.rnd() < 0.2) b.plan = ''; return; }
  if (g.command(b.plan, g.rnd() < 0.7 ? to.lane : Math.floor(g.rnd() * LANES.length), to) === true) { b.plan = ''; b.wait = (k.slow + (k.fast - k.slow) * level) * (0.7 + g.rnd() * 0.6); } else { b.wait = 0.25; if (g.rnd() < 0.12) b.plan = ''; }
}
