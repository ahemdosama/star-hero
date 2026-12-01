import { load, save, report, itemStat, newState } from './progress.js';
import { allItems, glyph, spokenName, LETTERS, ARABIC } from './content.js';
import { listVoices, chooseVoice, configure, speak, praise, hasVoice } from './speech.js';

let state = load();
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function level(id) {
  const s = itemStat(state, id);
  if (!s.seen) return 0;
  if (s.box === 0 || s.wrong >= s.correct) return 1;
  if (s.box <= 1) return 2;
  if (s.box <= 3) return 3;
  return 4;
}
const label = id => (id.startsWith('num') || id.startsWith('ar') ? '' : id.startsWith('up') ? 'capital ' : 'small ') + glyph(id);

function render() {
  const r = report(state);
  const total = r.totals.correct + r.totals.wrong;
  const acc = total ? Math.round(r.totals.correct / total * 100) : 0;
  const mins = Math.round(r.sessions.reduce((t, s) => t + (s.end - s.start), 0) / 60000);
  const kpi = (v, t) => `<div class="kpi"><b>${v}</b><span>${t}</span></div>`;
  $('#kpis').innerHTML = [
    kpi(state.stars || 0, 'stars earned'), kpi(total, 'questions answered'), kpi(acc + '%', 'right first time'),
    kpi(r.mastered.length + ' / ' + allItems().length, 'mastered'), kpi(r.weak.length, 'need practice'), kpi(mins + ' min', 'total play time'),
  ].join('');

  $('#weak').innerHTML = r.weak.length
    ? `<table><tr><th>Item</th><th>Right</th><th>Wrong</th><th>Last seen</th></tr>${r.weak.slice(0, 20).map(w =>
      `<tr><td class="g">${esc(label(w.id))}</td><td>${w.correct}</td><td>${w.wrong}</td><td>${new Date(w.last).toLocaleDateString()}</td></tr>`).join('')}</table>`
    : '<p class="empty">Nothing yet — great!</p>';

  $('#conf').innerHTML = r.confusions.length
    ? `<table><tr><th>Asked for</th><th>Tapped</th><th>Times</th></tr>${r.confusions.slice(0, 20).map(c =>
      `<tr><td class="g">${esc(label(c.target))}</td><td class="g">${esc(label(c.picked))}</td><td>${c.n}</td></tr>`).join('')}</table>`
    : '<p class="empty">No mix-ups recorded yet.</p>';

  const cells = ids => ids.map(id => {
    const s = itemStat(state, id);
    const tip = s.seen ? `${spokenName(id)}: ${s.correct} right, ${s.wrong} wrong` : `${spokenName(id)}: not seen yet`;
    return `<div class="cell" data-s="${level(id)}" title="${esc(tip)}">${esc(glyph(id))}</div>`;
  }).join('');
  $('#mapNums').innerHTML = cells(allItems({ numbers: true }));
  $('#mapUp').innerHTML = cells(LETTERS.map(l => 'up:' + l));
  $('#mapLo').innerHTML = cells(LETTERS.map(l => 'lo:' + l.toLowerCase()));
  $('#mapAr').innerHTML = cells(ARABIC.map(l => 'ar:' + l));

  const ss = [...r.sessions].reverse().slice(0, 15);
  $('#sessions').innerHTML = ss.length
    ? `<table><tr><th>When</th><th>Minutes</th><th>Right</th><th>Wrong</th></tr>${ss.map(s =>
      `<tr><td>${new Date(s.start).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${Math.max(1, Math.round((s.end - s.start) / 60000))}</td><td>${s.correct}</td><td>${s.wrong}</td></tr>`).join('')}</table>`
    : '<p class="empty">No sessions yet.</p>';
}

// ---- settings ----
const form = $('#settings');
function fillVoiceSelect(sel, lang, current) {
  const names = listVoices(lang), auto = chooseVoice('', lang);
  sel.innerHTML = `<option value="">Automatic${auto ? ' (' + esc(auto.name) + ')' : lang === 'ar' ? ' — no Arabic voice on this device' : ''}</option>` +
    names.map(n => `<option ${n === current ? 'selected' : ''}>${esc(n)}</option>`).join('');
}
function fillVoices() {
  fillVoiceSelect($('#voice'), 'en', state.settings.voiceName);
  fillVoiceSelect($('#voiceAr'), 'ar', state.settings.voiceNameAr);
  $('#noAr').hidden = hasVoice('ar');
}
function fillForm() {
  const s = state.settings;
  for (const k of ['childName', 'childNameAr', 'rate', 'starsForReward', 'rewardSeconds', 'minChoices', 'maxChoices']) form.elements[k].value = s[k];
  for (const k of ['numbers', 'upper', 'lower', 'arabic']) form.elements[k].checked = !!s.modes[k];
  $('#rateOut').textContent = (+s.rate).toFixed(2);
  fillVoices();
}
const clamp = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
let savedTimer;
form.addEventListener('input', () => {
  const f = form.elements, s = state.settings;
  s.childName = f.childName.value.trim().slice(0, 20);
  s.childNameAr = f.childNameAr.value.trim().slice(0, 20);
  s.voiceName = f.voiceName.value;
  s.voiceNameAr = f.voiceNameAr.value;
  s.rate = clamp(f.rate.value, 0.5, 1.1, 0.8);
  s.starsForReward = clamp(f.starsForReward.value, 3, 30, 10);
  s.rewardSeconds = clamp(f.rewardSeconds.value, 20, 300, 75);
  s.minChoices = clamp(f.minChoices.value, 3, 9, 6);
  s.maxChoices = Math.max(s.minChoices, clamp(f.maxChoices.value, 3, 9, 9));
  const modes = { numbers: f.numbers.checked, upper: f.upper.checked, lower: f.lower.checked, arabic: f.arabic.checked };
  if (!modes.numbers && !modes.upper && !modes.lower && !modes.arabic) { modes.numbers = true; f.numbers.checked = true; }
  s.modes = modes;
  $('#rateOut').textContent = s.rate.toFixed(2);
  save(state);
  configure({ voiceName: s.voiceName, voiceNameAr: s.voiceNameAr, rate: s.rate });
  const el = $('#saved'); el.classList.add('show'); clearTimeout(savedTimer); savedTimer = setTimeout(() => el.classList.remove('show'), 1200);
});
$('#testVoice').addEventListener('click', () => {
  configure({ voiceName: state.settings.voiceName, voiceNameAr: state.settings.voiceNameAr, rate: state.settings.rate });
  speak(`Find small bee. ${praise(state.settings.childName)}`);
});
$('#testVoiceAr').addEventListener('click', () => {
  configure({ voiceName: state.settings.voiceName, voiceNameAr: state.settings.voiceNameAr, rate: state.settings.rate });
  speak(`أين حرف الباء؟ ${praise(state.settings.childNameAr, Math.random, 'ar')}`, { lang: 'ar' });
});
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', fillVoices);

// ---- data ----
$('#export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `star-hero-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#import').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data.items !== 'object') throw new Error('bad file');
    if (!confirm('Replace the progress on this device with the imported file?')) return;
    localStorage.setItem('starhero.v1', JSON.stringify(data));
    state = load(); fillForm(); render();
  } catch { alert('That file is not a Star Hero progress file.'); }
  e.target.value = '';
});
$('#reset').addEventListener('click', () => {
  if (!confirm('Delete ALL stars and progress on this device? Settings are kept.')) return;
  const settings = state.settings;
  state = newState(); state.settings = settings; state.stars = 0; state.cycle = 0;
  save(state); render();
});

fillForm();
render();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // A new version took over: reload once so the child gets it now, not on the next visit.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
