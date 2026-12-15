// 訓練第一幕：結環 → 守環（敵騎衝鋒、齊射）→ 追擊階段，檢查錯誤並截圖
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs');
const OUT = process.argv[2] || '/tmp/ttplay'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.evaluateOnNewDocument(() => {
    let vt = 0, q = []; performance.now = () => vt;
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
    window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach((f) => { try { f(vt); } catch (e) { console.error(e && e.message); } }); } };
  });
  await p.goto('http://127.0.0.1:8767/v5/train.html', { waitUntil: 'load' });
  await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { document.getElementById('title').hidden = true; __CZ.startAct(1); document.getElementById('intro').hidden = true; __CZ.G.mode = 'play'; __CZ.G.paused = false; });
  const sl = (ms) => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 6; i++) { await p.evaluate(() => __pump(33, 30)); await sl(30); }
  await p.evaluate(() => { __CZ.A1.cars.forEach(c => { c.x = c.tx; c.z = c.tz; c.ry = c.tr; c.linked = true; }); __CZ.ACT1.startHold(); });
  for (let i = 0; i < 40; i++) { await p.evaluate(() => __pump(33, 30)); await sl(30); if (i === 12) await p.screenshot({ path: `${OUT}/hold.jpg`, type: 'jpeg', quality: 85 }); }
  const st = await p.evaluate(() => ({ ph: __CZ.G.ph, morale: __CZ.G.morale, foes: __CZ.G.foes.length, kills: __CZ.A1.st.volleyKills }));
  await p.screenshot({ path: `${OUT}/late.jpg`, type: 'jpeg', quality: 85 });
  console.log(JSON.stringify(st), 'errors:', errs.join(' | ') || 'none'); await b.close();
})();
