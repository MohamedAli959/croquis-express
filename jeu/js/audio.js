// Every sound is synthesised, no files. One-shots are rendered once to buffers (OfflineAudioContext), then played back:
// rich recipes, almost no work on the phone during the race. Loops (rumble, wind, city) follow the speed and the surface.
let ctx, master, sfx, musicBus, beds, timer = 0, listening = false, broken = false;
export let muted = false;
const bank = new Map(), queue = [], VOL = 0.85;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
const drive = { v: 0, surface: 'roof', steps: true, joint: 0, foot: 0, side: 1, night: 0, zip: false };

/* ---------- small synth used inside the offline renders ---------- */
const NOISE = {}; // white and brown noise, shared between renders of the same rate
function noise(c, kind) {
  const key = kind + c.sampleRate; if (NOISE[key]) return NOISE[key]; const n = Math.floor(c.sampleRate * 3), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'white') d[i] = w; else { l = (l + 0.03 * w) / 1.03; d[i] = l * 5.5; } }
  if (kind === 'brown') { const m = Math.floor(c.sampleRate * 0.25); for (let i = 0; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * (1 - k) + d[i] * k; } b.loopFrom = 0.25; } // seamless loop from 0.25 s
  return (NOISE[key] = b);
}
function kit(c, out) {
  const filt = (type, f, q = 0.8) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const env = (t, a, dur, v) => { const g = c.createGain(); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur); g.connect(out); return g; };
  const hiss = (t, dur, v, type, f1, f2 = f1, q = 0.8, a = 0.003, kind = 'white') => { const s = c.createBufferSource(), b = filt(type, f1, q); s.buffer = noise(c, kind); s.loop = true; b.frequency.setValueAtTime(f1, t); b.frequency.exponentialRampToValueAtTime(f2, t + a + dur); s.connect(b).connect(env(t, a, dur, v)); s.start(t, rnd(0.3, 2)); s.stop(t + a + dur + 0.02); };
  const tone = (t, dur, v, f1, f2 = f1, type = 'sine', a = 0.002, cut = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + a + dur); const g = env(t, a, dur, v); if (cut) o.connect(filt('lowpass', cut)).connect(g); else o.connect(g); o.start(t); o.stop(t + a + dur + 0.02); };
  // struck metal: inharmonic partials, the high ones die first
  const metal = (t, f, dur, v, parts = [1, 1.48, 2.23, 2.92, 4.15, 5.43]) => parts.forEach((p, i) => tone(t, dur / (1 + i * 0.55), v / (1 + i * 0.7), f * p * rnd(0.99, 1.01)));
  return { c, out, filt, env, hiss, tone, metal };
}
// Something driving past at v m/s, d metres away: real doppler pitch and 1/distance loudness
function pass(k, dur, v, d, make) {
  const n = 128, pitch = new Float32Array(n), gain = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * dur * v, r = Math.hypot(x, d); pitch[i] = 343 / (343 + (v * x) / r); gain[i] = Math.pow(d / r, 1.15) * Math.min(1, i / 12, (n - 1 - i) / 12); }
  const g = k.c.createGain(); g.gain.setValueCurveAtTime(gain, 0, dur); g.connect(k.out); make(g, (param, f) => param.setValueCurveAtTime(pitch.map((p) => p * f), 0, dur));
}
const engine = (k, dur, v, d, f, loud) => pass(k, dur, v, d, (g, bend) => {
  const low = k.filt('lowpass', 520, 0.7), eg = k.c.createGain(); eg.gain.value = 0.34 * loud; low.connect(eg).connect(g); for (const [m, type] of [[1, 'sawtooth'], [1.503, 'sawtooth'], [0.5, 'triangle']]) { const o = k.c.createOscillator(); o.type = type; bend(o.frequency, f * m); o.connect(low); o.start(0); o.stop(dur); }
  const s = k.c.createBufferSource(), b = k.filt('bandpass', 900, 0.5), tg = k.c.createGain(); s.buffer = noise(k.c, 'white'); s.loop = true; bend(b.frequency, 950); tg.gain.value = 0.5; s.connect(b).connect(tg).connect(g); s.start(0); s.stop(dur); // tyres on asphalt
});
const honk = (k, dur, v, d, fs) => pass(k, dur, v, d, (g, bend) => { const low = k.filt('lowpass', 2600, 1), e = k.c.createGain(); e.gain.setValueAtTime(0, 0); for (const [a, b] of [[0.12, 0.3], [0.4, dur * 0.82]]) { e.gain.setTargetAtTime(0.4, a, 0.008); e.gain.setTargetAtTime(0, b, 0.02); } low.connect(e).connect(g); for (const f of fs) { const o = k.c.createOscillator(); o.type = 'sawtooth'; bend(o.frequency, f); o.connect(low); o.start(0); o.stop(dur); } });
const roll = (k, t, dur, n, f) => { for (let i = 0; i < n; i++) { const u = t + dur * Math.pow(Math.random(), 1.6), v = 1 - (u - t) / dur; k.metal(u, rnd(...f), rnd(0.04, 0.16), 0.13 * v * v, [1, 1.7, 2.6]); } }; // debris

