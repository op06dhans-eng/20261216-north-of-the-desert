const R = require('./rules3.js'), B = require('./bots3.js');
function play(h, x, verbose) {
  let g = R.newGame();
  while (g.phase === 'playing') {
    const oh = h.order(R.viewFor(g, 'han')), ox = x.order(R.viewFor(g, 'xn'));
    g = R.resolveTurn(g, { han: oh, xn: ox });
    if (verbose) { const l = g.hist.at(-1); console.log('R' + l.round, l.moves.map(m => m.id + ':' + m.k[0] + m.path.map(p => p.join('')).join('>')).join(' '), '|', l.battles.map(b => `${b.atk.map(a => a.id + (a.f.length ? '*' : '')).join('+')}${b.wrap ? 'W' : ''}>${b.def}${b.def_f.length ? '*' : ''} ${b.r} ${b.res}`).join('; '), '|', l.notes.map(n => n.t + ':' + (n.id || n.ids)).join(' '), '| hp', R.alive(g).map(a => a.id + a.hp).join(' ')); }
  }
  return g;
}
module.exports = play;
if (require.main !== module) return;
if (process.argv[2] === 'v') { const g = play(B.makeHan(process.argv[3], 1), B.makeXn(process.argv[4], 1), true); console.log(g.over); process.exit(); }
const SALTS = +process.argv[2] || 5;
const tab = {}; let n = 0, hw = 0, dr = 0; const why = {}, rounds = [];
for (const hp of Object.keys(B.HAN_PLANS)) for (const xp of Object.keys(B.XN_PLANS)) for (let k = 0; k < SALTS; k++) {
  const g = play(B.makeHan(hp, k * 13 + 1), B.makeXn(xp, k * 7 + 1));
  const w = g.over.win; n++; if (w === 'han') hw++; if (w === 'draw') dr++;
  why[g.over.why] = (why[g.over.why] || 0) + 1; rounds.push(g.over.round);
  (tab[hp] ||= {})[xp] = ((tab[hp][xp] || 0) + (w === 'han' ? 1 : w === 'draw' ? .5 : 0));
}
console.log('games', n, 'han win', (hw / n * 100).toFixed(1) + '%', 'draw', dr, 'why', JSON.stringify(why), 'avg rounds', (rounds.reduce((a, b) => a + b, 0) / n).toFixed(1));
const xps = Object.keys(B.XN_PLANS);
console.log('南軍打法 \\ 北軍打法'.padEnd(14), xps.map(x => x.padStart(8)).join(''));
for (const hp of Object.keys(tab)) console.log(hp.padEnd(14), xps.map(x => ((tab[hp][x] || 0) / SALTS * 100).toFixed(0).padStart(7) + '%').join(''));
