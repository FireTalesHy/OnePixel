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
export const sfx = {
  click: () => tone(660, 0.05, { vol: 0.03 }),
  gen: (tier) => { tone(320 + tier * 90, 0.08, { vol: 0.04 }); if (tier >= 1) tone(480 + tier * 120, 0.1, { at: 0.06, vol: 0.04 }); },
  reveal: (tier) => { const base = [0, 0, 523, 587, 659, 784, 880, 1047][tier] || 523; [0, 4, 7, 12].forEach((s, i) => tone(base * 2 ** (s / 12), 0.25, { at: i * 0.09, type: 'triangle', vol: 0.06 })); },
  build: () => tone(110, 1.2, { type: 'sawtooth', vol: 0.03, slide: 500 }),
  fuse: () => { tone(200, 0.3, { type: 'triangle', slide: 600, vol: 0.06 }); tone(900, 0.2, { at: 0.3, type: 'triangle', vol: 0.05 }); },
  fail: () => tone(180, 0.2, { slide: -80, vol: 0.04 }),
  buy: () => { tone(880, 0.06, { vol: 0.04 }); tone(1320, 0.08, { at: 0.06, vol: 0.04 }); },
  badge: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { at: i * 0.08, type: 'triangle', vol: 0.05 })),
};
