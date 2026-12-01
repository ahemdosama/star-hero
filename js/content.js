// Content engine: items, spoken prompts, and look-alike distractors.
// Pure module (no DOM) so it can be tested with node.

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// Spelled-out letter names so the voice reads them clearly.
const NAMES = {
  A: 'ay', B: 'bee', C: 'see', D: 'dee', E: 'ee', F: 'eff', G: 'jee', H: 'aitch',
  I: 'eye', J: 'jay', K: 'kay', L: 'ell', M: 'em', N: 'en', O: 'oh', P: 'pee',
  Q: 'cue', R: 'ar', S: 'ess', T: 'tee', U: 'you', V: 'vee', W: 'double you',
  X: 'ex', Y: 'why', Z: 'zee',
};

// Letters that SOUND alike: never put one with the target (voice could be unclear).
// B/D is deliberately allowed (parent wants that look-alike challenge).
const SOUND_ALIKE_LETTERS = ['BP', 'BV', 'PV', 'DT', 'PT', 'TV', 'CZ', 'GZ', 'MN',
  'FS', 'SX', 'FX', 'IY', 'AJ', 'AK', 'JK', 'QU'];

// Pairs that look identical in many fonts: never together (unfair, not "hard").
const IDENTICAL = [['l', 'I'], ['l', '1'], ['I', '1'], ['O', '0'], ['o', '0']];

// Look-alike map by displayed glyph.
const LOOK = {
  b: 'dpqh', d: 'bqpa', p: 'qbdg', q: 'pdgb', m: 'wnh', n: 'uhm', u: 'nvw', h: 'nbk',
  i: 'ljt', l: 'itf', j: 'ig', t: 'fli', f: 'tl', e: 'cao', a: 'oed', c: 'eo', o: 'cae',
  g: 'qpy', k: 'hx', r: 'nv', s: 'zc', v: 'wyu', w: 'vm', x: 'ky', y: 'vxg', z: 'sx',
  B: 'DPRE', D: 'OBP', E: 'FB', F: 'EP', C: 'GO', G: 'COQ', O: 'QCDG', Q: 'OG',
  M: 'WNH', W: 'MV', N: 'MZH', H: 'NA', I: 'LTJ', L: 'IJ', J: 'LI', K: 'XR',
  R: 'PBK', P: 'RBF', U: 'VJ', V: 'UWY', X: 'KY', Y: 'VX', Z: 'NS', S: 'Z', T: 'IJ', A: 'HV',
};

