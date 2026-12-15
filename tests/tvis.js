// 訓練關卡畫面截圖：開頭背景環繞、第一幕遊戲中
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs');
const OUT = process.argv[2] || '/tmp/tvis'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [w, h, tag] of [[1280, 720, 'L'], [820, 1180, 'P']]) {
    const p = await b.newPage(); await p.setViewport({ width: w, height: h });
    const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.evaluateOnNewDocument(() => {
      let vt = 0, q = []; performance.now = () => vt;
      window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
      window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach((f) => { try { f(vt); } catch (e) { console.error(e && e.message); } }); } };
    });
    await p.goto('http://127.0.0.1:8767/v5/train.html', { waitUntil: 'load' });
    await p.evaluate(() => __pump(33, 60));
    await p.evaluate(() => { document.getElementById('title').hidden = true; }); await p.evaluate(() => __pump(33, 30));
    await p.screenshot({ path: `${OUT}/${tag}_title.jpg`, type: 'jpeg', quality: 85 }); await p.evaluate(() => { __CZ.CAM.cine = { pos: [70, 14, 60], look: [-40, 8, -60], speed: 50 }; __pump(33, 40); }); await p.screenshot({ path: `${OUT}/${tag}_vista.jpg`, type: 'jpeg', quality: 85 });
    await p.evaluate(() => { __CZ.startAct(1); document.getElementById('intro').hidden = true; __CZ.G.mode = 'play'; __CZ.G.paused = false; });
    await p.evaluate(() => __pump(33, 90));
    await p.screenshot({ path: `${OUT}/${tag}_play.jpg`, type: 'jpeg', quality: 85 });
    await p.evaluate(() => __pump(33, 300));
    await p.screenshot({ path: `${OUT}/${tag}_play2.jpg`, type: 'jpeg', quality: 85 });
    console.log(tag, 'errors:', errs.join(' | ') || 'none'); await p.close();
  }
  await b.close();
})();
