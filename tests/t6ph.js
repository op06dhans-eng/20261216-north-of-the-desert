// 對電腦打到結束：看戰後講評（車守騎攻卡、史實動畫按鈕），再從按鈕開史實動畫
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/v5shots';
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(1500);
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); document.querySelector('button[data-sendsetup="1"]').click(); }); await sleep(2500);
  for (let r = 1; r <= 14; r++) {
    await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); const d = [...document.querySelectorAll('button')].find(b => /擊鼓/.test(b.innerText)); if (d) d.click(); });
    await sleep(200);
    const ok = await p.evaluate(() => { const bt = document.querySelector('button[data-send="1"]'); if (!bt) return false; bt.click(); return true; });
    if (!ok) { await p.evaluate(() => { const s = [...document.querySelectorAll('button')].find(b => /略過/.test(b.innerText)); if (s) s.click(); }); await sleep(2000); }
    await sleep(2500);
    await p.evaluate(() => { const s = [...document.querySelectorAll('button')].find(b => /略過/.test(b.innerText)); if (s) s.click(); });
    await sleep(1500);
    if (await p.evaluate(() => !!document.querySelector('[data-hist]'))) { console.log('final at loop', r); break; }
  }
  const t = await p.evaluate(() => document.querySelector('#panel').innerText);
  const i = t.indexOf('史實說明動畫'); console.log(t.slice(0, 200).replace(/\n+/g, ' / ')); console.log('...', t.slice(i, i + 500).replace(/\n+/g, ' / '));
  await p.screenshot({ path: `${OUT}/f_final.png` });
  if (await p.evaluate(() => { const h = document.querySelector('[data-hist]'); if (h) h.click(); return !!h; })) { await sleep(4000); await p.keyboard.press('Escape'); await sleep(2500); console.log('after esc:', await p.evaluate(() => [document.body.className, document.querySelector('#panel').innerText.slice(0,80)].join(' || '))); await p.evaluate(() => { const b = document.querySelector('[data-review="first"]'); b && b.click(); }); await sleep(1500); await p.evaluate(() => { const b = [...document.querySelectorAll('[data-rv]')].find(b => b.dataset.rv === 'play'); b && b.click(); }); await sleep(800); await p.evaluate(() => document.querySelector('[data-rv="close"]').click()); await sleep(2500); console.log('after close:', await p.evaluate(() => document.querySelector('#panel').innerText.slice(0,80))); }
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