/* ---------- recipes: [seconds, target peak, variants, reverb 0..1, build(kit, variant)] ---------- */
const R = {
  roofstep: [0.22, 0.4, 4, 0.08, (k) => { k.hiss(0, 0.05, 0.5, 'lowpass', 900, 250); k.tone(0, 0.09, 0.7, rnd(105, 130), 70); k.metal(0.002, rnd(260, 330), 0.12, 0.13, [1, 1.9, 3.1]); k.hiss(0.03, 0.05, 0.1, 'bandpass', 2600, 1800); }],
  streetstep: [0.16, 0.34, 4, 0, (k) => { k.hiss(0, 0.045, 0.7, 'bandpass', rnd(1000, 1400), 500, 0.7); k.tone(0, 0.05, 0.4, 140, 80); k.hiss(0.025, 0.05, 0.22, 'highpass', 3200, 4200); }],
  clack: [0.42, 0.6, 3, 0.12, (k) => { for (const t of [0, 0.085]) { k.tone(t, 0.09, 0.8, 92, 48); k.hiss(t, 0.035, 0.5, 'lowpass', 1500, 300); k.metal(t, rnd(205, 225), 0.16, 0.2, [1, 2.1, 3.4, 5.2]); } }],
  lane: [0.24, 0.3, 2, 0, (k) => k.hiss(0, 0.16, 0.6, 'bandpass', 700, 1900, 1, 0.04)],
  jump: [0.36, 0.42, 2, 0, (k) => { k.hiss(0, 0.05, 0.6, 'lowpass', 700, 200); k.tone(0, 0.07, 0.5, 120, 70); k.hiss(0.02, 0.24, 0.35, 'bandpass', 480, 1500, 1, 0.05); }],
  land: [0.5, 0.75, 3, 0.15, (k) => { k.tone(0, 0.16, 1, 105, 44); k.hiss(0, 0.07, 0.7, 'lowpass', 1100, 200); k.metal(0.004, rnd(150, 175), 0.32, 0.22, [1, 1.62, 2.7, 4.1]); k.hiss(0.07, 0.08, 0.16, 'bandpass', 2300, 1500); }],
  landstreet: [0.3, 0.65, 2, 0, (k) => { k.tone(0, 0.1, 0.9, 110, 52); k.hiss(0, 0.08, 0.8, 'lowpass', 1500, 300); k.hiss(0.05, 0.1, 0.2, 'highpass', 2800); }],
  slide: [0.72, 0.42, 2, 0.05, (k) => { k.hiss(0, 0.6, 0.5, 'bandpass', 2100, 900, 0.8, 0.03); k.hiss(0, 0.55, 0.5, 'bandpass', 620, 360, 3, 0.02); for (let i = 0; i < 16; i++) k.hiss(rnd(0, 0.5), 0.02, rnd(0.1, 0.35), 'bandpass', rnd(1800, 4200), undefined, 4); k.tone(0, 0.08, 0.4, 120, 70); }],
  coin: [0.55, 0.26, 2, 0.1, (k, i) => { const f = 2093 * (1 + i * 0.02); k.hiss(0, 0.01, 0.3, 'highpass', 5000); [1, 1.503, 2.76, 4.1].forEach((p, j) => k.tone(0, 0.34 / (1 + j * 0.6), 0.4 / (1 + j), f * p)); k.tone(0.055, 0.4, 0.34, f * 1.335); }],
  crate: [0.75, 0.55, 1, 0.15, (k) => { k.hiss(0, 0.05, 0.7, 'bandpass', 900, 500, 1.2); k.tone(0, 0.08, 0.7, 190, 110, 'triangle'); k.hiss(0.09, 0.03, 0.5, 'highpass', 2500); k.metal(0.09, 620, 0.14, 0.22); [587, 880, 1175].forEach((f, i) => k.tone(0.16 + i * 0.07, 0.3, 0.2, f, f, 'triangle')); }],
  shield: [0.95, 0.5, 1, 0.3, (k) => { [220, 330, 440, 660].forEach((f, i) => k.tone(i * 0.03, 0.75, 0.24, f * 0.94, f, 'triangle', 0.09)); k.hiss(0, 0.5, 0.18, 'bandpass', 900, 4200, 2, 0.12); }],
  block: [0.9, 0.8, 2, 0.3, (k) => { k.metal(0, 392, 0.75, 0.5, [1, 1.51, 2.02, 2.98, 4.24]); k.hiss(0, 0.05, 0.8, 'bandpass', 2400, 900); k.tone(0, 0.13, 0.7, 150, 60); }],
  turbo: [1.25, 0.6, 1, 0.1, (k) => { k.hiss(0, 0.95, 0.6, 'bandpass', 380, 3000, 0.9, 0.22); k.tone(0, 0.9, 0.22, 75, 310, 'sawtooth', 0.15, 900); k.hiss(0, 0.1, 0.6, 'lowpass', 1400, 200); k.tone(0, 0.2, 0.8, 100, 42); }],
  jammer: [1, 0.42, 1, 0.1, (k) => { for (let i = 0; i < 26; i++) { const t = i * 0.032; k.tone(t, 0.02, 0.35 * (1 - i / 34), rnd(500, 3200), undefined, 'square', 0.001, 3500); if (i % 2) k.hiss(t, 0.025, 0.4, 'bandpass', rnd(1500, 5000), undefined, 3); } }],
  flash: [1.5, 0.85, 1, 0.35, (k) => { k.hiss(0, 0.32, 1, 'lowpass', 7000, 300); k.tone(0, 0.2, 1, 150, 40); k.tone(0.05, 1.2, 0.11, 3150, 3120, 'sine', 0.03); }],
  near: [0.55, 0.6, 2, 0, (k) => pass(k, 0.5, 30, 2.4, (g, bend) => { const s = k.c.createBufferSource(), b = k.filt('bandpass', 700, 0.8); s.buffer = noise(k.c, 'white'); s.loop = true; bend(b.frequency, 760); s.connect(b).connect(g); s.start(0); s.stop(0.5); })],
  impact: [0.75, 0.9, 3, 0.2, (k) => { k.tone(0, 0.2, 1, 130, 42); k.hiss(0, 0.09, 1, 'lowpass', 1700, 220); k.hiss(0.004, 0.05, 0.5, 'bandpass', 2600, 1400); k.metal(0.005, rnd(180, 210), 0.42, 0.28); }],
  fall: [1.05, 0.8, 1, 0.2, (k) => { k.hiss(0, 0.5, 0.45, 'bandpass', 420, 1500, 1, 0.25); k.tone(0.55, 0.18, 1, 100, 40); k.hiss(0.55, 0.1, 0.8, 'lowpass', 1300, 200); for (let i = 0; i < 12; i++) k.hiss(0.57 + rnd(0, 0.32), 0.03, rnd(0.1, 0.4), 'bandpass', rnd(900, 2600), undefined, 2); }],
  carhit: [1.75, 0.98, 1, 0.25, (k) => { k.hiss(0, 0.24, 0.3, 'bandpass', 2500, 2000, 9, 0.02); k.tone(0.2, 0.3, 1.2, 115, 32); k.hiss(0.2, 0.16, 1.2, 'lowpass', 2600, 180); k.metal(0.2, 142, 0.5, 0.42); k.hiss(0.21, 0.5, 0.4, 'highpass', 3200, 6000); roll(k, 0.25, 1.2, 34, [1900, 5200]); }],
  brake: [1.3, 0.5, 1, 0.15, (k) => { for (const [f, v] of [[1080, 0.3], [1610, 0.2], [2260, 0.12]]) k.hiss(0, 1, v * 6, 'bandpass', f * 1.06, f * 0.86, 40, 0.06); k.tone(0, 1, 0.1, 1100, 910, 'sawtooth', 0.08, 2600); k.hiss(0, 0.9, 0.2, 'bandpass', 700, 380, 0.8, 0.05); }],
  bell: [0.85, 0.45, 2, 0.12, (k, i) => { const f = i ? 740 : 659; [1, 2.01, 2.74, 3.76, 5.1].forEach((p, j) => k.tone(0, 0.62 / (1 + j * 0.5), 0.45 / (1 + j * 0.8), f * p)); k.hiss(0, 0.012, 0.5, 'highpass', 3000); }],
  carpass: [1.6, 0.75, 3, 0, (k, i) => engine(k, 1.6, 14, 2.6, [82, 96, 71][i], 1)],
  truckpass: [2, 0.85, 1, 0, (k) => engine(k, 2, 12, 2.9, 46, 1.7)],
  horn: [1.35, 0.62, 2, 0.12, (k, i) => honk(k, 1.35, 14, 5, i ? [349, 440] : [415, 523])],
  tram: [1.3, 0.6, 1, 0.25, (k) => { for (const t of [0, 0.19]) { [1, 2.02, 2.99, 4.21, 5.4].forEach((p, i) => k.tone(t, 0.75 / (1 + i * 0.6), 0.5 / (1 + i * 0.9), 1046 * p)); k.hiss(t, 0.01, 0.5, 'highpass', 3500); } }], // the driver's foot bell, two strokes
  cablegrab: [0.7, 0.7, 1, 0.15, (k) => { k.metal(0, 540, 0.3, 0.5, [1, 1.7, 2.6, 3.9]); k.hiss(0, 0.03, 0.8, 'bandpass', 2600, 1500); k.tone(0, 0.12, 0.6, 160, 80); k.hiss(0.03, 0.4, 0.3, 'bandpass', 1200, 3400, 4, 0.12); }],
  cableoff: [0.55, 0.5, 1, 0.1, (k) => { k.metal(0, 760, 0.18, 0.4, [1, 1.6, 2.7]); k.hiss(0, 0.35, 0.5, 'bandpass', 1700, 500, 1, 0.03); }],
  glue: [0.8, 0.6, 1, 0.05, (k) => { k.hiss(0, 0.1, 0.8, 'lowpass', 1100, 250); for (let i = 0; i < 6; i++) { const f = rnd(110, 210); k.tone(0.08 + i * 0.08, 0.09, 0.5, f, f * 1.9, 'triangle', 0.02); k.hiss(0.08 + i * 0.08, 0.05, 0.3, 'bandpass', rnd(500, 1100), undefined, 5, 0.02); } }],
  paint: [0.8, 0.65, 1, 0.08, (k) => { k.hiss(0, 0.12, 0.3, 'bandpass', 500, 1500, 1, 0.08); k.hiss(0.13, 0.13, 1, 'lowpass', 2600, 350); k.tone(0.13, 0.1, 0.6, 210, 80); for (let i = 0; i < 9; i++) k.tone(0.2 + rnd(0, 0.35), 0.035, 0.22, rnd(500, 1000), rnd(1100, 1700)); }],
  swap: [0.8, 0.5, 1, 0.25, (k) => { k.tone(0, 0.32, 0.35, 330, 990, 'triangle', 0.05); k.tone(0.14, 0.36, 0.35, 990, 330, 'triangle', 0.05); k.hiss(0, 0.5, 0.35, 'bandpass', 700, 3200, 2, 0.12); }],
  combo: [0.4, 0.4, 1, 0.12, (k) => { k.tone(0, 0.2, 0.5, 880, 880, 'triangle'); k.tone(0.06, 0.26, 0.45, 1318, 1318, 'triangle'); }],
  mission: [1.1, 0.5, 1, 0.3, (k) => [523, 659, 784, 1046].forEach((f, i) => { k.tone(i * 0.085, 0.45, 0.32, f, f, 'triangle'); k.tone(i * 0.085, 0.2, 0.1, f * 2.01); })],
  unlock: [1.3, 0.55, 1, 0.35, (k) => { k.metal(0, 880, 0.12, 0.35); k.hiss(0.05, 0.03, 0.6, 'bandpass', 2400); [659, 988, 1318, 1976].forEach((f, i) => k.tone(0.14 + i * 0.07, 0.7, 0.26, f, f, 'triangle')); k.hiss(0.2, 0.7, 0.1, 'highpass', 6500); }],
  gate: [1.6, 0.7, 1, 0.4, (k) => { k.hiss(0, 0.65, 0.7, 'bandpass', 260, 1100, 0.7, 0.35); k.hiss(0.35, 0.8, 0.4, 'lowpass', 700, 180, 0.8, 0.1); k.tone(0.3, 0.7, 0.4, 62, 48, 'sine', 0.12); }],
  trap: [0.42, 0.4, 1, 0.1, (k) => { for (const t of [0, 0.15]) { k.tone(t, 0.1, 0.5, 988, 980, 'square', 0.002, 2600); k.tone(t, 0.1, 0.3, 494, 490, 'square', 0.002, 1500); } }],
  arc: [1.3, 0.8, 2, 0.12, (k) => { const m = k.c.createGain(); m.connect(k.out); const b = kit(k.c, m); m.gain.setValueAtTime(1, 0); for (let t = 0; t < 1.1; t += rnd(0.012, 0.045)) m.gain.setValueAtTime(rnd(0.15, 1), t); b.tone(0, 1, 0.4, 100, 100, 'sawtooth', 0.004, 2400); b.tone(0, 1, 0.24, 200, 200, 'square', 0.004, 3800); b.hiss(0, 0.95, 0.5, 'highpass', 3500, 2600); for (let i = 0; i < 14; i++) k.hiss(rnd(0, 0.9), 0.014, rnd(0.4, 1), 'bandpass', rnd(2500, 6500), undefined, 1.5); k.hiss(0, 0.05, 1.1, 'highpass', 1200); }],
  barricade: [1.1, 0.95, 1, 0.25, (k) => { k.hiss(0, 0.12, 0.25, 'bandpass', 500, 1300, 1, 0.09); for (const [t, v] of [[0.16, 1], [0.29, 0.42], [0.37, 0.2]]) { k.tone(t, 0.18, v, 96, 40); k.hiss(t, 0.07, v * 0.9, 'lowpass', 2100, 260); k.metal(t, 168, 0.5 * v + 0.12, 0.34 * v); k.metal(t + 0.01, 431, 0.3, 0.16 * v); } }],
  smoke: [1.9, 0.55, 1, 0.1, (k) => { k.metal(0, 900, 0.09, 0.4, [1, 1.7, 2.9]); k.hiss(0.03, 0.05, 1, 'bandpass', 1400, 600); k.hiss(0.06, 1.6, 0.5, 'highpass', 5200, 2400, 0.6, 0.05); k.hiss(0.06, 1.4, 0.3, 'bandpass', 1500, 700, 0.7, 0.08); }],
  oil: [0.75, 0.55, 1, 0.05, (k) => { for (let i = 0; i < 9; i++) { const f = rnd(180, 520); k.tone(i * 0.045 + rnd(0, 0.03), 0.09, 0.4, f, f * 2.1); } k.hiss(0, 0.32, 0.6, 'lowpass', 1300, 380, 1, 0.02); }],
  slip: [0.6, 0.5, 1, 0, (k) => { k.hiss(0, 0.42, 0.8, 'bandpass', 900, 2400, 3, 0.03); k.tone(0, 0.35, 0.18, 380, 900, 'triangle', 0.03); }],
  decouple: [1.6, 0.92, 1, 0.3, (k) => { for (const [t, f, v] of [[0, 232, 0.8], [0.16, 148, 1]]) { k.metal(t, f, 0.8, 0.42 * v); k.tone(t, 0.16, v, 88, 40); k.hiss(t, 0.05, v, 'bandpass', 1800, 700); } k.hiss(0.22, 0.95, 0.5, 'highpass', 2600, 4600, 0.7, 0.03); roll(k, 0.2, 0.7, 12, [700, 1500]); }], // coupler, then the air hose
  checkpoint: [1, 0.4, 1, 0.35, (k) => [659, 784, 988].forEach((f, i) => { k.tone(i * 0.13, 0.55, 0.34, f, f, 'triangle'); k.tone(i * 0.13, 0.3, 0.1, f * 2); })], // station chime
  count: [0.2, 0.42, 1, 0.1, (k) => { k.tone(0, 0.12, 0.7, 784, 784, 'triangle'); k.tone(0, 0.05, 0.2, 1568); }],
  go: [0.75, 0.6, 1, 0.25, (k) => { k.tone(0, 0.5, 0.5, 1175, 1175, 'triangle'); k.tone(0, 0.5, 0.35, 1568, 1568, 'triangle'); k.hiss(0, 0.25, 0.25, 'highpass', 2500, 5000, 0.7, 0.01); k.tone(0, 0.2, 0.8, 120, 45); }],
  tap: [0.08, 0.22, 1, 0, (k) => { k.hiss(0, 0.012, 0.8, 'bandpass', 2600, 1500, 1.5); k.tone(0, 0.03, 0.4, 420, 260); }],
  out: [1.4, 0.7, 1, 0.35, (k) => { k.tone(0, 1, 0.9, 98, 36); [196, 185].forEach((f) => k.tone(0, 1, 0.24, f, f * 0.7, 'sawtooth', 0.01, 800)); k.hiss(0, 0.2, 0.5, 'lowpass', 1200, 200); }],
  win: [2.6, 0.7, 1, 0.4, (k) => { [[0, [392, 494]], [0.16, [494, 587]], [0.32, [587, 784]], [0.56, [392, 587, 784, 988]]].forEach(([t, fs], i) => fs.forEach((f) => { k.tone(t, i === 3 ? 1.5 : 0.2, 0.2, f, f, 'sawtooth', 0.012, 2600); k.tone(t, i === 3 ? 1.5 : 0.2, 0.14, f * 1.004, f * 1.004, 'sawtooth', 0.012, 2600); })); [0, 0.32, 0.56].forEach((t) => k.tone(t, 0.3, 0.8, 98, 49)); k.hiss(0.56, 1.1, 0.14, 'highpass', 6000); }],
  lose: [2.4, 0.65, 1, 0.4, (k) => { [[0, [220, 262]], [0.3, [208, 247]], [0.6, [196, 233]], [0.95, [147, 175, 220]]].forEach(([t, fs], i) => fs.forEach((f) => k.tone(t, i === 3 ? 1.2 : 0.32, 0.24, f, f * 0.99, 'sawtooth', 0.02, 1100))); k.tone(0.95, 1, 0.8, 73, 55); }],
  // the harbour, the buses, the night, the runner
  crow: [0.95, 0.4, 3, 0.3, (k, i) => { const f = [430, 470, 395][i]; for (const [t, d] of i === 1 ? [[0, 0.3], [0.42, 0.34]] : [[0, 0.36]]) { const a = k.filt('bandpass', 1350, 1.6), g = k.c.createGain(), o = k.c.createOscillator(), rough = k.c.createOscillator(), rg = k.c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.12, t + 0.06); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + d); rough.type = 'square'; rough.frequency.value = 62; rg.gain.value = 95; rough.connect(rg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.035); g.gain.setValueAtTime(0.9, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05); o.connect(a).connect(g).connect(k.out); for (const n of [o, rough]) { n.start(t); n.stop(t + d + 0.08); } k.hiss(t, d * 0.8, 0.35, 'bandpass', 1900, 1300, 2, 0.03); } }],
  splash: [1.5, 0.75, 2, 0.15, (k) => { k.tone(0, 0.16, 0.8, 130, 48); k.hiss(0, 0.35, 1, 'lowpass', 3600, 500, 0.7, 0.012); k.hiss(0.07, 0.8, 0.45, 'highpass', 2400, 4200, 0.6, 0.06); for (let i = 0; i < 16; i++) { const f = rnd(420, 1300); k.tone(0.2 + rnd(0, 0.75), 0.05, rnd(0.05, 0.2), f, f * 1.7); } }],
  boathorn: [2.6, 0.6, 1, 0.45, (k) => { for (const [f, v] of [[116, 0.5], [146.5, 0.34], [232.6, 0.18]]) { const g = k.c.createGain(), o = k.c.createOscillator(), b = k.filt('lowpass', 780, 0.9); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.95, 0); o.frequency.linearRampToValueAtTime(f, 0.18); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(v, 0.14); g.gain.setValueAtTime(v, 1.5); g.gain.linearRampToValueAtTime(0, 1.85); o.connect(b).connect(g).connect(k.out); o.start(0); o.stop(1.9); } k.hiss(0, 1.4, 0.06, 'bandpass', 900, 700, 1, 0.15); }],
  bushorn: [1, 0.55, 1, 0.12, (k) => { for (const [t, d] of [[0, 0.16], [0.26, 0.4]]) for (const f of [311, 392]) { const g = k.c.createGain(), o = k.c.createOscillator(), b = k.filt('lowpass', 1900, 1); o.type = 'sawtooth'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.015); g.gain.setValueAtTime(0.4, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.05); o.connect(b).connect(g).connect(k.out); o.start(t); o.stop(t + d + 0.06); } }],
  breath: [1.5, 0.32, 2, 0, (k, i) => { const m = i ? 1.08 : 1; for (const [t, d, f1, f2, v] of [[0, 0.24, 900, 1700, 0.5], [0.36, 0.3, 1300, 620, 0.8], [0.8, 0.2, 950, 1750, 0.4], [1.1, 0.26, 1250, 640, 0.6]]) { k.hiss(t, d * 0.55, v, 'bandpass', f1 * m, f2 * m, 1.3, d * 0.45); k.hiss(t, d * 0.5, v * 0.3, 'bandpass', 2900 * m, 2300 * m, 2, d * 0.45); } }],
  // music parts
  mkick: [0.4, 0.85, 1, 0, (k) => { k.tone(0, 0.26, 1, 135, 41); k.hiss(0, 0.012, 0.4, 'lowpass', 3500); }],
  mtom: [0.45, 0.6, 1, 0.15, (k) => { k.tone(0, 0.3, 1, 150, 84); k.hiss(0, 0.05, 0.35, 'lowpass', 1300, 300); }],
  mrail: [0.35, 0.4, 1, 0.2, (k) => { k.metal(0, 515, 0.22, 0.5, [1, 1.48, 2.23, 3.7]); k.hiss(0, 0.02, 0.6, 'bandpass', 3200); }],
  mhat: [0.09, 0.22, 1, 0, (k) => k.hiss(0, 0.045, 0.8, 'highpass', 7500)],
  msnap: [0.32, 0.5, 1, 0.25, (k) => { k.hiss(0, 0.13, 0.8, 'bandpass', 1900, 1300, 0.7); k.tone(0, 0.08, 0.5, 210, 150); }],
  mbass: [0.42, 0.55, 1, 0, (k) => { k.tone(0, 0.32, 0.6, 55, 55, 'sawtooth', 0.006, 330); k.tone(0, 0.34, 0.7, 55); }],
  mstab: [0.75, 0.35, 1, 0.4, (k) => [220, 261.6, 329.6].forEach((f) => k.tone(0, 0.42, 0.3, f, f, 'sawtooth', 0.008, 1500))],
};
const ALIAS = { corbeau: 'crow', boat: 'boathorn', bus: 'bushorn', recover: 'breath', trainhorn: 'tram', horntram: 'tram', cable: 'cablegrab', city: 'gate', hurt: 'impact', use: 'tap', trapfire: 'barricade', done: 'win', beep: 'count', carhorn: 'horn', crossing: 'bell', gun: 'near', truck: 'truckpass', oilslip: 'slip', ui: 'tap' };
export const sounds = Object.keys(R);

