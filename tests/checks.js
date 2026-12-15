// 勝負、回合數、大風時段與視野的獨立核對（電腦對打 300 局＋隨機局）
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 1800000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox'] });
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGE', e.message));
  await p.goto('http://127.0.0.1:8767/v5/sim.html?local=1&flat=1', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
  const out = await p.evaluate(() => {
    const X = window.__SIMX(), errs = [], st = { games: 0, by: {}, win: {}, stormAt: {}, len: [] , sightStorm: 0, sightHill: 0};
    for (let g = 0; g < 300; g++) {
      const A = X.randomSetup(), B = X.randomSetup();
      let S = X.newGame(A, B, { cmd: 'free', map: X.map, maxRounds: 12 });
      if (S.maxRounds !== 12) errs.push('maxRounds ' + S.maxRounds);
      if (!S.storm || S.storm.at < 4 || S.storm.at > 6 || S.storm.len !== 3) errs.push('storm ' + JSON.stringify(S.storm));
      st.stormAt[S.storm.at] = (st.stormAt[S.storm.at] || 0) + 1;
      let k = 0, stormR = [];
      while (!S.over && k < 30) {
        if (X.stormOn(S)) { stormR.push(S.round); if (X.sightOf(S) !== 1) errs.push('storm sight'); st.sightStorm++; }
        else if (X.sightOf(S) !== 2) errs.push('sight ' + X.sightOf(S));
        const ob = X.aiJudge(S, 'B', ['frontal','flankL','flankR'][g % 3]), orr = X.aiJudge(S, 'R', ['frontal','flankL','flankR'][(g / 3 | 0) % 3]);
        const r = X.resolve(S, ob, orr); 
        if (!!r.log.storm !== X.stormOn(S)) errs.push('log.storm mismatch r' + S.round);
        S = r.S; k++;
      }
      if (!S.over) { errs.push('no end g' + g); continue; }
      const lost = { B: ['L','M','R'].filter(n => !S.units['B' + n].alive).length, R: ['L','M','R'].filter(n => !S.units['R' + n].alive).length };
      const tot = s => ['L','M','R'].reduce((a, n) => a + S.units[s + n].str, 0);
      let exp;
      if (lost.B >= 2 || lost.R >= 2) exp = { by: 'rout', winner: lost.B >= 2 && lost.R >= 2 ? null : lost.B >= 2 ? 'R' : 'B' };
      else { if (S.round - 1 !== 12 && S.round !== 12 && S.round !== 13) errs.push('ended early at ' + S.round); 
        if (S.flank.B !== S.flank.R) exp = { by: 'flank', winner: S.flank.B > S.flank.R ? 'B' : 'R' };
        else if (tot('B') > tot('R') * (1 + X.P.winMargin)) exp = { by: 'strength', winner: 'B' };
        else if (tot('R') > tot('B') * (1 + X.P.winMargin)) exp = { by: 'strength', winner: 'R' };
        else exp = { by: 'draw', winner: null }; }
      if (exp.by !== S.over.by || exp.winner !== S.over.winner) errs.push('over ' + JSON.stringify([exp, S.over, S.round]));
      // 大風：從 at 開始連續三回合（局沒先結束的話）
      const want = [S.storm.at, S.storm.at + 1, S.storm.at + 2].filter(r => r < S.round);
      if (JSON.stringify(want) !== JSON.stringify(stormR)) errs.push('stormR ' + JSON.stringify([want, stormR]));
      st.games++; st.by[S.over.by] = (st.by[S.over.by] || 0) + 1; st.win[S.over.winner] = (st.win[S.over.winner] || 0) + 1; st.len.push(S.round);
    }
    st.avgLen = st.len.reduce((a, b) => a + b, 0) / st.len.length; delete st.len;
    return { errs: errs.slice(0, 20), nerr: errs.length, st };
  });
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
