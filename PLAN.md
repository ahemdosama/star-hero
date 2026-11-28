# Star Hero – Project Plan

A free web game (laptop + phone) for a 5-year-old. It teaches numbers 1–100 and letters (capital and small). A slow, friendly voice asks him to find an item, and each correct answer earns a star. After 10 stars a knife-throwing reward game opens for about 75 seconds, then the quiz starts again. A parent page shows a full report, and the quiz adjusts to focus on his mistakes.

## 1. Architecture (fixed decisions)
- **Stack:** plain HTML, CSS and JS ES modules. No build step and no npm dependencies. Hosted on **GitHub Pages**, which requires a public repo.
- **Graphics:** CSS and SVG for the UI. Canvas 2D for the reward game. All sounds are made in code with the WebAudio API, so there are no copyrighted assets.
- **Voice:** the browser's speechSynthesis. Picks a female English voice, rate about 0.8. The parent can choose the voice.
- **Storage:** localStorage, on the device only. Nothing is sent anywhere.
- **Hero:** an original spider-style hero drawn as SVG. No Marvel or Spider-Man IP, and nothing copied from Hit Master: original names, art and levels.

```
index.html            app shell: home / quiz / reward screens
parent.html           report + settings
css/app.css
js/main.js            screen flow
js/content.js         items, prompts, distractor engine (pure, tested)
js/progress.js        stats, adaptive picker, storage (pure + storage adapter, tested)
js/speech.js          TTS wrapper
js/sfx.js             WebAudio effects + reward music
js/quiz.js            quiz screen UI
js/hero.js            hero SVG + animations
js/reward/game.js     reward game (contract below)
reward-test.html      standalone harness for the reward game
tests/*.test.mjs      node --test
manifest.webmanifest, sw.js, icons/   (PWA)
```

**Reward game contract (the only coupling):**
```js
// js/reward/game.js
export function startRewardGame(container, { seconds = 75, music = true, onDone }) // -> { stop() }
// Fills `container` (a full-screen div) with a canvas, handles resize + touch/mouse,
// shows its own countdown, calls onDone() exactly once when time is up.
```

## 2. Learning rules
- **Items:** `num:1`…`num:100`, `up:A`…`up:Z`, `lo:a`…`lo:z`.
- **Prompts:** "Find the number sixty-nine", "Find capital B", "Find small b". Letter names are spelled out for the voice ("bee") so it reads them clearly.
- **Choices:** 6–9, more as he gets better. Distractors **look alike but must not sound alike**.
  - Letters, look-alike: b d p q, m w, n u h, i l j t I L 1, M W N, E F, C G O Q, the same letter in the other case (s/S, c/C).
  - Letters, never in the same set: sound-alike pairs B-P, B-V, P-V, D-T, P-T, T-V, C-Z, G-Z, M-N, F-S, S-X, F-X, I-Y, A-J, A-K, J-K, Q-U (B-D allowed on purpose); look-identical l/I/1, O/0.
  - Numbers, look-alike: reversed digits (69/96, 12/21), 6/9 swaps, same tens or ones digit, ±1, ±10.
  - Numbers, never in the same set: 13/30, 14/40 … 19/90.
- **Wrong answer:** no star and a soft "try again". After 2 misses the correct card glows, and he must tap it to move on (still no star).
- **Adaptive:** items move between Leitner boxes 0–4. Each question picks about 50% from weak items (box 0–1 or recent misses), about 30% new, and about 20% review. Each wrong pick is logged as a confusion pair, such as "B → d".
- **Praise:** "Great job, NAME!" in different wordings. NAME is set on the parent page and stored only on the device.

## 3. Phases (sequential unless noted)

| Phase | Work | Done when (exit criteria) | Not done if |
|---|---|---|---|
| **P0 Setup** | Plan, repo, scaffold, privacy | PLAN.md exists; git initialized with a noreply email; folders exist | Any personal data in a tracked file |
| **P1 Engine** | content.js, progress.js, speech.js | `node --test` passes: no sound-alike pairs in 10k generated sets; correct answer always present and unique; choice count 6–9; adaptive picker favors weak items; stats survive save/load | Any test fails |
| **P2 Quiz UI** | Home, quiz screen, hero, star counter, sfx, responsive | In the browser at 375px and 1280px: the prompt is spoken, a tap on the right card gives a star with animation, a wrong tap gives a soft sound, the glow appears after 2 misses, and the console has no errors | Layout overflows on phone, no voice, or console errors |
| **P3 Reward game** ∥ | Knife-throw game in a **parallel session** | reward-test.html plays on mouse and touch; 60fps feel; countdown visible; onDone fires once; cartoon knockout puffs (no gore) | Contract broken or errors |
| **P4 Integration** | 10 stars → reward → back to quiz; music only in game | Full loop works twice in a row; stars counter resets/keeps correctly; audio stops after game | Audio leaks or stuck screens |
| **P5 Parent page** | Report + settings | Shows accuracy per item, weak list, confusion pairs, sessions/time; settings: name, voice + test button, rate, stars needed, reward seconds, reset (with confirm), export JSON | Report numbers don't match stored data |
| **P6 Deploy** | PWA + GitHub Pages | Live URL loads on laptop and phone; installable; works offline after first load; repo scanned for personal data | 404s or personal data in repo |
| **P7 Polish** | Child-UX review, tuning | Checklist in §5 all pass | — |

## 4. Working rules (token + safety)
1. **One main session builds sequentially.** Only P3 runs in parallel, because it is fully independent behind the contract above.
2. Sub-sessions get a **short brief with only the contract**, and they do not read PLAN.md in full. They touch only their own files and do not commit.
3. Prefer `node --test` for logic. Use the browser only once per phase for visual and voice checks, with screenshots kept to a minimum.
4. **Privacy:** the child's name, emails and photos are never stored in the repo. The git author is the GitHub noreply address. Run a grep for personal data before every push.
5. Commit at the end of each phase. Push only from P6 onward.
6. Local test servers only bind to localhost: `python -m http.server 8080 --bind 127.0.0.1`.
7. No third-party assets or libraries.
8. **Every deploy that changes files: bump `VERSION` in `sw.js`**, or installed phones keep the old cached copy.

## 7. Status
- Live: https://ahemdosama.github.io/star-hero/ (parent page: hold ⚙ for 2 s, or /parent.html)
- P0–P6 done and tested (phone 390×844, laptop 1280×720, live site, offline cache). Next: P7 polish after real play with the child. Everything is original and generated in code.

## 5. Child-UX checklist (P7)
- Touch targets ≥ 64px; no text he must read; the voice can repeat the prompt (speaker button).
- No penalties, no lost stars, no timers on questions.
- Feedback within 150 ms; big celebration every 5 stars; the reward is announced ("3 more stars to the game!").
- Calm colors in the quiz, exciting colors in the reward game; no flashing more than 3 times per second.
- Sessions are short by design (10 questions per reward cycle).

## 6. Skills / tools used
- `frontend-design` (once, at P2) for the visual direction.
- A browser (Edge with Claude in Chrome, or the built-in browser) for checks at P2, P4, P5 and P6.
- `gh` CLI for the repo and Pages (P6).
