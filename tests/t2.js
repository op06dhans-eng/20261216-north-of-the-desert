// 課堂流程測試：老師 + 甲隊 + 乙隊三個視窗（local=1，同一個瀏覽器）
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (q, W, H) => { const p = await b.newPage(); await p.setViewport({ width: W, height: H }); p.on('pageerror', e => errs.push(q + ': ' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errs.push(q + ': ' + m.text()); }); await p.goto(`http://localhost:8765/index.html?${q}&local=1`, { waitUntil: 'load' }); await p.waitForFunction('window.SCENE_READY', { timeout: 60000 }); return p; };
  const room = 'T' + Math.floor(Math.random() * 900 + 100);
  const ref = await open(`role=ref&room=${room}`, 1366, 800); await sleep(1500);
  const A = await open(`role=A&room=${room}`, 390, 844), B = await open(`role=B&room=${room}`, 820, 1180); await sleep(1500);
  const click = async (p, sel) => { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); }, sel); await sleep(80); };
  for (const [t, n] of [['cart', 2], ['blade', 3], ['guide', 1]]) for (let i = 0; i < n; i++) await click(A, `[data-r="gw"][data-t="${t}"][data-d="1"]`);
  for (const [t, n] of [['blade', 1], ['ride', 1], ['guide', 1]]) for (let i = 0; i < n; i++) await click(A, `[data-r="ge"][data-t="${t}"][data-d="1"]`);
  await A.screenshot({ path: '/tmp/c_A_setup.png' });
  await click(A, '#send');
  for (const [nd, n] of [['nc', 8], ['ty', 4]]) for (let i = 0; i < n; i++) await click(B, `[data-n="${nd}"][data-d="1"]`);
  for (const h of ['nw', 'lj']) await B.evaluate(h => { const e = document.querySelector(`[data-h="${h}"]`); e.checked = true; e.dispatchEvent(new Event('change')); }, h);
  await click(B, '#send'); await sleep(2000);
  await ref.screenshot({ path: '/tmp/c_ref1.png' });
  for (let t = 1; t <= (+process.env.TURNS || 8); t++) {
    for (const p of [A, B]) {
      const can = await p.evaluate(() => !!document.querySelector('#send')); if (!can) continue;
      const n = await p.evaluate(() => document.querySelectorAll('[data-s]').length);
      for (let k = 0; k < n; k++) { await p.evaluate(k => { const s = document.querySelectorAll('[data-s]')[k]; if (s) s.click(); }, k); await sleep(100); await p.evaluate(() => { const d = [...document.querySelectorAll('[data-go]')]; const pick = d.find(x => /北|城寨|大漠/.test(x.textContent) && !/塞口/.test(x.textContent)) || d[0]; if (pick) pick.click(); }); await sleep(100); }
      if (t === 2) await p.screenshot({ path: `/tmp/c_${p === A ? 'A' : 'B'}_order.png` });
      await click(p, '#send');
    }
    await sleep(12000);
    if (t === 3) { await ref.screenshot({ path: '/tmp/c_ref3.png' }); await A.screenshot({ path: '/tmp/c_A3.png' }); await B.screenshot({ path: '/tmp/c_B3.png' }); }
    const ph = await ref.evaluate(() => document.querySelector('#tturn').textContent); console.log('after', t, ph);
    if (ph.includes('結束')) break;
  }
  await ref.screenshot({ path: '/tmp/c_ref_end.png' });
  console.log(await ref.evaluate(() => document.querySelector('#panel').innerText.slice(0, 600)));
  // 第二局
  ref.on('dialog', d => d.accept());
  await click(ref, '[data-a="next"]'); await sleep(3000);
  await A.screenshot({ path: '/tmp/c_A_r2.png' });
  console.log('A r2:', await A.evaluate(() => document.querySelector('#panel').innerText.slice(0, 80)));
  console.log('ERRS', errs.slice(0, 10).join('\n') || 'none');
  await b.close();
})();
