// 史實說明動畫：開起來，每 12 秒截一張，記錄段落與錯誤
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/v5hist'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 650 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(1500);
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); });
  await p.evaluate(() => __HS.open(() => {})); await sleep(4000);
  const info0 = await p.evaluate(() => __HS.info); console.log('total s', (info0.total / 1000).toFixed(0), 'durs', info0.dur.map(d => (d / 1000).toFixed(1)).join(' '));
  for (let k = 0; k < 40; k++) {
    const inf = await p.evaluate(() => ({ ...__HS.info, cap: (document.querySelector('#hscap') || {}).innerText, tt: (document.querySelector('#hstt') || {}).innerText }));
    await p.screenshot({ path: `${OUT}/h${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 70 });
    console.log(k, 'seg', inf.idx, (inf.pos / 1000).toFixed(0) + 's', inf.tt, '|', (inf.cap || '').slice(0, 50));
    if (inf.fin) break;
    await sleep(6000);
  }
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
