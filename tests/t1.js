const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const [W, H, side, out] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: +W, height: +H });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:8765/index.html?solo=${side}`, { waitUntil: 'load' });
  await p.waitForFunction('window.SCENE_READY', { timeout: 60000 }).catch(() => errs.push('timeout'));
  await sleep(800); await p.screenshot({ path: out + '_setup.png' });
  // 整軍：南軍 西路 車3 刀戟3 鐵甲1 嚮導1
  const click = async sel => { await p.evaluate(s => document.querySelector(s).click(), sel); await sleep(60); };
  if (side === 'han') { for (const [t, n] of [['cart', 3], ['blade', 3], ['armor', 1], ['guide', 1]]) for (let i = 0; i < n; i++) await click(`[data-r="gw"][data-t="${t}"][data-d="1"]`); }
  else { for (const [nd, n] of [['ty', 6], ['nc', 6]]) for (let i = 0; i < n; i++) await click(`[data-n="${nd}"][data-d="1"]`); for (const h of ['ne', 'lj']) await p.evaluate(h => { const e = document.querySelector(`[data-h="${h}"]`); e.checked = true; e.dispatchEvent(new Event('change')); }, h); }
  await sleep(300); await p.screenshot({ path: out + '_setup2.png' });
  await click('#send'); await sleep(1500);
  await p.screenshot({ path: out + '_t1.png' });
  // 下令幾回合：每回合把第一個點位全部派往第一個目的地
  for (let t = 0; t < 9; t++) {
    const has = await p.evaluate(() => !!document.querySelector('#send'));
    if (!has) break;
    const st = await p.evaluate(() => { const b = document.querySelector('[data-s]'); if (b) b.click(); return !!b; }); await sleep(200);
    await p.evaluate(() => { const d = [...document.querySelectorAll('[data-go]')]; if (d.length) d[d.length > 1 ? 1 : 0].click(); }); await sleep(200);
    if (t === 1) await p.screenshot({ path: out + '_order.png' });
    await click('#send');
    await sleep(9000);
    if (t === 1) await p.screenshot({ path: out + '_after.png' });
  }
  await sleep(1000); await p.screenshot({ path: out + '_end.png' });
  console.log("ERRS:", errs.slice(0, 8).join('\n') || 'ok', await p.evaluate(() => document.querySelector('#panel').innerText.slice(0, 300)));
  await b.close();
})();
