'use strict';
/* Efekty a ilustrace: obloha podle času, sáně, odpočet, zvuky, strom, rozbalení dárku. */
window.FX = (() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------- obloha podle denní doby ---------- */
  function phase(d = new Date()) {
    const m = d.getHours() * 60 + d.getMinutes();
    if (m < 390) return 'night';      // do 6:30
    if (m < 570) return 'morning';    // 6:30–9:30
    if (m < 870) return 'day';        // 9:30–14:30
    if (m < 1000) return 'dusk';      // 14:30–16:40 (v prosinci se stmívá brzy)
    return 'night';
  }
  const forced = () => { const p = new URLSearchParams(location.search).get('obloha'); return ['night', 'morning', 'day', 'dusk'].includes(p) ? p : null; };
  function setSky() {
    const h = document.querySelector('.hero'); if (!h) return;
    const p = forced() || phase();
    h.classList.remove('sky-night', 'sky-morning', 'sky-day', 'sky-dusk'); h.classList.add('sky-' + p);
    const d = new Date(), eve = d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25);
    const sl = document.getElementById('sleigh');
    if (sl) sl.hidden = !(eve || new URLSearchParams(location.search).has('sane')) || reduced();
  }

  /* ---------- odpočet ---------- */
  function countdown(now = new Date()) {
    const y = now.getFullYear();
    const eve = new Date(y, 11, 24, 17, 0, 0);
    const after = new Date(y, 11, 27, 0, 0, 0);
    if (now >= eve && now < after) return { text: 'Veselé Vánoce!', festive: true };
    const target = now >= after ? new Date(y + 1, 11, 24, 17, 0, 0) : eve;
    let s = Math.max(0, Math.floor((target - now) / 1000));
    const dd = Math.floor(s / 86400); s -= dd * 86400; const hh = Math.floor(s / 3600); s -= hh * 3600; const mm = Math.floor(s / 60);
    const pl = (n, a, b, c) => n === 1 ? a : n >= 2 && n <= 4 ? b : c;
    const parts = [];
    if (dd) parts.push(`${dd} ${pl(dd, 'den', 'dny', 'dní')}`);
    parts.push(`${hh} h`, `${mm} min`);
    return { text: `Štědrý večer za ${parts.join(' ')}`, festive: false };
  }

  /* ---------- zvuky (bez souborů, syntetizované) ---------- */
  let ctx = null;
  const soundOn = () => ls.get('vanoce-sound') === '1';
  function ac() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  function toggleSound() { const on = !soundOn(); ls.set('vanoce-sound', on ? '1' : '0'); if (on) { ac(); bell(); } return on; }
  function bell() {
    if (!soundOn()) return; const a = ac(); if (!a) return; const t = a.currentTime;
    const out = a.createGain(); out.gain.value = .11; out.connect(a.destination);
    [[1568, 1], [2349, .5], [3136, .3], [4699, .15]].forEach(([f, v], i) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4 - i * .2);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.5);
    });
  }
  function noise(a, dur) { const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = b; return s; }
  function rustle() {
    if (!soundOn()) return; const a = ac(); if (!a) return; const t = a.currentTime;
    const s = noise(a, .7), f = a.createBiquadFilter(), g = a.createGain();
    f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .7;
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < 9; i++) g.gain.linearRampToValueAtTime(.05 + Math.random() * .09, t + .04 + i * .07), g.gain.linearRampToValueAtTime(.01, t + .07 + i * .07);
    g.gain.linearRampToValueAtTime(0, t + .7);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); s.stop(t + .7);
  }
  function thud() {
    if (!soundOn()) return; const a = ac(); if (!a) return; const t = a.currentTime;
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + .12);
    g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .2);
    const s = noise(a, .04), hf = a.createBiquadFilter(), g2 = a.createGain(); hf.type = 'highpass'; hf.frequency.value = 1800; g2.gain.value = .08;
    s.connect(hf); hf.connect(g2); g2.connect(a.destination); s.start(t);
  }

  /* ---------- rozbalení dárku ---------- */
  function unwrap(color) {
    if (reduced()) return;
    rustle();
    const el = document.createElement('div');
    el.className = 'unwrap'; el.style.setProperty('--c', color);
    el.innerHTML = `<div class="ubox"><div class="ubody"></div><div class="ulid"><svg class="ubow" viewBox="0 0 80 40" aria-hidden="true"><path d="M40 30C30 6 6 2 6 16s22 14 34 14z" fill="#e2ae45"/><path d="M40 30C50 6 74 2 74 16S52 30 40 30z" fill="#d39a32"/><circle cx="40" cy="28" r="7" fill="#f6d27a"/></svg></div><span class="uribbon l"></span><span class="uribbon r"></span></div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1250);
  }

  /* ---------- strom ---------- */
  const SLOTS = [[300, 178], [232, 292], [370, 288], [300, 340], [178, 414], [300, 436], [424, 420], [236, 512], [366, 516], [132, 538], [470, 536], [300, 556]];
  const lights = (path, n, seed) => { let h = ''; for (let i = 0; i < n; i++) { const t = (i + .5) / n; h += `<circle class="bulb b${(i + seed) % 4}" r="6.5" cx="${path(t)[0].toFixed(1)}" cy="${path(t)[1].toFixed(1)}"/>`; } return h; };
  const swag = (x1, y1, x2, y2, sag) => t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * sag];
  function treeSvg() {
    const tiers = [[70, 215, 112], [150, 335, 178], [255, 465, 238], [370, 590, 290]];
    let tierSvg = '';
    tiers.forEach(([top, bot, hw], i) => {
      const L = 300 - hw, R = 300 + hw, w = hw / 3;
      const scallop = `Q${R - w * .5} ${bot + 16} ${R - w} ${bot} Q${R - w * 1.5} ${bot + 16} ${R - w * 2} ${bot} Q${300} ${bot + 18} ${L + w * 2} ${bot} Q${L + w * 1.5} ${bot + 16} ${L + w} ${bot} Q${L + w * .5} ${bot + 16} ${L} ${bot}`;
      tierSvg += `<path d="M300 ${top} L${R} ${bot} ${scallop} Z" fill="url(#tg${i % 2})"/>`;
      tierSvg += `<path d="M${R} ${bot} ${scallop}" fill="none" stroke="#f4f8f5" stroke-width="9" stroke-linecap="round" opacity=".92"/>`;
      tierSvg += `<path d="M300 ${top + 6} L${R - 10} ${bot - 4}" stroke="#ffffff" stroke-opacity=".06" stroke-width="18"/>`;
    });
    const g1 = swag(236, 190, 372, 205, 22), g2 = swag(170, 300, 430, 318, 34), g3 = swag(118, 420, 482, 440, 42), g4 = swag(80, 545, 520, 560, 40);
    const gl = (f) => { let d = ''; for (let i = 0; i <= 20; i++) { const [x, y] = f(i / 20); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return `<path d="${d}" fill="none" stroke="#e2ae45" stroke-width="2.5" opacity=".75"/>`; };
    return `<svg class="tree-svg" viewBox="0 0 600 700" aria-hidden="true">
      <defs>
        <linearGradient id="tg0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7a55"/><stop offset="1" stop-color="#174a34"/></linearGradient>
        <linearGradient id="tg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a6f4d"/><stop offset="1" stop-color="#143f2d"/></linearGradient>
        <radialGradient id="glow"><stop offset="0" stop-color="#fff3c4" stop-opacity=".9"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="300" cy="664" rx="270" ry="22" fill="currentColor" opacity=".08"/>
      <rect x="272" y="575" width="56" height="62" rx="6" fill="#6b4126"/><rect x="272" y="575" width="56" height="14" fill="#4f2f1a"/>
      ${tierSvg}
      ${gl(g1)}${gl(g2)}${gl(g3)}${gl(g4)}
      <g class="lights">${lights(g1, 6, 0)}${lights(g2, 9, 1)}${lights(g3, 12, 2)}${lights(g4, 14, 3)}</g>
      <circle class="star-glow" cx="300" cy="50" r="70" fill="url(#glow)"/>
      <path class="star" d="M300 12 L311 40 L341 42 L318 61 L326 90 L300 74 L274 90 L282 61 L259 42 L289 40Z" fill="#f6d27a" stroke="#c99436" stroke-width="3" stroke-linejoin="round"/>
    </svg>`;
  }
  // jednoduchý deterministický generátor, aby dárky pod stromem neposkakovaly
  const rnd = (i) => { const x = Math.sin(i * 999.13) * 10000; return x - Math.floor(x); };
  function giftsSvg(colors) {
    let h = '';
    colors.slice(0, 14).forEach((c, i) => {
      const w = 34 + rnd(i) * 26, hh = 26 + rnd(i + 7) * 24, rib = ['#e2ae45', '#f4f8f5', '#c0272d'][i % 3];
      h += `<span class="pgift" style="--c:${c};--w:${w.toFixed(0)}px;--h:${hh.toFixed(0)}px;--r:${rib};--t:${(rnd(i + 3) * 8 - 4).toFixed(1)}deg;--d:${i * 60}ms"></span>`;
    });
    return h;
  }

  /* ---------- ilustrace prázdných míst ---------- */
  const ILL = {
    snowman: `<svg viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="112" rx="44" ry="6" fill="currentColor" opacity=".12"/><circle cx="60" cy="84" r="28" fill="#fff" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/><circle cx="60" cy="44" r="19" fill="#fff" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/><rect x="44" y="18" width="32" height="6" rx="2" fill="#1b211d"/><rect x="49" y="2" width="22" height="18" rx="3" fill="#1b211d"/><rect x="49" y="13" width="22" height="4" fill="#c0272d"/><circle cx="53" cy="41" r="2.4" fill="#1b211d"/><circle cx="67" cy="41" r="2.4" fill="#1b211d"/><path d="M60 46l12 3-12 2z" fill="#e8892c"/><path d="M42 58q18 8 36 0l-3 7q-15 6-30 0z" fill="#c0272d"/><path d="M68 62l6 14 6-3-7-12z" fill="#c0272d"/><circle cx="60" cy="78" r="2.4" fill="#1b211d"/><circle cx="60" cy="90" r="2.4" fill="#1b211d"/><path d="M33 76L14 62M87 76l19-14" stroke="#7a4b24" stroke-width="3" stroke-linecap="round"/></svg>`,
    reindeer: `<svg viewBox="0 0 160 130" aria-hidden="true"><ellipse cx="80" cy="122" rx="56" ry="6" fill="currentColor" opacity=".12"/>
      <path d="M58 40c-6-10-4-22 2-28M58 26c-6-2-10-6-12-12M64 30c4-6 4-12 2-18" stroke="#8a5a32" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M96 40c6-10 4-22-2-28M96 26c6-2 10-6 12-12M90 30c-4-6-4-12-2-18" stroke="#8a5a32" stroke-width="5" stroke-linecap="round" fill="none"/>
      <ellipse cx="80" cy="96" rx="34" ry="24" fill="#b07a4a"/><ellipse cx="80" cy="102" rx="20" ry="14" fill="#e8cfae"/>
      <rect x="54" y="104" width="12" height="18" rx="6" fill="#8a5a32"/><rect x="94" y="104" width="12" height="18" rx="6" fill="#8a5a32"/>
      <ellipse cx="54" cy="46" rx="10" ry="6" fill="#b07a4a" transform="rotate(-25 54 46)"/><ellipse cx="106" cy="46" rx="10" ry="6" fill="#b07a4a" transform="rotate(25 106 46)"/>
      <ellipse cx="80" cy="56" rx="24" ry="22" fill="#c48a56"/><ellipse cx="80" cy="66" rx="14" ry="10" fill="#e8cfae"/>
      <circle cx="71" cy="52" r="3.2" fill="#1b211d"/><circle cx="89" cy="52" r="3.2" fill="#1b211d"/><circle cx="72" cy="51" r="1" fill="#fff"/><circle cx="90" cy="51" r="1" fill="#fff"/>
      <circle cx="80" cy="64" r="6" fill="#d8302f"/><circle cx="78" cy="62" r="1.8" fill="#fff" opacity=".7"/><path d="M75 71q5 4 10 0" stroke="#7a4b24" stroke-width="2" fill="none" stroke-linecap="round"/>
      <g transform="rotate(-8 112 92)"><rect x="98" y="80" width="34" height="24" rx="3" fill="#fff" stroke="#c99436" stroke-width="2"/><path d="M98 82l17 12 17-12" fill="none" stroke="#c99436" stroke-width="2"/><circle cx="115" cy="95" r="4" fill="#c0272d"/></g>
      <ellipse cx="104" cy="96" rx="7" ry="5" fill="#8a5a32"/></svg>`,
    elf: `<svg viewBox="0 0 160 130" aria-hidden="true"><ellipse cx="80" cy="122" rx="58" ry="6" fill="currentColor" opacity=".12"/>
      <path d="M100 74c18-2 30 10 30 26s-10 20-24 20-18-8-18-18 2-26 12-28z" fill="#c9a777"/><path d="M98 76c6-6 14-6 18-2" stroke="#9b7a4e" stroke-width="3" fill="none"/><path d="M104 92c6 2 12 2 18 0M102 104c8 2 16 2 22 0" stroke="#9b7a4e" stroke-width="2" fill="none" opacity=".6"/>
      <path d="M54 44c0-22 16-34 34-40-4 10-4 20 2 34z" fill="#2f8a5c"/><circle cx="88" cy="4" r="6" fill="#fff"/><rect x="50" y="40" width="44" height="8" rx="4" fill="#fff"/>
      <circle cx="72" cy="58" r="16" fill="#f3c9a1"/><ellipse cx="55" cy="56" rx="5" ry="8" fill="#f3c9a1" transform="rotate(-20 55 56)"/><ellipse cx="89" cy="56" rx="5" ry="8" fill="#f3c9a1" transform="rotate(20 89 56)"/>
      <circle cx="66" cy="56" r="2.4" fill="#1b211d"/><circle cx="78" cy="56" r="2.4" fill="#1b211d"/><circle cx="64" cy="62" r="3" fill="#f19a8f" opacity=".6"/><circle cx="80" cy="62" r="3" fill="#f19a8f" opacity=".6"/><path d="M68 65q4-3 8 0" stroke="#7a4b24" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M52 76h40l6 34H46z" fill="#2f8a5c"/><rect x="50" y="88" width="44" height="6" fill="#1b211d"/><rect x="68" y="87" width="8" height="8" rx="1" fill="#e2ae45"/>
      <path d="M92 80l12 8" stroke="#2f8a5c" stroke-width="9" stroke-linecap="round"/><circle cx="104" cy="88" r="5" fill="#f3c9a1"/>
      <rect x="54" y="108" width="12" height="12" rx="3" fill="#c0272d"/><rect x="78" y="108" width="12" height="12" rx="3" fill="#c0272d"/><path d="M50 120h18M74 120h18" stroke="#1b211d" stroke-width="4" stroke-linecap="round"/></svg>`,
    cat: `<svg viewBox="0 0 160 130" aria-hidden="true"><ellipse cx="80" cy="122" rx="58" ry="6" fill="currentColor" opacity=".12"/>
      <path d="M52 42l6-22 14 16z" fill="#e8892c"/><path d="M108 42l-6-22-14 16z" fill="#e8892c"/><path d="M56 38l3-11 7 8z" fill="#f6c3a8"/><path d="M104 38l-3-11-7 8z" fill="#f6c3a8"/>
      <ellipse cx="80" cy="58" rx="32" ry="26" fill="#f0a04b"/><path d="M62 44q4 6 0 12M98 44q-4 6 0 12M80 36v10" stroke="#d07a2a" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="68" cy="58" rx="5" ry="6" fill="#1b211d"/><ellipse cx="92" cy="58" rx="5" ry="6" fill="#1b211d"/><circle cx="70" cy="56" r="1.6" fill="#fff"/><circle cx="94" cy="56" r="1.6" fill="#fff"/>
      <path d="M77 66h6l-3 3z" fill="#e07a8a"/><path d="M80 69q-4 5-8 2M80 69q4 5 8 2" stroke="#7a4b24" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M50 66h-16M50 70l-14 4M110 66h16M110 70l14 4" stroke="#7a4b24" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>
      <ellipse cx="62" cy="76" rx="9" ry="6" fill="#f0a04b"/><ellipse cx="98" cy="76" rx="9" ry="6" fill="#f0a04b"/>
      <path d="M30 74h100l-8 46H38z" fill="#c9a777"/><path d="M30 74l-10-14h44l8 14M130 74l10-14H96l-8 14" fill="#b8956a"/><path d="M76 74v46" stroke="#e2ae45" stroke-width="8" opacity=".85"/><path d="M40 92h80" stroke="#9b7a4e" stroke-width="2" opacity=".35"/>
      <path d="M128 100c14-4 18-18 10-26" stroke="#f0a04b" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`,
  };

  return { setSky, countdown, soundOn, toggleSound, bell, rustle, thud, unwrap, treeSvg, giftsSvg, SLOTS, ILL, reduced };
})();
