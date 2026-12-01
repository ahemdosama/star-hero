// Text-to-speech wrapper. English + Arabic. Prefers child / female voices, speaks slowly.

const PREFERRED = {
  en: [
    // Clear, loud adult female voices first (the child voice "Ana" was too soft).
    /jenny.*natural/i, /aria.*natural/i, /(ava|emma|michelle|sonia|libby).*natural/i, // Edge natural
    /samantha|karen|moira|tessa|serena/i,  // Apple
    /google us english/i, /google uk english female/i, // Android / Chrome
    /zira|hazel|susan/i,      // Windows classic
    /female/i,
  ],
  ar: [
    /زارية|zariyah/i, /سلمى|salma/i,  // Edge natural female: Saudi, Egypt
    /فاطمة|ليلى|أمينة|رنا|سناء|نورا|إيمان|منى|عائشة|أمل|أماني|ريم|مريم|fatima|amina|layla|laila|mouna|noura|sana|rana|hoda|mariam/i,
    /google.*(العربية|arabic)/i,
    /female/i,
  ],
};

let voices = [];
function refresh() {
  if (!('speechSynthesis' in globalThis)) return;
  voices = speechSynthesis.getVoices();
}
if ('speechSynthesis' in globalThis) {
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

const ofLang = lang => voices.filter(v => v.lang.toLowerCase().startsWith(lang));

export function listVoices(lang = 'en') { refresh(); return ofLang(lang).map(v => v.name); }
export function hasVoice(lang) { refresh(); return ofLang(lang).length > 0; }

export function chooseVoice(preferredName = '', lang = 'en') {
  refresh();
  const list = ofLang(lang);
  if (preferredName) {
    const v = list.find(v => v.name === preferredName);
    if (v) return v;
  }
  for (const re of PREFERRED[lang] || []) {
    const v = list.find(v => re.test(v.name));
    if (v) return v;
  }
  return list[0] || null;
}

let opts = { voiceName: '', voiceNameAr: '', rate: 0.8 };
export function configure(o) { opts = { ...opts, ...o }; }

/** Speak text; resolves when done (or after a timeout if TTS is silent/unavailable). */
export function speak(text, { rate = opts.rate, pitch, interrupt = true, lang = 'en' } = {}) {
  pitch ??= lang === 'ar' ? 1.15 : 1.0; // Arabic sounded good raised; English is clearer at normal pitch
  return new Promise(resolve => {
    if (!('speechSynthesis' in globalThis)) return resolve();
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = chooseVoice(lang === 'ar' ? opts.voiceNameAr : opts.voiceName, lang);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    u.rate = rate; u.pitch = pitch; u.volume = 1;
    const fallback = setTimeout(resolve, 1500 + text.length * 120);
    u.onend = u.onerror = () => { clearTimeout(fallback); resolve(); };
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() { if ('speechSynthesis' in globalThis) speechSynthesis.cancel(); }

const PRAISE = {
  en: ['Great job, {n}!', 'Super, {n}!', 'You got it, {n}!', 'Amazing, {n}!', 'Well done, {n}!', 'Awesome, {n}!'],
  ar: ['أحسنت يا {n}!', 'ممتاز يا {n}!', 'برافو يا {n}!', 'رائع يا {n}!', 'شاطر يا {n}!'],
};
export function praise(name, rng = Math.random, lang = 'en') {
  const list = PRAISE[lang] || PRAISE.en;
  const p = list[Math.floor(rng() * list.length)];
  return name ? p.replace('{n}', name) : p.replace(lang === 'ar' ? ' يا {n}' : ', {n}', '');
}

// Short phrases used by the quiz, per language.
export const PHRASES = {
  en: {
    tryAgain: p => `Try again. ${p}`,
    hint: n => `Here it is! Tap ${n}.`,
    yes: n => `Yes! That is ${n}.`,
    left: k => `${k} more ${k === 1 ? 'star' : 'stars'} to the game!`,
  },
  ar: {
    tryAgain: p => `حاول مرة أخرى. ${p}`,
    hint: n => `ها هو! اضغط على ${n}.`,
    yes: n => `نعم! هذا ${n}.`,
    left: k => `باقي ${k} ${k === 1 ? 'نجمة' : 'نجوم'} للعبة!`,
  },
};
