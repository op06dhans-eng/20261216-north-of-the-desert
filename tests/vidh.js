// 史實動畫錄影（虛擬時鐘）：從第 FROM 段播到第 TO 段結束，每 1/24 秒一格 JPEG
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs');
const FROM = +process.argv[2] || 3, TO = +process.argv[3] || 8, OUT = process.argv[4] || '/tmp/vid5';
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 3600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message));
  await p.evaluateOnNewDocument(() => {
    let vt = 0, q = []; performance.now = () => vt;
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
    window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach((f) => { try { f(vt); } catch (e) { console.error(e && e.message); } }); } };
  });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' });
  await p.evaluate(() => __pump(16, 60));
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await new Promise(r => setTimeout(r, 1500));
  await p.evaluate(() => { __pump(16, 30); const m = document.querySelector('#modal button'); if (m) m.click(); });
  await p.evaluate(() => { __HS.open(() => {}); });
  for (let k = 0; k < 200 && !(await p.evaluate(() => __HS.info.total > 1)); k++) { await p.evaluate(() => __pump(16, 5)); await new Promise(r => setTimeout(r, 50)); }
  for (let i = 0; i < FROM; i++) { await p.evaluate(() => { document.querySelector('[data-hs="next"]').click(); }); await p.evaluate(() => __pump(16, 10)); await new Promise(r => setTimeout(r, 100)); }
  let f = 0;
  while (f < 24 * 200) {
    const inf = await p.evaluate(() => { __pump(1000 / 24); return __HS.info; });
    if (inf.idx > TO || inf.fin) break;
    await p.screenshot({ path: `${OUT}/f${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 82 });
    f++;
    if (f % 240 === 0) console.log('frames', f, 'seg', inf.idx);
  }
  console.log('done frames', f, 'errors:', errs.join(' | ') || 'none'); await b.close();
})();
