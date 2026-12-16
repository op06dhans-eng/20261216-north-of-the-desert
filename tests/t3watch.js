// 三視窗整局：老師（電腦）＋藍軍（手機）＋紅軍（iPad），第 2、3、4 回合分別重新整理藍、紅、老師；打到結束；三邊開重播；老師重新開局
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/t3watch'; fs.mkdirSync(OUT, { recursive: true });
const ROOM = 'Z' + (Date.now() % 100000);
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const mk = async (q, vp) => { const p = await b.newPage(); await p.setViewport(vp); p.on('pageerror', e => errs.push(q.slice(0, 10) + ' PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(q.slice(0, 10) + ' ' + m.text().slice(0, 150)); }); await p.goto('http://127.0.0.1:8767/v5/index.html' + q, { waitUntil: 'load' }); return p; };
  const T = await mk(`?role=ref&room=${ROOM}&local=1`, { width: 1280, height: 800 }); await sleep(2500);
  const A = await mk(`?role=blue&room=${ROOM}&local=1`, { width: 390, height: 844, isMobile: true, hasTouch: true });
  const B = await mk(`?role=red&room=${ROOM}&local=1`, { width: 820, height: 1180, isMobile: true, hasTouch: true }); await sleep(3000);
  const W = await mk(`?role=watch&room=${ROOM}&local=1`, { width: 1180, height: 820, isMobile: true, hasTouch: true }); await sleep(2000);
  const click = (p, sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
  const clickTxt = (p, re) => p.evaluate((r) => { const el = [...document.querySelectorAll('button')].find(b => new RegExp(r).test(b.innerText) && b.getBoundingClientRect().width > 0); if (!el) return false; el.click(); return true; }, re);
  const txt = (p, sel = '#panel') => p.evaluate((s) => (document.querySelector(s) || {}).innerText || '', sel);
  const tq = await T.evaluate(() => !!document.querySelector('.qr svg') && [...document.querySelectorAll('.qr a')].map(a => a.href.replace(/room=\w+/, 'room=X')).join(' ; '));
  console.log('teacher QR:', tq);
  console.log('watch details:', await T.evaluate(() => { const d = [...document.querySelectorAll('details')].find(x => /看戰況/.test(x.innerText)); return d ? d.open + ' ' + d.querySelector('a').href.replace(/room=\w+/, 'room=X') : 'none'; }));
  await T.evaluate(() => { const d = [...document.querySelectorAll('details')].find(x => /看戰況/.test(x.innerText)); d.open = true; d.scrollIntoView(); }); await sleep(300); await T.screenshot({ path: `${OUT}/t_entry.jpg`, type: 'jpeg', quality: 70 });
  const wt = async () => ((await txt(W, '#bar')) + ' // ' + (await txt(W))).replace(/\n+/g, ' / ').slice(0, 200);
  console.log('watch before setup:', await wt());
  await click(T, 'button[data-a="master"]'); await sleep(1500);
  for (const p of [A, B]) { for (let k = 0; k < 4; k++) { await click(p, '#modal:not([hidden]) [data-close]'); await click(p, '#modal:not([hidden]) button'); await sleep(300); } console.log('sendsetup', await click(p, 'button[data-sendsetup="1"]')); await sleep(800); console.log('  ->', (await txt(p)).slice(0, 80).replace(/\n+/g, ' / ')); }
  await sleep(2500); console.log('watch setup:', await wt()); console.log('teacher before start:', (await txt(T)).slice(0, 120).replace(/\n+/g, ' / ')); for (let k = 0; k < 30 && !/紅軍　✓/.test(await txt(T)) ; k++) await sleep(1000); console.log('start', await click(T, 'button[data-a="start"]:not([disabled])')); await sleep(3000);
  let over = false, r = 0;
  while (!over && r < 14) {
    r++;
    if (r === 2) { await A.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(3000); console.log('blue reloaded:', (await txt(A, '#bar')).replace(/\n/g, ' ').slice(0, 60)); }
    if (r === 3) { await B.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(3000); console.log('red reloaded:', (await txt(B, '#bar')).replace(/\n/g, ' ').slice(0, 60)); }
    if (r === 4) { await T.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(3000); await click(T, 'button[data-a="master"]'); await sleep(1200); console.log('teacher reloaded:', (await txt(T, '#bar')).replace(/\n/g, ' ').slice(0, 60)); }
    for (const p of [A, B]) { await click(p, '#modal button'); await clickTxt(p, r % 3 ? '^擊鼓' : '^鳴金'); await sleep(200); await click(p, 'button[data-send="1"]'); }
    await sleep(1200); if (r <= 2) console.log('  watch ords:', await wt());
    if (r === 3) { await W.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(3000); console.log('  watch reloaded:', await wt()); }
    let st = false; for (let k = 0; k < 20 && !st; k++) { st = await click(T, 'button[data-a="settle"]:not([disabled])'); if (!st) await sleep(1000); }
    await sleep(9000);
    const tb = await txt(T, '#bar'); over = /已結束/.test(tb);
    console.log('round', r, 'settle', st, '|', tb.replace(/\n/g, ' ').slice(0, 70), '| blue', (await txt(A, '#bar')).replace(/\n/g, ' ').slice(0, 30), '| red', (await txt(B, '#bar')).replace(/\n/g, ' ').slice(0, 30));
    console.log('  watch:', await wt());
    if (r === 2) await W.screenshot({ path: `${OUT}/w_r2.jpg`, type: 'jpeg', quality: 70 });
    if (r === 5) for (const [n, p] of [['t', T], ['a', A], ['b', B], ['w', W]]) await p.screenshot({ path: `${OUT}/${n}_r5.jpg`, type: 'jpeg', quality: 70 });
  }
  await sleep(3000);
  for (const [n, p] of [['t', T], ['a', A], ['b', B], ['w', W]]) { await p.screenshot({ path: `${OUT}/${n}_end.jpg`, type: 'jpeg', quality: 70 }); console.log(n, 'final:', (await txt(p)).slice(0, 120).replace(/\n+/g, ' / '), '| hist btn', await p.evaluate(() => !!document.querySelector('[data-hist]'))); }
  // 三邊各開重播、按下一回合、播放，再關掉
  for (const p of [T, A, B, W]) { await click(p, '[data-review="first"]'); await sleep(800); await click(p, '[data-rv="next"]'); await click(p, '[data-rv="play"]'); await sleep(1500); await click(p, '[data-rv="close"]'); await sleep(1500); }
  console.log('after replay close:', [(await txt(T)).slice(0, 20), (await txt(A)).slice(0, 20), (await txt(B)).slice(0, 20), (await txt(W)).slice(0, 20)].join(' | ').replace(/\n/g, ' '));
  // 藍軍開史實動畫，老師重新開局：藍軍的動畫要自動關掉、回布陣
  await click(A, '[data-hist]'); await sleep(3000);
  await click(T, 'button[data-a="reset"]'); await sleep(5000); console.log('watch after reset:', await wt());
  console.log('after reset: blue hson', await A.evaluate(() => document.body.classList.contains('hson')), '| blue panel', (await txt(A)).slice(0, 40).replace(/\n/g, ' '), '| red panel', (await txt(B)).slice(0, 40).replace(/\n/g, ' '));
  console.log('errors:', [...new Set(errs)].join(' | ') || 'none'); await b.close();
})();