/* ---------- offline rendering ---------- */
const offline = (len, rate) => new (globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext)(1, Math.ceil(len * rate), rate);
const run = (c) => new Promise((ok, no) => { c.oncomplete = (e) => ok(e.renderedBuffer); try { c.startRendering()?.catch?.(no); } catch (e) { no(e); } });
const room = {};
function hall(c) { const k = c.sampleRate; if (room[k]) return room[k]; const n = Math.floor(k * 0.9), b = c.createBuffer(1, n, k), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const t = i / k, w = (Math.random() * 2 - 1) * Math.exp(-t * 6.5) * (t < 0.012 ? 0 : 1); l += (w - l) * 0.35; d[i] = l; } return (room[k] = b); }
export async function render(name, variant = 0, rate = 44100) { // also used by the test page
  const [len, peak, , wet, build] = R[name], c = offline(len + (wet ? 0.45 : 0.02), rate), bus = c.createGain(); bus.connect(c.destination);
  if (wet) { const v = c.createConvolver(), g = c.createGain(); v.buffer = hall(c); g.gain.value = wet; bus.connect(v).connect(g).connect(c.destination); }
  build(kit(c, bus), variant); const b = await run(c), d = b.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  const tail = Math.floor(rate * 0.02), k = m ? 1 / m : 0, hot = SAME.has(name) ? 0.01 : 2, top = Math.tanh(hot); // gentle saturation: body on small speakers
  for (let i = 0; i < d.length; i++) d[i] = (Math.tanh(d[i] * k * hot) / top) * peak * Math.min(1, (d.length - 1 - i) / tail); return b;
}
async function fill() { // what is needed first is rendered first; yields between sounds so the game never stutters
  const first = ['tap', 'count', 'go', 'jump', 'land', 'roofstep', 'coin', 'slide', 'clack', 'lane', 'impact', 'mkick', 'mbass', 'mhat', 'mrail', 'mtom']; queue.push(...first, ...sounds.filter((n) => !first.includes(n)));
  for (const n of queue) { const list = []; try { for (let i = 0; i < R[n][2]; i++) { list.push(await render(n, i, ctx.sampleRate)); await new Promise((ok) => setTimeout(ok, 0)); } bank.set(n, list); } catch { /* that sound stays silent */ } }
}

