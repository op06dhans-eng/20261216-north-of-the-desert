// 數值檢查：移動中人馬朝向（yaw+hyo）和實際速度方向的夾角
const puppeteer = require('/tmp/cs/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); await p.setViewport({ width: 640, height: 400 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message));
  await p.evaluateOnNewDocument(() => {
    let vt = 0, q = []; performance.now = () => vt;
    window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; window.cancelAnimationFrame = () => {};
    window.__pump = (dt, n = 1) => { for (let i = 0; i < n; i++) { vt += dt; const c = q; q = []; c.forEach((f) => f(vt)); } };
    const ad = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    window.__ST = {};
    window.__HDLOG = (g, hyo, dt) => {
      const st = __ST[g.id] || (__ST[g.id] = { n: 0, bad: 0, max: 0, lx: null, endOff: 0, samples: [] });
      if (st.lx != null && dt > 0) {
        const vx = (g.x - st.lx) / dt, vz = (g.z - st.lz) / dt, sp = Math.hypot(vx, vz);
        if (sp > 6 && g.moving) {
          const d = Math.abs(ad(g.yaw + hyo, Math.atan2(vx, vz)));
          st.n++; if (d > 0.6) st.bad++; st.max = Math.max(st.max, d);
          if (st.samples.length < 400) st.samples.push(+d.toFixed(2));
        }
      }
      st.lx = g.x; st.lz = g.z; st.endOff = +Math.abs(hyo).toFixed(3);
    };
  });
  await p.goto('http://127.0.0.1:8767/v5/sim.html?local=1', { waitUntil: 'load' });
  await p.evaluate(() => __pump(16, 30));
  const scen = JSON.parse(process.argv[2] || '0');
  await p.evaluate((scen) => {
    document.body.classList.remove('entry'); document.querySelector('#panel').style.display = 'none';
    const X = window.__SIMX();
    const S = X.newGame({ car: 'M', inf: { L: { n: 3, form: '方' }, R: { n: 3, form: '方' } } }, { car: 'M', inf: { L: { n: 3, form: '錐' }, R: { n: 3, form: '方' } } }, { cmd: 'free', map: X.map });
    S.round = 2;
    const put = (id, x, y, f, o = {}) => Object.assign(S.units[id], { x, y, face: f }, o);
    for (const [id, x, y, f, o] of scen.put) put(id, x, y, f, o || {});
    const r = X.resolve(S, { signal: 'gong', flags: scen.b }, { signal: 'gong', flags: scen.r });
    __stage.draw({ units: Object.values(S.units).filter(u => u.alive), map: X.map });
    __pump(16, 30); __ST = {};
    __stage.play({ log: r.log, pre: r.log.pre }, r.S.units, { map: X.map });
    return 0; }, scen);
  for (let k = 0; k < 14; k++) { await p.evaluate(() => { for (let i = 0; i < 24; i++) __pump(1000 / 24); }); await new Promise(r => setTimeout(r, 30)); }
  const res = await p.evaluate(() => { const r = { log: { moves: [] } }; return { moves: [], st: __ST, keys: Object.keys(__ST), hook: !!window.__HDLOG };
  }, scen);
  for (const [id, st] of Object.entries(res.st)) if (st.n) console.log(id, 'movingFrames', st.n, 'mismatch>34°', st.bad, 'max°', Math.round(st.max * 57.3), 'endOffset°', Math.round(st.endOff * 57.3));
  console.log(JSON.stringify({k:res.keys,h:res.hook, s: Object.values(res.st).map(s=>[s.n,s.endOff])}));console.log("moves", JSON.stringify(res.moves).slice(0, 600)); console.log('errors', errs.join('|') || 'none');
  await b.close();
})();
