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
  // jednoduchý deterministický generátor, aby strom i dárky vypadaly pokaždé stejně
  const rnd = (i) => { const x = Math.sin(i * 999.13) * 10000; return x - Math.floor(x); };

  /* Tvar stromu: vrchol 300/70, spodní větve kolem y=592 */
  const APEX = 70, BASE = 592;
  const halfW = (y) => 34 + (y - 100) / (BASE - 100) * 246;   // poloviční šířka koruny v dané výšce

  /* Rozmístění ozdob: řady jako trojúhelník (1, 2, 3, …), dolní řady širší */
  function slots(n) {
    if (!n) return [];
    const R = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2);
    const rows = Array.from({ length: R }, (_, i) => i + 1);
    let extra = rows.reduce((a, b) => a + b, 0) - n;
    for (let i = 0; extra > 0; i = (i + 1) % R) if (rows[i] > 0) { rows[i]--; extra--; }
    const used = rows.filter(c => c > 0);
    const span = Math.min(290, 140 * (used.length - 1)), y0 = 360 - span / 2, y1 = y0 + span;
    const out = [];
    used.forEach((c, r) => {
      const y = used.length === 1 ? y0 : y0 + (y1 - y0) * r / (used.length - 1);
      const hw = halfW(y) * .84;
      for (let k = 0; k < c; k++) {
        const x = 300 - hw + 2 * hw * (k + .5) / c;
        out.push([x + (rnd(r * 7 + k) - .5) * 10, y + (rnd(r * 13 + k) - .5) * 14]);
      }
    });
    return out;
  }

  /* Hvězda na špičku: broušená zlatá hvězda z 10 plošek nasvícených podle úhlu ke světlu */
  function starSvg() {
    const cx = 300, cy = 61, Ro = 44, Ri = 18.5, H = 16, Hi = 3;
    const L = [-.5, -.62, .6], ll = Math.hypot(...L), Ld = L.map(v => v / ll);
    const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const out = [], inn = [];
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; out.push(pt(Ro, a)); inn.push(pt(Ri, a + Math.PI / 5)); }
    const gold = (b) => {                      // jas 0–1 → barva zlata
      const stops = [[0, [92, 56, 10]], [.35, [176, 120, 32]], [.6, [226, 172, 66]], [.8, [246, 214, 128]], [1, [255, 248, 222]]];
      for (let i = 1; i < stops.length; i++) if (b <= stops[i][0]) {
        const [a0, c0] = stops[i - 1], [a1, c1] = stops[i], t = (b - a0) / (a1 - a0);
        return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * t)).join(',')})`;
      }
      return 'rgb(255,248,222)';
    };
    let facets = '', defs = '', k = 0;
    const tri = (A, B, Cz) => {                // A,B v rovině (z), střed zvednutý
      const P0 = [cx, cy, H], P1 = [A[0], A[1], A[2]], P2 = [B[0], B[1], B[2]];
      const u = P1.map((v, i) => v - P0[i]), v = P2.map((w, i) => w - P0[i]);
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n[2] < 0) n = n.map(x => -x);
      const nl = Math.hypot(...n); n = n.map(x => x / nl);
      const d = Math.max(0, n[0] * Ld[0] + n[1] * Ld[1] + n[2] * Ld[2]);
      const b = Math.min(1, .12 + d * .98);
      const id = 'sf' + (k++), ex = (A[0] + B[0]) / 2, ey = (A[1] + B[1]) / 2;
      defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}"><stop offset="0" stop-color="${gold(Math.min(1, b + .14))}"/><stop offset="1" stop-color="${gold(Math.max(0, b - .12))}"/></linearGradient>`;
      facets += `<path d="M${cx} ${cy} L${A[0].toFixed(1)} ${A[1].toFixed(1)} L${B[0].toFixed(1)} ${B[1].toFixed(1)}Z" fill="url(#${id})"/>`;
    };
    for (let i = 0; i < 5; i++) {
      const P = [...out[i], 0], Qa = [...inn[i], Hi], Qb = [...inn[(i + 4) % 5], Hi];
      tri(Qb, P); tri(P, Qa);
    }
    const ridges = out.map(([x, y]) => `M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    const valleys = inn.map(([x, y]) => `M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    const outline = 'M' + out.map((p, i) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}L${inn[i][0].toFixed(1)} ${inn[i][1].toFixed(1)}`).join('L') + 'Z';
    const glint = (x, y, s, dl) => `<path class="glint" style="--gd:${dl}s" transform="translate(${x} ${y}) scale(${s})" d="M0 -9 C1 -2 2 -1 9 0 C2 1 1 2 0 9 C-1 2 -2 1 -9 0 C-2 -1 -1 -2 0 -9Z" fill="#fffef4"/>`;
    return `<defs>${defs}
        <radialGradient id="sglow"><stop offset="0" stop-color="#fff4cf" stop-opacity=".75"/><stop offset=".35" stop-color="#ffd977" stop-opacity=".28"/><stop offset="1" stop-color="#ffcf5c" stop-opacity="0"/></radialGradient>
        <filter id="sblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
        <filter id="sshadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="2" dy="4" stdDeviation="3" flood-color="#000" flood-opacity=".45"/></filter></defs>
      <circle class="star-glow" cx="${cx}" cy="${cy + 2}" r="86" fill="url(#sglow)"/>
      <g filter="url(#sshadow)">
        <path d="${outline}" fill="#6b440c" transform="translate(${cx} ${cy}) scale(1.05) translate(${-cx} ${-cy})"/>
        ${facets}
        <path d="${ridges}" stroke="#fff7d6" stroke-opacity=".55" stroke-width="1" fill="none"/>
        <path d="${valleys}" stroke="#5a3a08" stroke-opacity=".45" stroke-width="1" fill="none"/>
        <path d="${outline}" fill="none" stroke="#7a4f12" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="${outline}" fill="none" stroke="#fff3c6" stroke-opacity=".35" stroke-width=".8" stroke-linejoin="round" transform="translate(${cx} ${cy}) scale(.93) translate(${-cx} ${-cy})"/>
        <ellipse cx="${cx - 11}" cy="${cy - 14}" rx="5" ry="2.2" transform="rotate(-35 ${cx - 11} ${cy - 14})" fill="#fff" opacity=".75" filter="url(#sblur)"/>
      </g>
      ${glint(cx - 13, cy - 15, .9, 0)}${glint(cx + 29, cy - 8, .55, 1.3)}${glint(cx - 20, cy + 22, .5, 2.4)}${glint(cx + 2, cy - 38, .45, 3.1)}`;
  }

  /* Strom: namalovaný obrázek z jehliček (tree.webp) + živá světýlka a hvězda přes něj */
  function treeSvg() {
    // světýlka: volně navinuté řetězy (šikmé oblouky), nepravidelné rozestupy a mírný rozptyl
    const cols = ['#ffe2a6', '#ffe2a6', '#ff6b5e', '#ffe2a6', '#ffd56b', '#7ff0b0', '#ffe2a6', '#86c8ff'];
    const crown = (y) => Math.min(halfW(y), (y - 72) * .5);
    let lights = '', wires = '', n = 0;
    [150, 205, 262, 322, 386, 452, 520].forEach((y, i) => {
      const hw = crown(y + 20) * .9, tilt = (i % 2 ? 1 : -1) * (26 + i * 3), sag = 14 + i * 4;
      const P = (t) => [300 - hw + 2 * hw * t, y + tilt * (t - .5) + Math.sin(Math.PI * t) * sag];
      let d = ''; for (let k = 0; k <= 30; k++) { const [x, yy] = P(k / 30); d += (k ? 'L' : 'M') + x.toFixed(1) + ' ' + yy.toFixed(1); }
      wires += `<path d="${d}"/>`;
      let t = .03 + rnd(i * 11) * .05;
      while (t < .98) {
        const s = i * 100 + Math.round(t * 1000);
        if (rnd(s * 1.7) > .12) {                       // občas žárovka „chybí“ (schovaná ve větvích)
          const [x, yy] = P(t);
          const jx = (rnd(s * 2.3) - .5) * 12, jy = (rnd(s * 3.1) - .5) * 14;
          const c = cols[n % cols.length], r = 9 + rnd(s) * 5;
          const X = (x + jx).toFixed(1), Y = (yy + jy + 3).toFixed(1);
          lights += `<g class="fl" style="--dl:${(rnd(s * 1.9) * 3).toFixed(2)}s;--du:${(2.2 + rnd(s * 2.9) * 2.4).toFixed(2)}s"><circle cx="${X}" cy="${Y}" r="${r.toFixed(1)}" fill="${c}" opacity=".3" filter="url(#bl)"/><circle cx="${X}" cy="${Y}" r="3.3" fill="#fffdf2"/><circle cx="${X}" cy="${Y}" r="3.3" fill="none" stroke="${c}" stroke-width="1.6"/></g>`;
          n++;
        }
        t += (24 + rnd(i * 31 + t * 97) * 22) / (2 * hw + 1);   // nepravidelné rozestupy
      }
    });
    // pár zatoulaných světýlek mimo řetězy, ať to nepůsobí strojově
    for (let k = 0; k < 10; k++) {
      const y = 160 + rnd(k * 5.5) * 400, hw = crown(y) * .7, x = 300 + (rnd(k * 8.1) * 2 - 1) * hw, c = cols[(k * 3) % cols.length];
      lights += `<g class="fl" style="--dl:${(rnd(k * 4.4) * 3).toFixed(2)}s;--du:${(2.6 + rnd(k) * 2).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="${c}" opacity=".28" filter="url(#bl)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#fffdf2"/></g>`;
    }
    return `<svg class="tree-svg under-svg" viewBox="0 0 600 700" aria-hidden="true">
      <defs><radialGradient id="skirt" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#d23a3f"/><stop offset="1" stop-color="#8f1a20"/></radialGradient></defs>
      <ellipse cx="300" cy="672" rx="285" ry="22" fill="currentColor" opacity=".08"/>
      <ellipse cx="300" cy="652" rx="232" ry="30" fill="url(#skirt)"/>
      <ellipse cx="300" cy="652" rx="232" ry="30" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="1 13" stroke-linecap="round" opacity=".95"/>
      <ellipse cx="300" cy="645" rx="46" ry="9" fill="#000" opacity=".28"/>
    </svg>
    <img class="tree-img" src="/tree.webp" alt="" width="600" height="700" decoding="async">
    <svg class="tree-svg" viewBox="0 0 600 700" aria-hidden="true">
      <defs>
        <filter id="bl" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
        <radialGradient id="starG" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff6cf"/><stop offset=".45" stop-color="#f6d27a"/><stop offset="1" stop-color="#c58e2c"/></radialGradient>
        <radialGradient id="glow"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".4" stop-color="#ffe08a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
      </defs>
      <g class="wires" fill="none" stroke="#0b140f" stroke-opacity=".35" stroke-width="1.1">${wires}</g><g class="lights">${lights}</g>
      ${starSvg()}
    </svg>`;
  }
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

  return { setSky, countdown, soundOn, toggleSound, bell, rustle, thud, unwrap, treeSvg, giftsSvg, slots, ILL, reduced };
})();
