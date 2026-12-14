// 出塞 第二版 —— 部隊與布景模型（Three.js r128）。所有畫風共用形狀，只換材質。
// 設計原則：一眼看得出「這是馬、這是人、拿什麼武器、哪一邊的」。人有頭、臉、軀幹、兩手兩腳，手真的握著兵器；
// 馬有胸、腹、臀、彎曲的脖子、頭、耳、鬃、尾、四條帶關節的腿。每個單位最後烘成「每種材質一個網格」，手機也畫得動。
(function (root) {
  'use strict';
  const T = root.THREE;
  function makeModels(M, pal, opt = {}) {
    const G = {};
    const geo = (k, f) => (G[k] ||= f());
    const mesh = (par, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); par.add(o); return o; };
    const outline = !!opt.outline;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    // 旋成體：profile＝[[半徑, 位置]...]，沿 X 軸（馬身）或 Y 軸
    const lathe = (k, prof, seg = 14, axis = 'y') => geo(k, () => { const g = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), seg); if (axis === 'x') g.rotateZ(-Math.PI / 2); return g; });
    // 兩點之間的圓柱（四肢、兵器桿）
    function limb(par, a, b, r1, r2, m, seg = 7) { const d = b.clone().sub(a), L = d.length(); const o = new T.Mesh(geo('lb' + r1 + '_' + r2 + '_' + seg, () => new T.CylinderGeometry(r2, r1, 1, seg)), m); o.scale.set(1, L, 1); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); par.add(o); return o; }
    const ball = (par, p, r, m, s = 8) => mesh(par, geo('bl' + r + '_' + s, () => new T.SphereGeometry(r, s, Math.max(5, s - 2))), m, p.x, p.y, p.z);

    // ---------- 烘焙：把一個 group 裡所有網格，依材質合併成一個網格（旗子等標了 keep 的除外） ----------
    function bake(src) {
      src.updateMatrixWorld(true);
      const inv = new T.Matrix4().copy(src.matrixWorld).invert();
      const buckets = new Map(), keep = [];
      const keepG = [];
      (function walk(o) { if (o.userData && o.userData.keepGroup) { keepG.push(o); return; } if (o.isMesh) visit(o); for (const c of o.children) walk(c); })(src);
      function visit(o) { if (!o.isMesh) return; if (o.userData.keep) { keep.push(o); return; }
        let g = o.geometry; if (g.index) g = g.toNonIndexed(); else g = g.clone();
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const key = o.material.uuid; if (!buckets.has(key)) buckets.set(key, { m: o.material, gs: [] }); buckets.get(key).gs.push(g); }
      const out = new T.Group(); out.userData = src.userData;
      for (const { m, gs } of buckets.values()) {
        let n = 0; for (const g of gs) n += g.attributes.position.count;
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let off = 0;
        for (const g of gs) { pos.set(g.attributes.position.array, off * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3); off += g.attributes.position.count; }
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(pos, 3)); bg.setAttribute('normal', new T.BufferAttribute(nor, 3));
        const mm = new T.Mesh(bg, m); mm.castShadow = true; mm.receiveShadow = true; out.add(mm);
        if (outline) { const og = bg.clone(); const p = og.attributes.position, nn = og.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + nn.getX(i) * .045, p.getY(i) + nn.getY(i) * .045, p.getZ(i) + nn.getZ(i) * .045); out.add(new T.Mesh(og, outlineMat())); }
      }
      // 會動的部位（馬腿）整組保留，不合併，之後行軍時可以擺動
      for (const o of keepG) { const c = o.clone(); const w = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld); w.decompose(c.position, c.quaternion, c.scale); c.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); out.add(c); }
      for (const o of keep) { const w = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld); const c = new T.Mesh(o.geometry, o.material); w.decompose(c.position, c.quaternion, c.scale); c.userData = o.userData; c.castShadow = true; out.add(c); if (o.userData.flag) out.userData.flag = c; }
      return out;
    }
    let _om; const outlineMat = () => (_om ||= new T.MeshBasicMaterial({ color: 0x241a12, side: T.BackSide }));

    // ---------- 方塊風人馬：和〈出征前的軍事訓練〉的主將、騎兵同一套造型（搬自 train.html 的 rider()） ----------
    const BOXG = geo('box', () => new T.BoxGeometry(1, 1, 1));
    const PIV = { fl: [.2, 1.0, .7], fr: [-.2, 1.0, .7], bl: [.2, 1.0, -.7], br: [-.2, 1.0, -.7] };
    const LEGOFF = { fl: 0, fr: .7, bl: Math.PI, br: Math.PI + .7 };
    const IRON = 0x8f969a, WOOD_D = 0x4a3020, RED = 0xb8281c, GOLD = 0xd6a94e;
    // 零件表：w h d 尺寸、c 顏色、x y z 位置、rx ry rz 旋轉、piv 腿的樞軸。馬朝 +Z。
    function riderParts(o) {
      const P = [{ w: .62, h: .7, d: 1.7, c: o.horse, x: 0, y: 1.25, z: 0 }, { w: .34, h: .8, d: .38, c: o.horse, x: 0, y: 1.75, z: .95, rx: .5 }, { w: .3, h: .32, d: .62, c: o.horse, x: 0, y: 2.15, z: 1.25 }, { w: .12, h: .4, d: .3, c: 0x2a1d14, x: 0, y: 2.0, z: .75 }, { w: .12, h: .7, d: .12, c: 0x2a1d14, x: 0, y: 1.3, z: -.95, rx: -.5 }];
      for (const k of ['fl', 'fr', 'bl', 'br']) { const [x, , z] = PIV[k]; P.push({ w: .16, h: .95, d: .18, c: o.horse, x, y: .53, z, piv: k }, { w: .18, h: .12, d: .2, c: 0x1a1410, x, y: .06, z, piv: k }); }
      if (o.barding != null) P.push({ w: .72, h: .5, d: 1.76, c: o.barding, x: 0, y: 1.15, z: 0 }, { w: .74, h: .08, d: 1.78, c: o.bardTrim, x: 0, y: .92, z: 0 }, { w: .36, h: .5, d: .42, c: o.barding, x: 0, y: 1.8, z: 1.0, rx: .5 }, { w: .32, h: .2, d: .5, c: o.barding, x: 0, y: 2.28, z: 1.25 });
      // 鞍墊、鞍（主將坐騎的樣式）、轡頭
      P.push({ w: .72, h: .1, d: 1.15, c: o.pad || RED, x: 0, y: 1.64, z: 0 }, { w: .66, h: .16, d: .8, c: 0x2a1a10, x: 0, y: 1.72, z: 0 }, { w: .4, h: .08, d: .08, c: GOLD, x: 0, y: 2.18, z: 1.5 }, { w: .34, h: .06, d: .06, c: 0x2a1a10, x: 0, y: 2.05, z: 1.1 });
      const R = [{ w: .6, h: .22, d: .4, c: o.legs, x: 0, y: 1.66, z: 0 }, { w: .18, h: .5, d: .22, c: o.legs, x: .36, y: 1.45, z: .05 }, { w: .18, h: .5, d: .22, c: o.legs, x: -.36, y: 1.45, z: .05 },
      { w: .52, h: .62, d: .36, c: o.tunic, x: 0, y: 2.05, z: -.02 }, { w: .36, h: .36, d: .36, c: o.skin || 0xdfb084, x: 0, y: 2.56, z: 0 },
      { w: .16, h: .5, d: .18, c: o.arm, x: .33, y: 2.1, z: .15, rx: -.6 }, { w: .16, h: .5, d: .18, c: o.arm, x: -.33, y: 2.1, z: .15, rx: -.9 }];
      if (o.chest != null) R.push({ w: .58, h: .44, d: .42, c: o.chest, x: 0, y: 2.12, z: -.02 }, { w: .24, h: .14, d: .4, c: o.chest, x: .36, y: 2.36, z: 0 }, { w: .24, h: .14, d: .4, c: o.chest, x: -.36, y: 2.36, z: 0 });
      if (o.helm === 'cone') R.push({ w: .42, h: .28, d: .42, c: o.helmC, x: 0, y: 2.76, z: 0 }, { w: .26, h: .2, d: .26, c: o.helmC, x: 0, y: 2.96, z: 0 }, { w: .08, h: .24, d: .08, c: IRON, x: 0, y: 3.14, z: 0 }, { w: .44, h: .26, d: .12, c: o.helmC, x: 0, y: 2.52, z: -.2 });
      if (o.helm === 'fur') R.push({ w: .44, h: .22, d: .44, c: o.helmC, x: 0, y: 2.78, z: 0 }, { w: .5, h: .08, d: .5, c: 0x6a4a2a, x: 0, y: 2.68, z: 0 }, { w: .1, h: .3, d: .06, c: 0x2a1d14, x: 0, y: 2.5, z: -.2 });
      if (o.crest) R.push({ w: .08, h: .3, d: .5, c: o.crest, x: 0, y: 3.1, z: -.1 }, { w: .06, h: .36, d: .22, c: o.crest, x: 0, y: 3.3, z: -.25, rx: -.5 });  // 盔纓
      if (o.weapon === 'lance') R.push({ w: .06, h: .06, d: 3.2, c: WOOD_D, x: -.36, y: 2.1, z: .9 }, { w: .08, h: .08, d: .4, c: 0xdfe3e6, x: -.36, y: 2.1, z: 2.6 }, { w: .14, h: .14, d: .12, c: 0x2a1a14, x: -.36, y: 2.1, z: 2.32 });
      if (o.weapon === 'bow') R.push({ w: .06, h: 1.1, d: .06, c: 0x4a2a18, x: .42, y: 2.2, z: .45, rz: .3 }, { w: .3, h: .5, d: .16, c: 0x5a3a20, x: -.32, y: 1.6, z: -.3 });
      if (o.weapon === 'lanceUp') R.push({ w: .06, h: 3.2, d: .06, c: WOOD_D, x: -.36, y: 2.6, z: .3 }, { w: .08, h: .4, d: .08, c: 0xdfe3e6, x: -.36, y: 4.3, z: .3 }, { w: .14, h: .12, d: .14, c: RED, x: -.36, y: 4.05, z: .3 });
      if (o.shield) R.push({ w: .08, h: .7, d: .5, c: o.shield, x: .5, y: 2.0, z: .25 }, { w: .1, h: .22, d: .22, c: GOLD, x: .55, y: 2.0, z: .25 });
      return { horse: P, man: R };
    }
    // 只要馬（兵車、畜群用）：朝 +X；bare＝沒有鞍
    function horse(col, o = {}) {
      const P = riderParts({ horse: col, pad: o.pad || RED }).horse.filter(p => !(o.bare && (p.c === (o.pad || RED) && p.d === 1.15 || p.c === 0x2a1a10 && p.d === .8)));
      const w = new T.Group(); const g = fromParts(P); g.rotation.y = Math.PI / 2; w.add(g); w.userData.body = g; return w;
    }
    // 只要人（坐姿，鞍面高 2.3，給兵車上的弩手用）：朝 +X
    function rider(side, kind) {
      const mk = (LOOK[side] || LOOK.xn)[kind] || LOOK.han.ride; const P = riderParts(mk(0)).man;
      const w = new T.Group(); const g = fromParts(P); g.rotation.y = Math.PI / 2; g.position.y = 2.3 - 1.66; w.add(g); return w;
    }
    function fromParts(parts) {
      const g = new T.Group(), pivs = {};
      for (const p of parts) {
        const m = new T.Mesh(BOXG, M(p.c)); m.scale.set(p.w, p.h, p.d); m.castShadow = true; m.receiveShadow = true;
        if (p.rx || p.ry || p.rz) { m.rotation.order = 'YXZ'; m.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); }
        if (p.piv) { let pv = pivs[p.piv]; if (!pv) { const [x, y, z] = PIV[p.piv]; pv = new T.Group(); pv.position.set(x, y, z); pv.userData.keepGroup = true; pv.userData.leg = { off: LEGOFF[p.piv] || 0 }; g.add(pv); pivs[p.piv] = pv; } m.position.set(p.x - pv.position.x, p.y - pv.position.y, p.z - pv.position.z); pv.add(m); }
        else { m.position.set(p.x, p.y, p.z); g.add(m); }
      }
      return g;
    }
    const HAN = { tunic: 0x7f3426, arm: 0x6e2a20, legs: 0x2c2420, chest: 0x9a3a2c, helm: 'cone', helmC: 0x3a2a24 };
    const LOOK = {
      han: {
        ride: s => ({ ...HAN, horse: [0x6a4a30, 0x8a6a48][s], weapon: 'bow', crest: RED }),                          // 輕裝弓騎
        blade: s => ({ ...HAN, horse: [0x5a3a28, 0x3a2a20][s], weapon: 'lanceUp', shield: 0x8a2a22, crest: RED }),     // 長戟突騎
        armor: s => ({ ...HAN, horse: 0x2a2420, barding: 0x5a5f62, bardTrim: 0x2e3236, chest: 0x6a7074, helmC: 0x4a5054, weapon: 'lance', crest: RED }), // 人馬披甲
        cart: s => ({ ...HAN, horse: [0x6a4a30, 0x8a6a48][s], weapon: 'lanceUp', crest: RED }),
      },
      xn: {
        bow: s => ({ horse: [0x9a7048, 0x6a4a30][s], tunic: 0x8a6a3a, arm: 0x7a5a30, legs: 0x4a3a28, helm: 'fur', helmC: 0x5a4028, weapon: 'bow', pad: 0x2a4a8a }),
        chief: s => ({ horse: 0xe8e0d0, tunic: 0x6a3a2a, arm: 0x5a3020, legs: 0x3a2a20, chest: 0x8a6a3a, helm: 'fur', helmC: 0x3a2a24, weapon: 'lanceUp', pad: 0x2a4a8a, skin: 0xcfa070 }), // 首領：白馬
      },
    };
    // 騎兵＝馬＋人（方塊風）。朝 +X。回傳烘焙後的 group（每種材質一個網格；馬腿保留成可動的小組）
    function cavalry(side, kind, seed = 0) {
      const mk = (LOOK[side] || LOOK.xn)[kind] || (side === 'han' ? LOOK.han.blade : LOOK.xn.bow);
      const pp = riderParts(mk(seed % 2)); const w = new T.Group(); const g = fromParts(pp.horse.concat(pp.man)); g.rotation.y = Math.PI / 2; w.add(g);
      const out = bake(w); out.userData.kind = kind; out.userData.side = side;
      return out;
    }
    // ---------- 武剛車 ----------
    // 木製車廂（弧形頂篷）、兩側豎起的大盾牆、兩個大輻輪、前方雙馬拉車、車上一名弩手、車尾一面旗。
    function wuGangCart() {
      const g = new T.Group(), wood = M(pal.wood), wood2 = M(pal.wood2 || 0x7a5a3a), red = M(pal.shield || 0x8a2a22), iron = M(0x4a4a50, { metalness: .5, roughness: .5 }), gold = M(0xd8b060);
      mesh(g, geo('cf', () => new T.BoxGeometry(3.6, .25, 2.0)), wood, 0, 1.3, 0);
      mesh(g, geo('cb', () => new T.BoxGeometry(3.1, 1.1, 1.6)), wood2, 0, 1.95, 0);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) mesh(g, geo('crib', () => new T.BoxGeometry(.1, 1.2, .1)), wood, -1.4 + i * .7, 1.95, s * .82);
      for (const s of [-1, 1]) mesh(g, geo('crail', () => new T.BoxGeometry(3.1, .1, .12)), wood, 0, 2.55, s * .82);
      const roof = mesh(g, geo('croof', () => new T.CylinderGeometry(.82, .82, 3.2, 14, 1, true, 0, Math.PI)), M(pal.canopy || 0xb8a070, { side: T.DoubleSide }), 0, 2.6, 0); roof.rotation.z = Math.PI / 2;
      for (let i = 0; i < 5; i++) mesh(g, geo('chp', () => new T.TorusGeometry(.84, .035, 5, 16, Math.PI)), wood, -1.4 + i * .7, 2.6, 0).rotation.y = Math.PI / 2;
      // 盾牆：兩側各四面豎盾（紅底金釘），略向外斜
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -1.2 + i * .8; const sh = mesh(g, geo('csh', () => new T.BoxGeometry(.74, 1.5, .1)), red, x, 2.7, s * 1.06); sh.rotation.x = s * -.16; ball(g, V(x, 2.7, s * 1.13), .09, gold, 6); mesh(g, geo('cshr', () => new T.BoxGeometry(.78, 1.54, .04)), M(0x3a2418), x, 2.7, s * 1.0).rotation.x = s * -.16; }
      // 車輪：大輻輪
      for (const s of [-1, 1]) { const wg = new T.Group(); wg.position.set(0, 1.1, s * 1.18); g.add(wg);
        mesh(wg, geo('rim', () => new T.TorusGeometry(1.05, .12, 8, 28)), wood, 0, 0, 0); mesh(wg, geo('rim2', () => new T.TorusGeometry(1.17, .05, 6, 28)), iron, 0, 0, 0); mesh(wg, geo('hub', () => new T.CylinderGeometry(.2, .2, .4, 10)), iron, 0, 0, 0).rotation.x = Math.PI / 2;
        for (let i = 0; i < 10; i++) mesh(wg, geo('spk', () => new T.BoxGeometry(.08, 2.0, .07)), wood, 0, 0, 0).rotation.z = i * Math.PI / 10; }
      mesh(g, geo('axle', () => new T.CylinderGeometry(.1, .1, 2.7, 8)), iron, 0, 1.1, 0).rotation.x = Math.PI / 2;
      // 轅、軛與兩匹駕馬
      limb(g, V(1.7, 1.3, 0), V(4.4, 1.9, 0), .08, .07, wood, 7);
      mesh(g, geo('yoke', () => new T.BoxGeometry(.12, .12, 2.2)), wood, 4.3, 2.0, 0);
      for (const s of [-1, 1]) { const h = horse(pal.horseHan, { mane: 0x1e1612, bare: true }); h.position.set(4.7, 0, s * 1.0); g.add(h); }
      // 弩手站在車廂前端，弩橫置
      const bm = rider('han', 'ride'); bm.position.set(1.35, -.95, 0); bm.scale.setScalar(.95); g.add(bm);
      // 旗
      const pole = mesh(g, geo('cpole', () => new T.CylinderGeometry(.05, .05, 3.8, 5)), wood, -1.55, 3.6, .6);
      const flag = mesh(g, geo('cflag', () => new T.PlaneGeometry(1.5, .95)), M(pal.han, { side: T.DoubleSide }), -2.3, 5.0, .6); flag.userData.keep = true; flag.userData.flag = true;
      const out = bake(g); out.userData.kind = 'cart';
      return out;
    }
    // ---------- 畜群：羊群、馬群、一頂氈帳、一名牧人 ----------
    function herd(seed = 0) {
      const g = new T.Group(), wool = M(pal.sheep || 0xe8e4d8), dark = M(0x2a2420);
      const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453; return s - Math.floor(s); };
      for (let k = 0; k < 16; k++) { const a = h(k, 1) * 6.28, r = Math.sqrt(h(k, 2)) * 5.5, x = Math.cos(a) * r, z = Math.sin(a) * r * .7, ry = h(k, 3) * 6;
        const b = mesh(g, geo('sheep', () => new T.SphereGeometry(.5, 9, 7)), wool, x, .6, z); b.scale.set(1.3, .95, .9); b.rotation.y = ry;
        const fx = Math.cos(ry), fz = -Math.sin(ry);
        const hd = mesh(g, geo('sheephd', () => new T.BoxGeometry(.34, .3, .26)), dark, x + fx * .7, .7, z + fz * .7); hd.rotation.y = ry;
        for (const s of [-1, 1]) mesh(g, geo('sheepear', () => new T.BoxGeometry(.08, .06, .16)), dark, x + fx * .62 - fz * s * .18, .78, z + fz * .62 + fx * s * .18);
        for (const [lx, lz] of [[.3, .22], [.3, -.22], [-.3, .22], [-.3, -.22]]) mesh(g, geo('sheepleg', () => new T.CylinderGeometry(.05, .05, .45, 4)), dark, x + lx * fx - lz * fz, .22, z + lx * fz + lz * fx); }
      for (let k = 0; k < 4; k++) { const hz = horse(k % 2 ? 0x5a4030 : 0x8a6a48, { mane: 0x1e1612, bare: true }); hz.position.set(-6 + k * 2.2, 0, 4.5 + h(k, 5) * 2); hz.rotation.y = h(k, 6) * 2 - 1; hz.scale.setScalar(.8); g.add(hz); }
      mesh(g, geo('yurt1', () => new T.CylinderGeometry(1.6, 1.6, 1.3, 16)), M(pal.felt || 0xe4dcc8), 5.5, .65, -3); mesh(g, geo('yurt2', () => new T.ConeGeometry(1.75, 1.1, 16)), M(pal.felt || 0xe4dcc8), 5.5, 1.85, -3);
      mesh(g, geo('yurtd', () => new T.BoxGeometry(.1, .9, .7)), M(0x6a3a22), 3.95, .5, -3);
      // 牧人（站著，拿杆）
      const p = new T.Group(); p.position.set(3.2, 0, 1); g.add(p);
      for (const s of [-1, 1]) limb(p, V(0, .95, s * .12), V(0, .05, s * .15), .1, .08, M(0x4a3a30));
      mesh(p, lathe('ptorso', [[.2, 0], [.27, .3], [.3, .6], [.18, .72]], 10), M(0x6a5a48), 0, .95, 0);
      ball(p, V(0, 1.85, 0), .2, M(0xc89a70), 10); mesh(p, geo('phat', () => new T.ConeGeometry(.24, .45, 9)), M(0x4a3426), 0, 2.15, 0);
      limb(p, V(0, 1.6, .25), V(.35, 1.3, .3), .07, .06, M(0x6a5a48)); limb(p, V(0, 1.6, -.25), V(.3, 1.2, -.2), .07, .06, M(0x6a5a48));
      mesh(p, geo('ppole', () => new T.CylinderGeometry(.03, .03, 3.2, 4)), M(pal.wood), .38, 1.6, .3);
      const out = bake(g); out.userData.kind = 'herd';
      return out;
    }
    // ---------- 城寨（窴顏山趙信城）：土城牆、角樓、城內糧倉 ----------
    function city(size = 7) {
      const g = new T.Group(), wall = M(pal.wall || 0xa89478), roofM = M(pal.roof || 0x5a3a2a), gran = M(0xc8a868);
      for (const [dx, dz, w, d] of [[0, -size, 2 * size, 1.0], [0, size, 2 * size, 1.0], [-size, 0, 1.0, 2 * size], [size, 0, 1.0, 2 * size]]) { mesh(g, geo('cw' + w + d, () => new T.BoxGeometry(w, 2.4, d)), wall, dx, 1.2, dz);
        for (let i = -size + 1; i < size; i += 1.4) mesh(g, geo('crn', () => new T.BoxGeometry(.6, .5, .6)), wall, w > d ? dx + i : dx, 2.65, w > d ? dz : dz + i); }
      for (const [dx, dz] of [[-size, -size], [size, -size], [-size, size], [size, size]]) { mesh(g, geo('ct', () => new T.BoxGeometry(2.0, 3.8, 2.0)), wall, dx, 1.9, dz); mesh(g, geo('ctr', () => new T.ConeGeometry(1.7, 1.0, 4)), roofM, dx, 4.3, dz).rotation.y = Math.PI / 4; }
      mesh(g, geo('cg', () => new T.BoxGeometry(2.4, 1.8, 1.4)), M(0x4a3020), 0, .9, size);
      mesh(g, geo('cgt', () => new T.BoxGeometry(3.2, 1.4, 2.2)), wall, 0, 3.0, size); mesh(g, geo('cgtr', () => new T.ConeGeometry(2.2, 1.0, 4)), roofM, 0, 4.1, size).rotation.y = Math.PI / 4;
      for (let i = 0; i < 3; i++) { const x = -3.6 + i * 3.6; mesh(g, geo('gr1', () => new T.CylinderGeometry(1.25, 1.35, 1.9, 12)), gran, x, .95, -1.8); mesh(g, geo('gr2', () => new T.ConeGeometry(1.5, 1.1, 12)), roofM, x, 2.4, -1.8); }
      for (let i = 0; i < 3; i++) { mesh(g, geo('hs1', () => new T.BoxGeometry(2.2, 1.2, 1.6)), wall, -3 + i * 3, .6, 3); mesh(g, geo('hs2', () => new T.ConeGeometry(1.6, .8, 4)), roofM, -3 + i * 3, 1.6, 3).rotation.y = Math.PI / 4; }
      return bake(g);
    }
    // ---------- 塞口：關樓 ----------
    function gateTower() {
      const g = new T.Group(), wall = M(pal.wall || 0xa89478);
      mesh(g, geo('gt', () => new T.BoxGeometry(3.6, 4.4, 3.6)), wall, 0, 2.2, 0);
      mesh(g, geo('gtr', () => new T.BoxGeometry(4.6, .6, 4.6)), M(pal.roof || 0x5a3a2a), 0, 4.7, 0);
      mesh(g, geo('gth', () => new T.BoxGeometry(2.8, 1.5, 2.8)), M(0x8a3a2a), 0, 5.7, 0);
      for (let i = 0; i < 4; i++) mesh(g, geo('gtp', () => new T.BoxGeometry(.2, 1.5, .2)), M(0x3a2418), (i % 2 ? 1.3 : -1.3), 5.7, (i > 1 ? 1.3 : -1.3));
      mesh(g, geo('gthr', () => new T.ConeGeometry(2.6, 1.1, 4)), M(0x3a2a2a), 0, 6.95, 0).rotation.y = Math.PI / 4;
      mesh(g, geo('gtd', () => new T.BoxGeometry(1.5, 2.4, .4)), M(0x3a2418), 0, 1.2, 1.85);
      const pole = mesh(g, geo('gpole', () => new T.CylinderGeometry(.05, .05, 4, 5)), M(0x5a3a22), 1.6, 8.0, -1.6);
      const flag = mesh(g, geo('gflag', () => new T.PlaneGeometry(1.6, 1.0)), M(pal.han, { side: T.DoubleSide }), 2.4, 9.4, -1.6); flag.userData.keep = true; flag.userData.flag = true;
      return bake(g);
    }
    // ---------- 單于庭：一圈大氈帳與黑纛 ----------
    function ordu() {
      const g = new T.Group(), felt = M(pal.felt || 0xe4dcc8), trim = M(0x8a3a2a);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = i ? 6.5 : 0, s = i ? 1 : 1.6, x = Math.cos(a) * r, z = Math.sin(a) * r * .8;
        mesh(g, geo('y1' + s, () => new T.CylinderGeometry(1.5 * s, 1.5 * s, 1.2 * s, 16)), felt, x, .6 * s, z); mesh(g, geo('y2' + s, () => new T.ConeGeometry(1.65 * s, 1.0 * s, 16)), felt, x, 1.7 * s, z); mesh(g, geo('y3' + s, () => new T.TorusGeometry(1.5 * s, .08, 6, 20)), trim, x, 1.1 * s, z).rotation.x = Math.PI / 2;
        mesh(g, geo('yd' + s, () => new T.BoxGeometry(.1, .8 * s, .6 * s)), M(0x6a3a22), x + 1.5 * s, .4 * s, z); }
      mesh(g, geo('op', () => new T.CylinderGeometry(.08, .08, 7, 6)), M(pal.wood), 0, 5.2, 0);
      const tug = mesh(g, geo('otug', () => new T.ConeGeometry(.5, 1.6, 8)), M(0x2a2420), 0, 8.8, 0); tug.rotation.x = Math.PI;
      return bake(g);
    }
    // ---------- 樹（河邊的胡楊）與石 ----------
    function tree(seed = 0) {
      const g = new T.Group(), h = (a) => { const s = Math.sin(a * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
      const H = 3.5 + h(1) * 2;
      limb(g, V(0, 0, 0), V(.2, H * .55, .1), .22, .14, M(0x5a4634), 7);
      for (let i = 0; i < 4; i++) { const a = h(i + 2) * 6.28, p = V(Math.cos(a) * (.6 + h(i + 9)), H * .55 + h(i + 5) * H * .3, Math.sin(a) * (.6 + h(i + 7))); limb(g, V(.2, H * .55, .1), p, .1, .05, M(0x5a4634), 5); ball(g, p, .9 + h(i + 3) * .7, M(pal.leaf || 0xc8a040), 8).scale.set(1, .8, 1); }
      ball(g, V(.2, H * .8, .1), 1.3, M(pal.leaf || 0xc8a040), 9).scale.set(1.1, .85, 1.1);
      return bake(g);
    }
    function rock(seed = 0) { const g = new T.Group(); const r = mesh(g, geo('rock', () => new T.DodecahedronGeometry(1, 0)), M(pal.rock || 0x7a7068)); r.scale.set(1 + (seed % 3) * .3, .6 + (seed % 2) * .3, .9); r.rotation.set(seed, seed * .7, 0); return bake(g); }
    return { horse, rider, cavalry, wuGangCart, herd, city, gateTower, ordu, tree, rock, bake };
  }
  root.CSModels = { makeModels };
})(typeof window !== 'undefined' ? window : globalThis);
