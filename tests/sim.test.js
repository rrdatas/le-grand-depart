// Vérifie les quatre niveaux de l'usine : le bon agencement gagne, les erreurs typiques échouent avec la bonne leçon.
const S = require('../usine-sim.js');
function run(level, layout) {
  const s = S.createSim(level, layout);
  while (!s.over) S.step(s, 1 / 60);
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
  [2, ['contexte', 'agent', 'relecture', 'tests'], r => true, 'relecture : relecture avant tests (info)'],
  [3, ['tri', 'contexte', 'agent', 'tests', 'relecture', 'commit'], r => r.pass, 'migration : chaîne complète'],
  [3, [null, 'contexte', 'agent', 'tests', 'relecture', 'commit'], r => !r.pass && /floues/.test(r.lesson), 'migration : sans tri'],
  [3, ['tri', 'contexte', 'agent', 'tests', 'relecture'], r => !r.pass && /versionné/.test(r.lesson), 'migration : sans commit'],
  [3, ['tri', null, 'agent', 'tests', 'relecture', 'commit'], r => !r.pass, 'migration : sans contexte'],
  [3, ['tri', 'contexte', 'agent', 'relecture', 'tests', 'commit'], r => true, 'migration : relecture avant tests (info)'],
];
let fail = 0;
for (const [lv, lay, ok, name] of cases) {
  const r = run(lv, lay);
  const good = ok(r);
  if (!good) fail++;
  console.log((good ? 'PASS ' : 'FAIL ') + name.padEnd(42) + ` t=${r.time.toFixed(1)}s ${r.why} pass=${r.pass} ok=${r.stats.ok} bug=${r.stats.bug} off=${r.stats.off} rej=${r.stats.rejects} unv=${r.stats.unversioned} | ${r.title} — ${r.lesson}`);
}
console.log(fail ? `\n${fail} échec(s)` : '\nTous les cas passent');
process.exit(fail ? 1 : 0);
