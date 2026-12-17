// Essai de bout en bout dans Chrome sans fenêtre (protocole DevTools) : vrais événements souris, captures dans tests/out.
// Usage : node tests/drive.mjs [ticket|usine|guide|mobile|all]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const out = join(here, 'out'); mkdirSync(out, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const prof = join(process.env.SCRATCH || tmpdir(), 'grand-depart-chrome');
if (existsSync(prof)) rmSync(prof, { recursive: true, force: true });
const which = process.argv[2] || 'all';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const checks = []; let failed = 0;
function check(ok, name, extra) { checks.push(name); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); }

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--hide-scrollbars', '--allow-file-access-from-files',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let port = 0;
for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = +readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(); const waiters = []; const logs = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
  else if (m.method) {
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    for (const w of waiters.splice(0)) if (w.m === m.method) w.r(m.params); else waiters.push(w);
  }
});
const cdp = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const once = m => new Promise(r => waiters.push({ m, r }));
const js = async (expr) => { const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(expr + ' → ' + JSON.stringify(r.exceptionDetails.exception?.description)); return r.result.value; };
const until = async (expr, ms = 15000, step = 100) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(expr)) return true; await sleep(step); } return false; };
const shot = async (name) => { const r = await cdp('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
const mouse = (type, x, y, buttons = 0) => cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
async function click(x, y) { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, 1); await mouse('mouseReleased', x, y, 0); await sleep(60); }
async function clickSel(sel) { const r = await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:'center'}); const b=e.getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}})()`); if (!r) throw new Error('absent : ' + sel); await click(r.x, r.y); }
async function scratch(rect) {
  const { x, y, w, h } = rect;
  await mouse('mouseMoved', x + 12, y + 12); await mouse('mousePressed', x + 12, y + 12, 1);
  for (let row = 0; row <= 6; row++) {
    const yy = y + 12 + (h - 24) * row / 6;
    for (let k = 0; k <= 8; k++) { const xx = row % 2 ? x + w - 12 - (w - 24) * k / 8 : x + 12 + (w - 24) * k / 8; await mouse('mouseMoved', xx, yy, 1); }
  }
  await mouse('mouseReleased', x + w - 12, y + h - 12, 0); await sleep(150);
}
async function viewport(w, h, mobile) { await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile }); }
async function open(query, hash) {
  const url = (process.env.BASE || pathToFileURL(join(root, 'index.html')).href) + (query || '') + (hash || '');
  // Passage par une page vide : sinon, quand seule l'ancre change, Chrome ne recharge pas la page.
  await cdp('Page.navigate', { url: 'about:blank' });
  await until('location.href === "about:blank" && document.readyState === "complete"', 5000, 30);
  await sleep(120);
  const loaded = once('Page.loadEventFired'); await cdp('Page.navigate', { url }); await loaded;
  await js('document.fonts.ready.then(()=>true)'); await sleep(300);
}

await cdp('Page.enable'); await cdp('Runtime.enable');

if (which === 'ticket' || which === 'all') {
  await viewport(1366, 900);
  await open('', '');
  await shot('ticket_1_depart');
  for (let i = 0; i < 6; i++) {
    await js(`document.querySelectorAll('.foil')[${i}].scrollIntoView({block:'center'})`); await sleep(80);
    await scratch(await js(`Ticket.rect(${i})`));
    if (i === 1) await shot('ticket_2_deux_cases');
  }
  check(await js('Ticket.revealed') === 6, 'Les six cases grattées à la souris se révèlent', 'révélées = ' + await js('Ticket.revealed'));
  await js(`document.getElementById('bonus').scrollIntoView({block:'center'})`); await sleep(100);
  await shot('ticket_3_bonus_debloque');
  await scratch(await js('Ticket.rect(6)'));
  check(await until('!document.getElementById("modal").hidden', 3000), 'Le bonus gratté ouvre le message de jackpot');
  check(await js('document.getElementById("modalCard").textContent.includes("100 % des gagnants")'), 'Le message contient la phrase du jackpot');
  check(await js('!!document.querySelector("#modalCard a[href=\'#guide\']")'), 'Le jackpot propose le mode d’emploi');
  await sleep(700); await shot('ticket_4_jackpot');
  await clickSel('#fClose'); await sleep(150);
  await clickSel('.cell[data-i="1"] .more'); await sleep(400);
  check(await js('Commun.view') === 'guide', 'Une case révélée ouvre le mode d’emploi', await js('location.hash'));
  const topC = await js('Math.round(document.getElementById("fiche-contexte").getBoundingClientRect().top)');
  check(topC >= 0 && topC < 140, 'La fiche « contexte » est en haut de l’écran', 'haut = ' + topC);
  await shot('ticket_5_fiche_contexte');
}

if (which === 'guide' || which === 'all') {
  await viewport(1366, 900);
  await open('', '#guide');
  check(await js('Commun.view') === 'guide', 'L’onglet mode d’emploi s’ouvre');
  check(await js('document.querySelectorAll(".fiche").length') === 6, 'Six fiches détaillées');
  check(await js('[...document.querySelectorAll(".fiche")].every(f => f.querySelector("pre").textContent.length > 120 && f.querySelectorAll(".f-sec li").length >= 5 && f.querySelector(".f-data li"))'), 'Chaque fiche a sa méthode, son modèle et sa version data');
  const leftovers = await js('[...document.querySelectorAll("#guideRoot p, #guideRoot li")].filter(e => /\\*\\*|`/.test(e.textContent)).length');
  check(leftovers === 0, 'Aucun astérisque ni accent grave oublié dans les textes', 'restes = ' + leftovers);
  check(await js('document.documentElement.scrollWidth <= innerWidth'), 'Pas de débordement horizontal');
  const nav = await js('(()=>{const n=document.querySelector(".g-nav"); return n.scrollWidth <= n.clientWidth})()');
  check(nav, 'Les six règles tiennent dans le menu sur ordinateur');
  await js('scrollTo(0, 0)'); await sleep(150); await shot('guide_1_haut');
  await clickSel('.g-nav a[href="#guide-tests"]'); await sleep(400);
  const topT = await js('Math.round(document.getElementById("fiche-tests").getBoundingClientRect().top)');
  check(topT >= 0 && topT < 140, 'Le menu des règles mène à la fiche « tests »', 'haut = ' + topT);
  await shot('guide_2_fiche_tests');
  await clickSel('#fiche-contexte .copy');
  check(await until('document.querySelector("#fiche-contexte .copy").textContent.startsWith("Copié")', 3000), 'Le bouton Copier copie le modèle', await js('document.querySelector("#fiche-contexte .copy").textContent'));
  await js('scrollTo(0, document.body.scrollHeight)'); await sleep(200); await shot('guide_3_fin');
  await clickSel('.g-end a[href="#usine"]');
  check(await until('Usine.ready', 20000), 'Depuis le mode d’emploi, l’usine se charge');
}

