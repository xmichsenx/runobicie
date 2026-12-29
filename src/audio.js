// Wszystkie dźwięki syntezowane w WebAudio – bez plików.
let ac = null, master, musicBus, sfxBus, noiseBuf, vol = { master: 0.7, music: 0.7, sfx: 1, mute: false }, musicOn = false, timer = 0;
export function initAudio() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ac.destination);
  master = ac.createGain(); master.connect(comp);
  musicBus = ac.createGain(); musicBus.connect(master); sfxBus = ac.createGain(); sfxBus.connect(master); applyVol(0);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// v: { master, music, sfx: 0..1, mute }
export function setVolume(v) { Object.assign(vol, v); applyVol(0.02); }
function applyVol(ramp) {
  if (!ac) return;
  for (const [bus, v] of [[master, vol.mute ? 0 : vol.master], [musicBus, vol.music * 0.5], [sfxBus, vol.sfx]]) ramp ? bus.gain.setTargetAtTime(v, ac.currentTime, ramp) : (bus.gain.value = v);
}
export const musicPlaying = () => musicOn;

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function out(pan, bus) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); p.connect(bus || sfxBus); return p; }
function tone(type, f0, f1, dur, peak, { t = ac.currentTime, a = 0.005, pan = 0, bus, lp } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, a, peak, dur); let n = o; if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; } n.connect(g).connect(out(pan, bus)); o.start(t); o.stop(t + dur + a + 0.05);
}
function noise(type, f0, f1, q, dur, peak, { t = ac.currentTime, a = 0.005, pan = 0, bus } = {}) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  env(g, t, a, peak, dur); s.connect(f).connect(g).connect(out(pan, bus)); s.start(t, Math.random()); s.stop(t + dur + a + 0.05);
}
const S = {
  spark: (v, pan) => { tone('square', 1500, 380, 0.13, 0.16 * v, { pan }); noise('highpass', 3000, 6000, 1, 0.1, 0.18 * v, { pan }); },
  disarm: (v, pan) => { tone('sawtooth', 900, 130, 0.25, 0.22 * v, { pan, lp: 2600 }); noise('bandpass', 2600, 500, 2, 0.22, 0.4 * v, { pan }); },
  ice: (v, pan) => { [1900, 2500, 3300].forEach((f, i) => tone('triangle', f, f * 0.7, 0.3, 0.12 * v, { pan, t: ac.currentTime + i * 0.035 })); noise('highpass', 5000, 2500, 1, 0.3, 0.2 * v, { pan }); },
  fire: (v, pan) => { noise('lowpass', 300, 1600, 1, 0.45, 0.7 * v, { pan, a: 0.05 }); tone('sawtooth', 90, 190, 0.35, 0.25 * v, { pan, lp: 500 }); },
  bolt: (v, pan) => { noise('highpass', 900, 3000, 0.7, 0.35, 0.8 * v, { pan }); tone('sawtooth', 2400, 60, 0.22, 0.32 * v, { pan }); noise('lowpass', 700, 60, 1, 0.9, 0.6 * v, { pan, t: ac.currentTime + 0.05 }); },
  shield: (v, pan) => { tone('sine', 300, 620, 0.4, 0.3 * v, { pan, a: 0.03 }); tone('triangle', 602, 1240, 0.5, 0.12 * v, { pan, a: 0.05 }); },
  heal: (v, pan) => [523, 659, 784, 1046].forEach((f, i) => tone('sine', f, f, 0.45, 0.15 * v, { pan, t: ac.currentTime + i * 0.08 })),
  void: (v, pan) => { tone('sawtooth', 50, 130, 0.9, 0.4 * v, { pan, lp: 420, a: 0.1 }); tone('sine', 420, 55, 0.9, 0.3 * v, { pan }); },
  boom: (v, pan) => { noise('lowpass', 1700, 70, 0.8, 0.8, 1.1 * v, { pan }); tone('sine', 130, 34, 0.55, 0.9 * v, { pan }); },
  hit: (v, pan) => { noise('bandpass', 1300, 350, 1, 0.12, 0.7 * v, { pan }); tone('square', 260, 80, 0.11, 0.25 * v, { pan }); },
  crit: () => { tone('square', 880, 1320, 0.09, 0.14); tone('square', 1320, 1760, 0.16, 0.14, { t: ac.currentTime + 0.07 }); },
  hurt: () => { tone('sawtooth', 210, 70, 0.22, 0.4, { lp: 900 }); noise('lowpass', 900, 200, 1, 0.16, 0.7); },
  block: (v, pan) => { tone('triangle', 1250, 700, 0.35, 0.3 * v, { pan }); tone('triangle', 1870, 1100, 0.3, 0.18 * v, { pan }); },
  reflect: (v, pan) => { tone('triangle', 900, 2400, 0.25, 0.35 * v, { pan }); tone('square', 1800, 3600, 0.14, 0.1 * v, { pan }); },
  fizzle: () => { noise('bandpass', 900, 200, 3, 0.25, 0.4); tone('square', 170, 90, 0.18, 0.12); },
  deny: () => { tone('square', 150, 140, 0.09, 0.14); tone('square', 110, 100, 0.13, 0.14, { t: ac.currentTime + 0.1 }); },
  dash: (v) => noise('bandpass', 500, 2600, 1.2, 0.2, 0.45 * v, { a: 0.03 }),
  jump: () => noise('bandpass', 350, 800, 1.5, 0.12, 0.3, { a: 0.02 }),
  land: (v) => noise('lowpass', 420, 90, 1, 0.13, 0.6 * v),
  step: (v, pan) => noise('lowpass', 520 + Math.random() * 300, 150, 1.2, 0.06, 0.17 * v, { pan }),
  ui: () => tone('square', 520, 700, 0.05, 0.09), start: () => { tone('sawtooth', 110, 440, 0.4, 0.25, { lp: 1800 }); noise('lowpass', 400, 3000, 1, 0.4, 0.4, { a: 0.2 }); },
  beep: () => tone('square', 440, 440, 0.12, 0.16), go: () => { tone('square', 880, 880, 0.35, 0.18); noise('lowpass', 2000, 100, 1, 0.5, 0.6); },
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone('sawtooth', f, f, 0.35, 0.16, { t: ac.currentTime + i * 0.11, lp: 2600 })),
  lose: () => [392, 370, 311, 196].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.5, 0.2, { t: ac.currentTime + i * 0.2, lp: 1300 })),
};
export function sfx(name, v = 1, pan = 0) { if (ac && ac.state === 'running') S[name]?.(v, pan); }

