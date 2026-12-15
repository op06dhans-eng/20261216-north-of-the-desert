// 三視窗：老師開房間（本機連線 local=1）、藍紅兩隊各一個視窗；布陣、打到結束或 12 回合；截圖；回報錯誤
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/v5shots'; fs.mkdirSync(OUT, { recursive: true });
const BASE = process.argv[2] || 'http://127.0.0.1:8767/v5/index.html';
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const errs = [];
  const mk = async (q, w, h) => { const p = await b.newPage(); await p.setViewport({ width: w, height: h }); p.on('pageerror', e => errs.push(q.slice(0, 12) + ' PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(q.slice(0, 12) + ' ' + m.text().slice(0, 200)); }); await p.goto(BASE + q, { waitUntil: 'load' }); return p; };
  const T = await mk('?role=ref&room=TST1&local=1', 1100, 720); await sleep(2500);
  const A = await mk('?role=blue&room=TST1&local=1', 430, 900); const B = await mk('?role=red&room=TST1&local=1', 430, 900); await sleep(3000);
  const click = (p, sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
  const txt = (p, sel = '#panel') => p.evaluate((s) => (document.querySelector(s) || {}).innerText || '', sel);
  for (const p of [A, B]) { await click(p, '#modal button'); await sleep(300); console.log('setup click', await click(p, 'button[data-sendsetup="1"]')); }
  await sleep(1500); await T.screenshot({ path: `${OUT}/t_0_setup.png` });
  console.log('start', await click(T, 'button[data-a="start"]')); await sleep(2500);
  await A.screenshot({ path: `${OUT}/t_1_blue_r1.png` }); await B.screenshot({ path: `${OUT}/t_1_red_r1.png` });
  let over = false;
  for (let r = 1; r <= 12 && !over; r++) {
    for (const p of [A, B]) await click(p, '#modal button');
    // 第一回合全軍擊鼓前進，之後照預設（鳴金）但讓藍軍每回合擊鼓
    await A.evaluate(() => { const d = [...document.querySelectorAll('button')].find(b => /擊鼓/.test(b.innerText)); if (d) d.click(); });
    if (r <= 2) await B.evaluate(() => { const d = [...document.querySelectorAll('button')].find(b => /擊鼓/.test(b.innerText)); if (d) d.click(); });
    await sleep(300);
    const sa = await click(A, 'button[data-send="1"]'), sb = await click(B, 'button[data-send="1"]');
    await sleep(800);
    const st = await click(T, 'button[data-a="settle"]');
    console.log('round', r, 'send', sa, sb, 'settle', st);
    await sleep(7000);
    const bt = await txt(T, '#bar'); if (/結束|獲勝|勝負已定|兩軍都/.test(await txt(T))) over = true;
    if (r === 2 || r === 5 || over) { await T.screenshot({ path: `${OUT}/t_2_teacher_r${r}.png` }); await A.screenshot({ path: `${OUT}/t_2_blue_r${r}.png` }); await B.screenshot({ path: `${OUT}/t_2_red_r${r}.png` }); }
  }
  console.log('TEACHER:', (await txt(T)).slice(0, 600).replace(/\n+/g, ' / '));
  console.log('errors:', errs.join(' | ') || 'none');
  await b.close();
})();
