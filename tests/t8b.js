// 大風：單人當藍軍，全軍固守（兵車結營），一回合一回合送出，抓到「風勢漸起」與「大風」時截圖，看戰報
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/v5storm'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:8767/v5/stormtest.html?local=1', { waitUntil: 'load' }); await sleep(2000);
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(2000);
  await p.evaluate(() => document.querySelector('button[data-sendsetup="1"]').click()); await sleep(3000);
  for (let r = 1; r <= 12; r++) {
    await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); });
    const bar = await p.evaluate(() => (document.querySelector('#bar') || {}).innerText || '');
    const storm = await p.evaluate(() => document.body.classList.contains('cstorm'));
    console.log('round', r, storm ? 'STORM' : '', bar.replace(/\n/g, ' ').slice(0, 120));
    if (/風/.test(bar)) await p.screenshot({ path: `${OUT}/r${r}.jpg`, type: 'jpeg', quality: 75 });
    const ok = await p.evaluate(() => { const bt = document.querySelector('button[data-send="1"]'); if (!bt) return false; bt.click(); return true; });
    if (!ok) { console.log('no send at', r); break; }
    await sleep(6500);
    const rep = await p.evaluate(() => [...document.querySelectorAll('.card h3')].map(h => h.innerText + ' ' + (h.nextElementSibling ? h.nextElementSibling.innerText.slice(0, 80) : '')).join(' || ').slice(0, 300));
    if (/大風/.test(rep)) console.log('  report:', rep.replace(/\n/g, ' '));
  }
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
