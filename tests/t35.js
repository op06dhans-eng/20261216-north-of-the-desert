// 單一檔 file://：首頁按鈕不換頁開局、換邊、訓練 iframe、條碼
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 1024, height: 768 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const file = process.argv[2] || '/tmp/出塞_課堂用.html';
  await p.goto('file://' + file, { waitUntil: 'load' }); await sleep(500);
  console.log('home buttons', await p.evaluate(() => [...document.querySelectorAll('[data-nav],[data-train]')].map(e => e.textContent.trim()).join(' / ')));
  // 1. 首頁按「我當南軍」→ 不換頁開局
  await p.click('[data-nav="?solo=han"]'); await p.waitForFunction('window.SCENE_READY', { timeout: 180000 });
  await p.waitForSelector('#tx', { timeout: 20000 }); await p.click('#tx'); await sleep(300);
  console.log('solo han url', await p.evaluate(() => location.search), 'side', await p.evaluate(() => __T.v.side));
  await p.evaluate(() => { const bot = CSB3.makeHan('縱隊側翼警戒', 3); const o = bot.order(__T.v); for (const id in o) __T.setOrder(id, o[id]); __T.send(); });
  await p.waitForFunction("__T.v.round === 2 || __T.v.phase !== 'playing'", { timeout: 60000 }); await p.waitForFunction('!__T.playing', { timeout: 120000 });
  console.log('round 2 reached');
  // 2. 換邊（頁內重開）
  await p.evaluate(() => __nav('?solo=xn')); await p.waitForFunction('window.SCENE_READY', { timeout: 180000 });
  await p.waitForSelector('#tx', { timeout: 20000 }); await p.click('#tx'); await sleep(300);
  console.log('solo xn side', await p.evaluate(() => __T.v.side), 'canvases', await p.evaluate(() => document.querySelectorAll('canvas').length));
  await p.screenshot({ path: '/tmp/t35_xn.png' });
  // 3. 回首頁 → 訓練 iframe
  await p.evaluate(() => __nav('')); await sleep(500);
  await p.click('[data-train]'); await p.waitForSelector('#trainframe', { timeout: 5000 });
  const fr = await (await p.$('#trainframe')).contentFrame();
  await fr.waitForFunction('window.__CZ', { timeout: 120000 }); await sleep(2000);
  console.log('train iframe ok, title', await fr.evaluate(() => document.title), 'phase', await fr.evaluate(() => (window.__CZ.phase || window.__CZ.state || 'n/a')));
  await p.screenshot({ path: '/tmp/t35_train.png' });
  await fr.evaluate(() => csBack()); await sleep(300);
  console.log('iframe closed:', await p.evaluate(() => !document.getElementById('trainframe')));
  // 4. 老師條碼
  await p.evaluate(() => __nav('?role=ref&room=QR2&local=1&low=1')); await p.waitForFunction('window.SCENE_READY', { timeout: 180000 }); await sleep(1000);
  console.log('QR', await p.evaluate(() => [...document.querySelectorAll('.qr a')].map(a => a.href)));
  console.log('errors:', errs.join(' | ') || 'none');
  await b.close();
})();