// szmer podczas rysowania runy
let dr = null;
export function drawHum(on, speed = 0, pitch = 0) {
  if (!ac) return;
  if (on && !dr) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 5; g.gain.value = 0; o.connect(f).connect(g).connect(sfxBus); o.start(); dr = { o, f, g }; }
  if (dr) { const t = ac.currentTime; if (on) { dr.o.frequency.setTargetAtTime(150 + pitch * 200, t, 0.05); dr.f.frequency.setTargetAtTime(500 + speed * 2200, t, 0.05); dr.g.gain.setTargetAtTime(0.03 + Math.min(1, speed) * 0.13, t, 0.04); } else { const d = dr; dr = null; d.g.gain.setTargetAtTime(0, t, 0.05); d.o.stop(t + 0.4); } }
}

// --- muzyka: pustynny riff ---
function pluck(f, t, v) {
  const N = Math.round(ac.sampleRate / f), len = Math.floor(ac.sampleRate * 1.1), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = i < N ? Math.random() * 2 - 1 : (d[i - N] + d[i - N + 1]) * 0.4975;
  const s = ac.createBufferSource(), g = ac.createGain(), w = ac.createWaveShaper(); w.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 128 - 1) * 2.6)); s.buffer = b; g.gain.value = v; s.connect(w).connect(g).connect(out((Math.random() - 0.5) * 0.5, musicBus)); s.start(t);
}
const E2 = 82.41, st = (n) => E2 * 2 ** (n / 12);
const RIFF = [[0, 0, 12, 0, 1, 0, 10, 7], [0, 0, 12, 0, 13, 12, 10, 8], [5, 5, 17, 5, 8, 5, 12, 10], [1, 1, 13, 1, 8, 7, 5, 1]];
let step = 0, next = 0;
export function music(on) {
  musicOn = on;
  if (on && ac && !timer) { next = ac.currentTime + 0.1; step = 0; timer = setInterval(tick, 60); }
  if (!on && timer) { clearInterval(timer); timer = 0; }
}
function tick() {
  if (!ac || ac.state !== 'running') return;
  if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.18) {
    const bar = Math.floor(step / 16) % 8, s = step % 16, t = next, r = RIFF[bar % 4];
    if (s % 2 === 0) { const n = r[s / 2]; if (n !== 0 || s % 4 === 0) pluck(st(n), t, 0.3); }
    if (s === 0 || s === 7 || s === 10) tone('sine', 120, 38, 0.2, 0.9, { t, bus: musicBus });
    if (s === 4 || s === 12) { noise('bandpass', 1800, 900, 0.7, 0.16, 0.7, { t, bus: musicBus }); }
    if (s % 2 === 0 && bar > 1) noise('highpass', 7000, 8000, 1, 0.035, s % 4 ? 0.22 : 0.12, { t, bus: musicBus });
    if (s === 0) tone('sawtooth', st(r[0]) / 2, st(r[0]) / 2, 1.3, 0.3, { t, lp: 210, bus: musicBus });
    if (bar >= 4 && s % 4 === 2) pluck(st([24, 25, 29, 31, 32, 31, 29, 25][(step >> 2) % 8]), t, 0.12);
    next += 60 / 104 / 4; step++;
  }
}