/* ---------- start, interruptions ---------- */
export function initAudio() { // call it from a tap, a click or a key press; later calls only wake the sound up
  if (ctx) { wake(); return; } if (broken) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) { arm(); return; } // too early: wait for the first gesture
  try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { broken = true; return; }
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.18; master = ctx.createGain(); master.gain.value = muted ? 0 : VOL; lim.connect(master).connect(ctx.destination);
  sfx = ctx.createGain(); sfx.connect(lim); musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(lim);
  const loop = (kind, type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(ctx, kind); s.loop = true; if (s.buffer.loopFrom) { s.loopStart = s.buffer.loopFrom; s.loopEnd = s.buffer.duration; } b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(lim); s.start(0, rnd(0.3, 2)); return { s, b, n: g, g: g.gain }; };
  beds = { rumble: loop('brown', 'lowpass', 150, 1), rail: loop('white', 'bandpass', 1900, 5), wind: loop('white', 'bandpass', 520, 0.6), city: loop('brown', 'bandpass', 380, 0.4), cable: loop('white', 'bandpass', 1500, 9), night: loop('white', 'bandpass', 4300, 28) };
  { const o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createGain(); o.type = 'square'; o.frequency.value = 13; g.gain.value = 0.5; m.gain.value = 0.5; o.connect(g).connect(m.gain); beds.night.b.disconnect(); beds.night.b.connect(m).connect(beds.night.n); o.start(); } // crickets
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.31; lg.gain.value = 130; lfo.connect(lg).connect(beds.wind.b.frequency); lfo.start(); // gusts
  arm(); ctx.onstatechange = () => ctx.state === 'interrupted' && arm(); wake(); fill(); clearInterval(timer); timer = setInterval(tick, 30);
}
const wake = () => { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) ctx.resume().catch(() => {}); };
function arm() { // iOS stops the sound for calls, Siri, app switches: any later touch or return to the page restarts it
  if (listening) return; listening = true; const poke = () => (ctx ? wake() : initAudio());
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, poke, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); }); addEventListener('pageshow', wake); addEventListener('focus', wake);
}
export function setMuted(m) { muted = !!m; if (master) master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.02); }

