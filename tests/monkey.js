// 出塞亂點壓力測試：node monkey.js <ph|ipadP|ipadL|pc> <blue|red> <seed> [file]
// 單人對電腦，亂按面板上的按鈕、點部隊與地圖、拖曳旋轉、滾輪與工具列縮放，一路打到結束；再亂按重播、開史實動畫拖進度條
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const DEV = process.argv[2] || 'pc', SIDE = process.argv[3] || 'blue', SEED = +(process.argv[4] || 1), FILE = process.argv[5] || 'index.html';
const VP = { ph: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, ipadP: { width: 820, height: 1180, isMobile: true, hasTouch: true }, ipadL: { width: 1180, height: 820, isMobile: true, hasTouch: true }, pc: { width: 1366, height: 768 } }[DEV];
const OUT = `/tmp/monkey/${DEV}_${SIDE}_${SEED}`; fs.mkdirSync(OUT, { recursive: true });
let s = SEED * 7919 + 13; const R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 1800000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport(VP);
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:8767/v5/' + FILE + '?local=1', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate((sd) => document.querySelector(`button[data-solo="${sd}"]`).click(), SIDE); await sleep(1500);
  const clickables = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden' && !e.disabled; };
    return [...document.querySelectorAll('#panel button, #bar button, #modal:not([hidden]) button, #tool button, #panel [data-sel], #panel summary, #hsctl button')].filter(vis)
      .filter(e => !e.dataset.home && !e.dataset.new && !e.dataset.join && !e.dataset.train).map((e, i) => { e.setAttribute('data-mk', i); const r = e.getBoundingClientRect(); return { i, t: (e.innerText || e.getAttribute('aria-label') || '').slice(0, 14).replace(/\n/g, ' '), send: !!(e.dataset.send || e.dataset.sendsetup), x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  });
  const canvasBox = () => p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find(c => c.getBoundingClientRect().width > 100); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const scrollPanel = () => p.evaluate((f) => { const pn = document.querySelector('#panel'); if (pn) pn.scrollTop = f * pn.scrollHeight; window.scrollTo(0, f * document.body.scrollHeight); }, R());
  let steps = 0, sends = 0, gestures = 0, lastRound = '', sameRound = 0, done = false, shots = 0;
  const roundTxt = () => p.evaluate(() => (document.querySelector('#bar') || {}).innerText || '');
  while (steps < 700 && !done) {
    steps++;
    const r = R();
    try {
      if (r < 0.18) { // 畫面手勢
        const cb = await canvasBox(); if (cb) { gestures++;
          const x = cb.x + cb.w * (0.15 + 0.7 * R()), y = cb.y + cb.h * (0.15 + 0.7 * R()), g = R();
          if (g < 0.35) { await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(x + k * (R() * 40 - 20), y + k * (R() * 30 - 15)); await p.mouse.up(); }
          else if (g < 0.6) { await p.mouse.move(x, y); await p.mouse.wheel({ deltaY: R() < 0.5 ? -400 : 400 }); }
          else await p.mouse.click(x, y); // 點地圖或部隊
        }
      } else {
        const L = await clickables(); if (!L.length) { await sleep(400); continue; }
        let c = L.find(e => e.send && R() < 0.22) || L[(R() * L.length) | 0];
        if (c.send) sends++;
        await p.evaluate((i) => { const e = document.querySelector(`[data-mk="${i}"]`); if (e) e.click(); }, c.i);
        if (R() < 0.1) await scrollPanel();
      }
    } catch (e) { errs.push('DRV ' + e.message.slice(0, 120)); }
    await sleep(c_sleep());
    if (steps % 15 === 0) {
      const t = await roundTxt();
      if (t === lastRound) sameRound++; else { sameRound = 0; lastRound = t; }
      if (shots < 6 && steps % 60 === 0) await p.screenshot({ path: `${OUT}/s${shots++}.jpg`, type: 'jpeg', quality: 70 });
    }
    done = await p.evaluate(() => !!document.querySelector('[data-hist]') && /已結束/.test((document.querySelector('#bar') || {}).innerText || ''));
  }
  function c_sleep() { return 120 + R() * 300; }
  const endBar = await roundTxt();
  await p.screenshot({ path: `${OUT}/end.jpg`, type: 'jpeg', quality: 70 });
  // 戰後：亂按重播 40 下
  let rv = 0;
  if (done) {
    await p.evaluate(() => { const b = document.querySelector('[data-review="first"]'); b && b.click(); }); await sleep(800);
    for (let k = 0; k < 40; k++) { const L = await clickables(); const c = L[(R() * L.length) | 0]; if (c && !/史實說明/.test(c.t)) { await p.evaluate((i) => { const e = document.querySelector(`[data-mk="${i}"]`); if (e) e.click(); }, c.i); rv++; } await sleep(250 + R() * 400); }
    await p.evaluate(() => { const c = document.querySelector('[data-rv="close"]'); c && c.click(); }); await sleep(800);
    // 史實動畫：開、拖進度條、暫停、下一段、關
    const ok = await p.evaluate(() => { const h = document.querySelector('[data-hist]'); h && h.click(); return !!h; }); await sleep(3000);
    if (ok) {
      for (let k = 0; k < 8; k++) {
        const bx = await p.evaluate(() => { const s = document.querySelector('#hsseek'); if (!s) return null; const r = s.getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, w: r.width }; });
        if (bx) await p.mouse.click(bx.x + bx.w * R(), bx.y);
        await sleep(1200);
        if (k === 4) await p.screenshot({ path: `${OUT}/hist.jpg`, type: 'jpeg', quality: 70 });
      }
      await p.keyboard.press('Escape'); await sleep(1500);
    }
  }
  const after = await p.evaluate(() => ({ hson: document.body.classList.contains('hson'), panel: (document.querySelector('#panel') || {}).innerText.slice(0, 60).replace(/\n/g, ' ') }));
  console.log(DEV, SIDE, SEED, `steps ${steps} sends ${sends} gestures ${gestures} done ${done} stuckChecks ${sameRound} | ${endBar.replace(/\n/g, ' ').slice(0, 80)} | replay clicks ${rv} | after ${JSON.stringify(after)}`);
  console.log('errors:', [...new Set(errs)].join(' | ') || 'none'); await b.close();
})();
