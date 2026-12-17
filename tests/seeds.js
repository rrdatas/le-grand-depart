// Cherche, pour chaque niveau, une graine qui rend la leçon visible avec de la marge.
const S = require('../usine-sim.js');
function run(level, layout, seed, noLimit) {
  const L = S.LEVELS[level]; const old = [L.seed, L.limit];
  L.seed = seed; if (noLimit) L.limit = 0;
  const s = S.createSim(level, layout);
  while (!s.over) S.step(s, 1 / 60);
  [L.seed, L.limit] = old;
  return s.result;
}
const good = [null, [null,null,'agent'], [null,'agent',null,'tests'], ['contexte','agent','tests','relecture'], ['tri','contexte','agent','tests','relecture','commit']];
const level = +process.argv[2];
const out = [];
for (let seed = 1; seed < 400; seed++) {
  if (level === 0) { const r = run(0, good[1], seed); if (r.stats.bug >= 1 && r.stats.off >= 1 && r.stats.bug + r.stats.off <= 4) out.push([seed, r.time, `bug=${r.stats.bug} off=${r.stats.off}`]); }
  if (level === 1) { const r = run(1, good[2], seed); if (r.pass && r.stats.off >= 2 && r.stats.off <= 3 && r.stats.rejects >= 2 && r.time <= 32) out.push([seed, r.time, `off=${r.stats.off} rej=${r.stats.rejects}`]); }
  if (level === 2) {
    const g = run(2, good[3], seed, true), g2 = run(2, [null,'contexte','agent',null,'tests','relecture'], seed, true);
    const nc = run(2, [null,'agent','tests','relecture'], seed, true), nr = run(2, ['contexte','agent','tests'], seed, true);
    if (g.pass && nr.stats.off >= 1 && nc.time >= 1.6 * Math.max(g.time, g2.time)) out.push([seed, Math.max(g.time, g2.time), `noctx=${nc.time.toFixed(1)} noreview_off=${nr.stats.off}`]);
  }
  if (level === 3) {
    const g = run(3, good[4], seed, true), nc = run(3, ['tri',null,'agent','tests','relecture','commit'], seed, true);
    const rb = run(3, ['tri','contexte','agent','relecture','tests','commit'], seed, true);
    if (g.pass && nc.time >= 1.6 * g.time && rb.time < 1.25 * g.time) out.push([seed, g.time, `noctx=${nc.time.toFixed(1)} rb=${rb.time.toFixed(1)} rej=${g.stats.rejects}`]);
  }
}
out.sort((a, b) => a[1] - b[1]);
console.log(out.slice(0, 8).map(o => `seed ${o[0]}  t=${o[1].toFixed(1)}  ${o[2]}`).join('\n') || 'aucune');
