// 單一檔 file://：老師開房間（local=1）的條碼要指向 github.io；首頁訓練按鈕開得出 iframe；規則頁文字
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const F = 'file:///tmp/v5out/出塞_課堂用.html';
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const errs = []; const p = await b.newPage(); await p.setViewport({ width: 1100, height: 720 });
  p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(F + '?role=ref&room=TST2&local=1', { waitUntil: 'load' }); await sleep(2500);
  const links = await p.evaluate(() => [...document.querySelectorAll('#panel a')].map(a => a.innerText));
  const svg = await p.evaluate(() => document.querySelectorAll('#panel svg').length);
  console.log('QR links:', links, 'svg', svg);
  await p.goto(F, { waitUntil: 'load' }); await sleep(2000);
  await p.evaluate(() => document.querySelector('button[data-rules="1"]').click()); await sleep(800);
  await p.screenshot({ path: '/tmp/v5shots/s_rules.png' });
  console.log('RULES:', (await p.evaluate(() => document.querySelector('#modal').innerText)).slice(0, 1800).replace(/\n+/g, ' / '));
  await p.goto(F, { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate(() => document.querySelector('button[data-train="1"]').click()); await sleep(6000);
  const fr = await p.evaluate(() => { const f = document.getElementById('trainframe'); return f ? { w: f.clientWidth, title: f.contentDocument && f.contentDocument.title, canvas: f.contentDocument && f.contentDocument.querySelectorAll('canvas').length, txt: f.contentDocument && f.contentDocument.body.innerText.slice(0, 200) } : null; });
  console.log('TRAIN iframe:', fr);
  await p.screenshot({ path: '/tmp/v5shots/s_train.png' });
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
