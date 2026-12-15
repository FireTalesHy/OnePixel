// Petits sons 8-bit générés à la volée (aucun fichier à charger).
let ac = null;
export const sound = { on: true };
function ctx() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur, { type = 'square', vol = 0.05, at = 0, slide = 0 } = {}) {
  const a = ctx(); if (!a || !sound.on) return;
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
const TICK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5, divine: 6, transcendent: 7 };
function noise(dur, vol = 0.08, at = 0) {
  const a = ctx(); if (!a || !sound.on) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 900;
  src.buffer = buf; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start(a.currentTime + at);
}
export const sfx = {
  tick: (rarity) => tone(900 + (TICK[rarity] || 0) * 140, 0.025, { vol: 0.018 }),
  step: (t) => { tone(260 * 2 ** (t * 2 / 12), 0.22, { type: 'triangle', vol: 0.06 }); tone(520 * 2 ** (t * 2 / 12), 0.12, { at: 0.04, vol: 0.025 }); },
  boom: (tier) => { tone(140, 0.7, { type: 'sine', vol: 0.12 + tier * 0.01, slide: -100 }); noise(0.5 + tier * 0.1, 0.05 + tier * 0.01); if (tier >= 6) [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.6, { at: 0.2 + i * 0.05, type: 'sine', vol: 0.025 })); },
  whoosh: () => noise(0.6, 0.05),
  coin: (i) => tone(1500 + (i % 6) * 120, 0.05, { type: 'square', vol: 0.02 }),
  lucky: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.12, { at: i * 0.06, type: 'triangle', vol: 0.05 })),
  superroll: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, { at: i * 0.05, type: 'triangle', vol: 0.05 })); noise(0.4, 0.04, 0.3); },
  levelup: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.25, { at: i * 0.1, type: 'square', vol: 0.035 }); tone(f * 2, 0.2, { at: i * 0.1 + 0.03, type: 'triangle', vol: 0.03 }); }),
  click: () => tone(660, 0.05, { vol: 0.03 }),
  gen: (tier) => { tone(320 + tier * 90, 0.08, { vol: 0.04 }); if (tier >= 1) tone(480 + tier * 120, 0.1, { at: 0.06, vol: 0.04 }); },
  reveal: (tier) => { const base = [0, 0, 523, 587, 659, 784, 880, 1047][tier] || 523; [0, 4, 7, 12].forEach((s, i) => tone(base * 2 ** (s / 12), 0.25, { at: i * 0.09, type: 'triangle', vol: 0.06 })); },
  build: () => tone(110, 1.2, { type: 'sawtooth', vol: 0.03, slide: 500 }),
  fuse: () => { tone(200, 0.3, { type: 'triangle', slide: 600, vol: 0.06 }); tone(900, 0.2, { at: 0.3, type: 'triangle', vol: 0.05 }); },
  fail: () => tone(180, 0.2, { slide: -80, vol: 0.04 }),
  buy: () => { tone(880, 0.06, { vol: 0.04 }); tone(1320, 0.08, { at: 0.06, vol: 0.04 }); },
  badge: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { at: i * 0.08, type: 'triangle', vol: 0.05 })),
};
