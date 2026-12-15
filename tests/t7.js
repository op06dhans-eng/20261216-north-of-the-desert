// 史實動畫：跳到指定段落的指定秒數截圖（單于突圍、黑夜混戰、結語）
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core'); const fs = require('fs'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.argv[2] || '/tmp/v5esc'; fs.mkdirSync(OUT, { recursive: true });
const SHOTS = JSON.parse(process.argv[3] || '[[8,500],[8,4000],[8,7000],[8,10000],[8,13000],[9,9000],[9,13000],[13,20000],[13,30000]]');
(async () => {
  const b = await puppeteer.launch({ protocolTimeout: 900000, executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 1100, height: 650 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:8767/v5/index.html?local=1', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate(() => document.querySelector('button[data-solo="blue"]').click()); await sleep(1500);
  await p.evaluate(() => { const m = document.querySelector('#modal button'); if (m) m.click(); });
  await p.evaluate(() => __HS.open(() => {})); await sleep(5000);
  const info0 = await p.evaluate(() => ({ ...__HS.info, st: __HS.starts }));
  console.log('total s', (info0.total / 1000).toFixed(1), 'segs', info0.dur.length, 'durs', info0.dur.map(d => (d / 1000).toFixed(1)).join(' '));
  let k = 0;
  for (const [seg, ms] of SHOTS) {
    await p.evaluate((g) => { __HS.pause(true); return __HS.seek(g); }, info0.st[seg] + ms); await sleep(2500);
    const inf = await p.evaluate(() => ({ ...__HS.info, cap: (document.querySelector('#hscap') || {}).innerText, tt: (document.querySelector('#hstt') || {}).innerText, card: (document.querySelector('#hscard') || {}).innerText, op: (document.querySelector('#hscard') || {}).style && document.querySelector('#hscard').style.opacity }));
    await p.screenshot({ path: `${OUT}/s${String(k++).padStart(2, '0')}_${seg}_${ms}.jpg`, type: 'jpeg', quality: 72 });
    console.log(seg, ms, 'idx', inf.idx, inf.tt, '|', (inf.cap || '').replace(/\n/g, ' ').slice(0, 90), '| card', inf.op, (inf.card || '').replace(/\n/g, ' ').slice(0, 60));
  }
  console.log('errors:', errs.join(' | ') || 'none'); await b.close();
})();
