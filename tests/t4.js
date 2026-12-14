const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 760 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///tmp/single.html?solo=xn', { waitUntil: 'load' });
  await p.waitForFunction('window.SCENE_READY', { timeout: 60000 }).catch(() => errs.push('timeout'));
  await sleep(500); console.log('solo:', (await p.evaluate(() => document.querySelector('#panel').innerText)).slice(0, 40));
  // 老師頁（file://，Firebase 連不到時看條碼網址）
  await p.goto('file:///tmp/single.html?role=ref&room=ABCD&local=1', { waitUntil: 'load' }); await sleep(2500);
  console.log('ref links:', await p.evaluate(() => [...document.querySelectorAll('.qr a')].map(a => a.href).join(' | ')));
  console.log(errs.join('\n') || 'ok'); await b.close();
})();