if (which === 'mobile' || which === 'all') {
  await viewport(390, 844, true);
  await open('', '');
  await shot('mobile_1_ticket');
  await js(`document.querySelectorAll('.foil')[2].scrollIntoView({block:'center'})`); await sleep(100);
  await scratch(await js('Ticket.rect(2)'));
  check(await js('Ticket.revealed') === 1, 'Mobile : une case grattée se révèle');
  await shot('mobile_2_case');
  await open('?level=3&layout=tri,contexte,agent,tests,relecture,commit&run=9&pause=1', '#usine');
  check(await until('Usine.ready', 20000), 'Mobile : la 3D se charge');
  await sleep(600); await shot('mobile_3_usine');
  check(await js('Math.abs(document.getElementById("v-usine").getBoundingClientRect().bottom - innerHeight) < 2'), 'Mobile : l’usine tient dans l’écran malgré l’en-tête sur deux lignes', await js('getComputedStyle(document.documentElement).getPropertyValue("--top")'));
  await viewport(844, 390, true);
  await sleep(600); await shot('mobile_4_usine_paysage');
  await viewport(390, 844, true);
  await open('', '#guide-agent'); await sleep(300);
  check(await js('document.documentElement.scrollWidth <= innerWidth'), 'Mobile : le mode d’emploi ne déborde pas');
  const topA = await js('Math.round(document.getElementById("fiche-agent").getBoundingClientRect().top)');
  check(topA >= 0 && topA < 140, 'Mobile : l’adresse #guide-agent ouvre la bonne fiche', 'haut = ' + topA);
  await shot('mobile_5_guide_agent');
  await js('document.querySelector("#fiche-agent .f-model").scrollIntoView({block:"start"})'); await sleep(150);
  await shot('mobile_6_guide_modele');
}

