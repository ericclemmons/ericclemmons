// Everything is synthesised; there are no sound files.
const snd = {
  on: true, last: {},
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(); c.resume();
    this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 7; this.muf = c.createBiquadFilter(); this.muf.type = 'lowpass'; this.muf.frequency.value = 18000; this.muf.connect(comp); comp.connect(this.out); this.out.connect(c.destination);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.eng = c.createGain(); this.eng.gain.value = 0; this.engF = c.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 700; this.engF.Q.value = 3; this.engF.connect(this.eng); this.eng.connect(this.muf); this.osc = [['sawtooth', 1, 0.3], ['sawtooth', 1.507, 0.18], ['square', 0.5, 0.25]].map(([t, k, g]) => { const o = c.createOscillator(), G = c.createGain(); o.type = t; G.gain.value = g; o.connect(G); G.connect(this.engF); o.start(); return { o, k }; });
    const w = c.createBufferSource(); w.buffer = b; w.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.5; this.wind = c.createGain(); this.wind.gain.value = 0; w.connect(wf); wf.connect(this.wind); this.wind.connect(this.muf); w.start();
    const r = c.createBufferSource(); r.buffer = b; r.loop = true; r.playbackRate.value = 0.35; const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 420; this.fire = c.createGain(); this.fire.gain.value = 0; r.connect(rf); rf.connect(this.fire); this.fire.connect(this.muf); r.start();
  },
  hush(h) { if (this.ctx) this.out.gain.setTargetAtTime(h || !this.on ? 0 : 0.8, this.ctx.currentTime, 0.05); },
  mute(m) { this.on = !m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.03); },
  gate(k, ms) { const t = performance.now(); if (t - (this.last[k] || -1e9) < ms) return false; this.last[k] = t; return true; },
  frame(spd, driving, ts, burning, gas = true) {
    if (!this.ctx) return; const t = this.ctx.currentTime, gears = [0, 20, 32, 45, 58, 80]; let g = 0; while (g < 4 && spd > gears[g + 1]) g++; const rev = 0.35 + 0.65 * (spd - gears[g] * 0.6) / (gears[g + 1] - gears[g] * 0.6), f = 50 + rev * 118;
    for (const { o, k } of this.osc) o.frequency.setTargetAtTime(f * k * (0.35 + 0.65 * ts), t, 0.04); this.engF.frequency.setTargetAtTime(500 + rev * 1700, t, 0.05); this.eng.gain.setTargetAtTime(driving ? (gas ? 0.2 : 0.07) : 0, t, 0.08); this.wind.gain.setTargetAtTime(driving ? spd / 66 * 0.12 : 0, t, 0.1); this.fire.gain.setTargetAtTime(Math.min(0.5, burning * 0.07) * (this.wet ? 0.35 : 1), t, 0.2); this.muf.frequency.setTargetAtTime(ts < 0.6 ? 900 + ts * 5000 : 18000, t, 0.08); this.ts = ts;
  },
  burst(type, f0, f1, dur, vol, rate = 1, q = 0.7) { const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.playbackRate.value = rate; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(this.muf); s.start(t, Math.random() * 0.8); s.stop(t + dur); },
  tone(type, f0, f1, dur, vol, at = 0, raw = false) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(raw ? this.out : this.muf); o.start(t); o.stop(t + dur + 0.02); },
  // Blood mode: a thump, a splash and the spatter coming down after it.
  splat(size, near) {
    if (!this.gate('boom', 55)) return; const k = (0.4 + Math.min(size, 2.4) * 0.35) * near, slow = (this.ts || 1) < 0.6 ? 1.6 : 1; this.tone('sine', 120, 34, (0.32 + size * 0.15) * slow, k * 1.2); this.burst('lowpass', 2600, 240, (0.34 + size * 0.16) * slow, k * 1.5, 0.9, 1.2); this.burst('bandpass', 420, 1500, 0.2 * slow, k * 1.1, 0.8, 4);
    for (let i = 0; i < 9; i++) { const at = (0.16 + Math.random() * 0.75) * slow, f = 380 + Math.random() * 900; this.tone('sine', f, f * (1.7 + Math.random()), 0.05, k * 0.13, at); }
  },
  boom(size, near) { if (this.wet) return this.splat(size, near); if (!this.gate('boom', 55)) return; const k = (0.4 + Math.min(size, 2.4) * 0.35) * near, slow = (this.ts || 1) < 0.6 ? 1.8 : 1; this.burst('lowpass', 1500, 60, (0.9 + size * 0.5) * slow, k * 1.5, 0.7); this.tone('sine', 105, 26, (0.6 + size * 0.35) * slow, k * 1.3); this.burst('highpass', 1800, 5000, 0.18, k * 0.35); },
  hit(m, near) { if (!this.gate('hit', 45)) return; const v = Math.min(1, m / 16) * near; this.burst('bandpass', 1500 + Math.random() * 900, 350, 0.24, v * 1.1, 1, 0.8); this.tone('square', 180 + Math.random() * 90, 60, 0.16, v * 0.35); if (m > 6) for (const f of [713, 1190, 1874]) this.tone('triangle', f * (0.9 + Math.random() * 0.2), f * 0.8, 0.22, v * 0.09); if (m > 8) this.burst('highpass', 4200, 7600, 0.5, v * 0.2); },
  tick(p) { if (this.gate('tick', 48)) this.tone('square', 1250 + p * 900, 1250 + p * 900, 0.03, 0.035, 0, true); },
  horn(s) { if (!this.gate('horn', 300)) return; const f = 330 + s * 120; for (const k of [1, 1.26]) this.tone('sawtooth', f * k, f * k * 0.94, 0.55 + s * 0.4, 0.05); },
  // The siren of the nearest responder still on its way. `v` is how close it is, 0 to 1; 0 lets it wind down.
  siren(v) {
    const c = this.ctx; if (!c) return; const t = c.currentTime; if (!v) { if (this.sir) { const q = this.sir; this.sir = null; q.g.gain.setTargetAtTime(0, t, 0.35); q.o.frequency.setTargetAtTime(420, t, 0.5); q.all.forEach(o => o.stop(t + 2)); } return; }
    if (!this.sir) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 940; l.frequency.setValueAtTime(0.26, t); l.frequency.setValueAtTime(2.7, t + 4.5); lg.gain.value = 330; l.connect(lg); lg.connect(o.frequency); f.type = 'bandpass'; f.Q.value = 1.1; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.muf); o.start(t); l.start(t); this.sir = { g, f, o, all: [o, l] }; }
    this.sir.g.gain.setTargetAtTime(0.008 + 0.05 * v * v, t, 0.2); this.sir.f.frequency.setTargetAtTime(560 + 700 * v, t, 0.3);
  },
  // A parked car's alarm, set off by a blast.
  alarm(near) { if (!this.gate('alarm', 3800)) return; const f = 760 + Math.random() * 380, two = Math.random() < 0.5; for (let i = 0; i < 11; i++) this.tone('square', f * (two && i % 2 ? 0.76 : 1), f * (two ? (i % 2 ? 0.76 : 1) : 1.3), 0.2, 0.045 * near, 0.7 + i * 0.34); },
  token(x) { [660, 880, 1320, ...(x ? [1760] : [])].forEach((f, i) => this.tone('triangle', f, f, 0.16, 0.2, i * 0.06, true)); },
  ready() { [440, 660, 440, 660].forEach((f, i) => this.tone('square', f, f, 0.08, 0.07, i * 0.09, true)); },
  medal(n) { [523, 659, 784, 1047].slice(0, n + 1).forEach((f, i) => { this.tone('sawtooth', f, f, 0.4, 0.09, i * 0.12, true); this.tone('triangle', f / 2, f / 2, 0.45, 0.14, i * 0.12, true); }); },
};
