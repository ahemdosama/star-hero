// App flow: home -> quiz -> reward -> quiz ...
import { load, save } from './progress.js';
import { configure, speak, stopSpeaking } from './speech.js';
import { unlockAudio, sfx } from './sfx.js';
import { heroSVG, setHeroMood } from './hero.js';
import { createQuiz } from './quiz.js';

const state = load();
state.stars ??= 0;   // total stars ever
state.cycle ??= 0;   // stars since last reward
// One-time: the soft child voice "Ana" was hard to hear; move back to the clearer automatic voice.
if (!state.voiceFix2) { if (/\bAna\b/.test(state.settings.voiceName)) state.settings.voiceName = ''; state.voiceFix2 = true; save(state); }
configure({ voiceName: state.settings.voiceName, voiceNameAr: state.settings.voiceNameAr, rate: state.settings.rate });

const $ = s => document.querySelector(s);
const screens = { home: $('#home'), quiz: $('#quiz'), reward: $('#reward') };
function show(name) { for (const [k, el] of Object.entries(screens)) el.classList.toggle('active', k === name); }

// background
(function buildBg() {
  const bg = $('.bg');
  for (let i = 0; i < 40; i++) {
    const s = document.createElement('i');
    s.className = 'twinkle';
    s.style.left = Math.random() * 100 + '%'; s.style.top = Math.random() * 60 + '%';
    s.style.animationDelay = (Math.random() * 4) + 's';
    bg.appendChild(s);
  }
  let d = 'M0 100 ', x = 0;
  while (x < 1000) { const w = 40 + Math.random() * 70, h = 30 + Math.random() * 60; d += `L${x} ${100 - h} L${x + w} ${100 - h} `; x += w + 4; d += `L${x - 4} 100 L${x} 100 `; }
  bg.insertAdjacentHTML('beforeend', `<svg class="city" viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="${d} L1000 100 Z" fill="#141838" opacity=".9"/></svg>`);
})();

$('#home .hero-wrap').innerHTML = heroSVG();
$('#quiz .quiz-hero').innerHTML = heroSVG();
setHeroMood($('#home .hero-wrap'), 'idle');

const starNum = $('.star-count .num');
const fill = $('.progress .fill');
function renderStars() {
  starNum.textContent = state.stars;
  fill.style.width = Math.min(100, state.cycle / state.settings.starsForReward * 100) + '%';
  $('.home-stars').textContent = state.stars ? `⭐ ${state.stars}` : '';
}
renderStars();

const quiz = createQuiz(screens.quiz, state, {
  starEl: $('.star-count'),
  onStar() {
    state.stars++; state.cycle++;
    setTimeout(() => {
      renderStars();
      const sc = $('.star-count'); sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
      if (state.stars % 5 === 0) { sfx.celebrate(); burst(); }
    }, 700);
    return state.cycle >= state.settings.starsForReward;
  },
  onReward: startReward,
});

function burst() {
  const icons = ['⭐', '✨', '🌟', '🎉'];
  for (let i = 0; i < 18; i++) {
    const b = document.createElement('div');
    b.className = 'burst'; b.textContent = icons[i % icons.length];
    b.style.left = '50%'; b.style.top = '45%';
    document.body.appendChild(b);
    const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 220;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      b.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px) rotate(${Math.random() * 360}deg)`;
      b.style.opacity = '0';
    }));
    setTimeout(() => b.remove(), 1100);
  }
}

let rewardMod = null, rewardGame = null;
async function startReward() {
  quiz.stop();
  await speak('Wow! Game time!');
  show('reward');
  try {
    rewardMod ||= await import('./reward/game.js');
    rewardGame = rewardMod.startRewardGame(screens.reward, {
      seconds: state.settings.rewardSeconds, music: true,
      onDone: endReward,
    });
  } catch (e) {
    console.error(e);
    endReward();
  }
}
function endReward() {
  try { rewardGame && rewardGame.stop(); } catch { /* already stopped */ }
  rewardGame = null;
  screens.reward.innerHTML = '';
  state.cycle = 0; save(state); renderStars();
  show('quiz');
  speak("Let's find more stars!").then(() => quiz.start());
}

$('.play-btn').addEventListener('click', () => {
  unlockAudio(); sfx.tap();
  // speechSynthesis must be triggered inside a user gesture on iOS
  speak("Let's play!");
  show('quiz');
  requestAnimationFrame(() => quiz.start());
});

$('.home-btn').addEventListener('click', () => { quiz.stop(); stopSpeaking(); show('home'); });

// Parent area: long-press the gear for 2 seconds.
const gear = $('.gear'); let holdTimer = null;
const startHold = e => { e.preventDefault(); gear.classList.add('holding'); holdTimer = setTimeout(() => { location.href = 'parent.html'; }, 2000); };
const endHold = () => { gear.classList.remove('holding'); clearTimeout(holdTimer); };
gear.addEventListener('pointerdown', startHold);
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => gear.addEventListener(t, endHold));

show('home');

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // A new version took over: reload once so the child gets it now, not on the next visit.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
