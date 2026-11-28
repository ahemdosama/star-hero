// Tiny WebAudio sound effects, all generated in code.
let ctx = null;
export function unlockAudio() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio */ }
}

function tone(freq, dur, { type = 'sine', vol = 0.18, at = 0, slide = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  tap() { tone(660, 0.06, { type: 'triangle', vol: 0.08 }); },
  correct() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, { type: 'triangle', at: i * 0.08 })); },
  wrong() { tone(220, 0.22, { type: 'sine', vol: 0.12, slide: -60 }); },
  star() { tone(1046, 0.12, { type: 'sine', vol: 0.1 }); tone(1568, 0.16, { type: 'sine', vol: 0.08, at: 0.07 }); },
  celebrate() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.16, { type: 'square', vol: 0.06, at: i * 0.09 }));
  },
};