/* ---------- one-shots ---------- */
function shot(name, vol, pan, at, rate, bus, sweep) {
  const list = bank.get(name); if (!list?.length) return; const s = ctx.createBufferSource(); s.buffer = list[(Math.random() * list.length) | 0]; s.playbackRate.value = rate; const g = ctx.createGain(); g.gain.value = vol; s.connect(g); let end = g;
  if (pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.setValueAtTime(clamp(pan, -1, 1), at); if (sweep) end.pan.linearRampToValueAtTime(clamp(-pan, -1, 1), at + s.buffer.duration); g.connect(end); }
  end.connect(bus); s.start(at); s.onended = () => end.disconnect();
}
const SAME = new Set(['boathorn', 'bushorn', 'bell', 'coin', 'count', 'go', 'win', 'lose', 'checkpoint', 'trap', 'tap', 'horn', 'tram', 'mission', 'unlock', 'swap']), PASS = new Set(['carpass', 'truckpass', 'horn', 'near']), last = {};
let run_ = 0; // consecutive coins climb the scale
export function play(name, vol = 1, pan = 0) {
  if (!ctx || muted || ctx.state !== 'running' || !(vol > 0.02)) return; if (name === 'land' && drive.surface === 'street') name = 'landstreet'; name = ALIAS[name] || name; if (!R[name]) return;
  const now = ctx.currentTime, gap = now - (last[name] ?? -9); if (gap < 0.03) return; last[name] = now; let rate = SAME.has(name) ? 1 : rnd(0.95, 1.06); if (name === 'coin') { run_ = gap < 0.6 ? Math.min(run_ + 1, 12) : 0; rate = Math.pow(2, [0, 2, 4, 7, 9, 12, 12, 12, 12, 12, 12, 12, 12][run_] / 12); }
  shot(name, Math.min(vol, 1.5), pan, now, rate, sfx, PASS.has(name));
}


