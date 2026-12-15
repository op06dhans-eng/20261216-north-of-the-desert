// 單人對電腦：首頁 → 當藍軍 → 送出布陣 → 連打幾回合（全軍前進），每一步截圖；回報頁面錯誤
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const side = process.argv[2] || 'blue', OUT = '/tmp/v5shots'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(2500);
  await p.screenshot({ path: `${OUT}/0_home.png` });
  await p.evaluate((s) => document.querySelector(`button[data-solo="${s}"]`).click(), side); await sleep(2500);
  await p.screenshot({ path: `${OUT}/1_setup.png` });
  await p.evaluate(() => document.querySelector('button[data-sendsetup="1"]').click()); await sleep(3000);
  await p.screenshot({ path: `${OUT}/2_round1.png` });
  for (let r = 1; r <= 6; r++) {
    const ok = await p.evaluate(() => { const bt = document.querySelector('button[data-send="1"]'); if (!bt) return false; bt.click(); return true; });
    if (!ok) { console.log('no send button at round', r); break; }
    await sleep(6500);
    await p.screenshot({ path: `${OUT}/3_after_r${r}.png` });
  }
  const txt = await p.evaluate(() => document.querySelector('#panel').innerText.slice(0, 1500));
  console.log(txt); console.log('errors:', errs.join(' | ') || 'none');
  await b.close();
})();
