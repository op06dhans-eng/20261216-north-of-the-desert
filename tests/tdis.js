const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox'] });
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8767/v5/sim.html?local=1&flat=1', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1200));
  const out = await p.evaluate(() => {
    const X = window.__SIMX(), res = [];
    const mk = () => { const S = X.newGame({ car: 'M', inf: { L: { n: 3, form: '方' }, R: { n: 3, form: '方' } } }, { car: 'M', inf: { L: { n: 3, form: '方' }, R: { n: 3, form: '方' } } }, { cmd: 'free', map: X.map }); S.round = 3;
      Object.assign(S.units.BL, { x: 0, y: 3, face: [0, 1], eng: 'RL', from: [0, -1] }); Object.assign(S.units.RL, { x: 0, y: 3, face: [0, -1], eng: 'BL', from: [0, 1] });
      Object.assign(S.units.BM, { x: 2, y: 0 }); Object.assign(S.units.RM, { x: 2, y: 6 }); Object.assign(S.units.BR, { x: 4, y: 0 }); Object.assign(S.units.RR, { x: 4, y: 6 }); return S; };
    for (const [bk, rk] of [['back', 'hold'], ['back', 'adv'], ['back', 'back'], ['hold', 'hold'], ['backR', 'hold']]) {
      const S = mk(); const r = X.resolve(S, { signal: 'gong', flags: [{ u: 'L', k: bk }] }, { signal: 'gong', flags: [{ u: 'L', k: rk }] });
      res.push(bk + '/' + rk + ' BL ' + r.S.units.BL.str + '@' + r.S.units.BL.x + ',' + r.S.units.BL.y + ' RL ' + r.S.units.RL.str + '@' + r.S.units.RL.x + ',' + r.S.units.RL.y + ' notes ' + r.log.notes.map(n => n.t).join(',') + ' battles ' + r.log.battles.map(x => x.type + ':' + x.result).join(','));
    }
    return res;
  });
  console.log(out.join('\n')); console.log('errors', errs.join('|') || 'none'); await b.close();
})();
