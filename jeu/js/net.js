// Liaison directe entre téléphones (WebRTC). L'hôte est au centre et fait suivre les messages.
const api = async (body) => {
  const r = await fetch('/api/jeu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('Pas de connexion internet.'); });
  const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(d.error || 'Le serveur ne répond pas.'); e.status = r.status; throw e; } return d;
};
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); setTimeout(ok, 3000); });
export const MAX = 6;
export const available = () => !!window.RTCPeerConnection && !/claude/.test(location.hostname);

class Link { // deux canaux : « ev » arrive toujours, « st » peut se perdre (positions)
  constructor(pc, on) { this.pc = pc; this.on = on; this.last = performance.now(); this.rtt = 0.08; pc.addEventListener('connectionstatechange', () => ['failed', 'closed'].includes(pc.connectionState) && this.close()); }
  use(ch) {
    this[ch.label] = ch; ch.onmessage = (e) => { this.last = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.k === 'ping') return this.send({ k: 'pong', x: m.x }); if (m.k === 'pong') { this.rtt = this.rtt * 0.7 + 0.3 * Math.min(1, (performance.now() - m.x) / 1000); return; } this.on.msg(m, this); };
    ch.onclose = () => this.close(); const ready = () => { if (this.ev?.readyState === 'open' && this.st?.readyState === 'open' && !this.ready) { this.ready = true; this.timer = setInterval(() => this.send({ k: 'ping', x: performance.now() }), 1000); this.on.open(this); } }; ch.onopen = ready; ready();
  }
  send(m, fast) { const c = fast ? this.st : this.ev; if (c?.readyState === 'open' && !(fast && c.bufferedAmount > 8000)) c.send(JSON.stringify(m)); }
  close() { if (this.dead) return; this.dead = true; clearInterval(this.timer); this.pc.close(); this.on.close(this); }
}
export class Host {
  constructor(on) { this.on = on; this.host = true; this.links = new Map(); }
  async create() { const r = await api({ a: 'create' }); Object.assign(this, r); this.listen(true); }
  async listen(on) { this.wants = on; if (!on || this.running) return; this.running = true; while (this.wants && !this.dead) { try { const { offers } = await api({ a: 'poll', code: this.code, key: this.key }); for (const o of offers) this.accept(o); this.on.trouble(''); } catch (e) { if (e.status === 404) { this.on.trouble('La partie a expiré. Crée-en une autre.'); break; } this.on.trouble(e.message); } await sleep(1500); } this.running = false; }
  async accept({ id, offer }) {
    const pc = new RTCPeerConnection({ iceServers: this.ice }), l = new Link(pc, { msg: (m, k) => this.links.has(k.id) && this.on.msg(m, k), open: (k) => { if (this.links.size >= MAX - 1 || !this.wants) { k.send({ k: 'full' }); setTimeout(() => k.close(), 400); return; } this.links.set(k.id, k); this.on.join(k); }, close: (k) => this.links.delete(k.id) && this.on.leave(k) });
    l.id = id; pc.ondatachannel = (e) => ['ev', 'st'].includes(e.channel.label) && l.use(e.channel);
    try { await pc.setRemoteDescription({ type: 'offer', sdp: offer }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); await api({ a: 'reply', code: this.code, key: this.key, id, answer: pc.localDescription.sdp }); } catch { l.close(); }
    setTimeout(() => l.ready || l.close(), 25000);
  }
  send(m, fast, except) { for (const l of this.links.values()) if (l !== except) l.send(m, fast); }
  open(v) { this.listen(v); return api({ a: 'open', code: this.code, key: this.key, open: v }).catch(() => {}); }
  close() { if (this.dead) return; this.dead = true; this.open(false); for (const l of [...this.links.values()]) l.close(); }
}
export class Guest {
  constructor(on) { this.on = on; }
  async join(code) {
    const r = await api({ a: 'ice', code }); this.code = r.code; const pc = new RTCPeerConnection({ iceServers: r.ice }), l = (this.link = new Link(pc, { msg: (m) => this.on.msg(m), open: () => {}, close: () => !this.dead && this.on.lost() }));
    l.use(pc.createDataChannel('ev')); l.use(pc.createDataChannel('st', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
    const { id } = await api({ a: 'join', code: r.code, offer: pc.localDescription.sdp }); let sdp; for (let i = 0; i < 20 && !sdp && !this.dead; i++) { await sleep(900); sdp = (await api({ a: 'wait', code: r.code, id })).answer; }
    if (this.dead) return; if (!sdp) { this.close(); throw new Error('L’hôte ne répond pas. Il doit garder le jeu ouvert.'); } await pc.setRemoteDescription({ type: 'answer', sdp });
    for (let i = 0; i < 80 && !l.ready && !this.dead; i++) await sleep(200); if (!l.ready && !this.dead) { this.close(); throw new Error('Connexion impossible entre vos téléphones. Essayez sur le même Wi-Fi.'); }
  }
  get silence() { return (performance.now() - this.link.last) / 1000; }
  send(m, fast) { this.link?.send(m, fast); }
  close() { if (this.dead) return; this.dead = true; this.link?.close(); }
}
