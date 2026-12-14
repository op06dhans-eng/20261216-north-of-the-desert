const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const [W, H, out] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: +W, height: +H });
  const errs = []; p.on('pageerror', e => errs.push(e.stack));
  await p.goto('http://localhost:8765/index.html?solo=han', { waitUntil: 'load' });
  await p.waitForFunction('window.SCENE_READY', { timeout: 60000 });
  await p.evaluate(() => CSStory.open({ S: window.__S, caption: t => { const c = document.querySelector('#cap'); c.innerHTML = t; c.style.display = t ? 'block' : 'none'; } }));
  await sleep(800);
  for (let i = 0; i < 11; i++) {
    if ([0, 3, 4, 6, 10].includes(i)) await p.screenshot({ path: `${out}_${i}.png` });
    await p.evaluate(() => document.querySelector('#storybar [data-s="1"]').click()); await sleep(5500);
  }
  console.log(errs.join('\n') || 'ok'); await b.close();
})();
