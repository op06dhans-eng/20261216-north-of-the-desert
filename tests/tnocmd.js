const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = []; const p = await b.newPage(); await p.setViewport({ width: 1200, height: 800 }); p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('cs-ailv', 'std'); } catch (e) {} });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500);
  const home = await p.evaluate(() => document.querySelector('#panel').innerText);
  console.log('home has 強度:', /強度/.test(home), '| data-lvl:', await p.evaluate(() => document.querySelectorAll('[data-lvl]').length));
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(1500);
  await p.evaluate(() => { const m = document.querySelector('#modal:not([hidden]) [data-close]'); m && m.click(); });
  console.log('solo data-cmd buttons:', await p.evaluate(() => document.querySelectorAll('[data-cmd]').length), '| card:', (await p.evaluate(() => document.querySelector('#panel').innerText)).match(/指揮方式：\S+/)?.[0]);
  const T = await b.newPage(); await T.setViewport({ width: 1200, height: 800 }); T.on('pageerror', e => errs.push('T ' + e.message));
  await T.goto('http://127.0.0.1:8767/v5/index.html?role=ref&room=QQ1&local=1', { waitUntil: 'load' }); await sleep(2500);
  await T.evaluate(() => document.querySelector('button[data-a="master"]').click()); await sleep(1500);
  const tp = await T.evaluate(() => document.querySelector('#panel').innerText);
  console.log('teacher cmd buttons:', await T.evaluate(() => document.querySelectorAll('[data-a^="cmd-"]').length), '| mentions 金鼓一旗:', /金鼓一旗/.test(tp), '| 開戰 present:', /開戰/.test(tp));
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
