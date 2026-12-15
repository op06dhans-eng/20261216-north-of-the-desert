// 訓練第一幕整段：結環（亂走＋補齊）→ 守環（隨機早按／準時擊鼓）→ 放騎（隨機時機）→ 追擊 → 結算；亂按鍵盤與畫面按鈕
// node ttfull.js W H seed
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs');
const W = +process.argv[2] || 1280, Hh = +process.argv[3] || 720, SEED = +(process.argv[4] || 1); const OUT = `/tmp/ttfull/${W}x${Hh}_${SEED}`; fs.mkdirSync(OUT, { recursive: true });
let s = SEED * 7919 + 7; const R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 1800000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: W, height: Hh, hasTouch: W < 900 || Hh < 500, isMobile: W < 900 || Hh < 500 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await p.evaluateOnNewDocument(() => {
    let vt = 0, q = []; performance.now = () => vt;
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
    const st = window.setTimeout.bind(window); let tq = [];
    window.setTimeout = (f, ms, ...a) => { const id = Math.random(); tq.push({ at: vt + (ms || 0), f, a, id }); return id; };
    window.clearTimeout = (id) => { tq = tq.filter(x => x.id !== id); };
    window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const due = tq.filter(x => x.at <= vt); tq = tq.filter(x => x.at > vt); due.forEach(x => { try { x.f(...x.a); } catch (e) { console.error('TO ' + (e && e.message)); } }); const c = q; q = []; c.forEach((f) => { try { f(vt); } catch (e) { console.error(e && e.message); } }); } };
  });
  await p.goto('http://127.0.0.1:8767/v5/train.html', { waitUntil: 'load' });
  await p.evaluate(() => __pump(33, 30));
  // 從標題頁按第一幕，再關掉說明
  await p.evaluate(() => { const a = document.querySelector('[data-act="1"]'); a && a.click(); }); await p.evaluate(() => __pump(33, 30));
  const clickVisible = () => p.evaluate((r) => { const L = [...document.querySelectorAll('#intro:not([hidden]) button, #intro:not([hidden]) .cta, #choice:not([hidden]) button, #card:not([hidden]) button')].filter(e => e.getBoundingClientRect().width > 0); if (!L.length) return null; const e = L[Math.floor(r * L.length)]; const t = e.innerText.slice(0, 20); if (/回到出塞|回出塞/.test(t)) return 'skip:' + t; e.click(); return t; }, R());
  for (let k = 0; k < 4; k++) { const c = await clickVisible(); await p.evaluate(() => __pump(33, 20)); if (!c) break; }
  const ph = () => p.evaluate(() => __CZ.G.ph);
  const keys = ['w', 'a', 's', 'd', 'j', 'k', ' ', 'l'];
  const log = []; let shot = 0, lastPh = '', pressed = 0, rel = null;
  const relAt = R() * 22; // 放騎時機（秒）
  for (let i = 0; i < 9000; i++) {
    const cur = await ph();
    if (cur !== lastPh) { log.push(cur + '@' + i); lastPh = cur; await p.screenshot({ path: `${OUT}/${shot++}_${cur}.jpg`, type: 'jpeg', quality: 70 }); }
    if (cur === 'link' && i > 150) await p.evaluate(() => { __CZ.A1.cars.forEach(c => { c.x = c.tx; c.z = c.tz; c.ry = c.tr; c.linked = true; }); });
    if (cur === 'link' && i > 160 && await ph() === 'link') await p.evaluate(() => __CZ.ACT1.startHold());
    if (cur === 'hold') { const c = await p.evaluate(() => __CZ.CUE.on ? __CZ.CUE.T - __CZ.CUE.t : null); if (c != null && c < (R() < 0.75 ? 0.04 : 0.6) && c > -0.05) { await p.evaluate(() => __CZ.ACT1.drum()); pressed++; } }
    if (cur === 'chase' && !rel) { const t = await p.evaluate(() => __CZ.G.t); if (t > relAt) { rel = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /放騎/.test(b.innerText) && b.getBoundingClientRect().width > 0); if (b) { b.click(); return 'btn'; } __CZ.ACT1.release(); return 'api'; }); } }
    if (cur === 'end' || cur === 'fail') { await p.evaluate(() => __pump(33, 60)); break; }
    if (R() < 0.08) { const k = keys[(R() * keys.length) | 0]; await p.keyboard.down(k); await p.evaluate(() => __pump(33, 6)); await p.keyboard.up(k); }
    if (R() < 0.02) await clickVisible();
    await p.evaluate(() => __pump(33, 3));
  }
  const fin = await p.evaluate(() => ({ ph: __CZ.G.ph, st: __CZ.A1.st, card: (document.querySelector('#card:not([hidden])') || {}).innerText }));
  await p.screenshot({ path: `${OUT}/end.jpg`, type: 'jpeg', quality: 70 });
  console.log(W, Hh, SEED, 'phases', log.join(' '), '| presses', pressed, 'release', rel, fin.st.release, '| morale/kills', JSON.stringify({ k: fin.st.volleyKills, hits: fin.st.hits, pr: fin.st.presses, ins: fin.st.insideTotal }), '| card', (fin.card || '').slice(0, 60).replace(/\n/g, ' '));
  console.log('errors:', [...new Set(errs)].join(' | ') || 'none'); await b.close();
})();
