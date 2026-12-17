/* Éléments partagés : icônes, couleurs, son, confettis, fenêtre, navigation. */
(function () {
  'use strict';
  const D = window.DEPART;

  const COLORS = { tri: '#f07a2a', contexte: '#159f90', agent: '#5468f0', tests: '#23a85a', relecture: '#ff4f8b', commit: '#d99a00' };
  const PATHS = {
    tri: '<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.6"/>',
    contexte: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/>',
    agent: '<rect x="4.5" y="8" width="15" height="11.5" rx="3"/><path d="M12 8V4.5M9 16h6"/><circle cx="12" cy="3.4" r="1.1"/><circle cx="9.3" cy="12.6" r="1.2"/><circle cx="14.7" cy="12.6" r="1.2"/>',
    tests: '<path d="M9 2.5h6M10 2.5v6L4.6 18.4A2 2 0 0 0 6.4 21.5h11.2a2 2 0 0 0 1.8-3.1L14 8.5v-6"/><path d="m8.5 15.5 2.3 2.3 4.7-4.6"/>',
    relecture: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    commit: '<circle cx="12" cy="12" r="3.6"/><path d="M2 12h6.4M15.6 12H22"/>',
  };
  function icon(key) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="background:' + COLORS[key] + '" aria-hidden="true">' + PATHS[key] + '</svg>';
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function step(key) { return D.steps.find(s => s.key === key); }

  /* ---------- Son (coupé par défaut) ---------- */
  let ctx = null, on = false, lastScratch = 0, noise = null;
  function ac() {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A();
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, at, dur, type, vol) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime + at);
    g.gain.linearRampToValueAtTime(vol || 0.12, c.currentTime + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + at + dur);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.05);
  }
  const sound = {
    get on() { return on; },
    toggle() { on = !on; if (on) { ac(); tone(660, 0, 0.12); } return on; },
    scratch() {
      if (!on) return;
      const now = performance.now(); if (now - lastScratch < 70) return; lastScratch = now;
      const c = ac(); if (!c) return;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 1500; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.09, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.09);
      s.connect(f).connect(g).connect(c.destination); s.start(); s.stop(c.currentTime + 0.1);
    },
    chime() { if (on) { tone(784, 0, 0.18); tone(1175, 0.08, 0.26); } },
    good() { if (on) tone(880, 0, 0.12, 'sine', 0.08); },
    bad() { if (on) { tone(196, 0, 0.22, 'square', 0.05); tone(147, 0.1, 0.25, 'square', 0.05); } },
    fanfare() { if (on) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.11)); },
    click() { if (on) tone(520, 0, 0.06, 'square', 0.04); },
  };

  /* ---------- Confettis ---------- */
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.getElementById('confetti'), g = cv.getContext('2d');
    cv.hidden = false;
    const w = cv.width = innerWidth * devicePixelRatio, h = cv.height = innerHeight * devicePixelRatio;
    const cols = ['#ffd23f', '#ff4f8b', '#ffffff', '#5468f0', '#23a85a', '#f07a2a'];
    const P = Array.from({ length: 160 }, () => ({
      x: w / 2 + (Math.random() - .5) * w * .3, y: h * .35, vx: (Math.random() - .5) * w * .018, vy: -Math.random() * h * .022 - h * .006,
      r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3, s: (6 + Math.random() * 8) * devicePixelRatio, c: cols[(Math.random() * cols.length) | 0],
    }));
    const t0 = performance.now();
    (function frame(t) {
      g.clearRect(0, 0, w, h);
      for (const p of P) {
        p.vy += h * .0006; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
      }
      if (t - t0 < 3800) requestAnimationFrame(frame); else { g.clearRect(0, 0, w, h); cv.hidden = true; }
    })(t0);
  }

  /* ---------- Fenêtre ---------- */
  const modal = document.getElementById('modal'), card = document.getElementById('modalCard');
  function openModal(html, handlers) {
    card.innerHTML = html;
    modal.hidden = false;
    for (const [id, fn] of Object.entries(handlers || {})) {
      const el = card.querySelector('#' + id);
      if (el) el.addEventListener('click', fn);
    }
    const first = card.querySelector('.actions .btn') || card.querySelector('button, a');
    if (first) first.focus({ preventScroll: true });
  }
  function closeModal() { modal.hidden = true; card.innerHTML = ''; }

  function farewellHtml() {
    const links = D.links.filter(l => l.href).map(l => '<li><a href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a></li>').join('');
    return D.message.map(p => '<p>' + esc(p) + '</p>').join('') +
      '<p class="sig">' + esc(D.signature) + '</p>' + (links ? '<ul class="links">' + links + '</ul>' : '');
  }
  function chainHtml() {
    return '<div class="chain">' + D.steps.map((s, i) => '<span>' + icon(s.key) + esc(s.tool) + '</span>' + (i < D.steps.length - 1 ? '<i>›</i>' : '')).join('') + '</div>';
  }

  /* ---------- Navigation ---------- */
  // #ticket, #usine, #guide ou #guide-<règle> (ouvre le mode d'emploi sur la fiche de cette règle).
  const views = { ticket: document.getElementById('v-ticket'), usine: document.getElementById('v-usine'), guide: document.getElementById('v-guide') };
  const tabs = { ticket: document.getElementById('tabTicket'), usine: document.getElementById('tabUsine'), guide: document.getElementById('tabGuide') };
  let current = null;
  function parse() {
    const h = location.hash;
    if (h === '#usine') return { v: 'usine' };
    const m = /^#guide(?:-([a-z]+))?$/.exec(h);
    if (m) return { v: 'guide', anchor: m[1] };
    return { v: 'ticket' };
  }
  function route() {
    const { v, anchor } = parse();
    const changed = v !== current;
    closeModal();
    if (changed) {
      current = v;
      for (const k in views) { views[k].hidden = k !== v; tabs[k].removeAttribute('aria-current'); if (k === v) tabs[k].setAttribute('aria-current', 'page'); }
      document.dispatchEvent(new CustomEvent('depart:view', { detail: v }));
    }
    const target = anchor && document.getElementById('fiche-' + anchor);
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    else if (changed) scrollTo(0, 0);
  }
  addEventListener('hashchange', route);

  // Hauteur réelle de l'en-tête (il passe sur deux lignes sur téléphone) : l'usine occupe le reste de l'écran.
  const top = document.querySelector('.top');
  const setTop = () => document.documentElement.style.setProperty('--top', top.offsetHeight + 'px');
  new ResizeObserver(setTop).observe(top); setTop();

  window.Commun = { COLORS, icon, esc, step, sound, confetti, openModal, closeModal, farewellHtml, chainHtml, route, get view() { return current; } };
})();
