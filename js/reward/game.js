// Reward mini-game: "Rooftop Throw" — an original spider-style hero throws
// cartoon knives at goofy rooftop bad guys. No assets: everything is drawn in code.
import { createAudio } from './audio.js';

const TAU = Math.PI * 2;
const OUT = '#1b1240';
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const easeOutBack = (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
const FONT = (s) => `900 ${Math.round(s)}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function starPath(g, x, y, r, rot = 0, n = 5, inner = 0.5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 ? r * inner : r;
    const a = rot + (i * Math.PI) / n - Math.PI / 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const k = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
}

export function startRewardGame(container, { seconds = 75, music = true, onDone } = {}) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText =
    'display:block;width:100%;height:100%;touch-action:none;user-select:none;' +
    '-webkit-user-select:none;-webkit-tap-highlight-color:transparent;cursor:crosshair;outline:none';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const audio = createAudio(music);
  audio.tryAuto();

  // ---- state ----
  let W = 1, H = 1, DPR = 1, S = 1;
  let segs = [], sky = null, farA = null, farB = null, fg = null, stars = [], clouds = [];
  const hero = { x: 0, y: 0, aim: -Math.PI / 2, throwT: 0, side: 1 };
  let enemies = [], knives = [], parts = [], texts = [], bag = null;
  let timeLeft = Math.max(1, seconds), score = 0, wave = 1, waveKills = 0, throws = 0;
  let shake = 0, t = 0, spawnT = 0.3, bagT = rand(8, 11);
  let banner = { text: 'Tap the bad guys!', t: 2.6, max: 2.6 };
  let ended = false, endT = 0, finished = false, raf = 0, last = performance.now(), lastThrow = 0;

  // ---- world layout ----
  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * DPR); c.height = Math.ceil(H * DPR);
    const g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    return [c, g];
  }

  function windows(g, r, x, y, w, h, lit, dark) {
    const sx = 13 * S, sy = 17 * S;
    for (let wy = y + 12 * S; wy < y + h - 6 * S; wy += sy)
      for (let wx = x + 8 * S; wx < x + w - 12 * S; wx += sx) {
        g.fillStyle = r() < 0.32 ? lit : dark;
        g.fillRect(wx, wy, 6 * S, 8 * S);
      }
  }

  function farLayer(color, lit, dark, minTop, maxTop, seed) {
    const [c, g] = makeCanvas();
    const r = mulberry(seed);
    let x = -10 * S;
    while (x < W) {
      const bw = (45 + r() * 75) * S, top = H * (minTop + r() * (maxTop - minTop));
      g.fillStyle = color;
      g.fillRect(x, top, bw + 1, H - top);
      if (r() < 0.35) g.fillRect(x + bw * 0.45, top - 20 * S, 4 * S, 20 * S);
      if (r() < 0.25) { rr(g, x + bw * 0.15, top - 10 * S, bw * 0.3, 10 * S, 3 * S); g.fill(); }
      windows(g, r, x, top, bw, H - top, lit, dark);
      x += bw + r() * 10 * S;
    }
    return c;
  }

  function buildWorld() {
    const portrait = H > W;
    const ly = portrait ? [0.34, 0.5, 0.66] : [0.36, 0.52, 0.68];
    hero.x = W / 2; hero.y = H * 0.9;
    const n = W > 760 ? 3 : 2;
    const r = mulberry(11);
    const prevCount = segs.length;
    segs = [];
    ly.forEach((f, lane) => {
      const cell = W / n;
      for (let k = 0; k < n; k++) {
        const bw = cell * (0.66 + r() * 0.18);
        const x0 = k * cell + (cell - bw) * (0.2 + r() * 0.6);
        segs.push({ x0, x1: x0 + bw, y: H * f, lane });
      }
    });
    if (segs.length !== prevCount) enemies = [];

    // sky
    let g;
    [sky, g] = makeCanvas();
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#120c3a'); grd.addColorStop(0.45, '#3a2678');
    grd.addColorStop(0.8, '#a2468f'); grd.addColorStop(1, '#ff8a7a');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const mx = W * (portrait ? 0.8 : 0.84), my = H * (portrait ? 0.2 : 0.17), mr = 34 * S;
    const glow = g.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.2);
    glow.addColorStop(0, 'rgba(255,240,190,0.45)'); glow.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = glow; g.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(220,190,120,0.45)';
    [[-0.3, -0.2, 0.22], [0.35, 0.1, 0.16], [-0.05, 0.4, 0.13]].forEach(([a, b, c]) => {
      g.beginPath(); g.arc(mx + a * mr, my + b * mr, c * mr, 0, TAU); g.fill();
    });
    stars = [];
    for (let i = 0; i < 55; i++) stars.push({ x: Math.random() * W, y: Math.random() * H * 0.45, r: rand(0.6, 1.8) * S, p: rand(0, TAU) });
    clouds = [];
    for (let i = 0; i < 4; i++) clouds.push({ x: Math.random() * W, y: H * rand(0.08, 0.3), s: rand(0.8, 1.5) * S, v: rand(6, 14) * S });

    farA = farLayer('#2d2568', '#6c5fb0', '#3a3178', 0.2, 0.34, 3);
    farB = farLayer('#221b52', '#e8b85a', '#2d2563', 0.27, 0.42, 5);

    // foreground rooftops (static) — far lanes first
    [fg, g] = makeCanvas();
    const laneCol = ['#3b3480', '#302a6e', '#26205c'];
    segs.forEach((s) => {
      const rs = mulberry(Math.round(s.x0) + s.lane * 97);
      const w = s.x1 - s.x0;
      g.fillStyle = laneCol[s.lane];
      g.fillRect(s.x0, s.y, w, H - s.y);
      windows(g, rs, s.x0, s.y + 10 * S, w, H - s.y, '#ffd36b', 'rgba(0,0,0,0.18)');
      // roof lip
      g.fillStyle = '#5a50a8';
      rr(g, s.x0 - 5 * S, s.y - 3 * S, w + 10 * S, 10 * S, 3 * S); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(s.x0 - 5 * S, s.y - 3 * S, w + 10 * S, 2.5 * S);
    });
    // hero's own roof
    const hw = Math.min(W * 0.9, 340 * S);
    g.fillStyle = '#17123d';
    g.fillRect(hero.x - hw / 2, hero.y, hw, H - hero.y + 40);
    g.fillStyle = '#4b3f9a';
    rr(g, hero.x - hw / 2 - 6 * S, hero.y - 4 * S, hw + 12 * S, 12 * S, 4 * S); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(hero.x - hw / 2 - 6 * S, hero.y - 4 * S, hw + 12 * S, 3 * S);
  }

  function resize() {
    const r = container.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width || window.innerWidth));
    H = Math.max(1, Math.round(r.height || window.innerHeight));
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    S = clamp(Math.min(W, H * 0.75) / 500, 0.6, 1.5);
    buildWorld();
  }

  // ---- entities ----
  const speed = () => Math.min(36 + wave * 7, 85) * S;
  const segLen = (s) => Math.max(1, s.x1 - s.x0 - 44 * S);
  function enemyPos(e) {
    const s = segs[e.si];
    const x = s.x0 + 22 * S + e.u * segLen(s);
    const moving = e.state === 'walk' && e.pause <= 0;
    return { x, y: s.y, cx: x, cy: s.y - 44 * S, vx: moving ? e.dir * speed() : 0, vy: 0 };
  }

  function spawnEnemy() {
    const free = [];
    segs.forEach((s, i) => { if (!enemies.some((e) => e.si === i)) free.push(i); });
    if (!free.length) return;
    enemies.push({
      si: free[(Math.random() * free.length) | 0],
      u: rand(0.1, 0.9), dir: Math.random() < 0.5 ? -1 : 1,
      type: Math.random() < 0.5 ? 'robber' : 'robot',
      state: 'in', st: 0, walkT: 0, pause: 0, pauseIn: rand(1.5, 4),
    });
  }

  function spawnBag() {
    const fromLeft = Math.random() < 0.5;
    bag = { x: fromLeft ? -40 * S : W + 40 * S, y0: H * 0.22, y: H * 0.22, vx: (fromLeft ? 1 : -1) * (W + 80 * S) / 7, t: 0 };
  }

  function burst(x, y, n, kind, colors, spd, life, size, grav = 0) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), v = rand(0.3, 1) * spd * S;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: grav * S, life: rand(0.6, 1) * life,
        max: life, size: rand(0.7, 1.2) * size * S, color: colors[i % colors.length], kind, rot: rand(0, TAU), spin: rand(-8, 8) });
    }
  }

  function popText(x, y, text, color, size = 34) { texts.push({ x, y, text, color, size, life: 1, max: 1 }); }

  function hitEnemy(e, kx, ky) {
    e.state = 'dizzy'; e.st = 0;
    score += 1; waveKills += 1;
    shake = Math.max(shake, 9 * S);
    audio.sfx('hit');
    burst(kx, ky, 10, 'star', ['#ffe14d', '#fff', '#ffb02e'], 260, 0.55, 9);
    const p = enemyPos(e);
    popText(p.x, p.cy - 50 * S, '+1', '#ffe14d');
    if (waveKills >= 3 + wave) {
      wave += 1; waveKills = 0;
      banner = { text: `Wave ${wave}!`, t: 1.6, max: 1.6 };
      audio.sfx('wave');
    }
  }

  function hitBag(kx, ky) {
    score += 5;
    shake = Math.max(shake, 12 * S);
    audio.sfx('bonus');
    burst(bag.x, bag.y, 22, 'coin', ['#ffd23f', '#ffe98a', '#f5a623'], 340, 0.9, 7, 500);
    burst(bag.x, bag.y, 10, 'star', ['#fff', '#ffe14d'], 220, 0.7, 10);
    popText(bag.x, bag.y - 30 * S, '+5 BONUS!', '#ffd23f', 40);
    bag = null;
  }

  function puff(e) {
    const p = enemyPos(e);
    audio.sfx('pop');
    burst(p.cx, p.cy, 14, 'puff', ['#ffffff', '#e8e4ff', '#cfc8f0'], 150, 0.7, 15);
    burst(p.cx, p.cy, 12, 'star', ['#ff5d8f', '#4dd8ff', '#ffe14d', '#7dff7a'], 300, 0.8, 8, 300);
  }

  // ---- input ----
  function onDown(ev) {
    ev.preventDefault();
    if (ev.isTrusted) audio.unlock(); // real taps only (keeps autoplay policy happy)
    if (ended || finished) return;
    const now = performance.now();
    if (now - lastThrow < 140) return;
    lastThrow = now;
    const r = canvas.getBoundingClientRect();
    let tx = ev.clientX - r.left, ty = ev.clientY - r.top;
    parts.push({ x: tx, y: ty, vx: 0, vy: 0, g: 0, life: 0.35, max: 0.35, size: 26 * S, color: '#ffffff', kind: 'ring', rot: 0, spin: 0 });

    hero.side = tx < hero.x ? -1 : 1;
    const ox = hero.x + hero.side * 22 * S, oy = hero.y - 100 * S;
    const KS = 1500 * S;
    // Aim assist: snap to the nearest target close to the tap (with lead).
    let best = null, bd = Math.max(120 * S, 85);
    for (const e of enemies) {
      if (e.state === 'dizzy') continue;
      const p = enemyPos(e), d = Math.hypot(p.cx - tx, p.cy - ty);
      if (d < bd) { bd = d; best = p; }
    }
    if (bag) {
      const d = Math.hypot(bag.x - tx, bag.y - ty);
      if (d < bd * 1.3) best = { cx: bag.x, cy: bag.y, vx: bag.vx, vy: 0 };
    }
    if (best) {
      const fl = Math.hypot(best.cx - ox, best.cy - oy) / KS;
      tx = best.cx + best.vx * fl; ty = best.cy + best.vy * fl;
    }
    if (ty > oy - 5) ty = oy - 5;
    const a = Math.atan2(ty - oy, tx - ox);
    knives.push({ x: ox, y: oy, vx: Math.cos(a) * KS, vy: Math.sin(a) * KS, a });
    hero.aim = a; hero.throwT = 0.22;
    throws += 1;
    audio.sfx('throw');
  }
  const noMenu = (e) => e.preventDefault();

  // ---- update ----
  function update(dt, real) {
    t += dt;
    if (!ended) {
      timeLeft -= real;
      if (timeLeft <= 0) {
        timeLeft = 0; ended = true; endT = 0; knives = [];
        audio.fadeMusic(); audio.sfx('end');
        enemies.forEach((e) => { if (e.state !== 'dizzy') { e.state = 'dizzy'; e.st = 0.35; } });
      }
    } else {
      endT += real;
      if (endT >= 2.2) { finish(); return; }
    }

    hero.throwT = Math.max(0, hero.throwT - dt);
    shake *= Math.exp(-dt * 11);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }

    // spawn
    if (!ended) {
      const active = enemies.filter((e) => e.state !== 'dizzy').length;
      const target = Math.min(segs.length, 1 + wave, 5);
      if (active < target) {
        spawnT -= dt;
        if (spawnT <= 0) { spawnEnemy(); spawnT = rand(0.5, 1.1); }
      }
      if (!bag) { bagT -= dt; if (bagT <= 0) { spawnBag(); bagT = rand(10, 15); } }
    }

    // enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.st += dt;
      if (e.state === 'in') { if (e.st > 0.35) { e.state = 'walk'; e.st = 0; } }
      else if (e.state === 'walk') {
        if (e.pause > 0) e.pause -= dt;
        else {
          const sp = speed(), len = segLen(segs[e.si]);
          e.u += (e.dir * sp * dt) / len;
          if (e.u > 1) { e.u = 1; e.dir = -1; }
          if (e.u < 0) { e.u = 0; e.dir = 1; }
          e.walkT += (dt * sp) / (7 * S);
          e.pauseIn -= dt;
          if (e.pauseIn <= 0) { e.pause = rand(0.5, 1.3); e.pauseIn = rand(2, 5); if (Math.random() < 0.4) e.dir *= -1; }
        }
      } else if (e.state === 'dizzy' && e.st > 0.75) { puff(e); enemies.splice(i, 1); }
    }

    // bag
    if (bag) {
      bag.t += dt; bag.x += bag.vx * dt; bag.y = bag.y0 + Math.sin(bag.t * 3) * 14 * S;
      if (bag.x < -80 * S || bag.x > W + 80 * S) bag = null;
    }

    // knives
    const HR = 46 * S + 14;
    for (let i = knives.length - 1; i >= 0; i--) {
      const k = knives[i], px = k.x, py = k.y;
      k.x += k.vx * dt; k.y += k.vy * dt;
      let hit = false;
      for (const e of enemies) {
        if (e.state === 'dizzy') continue;
        const p = enemyPos(e);
        if (distToSeg(p.cx, p.cy, px, py, k.x, k.y) < HR) { hitEnemy(e, k.x, k.y); hit = true; break; }
      }
      if (!hit && bag && distToSeg(bag.x, bag.y, px, py, k.x, k.y) < HR * 1.2) { hitBag(k.x, k.y); hit = true; }
      if (hit || k.x < -60 || k.x > W + 60 || k.y < -60 || k.y > H + 60) knives.splice(i, 1);
    }

    // particles & texts
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 2); p.rot += p.spin * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const q = texts[i];
      q.life -= dt; q.y -= 60 * S * dt;
      if (q.life <= 0) texts.splice(i, 1);
    }
    for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 120 * c.s) c.x = -120 * c.s; }
  }

  // ---- drawing ----
  function limb(x1, y1, x2, y2, w, color) {
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 5 * S;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawKnifeShape(len) {
    const u = S;
    ctx.fillStyle = '#d23b3b'; rr(ctx, -14 * u, -3.5 * u, 13 * u, 7 * u, 3 * u); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.8 * u; ctx.stroke();
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(-3 * u, -6.5 * u, 3.5 * u, 13 * u);
    ctx.fillStyle = '#eef2fb';
    ctx.beginPath(); ctx.moveTo(0, -4 * u); ctx.lineTo(len * 0.8 * u, -3 * u); ctx.lineTo(len * u, 0); ctx.lineTo(0, 4 * u); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  function drawHero() {
    const u = S, x = hero.x, by = hero.y, y = by + Math.sin(t * 3) * 1.3 * u;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, by + 2 * u, 32 * u, 7 * u, 0, 0, TAU); ctx.fill();
    // legs + boots
    limb(x - 9 * u, y - 42 * u, x - 13 * u, y - 8 * u, 13 * u, '#2457d6');
    limb(x + 9 * u, y - 42 * u, x + 13 * u, y - 8 * u, 13 * u, '#2457d6');
    [-1, 1].forEach((sd) => {
      ctx.fillStyle = '#e23a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.ellipse(x + sd * 15 * u, by - 5 * u, 11 * u, 6.5 * u, 0, 0, TAU); ctx.fill(); ctx.stroke();
    });
    // arms
    const sd = hero.side;
    const shX = x + sd * 19 * u, shY = y - 76 * u;
    limb(x - sd * 19 * u, shY, x - sd * 29 * u, y - 52 * u, 11 * u, '#2457d6');
    ctx.fillStyle = '#e23a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u;
    ctx.beginPath(); ctx.arc(x - sd * 29 * u, y - 52 * u, 6.5 * u, 0, TAU); ctx.fill(); ctx.stroke();
    let hx, hy;
    if (hero.throwT > 0) { hx = shX + Math.cos(hero.aim) * 34 * u; hy = shY + Math.sin(hero.aim) * 34 * u; }
    else { hx = x + sd * 30 * u; hy = y - 56 * u; }
    // torso
    rr(ctx, x - 22 * u, y - 86 * u, 44 * u, 48 * u, 15 * u);
    ctx.fillStyle = '#2457d6'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#ffc93c'; ctx.fillRect(x - 22 * u, y - 45 * u, 44 * u, 6 * u); // gold belt
    ctx.restore();
    rr(ctx, x - 22 * u, y - 86 * u, 44 * u, 48 * u, 15 * u);
    ctx.strokeStyle = OUT; ctx.lineWidth = 3 * u; ctx.stroke();
    // chest emblem: gold 5-point star
    starPath(ctx, x, y - 63 * u, 12 * u); ctx.fillStyle = '#ffc93c'; ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 2 * u; ctx.stroke();
    // throwing arm (in front) with a knife ready when idle
    limb(shX, shY, hx, hy, 11 * u, '#2457d6');
    if (hero.throwT <= 0) {
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-Math.PI / 2 + sd * 0.35); drawKnifeShape(20); ctx.restore();
    }
    ctx.fillStyle = '#e23a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u;
    ctx.beginPath(); ctx.arc(hx, hy, 7 * u, 0, TAU); ctx.fill(); ctx.stroke();
    // head
    // head: "Webby" — red hood with antennae, visible lower face, gold goggles
    const hcx = x, hcy = y - 108 * u, hr = 25 * u;
    const wob = Math.sin(t * 4) * 1.5 * u;
    [-1, 1].forEach((s) => {
      const tx = hcx + s * 15 * u + wob, ty = hcy - hr - 14 * u;
      ctx.strokeStyle = OUT; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.moveTo(hcx + s * 8 * u, hcy - hr + 4 * u); ctx.quadraticCurveTo(hcx + s * 10 * u, ty + 4 * u, tx, ty); ctx.stroke();
      ctx.fillStyle = '#ffc93c'; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.arc(tx, ty, 5 * u, 0, TAU); ctx.fill(); ctx.stroke();
    });
    ctx.fillStyle = '#e23a3a';
    ctx.beginPath(); ctx.arc(hcx, hcy, hr, 0, TAU); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#ffd9b8'; // lower face opening
    ctx.beginPath(); ctx.ellipse(hcx, hcy + 13 * u, 18 * u, 14 * u, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = OUT; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.arc(hcx, hcy, hr, 0, TAU); ctx.stroke();
    // pink cheeks + smile
    ctx.fillStyle = 'rgba(255,120,150,0.55)';
    [-1, 1].forEach((s) => { ctx.beginPath(); ctx.ellipse(hcx + s * 11 * u, hcy + 13 * u, 4 * u, 2.6 * u, 0, 0, TAU); ctx.fill(); });
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.4 * u;
    ctx.beginPath(); ctx.arc(hcx, hcy + 11 * u, 6.5 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // goggles: strap, gold rims, light-blue lenses, dark pupils (blink now and then)
    const blink = (t % 3.7) < 0.12;
    const lx = hero.throwT > 0 ? Math.cos(hero.aim) * 2.2 * u : 0;
    const ly = hero.throwT > 0 ? Math.sin(hero.aim) * 2.2 * u : 0;
    ctx.strokeStyle = OUT; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(hcx - hr, hcy - 4 * u); ctx.lineTo(hcx + hr, hcy - 4 * u); ctx.stroke();
    [-1, 1].forEach((s) => {
      const gx = hcx + s * 10 * u, gy = hcy - 4 * u;
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath(); ctx.arc(gx, gy, 8.5 * u, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 3.5 * u; ctx.stroke();
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.5 * u;
      ctx.beginPath(); ctx.arc(gx, gy, 10.5 * u, 0, TAU); ctx.stroke();
      if (blink) {
        ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.moveTo(gx - 4 * u, gy); ctx.lineTo(gx + 4 * u, gy); ctx.stroke();
      } else {
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(gx + lx, gy + ly, 3 * u, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gx + lx + 1.2 * u, gy + ly - 1.2 * u, 1 * u, 0, TAU); ctx.fill();
      }
    });
  }

  function dizzyStars(e) {
    const u = S;
    for (let i = 0; i < 3; i++) {
      const a = e.st * 7 + (i * TAU) / 3;
      starPath(ctx, Math.cos(a) * 18 * u, -98 * u + Math.sin(a) * 5 * u, 6 * u, a);
      ctx.fillStyle = '#ffe14d'; ctx.fill();
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.5 * u; ctx.stroke();
    }
  }

  function xEyes(cx, cy, sp, col) {
    const u = S;
    ctx.strokeStyle = col; ctx.lineWidth = 2.2 * u;
    [-1, 1].forEach((s) => {
      const ex = cx + s * sp;
      ctx.beginPath();
      ctx.moveTo(ex - 3 * u, cy - 3 * u); ctx.lineTo(ex + 3 * u, cy + 3 * u);
      ctx.moveTo(ex + 3 * u, cy - 3 * u); ctx.lineTo(ex - 3 * u, cy + 3 * u);
      ctx.stroke();
    });
  }

  function drawEnemy(e) {
    const p = enemyPos(e), u = S, f = e.dir;
    const dizzy = e.state === 'dizzy';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 0, 20 * u, 5 * u, 0, 0, TAU); ctx.fill();
    let sc = 1;
    if (e.state === 'in') sc = Math.max(0.01, easeOutBack(Math.min(1, e.st / 0.35)));
    if (dizzy) sc = 1 + Math.max(0, e.st - 0.55) * 1.5;
    ctx.scale(sc, sc);
    if (dizzy) ctx.rotate(Math.sin(e.st * 18) * 0.22);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const moving = e.state === 'walk' && e.pause <= 0;
    const sw = moving ? Math.sin(e.walkT) * 0.5 : 0;
    const bob = moving ? Math.abs(Math.sin(e.walkT)) * 2 * u : 0;
    const look = dizzy ? 0 : f * 1.6 * u;

    if (e.type === 'robber') {
      [-1, 1].forEach((s) => {
        const a = s * sw;
        limb(s * 6 * u, -24 * u, s * 6 * u + Math.sin(a) * 14 * u, -4 * u, 8 * u, '#2c2f4a');
      });
      ctx.translate(0, -bob);
      // loot sack on the back
      ctx.fillStyle = '#b07a43'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.arc(-f * 18 * u, -42 * u, 13 * u, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-f * 18 * u - 4 * u, -58 * u, 8 * u, 5 * u);
      // striped shirt
      rr(ctx, -16 * u, -56 * u, 32 * u, 34 * u, 10 * u);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = '#23233a';
      for (let sy = -54; sy < -22; sy += 8) ctx.fillRect(-16 * u, sy * u, 32 * u, 4 * u);
      ctx.restore();
      rr(ctx, -16 * u, -56 * u, 32 * u, 34 * u, 10 * u); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u; ctx.stroke();
      limb(f * 14 * u, -48 * u, f * 22 * u, -34 * u + sw * 6 * u, 7 * u, '#ffc89a');
      // head
      ctx.fillStyle = '#ffc89a';
      ctx.beginPath(); ctx.arc(0, -70 * u, 15 * u, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#15151f'; rr(ctx, -16 * u, -76 * u, 32 * u, 10 * u, 5 * u); ctx.fill();
      if (dizzy) xEyes(0, -71 * u, 6 * u, '#ffffff');
      else {
        [-1, 1].forEach((s) => {
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 6 * u, -71 * u, 4.3 * u, 0, TAU); ctx.fill();
          ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 6 * u + look, -71 * u, 2 * u, 0, TAU); ctx.fill();
        });
      }
      ctx.strokeStyle = OUT; ctx.lineWidth = 2 * u;
      ctx.beginPath();
      if (dizzy) ctx.arc(f * 2 * u, -58 * u, 3.5 * u, 0, TAU);
      else ctx.arc(f * 2 * u, -63 * u, 5 * u, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
      // beanie
      ctx.fillStyle = '#3a3d63';
      ctx.beginPath(); ctx.arc(0, -77 * u, 15.5 * u, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath(); ctx.arc(0, -94 * u, 5 * u, 0, TAU); ctx.fill(); ctx.stroke();
    } else {
      // robot: chunky legs, boxy body, visor head, blinking antenna
      [-1, 1].forEach((s) => {
        const lift = Math.max(0, Math.sin(e.walkT + (s > 0 ? Math.PI : 0))) * 5 * u * (moving ? 1 : 0);
        ctx.fillStyle = '#6f7aa3'; rr(ctx, s * 9 * u - 5 * u, -24 * u - lift, 10 * u, 22 * u, 3 * u); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u; ctx.stroke();
      });
      ctx.translate(0, -bob);
      limb(-f * 19 * u, -46 * u, -f * 25 * u, -32 * u - sw * 6 * u, 6 * u, '#8f9bc4');
      rr(ctx, -20 * u, -54 * u, 40 * u, 32 * u, 7 * u); ctx.fillStyle = '#a9b4d8'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8a3d'; rr(ctx, -10 * u, -47 * u, 20 * u, 14 * u, 4 * u); ctx.fill(); ctx.stroke();
      ['#7dff7a', '#ffe14d', '#ff5d8f'].forEach((c, i) => {
        ctx.fillStyle = (Math.floor(t * 4) + i) % 3 === 0 ? '#fff' : c;
        ctx.beginPath(); ctx.arc((-6 + i * 6) * u, -40 * u, 2 * u, 0, TAU); ctx.fill();
      });
      limb(f * 19 * u, -46 * u, f * 26 * u, -32 * u + sw * 6 * u, 6 * u, '#8f9bc4');
      // head
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.5 * u;
      rr(ctx, -16 * u, -82 * u, 32 * u, 26 * u, 6 * u); ctx.fillStyle = '#c3cbe8'; ctx.fill(); ctx.stroke();
      rr(ctx, -12 * u, -76 * u, 24 * u, 11 * u, 5 * u); ctx.fillStyle = '#1d2448'; ctx.fill();
      if (dizzy) xEyes(0, -70.5 * u, 5.5 * u, '#4dd8ff');
      else {
        ctx.fillStyle = '#4dd8ff';
        [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(s * 5.5 * u + look, -70.5 * u, 3 * u, 0, TAU); ctx.fill(); });
      }
      ctx.strokeStyle = OUT; ctx.lineWidth = 2 * u;
      ctx.beginPath(); ctx.moveTo(0, -82 * u); ctx.lineTo(0, -92 * u); ctx.stroke();
      ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff4d4d' : '#ffb3b3';
      ctx.beginPath(); ctx.arc(0, -94 * u, 4 * u, 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (dizzy) dizzyStars(e);
    ctx.restore();
  }

  function drawBag() {
    const u = S, x = bag.x, y = bag.y;
    const gl = ctx.createRadialGradient(x, y, 5 * u, x, y, 55 * u);
    gl.addColorStop(0, 'rgba(255,220,80,0.55)'); gl.addColorStop(1, 'rgba(255,220,80,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 60 * u, y - 60 * u, 120 * u, 120 * u);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(bag.t * 4) * 0.12);
    ctx.strokeStyle = '#8a5200'; ctx.lineWidth = 3 * u; ctx.lineJoin = 'round';
    ctx.fillStyle = '#ffc531';
    ctx.beginPath(); ctx.arc(0, 6 * u, 21 * u, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8 * u, -14 * u); ctx.lineTo(-13 * u, -24 * u); ctx.lineTo(13 * u, -24 * u); ctx.lineTo(8 * u, -14 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9361f'; ctx.fillRect(-10 * u, -16 * u, 20 * u, 4 * u);
    starPath(ctx, 0, 7 * u, 10 * u); ctx.fillStyle = '#fff6c8'; ctx.fill();
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const a = bag.t * 2 + i * 2.1, d = 30 * u;
      const s = (Math.sin(bag.t * 6 + i) * 0.5 + 0.5) * 5 * u + 2 * u;
      starPath(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, s, 0, 4, 0.35); ctx.fillStyle = '#fff'; ctx.fill();
    }
  }

  function drawKnives() {
    for (const k of knives) {
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 5 * S; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-60 * S, 0); ctx.lineTo(-16 * S, 0); ctx.stroke();
      drawKnifeShape(26);
      ctx.restore();
    }
  }

  function drawParts() {
    for (const p of parts) {
      const k = p.life / p.max;
      ctx.globalAlpha = clamp(k * 1.4, 0, 1);
      ctx.fillStyle = p.color;
      if (p.kind === 'puff') { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + (1 - k) * 1.3), 0, TAU); ctx.fill(); }
      else if (p.kind === 'star') { starPath(ctx, p.x, p.y, p.size, p.rot); ctx.fill(); }
      else if (p.kind === 'coin') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * Math.abs(Math.cos(p.rot)) + 1, p.size, 0, 0, TAU); ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = k * 0.8; ctx.strokeStyle = p.color; ctx.lineWidth = 4 * S;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.4 - k), 0, TAU); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function outlinedText(str, x, y, size, fill, stroke = OUT) {
    ctx.font = FONT(size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = stroke;
    ctx.strokeText(str, x, y); ctx.fillStyle = fill; ctx.fillText(str, x, y);
  }

  function drawHUD() {
    const R = clamp(34 * S, 26, 46), cx = W / 2, cy = R + 12;
    const frac = timeLeft / Math.max(1, seconds);
    const low = timeLeft <= 10;
    const pulse = timeLeft <= 5 && !ended ? 1 + Math.max(0, Math.sin(t * 10)) * 0.08 : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(18,10,50,0.75)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.lineWidth = R * 0.2; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.stroke();
    ctx.strokeStyle = low ? '#ff5d5d' : frac < 0.5 ? '#ffd23f' : '#5dff8a';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.86, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
    outlinedText(String(Math.ceil(timeLeft)), 0, R * 0.05, R * 0.95, low ? '#ffd0d0' : '#ffffff');
    ctx.restore();

    // score pill
    const ph = R * 1.35, px = 12, py = cy - ph / 2;
    ctx.font = FONT(ph * 0.62);
    const tw = ctx.measureText(String(score)).width;
    const pw = ph * 1.15 + tw + ph * 0.45;
    rr(ctx, px, py, pw, ph, ph / 2); ctx.fillStyle = 'rgba(18,10,50,0.75)'; ctx.fill();
    starPath(ctx, px + ph * 0.55, cy, ph * 0.34, Math.sin(t * 2) * 0.15);
    ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = FONT(ph * 0.62); ctx.textBaseline = 'middle'; ctx.lineWidth = ph * 0.12; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    ctx.strokeText(String(score), px + ph * 1.05, cy + 1); ctx.fillStyle = '#fff'; ctx.fillText(String(score), px + ph * 1.05, cy + 1);

    if (banner && !ended) {
      const k = 1 - banner.t / banner.max;
      const sc = k < 0.2 ? easeOutBack(k / 0.2) : 1;
      ctx.save(); ctx.globalAlpha = clamp(banner.t / 0.3, 0, 1);
      ctx.translate(W / 2, H * 0.22); ctx.scale(sc, sc);
      outlinedText(banner.text, 0, 0, clamp(40 * S, 28, 60), '#ffe14d');
      ctx.restore();
    }

    // help ring around a bad guy until the first throw
    if (throws === 0 && t > 1.2 && !ended) {
      const e = enemies.find((q) => q.state === 'walk');
      if (e) {
        const p = enemyPos(e), k = (t * 1.5) % 1;
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 4 * S;
        ctx.beginPath(); ctx.arc(p.cx, p.cy, (40 + k * 30) * S, 0, TAU); ctx.stroke();
      }
    }
  }

  function drawEnd() {
    const k = clamp(endT / 0.35, 0, 1);
    ctx.fillStyle = `rgba(10,5,35,${0.55 * k})`; ctx.fillRect(0, 0, W, H);
    const sc = easeOutBack(k) * (1 + Math.sin(endT * 6) * 0.03);
    ctx.save(); ctx.translate(W / 2, H * 0.42); ctx.scale(sc, sc);
    const big = clamp(Math.min(W / 7, 70 * S), 34, 90);
    outlinedText("Time's up!", 0, 0, big, '#ffe14d');
    outlinedText('Back to stars!', 0, big * 1.15, big * 0.62, '#ffffff');
    for (let i = 0; i < 5; i++) {
      const a = endT * 1.5 + (i * TAU) / 5;
      starPath(ctx, Math.cos(a) * big * 3, big * 0.5 + Math.sin(a) * big * 1.3, big * 0.25, a);
      ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.drawImage(sky, 0, 0, W, H);
    for (const s of stars) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.sin(t * 2 + s.p) ** 2;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (const c of clouds) {
      [[0, 0, 30], [28, -8, 24], [52, 2, 26], [-26, 4, 20]].forEach(([dx, dy, r]) => {
        ctx.beginPath(); ctx.arc(c.x + dx * c.s, c.y + dy * c.s, r * c.s, 0, TAU); ctx.fill();
      });
    }
    const sx = shake > 0.3 ? rand(-1, 1) * shake : 0, sy = shake > 0.3 ? rand(-1, 1) * shake : 0;
    const offA = (t * 6 * S) % W, offB = (t * 14 * S) % W;
    ctx.drawImage(farA, -offA + sx * 0.3, sy * 0.3, W, H); ctx.drawImage(farA, W - offA + sx * 0.3, sy * 0.3, W, H);
    ctx.drawImage(farB, -offB + sx * 0.5, sy * 0.5, W, H); ctx.drawImage(farB, W - offB + sx * 0.5, sy * 0.5, W, H);

    ctx.save(); ctx.translate(sx, sy);
    ctx.drawImage(fg, 0, 0, W, H);
    ctx.fillStyle = '#17123d'; ctx.fillRect(-20, H, W + 40, 30);
    // lower lanes are nearer: draw far lane enemies first
    const order = enemies.slice().sort((a, b) => segs[a.si].lane - segs[b.si].lane);
    for (const e of order) drawEnemy(e);
    if (bag) drawBag();
    drawHero();
    drawKnives();
    drawParts();
    for (const q of texts) {
      ctx.globalAlpha = clamp(q.life / 0.4, 0, 1);
      outlinedText(q.text, q.x, q.y, q.size * S, q.color);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    drawHUD();
    if (ended) drawEnd();
  }

  // ---- loop & lifecycle ----
  function frame() {
    if (finished) return;
    const now = performance.now();
    raf = requestAnimationFrame(frame);
    const real = clamp((now - last) / 1000, 0, 1); // countdown follows the wall clock
    last = now;
    update(Math.min(real, 0.05), real);
    if (!finished) draw();
  }

  function cleanup() {
    if (finished) return false;
    finished = true;
    cancelAnimationFrame(raf);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('contextmenu', noMenu);
    window.removeEventListener('resize', resize);
    if (ro) ro.disconnect();
    audio.destroy();
    canvas.remove();
    return true;
  }

  function finish() {
    if (cleanup() && typeof onDone === 'function') onDone();
  }

  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('contextmenu', noMenu);
  window.addEventListener('resize', resize);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(container);
  resize();
  raf = requestAnimationFrame(frame);

  return { stop() { cleanup(); } };
}
