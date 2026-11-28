// Original spider-style hero mascot ("Webby"). Inline SVG, no external art.
let heroN = 0;
export function heroSVG() {
  const k = ++heroN;
  return heroMarkup().replaceAll("hHead", "hHead" + k).replaceAll("hBody", "hBody" + k);
}
function heroMarkup() {
  return `
<svg class="hero" viewBox="0 0 200 240" aria-hidden="true">
  <defs>
    <radialGradient id="hHead" cx="40%" cy="35%" r="70%">
      <stop offset="0" stop-color="#ff5a5f"/><stop offset="1" stop-color="#c8102e"/>
    </radialGradient>
    <linearGradient id="hBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2f6bff"/><stop offset="1" stop-color="#1638a8"/>
    </linearGradient>
  </defs>
  <g class="hero-body">
    <path d="M60 150 Q100 132 140 150 L150 222 Q100 236 50 222 Z" fill="url(#hBody)"/>
    <path d="M78 146 Q100 140 122 146 L118 196 Q100 202 82 196 Z" fill="url(#hHead)"/>
    <path d="M100 157 l5 10 11 1 -8 7 3 11 -11 -6 -11 6 3 -11 -8 -7 11 -1 Z" fill="#ffc93c" stroke="#b86b00" stroke-width="1.5"/>
    <g class="hero-arm hero-arm--l"><path d="M62 156 Q38 170 34 196" stroke="url(#hHead)" stroke-width="16" stroke-linecap="round" fill="none"/></g>
    <g class="hero-arm hero-arm--r"><path d="M138 156 Q162 170 166 196" stroke="url(#hHead)" stroke-width="16" stroke-linecap="round" fill="none"/></g>
  </g>
  <g class="hero-head">
    <path d="M76 34 Q66 10 56 8 M124 34 Q134 10 144 8" stroke="#c8102e" stroke-width="5" stroke-linecap="round" fill="none"/>
    <circle cx="56" cy="8" r="7" fill="#ffc93c"/><circle cx="144" cy="8" r="7" fill="#ffc93c"/>
    <ellipse cx="100" cy="90" rx="62" ry="64" fill="url(#hHead)"/>
    <path d="M100 30 L100 60 M70 40 L84 62 M130 40 L116 62" stroke="#7a0a1c" stroke-width="2" opacity=".6"/>
    <path d="M58 92 Q58 150 100 150 Q142 150 142 92 Q120 82 100 84 Q80 82 58 92 Z" fill="#ffd9b8"/>
    <g class="hero-eyes">
      <circle cx="78" cy="92" r="19" fill="#bfe9ff" stroke="#ffc93c" stroke-width="7"/>
      <circle cx="122" cy="92" r="19" fill="#bfe9ff" stroke="#ffc93c" stroke-width="7"/>
      <path d="M97 92 L103 92" stroke="#ffc93c" stroke-width="6"/>
      <circle cx="80" cy="95" r="7" fill="#1b1f3b"/><circle cx="124" cy="95" r="7" fill="#1b1f3b"/>
      <circle cx="83" cy="91" r="2.5" fill="#fff"/><circle cx="127" cy="91" r="2.5" fill="#fff"/>
    </g>
    <circle cx="66" cy="122" r="6" fill="#ff9aa2" opacity=".6"/><circle cx="134" cy="122" r="6" fill="#ff9aa2" opacity=".6"/>
    <path class="hero-mouth" d="M86 126 Q100 140 114 126" stroke="#7a0a1c" stroke-width="4" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;
}

export function setHeroMood(el, mood) {
  if (!el) return;
  el.classList.remove('hero--idle', 'hero--cheer', 'hero--think');
  void el.offsetWidth; // restart animation
  el.classList.add('hero--' + mood);
}
