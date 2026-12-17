/* L'usine : rendu Three.js, interface et niveaux. La logique vit dans usine-sim.js. */
(function () {
  'use strict';
  const D = window.DEPART, C = window.Commun, S = window.UsineSim;
  // Copie locale d'abord (aucune dépendance réseau), CDN en secours.
  const THREE_URLS = ['vendor/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'];
  const $ = id => document.getElementById(id);
  const stage = $('uStage'), labelLayer = $('uLabels'), loading = $('uLoading');
  const toolsEl = $('uTools'), statsEl = $('uStats'), runBtn = $('uRun'), fastBtn = $('uFast'), resetBtn = $('uReset');

  const BELT_TOP = 0.5, BACK_TOP = 0.31, Z_BACK = -2.6;
  const LEVEL_TEXT = [
    { story: 'On teste l’IA sur six demandes. Pose l’agent IA sur un emplacement du tapis, puis lance la chaîne.', hint: 'Choisis un poste en bas, puis touche un emplacement numéroté sur le tapis. Touche un poste posé pour le retirer.' },
    { story: 'Le pilote a mis des bugs en production. Nouveau poste : les tests. Ils renvoient en retouche tout ce qui casse.', hint: 'L’ordre des postes compte.' },
    { story: 'Certains livrables marchent, mais ne font pas ce qui était demandé. Deux nouveaux postes : la page de contexte, pour que l’agent se trompe moins, et la relecture humaine, lente mais lucide.', hint: 'Chaque retouche repart au début du tapis : ça coûte du temps.' },
    { story: 'La nouvelle architecture data arrive : dix demandes, dont trois floues. Derniers postes : le tri à l’entrée, et le commit qui versionne chaque lot avec sa ligne au journal.', hint: 'Six postes, six emplacements : à toi de trouver l’ordre.' },
  ];
  function goalText(L) {
    const lim = L.limit ? ', en moins de ' + L.limit + ' s' : '';
    if (L.goal === 'deliver') return 'Livrer ' + L.count + ' demandes en production.';
    if (L.goal === 'nobug') return 'Zéro bug en production.';
    if (L.goal === 'clean') return 'Zéro incident en production' + lim + '.';
    return L.count + ' demandes, zéro incident, tout versionné' + lim + '.';
  }

  const st = { level: 0, layout: [null, null, null, null, null, null], sel: null, mode: 'edit', sim: null, fast: false, paused: false, acc: 0, ev: 0, endShown: false, intro: true };

  /* ======================= Three.js ======================= */
  let T = null, renderer, scene, camera, raycaster, ready = false, loadP = null, raf = 0, lastT = 0, clock = 0;
  const M = {}, G = {};
  const hits = [], pads = [], stations = [null, null, null, null, null, null], items = new Map(), pops = [], labels = [];
  let ghost, hover = -1, beltTex, backTex, prod, prodFlash = { c: null, t: 0 }, prodShake = 0, clockHand = null;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (!loadP) loadP = new Promise((res, rej) => {
      const next = i => {
        if (i >= THREE_URLS.length) return rej(new Error('three'));
        const s = document.createElement('script');
        s.src = THREE_URLS[i]; s.onload = () => (window.THREE ? res(window.THREE) : next(i + 1)); s.onerror = () => { s.remove(); next(i + 1); };
        document.head.appendChild(s);
      };
      next(0);
    });
    return loadP;
  }

  function std(color, extra) { return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.78, metalness: 0.04 }, extra || {})); }
  function mesh(geo, mat, x, y, z, parent) {
    const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m;
  }
  function box(w, h, d, mat, x, y, z, parent) { return mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent); }
  function cyl(rt, rb, h, mat, x, y, z, parent, seg) { return mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), mat, x, y, z, parent); }
  function sph(r, mat, x, y, z, parent) { return mesh(new T.SphereGeometry(r, 20, 14), mat, x, y, z, parent); }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return new T.CanvasTexture(c);
  }
  function beltTexture(dir) {
    const t = canvasTex(128, 64, (g) => {
      g.fillStyle = '#2b2d3b'; g.fillRect(0, 0, 128, 64);
      g.strokeStyle = '#43475c'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      if (dir > 0) { g.moveTo(44, 12); g.lineTo(72, 32); g.lineTo(44, 52); } else { g.moveTo(84, 12); g.lineTo(56, 32); g.lineTo(84, 52); }
      g.stroke();
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(18.4 / 1.2, 1);
    return t;
  }
  function iconTex(kind) {
    return canvasTex(128, 128, (g) => {
      const bg = { unclear: '#8b8fa3', bug: '#e5383b', off: '#f08a00', tested: '#23a85a', reviewed: '#ff4f8b' }[kind];
      g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
      g.lineWidth = 8; g.strokeStyle = '#ffffff'; g.stroke();
      g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (kind === 'unclear') { g.font = '900 74px Nunito, Arial, sans-serif'; g.fillText('?', 64, 68); }
      if (kind === 'off') { g.font = '900 78px Nunito, Arial, sans-serif'; g.fillText('≠', 64, 66); }
      if (kind === 'tested' || kind === 'reviewed') {
        g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(38, 66); g.lineTo(56, 84); g.lineTo(90, 46); g.stroke();
        if (kind === 'reviewed') { g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 40, 0.2, Math.PI * 2 - 0.2); g.stroke(); }
      }
      if (kind === 'bug') {
        g.lineWidth = 6; g.lineCap = 'round';
        for (const s of [-1, 1]) for (const y of [52, 66, 80]) { g.beginPath(); g.moveTo(64 + s * 12, y); g.lineTo(64 + s * 32, y + (y - 66) * 0.6 - 4); g.stroke(); }
        g.beginPath(); g.ellipse(64, 70, 17, 23, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(64, 42, 11, 0, Math.PI * 2); g.fill();
      }
    });
  }

  function materials() {
    const hex = k => parseInt(C.COLORS[k].slice(1), 16);
    Object.assign(M, {
      slab: std(0xe3d8c1), edge: std(0x1b2a85), lane: std(0xe2d9c6), frame: std(0x3a3d4f), frame2: std(0x4a5066),
      rail: std(0xffd23f), dark: std(0x1d1c2c), white: std(0xffffff), roof: std(0x18298a), pink: std(0xff4f8b),
      card: std(0xc8945a), tape: std(0xe7c48e), tag: std(0xff4f8b), tagGrey: std(0x8b8fa3), sheet: std(0xfff6df),
      product: std(0x9ee9ff, { emissive: 0x3aa8ff, emissiveIntensity: 0.35, roughness: 0.45 }),
      ribbon: std(0xffd23f, { emissive: 0x8a6a00, emissiveIntensity: 0.25 }),
      glass: new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.1 }),
      liquid: std(0x3ccf7a, { emissive: 0x1d7a45, emissiveIntensity: 0.5 }), skin: std(0xf2c6a0), hair: std(0x3b2a20),
      eye: std(0x101018, { emissive: 0x7ff3ff, emissiveIntensity: 1 }), pot: std(0xd9643a), leaf: std(0x3aa35b), metal: std(0x9aa0b4),
      ghost: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }),
      padIdle: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
      padHot: new T.MeshBasicMaterial({ color: 0xff4f8b }),
      screen: std(0x223, { emissive: 0x4a5bd8, emissiveIntensity: 0.8 }),
      hit: new T.MeshBasicMaterial({ visible: false }),
    });
    M.col = {}; for (const k of S.ORDER) M.col[k] = std(hex(k));
    M.spr = {};
    for (const k of ['unclear', 'bug', 'off', 'tested', 'reviewed']) M.spr[k] = new T.SpriteMaterial({ map: iconTex(k), depthTest: false });
    Object.assign(G, {
      box: new T.BoxGeometry(0.72, 0.56, 0.72), tape: new T.BoxGeometry(0.74, 0.02, 0.16), tag: new T.BoxGeometry(0.32, 0.2, 0.02),
      sheet: new T.BoxGeometry(0.5, 0.025, 0.6), cube: new T.BoxGeometry(0.62, 0.62, 0.62),
      rib1: new T.BoxGeometry(0.66, 0.66, 0.12), rib2: new T.BoxGeometry(0.12, 0.66, 0.66),
    });
  }

  function world() {
    box(30, 0.8, 8.8, M.slab, 0, -0.4, -0.9);
    box(30.6, 0.35, 9.4, M.edge, 0, -0.95, -0.9);
    const floorTex = canvasTex(128, 128, g => { g.fillStyle = '#e3d8c1'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#d3c6ab'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); });
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(15, 4.4);
    const floor = new T.Mesh(new T.PlaneGeometry(30, 8.8), new T.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.002, -0.9); floor.receiveShadow = true; scene.add(floor);

    // Tapis principal
    box(18.6, 0.42, 1.8, M.frame, 0, 0.29, 0);
    beltTex = beltTexture(1);
    const belt = new T.Mesh(new T.PlaneGeometry(18.4, 1.5), new T.MeshStandardMaterial({ map: beltTex, roughness: 0.9 }));
    belt.rotation.x = -Math.PI / 2; belt.position.set(0, BELT_TOP + 0.006, 0); belt.receiveShadow = true; scene.add(belt);
    for (const z of [-0.93, 0.93]) box(18.6, 0.16, 0.12, M.rail, 0, 0.56, z);
    for (const x of [-9.3, 9.3]) { const r = cyl(0.26, 0.26, 1.8, M.metal, x, 0.32, 0); r.rotation.x = Math.PI / 2; }

    // Tapis de retouche
    box(18.6, 0.26, 1.2, M.frame2, 0, 0.17, Z_BACK);
    backTex = beltTexture(-1);
    const back = new T.Mesh(new T.PlaneGeometry(18.4, 1.0), new T.MeshStandardMaterial({ map: backTex, roughness: 0.9 }));
    back.rotation.x = -Math.PI / 2; back.position.set(0, BACK_TOP + 0.006, Z_BACK); back.receiveShadow = true; scene.add(back);
    for (const z of [Z_BACK - 0.62, Z_BACK + 0.62]) box(18.6, 0.1, 0.08, M.pink, 0, 0.35, z);

    // Boîte à demandes
    box(2.1, 1.3, 2.6, M.pink, -10.95, 0.65, -0.4);
    box(2.3, 0.18, 2.8, M.dark, -10.95, 1.38, -0.4);
    box(0.06, 0.62, 1.3, M.dark, -9.88, 0.72, 0);
    const pile = [[-11.3, 1.75, -1.0, 0.2], [-10.6, 1.75, -0.2, -0.15], [-11.0, 2.31, -0.6, 0.4]];
    for (const [x, y, z, r] of pile) { const b = mesh(G.box, M.card, x, y, z); b.rotation.y = r; mesh(G.tag, M.tag, 0, 0.02, 0.365, b); }

    // Production
    box(2.4, 2.4, 3.4, M.white, 11.15, 1.2, -0.5);
    box(2.8, 0.3, 3.8, M.roof, 11.15, 2.55, -0.5);
    box(0.06, 1.0, 1.5, M.dark, 9.93, 0.72, 0);
    prod = new T.Mesh(new T.PlaneGeometry(1.7, 0.95), M.screen.clone());
    prod.position.set(11.15, 1.55, 1.21); scene.add(prod);
    box(0.5, 2.2, 0.8, M.dark, 12.0, 1.1, -2.9);
    for (let i = 0; i < 5; i++) box(0.3, 0.06, 0.02, std(0x3ccf7a, { emissive: 0x3ccf7a, emissiveIntensity: i % 2 ? 0.9 : 0.3 }), 12.0, 0.5 + i * 0.35, -2.49);

    // Décor : plantes et machine à café
    for (const [x, z] of [[-13.2, 2.5], [13.4, 2.5], [-13.4, -4.6]]) {
      cyl(0.32, 0.26, 0.5, M.pot, x, 0.25, z);
      sph(0.48, M.leaf, x, 0.85, z); sph(0.34, M.leaf, x + 0.2, 1.2, z - 0.1);
    }
    box(0.8, 1.1, 0.7, M.dark, -12.9, 0.55, -2.9);
    box(0.5, 0.06, 0.4, M.metal, -12.9, 0.4, -2.65);
    cyl(0.1, 0.08, 0.16, M.white, -12.9, 0.52, -2.6);

    // Emplacements
    S.SLOTS.forEach((x, i) => {
      const h = new T.Mesh(new T.BoxGeometry(2.2, 3.2, 3.4), M.hit);
      h.position.set(x, 1.4, 0); h.userData.slot = i; scene.add(h); hits.push(h);
      const pa = [box(0.46, 0.03, 0.46, M.padIdle, x, 0.016, 1.05), box(0.46, 0.03, 0.46, M.padIdle, x, 0.016, -1.05)];
      pa.forEach(p => { p.castShadow = false; });
      pads.push(pa);
    });

    // Fantôme de placement
    ghost = new T.Group();
    for (const z of [-1.05, 1.05]) mesh(new T.BoxGeometry(0.34, 1.9, 0.34), M.ghost, 0, 0.95, z, ghost);
    mesh(new T.BoxGeometry(0.5, 0.36, 2.5), M.ghost, 0, 1.95, 0, ghost);
    ghost.traverse(o => { o.castShadow = false; });
    ghost.visible = false; scene.add(ghost);

    // Étiquettes fixes
    addLabel('Demandes', 'zone', () => [-10.95, 2.9, -0.4]);
    addLabel('Production', 'zone', () => [11.15, 3.2, -0.5]);
    // Marquage au sol du tapis de retouche
    const sign = canvasTex(512, 96, g => { g.fillStyle = '#ff4f8b'; g.font = '900 64px Nunito, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('← RETOUCHE', 256, 52); });
    const mark = new T.Mesh(new T.PlaneGeometry(4.2, 0.8), new T.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2; mark.position.set(0, 0.012, -4.5); scene.add(mark);

    // Mur du fond : fenêtres, horloge et banderole
    box(30, 3.4, 0.3, std(0xcdd5f7), 0, 1.7, -5.45);
    box(30, 0.25, 0.34, M.roof, 0, 3.45, -5.45);
    const win = std(0xbfe6ff, { emissive: 0x7fb6ff, emissiveIntensity: 0.45 });
    for (const x of [-12, -8.4, 8.4, 12]) { box(2.4, 1.5, 0.06, M.white, x, 2.0, -5.28); box(2.2, 1.3, 0.06, win, x, 2.0, -5.25); box(0.06, 1.3, 0.08, M.white, x, 2.0, -5.22); }
    const banner = canvasTex(1024, 128, g => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#17152b'; g.font = '64px Bungee, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('USINE À LIVRABLES', 512, 68); });
    const ban = new T.Mesh(new T.PlaneGeometry(9, 1.12), new T.MeshStandardMaterial({ map: banner, roughness: 0.8 }));
    ban.position.set(0, 2.35, -5.27); scene.add(ban);
    cyl(0.42, 0.42, 0.08, M.white, 5.6, 2.35, -5.26).rotation.x = Math.PI / 2;
    box(0.04, 0.3, 0.03, M.dark, 5.6, 2.45, -5.2); const hand = box(0.22, 0.04, 0.03, M.dark, 5.68, 2.35, -5.2);
    clockHand = hand;
    S.SLOTS.forEach((x, i) => addLabel(String(i + 1), 'slot', () => [x, 0.9, 1.6], () => st.mode === 'edit' && !st.layout[i]));
    S.SLOTS.forEach((x, i) => addLabel('', 'station', () => [x, 3.25, 0], () => !!st.layout[i], () => st.layout[i] ? S.STATIONS[st.layout[i]].short : ''));
  }

  function buildStation(key) {
    const g = new T.Group(), col = M.col[key];
    for (const z of [-1.05, 1.05]) box(0.32, 1.9, 0.32, col, 0, 0.95, z, g);
    box(0.5, 0.36, 2.5, col, 0, 1.95, 0, g);
    const strip = box(0.36, 0.06, 1.8, new T.MeshStandardMaterial({ color: 0xffffff, emissive: new T.Color(C.COLORS[key]), emissiveIntensity: 0.3 }), 0, 1.74, 0, g);
    const o = { g, key, strip, anim: null };
    if (key === 'tri') {
      cyl(0.55, 0.2, 0.6, col, 0, 2.45, 0, g);
      cyl(0.6, 0.6, 0.06, M.dark, 0, 2.76, 0, g);
      o.lampG = sph(0.1, std(0x23a85a, { emissive: 0x23a85a, emissiveIntensity: 0.2 }), -0.14, 1.95, 1.27, g);
      o.lampR = sph(0.1, std(0xe5383b, { emissive: 0xe5383b, emissiveIntensity: 0.2 }), 0.14, 1.95, 1.27, g);
    } else if (key === 'contexte') {
      box(0.66, 0.08, 1.5, col, 0, 2.17, 0, g);
      const a = box(0.6, 0.05, 0.7, M.sheet, 0, 2.3, -0.36, g); a.rotation.x = -0.32;
      const b = box(0.6, 0.05, 0.7, M.sheet, 0, 2.3, 0.36, g); b.rotation.x = 0.32;
      for (const z of [0.2, 0.36, 0.52]) { const l = box(0.4, 0.01, 0.04, M.dark, 0, 2.36 + (z - 0.2) * 0.33, z, g); l.rotation.x = 0.32; }
      o.top = a;
    } else if (key === 'agent') {
      const head = new T.Group(); head.position.set(0, 2.52, 0); g.add(head);
      box(0.9, 0.72, 0.84, col, 0, 0, 0, head);
      box(0.72, 0.44, 0.02, M.dark, 0, 0, 0.43, head);
      o.eyes = [box(0.15, 0.15, 0.02, M.eye.clone(), -0.17, 0.03, 0.445, head), box(0.15, 0.15, 0.02, M.eye.clone(), 0.17, 0.03, 0.445, head)];
      cyl(0.03, 0.03, 0.34, M.dark, 0, 0.53, 0, head);
      sph(0.1, M.pink, 0, 0.74, 0, head);
      o.head = head;
    } else if (key === 'tests') {
      box(0.8, 0.08, 1.3, col, 0, 2.17, 0, g);
      for (const z of [-0.38, 0, 0.38]) { cyl(0.11, 0.11, 0.6, M.glass, 0, 2.5, z, g); cyl(0.09, 0.09, 0.3, M.liquid, 0, 2.36, z, g); }
    } else if (key === 'relecture') {
      sph(0.16, M.white, 0, 2.2, 0, g);
      const p = new T.Group(); p.position.set(0.85, 0, -1.5); g.add(p);
      cyl(0.26, 0.32, 1.0, col, 0, 0.5, 0, p);
      const head = new T.Group(); head.position.set(0, 1.3, 0); p.add(head);
      sph(0.27, M.skin, 0, 0, 0, head);
      const hair = sph(0.28, M.hair, 0, 0.09, -0.03, head); hair.scale.set(1, 0.6, 1);
      const lens = mesh(new T.TorusGeometry(0.15, 0.035, 8, 24), M.dark, -0.3, 1.05, 0.38, p); lens.rotation.y = -0.4;
      box(0.05, 0.3, 0.05, M.dark, -0.34, 0.83, 0.32, p);
      o.head = head;
    } else if (key === 'commit') {
      box(0.84, 0.46, 0.96, col, 0, 2.36, 0, g);
      box(0.52, 0.12, 0.38, std(0x6b3d1e), 0, 2.65, 0, g);
      o.piston = cyl(0.13, 0.13, 0.5, M.metal, 0, 1.6, 0, g);
    }
    return o;
  }

  function placeStation(i) {
    if (stations[i]) { scene.remove(stations[i].g); stations[i] = null; }
    const key = st.layout[i];
    if (!key || !ready) return;
    const o = buildStation(key);
    o.g.position.set(S.SLOTS[i], 0, 0); o.drop = 0;
    scene.add(o.g); stations[i] = o;
  }

  /* ---------- Colis ---------- */
  function makeItem(it) {
    const g = new T.Group();
    const o = { g, vis: new T.Vector3(it.x, BELT_TOP, 0), gone: 0 };
    o.box = mesh(G.box, M.card, 0, 0.28, 0, g);
    o.tape = mesh(G.tape, M.tape, 0, 0.565, 0, g);
    o.tag = mesh(G.tag, M.tag, 0, 0.3, 0.365, g);
    o.sheet = mesh(G.sheet, M.sheet, 0.04, 0.585, 0, g); o.sheet.rotation.y = 0.25;
    o.cube = mesh(G.cube, M.product, 0, 0.31, 0, g);
    o.rib = new T.Group(); mesh(G.rib1, M.ribbon, 0, 0.31, 0, o.rib); mesh(G.rib2, M.ribbon, 0, 0.31, 0, o.rib); g.add(o.rib);
    o.spr = new T.Sprite(M.spr.unclear); o.spr.scale.set(0.6, 0.6, 1); o.spr.position.y = 1.15; o.spr.renderOrder = 10; g.add(o.spr);
    scene.add(g);
    return o;
  }

  function syncItems(dt) {
    const sim = st.sim;
    if (!sim) return;
    for (const it of sim.items) {
      let o = items.get(it.id);
      if (!o) { if (it.lane === 'gone') continue; o = makeItem(it); items.set(it.id, o); }
      if (o.done) continue;
      if (it.lane === 'gone') {
        o.gone += dt;
        const p = Math.min(1, o.gone / 0.5);
        o.g.position.set(S.END + p * 1.4, BELT_TOP, 0); o.g.scale.setScalar(1 - p * 0.7);
        if (p >= 1) { scene.remove(o.g); items.set(it.id, { done: true }); }
        continue;
      }
      let x = it.x, y = BELT_TOP, z = 0;
      o.g.rotation.x = 0;
      if (it.lane === 'hop') {
        const p = Math.min(1, it.hopT / S.HOP);
        x = it.hopFrom; z = Z_BACK * p; y = BELT_TOP + (BACK_TOP - BELT_TOP) * p + Math.sin(Math.PI * p) * 1.3;
        o.g.rotation.x = -p * Math.PI * 2;
        o.vis.set(x, y, z);
      } else {
        if (it.lane === 'back') { y = BACK_TOP; z = Z_BACK; }
        const k = 1 - Math.exp(-14 * dt);
        o.vis.x = x; o.vis.y += (y - o.vis.y) * k; o.vis.z += (z - o.vis.z) * k;
      }
      o.g.position.copy(o.vis);
      if (it.hold) o.g.position.x += Math.sin(clock * 38) * 0.025;
      const raw = !it.made;
      o.box.visible = o.tape.visible = o.tag.visible = raw;
      o.tag.material = it.clear ? M.tag : M.tagGrey;
      o.sheet.visible = raw && it.ctx;
      o.cube.visible = it.made; o.rib.visible = it.made && it.committed;
      let k = null;
      if ((it.lane === 'hop' || it.lane === 'back') && it.lastSeen) k = it.lastSeen;
      else if (!it.clear) k = 'unclear';
      else if (it.made && it.reviewed) k = 'reviewed';
      else if (it.made && it.tested) k = 'tested';
      o.spr.visible = !!k; if (k) o.spr.material = M.spr[k];
    }
  }
  function clearItems() {
    for (const o of items.values()) if (o.g) scene.remove(o.g);
    items.clear();
    for (const p of pops) p.el.remove();
    pops.length = 0;
  }

  /* ---------- Étiquettes et bulles ---------- */
  function addLabel(text, cls, pos, show, txt) {
    const el = document.createElement('div');
    el.className = 'lbl ' + cls; el.textContent = text;
    labelLayer.appendChild(el);
    labels.push({ el, pos, show, txt, last: text });
  }
  const v3 = () => new T.Vector3();
  let tmp = null;
  function toScreen(p) {
    tmp = tmp || v3();
    tmp.set(p[0], p[1], p[2]).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * stage.clientWidth, y: (-tmp.y * 0.5 + 0.5) * stage.clientHeight, ok: tmp.z < 1 };
  }
  function updateLabels() {
    for (const l of labels) {
      const vis = !l.show || l.show();
      l.el.hidden = !vis;
      if (!vis) continue;
      if (l.txt) { const t = l.txt(); if (t !== l.last) { l.el.textContent = t; l.last = t; } }
      const s = toScreen(l.pos());
      if (!isFinite(s.x) || !isFinite(s.y)) { l.el.hidden = true; continue; }
      l.el.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) translate(-50%,-100%)';
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t += 1 / 60;
      if (p.t > 1.5) { p.el.remove(); pops.splice(i, 1); continue; }
      const s = toScreen(p.pos);
      if (!isFinite(s.x) || !isFinite(s.y)) continue;
      p.el.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) translate(-50%,-100%)';
    }
  }
  function pop(text, tone, pos) {
    const el = document.createElement('div');
    el.className = 'pop ' + (tone || 'info'); el.textContent = text;
    labelLayer.appendChild(el);
    const crowd = pops.filter(p => Math.abs(p.pos[0] - pos[0]) < 1 && p.t < 0.5).length;
    const q = { el, pos: [pos[0], pos[1] + crowd * 0.55, pos[2]], t: 0 };
    const s = toScreen(q.pos);
    if (isFinite(s.x)) el.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) translate(-50%,-100%)';
    pops.push(q);
  }

  function drainEvents() {
    const sim = st.sim;
    while (st.ev < sim.events.length) {
      const e = sim.events[st.ev++];
      if (e.type === 'prod') {
        pop(e.text, e.tone, [S.END + 1.6, 3.6, 0]);
        prodFlash = { c: e.tone === 'good' ? 0x23a85a : e.tone === 'warn' ? 0xf08a00 : 0xe5383b, t: 0.8 };
        if (e.tone === 'bad') { prodShake = 0.5; C.sound.bad(); } else C.sound.good();
      } else if (e.type === 'clarified') {
        pop(e.text, 'info', [S.START, 1.9, -1.2]);
      } else if (e.slot != null) {
        const quiet = e.tone === 'info' && st.fast;
        if (!quiet) pop(e.text, e.tone, [S.SLOTS[e.slot], 2.9, 0]);
        const o = stations[e.slot];
        if (o) o.flash = { c: e.tone === 'good' ? 0x3ccf7a : e.tone === 'bad' ? 0xe5383b : e.tone === 'warn' ? 0xf08a00 : null, t: 0.45, bad: e.tone === 'bad' };
        if (e.type === 'reject') C.sound.bad();
      }
    }
  }

  function animateStations(dt) {
    const sim = st.sim;
    stations.forEach((o, i) => {
      if (!o) return;
      if (o.drop < 1) { o.drop = Math.min(1, o.drop + dt * 4); const p = 1 - Math.pow(1 - o.drop, 3); o.g.position.y = (1 - p) * 2.2; o.g.scale.setScalar(0.6 + 0.4 * p); }
      const busy = !!(sim && !sim.over && sim.stations[i].busy != null);
      const m = o.strip.material;
      if (o.flash && o.flash.t > 0) {
        o.flash.t -= dt;
        if (o.flash.c != null) { m.emissive.setHex(o.flash.c); m.emissiveIntensity = 1.1; }
        if (o.key === 'tri' && o.flash.c != null) (o.flash.bad ? o.lampR : o.lampG).material.emissiveIntensity = 1.4;
      } else {
        m.emissive.set(C.COLORS[o.key]); m.emissiveIntensity = busy ? 0.6 + 0.4 * Math.sin(clock * 14) : 0.3;
        if (o.lampG) { o.lampG.material.emissiveIntensity = 0.2; o.lampR.material.emissiveIntensity = 0.2; }
      }
      if (o.eyes) for (const e of o.eyes) e.scale.y = busy && Math.sin(clock * 9) > 0.85 ? 0.15 : 1;
      if (o.head && o.key === 'agent') o.head.rotation.y = busy ? Math.sin(clock * 10) * 0.18 : o.head.rotation.y * 0.9;
      if (o.head && o.key === 'relecture') o.head.rotation.x = busy ? 0.25 + Math.sin(clock * 6) * 0.12 : o.head.rotation.x * 0.9;
      if (o.piston) o.piston.position.y = busy ? 1.6 - Math.max(0, Math.sin(clock * 12)) * 0.62 : 1.6;
    });
    const pm = prod.material;
    if (prodFlash.t > 0) { prodFlash.t -= dt; pm.emissive.setHex(prodFlash.c); pm.emissiveIntensity = 1; }
    else { pm.emissive.setHex(0x4a5bd8); pm.emissiveIntensity = 0.8; }
    if (prodShake > 0) { prodShake -= dt; prod.position.x = 11.15 + Math.sin(clock * 60) * 0.05 * prodShake; } else prod.position.x = 11.15;
  }

  /* ---------- Caméra ---------- */
  const TARGET = [0.2, 0.9, -1.4];
  function fit() {
    if (!ready) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tv = Math.tan(T.MathUtils.degToRad(camera.fov) / 2), th = tv * camera.aspect;
    if (camera.aspect >= 0.9) {
      camera.up.set(0, 1, 0);
      const d = Math.max(13.6 / th, 6.2 / tv), a = T.MathUtils.degToRad(46);
      camera.position.set(TARGET[0], TARGET[1] + d * Math.sin(a), TARGET[2] + d * Math.cos(a));
    } else {
      camera.up.set(-1, 0, 0);
      const d = Math.max(14.0 / tv, 4.6 / th), a = T.MathUtils.degToRad(58);
      camera.position.set(TARGET[0], TARGET[1] + d * Math.sin(a), TARGET[2] + d * Math.cos(a));
    }
    camera.lookAt(TARGET[0], TARGET[1], TARGET[2]);
    $('uTurn').hidden = camera.aspect >= 0.9;
    labelLayer.classList.toggle('small', w < 1000);
    camera.updateProjectionMatrix();
  }

  /* ---------- Saisie ---------- */
  let down = null;
  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect();
    const p = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(p, camera);
    const hit = raycaster.intersectObjects(hits, false)[0];
    return hit ? hit.object.userData.slot : -1;
  }
  function setHover(i) {
    hover = i;
    pads.forEach((pa, k) => pa.forEach(p => { p.material = k === i && st.mode === 'edit' ? M.padHot : M.padIdle; }));
    ghost.visible = i >= 0 && !!st.sel && st.mode === 'edit';
    if (ghost.visible) ghost.position.set(S.SLOTS[i], 0, 0);
    renderer.domElement.style.cursor = i >= 0 && st.mode === 'edit' && (st.sel || st.layout[i]) ? 'pointer' : 'default';
  }
  function bindInput() {
    const el = renderer.domElement;
    el.addEventListener('pointermove', e => setHover(st.mode === 'edit' ? pick(e) : -1));
    el.addEventListener('pointerleave', () => setHover(-1));
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) { down = null; return; }
      down = null;
      const i = pick(e);
      if (i >= 0) onSlot(i);
    });
  }

  /* ======================= Jeu ======================= */
  function onSlot(i) {
    if (st.mode !== 'edit') return;
    if (st.sel) place(st.sel, i);
    else if (st.layout[i]) { st.layout[i] = null; placeStation(i); C.sound.click(); refresh(); }
  }
  function place(key, i) {
    const was = st.layout.indexOf(key);
    if (was >= 0) { st.layout[was] = null; placeStation(was); }
    st.layout[i] = key; placeStation(i);
    st.sel = null; C.sound.click();
    setHover(hover); refresh();
  }

  function renderTools() {
    const L = S.LEVELS[st.level];
    toolsEl.classList.toggle('compact', L.tools.length > 4);
    toolsEl.innerHTML = L.tools.map(k => {
      const s = C.step(k), name = L.tools.length > 4 ? S.STATIONS[k].short : s.tool;
      return '<button class="tool" type="button" data-k="' + k + '" aria-pressed="false" title="' + C.esc(s.tool + ' : ' + s.desc) + '">' + C.icon(k) + '<span><b>' + C.esc(name) + '</b><small>' + C.esc(s.desc) + '</small></span></button>';
    }).join('');
  }
  toolsEl.addEventListener('click', e => {
    const b = e.target.closest('.tool'); if (!b || st.mode !== 'edit') return;
    const k = b.dataset.k, at = st.layout.indexOf(k);
    if (at >= 0) { st.layout[at] = null; placeStation(at); st.sel = k; }
    else st.sel = st.sel === k ? null : k;
    C.sound.click(); refresh();
  });

  function refresh() {
    const L = S.LEVELS[st.level];
    $('uNum').textContent = 'Niveau ' + (st.level + 1) + ' sur ' + S.LEVELS.length;
    $('uTitle').textContent = L.title;
    $('uGoal').textContent = 'Objectif : ' + goalText(L);
    for (const b of toolsEl.querySelectorAll('.tool')) {
      const k = b.dataset.k;
      b.setAttribute('aria-pressed', String(st.sel === k));
      b.classList.toggle('placed', st.layout.indexOf(k) >= 0);
      b.disabled = st.mode !== 'edit';
    }
    runBtn.textContent = st.mode === 'run' ? (st.paused ? 'Reprendre' : 'Pause') : 'Lancer la chaîne';
    runBtn.disabled = st.mode === 'end';
    fastBtn.setAttribute('aria-pressed', String(st.fast));
    fastBtn.textContent = st.fast ? 'x2 activé' : 'x2';
    stats();
  }
  function stats() {
    const L = S.LEVELS[st.level], s = st.sim ? st.sim.stats : null, t = st.sim ? st.sim.t : 0;
    const inc = s ? s.bug + s.off + s.raw : 0;
    statsEl.innerHTML =
      '<span>Livrées <b>' + (s ? s.delivered : 0) + '/' + L.count + '</b></span>' +
      '<span class="' + (inc ? 'bad' : '') + '">Incidents <b>' + inc + '</b></span>' +
      '<span>Retouches <b>' + (s ? s.rejects : 0) + '</b></span>' +
      '<span>Temps <b>' + Math.floor(t) + (L.limit ? ' / ' + L.limit : '') + ' s</b></span>';
  }

  function start() {
    st.sim = S.createSim(st.level, st.layout);
    st.mode = 'run'; st.paused = false; st.acc = 0; st.ev = 0; st.endShown = false; st.sel = null;
    clearItems(); setHover(-1); refresh();
  }
  function toEdit() {
    st.mode = 'edit'; st.sim = null; st.paused = false; st.endShown = false;
    clearItems(); C.closeModal(); refresh();
  }
  runBtn.addEventListener('click', () => {
    if (st.mode === 'edit') start();
    else if (st.mode === 'run') { st.paused = !st.paused; refresh(); }
  });
  fastBtn.addEventListener('click', () => { st.fast = !st.fast; refresh(); });
  resetBtn.addEventListener('click', toEdit);

  function setLevel(n, intro) {
    const prev = S.LEVELS[st.level].tools;
    st.level = n;
    const L = S.LEVELS[n];
    st.layout = st.layout.map(k => (k && L.tools.indexOf(k) >= 0 ? k : null));
    st.sel = null;
    renderTools();
    stations.forEach((_, i) => placeStation(i));
    toEdit();
    if (intro) showIntro(n, n === 0 ? [] : prev);
  }

  function showIntro(n, prevTools) {
    const L = S.LEVELS[n], X = LEVEL_TEXT[n];
    const fresh = L.tools.filter(k => prevTools.indexOf(k) < 0);
    const tools = fresh.map(k => '<div>' + C.icon(k) + '<span><b>' + C.esc(C.step(k).tool) + '</b> : ' + C.esc(C.step(k).desc) + ' <a href="#guide-' + k + '">La fiche</a></span></div>').join('');
    C.openModal('<span class="stamp">Niveau ' + (n + 1) + ' sur ' + S.LEVELS.length + '</span><h2>' + C.esc(L.title) + '</h2><p class="lead">' + C.esc(X.story) + '</p>' +
      (tools ? '<div class="newtools">' + tools + '</div>' : '') +
      '<div class="goal">Objectif : ' + C.esc(goalText(L)) + '</div><p class="hint">' + C.esc(X.hint) + '</p>' +
      '<div class="actions"><button class="btn main" type="button" id="iGo">C’est parti</button></div>', { iGo: () => C.closeModal() });
  }

  function showResult() {
    const r = st.sim.result, s = r.stats, L = S.LEVELS[st.level], last = st.level === S.LEVELS.length - 1;
    st.mode = 'end'; refresh();
    if (r.pass) C.sound.fanfare(); else C.sound.bad();
    const statline = '<div class="statline"><span>Livrées ' + s.delivered + '/' + L.count + '</span><span>Incidents ' + (s.bug + s.off + s.raw) + '</span><span>Retouches ' + s.rejects + '</span><span>' + r.time.toFixed(1).replace('.', ',') + ' s</span></div>';
    let actions;
    if (r.pass && last) actions = '<button class="btn pink" type="button" id="rNext">Voir le bilan</button><button class="btn" type="button" id="rEdit">Rejouer ce niveau</button>';
    else if (r.pass) actions = '<button class="btn main" type="button" id="rNext">Niveau suivant</button><button class="btn" type="button" id="rEdit">Rejouer ce niveau</button>';
    else actions = '<button class="btn main" type="button" id="rEdit">Modifier la chaîne</button>';
    C.openModal('<span class="stamp">Niveau ' + (st.level + 1) + '</span><h2 class="' + (r.pass ? 'good' : 'bad') + '">' + C.esc(r.title) + '</h2><p class="lead">' + C.esc(r.lesson) + '</p>' +
      (r.detail ? '<p>' + C.esc(r.detail) + '</p>' : '') + statline + '<div class="actions">' + actions + '</div>', {
      rNext: () => { if (last) showFinal(); else setLevel(st.level + 1, true); },
      rEdit: toEdit,
    });
  }

  function showFinal() {
    C.confetti(); C.sound.fanfare();
    C.openModal('<span class="stamp">Usine certifiée</span><h2>La chaîne complète</h2>' + C.chainHtml() + '<p class="lead">' + C.esc(D.jackpot) + '</p>' + C.farewellHtml() +
      '<div class="actions"><a class="btn main" href="#guide">Le mode d’emploi détaillé</a><a class="btn pink" href="#ticket">Revoir le ticket</a><button class="btn" type="button" id="fAgain">Rejouer depuis le début</button></div>', {
      fAgain: () => { st.layout = [null, null, null, null, null, null]; setLevel(0, true); },
    });
  }

  /* ---------- Boucle ---------- */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now; clock += dt;
    const sim = st.sim, moving = st.mode === 'run' && !st.paused && sim && !sim.over;
    if (moving) {
      st.acc += dt * (st.fast ? 2 : 1);
      while (st.acc >= 1 / 60 && !sim.over) { S.step(sim, 1 / 60); st.acc -= 1 / 60; }
      drainEvents();
      if (sim.over && !st.endShown) { st.endShown = true; setTimeout(showResult, 900); }
      const sp = dt * (st.fast ? 2 : 1);
      beltTex.offset.x -= S.SPEED * sp / 1.2; backTex.offset.x += S.BACK * sp / 1.2;
      stats();
    }
    syncItems(st.paused ? 0 : dt * (st.fast ? 2 : 1));
    animateStations(dt);
    if (clockHand) { clockHand.rotation.z = -clock * 0.6; }
    updateLabels();
    renderer.render(scene, camera);
  }

  function init() {
    T = window.THREE;
    renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    stage.insertBefore(renderer.domElement, labelLayer);
    scene = new T.Scene(); scene.background = new T.Color(0x2747d1);
    camera = new T.PerspectiveCamera(30, 1, 0.5, 300);
    raycaster = new T.Raycaster();
    scene.add(new T.HemisphereLight(0xffffff, 0x6474b8, 0.62));
    const sun = new T.DirectionalLight(0xffffff, 0.62);
    sun.position.set(-6, 18, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 60 });
    sun.shadow.bias = -0.0006; scene.add(sun);
    materials(); world(); bindInput();
    ready = true;
    stations.forEach((_, i) => placeStation(i));
    new ResizeObserver(fit).observe(stage); fit();
  }

  function show() {
    loading.hidden = false;
    loadThree().then(() => {
      if (!ready) init();
      loading.hidden = true;
      renderTools(); refresh();
      if (st.intro) { st.intro = false; if (!applyTest()) showIntro(st.level, []); }
      fit();
      cancelAnimationFrame(raf); lastT = 0; raf = requestAnimationFrame(frame);
    }).catch(() => {
      loading.textContent = 'La 3D n’a pas pu se charger (réseau ou navigateur). Le ticket, lui, reste jouable.';
    });
  }
  document.addEventListener('depart:view', e => {
    if (e.detail === 'usine') show();
    else { cancelAnimationFrame(raf); raf = 0; if (st.mode === 'run') { st.paused = true; refresh(); } }
  });

  /* ---------- Réglages d'essai (?level=2&layout=…&run=12) ---------- */
  function applyTest() {
    const q = new URLSearchParams(location.search);
    if (!q.has('level')) return false;
    st.level = Math.max(0, Math.min(S.LEVELS.length - 1, +q.get('level') || 0));
    if (q.has('layout')) st.layout = q.get('layout').split(',').concat(Array(6)).slice(0, 6).map(k => (S.ORDER.indexOf(k) >= 0 ? k : null));
    setLevel(st.level, false);
    if (q.has('fast')) st.fast = true;
    if (q.has('run')) {
      start();
      const until = +q.get('run');
      while (!st.sim.over && st.sim.t < until) S.step(st.sim, 1 / 60);
      st.ev = st.sim.events.length; syncItems(0.1);
      if (q.has('pause')) st.paused = true;
      if (st.sim.over && !st.endShown) { st.endShown = true; showResult(); }
      refresh();
    }
    return true;
  }

  window.Usine = {
    state: st,
    get ready() { return ready; },
    slotScreen(i) { const r = stage.getBoundingClientRect(), s = toScreen([S.SLOTS[i], 1.2, 0]); return { x: r.left + s.x, y: r.top + s.y }; },
  };

  /* ---------- Démarrage ---------- */
  function boot(data) {
    if (data && typeof data.level === 'number' && Array.isArray(data.layout)) {
      st.level = Math.max(0, Math.min(S.LEVELS.length - 1, data.level | 0));
      st.layout = data.layout.slice(0, 6).map(k => (S.ORDER.indexOf(k) >= 0 ? k : null));
      st.intro = false;
    }
    C.route();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ level: st.level, layout: st.layout }));
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})();
