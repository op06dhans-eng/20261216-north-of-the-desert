// 老師主控：電腦代下雙方打完一局 → 重播最後一回合 → 回合看完出現「播放史實說明動畫」→ 播放、關掉後回到重播
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const W = +process.argv[2] || 1280, Hh = +process.argv[3] || 800;
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = []; const p = await b.newPage(); await p.setViewport({ width: W, height: Hh });
  p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
  await p.goto('http://127.0.0.1:8767/v5/index.html?role=ref&room=RV' + (Date.now() % 10000) + '&local=1', { waitUntil: 'load' }); await sleep(2500);
  const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
  const has = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map(e => e.innerText.trim()), sel);
  await click('button[data-a="master"]'); await sleep(800);
  await click('button[data-a="bot-blue"]'); await click('button[data-a="bot-red"]'); await sleep(1500);
  await click('button[data-a="start"]:not([disabled])'); await sleep(2500);
  for (let r = 0; r < 14; r++) {
    if (/已結束/.test(await p.evaluate(() => document.querySelector('#bar').innerText))) break;
    // 回合中途：重播不該出現史實按鈕
    if (r === 2) { await click('[data-review="1"]'); await sleep(800); console.log('mid-game review hist btns:', await has('[data-hist]')); await click('[data-rv="close"]'); await sleep(800); }
    await click('button[data-a="bot-blue"]'); await click('button[data-a="bot-red"]'); await sleep(800);
    await click('button[data-a="settle"]:not([disabled])'); await sleep(7000);
  }
  console.log('bar:', (await p.evaluate(() => document.querySelector('#bar').innerText)).replace(/\n/g, ' '));
  await sleep(3000);
  await click('[data-review="first"]'); await sleep(800);
  console.log('review at round 1, hist btns:', await has('[data-hist]'));
  for (let k = 0; k < 20; k++) await click('[data-rv="next"]:not([disabled])');
  await sleep(500); console.log('at last round before play:', await has('[data-hist]'));
  await click('[data-rv="play"]'); await sleep(1000); console.log('while playing:', await has('[data-hist]'));
  for (let k = 0; k < 60; k++) { await sleep(500); if (!(await has('[data-rv="skip"]')).length) break; }
  await sleep(500); console.log('after playing last round:', await has('[data-hist]'));
  await p.screenshot({ path: '/tmp/trvhist_' + W + '.jpg', type: 'jpeg', quality: 70 });
  await click('.recbar [data-hist], [data-hist]'); await sleep(4000);
  console.log('hist open:', await p.evaluate(() => document.body.classList.contains('hson')));
  await p.screenshot({ path: '/tmp/trvhist_' + W + '_hs.jpg', type: 'jpeg', quality: 70 });
  // 關掉動畫
  const closed = await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(b => /關閉/.test(b.innerText) && b.offsetParent); if (el) { el.click(); return el.innerText; } return null; });
  await sleep(3000); console.log('closed via', closed, '| hson', await p.evaluate(() => document.body.classList.contains('hson')), '| panel:', (await p.evaluate(() => document.querySelector('#panel').innerText)).slice(0, 60).replace(/\n/g, ' '));
  console.log('errors:', [...new Set(errs)].join(' | ') || 'none'); await b.close();
})();
