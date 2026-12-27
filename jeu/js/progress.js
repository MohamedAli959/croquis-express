// What stays between two games: coins, missions, colours, records, look. Only in this browser. No DOM, runs in node.
const KEY = 'debout-v3';
let disk = null; try { disk = globalThis.localStorage; disk?.getItem(KEY); } catch { disk = null; } // blocked storage: everything still works until the page closes
const int = (x, a, b, d) => (Number.isFinite(x) ? Math.min(b, Math.max(a, Math.round(x))) : d);

export const PRICES = { 8: 400, 9: 700, 10: 1200, 11: 2000 }; // colour index -> coins

/* stat: what is counted. one: must be done in a single run (otherwise it adds up over the runs). max: the best value counts, not the sum. */
export const MISSIONS = [
  { id: 'cable1', stat: 'cable', goal: 1, one: true, pay: 40 }, { id: 'coin40', stat: 'coin', goal: 40, one: true, pay: 40 }, { id: 'dist500', stat: 'dist', goal: 500, one: true, max: true, pay: 50 },
  { id: 'near3', stat: 'near', goal: 3, one: true, pay: 60 }, { id: 'evening', stat: 'dist', goal: 1000, one: true, max: true, pay: 80 }, { id: 'crate5', stat: 'crate', goal: 5, pay: 50 },
  { id: 'cable3', stat: 'cable', goal: 3, one: true, pay: 80 }, { id: 'combo3', stat: 'combo', goal: 3, one: true, max: true, pay: 80 }, { id: 'runs5', stat: 'run', goal: 5, pay: 60 },
  { id: 'power3', stat: 'power', goal: 3, pay: 80 }, { id: 'coin300', stat: 'coin', goal: 300, pay: 90 }, { id: 'city2', stat: 'dist', goal: 2000, one: true, max: true, pay: 150 },
  { id: 'race1', stat: 'race', goal: 1, pay: 80 }, { id: 'near6', stat: 'near', goal: 6, one: true, pay: 110 }, { id: 'clean700', stat: 'clean', goal: 700, one: true, max: true, pay: 110 },
  { id: 'daily1', stat: 'daily', goal: 1, pay: 60 }, { id: 'sabwin1', stat: 'sabwin', goal: 1, pay: 120 }, { id: 'combo5', stat: 'combo', goal: 5, one: true, max: true, pay: 150 },
  { id: 'cable15', stat: 'cable', goal: 15, pay: 130 }, { id: 'city3', stat: 'dist', goal: 4000, one: true, max: true, pay: 300 },
];
const byId = new Map(MISSIONS.map((m) => [m.id, m]));

function blank() { return { coins: 0, open: [], dress: { c: 0, p: 0 }, best: 0, runs: 0, day: { key: '', best: 0, tries: 0 }, now: MISSIONS.slice(0, 3).map((m) => ({ id: m.id, n: 0 })), next: 3, round: 0, seen: {} }; }
function read() { // never trust what is stored: a broken value falls back to a clean one
  const s = blank(); let d = null; try { d = JSON.parse(disk?.getItem(KEY) || 'null'); } catch { /* unreadable */ }
  if (!d || typeof d !== 'object') { try { s.best = int(JSON.parse(disk?.getItem('debout-best') || '0'), 0, 1e6, 0); } catch { /* no older record */ } return s; }
  s.coins = int(d.coins, 0, 1e7, 0); s.best = int(d.best, 0, 1e6, 0); s.runs = int(d.runs, 0, 1e7, 0); s.next = int(d.next, 0, MISSIONS.length - 1, 3); s.round = int(d.round, 0, 999, 0);
  if (Array.isArray(d.open)) s.open = d.open.filter((c) => PRICES[c]); if (d.dress) s.dress = { c: int(d.dress.c, 0, 11, 0), p: int(d.dress.p, 0, 5, 0) }; if (PRICES[s.dress.c] && !s.open.includes(s.dress.c)) s.dress.c = 0;
  if (typeof d.day?.key === 'string') s.day = { key: d.day.key.slice(0, 10), best: int(d.day.best, 0, 1e6, 0), tries: int(d.day.tries, 0, 1e6, 0) };
  if (Array.isArray(d.now) && d.now.length === 3 && d.now.every((m) => byId.has(m?.id)) && new Set(d.now.map((m) => m.id)).size === 3) s.now = d.now.map((m) => ({ id: m.id, n: int(m.n, 0, 1e6, 0), done: !!m.done }));
  if (d.seen && typeof d.seen === 'object') for (const [k, v] of Object.entries(d.seen).slice(0, 20)) s.seen[k] = int(v, 0, 999, 0); return s;
}
let S = read(), run = null, listener = () => {};
const save = () => { try { disk?.setItem(KEY, JSON.stringify(S)); } catch { /* full or blocked */ } };
const pay = (m) => Math.round(m.pay * (1 + 0.25 * Math.min(S.round, 4)));

