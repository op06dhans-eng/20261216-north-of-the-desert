// 出塞 —— 立體戰場（月黑雪夜）：地形、點位、部隊、戰爭之霧、點選、行軍動畫
(function (root) {
  'use strict';
  const CS = root.CSR;
  const PW = 124, PD = 104, WALLZ = 45.5;
  const NODES = {}; for (const k in CS.NODES) { const n = CS.NODES[k]; NODES[k] = [(n.x - 400) * 0.2, (n.y - 238) * 0.24]; }
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const desertW = z => sm(0, 7, z) * (1 - sm(21, 28, z));
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function H0(x, z) {
    let h = 1.1 * Math.sin(x * .12 + 1) * Math.cos(z * .1) + .45 * Math.sin(x * .2 + z * .15);
    const dw = desertW(z), dune = 2.2 * Math.pow(Math.abs(Math.sin(x * .3 + z * .15 + Math.sin(z * .4) * 1.2)), 1.6);
    h = h * (1 - dw) + dune * dw;
    // 北方的山：城寨在西北山腳、北山在東北
    h += sm(-36, -50, z) * (5 + 2.5 * Math.sin(x * .21) + 1.5 * Math.sin(x * .47));
    h += 11 * Math.exp(-((x - 37) ** 2) / 120 - ((z + 46) ** 2) / 40);
    h += 6 * Math.exp(-((x + 42) ** 2) / 90 - ((z + 47) ** 2) / 30);
    h += 1.2 * Math.exp(-((z - WALLZ) ** 2) / 5);
    return h + 2.5;
  }
  const NH = {}; for (const k in NODES) NH[k] = H0(NODES[k][0], NODES[k][1]);
  function H(x, z) { let h = H0(x, z); for (const k in NODES) { const n = NODES[k], f = .92 * Math.exp(-((x - n[0]) ** 2 + (z - n[1]) ** 2) / 30); h = h * (1 - f) + NH[k] * f; } return h; }
  const ST = { bg: 0x0a1226, amb: [0x405a90, .6], hemi: [0x6c86c0, 0x10182a, .4], sun: [0xa9c0ff, 1.1, [50, 70, -40]], fog: [0x0c1830, 170, 330],
    han: 0xc23a30, xn: 0x3a6fc0, horse: 0x3a3028, felt: 0xd9dbe2, wood: 0x4a3828, wall: 0x8c8f9a, sheep: 0xe4e6ee, ring: 0xffc070,
    tagHan: ['rgba(176,40,32,.92)', '#fff'], tagXn: ['rgba(40,90,180,.92)', '#fff'], node: ['rgba(8,14,30,.78)', '#ffe2a8'] };
  const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC","WenQuanYi Zen Hei",sans-serif';

  function create(box, opt = {}) {
    let THREE = root.THREE; if (!THREE) throw new Error('no three');
    const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; box.appendChild(cv);
    const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: !!opt.keep });
    const lowEnd = /iPhone|Android/.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 500;
    R.setPixelRatio(Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.NoToneMapping; R.outputEncoding = THREE.LinearEncoding;
    const cam = new THREE.PerspectiveCamera(40, 1, 8, 900);
    const ctl = new THREE.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.maxPolarAngle = 1.35; ctl.minDistance = 30; ctl.maxDistance = 260; ctl.screenSpacePanning = false;
    const scene = new THREE.Scene(), tagScene = new THREE.Scene(); scene.background = new THREE.Color(ST.bg); scene.fog = new THREE.Fog(...ST.fog);
    const anim = [];
    const mats = {}; const M = (color, o) => { const k = color + JSON.stringify(o || {}); return mats[k] ||= new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...(o || {}) }); };
    const add = (par, geo, mat, x, y, z, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; par.add(m); return m; };
    // ---- 燈光
    scene.add(new THREE.AmbientLight(ST.amb[0], ST.amb[1])); scene.add(new THREE.HemisphereLight(...ST.hemi));
    const sun = new THREE.DirectionalLight(ST.sun[0], ST.sun[1]); sun.position.set(...ST.sun[2]); sun.castShadow = true; sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 65, bottom: -65, near: 1, far: 300 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .4; scene.add(sun);
    // ---- 地形
    const TS = lowEnd ? 512 : 1024;
    function paintGround() {
      const c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d'), im = g.createImageData(TS, TS), d = im.data;
      const GR = new Float32Array(TS * TS); for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) GR[j * TS + i] = H(-PW / 2 + PW * (i + .5) / TS, -PD / 2 + PD * (j + .5) / TS);
      const gh = (i, j) => GR[Math.min(TS - 1, Math.max(0, j)) * TS + Math.min(TS - 1, Math.max(0, i))];
      const s2 = TS / 512;
      for (let j = 0; j < TS; j++) { const z = -PD / 2 + PD * (j + .5) / TS, dw = desertW(z), nw = sm(-34, -46, z);
        for (let i = 0; i < TS; i++) { const x = -PW / 2 + PW * (i + .5) / TS, sx = gh(i + 2 * s2, j) - gh(i - 2 * s2, j), sz = gh(i, j + 2 * s2) - gh(i, j - 2 * s2), s = Math.min(1, Math.hypot(sx, sz) * 2.2 / s2), lit = Math.max(-1, Math.min(1, (-sx + sz) * 2 / s2));
          const n = hash(x * 4.3, z * 3.9); let col = mix([214, 222, 236], [236, 240, 248], n); col = mix(col, [196, 188, 180], dw * .45); col = mix(col, [70, 74, 86], Math.max(nw, sm(4, 9, gh(i, j))) * sm(.35, .7, s));
          const k = 1 + lit * .12, o = (j * TS + i) * 4; d[o] = Math.min(255, col[0] * k); d[o + 1] = Math.min(255, col[1] * k); d[o + 2] = Math.min(255, col[2] * k); d[o + 3] = 255; } }
      g.putImageData(im, 0, 0);
      const toPx = (x, z) => [(x + PW / 2) / PW * TS, (z + PD / 2) / PD * TS];
      g.strokeStyle = 'rgba(60,70,95,.45)'; g.lineWidth = 7 * s2; g.lineCap = 'round';
      for (const [a, b] of CS.EDGES) { const p = toPx(...NODES[a]), q = toPx(...NODES[b]); const mx = (p[0] + q[0]) / 2 + (hash(p[0], q[1]) - .5) * 24 * s2, my = (p[1] + q[1]) / 2 + (hash(q[0], p[1]) - .5) * 24 * s2; g.beginPath(); g.moveTo(...p); g.quadraticCurveTo(mx, my, ...q); g.stroke(); }
      const t = new THREE.CanvasTexture(c); t.anisotropy = R.capabilities.getMaxAnisotropy(); t.encoding = THREE.sRGBEncoding; return t;
    }
    const geo = new THREE.PlaneGeometry(PW, PD, lowEnd ? 124 : 160, lowEnd ? 104 : 134); geo.rotateX(-Math.PI / 2); { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, H(p.getX(k), p.getZ(k))); } geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: paintGround(), roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
    { const base = new THREE.Mesh(new THREE.BoxGeometry(PW - 1.5, 4, PD - 1.5), new THREE.MeshLambertMaterial({ color: new THREE.Color(ST.bg).multiplyScalar(.7) })); base.position.y = -4.5; scene.add(base); }
    // ---- 標籤
    function tag(text, colors, scale = 1, big = false) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), fs = big ? 52 : 44; g.font = `bold ${fs}px ${FONT}`;
      const lines = String(text).split('\n'), w = Math.max(...lines.map(l => g.measureText(l).width)) + 36; c.width = Math.ceil(w); c.height = (fs + 8) * lines.length + 22; g.font = `bold ${fs}px ${FONT}`;
      g.fillStyle = colors[0]; const rr = 14; g.beginPath(); g.moveTo(rr, 0); g.arcTo(c.width, 0, c.width, c.height, rr); g.arcTo(c.width, c.height, 0, c.height, rr); g.arcTo(0, c.height, 0, 0, rr); g.arcTo(0, 0, c.width, 0, rr); g.fill();
      if (colors[2]) { g.strokeStyle = colors[2]; g.lineWidth = 6; g.stroke(); }
      g.fillStyle = colors[1]; g.textBaseline = 'middle'; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, c.width / 2, 11 + (fs + 8) * (i + .5) + 2));
      const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, depthWrite: false, transparent: true }));
      sp.userData.w = c.width; sp.userData.h = c.height; sp.userData.scale = scale; fitTag(sp); return sp;
    }
    let tagK = 1; const fitTag = sp => { const k = .05 * sp.userData.scale * tagK; sp.scale.set(sp.userData.w * k, sp.userData.h * k, 1); };
    // ---- 模型
    function rider(team, weapon) {
      const g = new THREE.Group(), tc = team === 'han' ? ST.han : ST.xn, hm = M(ST.horse), tm = M(tc), skin = M(team === 'han' ? 0xd9b48c : 0xc99c70);
      const body = add(g, new THREE.SphereGeometry(.5, 8, 6), hm, 0, 1.0, 0); body.scale.set(1.5, .75, .7);
      for (const [lx, lz] of [[.45, .2], [.45, -.2], [-.45, .2], [-.45, -.2]]) add(g, new THREE.CylinderGeometry(.07, .06, .8, 4), hm, lx, .45, lz, false);
      const neck = add(g, new THREE.CylinderGeometry(.13, .18, .7, 5), hm, .78, 1.35, 0); neck.rotation.z = -.7;
      const head = add(g, new THREE.BoxGeometry(.5, .22, .2), hm, 1.12, 1.6, 0); head.rotation.z = -.35;
      add(g, new THREE.CylinderGeometry(.18, .22, .62, 6), weapon === 'armor' ? M(0x50545e, { metalness: .5, roughness: .45 }) : tm, -.05, 1.65, 0);
      add(g, new THREE.SphereGeometry(.15, 6, 5), skin, -.05, 2.08, 0);
      if (team === 'xn') { add(g, new THREE.ConeGeometry(.15, .34, 6), tm, -.05, 2.3, 0); const bow = add(g, new THREE.TorusGeometry(.38, .03, 4, 8, Math.PI), M(ST.wood), .15, 1.75, .3, false); bow.rotation.z = Math.PI / 2; }
      else { add(g, new THREE.SphereGeometry(.17, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), weapon === 'armor' ? M(0x50545e) : tm, -.05, 2.12, 0);
        if (weapon === 'bow') { const bow = add(g, new THREE.TorusGeometry(.36, .03, 4, 8, Math.PI), M(ST.wood), .15, 1.75, .3, false); bow.rotation.z = Math.PI / 2; }
        else if (weapon === 'guide') { add(g, new THREE.ConeGeometry(.16, .3, 6), M(0x8a6a3a), -.05, 2.3, 0); }
        else { const pole = add(g, new THREE.CylinderGeometry(.025, .025, 2.6, 4), M(ST.wood), .25, 2.1, .28, false); pole.rotation.z = -.35; } }
      g.scale.setScalar(2.0); return g;
    }
    function cart() {
      const g = new THREE.Group(), wm = M(ST.wood), sm2 = M(ST.han);
      add(g, new THREE.BoxGeometry(1.9, .6, 1.0), wm, 0, .8, 0); add(g, new THREE.BoxGeometry(1.9, .75, .12), sm2, 0, 1.3, .48); add(g, new THREE.BoxGeometry(1.9, .75, .12), sm2, 0, 1.3, -.48);
      for (const s of [-1, 1]) { const w = add(g, new THREE.CylinderGeometry(.5, .5, .1, 10), wm, 0, .5, s * .56); w.rotation.x = Math.PI / 2; }
      const pole = add(g, new THREE.BoxGeometry(1.4, .08, .08), wm, 1.5, .7, 0, false); pole.rotation.z = .2;
      g.scale.setScalar(1.8); return g;
    }
    function sheep(n, cx, cz, par) { const mm = M(ST.sheep), hm = M(0x2a2420); for (let k = 0; k < n; k++) { const a = hash(k, 3) * 6.28, rr = Math.sqrt(hash(k, 9)) * 3.2, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr * .7, y = H(x, z); const b = add(par, new THREE.SphereGeometry(.38, 6, 4), mm, x, y + .38, z); b.scale.set(1.3, .9, .9); add(par, new THREE.SphereGeometry(.16, 5, 4), hm, x + .46, y + .5, z, false); } }
    function yurt(par, x, z, s = 1) { const y = H(x, z); add(par, new THREE.CylinderGeometry(1.1 * s, 1.1 * s, 1 * s, 10), M(ST.felt), x, y + .5 * s, z); add(par, new THREE.ConeGeometry(1.2 * s, .8 * s, 10), M(ST.felt), x, y + 1.4 * s, z); }
    function banner(par, x, z, col, hgt = 4) { const y = H(x, z); add(par, new THREE.CylinderGeometry(.06, .06, hgt, 5), M(ST.wood), x, y + hgt / 2, z); const f = add(par, new THREE.PlaneGeometry(1.6, 1), M(col, { side: THREE.DoubleSide }), x + .8, y + hgt - .55, z); anim.push(t => { f.rotation.y = Math.sin(t * 2 + x) * .25; }); }
    function fire(x, z) { const y = H(x, z); const L = new THREE.PointLight(0xff8a3a, 2.2, 16, 1.6); L.position.set(x, y + 1.5, z); scene.add(L); add(scene, new THREE.SphereGeometry(.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060 }), x, y + .4, z, false); anim.push(t => { L.intensity = 2 + Math.sin(t * 9 + x) * .35; }); }
    // ---- 布景：長城與塞口、城寨、北山
    { const wm = M(ST.wall), gaps = [NODES.gw[0], NODES.ge[0]];
      for (let x = -61; x < 61; x += 2) { if (gaps.some(gx => Math.abs(x + 1 - gx) < 4)) continue; const z = WALLZ + Math.sin(x * .09) * 1.2, y = H(x + 1, z); const b = add(scene, new THREE.BoxGeometry(2.05, 1.6, .7), wm, x + 1, y + .5, z); b.rotation.y = -Math.atan(Math.cos(x * .09) * .108); }
      for (const gx of gaps) for (const s of [-1, 1]) { const x = gx + s * 4.2, z = WALLZ + Math.sin(x * .09) * 1.2; add(scene, new THREE.BoxGeometry(1.6, 3.4, 1.6), wm, x, H(x, z) + 1.3, z); } }
    { const [cx, cz] = NODES.ty, s = 4.6, y = H(cx, cz) + .5, wm = M(0x9a8e80);
      for (const [dx, dz, w, d] of [[0, -s, 2 * s, .6], [0, s, 2 * s, .6], [-s, 0, .6, 2 * s], [s, 0, .6, 2 * s]]) add(scene, new THREE.BoxGeometry(w, 1.4, d), wm, cx + dx, y, cz + dz);
      for (let k = 0; k < 4; k++) { const x = cx - 1.8 + (k % 2) * 3.6, z = cz - 1.6 + (k > 1 ? 3.2 : 0); add(scene, new THREE.CylinderGeometry(.9, 1.1, 1.3, 8), M(0xb59a68), x, H(x, z) + .65, z); add(scene, new THREE.ConeGeometry(1.1, .8, 8), M(0x8a7448), x, H(x, z) + 1.7, z); }
      fire(cx + 3, cz + 2.5); }
    for (const [dx, dz, s] of [[-8, 4, 1], [-11, 1, .9], [8, 3, 1], [11, 6, .9]]) yurt(scene, NODES.nc[0] + dx, NODES.nc[1] + dz, s);
    fire(NODES.nc[0] - 9, NODES.nc[1] + 7);
    for (const g of ['gw', 'ge']) { const [x, z] = NODES[g]; banner(scene, x + 5, z + 1.5, ST.han, 5); fire(x - 5, z + 2); }
    // 雪
    { const n = lowEnd ? 1200 : 2500, gg = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = (Math.random() - .5) * 140; a[k * 3 + 1] = Math.random() * 40; a[k * 3 + 2] = (Math.random() - .5) * 120; }
      gg.setAttribute('position', new THREE.BufferAttribute(a, 3)); scene.add(new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xffffff, size: .45, transparent: true, opacity: .9, depthWrite: false })));
      anim.push((t, dt) => { const p = gg.attributes.position; for (let k = 0; k < n; k++) { let y = p.getY(k) - dt * 3, x = p.getX(k) + dt * .8; if (y < 0) y += 40; if (x > 70) x -= 140; p.setY(k, y); p.setX(k, x); } p.needsUpdate = true; }); }
    // ---- 點位
    const nodeObj = {}, picks = [];
    for (const k in NODES) {
      const [x, z] = NODES[k], y = H(x, z) + .1;
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.7, 40), new THREE.MeshBasicMaterial({ color: ST.ring, transparent: true, opacity: .8, side: THREE.DoubleSide, fog: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y, z); ring.renderOrder = 2; scene.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(3.1, 40), new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.set(x, y + .05, z); disc.renderOrder = 3; scene.add(disc);
      const pick = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 8, 12), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(x, y + 3, z); pick.userData.node = k; scene.add(pick); picks.push(pick);
      const label = tag(CS.NODES[k].name, ST.node, .95, true); label.position.set(x, y + .5, z + 5.4); tagScene.add(label);
      const fog = new THREE.Group(); fog.visible = false; scene.add(fog);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = i ? 2.6 : 0; const s = add(fog, new THREE.SphereGeometry(i ? 2.4 : 3, 10, 8), new THREE.MeshLambertMaterial({ color: 0xc8d0e0, transparent: true, opacity: .55, depthWrite: false }), x + Math.cos(a) * r, y + 2 + hash(i, 2), z + Math.sin(a) * r * .8, false); s.scale.y = .6; }
      const q = tag('？', ['rgba(30,40,70,.8)', '#e8eeff'], 1.1, true); q.position.set(x, y + 6, z); q.visible = false; tagScene.add(q);
      nodeObj[k] = { ring, disc, label, fog, q, x, z, y };
    }
    // ---- 部隊
    const unitLayer = new THREE.Group(); scene.add(unitLayer); const unitTags = [];
    const SHORT = t => CS.TYPES[t].short;
    function stackStr(c, side) { const order = side === 'han' ? CS.HAN_TYPES : CS.XN_TYPES; return order.filter(t => c[t]).map(t => `${SHORT(t)}${c[t]}`).join(' '); }
    // 一個點位上某一方的部隊：排成小方陣
    function drawStack(par, side, c, x, z, face) {
      const items = []; const order = side === 'han' ? ['cart', 'armor', 'blade', 'ride', 'guide'] : ['bow'];
      for (const t of order) for (let i = 0; i < (c[t] || 0); i++) items.push(t);
      const cols = Math.max(2, Math.ceil(Math.sqrt(items.length * 1.6))), gap = 2.5;
      items.forEach((t, i) => { const r = Math.floor(i / cols), cc = i % cols, rows = Math.ceil(items.length / cols); const px = x + (cc - (cols - 1) / 2) * gap * (t === 'cart' ? 1.3 : 1), pz = z + (r - (rows - 1) / 2) * gap * 1.15;
        const m = t === 'cart' ? cart() : rider(side, t === 'armor' ? 'armor' : t === 'ride' ? 'bow' : t === 'guide' ? 'guide' : side === 'xn' ? '' : 'blade'); m.position.set(px, H(px, pz), pz); m.rotation.y = face + (side === 'xn' ? (hash(i, 3) - .5) * .8 : 0); par.add(m); });
      if (c.herd) for (let i = 0; i < c.herd; i++) sheep(16, x + i * 3, z + 1.5, par);
    }
    let lastState = null;
    function setUnits(st) {
      lastState = st;
      unitLayer.clear(); for (const t of unitTags) tagScene.remove(t); unitTags.length = 0;
      const per = {}; for (const s of ['han', 'xn']) for (const u of (st.units[s] || [])) { ((per[u.at] ||= {})[s] ||= {})[u.t] = (((per[u.at] || {})[s] || {})[u.t] || 0) + 1; }
      for (const n in per) {
        const o = nodeObj[n], both = per[n].han && per[n].xn;
        for (const s of ['han', 'xn']) { const c = per[n][s]; if (!c) continue;
          const off = both ? (s === 'han' ? 2.2 : -2.2) : 0, x = o.x + (both ? off * .8 : 0), z = o.z + (both ? off : 0);
          drawStack(unitLayer, s, c, x, z, s === 'han' ? Math.PI / 2 : -Math.PI / 2);
          const label = (st.names ? st.names[s] + ' ' : s === 'han' ? '南軍 ' : '北軍 ') + stackStr(c, s) + (st.extra && st.extra[n + s] ? '\n' + st.extra[n + s] : '');
          const tg = tag(label, s === 'han' ? ST.tagHan : ST.tagXn, 1.0); tg.position.set(x, o.y + 9 + (both && s === 'xn' ? 4.4 : 0), z); tagScene.add(tg); unitTags.push(tg); }
      }
      // 戰爭之霧
      const see = st.see ? new Set(st.see) : null;
      for (const k in nodeObj) { const o = nodeObj[k], dark = see && !see.has(k); o.fog.visible = !!dark; o.q.visible = !!dark; }
      // 選取與可去的點位
      for (const k in nodeObj) { const o = nodeObj[k]; o.ring.material.color.set(k === st.sel ? 0x7dff9a : ST.ring); o.ring.scale.setScalar(k === st.sel ? 1.15 : 1); o.disc.material.opacity = (st.targets || []).includes(k) ? .35 : (st.mineAt || []).includes(k) && k !== st.sel ? .12 : 0; o.disc.material.color.set((st.targets || []).includes(k) ? 0x66ff99 : 0xffd27a); }
      drawArrows(st.arrows || []);
    }
    // ---- 行軍箭頭
    const arrowLayer = new THREE.Group(); scene.add(arrowLayer);
    function curvePts(path, lift = 1.2) { const pts = []; for (let i = 0; i < path.length - 1; i++) { const [ax, az] = NODES[path[i]], [bx, bz] = NODES[path[i + 1]]; for (let k = 0; k <= 16; k++) { if (i && !k) continue; const t = k / 16, x = ax + (bx - ax) * t, z = az + (bz - az) * t; pts.push(new THREE.Vector3(x, H(x, z) + lift + Math.sin(t * Math.PI) * 1.5, z)); } } return pts; }
    function drawArrows(list) {
      arrowLayer.clear();
      for (const a of list) {
        const pts = curvePts(a.path); if (pts.length < 2) continue; const col = a.side === 'han' ? 0xff6a50 : 0x6aa8ff;
        // 箭身縮短一點，留位置給箭頭
        const end = pts[pts.length - 1], prev = pts[pts.length - 4] || pts[0]; const dir = end.clone().sub(prev).normalize(); const tip = end.clone().sub(dir.clone().multiplyScalar(2.6));
        const body = pts.slice(0, -3).concat([tip]);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(body), 40, .6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: a.ghost ? .55 : .95, fog: false })); arrowLayer.add(tube);
        const head = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3, 10), new THREE.MeshBasicMaterial({ color: col, fog: false })); head.position.copy(tip.clone().add(dir.clone().multiplyScalar(1.1))); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); arrowLayer.add(head);
      }
    }
    // ---- 點選
    const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null;
    cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; down = null; const r = cv.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mv, cam);
      const hit = ray.intersectObjects(picks)[0]; if (hit && opt.onTap) opt.onTap(hit.object.userData.node); });
    // ---- 後製
    let rt = null, postMat, postScene, postCam;
    function setupPost() {
      const s = R.getDrawingBufferSize(new THREE.Vector2()); if (rt) rt.dispose(); const hf = (R.capabilities.isWebGL2 && R.extensions.has('EXT_color_buffer_float')) || R.extensions.has('EXT_color_buffer_half_float'); const ty = hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
      rt = R.capabilities.isWebGL2 ? new THREE.WebGLMultisampleRenderTarget(s.x, s.y, { type: ty }) : new THREE.WebGLRenderTarget(s.x, s.y, { type: ty }); if (rt.samples !== undefined) rt.samples = 4;
      postMat = new THREE.ShaderMaterial({ uniforms: { tex: { value: rt.texture }, res: { value: s }, time: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
        uniform sampler2D tex; uniform vec2 res; uniform float time; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
        void main(){ vec3 c=texture2D(tex,vUv).rgb; c=pow(aces(c*.8),vec3(1./2.2)); float vig=smoothstep(1.15,.35,length(vUv-.5)*1.4); c+=(h(gl_FragCoord.xy+time)-.5)*.04; c*=mix(.6,1.,vig); gl_FragColor=vec4(c,1.); }` });
      postScene = new THREE.Scene(); postCam = new THREE.Camera(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
    }
    function resize() { const w = box.clientWidth || 300, h = box.clientHeight || 200; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); tagK = Math.min(1.7, Math.max(1, 1.2 / (w / h))) * (w < 700 ? 1.15 : 1); for (const sp of [...tagScene.children]) if (sp.userData.w) fitTag(sp); setupPost(); }
    function home(flip) {
      const asp = cam.aspect, port = asp < 1; cam.fov = port ? 50 : 40; cam.updateProjectionMatrix();
      const half = Math.tan(cam.fov * Math.PI / 360), d = Math.max(port ? 100 : 112, (port ? 62 : 66) / (half * asp)), el = port ? 1.05 : .9;
      const sgn = flip ? -1 : 1; ctl.target.set(0, 0, port ? 0 : 3 * sgn); cam.position.set(0, Math.sin(el) * d, ctl.target.z + sgn * Math.cos(el) * d); ctl.update();
    }
    let flipped = false;
    const ro = new ResizeObserver(() => { resize(); home(flipped); }); ro.observe(box); resize(); home();
    let last = performance.now(), t0 = last, frames = 0, stop = false, paused = false;
    function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now; anim.forEach(f => f(t, dt)); ctl.update();
      const d = cam.position.distanceTo(ctl.target) / 142; scene.fog.near = ST.fog[1] * d; scene.fog.far = ST.fog[2] * d;
      R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(null); postMat.uniforms.time.value = t % 10; R.autoClear = true; R.render(postScene, postCam); R.autoClear = false; R.render(tagScene, cam); R.autoClear = true;
      if (++frames === 3) root.SCENE_READY = true;
    }
    (function loop(now) { if (stop) return; requestAnimationFrame(loop); if (!paused) frame(now); })(performance.now());
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (opt.onLost) opt.onLost(); });
    // ---- 行軍動畫：moves=[{s, c:{type:n}, path:[...]}]，battles=[{at, text}]
    const wait = ms => new Promise(r => setTimeout(r, ms));
    async function playMoves(moves, ms = 1400, ctlr = {}) {
      const L = new THREE.Group(); scene.add(L); const toks = [];
      for (const m of moves) { if (m.path.length < 2) continue; const g = new THREE.Group(); drawStack(g, m.s, m.c, 0, 0, 0); L.add(g); const pts = curvePts(m.path, 0); toks.push({ g, pts, m }); }
      if (!toks.length) { scene.remove(L); return; }
      const start = performance.now(), dur = ms * Math.max(...toks.map(t => t.m.path.length - 1));
      await new Promise(res => { anim.push(function f() { const k = Math.min(1, (performance.now() - start) / dur); for (const t of toks) { const steps = t.m.path.length - 1, kk = Math.min(1, k * (Math.max(...toks.map(q => q.m.path.length - 1)) / steps)); const i = Math.min(t.pts.length - 1, Math.floor(kk * (t.pts.length - 1))), p = t.pts[i], q = t.pts[Math.min(t.pts.length - 1, i + 1)]; const [ox, oz] = NODES[t.m.path[0]]; t.g.position.set(p.x - ox * 0, 0, 0); t.g.children.forEach(c => { if (c.userData.bx === undefined) { c.userData.bx = c.position.x; c.userData.bz = c.position.z; } const x = p.x + c.userData.bx, z = p.z + c.userData.bz; c.position.set(x, H(x, z) + Math.abs(Math.sin(performance.now() / 90 + c.userData.bx)) * .15, z); c.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x) || c.rotation.y; }); t.g.position.set(0, 0, 0); }
        if (k >= 1 || ctlr.skip) { anim.splice(anim.indexOf(f), 1); res(); } }); });
      scene.remove(L);
    }
    async function flash(at, text, ms = 1600, ctlr = {}) {
      const o = nodeObj[at]; const g = new THREE.Group(); scene.add(g);
      const L = new THREE.PointLight(0xffa040, 6, 30, 1.5); L.position.set(o.x, o.y + 4, o.z); g.add(L);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 40), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(o.x, o.y + .4, o.z); g.add(ring);
      const tg = text ? tag(text, ['rgba(30,20,10,.88)', '#ffe2a8', '#ffb050'], .8) : null; if (tg) { tg.position.set(o.x, o.y + 14, o.z); tagScene.add(tg); }
      const start = performance.now();
      await new Promise(res => anim.push(function f() { const k = (performance.now() - start) / ms; ring.scale.setScalar(1 + (k * 3 % 1) * 6); ring.material.opacity = 1 - (k * 3 % 1); L.intensity = 6 * (0.6 + 0.4 * Math.sin(k * 40)); if (k >= 1 || ctlr.skip) { anim.splice(anim.indexOf(f), 1); res(); } }));
      scene.remove(g); if (tg) tagScene.remove(tg);
    }
    function relabel(real) { for (const k in nodeObj) { const o = nodeObj[k]; tagScene.remove(o.label); o.label = tag(real ? CS.NODES[k].real.replace(/（.*?）/, '') : CS.NODES[k].name, real ? ['rgba(60,20,8,.85)', '#ffe2a8'] : ST.node, .95, true); o.label.position.set(o.x, o.y + .5, o.z + 5.4); tagScene.add(o.label); } }
    function focus(at) { if (!at) return home(flipped); const o = nodeObj[at]; ctl.target.set(o.x, 0, o.z); }
    function shot() { frame(performance.now()); return cv.toDataURL('image/jpeg', .85); }
    return { setUnits, relabel, playMoves, flash, home: f => { flipped = !!f; home(flipped); }, focus, resize, shot, wait, pause: p => (paused = p), destroy: () => { stop = true; ro.disconnect(); R.dispose(); box.innerHTML = ''; }, nodes: NODES, H, stackStr };
  }
  root.CSScene = { create };
})(typeof window !== 'undefined' ? window : globalThis);
