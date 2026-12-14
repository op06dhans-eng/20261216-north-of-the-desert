const puppeteer = require(process.env.PUPPETEER || '/tmp/cs/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 900, height: 600, deviceScaleFactor: 2 });
  await p.goto(`file://${__dirname}/../train.html`, { waitUntil: 'load' }); await sleep(2000);
  await p.click('.actc'); await sleep(800); await p.click('#bGo'); await sleep(1200);
  const view = async (ang, h, d, name) => { await p.evaluate((ang, h, d) => { const Z = window.__CZ, P = Z.P; Z.CAM.cine = { pos: [P.x + Math.sin(P.yaw + ang) * d, h, P.z + Math.cos(P.yaw + ang) * d], look: [P.x, 1.9, P.z], speed: 60 }; }, ang, h, d); await sleep(700); await p.screenshot({ path: `/tmp/tr_${name}.png` }); };
  await view(0, 3.0, 6.5, 'front');
  await view(2.4, 3.2, 7, 'back');
  await p.keyboard.press('KeyJ'); await sleep(180); await view(.7, 2.8, 6.5, 'swing');
  await b.close();
})();
