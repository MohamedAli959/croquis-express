// Tous les sons sont fabriqués par le navigateur, sans fichier audio.
let ctx, out, noise, heli, timer, step = 0, next = 0, hot = false; export let muted = false;
export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ctx.createDynamicsCompressor(); const g = (out.vol = ctx.createGain()); g.gain.value = muted ? 0 : 0.8; out.connect(g).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = src(true), f = filt('lowpass', 260), a = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); heli = ctx.createGain(); heli.gain.value = 0.0; a.gain.value = 0.5; l.frequency.value = 11; lg.gain.value = 0.5; l.connect(lg).connect(a.gain); n.connect(f).connect(a).connect(heli).connect(out); n.start(); l.start(); ctx.resume?.();
}
const src = (loop) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; return s; };
const filt = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
function env(v, dur, t, a = 0.004) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); return g; }
function tone(type, f1, f2, dur, v, t = ctx.currentTime, cut = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); const g = env(v, dur, t); if (cut) o.connect(filt('lowpass', cut, 4)).connect(g); else o.connect(g); o.start(t); o.stop(t + dur + 0.05); }
function hiss(type, f1, f2, dur, v, t = ctx.currentTime, q = 1) { const s = src(), b = filt(type, f1, q); b.frequency.setValueAtTime(f1, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); s.connect(b).connect(env(v, dur, t)); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
const S = {
  boom: (v) => { hiss('lowpass', 1800, 60, 1.1, 0.95 * v); tone('sine', 130, 28, 0.8, 0.9 * v); }, shot: (v) => { hiss('bandpass', 2400, 500, 0.09, 0.5 * v); tone('square', 210, 60, 0.07, 0.16 * v); },
  jump: () => hiss('bandpass', 500, 1500, 0.16, 0.16), slide: () => hiss('bandpass', 1300, 400, 0.35, 0.2), lane: () => hiss('highpass', 1500, 3200, 0.08, 0.07), hit: () => { hiss('lowpass', 900, 120, 0.3, 0.7); tone('triangle', 170, 50, 0.25, 0.5); },
  coin: () => { tone('sine', 1180, 1190, 0.09, 0.1); tone('sine', 1770, 1780, 0.14, 0.08, ctx.currentTime + 0.05); }, crate: () => [392, 523, 784].forEach((f, i) => tone('square', f, f, 0.1, 0.09, ctx.currentTime + i * 0.06, 2600)),
  rocket: (v) => hiss('bandpass', 400, 2600, 0.7, 0.5 * v), turbo: () => { hiss('bandpass', 300, 3600, 1, 0.4); tone('sawtooth', 90, 380, 0.9, 0.16, undefined, 1400); }, shield: () => tone('sine', 300, 900, 0.4, 0.2), alarm: () => { tone('square', 740, 740, 0.13, 0.09, undefined, 1800); tone('square', 555, 555, 0.15, 0.09, ctx.currentTime + 0.17, 1800); },
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone('sawtooth', f, f, 0.5, 0.14, ctx.currentTime + i * 0.13, 2400)), lose: () => [330, 294, 247, 165].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.6, 0.15, ctx.currentTime + i * 0.2, 900)), beep: () => tone('square', 660, 660, 0.1, 0.1, undefined, 2000), go: () => tone('square', 1100, 1100, 0.35, 0.12, undefined, 2600),
};
export const play = (n, v = 1) => { if (ctx && !muted && v > 0.03) S[n](v); };
export const setHeli = (v) => heli?.gain.setTargetAtTime(v, ctx.currentTime, 0.2);
export const setHot = (h) => { hot = h; };
export function setMuted(m) { muted = m; if (out) out.vol.gain.value = m ? 0 : 0.8; }
const BASS = [41.2, 41.2, 49, 41.2, 36.7, 36.7, 55, 49];
export function music(on) {
  clearInterval(timer); timer = 0; if (!on || !ctx) return; step = 0; next = ctx.currentTime + 0.05;
  timer = setInterval(() => { while (next < ctx.currentTime + 0.15) { const q = step % 16, bar = Math.floor(step / 16) % 8, b = BASS[bar], t = next; if (q % 4 === 0) { tone('sine', 150, 38, 0.24, 0.55, t); } if (q === 4 || q === 12) hiss('bandpass', 1900, 1200, 0.16, 0.26, t, 0.7); if (q % 2 === 0 || hot) hiss('highpass', 7000, 8000, 0.04, 0.07, t); if (q % 4 !== 0) tone('sawtooth', b * (q % 8 === 7 ? 2 : 1), b, 0.13, 0.2, t, hot ? 900 : 420); if (hot && (q === 0 || q === 3 || q === 6 || q === 10)) tone('sawtooth', b * 8, b * 8, 0.16, 0.05, t, 1600); step++; next += 60 / (hot ? 148 : 132) / 4; } }, 40);
}
