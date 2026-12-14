// 課堂流程測試：老師 + 甲隊 + 乙隊三個視窗（local=1，同一個瀏覽器，http 伺服器）
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const T0 = Date.now(); const L = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.PUPPETEER || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (q, W, H) => { const p = await b.newPage(); await p.setViewport({ width: Math.round(W * .7), height: Math.round(H * .7) }); p.on('pageerror', e => errs.push(q + ': ' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errs.push(q + ': ' + m.text()); }); await p.goto(`http://localhost:8766/index.html?${q}&local=1&low=1`, { waitUntil: 'load' }); await p.waitForFunction('window.SCENE_READY', { timeout: 300000 }); if (!/role=ref/.test(q)) await p.evaluate(() => window.__S && window.__S.pause(true)); p.__shot = async (path) => { await p.evaluate(() => window.__S && window.__S.pause(false)); await sleep(1500); await p.screenshot({ path }); await p.evaluate(() => window.__S && window.__S.pause(true)); }; return p; };
  const room = 'T' + Math.floor(Math.random() * 900 + 100);
  L('open ref'); const ref = await open(`role=ref&room=${room}`, 1366, 800); await sleep(1500);
  L('ref ok'); const A = await open(`role=A&room=${room}`, 390, 844), B = await open(`role=B&room=${room}`, 820, 1180); await sleep(1500);
  L('A B ok'); for (const p of [A, B]) { await p.waitForSelector('#tx', { timeout: 20000 }); await p.click('#tx'); }
  L('tutorial skipped'); await sleep(500); await A.__shot('/tmp/c3_A_r1.png'); L('shot A r1'); await ref.screenshot({ path: '/tmp/c3_ref1.png' });
  const click = async (p, sel) => { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); }, sel); await sleep(80); };
  for (let t = 1; t <= 9; t++) { L('turn', t);
    for (const p of [A, B]) {
      const can = await p.evaluate(() => !!document.querySelector('#send')); if (!can) continue;
      // 用介面下令：第一支部隊點「前進」再點一個可到的格子（透過 tap 處理函式），其餘用 bot
      await p.evaluate(() => { const side = __T.v.side; const bot = side === 'han' ? CSB3.makeHan('縱隊側翼警戒', 5) : CSB3.makeXn('兩翼包抄', 5); const o = bot.order(__T.v); for (const id in o) __T.setOrder(id, o[id]); });
      await p.evaluate(() => { const s = document.querySelector('[data-s]'); if (s) s.click(); }); await sleep(150);
      if (t === 2) await p.__shot(`/tmp/c3_${p === A ? 'A' : 'B'}_order.png`);
      await p.evaluate(() => { const k = document.querySelector('[data-k="hold"]'); if (k) k.click(); }); await sleep(100);
      await click(p, '#send'); L('sent', p === A ? 'A' : 'B');
    }
    await ref.waitForFunction(t => !/第 \d+ 回合/.test(document.querySelector('#tturn').textContent) || +document.querySelector('#tturn').textContent.match(/第 (\d+)／/)[1] > t, { timeout: 60000 }, t).catch(() => console.log('ref did not advance after', t));
    await sleep(9000);
    if (t === 3) { await ref.screenshot({ path: '/tmp/c3_ref3.png' }); await A.__shot('/tmp/c3_A3.png'); await B.__shot('/tmp/c3_B3.png'); }
    const ph = await ref.evaluate(() => document.querySelector('#tturn').textContent); console.log('after', t, ph);
    if (ph.includes('結束')) break;
  }
  await sleep(3000); await ref.screenshot({ path: '/tmp/c3_ref_end.png' }); await A.__shot('/tmp/c3_A_end.png');
  console.log(await ref.evaluate(() => document.querySelector('#panel').innerText.slice(0, 500)));
  // 重播一回合
  await click(ref, '[data-a="replay"]'); await sleep(8000); await ref.screenshot({ path: '/tmp/c3_ref_replay.png' });
  await click(ref, '#rx');
  // 第二局
  ref.on('dialog', d => d.accept());
  await click(ref, '[data-a="next"]'); await sleep(3000);
  await A.__shot('/tmp/c3_A_r2.png');
  console.log('A r2:', await A.evaluate(() => document.querySelector('#top .side').textContent + ' | ' + document.querySelector('#panel').innerText.slice(0, 80)));
  console.log('ERRS', errs.slice(0, 10).join('\n') || 'none');
  await b.close();
})();
