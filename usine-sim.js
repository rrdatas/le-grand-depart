/* La Chaîne : logique pure de l'usine (aucun rendu), testable avec Node. */
(function (root) {
  'use strict';

  const START = -9, END = 9;
  const SLOTS = [-6.25, -3.75, -1.25, 1.25, 3.75, 6.25];
  const SPEED = 2.4;   // tapis principal, unités par seconde
  const BACK = 5;      // tapis de retouche
  const GAP = 1.1;     // écart minimal entre deux colis
  const HOP = 0.5;     // saut vers le tapis de retouche
  const SPAWN = 0.9;   // délai minimal entre deux entrées
  const CAP = 240;     // garde-fou des niveaux sans chrono

  const STATIONS = {
    tri:       { time: 0.4, name: 'Tri des demandes', short: 'Tri' },
    contexte:  { time: 0.4, name: 'Page de contexte', short: 'Contexte' },
    agent:     { time: 0.8, name: 'Agent IA', short: 'Agent IA' },
    tests:     { time: 0.6, name: 'Tests', short: 'Tests' },
    relecture: { time: 1.6, name: 'Relecture humaine', short: 'Relecture' },
    commit:    { time: 0.4, name: 'Commit + journal', short: 'Commit' },
  };
  const ORDER = ['tri', 'contexte', 'agent', 'tests', 'relecture', 'commit'];

  // Risque d'erreur de l'agent : [sans contexte, avec contexte]
  const RISK = { bug: [0.45, 0.12], off: [0.35, 0.15] };
  const RETRY = 0.5;   // une retouche guidée par l'erreur se trompe deux fois moins

  const LEVELS = [
    { id: 'pilote', title: 'Le pilote', tools: ['agent'], count: 6, unclear: [], limit: 0, seed: 14, goal: 'deliver' },
    { id: 'filet', title: 'Le filet de sécurité', tools: ['agent', 'tests'], count: 8, unclear: [], limit: 0, seed: 273, goal: 'nobug' },
    { id: 'relecture', title: 'Contexte et relecture', tools: ['contexte', 'agent', 'tests', 'relecture'], count: 8, unclear: [], limit: 45, seed: 550, goal: 'clean' },
    { id: 'migration', title: 'La grande migration', tools: ORDER.slice(), count: 10, unclear: [1, 4, 7], limit: 45, seed: 293, goal: 'full' },
  ];

  function rand(seed, id, attempt, salt) {
    let h = (Math.imul(seed, 374761393) + Math.imul(id + 1, 668265263) + Math.imul(attempt + 1, 1274126177) + Math.imul(salt, 362437)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  function createSim(level, layout) {
    const L = LEVELS[level];
    return {
      L, level, t: 0, nextId: 0, spawnCd: 0, items: [], events: [], over: false, result: null,
      stations: SLOTS.map((x, i) => ({ i, x, key: layout[i] || null, busy: null, flash: 0 })),
      stats: { delivered: 0, ok: 0, bug: 0, off: 0, raw: 0, unversioned: 0, rejects: 0, clarified: 0, fakeTests: 0, lateCtx: 0, emptyReview: 0,
        wastedCtx: 0, wastedCode: 0, untestedReview: 0, earlyCommit: 0 },
    };
  }

  function emit(s, ev) { ev.t = s.t; s.events.push(ev); }

  function reset(it) {
    it.made = false; it.bug = false; it.off = false;
    it.tested = false; it.reviewed = false; it.committed = false;
  }

  function reject(s, it, st, text) {
    s.stats.rejects++;
    it.lane = 'hop'; it.hopT = 0; it.hopFrom = it.x; it.hold = null;
    emit(s, { type: 'reject', slot: st.i, id: it.id, text, tone: 'bad' });
  }

  function apply(s, it, st) {
    const L = s.L;
    switch (st.key) {
      case 'tri':
        if (!it.clear) {
          // Travail fait sur une demande floue : à jeter, la demande va changer une fois précisée.
          const text = it.made ? 'Floue : code jeté' : (it.ctx ? 'Floue : contexte jeté' : 'Floue : à préciser');
          if (it.made) s.stats.wastedCode++;
          else if (it.ctx) s.stats.wastedCtx++;
          it.ctx = false; it.clarify = true; it.lastSeen = 'unclear'; reset(it);
          reject(s, it, st, text); return;
        }
        emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Validée', tone: 'good' });
        return;
      case 'contexte':
        if (it.made) { s.stats.lateCtx++; emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Trop tard : déjà codé', tone: 'warn' }); return; }
        it.ctx = true;
        emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Contexte ajouté', tone: 'info' });
        return;
      case 'agent': {
        if (it.made) return;
        const c = it.ctx ? 1 : 0;
        it.made = true;
        it.bug = rand(L.seed, it.id, it.attempt, 1) < RISK.bug[c] * (it.attempt ? RETRY : 1);
        it.off = !it.clear || rand(L.seed, it.id, it.attempt, 2) < RISK.off[c];
        it.attempt++;
        emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Codé', tone: 'info' });
        return;
      }
      case 'tests':
        if (!it.made) { s.stats.fakeTests++; emit(s, { type: 'fake', slot: st.i, id: it.id, text: '0 test exécuté', tone: 'warn' }); return; }
        if (it.bug) { it.lastSeen = 'bug'; reset(it); reject(s, it, st, 'Bug ! Retour'); return; }
        it.tested = true;
        emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Tests OK', tone: 'good' });
        return;
      case 'relecture':
        if (!it.made) { s.stats.emptyReview++; emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Rien à relire', tone: 'warn' }); return; }
        if (has(s, 'tests') && !it.tested) s.stats.untestedReview++;
        if (it.bug || it.off) {
          const text = it.bug ? 'Bug repéré ! Retour' : (it.clear ? 'Hors sujet ! Retour' : 'Demande floue ! Retour');
          it.lastSeen = it.bug ? 'bug' : 'off';
          reset(it); reject(s, it, st, text); return;
        }
        it.reviewed = true;
        emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Validé', tone: 'good' });
        return;
      case 'commit':
        if (!it.made) return;
        if ((has(s, 'tests') && !it.tested) || (has(s, 'relecture') && !it.reviewed)) s.stats.earlyCommit++;
        it.committed = true;
        emit(s, { type: 'pass', slot: st.i, id: it.id, text: 'Commité', tone: 'good' });
        return;
    }
  }

  function nextStation(s, it) {
    for (const st of s.stations) {
      if (st.key && st.x >= it.x - 1e-6 && it.done.indexOf(st.i) < 0) return st;
    }
    return null;
  }

  function arrive(s, it) {
    const S = s.stats, hasCommit = s.L.tools.indexOf('commit') >= 0;
    it.lane = 'gone';
    S.delivered++;
    let kind, text, tone;
    if (!it.made) { kind = 'raw'; S.raw++; text = 'Rien de produit'; tone = 'bad'; }
    else if (it.bug) { kind = 'bug'; S.bug++; text = 'Bug en production !'; tone = 'bad'; }
    else if (it.off) { kind = 'off'; S.off++; text = it.clear ? 'Hors sujet en prod !' : 'Demande floue livrée !'; tone = 'bad'; }
    else { kind = 'ok'; S.ok++; text = '+1 livré'; tone = 'good'; }
    if (it.made && !it.committed) { S.unversioned++; if (hasCommit && kind === 'ok') { text = 'Livré, non versionné'; tone = 'warn'; } }
    emit(s, { type: 'prod', kind, id: it.id, text, tone });
    if (S.delivered >= s.L.count) end(s, 'done');
  }

  function step(s, dt) {
    if (s.over) return;
    s.t += dt;
    const L = s.L;

    for (const it of s.items) {
      if (it.lane === 'hop') { it.hopT += dt; if (it.hopT >= HOP) it.lane = 'back'; }
    }

    const back = s.items.filter(i => i.lane === 'back').sort((a, b) => a.x - b.x);
    for (let k = 0; k < back.length; k++) {
      const it = back[k];
      const lim = k === 0 ? START : back[k - 1].x + GAP;
      it.x = Math.max(it.x - BACK * dt, Math.min(it.x, lim));
      it.ready = k === 0 && it.x <= START + 1e-6;
    }

    s.spawnCd -= dt;
    let mains = s.items.filter(i => i.lane === 'main');
    const lastX = mains.reduce((m, i) => Math.min(m, i.x), Infinity);
    if (s.spawnCd <= 0 && lastX >= START + GAP) {
      const re = back.length && back[0].ready ? back[0] : null;
      if (re) {
        re.lane = 'main'; re.x = START; re.done = []; re.ready = false; re.lastSeen = null;
        if (re.clarify) { re.clarify = false; re.clear = true; s.stats.clarified++; emit(s, { type: 'clarified', id: re.id, text: 'Demande précisée', tone: 'info' }); }
        s.spawnCd = SPAWN;
      } else if (s.nextId < L.count) {
        const id = s.nextId++;
        s.items.push({ id, lane: 'main', x: START, done: [], hold: null, clear: L.unclear.indexOf(id) < 0, ctx: false, attempt: 0, made: false, bug: false, off: false, tested: false, reviewed: false, committed: false });
        s.spawnCd = SPAWN;
      }
    }

    mains = s.items.filter(i => i.lane === 'main').sort((a, b) => b.x - a.x);
    let front = null;
    for (const it of mains) {
      if (it.hold) {
        it.hold.t -= dt;
        if (it.hold.t <= 0) {
          const st = s.stations[it.hold.slot];
          st.busy = null; it.done.push(st.i); it.hold = null;
          apply(s, it, st);
        }
        if (it.lane === 'main') front = it;
        continue;
      }
      let target = it.x + SPEED * dt;
      if (front) target = Math.min(target, front.x - GAP);
      const st = nextStation(s, it);
      if (st && target >= st.x) {
        target = st.x;
        it.hold = { slot: st.i, t: STATIONS[st.key].time, total: STATIONS[st.key].time };
        st.busy = it.id;
      }
      it.x = Math.max(it.x, target);
      if (it.x >= END) { arrive(s, it); if (s.over) return; continue; }
      front = it;
    }

    if (L.limit && s.t >= L.limit) end(s, 'timeout');
    else if (s.t >= CAP) end(s, 'timeout');
  }

  function end(s, why) {
    s.over = true;
    s.result = evaluate(s, why);
  }

  function has(s, key) { return s.stations.some(st => st.key === key); }
  function slotOf(s, key) { const st = s.stations.find(x => x.key === key); return st ? st.i : -1; }
  function before(s, a, b) { const x = slotOf(s, a), y = slotOf(s, b); return x >= 0 && y >= 0 && x < y; }

  function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }

  // Travail gâché par un poste mal placé, dans l'ordre de la chaîne : la première erreur donne la leçon.
  function orderLesson(S) {
    if (S.wastedCtx) return { title: 'Du contexte jeté', lesson: 'Le contexte a été préparé pour ' + plural(S.wastedCtx, 'demande floue', 'demandes floues') + ', puis jeté quand le tri les a renvoyées en précision. Trie d’abord : on ne prépare le contexte que pour une demande validée.' };
    if (S.wastedCode) return { title: 'Du code jeté', lesson: 'L’agent a codé ' + plural(S.wastedCode, 'demande floue', 'demandes floues') + ' avant le tri : tout est reparti à zéro. Le tri se fait à l’entrée de la chaîne.' };
    if (S.lateCtx) return { title: 'Contexte trop tard', lesson: 'Le contexte est arrivé après l’agent : il avait déjà codé à l’aveugle. Le contexte se donne avant le travail.' };
    if (S.fakeTests) return { title: 'Des tests à vide', lesson: 'Le poste de tests était avant l’agent : ' + plural(S.fakeTests, 'passage', 'passages') + ' sans rien à tester. Un test qui n’a rien exécuté n’est pas un succès.' };
    if (S.emptyReview) return { title: 'Une relecture à vide', lesson: 'La relecture était avant l’agent : il n’y avait rien à relire. L’humain vérifie le travail fini.' };
    if (S.untestedReview) return { title: 'L’humain relit du non testé', lesson: 'La relecture humaine a reçu ' + plural(S.untestedReview, 'version non testée', 'versions non testées') + '. Les tests d’abord, l’humain ensuite : son temps sert à voir le hors-sujet, pas les bugs qu’une machine trouve.' };
    if (S.earlyCommit) return { title: 'Commité trop tôt', lesson: plural(S.earlyCommit, 'version a été commitée', 'versions ont été commitées') + ' avant d’être testées et relues. On ne versionne que ce qui a passé les tests et la relecture.' };
    return null;
  }

  function evaluate(s, why) {
    const S = s.stats, L = s.L, out = { why, time: s.t, stats: S, pass: false, title: '', lesson: '', detail: '' };
    const incidents = S.bug + S.off + S.raw;
    const looping = s.items.some(i => i.lane !== 'gone' && !i.clear);

    if (S.raw > 0 || !has(s, 'agent')) {
      out.title = 'Rien n’a été produit';
      out.lesson = 'Des demandes sont arrivées en production sans être traitées. Place l’agent IA sur la chaîne.';
      return out;
    }

    if (L.goal === 'deliver') {
      out.pass = true;
      out.title = 'Pilote terminé';
      out.lesson = 'Une IA seule livre vite. Elle livre aussi vite ses erreurs.';
      out.detail = incidents ? plural(S.bug, 'bug', 'bugs') + ' et ' + plural(S.off, 'livrable hors sujet', 'livrables hors sujet') + ' sont arrivés en production.' : 'Aucun incident cette fois : coup de chance.';
      return out;
    }

    if (why === 'timeout') {
      out.title = 'Trop lent';
      if (L.unclear.length && looping && !has(s, 'tri')) out.lesson = 'Des demandes floues tournent en rond : l’agent devine, la relecture refuse. Trie-les à l’entrée : une demande validée, un périmètre écrit.';
      else if (!has(s, 'contexte') || !before(s, 'contexte', 'agent')) out.lesson = 'Sans contexte, l’agent se trompe souvent et tout repart en retouche. Donne-lui une page de contexte avant qu’il travaille.';
      else if (orderLesson(S)) out.lesson = orderLesson(S).lesson;
      else out.lesson = 'L’ordre compte : demande triée, contexte, agent, tests, relecture, commit.';
      return out;
    }

    if (S.bug > 0) {
      out.title = plural(S.bug, 'bug', 'bugs') + ' en production';
      if (S.fakeTests > 0 && !before(s, 'agent', 'tests')) out.lesson = 'Le poste de tests était placé avant l’agent : il n’avait rien à tester. Un test qui n’a rien exécuté n’est pas un succès.';
      else out.lesson = 'Des bugs sont passés : place un poste de tests après l’agent.';
      return out;
    }

    if (L.goal === 'nobug') {
      out.pass = true;
      out.title = 'Zéro bug en production';
      out.lesson = S.off ? 'Mais regarde : ' + plural(S.off, 'livrable hors sujet est passé', 'livrables hors sujet sont passés') + '. Les tests disent que ça marche, pas que c’est ce qui était demandé.' : 'Les tests renvoient ce qui casse avant la production.';
      return out;
    }

    if (S.off > 0) {
      out.title = plural(S.off, 'livrable hors sujet', 'livrables hors sujet');
      if (has(s, 'relecture') && !before(s, 'agent', 'relecture')) out.lesson = 'La relecture était placée avant l’agent : il n’y avait rien à relire. L’humain vérifie le travail fini.';
      else if (L.unclear.length && !has(s, 'tri')) out.lesson = 'Des demandes floues sont arrivées en production. Trie-les à l’entrée : l’IA ne travaille que sur une demande validée.';
      else out.lesson = 'Les tests ne voient pas un travail hors sujet. Seul un humain vérifie que c’est bien ce qui était demandé : ajoute la relecture après l’agent.';
      return out;
    }

    if (L.goal === 'full' && S.unversioned > 0) {
      out.title = 'Livré, mais pas versionné';
      out.lesson = 'Tout est arrivé, mais rien n’est versionné. Un lot, un commit, une ligne au journal : on sait toujours revenir en arrière.';
      return out;
    }

    // Tout est livré proprement, mais un poste mal placé a gâché du travail : l'ordre fait partie de la leçon.
    const ord = orderLesson(S);
    if (ord) {
      out.title = ord.title;
      out.lesson = 'Tout est livré, mais pas efficacement. ' + ord.lesson;
      out.detail = 'Ordre conseillé : ' + L.tools.map(k => { const n = STATIONS[k].short; return n[0].toLowerCase() + n.slice(1); }).join(', ') + '.';
      return out;
    }

    out.pass = true;
    if (L.goal === 'full') {
      out.title = 'Migration réussie';
      out.lesson = 'Demande triée, contexte court, agent, tests, relecture humaine, commit. C’est exactement comme ça que j’ai travaillé.';
    } else {
      out.title = 'Zéro incident';
      out.lesson = 'Le contexte réduit les erreurs, les tests renvoient les bugs, l’humain signe.';
    }
    return out;
  }

  const api = { START, END, SLOTS, SPEED, BACK, GAP, HOP, STATIONS, ORDER, LEVELS, RISK, createSim, step };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UsineSim = api;
})(typeof self !== 'undefined' ? self : this);
