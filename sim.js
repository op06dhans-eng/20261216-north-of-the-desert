const R = require('./rules.js'), B = require('./bots.js');
function play(h, x, verbose) {
  let g = R.newGame();
  const eh = R.checkSetup(g.cfg, 'han', h.setup), ex = R.checkSetup(g.cfg, 'xn', x.setup);
  if (eh.length || ex.length) throw new Error(h.name + eh + x.name + ex);
  g = R.applySetup(g, { han: h.setup, xn: x.setup });
  const mh = {}, mx = {};
  while (g.phase === 'playing') {
    const oh = h.order(R.viewFor(g, 'han'), mh), ox = x.order(R.viewFor(g, 'xn'), mx);
    g = R.resolveTurn(g, { han: oh, xn: ox });
    if (verbose) { const l = g.hist.at(-1); console.log('T' + l.turn, JSON.stringify(l.moves.map(m => m.s[0] + ':' + m.path.join('>') + '(' + m.ids.length + ')')), l.battles.map(b => `${b.at} ${b.pw.han}v${b.pw.xn}${b.ring ? 'R' : ''}${b.wrapH ? 'W' : ''} ${b.res} ${b.win} L${b.loss.han}/${b.loss.xn}`).join('; '), l.caps.map(c => c.k + '@' + c.at).join(','), 'st', l.starved.length, 'score', JSON.stringify(l.score)); }
  }
  return g;
}
module.exports = play;
if (require.main !== module) return;
if (process.argv[2] === 'v') { const g = play(B.makeHan(process.argv[3], process.argv[4]), B.makeXn(process.argv[5], process.argv[6]), true); console.log(g.over); process.exit(); }
const SALTS = +process.argv[2] || 3;
const res = {}, xr = {}; let n = 0, hw = 0, tie = 0;
for (const hs of Object.keys(B.HAN_SETUPS)) for (const hp of Object.keys(B.HAN_PLANS)) for (const xs of Object.keys(B.XN_SETUPS)) for (const xp of Object.keys(B.XN_PLANS)) for (let k = 0; k < SALTS; k++) {
  const g = play(B.makeHan(hs, hp, k * 13), B.makeXn(xs, xp, k * 7));
  (res[hs + '・' + hp] ||= []).push(g.score.han - g.score.xn); (xr[xs + '・' + xp] ||= []).push(g.score.xn - g.score.han);
  n++; if (g.score.han > g.score.xn) hw++; else if (g.score.han === g.score.xn) tie++;
}
const avg = L => (L.reduce((a, b) => a + b, 0) / L.length).toFixed(2), mn = L => Math.min(...L);
console.log('games', n, 'han win', (hw / n * 100).toFixed(1) + '%', 'tie', (tie / n * 100).toFixed(1) + '%');
console.log('--- 南軍打法（分差＝南−北，平均／最差）');
for (const k of Object.keys(res).sort((a, b) => avg(res[b]) - avg(res[a]))) console.log(avg(res[k]).padStart(6), String(mn(res[k])).padStart(4), k);
console.log('--- 北軍打法（分差＝北−南）');
for (const k of Object.keys(xr).sort((a, b) => avg(xr[b]) - avg(xr[a]))) console.log(avg(xr[k]).padStart(6), String(mn(xr[k])).padStart(4), k);
