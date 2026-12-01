// Progress + adaptive picker. Pure functions on a plain state object,
// plus a tiny storage adapter (localStorage in browser, injectable in tests).

export const DEFAULT_SETTINGS = {
  childName: '',          // set on parent page; stored on this device only
  voiceName: '',          // '' = auto (prefer child/female English voice)
  voiceNameAr: '',        // '' = auto (prefer female Arabic voice)
  childNameAr: '',        // name in Arabic letters for Arabic praise
  rate: 0.8,
  starsForReward: 10,
  rewardSeconds: 75,
  minChoices: 6,
  maxChoices: 9,
  modes: { numbers: true, upper: true, lower: true, arabic: true },
};

export function newState() {
  return { version: 1, items: {}, confusions: {}, sessions: [], settings: structuredClone(DEFAULT_SETTINGS) };
}

export function itemStat(state, id) {
  return state.items[id] || { seen: 0, correct: 0, wrong: 0, box: 0, last: 0 };
}

/**
 * Record one finished question.
 * @param picks  ids tapped in order; last one is the target. Wrong picks precede it.
 */
export function recordAnswer(state, target, picks, now = Date.now()) {
  const s = { ...itemStat(state, target) };
  const wrongPicks = picks.filter(p => p !== target);
  s.seen++;
  s.last = now;
  if (wrongPicks.length === 0) { s.correct++; s.box = Math.min(4, s.box + 1); }
  else { s.wrong++; s.box = 0; }
  state.items[target] = s;
  for (const w of wrongPicks) {
    const k = `${target}>${w}`;
    state.confusions[k] = (state.confusions[k] || 0) + 1;
  }
  const sess = currentSession(state, now);
  sess.end = now;
  if (wrongPicks.length === 0) sess.correct++; else sess.wrong++;
  return wrongPicks.length === 0;
}

const SESSION_GAP = 30 * 60 * 1000;
export function currentSession(state, now = Date.now()) {
  let s = state.sessions[state.sessions.length - 1];
  if (!s || now - s.end > SESSION_GAP) {
    s = { start: now, end: now, correct: 0, wrong: 0 };
    state.sessions.push(s);
    if (state.sessions.length > 200) state.sessions.shift();
  }
  return s;
}

/**
 * Pick next target: ~50% weak, ~30% new, ~20% review. Avoids the last `avoid` ids.
 */
export function pickNext(state, pool, rng = Math.random, recent = []) {
  const fresh = pool.filter(id => !recent.includes(id));
  const usable = fresh.length ? fresh : pool;
  const weak = [], neu = [], review = [];
  for (const id of usable) {
    const s = itemStat(state, id);
    if (s.seen === 0) neu.push(id);
    else if (s.box === 0 || s.wrong >= s.correct) weak.push(id);
    else review.push(id);
  }
  const r = rng();
  let order = r < 0.5 ? [weak, neu, review] : r < 0.8 ? [neu, weak, review] : [review, weak, neu];
  const bucket = order.find(b => b.length);
  if (bucket === weak) {
    // Most-missed first, with some randomness.
    weak.sort((a, b) => score(state, b) - score(state, a));
    const top = weak.slice(0, Math.min(5, weak.length));
    return top[Math.floor(rng() * top.length)];
  }
  if (bucket === review) {
    review.sort((a, b) => itemStat(state, a).box - itemStat(state, b).box || itemStat(state, a).last - itemStat(state, b).last);
    const top = review.slice(0, Math.min(8, review.length));
    return top[Math.floor(rng() * top.length)];
  }
  return bucket[Math.floor(rng() * bucket.length)];
}

function score(state, id) {
  const s = itemStat(state, id);
  return s.wrong * 2 - s.correct + (1 - s.box);
}

/** More cards for items he knows well: box 0-1 → min, up to max. */
export function choiceCount(state, id) {
  const { minChoices: lo, maxChoices: hi } = state.settings;
  const box = itemStat(state, id).box;
  return Math.max(lo, Math.min(hi, lo + box - 1));
}

/** Report data for the parent page. */
export function report(state) {
  const rows = Object.entries(state.items).map(([id, s]) => ({
    id, ...s, accuracy: s.seen ? s.correct / s.seen : 0,
  }));
  const weak = rows.filter(r => r.wrong > 0 && r.box <= 1).sort((a, b) => b.wrong - a.wrong);
  const mastered = rows.filter(r => r.box >= 3);
  const confusions = Object.entries(state.confusions)
    .map(([k, n]) => { const [target, picked] = k.split('>'); return { target, picked, n }; })
    .sort((a, b) => b.n - a.n);
  const totals = rows.reduce((t, r) => ({ correct: t.correct + r.correct, wrong: t.wrong + r.wrong }), { correct: 0, wrong: 0 });
  return { rows, weak, mastered, confusions, totals, sessions: state.sessions };
}

// ---- storage ----
const KEY = 'starhero.v1';
export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return newState();
    const s = JSON.parse(raw);
    s.settings = { ...structuredClone(DEFAULT_SETTINGS), ...s.settings };
    s.settings.modes = { ...DEFAULT_SETTINGS.modes, ...(s.settings.modes || {}) };
    s.items ||= {}; s.confusions ||= {}; s.sessions ||= [];
    return s;
  } catch { return newState(); }
}
export function save(state, storage = globalThis.localStorage) {
  try { storage && storage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