// ---- Arabic letters (isolated forms) ----
export const ARABIC = [...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'];
const AR_NAMES = {
  'ا': 'الألف', 'ب': 'الباء', 'ت': 'التاء', 'ث': 'الثاء', 'ج': 'الجيم', 'ح': 'الحاء', 'خ': 'الخاء',
  'د': 'الدال', 'ذ': 'الذال', 'ر': 'الراء', 'ز': 'الزاي', 'س': 'السين', 'ش': 'الشين', 'ص': 'الصاد',
  'ض': 'الضاد', 'ط': 'الطاء', 'ظ': 'الظاء', 'ع': 'العين', 'غ': 'الغين', 'ف': 'الفاء', 'ق': 'القاف',
  'ك': 'الكاف', 'ل': 'اللام', 'م': 'الميم', 'ن': 'النون', 'ه': 'الهاء', 'و': 'الواو', 'ي': 'الياء',
};
// Arabic letters whose NAMES sound close for a child: never with the target.
const SOUND_ALIKE_AR = ['تط', 'دض', 'ذز', 'ذظ', 'زظ', 'سص', 'هح', 'كق', 'ثس'];
// Look-alikes (same body, different dots) — the hard part of Arabic.
const LOOK_AR = {
  'ب': 'تثني', 'ت': 'بثني', 'ث': 'تبنش', 'ن': 'بتثي', 'ي': 'بتن', 'ج': 'حخ', 'ح': 'جخ', 'خ': 'حجغ',
  'د': 'ذر', 'ذ': 'دز', 'ر': 'زدو', 'ز': 'رذ', 'س': 'شص', 'ش': 'سث', 'ص': 'ضط', 'ض': 'صظ',
  'ط': 'ظص', 'ظ': 'طض', 'ع': 'غ', 'غ': 'عف', 'ف': 'قغ', 'ق': 'فو', 'ك': 'لا', 'ل': 'كا',
  'م': 'هو', 'ه': 'م', 'و': 'رقم', 'ا': 'ل',
};

// Numbers that sound alike (thirteen/thirty ...).
const SOUND_ALIKE_NUMS = [];
for (let d = 3; d <= 9; d++) SOUND_ALIKE_NUMS.push([10 + d, d * 10]);

export const MIN_NUM = 1;
export const MAX_NUM = 100;

export function allItems(modes = { numbers: true, upper: true, lower: true, arabic: true }) {
  const out = [];
  if (modes.numbers) for (let n = MIN_NUM; n <= MAX_NUM; n++) out.push('num:' + n);
  if (modes.upper) for (const L of LETTERS) out.push('up:' + L);
  if (modes.lower) for (const L of LETTERS) out.push('lo:' + L.toLowerCase());
  if (modes.arabic) for (const L of ARABIC) out.push('ar:' + L);
  return out;
}

/** Language of the item's voice: 'ar' or 'en'. */
export function langOf(id) { return id.startsWith('ar:') ? 'ar' : 'en'; }

export function parse(id) {
  const [kind, v] = id.split(':');
  return { kind, value: v };
}

/** Text shown on the card. */
export function glyph(id) { return parse(id).value; }

/** Spoken prompt, e.g. "Find capital, bee." */
export function promptText(id) {
  const { kind, value } = parse(id);
  if (kind === 'num') return `Find the number ${value}.`;
  if (kind === 'ar') return `أين حرف ${AR_NAMES[value]}؟`;
  const name = NAMES[value.toUpperCase()];
  return kind === 'up' ? `Find capital ${name}.` : `Find small ${name}.`;
}

/** Short name used in praise / reveal, e.g. "capital bee". */
export function spokenName(id) {
  const { kind, value } = parse(id);
  if (kind === 'num') return value;
  if (kind === 'ar') return 'حرف ' + AR_NAMES[value];
  const name = NAMES[value.toUpperCase()];
  return (kind === 'up' ? 'capital ' : 'small ') + name;
}

function idOfGlyph(g) {
  if (/^\d+$/.test(g)) return 'num:' + g;
  if (ARABIC.includes(g)) return 'ar:' + g;
  return (g === g.toUpperCase() ? 'up:' : 'lo:') + g;
}

function soundAlike(a, b) {
  const pa = parse(a), pb = parse(b);
  if ((pa.kind === 'ar') !== (pb.kind === 'ar')) return false;
  if (pa.kind === 'ar') return SOUND_ALIKE_AR.some(s => s === pa.value + pb.value || s === pb.value + pa.value);
  const aNum = pa.kind === 'num', bNum = pb.kind === 'num';
  if (aNum !== bNum) return false;
  if (aNum) {
    const x = +pa.value, y = +pb.value;
    return SOUND_ALIKE_NUMS.some(([p, q]) => (x === p && y === q) || (x === q && y === p));
  }
  const A = pa.value.toUpperCase(), B = pb.value.toUpperCase();
  if (A === B) return false; // same letter, other case: allowed ("capital" vs "small")
  return SOUND_ALIKE_LETTERS.some(s => s === A + B || s === B + A);
}

function identicalLook(a, b) {
  const ga = glyph(a), gb = glyph(b);
  return IDENTICAL.some(([p, q]) => (ga === p && gb === q) || (ga === q && gb === p));
}

/** True if `cand` may appear next to `target` and the other chosen cards. */
export function allowed(target, cand, chosen = []) {
  if (cand === target || chosen.includes(cand)) return false;
  if (soundAlike(target, cand)) return false;
  if (identicalLook(target, cand)) return false;
  return !chosen.some(c => identicalLook(c, cand));
}

function numberLookAlikes(n) {
  const s = String(n), out = new Set();
  if (s.length === 2) out.add(+(s[1] + s[0]));
  out.add(+s.replace(/[69]/g, c => (c === '6' ? '9' : '6')));
  for (const d of [-1, 1, -10, 10, 11, -11]) out.add(n + d);
  const tens = Math.floor(n / 10), ones = n % 10;
  for (let k = 0; k < 3; k++) {
    out.add(tens * 10 + ((ones + 1 + k * 3) % 10));
    out.add(((tens + 1 + k * 2) % 10) * 10 + ones);
  }
  if (n < 10) [n * 10 + n, n + 10 * ((n + 1) % 10)].forEach(x => out.add(x));
  out.delete(n);
  return [...out].filter(x => x >= MIN_NUM && x <= MAX_NUM);
}

function letterLookAlikes(id) {
  const g = glyph(id), out = [];
  const other = g === g.toUpperCase() ? g.toLowerCase() : g.toUpperCase();
  out.push(other);
  for (const c of LOOK[g] || '') { out.push(c); }
  for (const c of LOOK[other] || '') { out.push(c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()); }
  return out.map(idOfGlyph);
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Build a choice set: target + (count-1) distractors, shuffled.
 * Look-alikes first (hard), then random fill from the same family.
 */
export function buildChoices(target, count = 6, rng = Math.random) {
  const { kind } = parse(target);
  const isNum = kind === 'num', isAr = kind === 'ar';
  const chosen = [];
  let look;
  if (isAr) {
    const all = [...(LOOK_AR[parse(target).value] || '')].map(c => 'ar:' + c);
    look = [...all.slice(0, 2), ...shuffle(all.slice(2), rng)];
  } else if (isNum) {
    const all = numberLookAlikes(+parse(target).value);
    const [first, ...rest] = all; // reversed digits / 6-9 swap come first: always include
    const swap = all[1];
    look = [first, swap, ...shuffle(rest.slice(1), rng)].map(n => 'num:' + n);
  } else {
    const all = letterLookAlikes(target);
    // other case + top 2 look-alikes stay first, rest shuffled
    look = [...all.slice(0, 3), ...shuffle(all.slice(3), rng)];
  }
  // Use up to ~2/3 look-alikes so it stays hard but not all identical-ish.
  const lookQuota = Math.max(2, Math.round((count - 1) * 0.67));
  for (const c of look) {
    if (chosen.length >= lookQuota) break;
    if (allowed(target, c, chosen)) chosen.push(c);
  }
  const pool = shuffle(isNum ? allItems({ numbers: true }) : isAr ? allItems({ arabic: true }) : allItems({ upper: true, lower: true }), rng);
  for (const c of pool) {
    if (chosen.length >= count - 1) break;
    if (allowed(target, c, chosen)) chosen.push(c);
  }
  return shuffle([target, ...chosen], rng);
}

/** Seedable RNG for tests. */
export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const _test = { soundAlike, identicalLook };
