// 出塞 第三版 —— 戰場立體畫面（Three.js r128）：7×9 格點的漠北草原，兩軍各五部。畫風乙「秋草黃沙」。
(function (root) {
  'use strict';
  const PAL = { han: 0xb8281e, xn: 0x2a58a8, horseHan: 0x5a3a26, horseXn: 0x3e2e22, wood: 0x5a3c22, wood2: 0x7a5a38, shield: 0x9a2418, canopy: 0xb8a070, sheep: 0xe8e4d8, felt: 0xe2d8c4, wall: 0xa89478, roof: 0x5a3a2a, leaf: 0xc8a040, rock: 0x7a7068 };
  const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, z) => noise(x, z) * .6 + noise(x * 2.1 + 5, z * 2.1) * .28 + noise(x * 4.3 + 9, z * 4.3 + 3) * .12;
  function create(box, opt = {}) {
    const T = root.THREE, F = root.CSField; if (!T) throw new Error('no three');
    const { W, D, CELL } = F, PW = W * CELL, PD = D * CELL, EXT = 2.2, GW = PW * EXT, GD = PD * EXT;
    const lowEnd = opt.lowEnd != null ? opt.lowEnd : (/iPhone|Android/.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 500);
    // ---- 地形高度
    const cellAt = (x, z) => [Math.round(x / CELL + (W - 1) / 2), Math.round(z / CELL + (D - 1) / 2)];
    const riverZ = F.toXZ(0, 1)[1];
    function H0(x, z) {
      let h = 1.0 * fbm(x * .05 + 3, z * .05) + .4;
      // 小丘
      for (let y = 0; y < D; y++) for (let cx = 0; cx < W; cx++) { const k = F.kind(cx, y); if (k !== 'hill' && k !== 'dune') continue; const [px, pz] = F.toXZ(cx, y); const d2 = ((x - px) ** 2 + (z - pz) ** 2); if (k === 'hill') h += 4.2 * Math.exp(-d2 / 70); else h += 1.3 * Math.exp(-d2 / 90) * (0.5 + Math.abs(Math.sin(x * .5 + z * .25 + fbm(x * .1, z * .1) * 4))); }
      // 河谷：第 1 列，渡口較淺
      const dz = Math.abs(z - riverZ - 1.5 * Math.sin(x * .12)); const ford = Math.min(...F.FORDS.map(([fx]) => Math.abs(x - F.toXZ(fx, 1)[0])));
      h -= 2.2 * sm(5, 1.5, dz) * (1 - .6 * sm(5, 2, ford));
      // 棋盤外：起伏山地（西北是窴顏山方向）
      const out = Math.max(sm(PW / 2 + 6, PW / 2 + 60, Math.abs(x)), sm(PD / 2 + 10, PD / 2 + 60, Math.abs(z)));
      h += out * (3 + 16 * fbm(x * .02 + 9, z * .02 + 3)) + 6 * sm(PW / 2, PW / 2 + 80, -x) * sm(PD / 2 - 20, PD / 2 + 60, -z);
      return h;
    }
    const isWater = (x, z) => { const dz = Math.abs(z - riverZ - 1.5 * Math.sin(x * .12)); const ford = Math.min(...F.FORDS.map(([fx]) => Math.abs(x - F.toXZ(fx, 1)[0]))); return dz < 2.2 && ford > 3.5 && Math.abs(x) < PW / 2 + 60; };
    const H = H0;
    const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; box.appendChild(cv);
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: !!opt.keep });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    const cam = new T.PerspectiveCamera(38, 1, 1.5, 1600);
    const ctl = new T.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.maxPolarAngle = 1.42; ctl.minDistance = 10; ctl.maxDistance = 300; ctl.screenSpacePanning = false;
    const scene = new T.Scene(), tagScene = new T.Scene(); scene.background = new T.Color(0x9fc0e0); scene.fog = new T.Fog(0xd8e2ec, 260, 620);
    const anim = []; const now = () => (opt.clock ? opt.clock() : performance.now());
    const mats = {}; const M = (color, o) => { const k = color + JSON.stringify(o || {}); return mats[k] ||= new T.MeshStandardMaterial({ color, roughness: .82, metalness: 0, ...(o || {}) }); };
    const MD = root.CSModels.makeModels(M, PAL, {});
    const add = (par, geo, mat, x, y, z, sh = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; par.add(m); return m; };
    scene.add(new T.HemisphereLight(0xcfe0f4, 0x7a6a48, .7)); const sun = new T.DirectionalLight(0xfff1dc, 1.25); sun.position.set(-70, 110, 60); sun.castShadow = true; sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .3; Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 400 }); scene.add(sun);
    // ---- 地表貼圖
    const TS = lowEnd ? 768 : 1024;
    function paintGround() {
      const c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d'), im = g.createImageData(TS, TS), d = im.data;
      const GR = new Float32Array(TS * TS); for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) GR[j * TS + i] = H(-GW / 2 + GW * (i + .5) / TS, -GD / 2 + GD * (j + .5) / TS);
      const gh = (i, j) => GR[Math.min(TS - 1, Math.max(0, j)) * TS + Math.min(TS - 1, Math.max(0, i))];
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      for (let j = 0; j < TS; j++) { const z = -GD / 2 + GD * (j + .5) / TS;
        for (let i = 0; i < TS; i++) { const x = -GW / 2 + GW * (i + .5) / TS, h = gh(i, j), sx = gh(i + 2, j) - gh(i - 2, j), sz = gh(i, j + 2) - gh(i, j - 2), slope = Math.min(1, Math.hypot(sx, sz) * 1.2), lit = Math.max(-1, Math.min(1, (-sx * .8 + sz) * 1.4));
          const n = fbm(x * .3, z * .3), n2 = fbm(x * 1.1 + 7, z * 1.1), [cx, cy] = cellAt(x, z), k = F.kind(cx, cy), dune = k === 'dune' ? 1 : 0;
          let col = mix([146, 132, 72], [186, 168, 98], n); col = mix(col, [118, 116, 66], n2 * .35);
          col = mix(col, [214, 188, 128], dune * (.6 + .4 * n2)); col = mix(col, [128, 112, 80], sm(3.5, 6, h) * .6); col = mix(col, [100, 118, 60], sm(3, 0, Math.abs(z - riverZ)) * .5 * (1 - dune));
          col = mix(col, [120, 108, 90], sm(9, 14, h)); col = mix(col, [238, 240, 244], sm(17, 22, h)); col = mix(col, [88, 76, 62], slope * .6); const kk = 1 + lit * .18; col = col.map(v => v * kk); if (isWater(x, z)) col = [66, 104, 146];
          const o = (j * TS + i) * 4; d[o] = Math.min(255, col[0]); d[o + 1] = Math.min(255, col[1]); d[o + 2] = Math.min(255, col[2]); d[o + 3] = 255; } }
      g.putImageData(im, 0, 0);
      const toPx = (x, z) => [(x + GW / 2) / GW * TS, (z + GD / 2) / GD * TS];
      // 格線（淡）與渡口
      g.strokeStyle = 'rgba(60,50,30,.28)'; g.lineWidth = 2; g.setLineDash([8, 6]);
      for (let x = 0; x <= W; x++) { const p = toPx((x - W / 2) * CELL, -PD / 2), q = toPx((x - W / 2) * CELL, PD / 2); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
      for (let y = 0; y <= D; y++) { const p = toPx(-PW / 2, (y - D / 2) * CELL), q = toPx(PW / 2, (y - D / 2) * CELL); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
      g.setLineDash([]); g.fillStyle = 'rgba(190,170,120,.9)'; for (const [fx, fy] of F.FORDS) { const [x, z] = F.toXZ(fx, fy); const p = toPx(x, z); for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(p[0] + (hash(k, 1) - .5) * 24, p[1] + (hash(k, 2) - .5) * 20, 2.5, 0, 7); g.fill(); } }
      const t = new T.CanvasTexture(c); t.anisotropy = R.capabilities.getMaxAnisotropy(); t.encoding = T.sRGBEncoding; return t;
    }
    const seg = lowEnd ? 120 : 200;
    const geo = new T.PlaneGeometry(GW, GD, seg, Math.round(seg * GD / GW)); geo.rotateX(-Math.PI / 2); { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, H(p.getX(k), p.getZ(k))); } geo.computeVertexNormals();
    const ground = new T.Mesh(geo, new T.MeshStandardMaterial({ map: paintGround(), roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
    { const sky = new T.Mesh(new T.SphereGeometry(1400, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=mix(vec3(.86,.88,.90),vec3(.42,.62,.86),smoothstep(-.02,.45,h)); c=mix(c,vec3(.96,.90,.80),smoothstep(.1,-.05,h)*.6); gl_FragColor=vec4(c,1.); }' })); scene.add(sky);
      const fm = new T.MeshStandardMaterial({ color: 0x8a94a8, roughness: 1 }); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 420 + hash(i, 1) * 120; const m = new T.Mesh(new T.ConeGeometry(60 + hash(i, 2) * 70, 45 + hash(i, 3) * 60, 7), fm); m.position.set(Math.cos(a) * r, -10, Math.sin(a) * r); scene.add(m); } }
    // 河水
    { const pts = []; for (let x = -PW / 2 - 70; x <= PW / 2 + 70; x += 6) pts.push(new T.Vector3(x, 0, riverZ + 1.5 * Math.sin(x * .12))); const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 2.0, 6), new T.MeshStandardMaterial({ color: 0x4a7aa8, roughness: .15, metalness: .35 })); tube.scale.y = .2; const pos = tube.geometry.attributes.position; for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), z = pos.getZ(k); pos.setY(k, (H(x, z) - .1) / .2); } tube.geometry.computeVertexNormals(); scene.add(tube); }
    // 植被與岩石
    { const trees = [MD.tree(1), MD.tree(2), MD.tree(3)], spots = [];
      for (let k = 0; k < 600 && spots.length < (lowEnd ? 30 : 50); k++) { const x = (Math.random() - .5) * GW * .9, z = riverZ + (Math.random() - .5) * 14; if (Math.abs(z - riverZ) < 3.2 || isWater(x, z)) continue; if (F.FORDS.some(([fx]) => Math.abs(x - F.toXZ(fx, 1)[0]) < 7)) continue; spots.push([x, z]); }
      trees.forEach((tr, ti) => { const mine = spots.filter((_, i) => i % 3 === ti); for (const ch of tr.children) { const im = new T.InstancedMesh(ch.geometry, ch.material, mine.length); const o = new T.Object3D(); mine.forEach(([x, z], i) => { o.position.set(x, H(x, z) - .1, z); o.rotation.y = hash(x, z) * 6; const s = .8 + hash(z, x) * .5; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; scene.add(im); } });
      const rocks = []; for (let k = 0; k < 3000 && rocks.length < (lowEnd ? 80 : 200); k++) { const x = (Math.random() - .5) * GW * .98, z = (Math.random() - .5) * GD * .98, h = H(x, z); if (h < 4.5 || isWater(x, z)) continue; rocks.push([x, z]); }
      const rk = MD.rock(0).children[0]; const im = new T.InstancedMesh(rk.geometry, rk.material, rocks.length); const o = new T.Object3D(); rocks.forEach(([x, z], i) => { o.position.set(x, H(x, z), z); o.rotation.set(hash(x, 1) * 3, hash(z, 2) * 6, 0); const s = .5 + hash(x, z) * 1.4; o.scale.set(s, s * .7, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; scene.add(im);
      const n = lowEnd ? 2000 : 5000; const gg = new T.PlaneGeometry(1.3, .9); gg.translate(0, .42, 0); const gc = document.createElement('canvas'); gc.width = 64; gc.height = 64; const x2 = gc.getContext('2d'); for (let i = 0; i < 9; i++) { x2.strokeStyle = `rgba(${132 + i * 6},${128 + i * 5},${52 + i * 4},1)`; x2.lineWidth = 3; x2.beginPath(); x2.moveTo(8 + i * 6, 64); x2.quadraticCurveTo(10 + i * 6 + (i % 2 ? 8 : -8), 30, 14 + i * 6 + (i % 3 - 1) * 10, 2 + (i % 2) * 10); x2.stroke(); }
      const gm = new T.MeshLambertMaterial({ map: new T.CanvasTexture(gc), transparent: true, alphaTest: .5, side: T.DoubleSide }); const gi = new T.InstancedMesh(gg, gm, n * 2); let i = 0;
      for (let k = 0; k < n * 6 && i < n * 2; k++) { const x = (Math.random() - .5) * GW * .98, z = (Math.random() - .5) * GD * .98; const [cx, cy] = cellAt(x, z); if (F.kind(cx, cy) === 'dune' || H(x, z) > 5 || isWater(x, z)) continue; const y = H(x, z), s = .5 + hash(x, z) * .6; for (const r of [0, Math.PI / 2]) { o.position.set(x, y, z); o.rotation.y = r + hash(z, x); o.scale.set(s, s, s); o.updateMatrix(); gi.setMatrixAt(i++, o.matrix); } }
      gi.count = i; scene.add(gi); }
    // 輜重營地的氈帳
    { const [x, z] = F.toXZ(...F.CAMP); const o = MD.ordu(); o.scale.setScalar(.6); o.position.set(x, H(x, z), z - 2); scene.add(o); }
    // ---- 標籤
    function tag(text, colors, scale = 1, big = false) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), fs = big ? 52 : 44; g.font = `bold ${fs}px ${FONT}`;
      const lines = String(text).split('\n'), w = Math.max(...lines.map(l => g.measureText(l).width)) + 36; c.width = Math.ceil(w); c.height = (fs + 8) * lines.length + 22; g.font = `bold ${fs}px ${FONT}`;
      g.fillStyle = colors[0]; const rr = 14; g.beginPath(); g.moveTo(rr, 0); g.arcTo(c.width, 0, c.width, c.height, rr); g.arcTo(c.width, c.height, 0, c.height, rr); g.arcTo(0, c.height, 0, 0, rr); g.arcTo(0, 0, c.width, 0, rr); g.fill();
      if (colors[2]) { g.strokeStyle = colors[2]; g.lineWidth = 6; g.stroke(); }
      g.fillStyle = colors[1]; g.textBaseline = 'middle'; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, c.width / 2, 11 + (fs + 8) * (i + .5) + 2));
      const tx = new T.CanvasTexture(c); tx.minFilter = T.LinearFilter; const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, depthWrite: false, transparent: true }));
      sp.userData.w = c.width; sp.userData.h = c.height; sp.userData.scale = scale; fitTag(sp); return sp;
    }
    let tagK = 1, zoomK = 1; const fitTag = sp => { const k = .04 * sp.userData.scale * tagK * zoomK; sp.scale.set(sp.userData.w * k, sp.userData.h * k, 1); };
    const refit = () => { for (const sp of tagScene.children) if (sp.userData.w) fitTag(sp); };
    // ---- 格點：圈、霧、點選
    const cellObj = {}, picks = [];
    for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) { const k = F.kind(x, y); if (k === 'river') continue; const [px, pz] = F.toXZ(x, y), py = H(px, pz) + .1;
      const disc = new T.Mesh(new T.CircleGeometry(4.6, 40), new T.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: 0, side: T.DoubleSide, fog: false, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.set(px, py + .05, pz); disc.renderOrder = 3; scene.add(disc);
      const ring = new T.Mesh(new T.RingGeometry(4.4, 4.9, 40), new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, side: T.DoubleSide, fog: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(px, py, pz); ring.renderOrder = 2; scene.add(ring);
      const pick = new T.Mesh(new T.BoxGeometry(CELL, .6, CELL), new T.MeshBasicMaterial({ visible: false })); pick.position.set(px, py, pz); pick.userData.cell = [x, y]; scene.add(pick); picks.push(pick);
      const fog = new T.Group(); fog.visible = false; scene.add(fog);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, r = i ? 3 : 0; const s = add(fog, new T.SphereGeometry(i ? 2.6 : 3.4, 10, 8), new T.MeshLambertMaterial({ color: 0xc8ccd4, transparent: true, opacity: .5, depthWrite: false }), px + Math.cos(a) * r, py + 2 + hash(i, 2), pz + Math.sin(a) * r * .8, false); s.scale.y = .5; }
      const q = tag('？', ['rgba(30,40,70,.75)', '#e8eeff'], .9, true); q.position.set(px, py + 6, pz); q.visible = false; tagScene.add(q);
      let lb = null; if (k === 'hill' || k === 'dune' || k === 'ford' || k === 'camp') { lb = tag({ hill: '小丘', dune: '沙丘', ford: '渡口', camp: '營地' }[k], ['rgba(14,18,28,.55)', '#ffe2a8'], .55); lb.position.set(px + 4, py + .8, pz + 4); tagScene.add(lb); }
      cellObj[x + ',' + y] = { disc, ring, fog, q, px, pz, py, lb }; }
    // ---- 棋盤邊緣的格名（甲～庚、1～9），讓「前進到(丁5)」在地圖上找得到
    const CN = x => '甲乙丙丁戊己庚'[x];
    root.CSCellName = (x, y) => CN(x) + (y + 1);
    for (let x = 0; x < W; x++) for (const yy of [-1, D]) { const [px, pz] = F.toXZ(x, yy); const t = tag(CN(x), ['rgba(40,32,20,.72)', '#ffe9b8'], .62); t.position.set(px, H(px, pz) + 1.5, pz); tagScene.add(t); }
    for (let y = 0; y < D; y++) for (const xx of [-1, W]) { const [px, pz] = F.toXZ(xx, y); const t = tag(String(y + 1), ['rgba(40,32,20,.72)', '#ffe9b8'], .62); t.position.set(px, H(px, pz) + 1.5, pz); tagScene.add(t); }
    // ---- 部隊：一支「軍」= 一個格點上的一群模型
    const cache = {}; const model = (side, t, i) => { const key = side + t + (i % 2); if (!cache[key]) cache[key] = t === 'cart' ? MD.wuGangCart() : t === 'herd' ? MD.herd(i) : MD.cavalry(side, t, i); return cache[key].clone(); };
    const unitLayer = new T.Group(); scene.add(unitLayer); const unitTags = [];
    // 一支軍：kind cav（騎兵，人數隨 hp）、cart（武剛車中軍：三車＋騎兵；ring=true 時圍成環）、camp（輜重：車＋畜群）
    function drawArmy(par, a, px, pz) {
      const side = a.side, face = a.face ? Math.atan2(-a.face[1], a.face[0]) : (side === 'han' ? Math.PI / 2 : -Math.PI / 2), fx = Math.cos(face), fz = -Math.sin(face), lx = -fz, lz = fx;
      const put = (m, f, l, rot, sc = 1) => { const x = px + fx * f + lx * l, z = pz + fz * f + lz * l; m.position.set(x, H(x, z), z); m.rotation.y = face + (rot || 0); m.scale.setScalar(sc); par.add(m); return m; };
      const hp = Math.max(1, Math.ceil(a.hp || 3));
      // 朝向標記：部隊正面前方一個扁三角，讓人看得出哪邊是正面、哪邊是側背
      if (a.kind !== 'camp' && !a.ring && a.face) { const w = new T.Mesh(new T.ConeGeometry(1.6, 3.2, 3), new T.MeshBasicMaterial({ color: side === 'han' ? 0xff6a50 : 0x5aa8ff, transparent: true, opacity: .75, fog: false, depthWrite: false })); const x = px + fx * 5.2, z = pz + fz * 5.2; w.position.set(x, H(x, z) + .25, z); w.rotation.x = Math.PI / 2; w.rotation.z = -face - Math.PI / 2; w.scale.set(1, 1, .25); w.renderOrder = 2; par.add(w); }
      if (a.kind === 'camp') { put(model('han', 'cart', 0), 0, -3, Math.PI, .8); put(model('han', 'cart', 1), -1, 2.5, Math.PI, .8); put(model(side, 'herd', 1), -3, 0, 0, .75); return; }
      if (a.kind === 'cart') {
        if (a.ring) { for (let i = 0; i < 6; i++) { const ang = i / 6 * Math.PI * 2; put(model('han', 'cart', i), Math.cos(ang) * 4.6, Math.sin(ang) * 4.6, -ang + Math.PI / 2 + Math.PI / 2, .72); } for (let i = 0; i < hp; i++) put(model('han', 'blade', i), (i - (hp - 1) / 2) * 1.2 - .5, (i % 2 ? 1 : -1) * 1.4 * (i > 0 ? 1 : 0), 0, .8); }
        else { for (let i = 0; i < 3; i++) put(model('han', 'cart', i), -2.5 + (i === 1 ? 2.5 : 0), (i - 1) * 4.2, 0, .8); for (let i = 0; i < hp; i++) put(model('han', 'ride', i), 3.2, (i - (hp - 1) / 2) * 2.6, 0, .9); }
        return;
      }
      const t = side === 'han' ? (a.t || 'blade') : (a.id === 'xS' ? 'chief' : 'bow'), n = hp + 1, cols = Math.min(n, 3);
      for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols, nn = Math.min(cols, n - r * cols); put(model(side, t, i), -r * 4.6 + 1.5, (c - (nn - 1) / 2) * 2.7, side === 'xn' ? (hash(i, 7) - .5) * .3 : 0, .92); }
    }
    let lastState = null;
    const SIDE_COL = { han: ['rgba(190,40,32,.94)', '#fff'], xn: ['rgba(40,90,180,.94)', '#fff'] };
    const hpTxt = (hp, mx) => { let t = ''; for (let i = 0; i < mx; i++) t += hp >= i + 1 ? '●' : hp >= i + .5 ? '◐' : '○'; return t; };
    let targetTags = [];
    function setUnits(stt) {
      lastState = stt;
      unitLayer.clear(); for (const t of unitTags) tagScene.remove(t); unitTags.length = 0;
      for (const a of stt.armies || []) { const o = cellObj[a.x + ',' + a.y]; if (!o) continue; const grp = new T.Group(); grp.userData.cell = [a.x, a.y]; unitLayer.add(grp); drawArmy(grp, a, o.px, o.pz);
        const txt = (stt.names ? stt.names[a.side] : a.side === 'han' ? '南' : '北') + '・' + a.name + (a.hp != null ? '  ' + hpTxt(a.hp, a.maxHp || 3) : '') + (a.note ? '\n' + a.note : '');
        const tg = tag(txt, SIDE_COL[a.side], .78); tg.position.set(o.px, o.py + 9.5 + (a.x % 2) * 2.8, o.pz); tg.userData.cell = [a.x, a.y]; tagScene.add(tg); unitTags.push(tg); }
      const see = stt.see ? new Set(stt.see.map(c => c.join ? c.join(',') : c)) : null;
      for (const k in cellObj) { const o = cellObj[k], dark = see && !see.has(k); o.fog.visible = !!dark; o.q.visible = !!dark; if (o.lb) o.lb.visible = !dark; }
      const tg = new Set((stt.targets || []).map(c => c.join(','))), mine = new Set((stt.mineAt || []).map(c => c.join(','))), foes = new Set((stt.foes || []).map(c => c.join(','))), sel = stt.sel ? stt.sel.join(',') : null;
      for (const k in cellObj) { const o = cellObj[k]; o.ring.material.opacity = k === sel ? 1 : foes.has(k) ? .95 : mine.has(k) ? .55 : 0; o.ring.material.color.set(k === sel ? 0x7dff9a : foes.has(k) ? 0xff5040 : 0xffd27a); o.disc.material.opacity = tg.has(k) ? .5 : 0; o.disc.material.color.set(0x66ff99); }
      // 可到的格子標上格名（和命令文字一致）
      for (const t of targetTags) tagScene.remove(t); targetTags = [];
      for (const c of stt.targets || []) { const o = cellObj[c.join(',')]; if (!o) continue; const t = tag(CN(c[0]) + (c[1] + 1), ['rgba(20,90,50,.9)', '#eaffee'], .6); t.position.set(o.px, o.py + 3.2, o.pz); tagScene.add(t); targetTags.push(t); }
      drawArrows(stt.arrows || []); refit();
    }
    // ---- 箭頭：path=[[x,y],...]
    const arrowLayer = new T.Group(); scene.add(arrowLayer);
    function curvePts(path, lift = 1.2) { const pts = []; for (let i = 0; i < path.length - 1; i++) { const [ax, az] = F.toXZ(...path[i]), [bx, bz] = F.toXZ(...path[i + 1]); for (let k = 0; k <= 12; k++) { if (i && !k) continue; const t = k / 12, x = ax + (bx - ax) * t, z = az + (bz - az) * t; pts.push(new T.Vector3(x, H(x, z) + lift + Math.sin(t * Math.PI) * 1.2, z)); } } return pts; }
    function drawArrows(list) {
      arrowLayer.clear();
      for (const a of list) {
        const pts = curvePts(a.path); if (pts.length < 2) continue; const col = a.color || (a.side === 'han' ? 0xff5a40 : 0x4a98ff);
        const end = pts[pts.length - 1], prev = pts[pts.length - 4] || pts[0]; const dir = end.clone().sub(prev).normalize(); const tip = end.clone().sub(dir.clone().multiplyScalar(3.2));
        const body = pts.slice(0, -3).concat([tip]);
        arrowLayer.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(body), 30, a.thin ? .35 : .55, 6), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: a.ghost ? .5 : .95, fog: false })));
        const head = new T.Mesh(new T.ConeGeometry(a.thin ? 1.0 : 1.4, 2.8, 10), new T.MeshBasicMaterial({ color: col, fog: false })); head.position.copy(tip.clone().add(dir.clone().multiplyScalar(1.0))); head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); arrowLayer.add(head);
        if (a.label) { const tg = tag(a.label, ['rgba(20,16,12,.85)', '#fff'], .62); const mid = pts[Math.floor(pts.length / 2)]; tg.position.set(mid.x, mid.y + 4, mid.z); tagScene.add(tg); unitTags.push(tg); }
      }
    }
    // ---- 點選
    const ray = new T.Raycaster(), mv = new T.Vector2(); let down = null;
    const cellOf = obj => { let o = obj; while (o) { if (o.userData && o.userData.cell) return o.userData.cell; o = o.parent; } return null; };
    cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; });
    cv.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 14 || performance.now() - down[2] > 900) { down = null; return; } down = null;
      const r = cv.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mv, cam);
      // 先看有沒有點到部隊或名牌（人馬比格子高，斜看時會蓋到後面的格子），再看格子
      let cell = null;
      const hu = ray.intersectObjects(unitLayer.children, true)[0]; if (hu) cell = cellOf(hu.object);
      if (!cell) { const ht = ray.intersectObjects(tagScene.children.filter(t => t.userData.cell && t.visible))[0]; if (ht) cell = cellOf(ht.object); }
      if (!cell) { const hp = ray.intersectObjects(picks)[0]; if (hp) cell = hp.object.userData.cell; }
      if (!cell) { // 點在格子之間或邊上：取地面交點最近的格子
        const hg = ray.intersectObject(ground)[0]; if (hg) { let best = null, bd = 1e9; for (const k in cellObj) { const o = cellObj[k]; const d = Math.hypot(o.px - hg.point.x, o.pz - hg.point.z); if (d < bd) { bd = d; best = k; } } if (best && bd < CELL * .9) cell = best.split(',').map(Number); } }
      if (cell && opt.onTap) opt.onTap(cell); });
    // ---- 相機
    function resize() { const w = box.clientWidth || 300, h = box.clientHeight || 200; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); tagK = Math.min(1.6, Math.max(1, 1.15 / (w / h))) * (w < 700 ? 1.12 : 1); refit(); }
    let flipped = false, tween = null;
    const flyTo = (pos, tgt, ms = 700) => { if (!ms) { cam.position.copy(pos); ctl.target.copy(tgt); ctl.update(); tween = null; return; } const p0 = cam.position.clone(), t0 = ctl.target.clone(), s = now(); tween = () => { const k = Math.min(1, (now() - s) / ms), e = k * k * (3 - 2 * k); cam.position.lerpVectors(p0, pos, e); ctl.target.lerpVectors(t0, tgt, e); if (k >= 1) tween = null; }; };
    function homeCam(flip, ms) {
      const asp = cam.aspect, port = asp < 1; cam.fov = port ? 48 : 38; cam.updateProjectionMatrix();
      const half = Math.tan(cam.fov * Math.PI / 360); const need = port ? (PD / 2 + 10) / half * 1.05 : Math.max((PW / 2 + 12) / (half * asp), (PD / 2 + 9) / half * .82); const d = Math.max(60, need), el = port ? 1.15 : 1.0;
      const sgn = flip ? -1 : 1; const tgt = new T.Vector3(0, 1, 4 * sgn), pos = new T.Vector3(0, Math.sin(el) * d + 1, tgt.z + sgn * Math.cos(el) * d);
      flyTo(pos, tgt, ms);
    }
    function focus(cell, ms = 700) { if (!cell) return homeCam(flipped, ms); const o = cellObj[cell.join(',')]; if (!o) return; const sgn = flipped ? -1 : 1, d = 30, el = .6, az = .25 * sgn; const tgt = new T.Vector3(o.px, o.py + 1.5, o.pz), pos = new T.Vector3(o.px + Math.sin(az) * Math.cos(el) * d, o.py + 1.5 + Math.sin(el) * d, o.pz + sgn * Math.cos(az) * Math.cos(el) * d); flyTo(pos, tgt, ms); }
    const ro = new ResizeObserver(() => { resize(); homeCam(flipped, 0); }); ro.observe(box); resize(); homeCam(false, 0);
    let last = now(), t0 = last, frames = 0, stop = false, paused = false;
    function frame(nowT) {
      const dt = Math.min(.05, (nowT - last) / 1000), t = (nowT - t0) / 1000; last = nowT;
      if (tween) tween(); anim.forEach(f => f(t, dt)); ctl.update();
      const dist = cam.position.distanceTo(ctl.target); const zk = Math.min(1, Math.max(.4, dist / 110)); if (Math.abs(zk - zoomK) > .02) { zoomK = zk; refit(); }
      const dd = Math.max(1, dist / 120); scene.fog.near = 260 * dd; scene.fog.far = 620 * dd;
      unitLayer.traverse(o => { if (o.userData && o.userData.flag && o.userData.flag.isObject3D) o.userData.flag.rotation.y = Math.sin(t * 2.5 + o.position.x) * .3; });
      R.autoClear = true; R.render(scene, cam); R.autoClear = false; R.render(tagScene, cam); R.autoClear = true;
      if (++frames === 3) root.SCENE_READY = true;
    }
    (function loop() { if (stop) return; requestAnimationFrame(loop); if (!paused) frame(now()); })();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (opt.onLost) opt.onLost(); });
    // ---- 行軍動畫：moves=[{army, path:[[x,y],...]}]
    // 行軍時馬腿前後擺（和訓練裡主將坐騎同一套：四條腿各差一個相位）
    const _qx = new T.Quaternion(), _ax = new T.Vector3(1, 0, 0);
    const gallop = (obj, ph, amp) => obj.traverse(o => { if (o.userData && o.userData.leg) { if (!o.userData.q0) o.userData.q0 = o.quaternion.clone(); _qx.setFromAxisAngle(_ax, Math.sin(ph + o.userData.leg.off) * amp); o.quaternion.copy(o.userData.q0).multiply(_qx); } });
    async function playMoves(moves, ms = 900, ctlr = {}) {
      const L = new T.Group(); scene.add(L); const toks = [];
      for (const m of moves) { if (!m.path || m.path.length < 2) continue; const g = new T.Group(); drawArmy(g, m.army, 0, 0); for (const c of g.children) { c.userData.bx = c.position.x; c.userData.bz = c.position.z; } L.add(g); toks.push({ g, pts: curvePts(m.path, 0), m }); }
      if (!toks.length) { scene.remove(L); return; }
      const maxSteps = Math.max(...toks.map(t => t.m.path.length - 1)), start = now(), dur = ms * maxSteps;
      await new Promise(res => { anim.push(function f() { const k = Math.min(1, (now() - start) / dur);
        for (const t of toks) { const steps = t.m.path.length - 1, kk = Math.min(1, k * maxSteps / steps); const i = Math.min(t.pts.length - 1, Math.floor(kk * (t.pts.length - 1))), p = t.pts[i], q = t.pts[Math.min(t.pts.length - 1, i + 1)]; const ang = p.equals(q) ? (t.m.army.side === 'han' ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(-(q.z - p.z), q.x - p.x);
          t.g.children.forEach(c => { const bx = c.userData.bx, bz = c.userData.bz; const x = p.x + Math.cos(ang) * bx + Math.sin(ang) * bz, z = p.z - Math.sin(ang) * bx + Math.cos(ang) * bz; const ph = now() / 95 + bx * 3 + bz; c.position.set(x, H(x, z) + Math.abs(Math.sin(ph)) * .14, z); c.rotation.y = ang; gallop(c, ph, .65); }); }
        if (k >= 1 || ctlr.skip) { anim.splice(anim.indexOf(f), 1); res(); } }); });
      scene.remove(L);
    }
    async function flash(cell, text, ms = 1600, ctlr = {}) {
      const o = cellObj[cell.join(',')]; if (!o) return; const g = new T.Group(); scene.add(g);
      const L = new T.PointLight(0xffa040, 6, 30, 1.5); L.position.set(o.px, o.py + 4, o.pz); g.add(L);
      const ring = new T.Mesh(new T.RingGeometry(1, 1.6, 40), new T.MeshBasicMaterial({ color: 0xffb050, transparent: true, side: T.DoubleSide, fog: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(o.px, o.py + .4, o.pz); g.add(ring);
      const tg = text ? tag(text, ['rgba(70,24,10,.9)', '#ffe2a8', '#ffb050'], .8) : null; if (tg) { tg.position.set(o.px, o.py + 14, o.pz); tagScene.add(tg); refit(); }
      const start = now();
      await new Promise(res => anim.push(function f() { const k = (now() - start) / ms; ring.scale.setScalar(1 + (k * 3 % 1) * 6); ring.material.opacity = 1 - (k * 3 % 1); L.intensity = 6 * (0.6 + 0.4 * Math.sin(k * 40)); if (k >= 1 || ctlr.skip) { anim.splice(anim.indexOf(f), 1); res(); } }));
      scene.remove(g); if (tg) tagScene.remove(tg);
    }
    const thumbs = {};
    function thumb(side, t, size = 160) {
      const key = side + t + size; if (thumbs[key]) return thumbs[key];
      const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x807060, .9)); const dl = new T.DirectionalLight(0xffffff, .9); dl.position.set(-2, 4, 3); sc.add(dl);
      const m = model(side, t, 0); sc.add(m); const bb = new T.Box3().setFromObject(m), c = bb.getCenter(new T.Vector3()), r = bb.getSize(new T.Vector3()).length() / 2;
      const pc = new T.PerspectiveCamera(30, 1, .1, 200); const d = r / Math.tan(15 * Math.PI / 180) * 1.05; pc.position.set(c.x + d * .62, c.y + d * .42, c.z + d * .66); pc.lookAt(c);
      const rt = new T.WebGLRenderTarget(size, size); const old = R.getRenderTarget(); R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(sc, pc); R.setRenderTarget(old);
      const px = new Uint8Array(size * size * 4); R.readRenderTargetPixels(rt, 0, 0, size, size, px); rt.dispose();
      const cv2 = document.createElement('canvas'); cv2.width = cv2.height = size; const g2 = cv2.getContext('2d'), im = g2.createImageData(size, size); for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); g2.putImageData(im, 0, 0);
      return (thumbs[key] = cv2.toDataURL('image/png'));
    }
    function step(t) { paused = true; frame(t); return cv.toDataURL('image/jpeg', .88); }
    function shot() { frame(now()); return cv.toDataURL('image/jpeg', .88); }
    return { setUnits, playMoves, flash, step, shot, thumb, focus, home: (f, ms) => { flipped = !!f; homeCam(flipped, ms == null ? 600 : ms); }, resize, pause: p => (paused = p), destroy: () => { stop = true; ro.disconnect(); R.dispose(); box.innerHTML = ''; }, H, toXZ: F.toXZ, cam, ctl, get state() { return lastState; } };
  }
  root.CSFScene = { create, PAL };
})(typeof window !== 'undefined' ? window : globalThis);
