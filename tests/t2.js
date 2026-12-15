// 近照：藍軍騎兵、藍軍兵車、紅軍重騎、沙丘、小丘；行軍中的馬腿
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/v5shots'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(2000);
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(1500);
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); }); await sleep(300);
  await p.evaluate(() => document.querySelector('button[data-sendsetup="1"]').click()); await sleep(2500);
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); }); await sleep(300);
  const W = await p.evaluate(() => ({ wx: __stage.wx ? 1 : 0 }));
  // 棋盤座標 → 世界座標：x 欄 0..4、y 列 0..6；藍軍在 y=1。用 cam 的 tx/tz 對準（CS、RS 是格距）
  const shots = [['blue_inf', 1, 1, 0.55, 38, Math.PI], ['blue_car', 3, 1, 0.55, 38, Math.PI], ['red_heavy', 3, 5, 0.55, 38, 0], ['red_inf', 2, 5, 0.55, 38, 0], ['dune', 0, 3, 0.7, 60, Math.PI], ['hill', 2, 3, 0.7, 70, Math.PI]];
  for (const [nm, x, y, pitch, dist, yaw] of shots) {
    await p.evaluate((x, y, pitch, dist, yaw) => { const g = window.__S3 || null; __stage.cam({ tx: __WX(x), tz: __WZ(y), pitch, dist, yaw }); }, x, y, pitch, dist, yaw).catch(e => console.log('cam err', e.message));
    await sleep(900);
    await p.screenshot({ path: `${OUT}/c_${nm}.png` });
  }
  console.log('errors:', errs.join(' | ') || 'none');
  await b.close();
})();
