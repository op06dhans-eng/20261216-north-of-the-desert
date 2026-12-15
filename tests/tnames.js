// 打完一局，收集結束前所有畫面文字，找史實名稱與河川字樣
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const SIDE = process.argv[2] || 'blue';
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 720 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message));
  const texts = new Set(); const grab = async (tag) => { const t = await p.evaluate(() => document.body.innerText); t.split(/\n+/).forEach(l => texts.add(tag + '|' + l.trim())); };
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500); await grab('home');
  await p.evaluate(() => document.querySelector('button[data-rules]').click()); await sleep(500); await grab('rules');
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate((s) => document.querySelector(`button[data-solo="${s}"]`).click(), SIDE); await sleep(1500); await grab('setup0');
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); }); await sleep(300); await grab('setup');
  await p.evaluate(() => document.querySelector('button[data-sendsetup="1"]').click()); await sleep(2500);
  let fin = false;
  for (let r = 1; r <= 14 && !fin; r++) {
    await grab('r' + r);
    await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); const d = [...document.querySelectorAll('button')].find(b => /擊鼓/.test(b.innerText)); if (d) d.click(); });
    await sleep(200); await grab('r' + r + 'o');
    const ok = await p.evaluate(() => { const bt = document.querySelector('button[data-send="1"]'); if (!bt) return false; bt.click(); return true; });
    await sleep(2500); await grab('r' + r + 'p');
    await p.evaluate(() => { const s = [...document.querySelectorAll('button')].find(b => /略過/.test(b.innerText)); if (s) s.click(); });
    await sleep(1500);
    fin = await p.evaluate(() => !!document.querySelector('[data-hist]'));
  }
  const pre = [...texts]; texts.clear(); await grab('final');
  const bad = /漠北|衛青|單于|匈奴|霍去病|陰山|漢|元狩|趙信|韓信|龍且|楚|濰|渡口|河|水|堰|囊沙|旝/;
  console.log('--- before final:'); [...new Set(pre.filter(l => bad.test(l.split('|').slice(1).join('|'))))].forEach(l => console.log(l.slice(0, 220)));
  console.log('--- final screen:'); [...texts].filter(l => bad.test(l)).forEach(l => console.log(l.slice(0, 220)));
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
