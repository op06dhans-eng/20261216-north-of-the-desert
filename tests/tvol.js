// 第一幕守環：抓準時機擊鼓齊射，統計往營地內側（背向自己面前）射的箭；截齊射畫面
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs');
const FILE = process.argv[2] || 'train.html', OUT = process.argv[3] || '/tmp/tvol'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.evaluateOnNewDocument(() => {
    let vt = 0, q = []; performance.now = () => vt; window.__VOL = { n: 0, back: 0 };
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
    window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach((f) => { try { f(vt); } catch (e) { console.error(e && e.message); } }); } };
  });
  await p.goto('http://127.0.0.1:8767/v5/' + FILE, { waitUntil: 'load' });
  await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { document.getElementById('title').hidden = true; __CZ.startAct(1); document.getElementById('intro').hidden = true; __CZ.G.mode = 'play'; __CZ.G.paused = false; });
  for (let i = 0; i < 6; i++) await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { __CZ.A1.cars.forEach(c => { c.x = c.tx; c.z = c.tz; c.ry = c.tr; c.linked = true; }); __CZ.ACT1.startHold(); });
  let shots = 0, vol = [];
  for (let i = 0; i < 900 && __CZ_ok(); i++) {
    await p.evaluate(() => __pump(33, 2));
    const c = await p.evaluate(() => __CZ.CUE.on && Math.abs(__CZ.CUE.t - __CZ.CUE.T) < 0.05);
    if (c) {
      const before = await p.evaluate(() => ({ ...window.__VOL }));
      await p.evaluate(() => __CZ.ACT1.drum());
      const after = await p.evaluate(() => ({ ...window.__VOL }));
      vol.push(`volley ${after.n - before.n} arrows, inward ${after.back - before.back}`);
      if (shots < 2) for (let k = 0; k < 4; k++) { await p.evaluate(() => __pump(33, 6)); await p.screenshot({ path: `${OUT}/v${shots}_${k}.jpg`, type: 'jpeg', quality: 80 }); }
      shots++;
    }
    if (shots >= 3) break;
  }
  function __CZ_ok() { return true; }
  console.log(vol.join('\n')); console.log('total', JSON.stringify(await p.evaluate(() => window.__VOL)), 'errors:', errs.join(' | ') || 'none'); await b.close();
})();