if (which === 'usine' || which === 'all') {
  await viewport(1366, 820);
  await open('', '#usine');
  check(await until('Usine.ready', 20000), 'Three.js se charge et la scène démarre');
  const src = await js('[...document.scripts].map(s => s.src).filter(s => s.includes("three")).join(" ")');
  check(/vendor\/three\.min\.js/.test(src) && !/jsdelivr/.test(src), 'Three.js vient du site, pas du CDN', src);
  await sleep(500); await shot('usine_1_intro');
  await clickSel('#iGo'); await sleep(200);
  const layouts = [
    [null, null, 'agent'],
    [null, 'agent', null, 'tests'],
    ['contexte', 'agent', 'tests', 'relecture'],
    ['tri', 'contexte', 'agent', 'tests', 'relecture', 'commit'],
  ];
  await clickSel('#uFast');
  for (let lv = 0; lv < 4; lv++) {
    const lay = layouts[lv];
    // retire ce qui ne correspond pas, puis pose chaque poste en cliquant le bouton puis l'emplacement
    for (let i = 0; i < 6; i++) {
      const cur = await js(`Usine.state.layout[${i}]`);
      if (cur && cur !== lay[i]) { const p = await js(`Usine.slotScreen(${i})`); await click(p.x, p.y); }
    }
    for (let i = 0; i < 6; i++) {
      if (!lay[i] || await js(`Usine.state.layout[${i}]`) === lay[i]) continue;
      await clickSel(`.tool[data-k="${lay[i]}"]`);
      const p = await js(`Usine.slotScreen(${i})`); await mouse('mouseMoved', p.x, p.y); await sleep(80);
      if (lv === 0) await shot('usine_2_fantome');
      await click(p.x, p.y);
    }
    const got = await js('JSON.stringify(Usine.state.layout)');
    check(got === JSON.stringify(lay.concat(Array(6 - lay.length).fill(null))), `Niveau ${lv + 1} : postes posés à la souris`, got);
    await sleep(400); await shot(`usine_${lv + 3}a_niveau${lv + 1}_chaine`);
    await clickSel('#uRun');
    await sleep(lv === 3 ? 6500 : 4000); await shot(`usine_${lv + 3}b_niveau${lv + 1}_en_cours`);
    check(await js('[...document.querySelectorAll(".pop")].every(e => e.style.transform)'), `Niveau ${lv + 1} : chaque bulle est placée sur la scène`);
    check(await until('Usine.state.mode==="end" && !document.getElementById("modal").hidden', 60000, 250), `Niveau ${lv + 1} : la chaîne va au bout`);
    const res = await js('JSON.stringify({pass:Usine.state.sim.result.pass,title:Usine.state.sim.result.title,t:Usine.state.sim.t.toFixed(1)})');
    check(JSON.parse(res).pass, `Niveau ${lv + 1} : réussi`, res);
    await sleep(500); await shot(`usine_${lv + 3}c_niveau${lv + 1}_resultat`);
    await clickSel('#rNext'); await sleep(300);
    if (lv < 3) { await shot(`usine_${lv + 3}d_niveau${lv + 2}_intro`); await clickSel('#iGo'); await sleep(200); }
  }
  check(await js('document.getElementById("modalCard").textContent.includes("La chaîne complète")'), 'Le bilan final s’affiche');
  check(await js('!!document.querySelector("#modalCard a[href=\'#guide\']")'), 'Le bilan final propose le mode d’emploi');
  await sleep(900); await shot('usine_7_bilan');
  // Erreur typique : tests avant l'agent au niveau 2
  await open('?level=1&layout=tests,,agent&run=999', '#usine');
  check(await until('Usine.ready && !document.getElementById("modal").hidden', 20000), 'Erreur : le résultat s’affiche');
  check(await js('document.getElementById("modalCard").textContent.includes("rien à tester")'), 'Erreur : leçon « tests avant l’agent »');
  await sleep(500); await shot('usine_8_erreur_tests_avant');
  // Contexte avant tri : tout est livré, mais le niveau échoue (contexte jeté pour les demandes floues)
  await open('?level=3&layout=contexte,tri,agent,tests,relecture,commit&run=999', '#usine');
  check(await until('Usine.ready && !document.getElementById("modal").hidden', 20000), 'Contexte avant tri : le résultat s’affiche');
  check(await js('document.getElementById("modalCard").textContent.includes("Du contexte jeté") && !Usine.state.sim.result.pass'), 'Contexte avant tri : échec « Du contexte jeté »');
  await sleep(500); await shot('usine_9_contexte_avant_tri');
  await open('?level=3&layout=tri,contexte,agent,tests,relecture,commit&run=11&pause=1', '#usine');
  await until('Usine.ready', 20000); await sleep(600); await shot('usine_10_migration_pause');
}

console.log(logs.length ? 'Console :\n' + logs.slice(0, 20).join('\n') : 'Console : aucune erreur');
check(!logs.some(l => l.startsWith('EXC')), 'Aucune exception JavaScript');
console.log(`\n${checks.length - failed}/${checks.length} contrôles réussis`);
ws.close(); chrome.kill();
process.exit(failed ? 1 : 0);
