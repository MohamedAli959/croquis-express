// Direct link between phones (WebRTC). The host is in the middle and relays. Room = lobby, roles, start, rematch.
// Errors carry a text key ('err.…', see text.js) in e.message.
import { BOTS, COLORS, PEOPLE, FREE_COLORS } from './game.js';

export const MAX = 6, VERSION = 3;
export const available = () => !!globalThis.RTCPeerConnection && !/claude/.test(location.hostname);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), clock = () => performance.now();
const oops = (key, status) => Object.assign(new Error(key), { status });
const KEYS = { 400: 'err.code', 404: 'err.notfound', 409: 'err.started', 429: 'err.many' };
async function api(body) {
  const r = await fetch('/api/jeu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw oops('err.offline'); });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw oops(KEYS[r.status] || 'err.server', r.status); return d;
}
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); setTimeout(ok, 3000); });

export class Link { // two channels: "ev" always arrives, in order; "st" may be lost (positions)
  constructor(pc, on) { this.pc = pc; this.on = on; this.last = clock(); this.rtt = 0.08; this.count = 0; this.since = clock(); pc.addEventListener('connectionstatechange', () => ['failed', 'closed'].includes(pc.connectionState) && this.close()); }
  use(ch) {
    this[ch.label] = ch; ch.onmessage = (e) => this.read(e.data); ch.onclose = () => this.close();
    const ready = () => { if (this.ev?.readyState === 'open' && this.st?.readyState === 'open' && !this.ready) { this.ready = true; this.timer = setInterval(() => this.send({ k: 'ping', x: clock() }), 1000); this.on.open(this); } }; ch.onopen = ready; ready();
  }
  read(data) {
    const now = clock(); this.last = now; if (now - this.since > 1000) { this.since = now; this.count = 0; } if (++this.count > 300) return this.close(); // flood
    if (typeof data !== 'string' || data.length > 8000) return; let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object' || typeof m.k !== 'string') return;
    if (m.k === 'ping') return this.send({ k: 'pong', x: m.x }); if (m.k === 'pong') { const d = (now - m.x) / 1000; if (d >= 0 && d < 5) this.rtt = this.rtt * 0.7 + 0.3 * Math.min(1, d); return; }
    this.on.msg(m, this);
  }
  send(m, fast) { const c = fast ? this.st : this.ev; if (c?.readyState === 'open' && !(fast && c.bufferedAmount > 8000)) try { c.send(JSON.stringify(m)); } catch { /* closing */ } }
  close() { if (this.dead) return; this.dead = true; clearInterval(this.timer); this.pc.close(); this.on.close(this); }
}
export class Host {
  constructor(on) { this.on = on; this.host = true; this.links = new Map(); }
  async create() { Object.assign(this, await api({ a: 'create' })); if (!this.dead) this.listen(true); }
  async listen(on) {
    this.wants = on; if (!on || this.running) return; this.running = true;
    while (this.wants && !this.dead) { try { const { offers } = await api({ a: 'poll', code: this.code, key: this.key }); for (const o of offers) this.accept(o); this.on.trouble(''); } catch (e) { if (e.status === 404) { this.on.trouble('err.expired'); break; } this.on.trouble(e.message); } await sleep(1500); }
    this.running = false;
  }
  async accept({ id, offer }) {
    const pc = new RTCPeerConnection({ iceServers: this.ice }), l = new Link(pc, {
      msg: (m, k) => this.links.has(k.id) && this.on.msg(m, k), close: (k) => this.links.delete(k.id) && this.on.leave(k),
      open: (k) => { const why = !this.wants ? 'started' : this.links.size >= MAX - 1 ? 'full' : ''; if (why) { k.send({ k: 'no', why }); setTimeout(() => k.close(), 400); return; } this.links.set(k.id, k); this.on.join?.(k); },
    });
    l.id = id; pc.ondatachannel = (e) => ['ev', 'st'].includes(e.channel.label) && l.use(e.channel);
    try { await pc.setRemoteDescription({ type: 'offer', sdp: offer }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); await api({ a: 'reply', code: this.code, key: this.key, id, answer: pc.localDescription.sdp }); } catch { l.close(); }
    setTimeout(() => l.ready || l.close(), 25000);
  }
  send(m, fast, except) { for (const l of this.links.values()) if (l !== except) l.send(m, fast); }
  open(v) { this.listen(v); if (this.code) api({ a: 'open', code: this.code, key: this.key, open: v }).catch(() => {}); }
  close() { if (this.dead) return; this.open(false); this.dead = true; for (const l of [...this.links.values()]) l.close(); }
}
export class Guest {
  constructor(on) { this.on = on; this.host = false; }
  async join(code) {
    const r = await api({ a: 'ice', code }); this.code = r.code; if (this.dead) return; const pc = new RTCPeerConnection({ iceServers: r.ice }), l = (this.link = new Link(pc, { msg: (m) => !this.dead && this.on.msg(m), open: () => {}, close: () => !this.dead && this.up && this.on.lost() }));
    l.use(pc.createDataChannel('ev')); l.use(pc.createDataChannel('st', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
    const { id } = await api({ a: 'join', code: r.code, offer: pc.localDescription.sdp }); let sdp; for (let i = 0; i < 20 && !sdp && !this.dead; i++) { await sleep(900); sdp = (await api({ a: 'wait', code: r.code, id })).answer; }
    if (this.dead) return; if (!sdp) { this.close(); throw oops('err.nohost'); } await pc.setRemoteDescription({ type: 'answer', sdp });
    for (let i = 0; i < 80 && !l.ready && !l.dead && !this.dead; i++) await sleep(200); if (this.dead) return; if (!l.ready || l.dead) { this.close(); throw oops('err.connect'); } this.up = true;
  }
  send(m, fast) { this.link?.send(m, fast); }
  close() { if (this.dead) return; this.dead = true; this.link?.close(); }
}

const cleanName = (n) => String(typeof n === 'string' ? n : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const isC = (c) => Number.isInteger(c) && c >= 0 && c < COLORS.length, isP = (p) => Number.isInteger(p) && p >= 0 && p < PEOPLE;
/* One multiplayer room, from the lobby to the rematch. Drives game.reset(), game.tell, game.unpack() and game.hear().
   on: lobby(state) whenever something changes, start({me, role}) after game.reset(), left(player) , lost(key), slow(bool) */
export class Room {
  constructor(game, on = {}, deps = {}) { this.game = game; this.on = on; this.look = {}; this.deps = { Host, Guest, now: clock, random: Math.random, ...deps }; this.clear(); }
  clear() { this.net = null; this.players = []; this.me = 0; this.saboteur = 'random'; this.bots = false; this.phase = 'door'; this.error = ''; this.sendT = 0; this.wasSlow = false; }
  get host() { return !!this.net?.host; }
  get code() { return this.net?.code || ''; }
  get racing() { return this.phase === 'race'; }
  /* Exactly what ui.lobby() expects. saboteur: 'random' | 'cpu' | 'none' | index in players */
  get state() { return { phase: this.phase === 'race' ? 'room' : this.phase, code: this.code, host: this.host, me: this.me, bots: this.bots, saboteur: this.pick, error: this.error, players: this.players.map((p, i) => ({ name: p.name, c: p.c, p: p.p, host: i === 0, role: this.pick === i ? 'saboteur' : 'runner' })) }; }
  get pick() { if (typeof this.saboteur !== 'object') return this.saboteur; const i = this.players.indexOf(this.saboteur); return i < 0 ? 'random' : i; }
  tellLobby() { this.on.lobby?.(this.state); }
  share() { if (this.host && this.phase === 'room') for (const [i, p] of this.players.entries()) if (p.link) { const { code, ...s } = this.state; p.link.send({ k: 'lobby', ...s, host: false, error: '', me: i }); } this.tellLobby(); }
  /* Wished colour and person, before or in the lobby. The host has the last word: a colour belongs to one player only. */
  dress({ c, p } = {}) { this.look = { ...this.look, ...(isC(c) ? { c } : {}), ...(isP(p) ? { p } : {}) }; if (this.phase !== 'room') return; if (this.host) { this.wear(this.players[0], this.look); this.share(); } else this.net.send({ k: 'dress', ...this.look }); }
  wear(q, { c, p } = {}) { const free = (k) => !this.players.some((o) => o !== q && o.c === k); if (isP(p)) q.p = p; if (isC(c) && free(c)) q.c = c; if (q.c === undefined) q.c = COLORS.findIndex((_, k) => free(k)); if (q.p === undefined) q.p = q.c % PEOPLE; return q; }
  fail(key) { this.leave(); this.error = key; this.tellLobby(); }
  async create(name, look) {
    if (look) this.dress(look);
    this.leave(); this.phase = 'creating'; this.tellLobby(); let n; const mine = () => this.net === n;
    n = this.net = new this.deps.Host({ trouble: (key) => { if (mine() && this.phase === 'room' && this.error !== key) { this.error = key; this.tellLobby(); } }, leave: (l) => mine() && this.gone(l), msg: (m, l) => mine() && this.fromGuest(m, l) });
    try { await n.create(); if (!mine()) return n.close(); this.players = [this.wear({ name: cleanName(name) || 'Joueur', link: null }, this.look)]; this.me = 0; this.phase = 'room'; this.tellLobby(); } catch (e) { if (mine()) this.fail(e.message.startsWith('err.') ? e.message : 'err.server'); }
  }
  async join(name, code, look) { // look: {c, p, role}
    const role = typeof look === 'string' ? look : look?.role; if (look && typeof look === 'object') { this.leave(); this.dress(look); }
    this.leave(); this.phase = 'joining'; this.tellLobby(); let n; const mine = () => this.net === n;
    n = this.net = new this.deps.Guest({ lost: () => { if (mine()) { this.fail('err.lost'); this.on.lost?.('err.lost'); } }, msg: (m) => mine() && this.fromHost(m) });
    try { await n.join(code); if (!mine()) return n.close(); n.send({ k: 'hello', v: VERSION, name: cleanName(name), role: role === 'saboteur' ? role : 'runner', ...this.look }); } catch (e) { if (mine()) this.fail(e.message.startsWith('err.') ? e.message : 'err.connect'); }
  }
  leave() { const n = this.net; this.game.tell = () => {}; this.clear(); n?.close(); }
  /* Host settings: {saboteur:'random'|'cpu'|'none'|index, bots} */
  config({ saboteur, bots } = {}) { if (!this.host) return; if (saboteur === 'random' || saboteur === 'cpu' || saboteur === 'none') this.saboteur = saboteur; else if (this.players[saboteur]) this.saboteur = this.players[saboteur]; if (typeof bots === 'boolean') this.bots = bots; this.share(); }
  get canStart() { const none = this.saboteur === 'none'; return this.host && this.phase === 'room' && this.players.length - (none || this.saboteur === 'cpu' ? 0 : 1) + (this.bots ? 3 : 0) >= (none ? 2 : 1); }
  start(seed = (this.deps.random() * 2 ** 31) | 0) { // host only
    if (!this.canStart) return false; const wish = this.players.filter((p) => p.wish), pool = wish.length ? wish : this.players;
    const none = this.saboteur === 'none', sab = none || this.saboteur === 'cpu' ? null : typeof this.saboteur === 'object' && this.players.includes(this.saboteur) ? this.saboteur : pool[Math.floor(this.deps.random() * pool.length)];
    const roster = this.players.map((p) => ({ name: p.name, c: p.c, p: p.p, bot: false, role: p === sab ? 'saboteur' : 'runner' })); if (this.bots) for (let c = 0, b = 0; c < FREE_COLORS && roster.length < MAX && roster.filter((q) => q.role === 'runner').length < 4; c++) if (!roster.some((q) => q.c === c)) roster.push({ name: BOTS[b++], c, p: c % PEOPLE, bot: true, role: 'runner' });
    this.net.open(false); this.phase = 'race'; this.players.forEach((p, i) => { p.i = i; p.link?.send({ k: 'go', v: VERSION, seed, you: i, mode: 'race', saboteur: none ? 'none' : 'cpu', roster }); }); this.begin(seed, roster, 0, none); return true;
  }
  begin(seed, roster, me, none) { this.phase = 'race'; this.me = me; this.error = ''; this.sendT = 0; this.game.tell = (m) => this.net?.send({ k: 'e', ...m }); this.game.reset({ seed, me, host: this.host, mode: 'race', saboteur: none ? 'none' : 'cpu', roster: roster.map((q, i) => ({ ...q, local: i === me || (this.host && q.bot) })) }); this.on.start?.({ me, role: roster[me].role }); }
  rematch() { if (!this.host || !this.racing) return; this.phase = 'room'; this.game.tell = () => {}; this.net.open(true); this.share(); } // everybody goes back to the lobby
  gone(l) { const i = this.players.findIndex((p) => p.link === l); if (i < 0) return; const p = this.players[i]; if (this.racing && p.i !== undefined) this.game.quit(p.i); this.players.splice(i, 1); if (this.saboteur === p) this.saboteur = 'random'; this.on.left?.({ name: p.name, c: p.c }); this.share(); }
  fromGuest(m, l) {
    const p = this.players.find((q) => q.link === l);
    if (m.k === 'hello') { if (p || this.phase !== 'room') return; if (m.v !== VERSION) return l.send({ k: 'no', why: 'version' }); if (this.players.length >= MAX) return l.send({ k: 'no', why: 'full' }); this.players.push(this.wear({ name: cleanName(m.name) || 'Joueur', link: l, wish: m.role === 'saboteur' }, m)); return this.share(); }
    if (m.k === 'dress') { if (p && this.phase === 'room') { this.wear(p, m); this.share(); } return; }
    if (!p || !this.racing || p.i === undefined) return;
    if (m.k === 's') this.game.unpack(m, p.i); if (m.k === 'e' && this.game.hear(m, p.i)) this.net.send(m, false, l);
  }
  fromHost(m) {
    if (m.k === 'no') return this.fail(m.why === 'started' ? 'err.started' : m.why === 'full' ? 'err.full' : 'err.connect');
    if (m.k === 'lobby') {
      if (!Array.isArray(m.players) || !m.players.length || m.players.length > MAX || !m.players[m.me]) return; const back = this.phase !== 'room'; this.phase = 'room'; this.me = m.me; this.bots = !!m.bots;
      this.players = m.players.map((p) => ({ name: cleanName(p?.name) || 'Joueur', c: isC(p?.c) ? p.c : 0, p: isP(p?.p) ? p.p : 0 })); this.saboteur = this.players[m.saboteur] || (m.saboteur === 'cpu' || m.saboteur === 'none' ? m.saboteur : 'random'); if (back) this.game.tell = () => {}; return this.tellLobby();
    }
    if (m.k === 'go') {
      if (!Number.isInteger(m.seed) || !Array.isArray(m.roster) || m.roster.length > MAX || !m.roster[m.you] || m.roster.filter((q) => q?.role === 'saboteur').length > 1) return;
      return this.begin(m.seed, m.roster.map((q) => ({ name: cleanName(q?.name) || 'Joueur', c: isC(q?.c) ? q.c : 0, p: isP(q?.p) ? q.p : 0, bot: !!q?.bot, role: q?.role === 'saboteur' ? 'saboteur' : 'runner' })), m.you, m.saboteur === 'none');
    }
    if (!this.racing) return; const g = this.game;
    if (m.k === 's') { if (g.t > 0 && !g.over && Number.isFinite(m.t) && m.t >= 0) { const d = m.t + this.net.link.rtt / 2 - g.t; g.t = Math.max(0, g.t + (Math.abs(d) > 1 ? d : d * 0.08)); } g.unpack(m, null); }
    if (m.k === 'e') g.hear(m, null);
  }
  /* Call every frame, also while watching. Sends ~15 states a second and notices silent phones. */
  tick(dt) {
    if (!this.net) return; const now = this.deps.now(), froze = now - (this.at || now) > 1500; this.at = now;
    if (this.host) { for (const l of [...this.net.links.values()]) if (froze) l.last = now; else if (now - l.last > (this.racing ? 6000 : 20000)) l.close(); }
    else if (this.net.link && (this.phase === 'room' || this.racing)) { if (froze) this.net.link.last = now; const quiet = (now - this.net.link.last) / 1000, slow = this.racing && quiet > 2.5; if (slow !== this.wasSlow) this.on.slow?.((this.wasSlow = slow)); if (quiet > (this.racing ? 10 : 25)) return this.net.link.close(); }
    const g = this.game; this.sendT += dt; if (!this.racing || g.over || g.t <= 0 || this.sendT < 0.066) return; this.sendT = 0; const m = g.pack(); if (this.host || m.r.length) this.net.send(m, true);
  }
}
