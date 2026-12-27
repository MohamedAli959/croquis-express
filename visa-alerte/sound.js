function beep() {
  const ctx = new AudioContext();
  for (let i = 0; i < 12; i++) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * 0.4;
    osc.frequency.value = i % 2 ? 660 : 880;
    gain.gain.value = 0.4;
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.25);
  }
}
chrome.runtime.onMessage.addListener((m) => { if (m.type === 'beep') beep(); });
beep();
