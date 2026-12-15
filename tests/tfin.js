// 單人打到結束：史實對照圖、打法對照、討論題；重播走到大風回合看有沒有颳風；老師掃碼頁的訓練條碼
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/tfin'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 800 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  // 老師掃碼頁
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1&role=ref', { waitUntil: 'load' }); await sleep(2500);
  console.log('teacher:', (await p.evaluate(() => document.querySelector('#panel').innerText)).replace(/\n+/g, ' / ').slice(0, 600));
  await p.screenshot({ path: `${OUT}/teacher.jpg`, type: 'jpeg', fullPage: true });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(1500);
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); document.querySelector('button[data-sendsetup="1"]').click(); }); await sleep(2500);
  for (let r = 1; r <= 14; r++) {
    await p.evaluate((r) => { const m = document.querySelector('#modal button'); if (m) m.click(); const d = [...document.querySelectorAll('button')].find(b => (r % 3 ? /擊鼓/ : /鳴金/).test(b.innerText)); if (d) d.click(); }, r);
    await sleep(200);
    await p.evaluate(() => { const bt = document.querySelector('button[data-send="1"]'); if (bt) bt.click(); });
    await sleep(2500);
    await p.evaluate(() => { const s = [...document.querySelectorAll('button')].find(b => /略過/.test(b.innerText)); if (s) s.click(); });
    await sleep(1500);
    if (await p.evaluate(() => !!document.querySelector('[data-hist]'))) { console.log('final at', r); break; }
  }
  const t = await p.evaluate(() => document.querySelector('#panel').innerText);
  for (const k of ['史實對照', '你們的打法像', '討論']) { const i = t.indexOf(k); console.log('>>', t.slice(i, i + 420).replace(/\n+/g, ' / ')); }
  const el = await p.$('#panel .card h3'); 
  await p.evaluate(() => { const h = [...document.querySelectorAll('#panel h3')].find(h => /史實對照/.test(h.innerText)); if (h) h.parentElement.scrollIntoView(); });
  const card = await p.evaluateHandle(() => [...document.querySelectorAll('#panel h3')].find(h => /史實對照/.test(h.innerText)).parentElement);
  await card.screenshot({ path: `${OUT}/histcard.png` });
  // 重播：一回合一回合往後，記每一回合 cstorm
  await p.evaluate(() => document.querySelector('[data-review="first"]').click()); await sleep(800);
  const seq = [];
  for (let k = 0; k < 14; k++) {
    await p.evaluate(() => { const s = document.querySelector('[data-rv="skip"]'); if (s) s.click(); }); await sleep(400);
    const st = await p.evaluate(() => ({ h: (document.querySelector('#panel h2') || {}).innerText, txt: document.querySelector('#panel').innerText.match(/第 (\d+) 回合/)?.[1], c: document.body.classList.contains('cstorm') }));
    seq.push(`${st.txt}:${st.c ? 'S' : '-'}`);
    if (k === 4) await p.screenshot({ path: `${OUT}/replay4.jpg`, type: 'jpeg' });
    const nx = await p.evaluate(() => { const n = document.querySelector('[data-rv="next"]'); if (!n || n.disabled) return false; n.click(); return true; }); await sleep(600);
    if (!nx) break;
  }
  console.log('replay rounds:', seq.join(' '));
  await p.evaluate(() => { const c = document.querySelector('[data-rv="close"]'); if (c) c.click(); }); await sleep(800);
  console.log('after close cstorm:', await p.evaluate(() => document.body.classList.contains('cstorm')));
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
