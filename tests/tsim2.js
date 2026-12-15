// 用 window.__MBPLAN 試排史實回合：node tsim2.js '<plan json>'；plan＝[[藍令,紅令],...]，令＝[[軍,命令],...]
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const plan = JSON.parse(process.argv[2]);
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  await p.evaluateOnNewDocument((pl) => { const o = (fl) => ({ signal: 'gong', flags: fl.map(([u, k]) => ({ u, k })) }); window.__MBPLAN = pl.map(([a, b]) => [o(a), o(b)]); }, plan);
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message));
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1200);
  console.log(await p.evaluate(() => __HS.rounds().map((r, i) => {
    const u = Object.values(r.S.units).map(u => `${u.id}${u.alive ? '' : '✕'}(${u.x},${u.y})${u.str}${u.camp ? 'C' : ''}${u.eng ? 'E' : ''}`).join(' ');
    const bt = ((r.log || {}).battles || []).map(x => `${(x.atk || []).map(a => (a.id || a) + (a.dir ? ':' + a.dir : '')).join('+')}→${x.def && x.def.id || x.def}:${x.result} r=${x.ratio && x.ratio.toFixed ? x.ratio.toFixed(2) : x.ratio}`).join(' | ');
    return `R${i}: ${u}  ${bt} ${r.S.over ? 'OVER ' + JSON.stringify(r.S.over) : ''}`;
  }).join('\n')));
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
