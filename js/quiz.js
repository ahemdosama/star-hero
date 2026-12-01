// Quiz screen: shows cards, speaks prompt, handles taps, awards stars.
import { allItems, glyph, promptText, spokenName, buildChoices, langOf } from './content.js';
import { pickNext, choiceCount, recordAnswer, save } from './progress.js';
import { speak, stopSpeaking, praise, PHRASES } from './speech.js';
import { sfx } from './sfx.js';
import { setHeroMood } from './hero.js';

const wait = ms => new Promise(r => setTimeout(r, ms));

export function createQuiz(root, state, { onStar, onReward, starEl }) {
  const cardsEl = root.querySelector('.cards');
  const speakBtn = root.querySelector('.speak-btn');
  const heroEl = root.querySelector('.quiz-hero');
  const recent = [];
  let target = null, picks = [], wrongs = 0, busy = false, running = false, token = 0;

  function layout(n) {
    const r = cardsEl.getBoundingClientRect();
    const ratio = (r.width || 1) / (r.height || 1);
    let best = 3, bestSize = 0;
    for (let cols = 2; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const size = Math.min(r.width / cols, r.height / rows);
      if (size > bestSize) { bestSize = size; best = cols; }
    }
    cardsEl.style.setProperty('--cols', ratio > 0 ? best : 3);
  }

  async function sayPrompt() {
    if (!target) return;
    speakBtn.classList.add('talking');
    await speak(promptText(target), { lang: langOf(target) });
    speakBtn.classList.remove('talking');
  }

  async function next() {
    const my = ++token;
    const pool = allItems(state.settings.modes);
    target = pickNext(state, pool, Math.random, recent);
    recent.push(target); if (recent.length > 6) recent.shift();
    picks = []; wrongs = 0; busy = false;
    const choices = buildChoices(target, choiceCount(state, target));
    cardsEl.innerHTML = '';
    layout(choices.length);
    choices.forEach((id, i) => {
      const b = document.createElement('button');
      const g = glyph(id);
      b.className = 'card' + (langOf(id) === 'ar' ? ' ar' : ''); b.dataset.id = id; b.dataset.len = g.length;
      b.style.animationDelay = (i * 40) + 'ms';
      b.setAttribute('aria-label', g);
      b.innerHTML = `<span>${g}</span>`;
      cardsEl.appendChild(b);
    });
    setHeroMood(heroEl, 'idle');
    await wait(450);
    if (my === token && running) sayPrompt();
  }

  async function onTap(e) {
    const card = e.target.closest('.card');
    if (!card || busy || !running) return;
    const id = card.dataset.id;
    picks.push(id);
    if (id === target) {
      busy = true;
      const firstTry = wrongs === 0;
      recordAnswer(state, target, picks);
      card.classList.remove('hint'); card.classList.add('right');
      sfx.correct(); setHeroMood(heroEl, 'cheer');
      let rewardNow = false;
      const lang = langOf(target), P = PHRASES[lang];
      if (firstTry) {
        flyStar(card);
        rewardNow = onStar();             // main returns true when reward is due
        const left = state.settings.starsForReward - state.cycle;
        let line = praise(lang === 'ar' ? state.settings.childNameAr : state.settings.childName, Math.random, lang);
        if (!rewardNow && left > 0 && left <= 3) line += ' ' + P.left(left);
        save(state);
        await speak(line, { lang });
      } else {
        save(state);
        await speak(P.yes(spokenName(target)), { lang });
      }
      await wait(250);
      if (!running) return;
      if (rewardNow) onReward(); else next();
    } else {
      wrongs++;
      card.classList.add('wrong');
      sfx.wrong(); setHeroMood(heroEl, 'think');
      const lang = langOf(target), P = PHRASES[lang];
      if (wrongs >= 2) {
        const t = cardsEl.querySelector(`.card[data-id="${CSS.escape(target)}"]`);
        t && t.classList.add('hint');
        speak(P.hint(spokenName(target)), { lang });
      } else {
        speak(P.tryAgain(promptText(target)), { lang });
      }
    }
  }

  function flyStar(fromEl) {
    const s = document.createElement('div');
    s.className = 'flying-star'; s.textContent = '⭐';
    const a = fromEl.getBoundingClientRect(), b = starEl.getBoundingClientRect();
    s.style.left = (a.left + a.width / 2 - 24) + 'px';
    s.style.top = (a.top + a.height / 2 - 24) + 'px';
    document.body.appendChild(s);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      s.style.transform = `translate(${b.left - a.left - a.width / 2 + 24}px, ${b.top - a.top - a.height / 2 + 12}px) scale(.6)`;
      s.style.opacity = '.3';
    }));
    setTimeout(() => { s.remove(); sfx.star(); }, 700);
  }

  if (/[?&]test\b/.test(location.search)) globalThis.__quizTarget = () => target;

  const onResize = () => { const n = cardsEl.children.length; if (n) layout(n); };
  const onSpeak = () => { sfx.tap(); sayPrompt(); };

  return {
    start() {
      running = true;
      cardsEl.addEventListener('click', onTap);
      speakBtn.addEventListener('click', onSpeak);
      addEventListener('resize', onResize);
      next();
    },
    stop() {
      running = false; token++;
      stopSpeaking();
      cardsEl.removeEventListener('click', onTap);
      speakBtn.removeEventListener('click', onSpeak);
      removeEventListener('resize', onResize);
    },
  };
}
