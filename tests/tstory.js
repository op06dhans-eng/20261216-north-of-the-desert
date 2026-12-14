const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.PUPPETEER || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 700 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`file://${__dirname}/../index.html?solo=han&low=1`, { waitUntil: 'load' });
  await p.waitForFunction('window.SCENE_READY', { timeout: 180000 });
  await p.waitForSelector('#tx', { timeout: 20000 }); await p.click('#tx'); await sleep(300);
  await p.evaluate(() => { const cap = document.getElementById('cap'); window.__capfn = t => { cap.innerHTML = t || ''; cap.style.display = t ? 'block' : 'none'; }; CSStory3.open({ S: window.__S, caption: window.__capfn, after: () => { } }); });
  await sleep(1500); await p.screenshot({ path: '/tmp/st_0.png' });
  for (let i = 1; i < 10; i++) { await p.evaluate(() => document.querySelector('#storybar [data-s="1"]').click()); await sleep(i === 4 || i === 5 ? 7000 : 5500); await p.screenshot({ path: `/tmp/st_${i}.png` }); }
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none');
  await b.close();
})();
