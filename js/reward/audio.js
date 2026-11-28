// Generated chiptune music + sound effects (WebAudio oscillators only, no files).

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Original 4-bar loop (MIDI notes, 0 = rest), one entry per eighth note.
const MELODY = [
  72, 0, 76, 79, 76, 0, 72, 74, 76, 76, 74, 72, 74, 0, 67, 0,
  72, 0, 76, 79, 81, 0, 79, 76, 77, 76, 74, 76, 72, 0, 0, 0,
];
const BASS_ROOTS = [48, 45, 41, 43]; // C, Am, F, G (one per bar)

export function createAudio(musicOn) {
  let ac = null, master = null, musicGain = null, noise = null;
  let timer = 0, nextT = 0, step = 0, dead = false;
  const EIGHTH = 60 / 132 / 2;

  function init() {
    if (ac || dead) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; return; }
    master = ac.createGain();
    master.gain.value = 0.55;
    master.connect(ac.destination);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.45;
    musicGain.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (musicOn) {
      nextT = ac.currentTime + 0.08;
      timer = setInterval(schedule, 30);
    }
  }

  function tone(f, t0, dur, type, vol, dest = master, f2 = 0) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  function hiss(t0, dur, vol, freq, ftype = 'highpass', dest = master) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise;
    f.type = ftype; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t0); s.stop(t0 + dur + 0.03);
  }

  function playStep(i, t0) {
    const m = MELODY[i];
    if (m) tone(mtof(m), t0, EIGHTH * 0.85, 'square', 0.07, musicGain);
    const root = BASS_ROOTS[Math.floor(i / 8) % 4];
    tone(mtof(i % 2 ? root + 12 : root), t0, EIGHTH * 0.8, 'triangle', 0.16, musicGain);
    if (i % 4 === 0) tone(130, t0, 0.12, 'sine', 0.35, musicGain, 45);
    if (i % 2 === 1) hiss(t0, 0.04, 0.05, 7000, 'highpass', musicGain);
  }

  function schedule() {
    if (!ac || dead) return;
    if (nextT < ac.currentTime - 0.2) nextT = ac.currentTime + 0.05; // resync after tab sleep
    while (nextT < ac.currentTime + 0.15) {
      playStep(step, nextT);
      nextT += EIGHTH;
      step = (step + 1) % MELODY.length;
    }
  }

  function sfx(name) {
    if (!ac || dead || ac.state !== 'running') return;
    const t = ac.currentTime + 0.005;
    switch (name) {
      case 'throw':
        hiss(t, 0.12, 0.18, 2500, 'bandpass');
        tone(500, t, 0.1, 'triangle', 0.08, master, 1500);
        break;
      case 'hit':
        tone(620, t, 0.14, 'square', 0.12, master, 160);
        hiss(t, 0.07, 0.25, 1800, 'lowpass');
        break;
      case 'pop':
        tone(280, t, 0.12, 'sine', 0.25, master, 900);
        [84, 88, 91].forEach((m, k) => tone(mtof(m), t + 0.07 + k * 0.06, 0.1, 'triangle', 0.12));
        break;
      case 'bonus':
        [76, 79, 84, 88, 91, 96].forEach((m, k) => tone(mtof(m), t + k * 0.055, 0.12, 'square', 0.07));
        break;
      case 'wave':
        [72, 76, 79].forEach((m, k) => tone(mtof(m), t + k * 0.09, 0.14, 'square', 0.07));
        tone(mtof(84), t + 0.27, 0.35, 'square', 0.07);
        break;
      case 'end':
        [79, 76, 72, 76, 79, 84].forEach((m, k) => tone(mtof(m), t + k * 0.11, k === 5 ? 0.5 : 0.12, 'square', 0.08));
        break;
    }
  }

  return {
    unlock() {
      const ua = navigator.userActivation;
      if (ua && !ua.hasBeenActive && !ua.isActive) return; // no real gesture yet
      init();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    // Start right away only if the page already had a user gesture (avoids autoplay warnings).
    tryAuto() {
      if (navigator.userActivation) this.unlock();
    },
    sfx,
    fadeMusic() {
      if (timer) { clearInterval(timer); timer = 0; }
      if (ac && musicGain) {
        const t = ac.currentTime;
        musicGain.gain.cancelScheduledValues(t);
        musicGain.gain.setValueAtTime(musicGain.gain.value, t);
        musicGain.gain.linearRampToValueAtTime(0, t + 0.4);
      }
    },
    destroy() {
      dead = true;
      if (timer) { clearInterval(timer); timer = 0; }
      if (ac) { ac.close().catch(() => {}); ac = null; }
    },
  };
}
