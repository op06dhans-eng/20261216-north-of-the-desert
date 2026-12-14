// 對電腦整局測試：file:// 開 index.html?solo=han|xn，略過教學，每回合由 bots3 代打下令，檢查無程式錯誤
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
(async () => {
  const side = process.argv[2] || 'han', shots = process.argv[3] === 'shot';
  const b = await puppeteer.launch({ executablePath: process.env.PUPPETEER || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 1180, height: 760 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`file://${__dirname}/../index.html?solo=${side}&low=1`, { waitUntil: 'load' });
  await p.waitForFunction('window.SCENE_READY', { timeout: 180000 });
  await p.waitForSelector('#tx', { timeout: 20000 }); await p.click('#tx');
  if (shots) await p.screenshot({ path: `/tmp/t31_${side}_orders.png` });
  for (let r = 1; r <= 9; r++) {
    const st = await p.evaluate(() => ({ phase: __T.v.phase, round: __T.v.round }));
    if (st.phase !== 'playing') break;
    await p.evaluate((side) => { const bot = side === 'han' ? CSB3.makeHan('縱隊側翼警戒', 3) : CSB3.makeXn('兩翼包抄', 3); const o = bot.order(__T.v); for (const id in o) __T.setOrder(id, o[id]); }, side);
    if (shots && r === 2) await p.screenshot({ path: `/tmp/t31_${side}_r2.png` });
    await p.evaluate(() => __T.send());
    await p.waitForFunction(`__T.v.round !== ${st.round} || __T.v.phase !== 'playing'`, { timeout: 60000 });
    await p.waitForFunction('!__T.playing', { timeout: 120000 });
    await new Promise(r => setTimeout(r, 300));
    console.log('round', st.round, 'done', await p.evaluate(() => document.querySelector('.card h2').textContent.slice(0, 40)));
  }
  if (shots) await p.screenshot({ path: `/tmp/t31_${side}_end.png` });
  console.log('over', await p.evaluate(() => JSON.stringify(__T.v.over)), 'errors:', errs.length ? errs.slice(0, 5).join('\n') : 'none');
  await b.close();
})();
