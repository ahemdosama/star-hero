// Text-to-speech wrapper. Prefers a child / female English voice, speaks slowly.

const PREFERRED = [
  /ana.*natural/i,          // Edge: Microsoft Ana (child voice)
  /jenny|aria|libby|sonia|ava.*natural|emma.*natural/i, // Edge natural female
  /samantha|karen|moira|tessa|serena/i,  // Apple
  /google uk english female/i, /google us english/i,
  /zira|hazel|susan/i,      // Windows classic
  /female/i,
];

let voices = [];
function refresh() {
  if (!('speechSynthesis' in globalThis)) return;
  voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
}
if ('speechSynthesis' in globalThis) {
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

export function listVoices() { refresh(); return voices.map(v => v.name); }

export function chooseVoice(preferredName = '') {
  refresh();
  if (preferredName) {
    const v = voices.find(v => v.name === preferredName);
    if (v) return v;
  }
  for (const re of PREFERRED) {
    const v = voices.find(v => re.test(v.name));
    if (v) return v;
  }
  return voices[0] || null;
}

let opts = { voiceName: '', rate: 0.8 };
export function configure(o) { opts = { ...opts, ...o }; }

/** Speak text; resolves when done (or after a timeout if TTS is silent/unavailable). */
export function speak(text, { rate = opts.rate, pitch = 1.15, interrupt = true } = {}) {
  return new Promise(resolve => {
    if (!('speechSynthesis' in globalThis)) return resolve();
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = chooseVoice(opts.voiceName);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
    u.rate = rate; u.pitch = pitch;
    const fallback = setTimeout(resolve, 1500 + text.length * 120);
    u.onend = u.onerror = () => { clearTimeout(fallback); resolve(); };
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() { if ('speechSynthesis' in globalThis) speechSynthesis.cancel(); }

const PRAISE = ['Great job, {n}!', 'Super, {n}!', 'You got it, {n}!', 'Amazing, {n}!', 'Well done, {n}!', 'Awesome, {n}!'];
export function praise(name, rng = Math.random) {
  const p = PRAISE[Math.floor(rng() * PRAISE.length)];
  return name ? p.replace('{n}', name) : p.replace(', {n}', '');
}
