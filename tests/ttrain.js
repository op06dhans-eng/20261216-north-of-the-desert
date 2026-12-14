const puppeteer = require(process.env.PUPPETEER || '/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage(); await p.setViewport({ width: 1000, height: 620 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`file://${__dirname}/../train.html`, { waitUntil: 'load' }); await sleep(2500);
  await p.screenshot({ path: '/tmp/tr_title.png' });
  await p.click('.actc'); await sleep(1500); await p.screenshot({ path: '/tmp/tr_intro.png' });
  await p.click('#bGo'); await sleep(2500); await p.screenshot({ path: '/tmp/tr_link.png' });
  // 主將近看：把鏡頭拉近
  await p.evaluate(() => { const Z = window.__CZ; Z.CAM = Z.CAM; });
  // 走一段、連車幾次
  for (let i = 0; i < 6; i++) { await p.keyboard.down('ArrowLeft'); await sleep(600); await p.keyboard.up('ArrowLeft'); await p.keyboard.press('Space'); await sleep(400); }
  await p.screenshot({ path: '/tmp/tr_link2.png' });
  await p.keyboard.press('KeyJ'); await sleep(250); await p.screenshot({ path: '/tmp/tr_attack.png' });
  // 快轉到守環
  await p.evaluate(() => { window.__CZ.ACT1.startHold(); }); await sleep(6000); await p.screenshot({ path: '/tmp/tr_hold.png' });
  await sleep(8000); await p.screenshot({ path: '/tmp/tr_hold2.png' });
  console.log('phase', await p.evaluate(() => window.__CZ.G.ph), 'errors:', errs.slice(0, 5).join('\n') || 'none');
  await b.close();
})();
