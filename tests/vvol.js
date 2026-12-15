// 齊射短片：高處鏡頭，擊鼓前 1 秒到後 3 秒
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs');
const FILE = process.argv[2], OUT = process.argv[3]; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  await p.evaluateOnNewDocument(() => {
    let vt = 0, q = []; performance.now = () => vt;
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
    window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach((f) => { try { f(vt); } catch (e) { console.error(e && e.message); } }); } };
  });
  await p.goto('http://127.0.0.1:8767/v5/' + FILE, { waitUntil: 'load' });
  await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { document.getElementById('title').hidden = true; __CZ.startAct(1); document.getElementById('intro').hidden = true; __CZ.G.mode = 'play'; __CZ.G.paused = false; });
  for (let i = 0; i < 6; i++) await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { __CZ.A1.cars.forEach(c => { c.x = c.tx; c.z = c.tz; c.ry = c.tr; c.linked = true; }); __CZ.ACT1.startHold(); });
  let f = 0; const shot = () => p.screenshot({ path: `${OUT}/f${String(f++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 82 });
  for (let i = 0; i < 2000; i++) { await p.evaluate(() => __pump(33, 2)); if (await p.evaluate(() => __CZ.CUE.on && __CZ.CUE.T - __CZ.CUE.t < 1.0)) break; }
  await p.evaluate(() => { const L = __CZ.G.foes.filter(u => u.alive && u.st === 'charge'); const x = L.reduce((s, u) => s + u.x, 0) / (L.length || 1), z = L.reduce((s, u) => s + u.z, 0) / (L.length || 1); const d = Math.hypot(x, z) || 1; __CZ.CAM.cine = { pos: [-x / d * 16 + z / d * 14, 26, -z / d * 16 - x / d * 14], look: [x / d * 12, 0, z / d * 12], speed: 9 }; });
  for (let i = 0; i < 100; i++) { await p.evaluate(() => __pump(1000 / 24)); await shot(); if (await p.evaluate(() => __CZ.CUE.on && Math.abs(__CZ.CUE.t - __CZ.CUE.T) < 0.03)) { await p.evaluate(() => __CZ.ACT1.drum()); break; } }
  for (let i = 0; i < 72; i++) { await p.evaluate(() => __pump(1000 / 24)); await shot(); }
  console.log('frames', f); await b.close();
})();
