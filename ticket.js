/* Le ticket à gratter : six cases (les six postes de l'usine) puis un bonus. */
(function () {
  'use strict';
  const D = window.DEPART, C = window.Commun;
  const grid = document.getElementById('grid');
  const bonus = document.getElementById('bonus');
  document.getElementById('kicker').textContent = D.kicker;
  document.getElementById('jackpotLine').textContent = D.jackpot;

  grid.innerHTML = D.steps.map((s, i) =>
    '<div class="cell" data-i="' + i + '"><div class="prize"><span class="n">' + (i + 1) + '</span>' + C.icon(s.key) +
    '<h3>' + C.esc(s.title) + '</h3><p>' + C.esc(s.tip) + '</p><a class="more" href="#guide-' + s.key + '">Lire la fiche détaillée →</a></div><canvas class="foil" aria-hidden="true"></canvas></div>').join('');

  const cells = Array.from(grid.querySelectorAll('.cell')).concat(bonus);
  const foils = cells.map(c => c.querySelector('.foil'));
  const isBonus = c => c === bonus;
  let revealed = 0, jackpot = false, celebrated = false;

  function bonusLocked() { return revealed < D.steps.length; }

  function paint(cell) {
    const cv = cell.querySelector('.foil'), r = cv.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const g = cv.getContext('2d'), w = cv.width, h = cv.height;
    g.globalCompositeOperation = 'source-over';
    const locked = isBonus(cell) && bonusLocked();
    const grad = g.createLinearGradient(0, 0, w, h);
    if (locked) { grad.addColorStop(0, '#8a8fa3'); grad.addColorStop(.5, '#b5b9c8'); grad.addColorStop(1, '#7c8197'); }
    else { grad.addColorStop(0, '#b9bfcc'); grad.addColorStop(.45, '#eef0f5'); grad.addColorStop(.55, '#dfe2ea'); grad.addColorStop(1, '#a8aebd'); }
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) {
      g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(60,64,80,.12)';
      g.fillRect(Math.random() * w, Math.random() * h, dpr, dpr);
    }
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.35);
    g.fillStyle = 'rgba(70,74,92,.10)'; g.font = '900 ' + 13 * dpr + 'px Nunito, sans-serif'; g.textAlign = 'center';
    for (let y = -h; y < h; y += 26 * dpr) for (let x = -w; x < w; x += 92 * dpr) g.fillText('GRATTEZ', x + (y / (26 * dpr) % 2) * 46 * dpr, y);
    g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (locked) {
      g.fillStyle = '#2b2a3f'; g.font = 22 * dpr + 'px Bungee, Impact, sans-serif';
      g.fillText('BONUS', w / 2, h / 2 - 14 * dpr);
      g.font = '800 ' + 14 * dpr + 'px Nunito, sans-serif';
      g.fillText('Se débloque après les six cases', w / 2, h / 2 + 16 * dpr);
    } else {
      const cy = isBonus(cell) ? h / 2 : h / 2 - 8 * dpr, R = 26 * dpr;
      g.beginPath(); g.arc(w / 2, cy, R, 0, Math.PI * 2); g.fillStyle = '#ffd23f'; g.fill();
      g.lineWidth = 3 * dpr; g.strokeStyle = '#17152b'; g.stroke();
      g.beginPath(); g.arc(w / 2, cy, R * .62, 0, Math.PI * 2); g.strokeStyle = '#c99700'; g.lineWidth = 2 * dpr; g.stroke();
      g.fillStyle = '#17152b'; g.font = 16 * dpr + 'px Bungee, Impact, sans-serif';
      g.fillText(isBonus(cell) ? '★' : String(cells.indexOf(cell) + 1), w / 2, cy + 1 * dpr);
      g.font = '900 ' + 14 * dpr + 'px Nunito, sans-serif';
      if (isBonus(cell)) { g.textAlign = 'left'; g.fillText('Grattez le bonus !', w / 2 + R + 12 * dpr, cy); g.textAlign = 'center'; }
      else g.fillText('Grattez ici', w / 2, cy + R + 18 * dpr);
    }
    cell.dataset.w = r.width; cell.dataset.h = r.height;
  }

  function paintAll(force) {
    for (const c of cells) {
      if (c.classList.contains('done')) continue;
      const r = c.getBoundingClientRect();
      if (force || +c.dataset.w !== r.width || +c.dataset.h !== r.height) paint(c);
    }
  }

  function coverage(cv) {
    const g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height).data;
    let clear = 0, n = 0;
    for (let i = 3; i < d.length; i += 4 * 7) { n++; if (d[i] < 128) clear++; }
    return n ? clear / n : 0;
  }

  function reveal(cell, quiet) {
    if (cell.classList.contains('done')) return;
    if (isBonus(cell) && bonusLocked()) return;
    cell.classList.add('done');
    if (!quiet) C.sound.chime();
    if (isBonus(cell)) { jackpot = true; setTimeout(celebrate, quiet ? 0 : 650); return; }
    revealed++;
    if (!bonusLocked()) paint(bonus);
  }

  function celebrate(silent) {
    if (celebrated) return;
    celebrated = true;
    if (!silent) { C.confetti(); C.sound.fanfare(); }
    showFarewell();
  }

  function showFarewell() {
    C.openModal('<span class="stamp">Ticket gagnant</span><h2>Jackpot !</h2><p class="lead">' + C.esc(D.jackpot) + '</p>' + C.farewellHtml() +
      '<div class="actions"><a class="btn pink" href="#usine">Visiter l’usine · 3 min</a><a class="btn main" href="#guide">Le mode d’emploi · 5 min</a><button class="btn" type="button" id="fClose">Revoir le ticket</button></div>',
      { fClose: () => C.closeModal() });
  }

  /* ---------- Grattage ---------- */
  let active = false, last = null, touched = new Set(), checkT = 0;
  function scratchTo(x, y) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (let k = 0; k < cells.length; k++) {
      const cell = cells[k], cv = foils[k];
      if (cell.classList.contains('done') || (isBonus(cell) && bonusLocked())) continue;
      const r = cv.getBoundingClientRect();
      const pad = 30;
      const minX = Math.min(last.x, x), maxX = Math.max(last.x, x), minY = Math.min(last.y, y), maxY = Math.max(last.y, y);
      if (maxX < r.left - pad || minX > r.right + pad || maxY < r.top - pad || minY > r.bottom + pad) continue;
      const g = cv.getContext('2d');
      g.globalCompositeOperation = 'destination-out';
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 38 * dpr;
      g.beginPath();
      g.moveTo((last.x - r.left) * dpr, (last.y - r.top) * dpr);
      g.lineTo((x - r.left) * dpr + 0.01, (y - r.top) * dpr);
      g.stroke();
      touched.add(k);
    }
    last = { x, y };
    C.sound.scratch();
    const now = performance.now();
    if (now - checkT > 120) { checkT = now; check(); }
  }
  function check() {
    for (const k of touched) if (coverage(foils[k]) > 0.5) reveal(cells[k]);
    touched.clear();
  }
  for (const cv of foils) {
    cv.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      active = true; last = { x: e.clientX, y: e.clientY };
      scratchTo(e.clientX + 0.5, e.clientY + 0.5);
    });
    cv.addEventListener('pointermove', e => {
      if (!active) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const p of (evs.length ? evs : [e])) scratchTo(p.clientX, p.clientY);
    });
    const stop = () => { if (active) { active = false; check(); } };
    cv.addEventListener('pointerup', stop);
    cv.addEventListener('pointercancel', stop);
  }

  document.getElementById('scratchAll').addEventListener('click', () => {
    const todo = cells.filter(c => !c.classList.contains('done'));
    todo.forEach((c, i) => setTimeout(() => reveal(c), i * 260));
  });
  const soundBtn = document.getElementById('soundBtn');
  soundBtn.addEventListener('click', () => {
    const on = C.sound.toggle();
    soundBtn.textContent = on ? 'Son : activé' : 'Son : coupé';
    soundBtn.setAttribute('aria-pressed', String(on));
  });

  let roT = 0;
  const ro = new ResizeObserver(() => { clearTimeout(roT); roT = setTimeout(() => paintAll(false), 120); });
  ro.observe(grid);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paintAll(true));
  document.addEventListener('depart:view', e => { if (e.detail === 'ticket') requestAnimationFrame(() => paintAll(false)); });

  window.Ticket = {
    get revealed() { return revealed; }, get jackpot() { return jackpot; },
    rect(i) { const r = foils[i].getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; },
    revealAll(silent) { cells.forEach(c => reveal(c, true)); if (silent) celebrate(true); },
    paintAll,
  };
})();