export const playCombo = (n) => { if (ctx && !muted && ctx.state === 'running') shot('combo', 0.9, 0, ctx.currentTime, Math.pow(2, [0, 0, 2, 4, 7, 9][clamp(n, 0, 5)] / 12), sfx); }; // higher at each step

/* ---------- speed beds, rail joints, footsteps ---------- */
// v in m/s; steps=false for a saboteur or a spectator. Call every frame, or whenever it changes; setSpeed(0) silences it all.
export function setSpeed(v, surface = drive.surface, steps = true) { drive.v = Math.max(0, v || 0); drive.surface = surface; drive.steps = steps; }
// night: 0 by day .. 1 at night (crickets, softer city). zip: true while hanging from the cable.
export function setAmbience({ night = drive.night, zip = drive.zip } = {}) { if (zip !== drive.zip && drive.v) play(zip ? 'cablegrab' : 'cableoff'); drive.night = night; drive.zip = zip; }
function tick() {
  if (ctx.state !== 'running') return; const now = ctx.currentTime, { v, surface } = drive, k = clamp(v / 22, 0, 1.3), roof = surface === 'roof', air = surface === 'air', to = (p, x, s = 0.12) => p.setTargetAtTime(x, now, s);
  to(beds.rumble.g, v ? (roof ? 0.32 : air ? 0.17 : 0.07) * (0.35 + 0.65 * k) : 0); to(beds.rumble.b.frequency, 90 + 110 * k); beds.rumble.s.playbackRate.setTargetAtTime(0.7 + 0.4 * k, now, 0.2);
  to(beds.rail.g, v ? (roof ? 0.022 : 0.008) * k : 0); to(beds.wind.g, v ? (air ? 0.2 : roof ? 0.12 : 0.05) * k * k : 0); to(beds.wind.b.frequency, 380 + 420 * k + (air ? 200 : 0)); to(beds.city.g, v ? (roof ? 0.05 : 0.22) * (1 - 0.5 * drive.night) : 0, 0.3);
  to(beds.night.g, v ? 0.1 * drive.night : 0, 0.8); to(beds.cable.g, v && drive.zip ? 0.5 : 0, 0.05); to(beds.cable.b.frequency, 1100 + 900 * k);
  if (v < 1) { drive.joint = drive.foot = 0; return; }
  if (!drive.joint) drive.joint = now + 0.2; if (drive.joint < now - 0.5) drive.joint = now; while (drive.joint < now + 0.06) { if (surface !== 'street') shot('clack', (air ? 0.22 : 0.42) * rnd(0.8, 1), rnd(-0.25, 0.25), Math.max(now, drive.joint), rnd(0.94, 1.04), sfx); drive.joint += 18 / v; } // one joint every 18 m
  if (!drive.steps || air || drive.zip) { drive.foot = now + 0.05; return; } if (!drive.foot || drive.foot < now - 0.3) drive.foot = now; while (drive.foot < now + 0.06) { drive.side *= -1; shot(roof ? 'roofstep' : 'streetstep', rnd(0.5, 0.68), drive.side * 0.12, Math.max(now, drive.foot), rnd(0.93, 1.07), sfx); drive.foot += 1 / clamp(2.2 + v * 0.11, 2.6, 5); }
}