export const progress = {
  get coins() { return S.coins; }, get best() { return S.best; }, get runs() { return S.runs; }, get dress() { return { ...S.dress }; },
  setBest(m) { S.best = int(m, 0, 1e6, 0); save(); },
  /* ----- look ----- */
  isOpen: (c) => !PRICES[c] || S.open.includes(c),
  setDress({ c = S.dress.c, p = S.dress.p }) { if (progress.isOpen(c)) S.dress.c = int(c, 0, 11, 0); S.dress.p = int(p, 0, 5, 0); save(); return progress.dress; },
  unlock(c) { if (progress.isOpen(c)) return true; if (S.coins < PRICES[c]) return false; S.coins -= PRICES[c]; S.open.push(c); save(); return true; },
  /* ----- missions ----- */
  get missions() { return S.now.map((q) => { const m = byId.get(q.id); return { id: q.id, n: Math.min(q.n, m.goal), goal: m.goal, pay: pay(m), done: !!q.done, one: !!m.one }; }); },
  set onMission(fn) { listener = fn; }, // called at the very moment a mission is completed, its coins already banked
  /* kind: 'solo' | 'daily' | 'defi' | 'race' ; role: 'runner' | 'saboteur' */
  startRun({ kind = 'solo', role = 'runner' } = {}) { run = { kind, role, done: [], bonus: 0, hit: false }; renew(); for (const q of S.now) if (byId.get(q.id).one && !q.done) q.n = 0; if (kind === 'daily') progress.track('daily'); if (kind === 'race') progress.track('race'); progress.track('run'); },
  /* Counts something: near, cable, coin, crate, power, combo (value reached), dist (metres reached), run, race, daily, sabwin. */
  track(stat, v = 1) {
    if (!run) return; for (const q of S.now) { const m = byId.get(q.id); if (q.done || m.stat !== stat) continue; q.n = m.max ? Math.max(q.n, Math.floor(v)) : q.n + v; if (q.n >= m.goal) { q.n = m.goal; q.done = true; const p = pay(m); S.coins += p; run.bonus += p; const d = { id: q.id, goal: m.goal, pay: p }; run.done.push(d); save(); listener(d); } }
    if (stat === 'dist' && !run.hit) progress.track('clean', v);
  },
  hurt() { if (run) run.hit = true; }, // the runner lost a life: ends "without a scratch"
  /* End of a run. coins: already multiplied by the combo. Returns what the results screen shows. */
  endRun({ score = 0, coins = 0, won = false } = {}) {
    if (!run) return null; const r = run, m = int(score, 0, 1e6, 0), earned = int(coins, 0, 1e5, 0); if (r.role === 'runner') progress.track('dist', m); else if (won) progress.track('sabwin');
    run = null; S.coins += earned; S.runs++; const solo = r.kind === 'solo', record = solo && m > S.best && S.best > 0, before = S.best; if (solo) S.best = Math.max(S.best, m);
    let day = null; if (r.kind === 'daily') { const k = dayKey(); if (S.day.key !== k) S.day = { key: k, best: 0, tries: 0 }; day = { before: S.day.best, record: m > S.day.best && S.day.best > 0 }; S.day.best = Math.max(S.day.best, m); S.day.tries++; }
    save(); return { kind: r.kind, earned, bonus: r.bonus, done: r.done, bank: S.coins, record: record || !!day?.record, best: r.kind === 'daily' ? S.day.best : S.best, before: day ? day.before : before, missions: progress.missions };
  },
  cancelRun() { run = null; save(); },
  /* ----- challenge of the day ----- */
  get day() { const k = dayKey(); return { key: k, seed: daySeed(k), best: S.day.key === k ? S.day.best : 0 }; },
  /* ----- first-time hints ----- */
  seen: (k) => S.seen[k] || 0, see(k) { S.seen[k] = (S.seen[k] || 0) + 1; save(); },
  reset() { S = blank(); run = null; save(); }, reload() { S = read(); run = null; },
};
function renew() { // finished missions leave the list, the next ones come in; after the last one the list starts again, better paid
  S.now = S.now.map((q) => { if (!q.done) return q; for (let i = 0; i < MISSIONS.length; i++) { const m = MISSIONS[S.next]; S.next = (S.next + 1) % MISSIONS.length; if (!S.next) S.round++; if (!S.now.some((x) => x.id === m.id)) return { id: m.id, n: 0 }; } return { id: q.id, n: 0 }; }); save();
}
export const nextMissions = renew;

export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10); // UTC, so everyone changes course at the same moment
export function daySeed(key = dayKey()) { let h = 2166136261; for (const ch of 'tram' + key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 999999937) + 1; }

/* ----- a friend's challenge: #defi=<seed>.<metres>.<name> ----- */
const clean = (n) => String(n ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
export const defiHash = ({ seed, m, name }) => `#defi=${seed >>> 0}.${int(m, 0, 999999, 0)}.${encodeURIComponent(clean(name))}`;
export function readDefi(hash) { const x = /^#?defi=(\d{1,10})\.(\d{1,6})\.([^#]{0,120})$/.exec(hash || ''); if (!x || +x[1] > 4294967295 || +x[2] < 1) return null; let name = ''; try { name = decodeURIComponent(x[3]); } catch { /* bad escape */ } return { seed: +x[1], m: +x[2], name: clean(name) }; }
