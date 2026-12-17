// Vérifie les quatre niveaux de l'usine : le bon agencement gagne, les erreurs typiques échouent avec la bonne leçon.
const S = require('../usine-sim.js');
function run(level, layout) {
  const s = S.createSim(level, layout);
  while (!s.over) S.step(s, 1 / 60);
  // retouches par poste (tri, tests, relecture)
  s.result.by = {}; for (const e of s.events) if (e.type === 'reject') { const k = s.stations[e.slot].key; s.result.by[k] = (s.result.by[k] || 0) + 1; }
  return s.result;
}
const cases = [
  [0, [null, null, 'agent'], r => r.pass && r.stats.bug + r.stats.off > 0, 'pilote : incidents visibles'],
  [0, [], r => !r.pass && /agent/.test(r.lesson), 'pilote sans agent'],
  [1, [null, 'agent', null, 'tests'], r => r.pass && r.stats.bug === 0 && r.stats.off > 0, 'filet : zéro bug mais hors sujet'],
  [1, ['tests', null, 'agent'], r => !r.pass && /rien à tester/.test(r.lesson), 'filet : tests avant agent'],
  [1, [null, 'agent'], r => !r.pass && /tests après/.test(r.lesson), 'filet : sans tests'],
  [2, ['contexte', 'agent', 'tests', 'relecture'], r => r.pass, 'relecture : bon ordre'],
  [2, [null, 'contexte', 'agent', null, 'tests', 'relecture'], r => r.pass, 'relecture : bon ordre espacé'],
  [2, [null, 'agent', 'tests', 'relecture'], r => !r.pass && r.why === 'timeout' && /contexte/.test(r.lesson), 'relecture : sans contexte'],
  [2, ['agent', 'contexte', 'tests', 'relecture'], r => !r.pass && /contexte/.test(r.lesson), 'relecture : contexte après agent'],
  [2, ['contexte', 'agent', 'tests'], r => !r.pass && /humain/.test(r.lesson), 'relecture : sans relecture'],
  [2, ['contexte', 'agent', 'tests', 'relecture'], r => r.pass && r.by.tests >= 1 && r.by.relecture >= 1, 'relecture : tests et relecture servent'],
  [2, ['contexte', 'agent', 'relecture', 'tests'], r => !r.pass && /non testée/.test(r.lesson), 'relecture : relecture avant tests'],
  [2, ['tests', 'contexte', 'agent', 'relecture'], r => !r.pass && /rien à tester/.test(r.lesson), 'relecture : tests en tête'],
  [3, ['tri', 'contexte', 'agent', 'tests', 'relecture', 'commit'], r => r.pass, 'migration : chaîne complète'],
  [3, [null, 'contexte', 'agent', 'tests', 'relecture', 'commit'], r => !r.pass && /floues/.test(r.lesson), 'migration : sans tri'],
  [3, ['tri', 'contexte', 'agent', 'tests', 'relecture'], r => !r.pass && /versionné/.test(r.lesson), 'migration : sans commit'],
  [3, ['tri', null, 'agent', 'tests', 'relecture', 'commit'], r => !r.pass, 'migration : sans contexte'],
  [3, ['tri', 'contexte', 'agent', 'tests', 'relecture', 'commit'], r => r.by.tri === 3 && r.by.tests >= 1 && r.by.relecture >= 1, 'migration : chaque poste sert'],
  [3, ['contexte', 'tri', 'agent', 'tests', 'relecture', 'commit'], r => !r.pass && /contexte/.test(r.lesson) && /Trie d’abord/.test(r.lesson), 'migration : contexte avant tri'],
  [3, ['tri', 'agent', 'contexte', 'tests', 'relecture', 'commit'], r => !r.pass && /contexte/i.test(r.lesson), 'migration : contexte après agent'],
  [3, ['contexte', 'agent', 'tri', 'tests', 'relecture', 'commit'], r => !r.pass && /codé/.test(r.lesson), 'migration : agent avant tri'],
  [3, ['tri', 'contexte', 'agent', 'relecture', 'tests', 'commit'], r => !r.pass && /non testée/.test(r.lesson), 'migration : relecture avant tests'],
  [3, ['tri', 'contexte', 'agent', 'tests', 'commit', 'relecture'], r => !r.pass && /commit/i.test(r.title + r.lesson), 'migration : commit avant relecture'],
  [3, ['tri', 'contexte', 'tests', 'relecture', 'agent', 'commit'], r => !r.pass, 'migration : tests et relecture avant agent'],
];
let fail = 0;
for (const [lv, lay, ok, name] of cases) {
  const r = run(lv, lay);
  const good = ok(r);
  if (!good) fail++;
  console.log((good ? 'PASS ' : 'FAIL ') + name.padEnd(42) + ` t=${r.time.toFixed(1)}s ${r.why} pass=${r.pass} ok=${r.stats.ok} bug=${r.stats.bug} off=${r.stats.off} rej=${r.stats.rejects} unv=${r.stats.unversioned} | ${r.title} — ${r.lesson}`);
}
// Un seul ordre gagne aux niveaux 3 et 4 : celui du mode d'emploi.
const perms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map(p => [x].concat(p)));
for (const lv of [2, 3]) {
  const wins = perms(S.LEVELS[lv].tools).filter(p => run(lv, p).pass).map(p => p.join('>'));
  const good = wins.length === 1 && wins[0] === S.ORDER.filter(k => S.LEVELS[lv].tools.includes(k)).join('>');
  if (!good) fail++;
  console.log((good ? 'PASS ' : 'FAIL ') + `niveau ${lv + 1} : ordres gagnants = ${wins.length} (${wins.join(' | ')})`);
}
console.log(fail ? `\n${fail} échec(s)` : '\nTous les cas passent');
process.exit(fail ? 1 : 0);
