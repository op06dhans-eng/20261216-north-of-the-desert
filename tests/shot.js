const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
(async () => {
  const [url, W, Hh, out, wait] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: +W, height: +Hh, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction('window.SCENE_READY', { timeout: 120000 }).catch(e => errs.push('timeout'));
  await new Promise(r => setTimeout(r, +(wait || 1500)));
  await p.screenshot({ path: out });
  console.log(errs.slice(0, 5).join(' | ') || 'ok'); await b.close();
})();