/* ---------- music: 126 bpm, a train groove (long, short-short) that thickens with the danger ---------- */
let mtimer = 0, step = 0, next = 0, heat = 0;
const LINE = [0, 0, 0, 3, 0, 0, -2, -4]; // one bass note per bar, semitones from A
export function music(on, intensity = heat) {
  heat = clamp(intensity, 0, 1); if (!ctx) return; const now = ctx.currentTime;
  if (!on) { clearInterval(mtimer); mtimer = 0; musicBus.gain.setTargetAtTime(0, now, 0.15); return; }
  musicBus.gain.setTargetAtTime(0.36 + 0.16 * heat, now, 0.3); if (mtimer) return; step = 0; next = now + 0.06; mtimer = setInterval(beat, 40);
}
function beat() {
  if (ctx.state !== 'running') return; const now = ctx.currentTime; if (next < now - 0.3) next = now + 0.05; const hit = (n, v, semi = 0, pan = 0) => shot(n, v, pan, next, Math.pow(2, semi / 12), musicBus);
  while (next < now + 0.14) {
    const q = step % 16, bar = Math.floor(step / 16) % 8, note = LINE[bar], fill_ = bar === 7 && q >= 12;
    if (q === 0 || q === 6 || q === 10 || (heat > 0.6 && q % 4 === 0)) hit('mkick', q ? 0.75 : 1);
    if (q % 4 === 0 || q % 4 === 3) hit('mbass', q % 4 ? 0.55 : 0.85, note + (q === 15 ? 12 : 0)); if (heat > 0.35 && q % 4 === 2) hit('mbass', 0.5, note);
    if (q % 2 === 0) hit('mhat', q % 4 === 2 ? 0.8 : 0.4, 0, 0.25); else if (heat > 0.5) hit('mhat', 0.3, 0, 0.25);
    if (q === 3 || q === 11 || (heat > 0.4 && q === 14)) hit('mrail', 0.45, q === 11 ? -3 : 0, -0.3); if (heat > 0.2 && (q === 4 || q === 12)) hit('msnap', 0.55 + 0.3 * heat);
    if (bar % 2 && (q === 7 || q === 9)) hit('mtom', 0.6, q === 9 ? -4 : 0, 0.2); if (fill_) hit('mtom', 0.7, (12 - q) * 2); if (heat > 0.65 && (q === 0 || q === 3 || q === 6)) hit('mstab', 0.6, note);
    step++; next += 60 / (126 + 10 * heat) / 4;
  }
}
