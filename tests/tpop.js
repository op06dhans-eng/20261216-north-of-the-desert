const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const W = +process.argv[2], H = +process.argv[3], OUT = '/tmp/tpop'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, isMobile: true, hasTouch: true }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { let vt = 0, q = []; performance.now = () => vt; window.requestAnimationFrame = (f) => { q.push(f); return 1; }; window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach(f => f(vt)); } }; });
  await p.goto('http://127.0.0.1:8767/v5/train.html', { waitUntil: 'load' }); await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { document.getElementById('title').hidden = true; __CZ.startAct(1); document.getElementById('intro').hidden = true; __CZ.G.mode = 'play'; __CZ.G.paused = false; });
  await p.evaluate(() => __pump(33, 30));
  await p.evaluate(() => { __CZ.A1.cars.forEach(c => { c.x = c.tx; c.z = c.tz; c.ry = c.tr; c.linked = true; }); __CZ.ACT1.startHold(); });
  for (let i = 0; i < 400; i++) { await p.evaluate(() => __pump(33, 3)); if (await p.evaluate(() => __CZ.CUE.on && __CZ.CUE.T - __CZ.CUE.t > 1)) break; }
  await p.evaluate(() => __CZ.ACT1.drum()); await p.evaluate(() => __pump(33, 8));
  await p.screenshot({ path: `${OUT}/early_${W}x${H}.jpg`, type: 'jpeg', quality: 75 });
  const r = await p.evaluate(() => [...document.querySelectorAll('.pop')].filter(e => +getComputedStyle(e).opacity > 0).map(e => { const b = e.getBoundingClientRect(); return [e.textContent, Math.round(b.left), Math.round(b.right)]; }));
  await p.evaluate(() => __CZ.ACT1.startChase()); await p.evaluate(() => __pump(33, 20));
  await p.screenshot({ path: `${OUT}/chase_${W}x${H}.jpg`, type: 'jpeg', quality: 75 });
  const ov = await p.evaluate(() => { const g = document.getElementById('goal').getBoundingClientRect(), o = document.querySelector('#order .t').getBoundingClientRect(); return { goalBottom: Math.round(g.bottom), orderTop: Math.round(o.top), overlap: o.top < g.bottom && !document.getElementById('goal').hidden }; });
  console.log(W, H, 'pops', JSON.stringify(r), 'vw', W, '| order', JSON.stringify(ov), '| errors', errs.join(' | ') || 'none'); await b.close();
})();
