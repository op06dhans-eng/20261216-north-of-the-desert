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
      src.traverse(o => { if (!o.isMesh) return; if (o.userData.keep) { keep.push(o); return; }
        let g = o.geometry; if (g.index) g = g.toNonIndexed(); else g = g.clone();
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const key = o.material.uuid; if (!buckets.has(key)) buckets.set(key, { m: o.material, gs: [] }); buckets.get(key).gs.push(g); });
      const out = new T.Group(); out.userData = src.userData;
      for (const { m, gs } of buckets.values()) {
        let n = 0; for (const g of gs) n += g.attributes.position.count;
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let off = 0;
        for (const g of gs) { pos.set(g.attributes.position.array, off * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3); off += g.attributes.position.count; }
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(pos, 3)); bg.setAttribute('normal', new T.BufferAttribute(nor, 3));
        const mm = new T.Mesh(bg, m); mm.castShadow = true; mm.receiveShadow = true; out.add(mm);
        if (outline) { const og = bg.clone(); const p = og.attributes.position, nn = og.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + nn.getX(i) * .045, p.getY(i) + nn.getY(i) * .045, p.getZ(i) + nn.getZ(i) * .045); out.add(new T.Mesh(og, outlineMat())); }
      }
      for (const o of keep) { const w = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld); const c = new T.Mesh(o.geometry, o.material); w.decompose(c.position, c.quaternion, c.scale); c.userData = o.userData; c.castShadow = true; out.add(c); if (o.userData.flag) out.userData.flag = c; }
      return out;
    }
    let _om; const outlineMat = () => (_om ||= new T.MeshBasicMaterial({ color: 0x241a12, side: T.BackSide }));

    // ---------- 馬 ----------
    // 身長約 3.4、肩高約 2.2。朝 +X 前進。
    function horse(col, o = {}) {
      const g = new T.Group(), hm = M(col), dark = M(o.mane || 0x1e1612), hoof = M(0x2a2420), tack = M(o.saddle || 0x6b3a1e);
      // 軀幹：旋成體（胸寬、腹略收、臀圓），沿 X
      const body = mesh(g, lathe('hbody', [[.05, -1.75], [.42, -1.6], [.66, -1.2], [.7, -.6], [.62, 0], [.6, .5], [.7, 1.0], [.58, 1.45], [.2, 1.7], [.02, 1.75]], 16, 'x'), hm, 0, 1.5, 0); body.scale.set(1, 1, .82);
      // 胸前隆起
      const chest = ball(g, V(1.45, 1.35, 0), .5, hm, 10); chest.scale.set(.9, 1.1, .75);
      // 脖子：由肩斜上，再彎向頭
      limb(g, V(1.25, 1.75, 0), V(2.05, 2.85, 0), .4, .28, hm, 10);
      ball(g, V(2.05, 2.85, 0), .28, hm, 9);
      // 頭：顱＋面＋嘴，朝前下方（頭組的 +y 指向前下，-x 是頭頂那一側）
      const hd = new T.Group(); hd.position.set(2.1, 2.85, 0); hd.rotation.z = -2.0; g.add(hd);
      const skull = ball(hd, V(0, 0, 0), .3, hm, 10); skull.scale.set(1.0, .9, .85);
      mesh(hd, lathe('hface', [[.3, 0], [.26, .35], [.22, .7], [.2, .95]], 10), hm, 0, .45, 0);
      const muz = ball(hd, V(0, 1.0, 0), .21, M(0xd9c8b0), 8); muz.scale.set(.85, .8, 1);
      for (const s of [-1, 1]) { ball(hd, V(-.2, .25, s * .2), .055, M(0x111111), 6); ball(hd, V(-.1, 1.02, s * .1), .035, M(0x3a2a24), 5);  // 眼、鼻孔
        const ear = mesh(hd, geo('hear', () => new T.ConeGeometry(.08, .3, 5)), hm, -.3, -.05, s * .14); ear.rotation.z = Math.PI / 2 - .2; ear.rotation.x = s * .35; }
      mesh(hd, geo('hbit', () => new T.TorusGeometry(.2, .03, 5, 12)), dark, .1, .9, 0);
      mesh(hd, geo('hmn2', () => new T.BoxGeometry(.3, .26, .14)), dark, -.32, -.15, 0).rotation.z = .4;   // 額毛
      // 額毛與鬃（沿脖子上緣一排）
      for (let i = 0; i < 6; i++) { const t = i / 5; const p = V(1.25 + .8 * t, 1.75 + 1.1 * t, 0); const mn = mesh(g, geo('hmn', () => new T.BoxGeometry(.22, .34, .12)), dark, p.x - .18, p.y + .32, p.z); mn.rotation.z = -.9; }
      // 四腿：前腿略向前直立，後腿有飛節
      const leg = (x0, z0, back) => {
        const hip = V(x0, 1.25, z0), knee = V(x0 + (back ? -.28 : .05), .72, z0), hock = V(x0 + (back ? -.12 : .08), .3, z0), toe = V(x0 + (back ? -.02 : .1), .02, z0);
        limb(g, hip, knee, .17, .11, hm); ball(g, knee, .11, hm, 7); limb(g, knee, hock, .1, .08, hm); limb(g, hock, toe, .08, .1, hm);
        mesh(g, geo('hhoof', () => new T.CylinderGeometry(.11, .12, .12, 7)), hoof, toe.x, .06, toe.z);
      };
      leg(.95, .3, 0); leg(.95, -.3, 0); leg(-.95, .32, 1); leg(-.95, -.32, 1);
      // 尾巴：垂下再微揚
      limb(g, V(-1.7, 1.75, 0), V(-2.1, .75, 0), .1, .18, dark);
      // 鞍、鞍墊、肚帶、韁繩
      if (!o.bare) { mesh(g, geo('hpad', () => new T.BoxGeometry(1.05, .12, 1.25)), M(o.padCol || 0x8a2a22), .05, 2.1, 0);
      mesh(g, geo('hsad', () => new T.BoxGeometry(.78, .2, .72)), tack, .05, 2.22, 0);
      mesh(g, geo('hsadf', () => new T.BoxGeometry(.12, .3, .5)), tack, .42, 2.36, 0); mesh(g, geo('hsadf', () => new T.BoxGeometry(.12, .3, .5)), tack, -.32, 2.36, 0); }
      mesh(g, geo('hgirth', () => new T.TorusGeometry(.66, .035, 5, 16)), tack, .05, 1.5, 0).rotation.y = Math.PI / 2;
      limb(g, V(2.85, 2.55, .12), V(1.0, 2.35, .25), .02, .02, dark, 4); limb(g, V(2.85, 2.55, -.12), V(1.0, 2.35, -.25), .02, .02, dark, 4);
      g.userData.body = body;
      return g;
    }
    // ---------- 人（騎在馬上，鞍面高 2.3） ----------
    // 身高約 1.7（坐姿頭頂約 3.75）。有脖子、肩、上下臂、手、大小腿、靴。
    function rider(side, kind, pose) {
      const g = new T.Group(), skin = M(side === 'han' ? 0xd8b48e : 0xc89a70), team = side === 'han' ? pal.han : pal.xn;
      const coat = kind === 'armor' ? M(0x3e434c, { metalness: .55, roughness: .4 }) : kind === 'guide' ? M(0x8a6a46) : side === 'han' ? M(team) : M(0x6a5240);
      const trousers = M(side === 'han' ? 0x4a3a30 : 0x3a2e26), boot = M(0x2a2018), steel = M(0xc8ccd4, { metalness: .7, roughness: .3 }), wood = M(0x5a3a22), redM = M(0xc8302a), gold = M(0xd8b060);
      const Y0 = 2.3;  // 鞍面
      // 大腿向前下、小腿向下，腳踩鐙
      for (const s of [-1, 1]) { const hip = V(-.05, Y0 + .05, s * .22), knee = V(.42, Y0 - .45, s * .5), ankle = V(.3, Y0 - 1.15, s * .55);
        limb(g, hip, knee, .13, .11, trousers); ball(g, knee, .11, trousers, 7); limb(g, knee, ankle, .1, .09, trousers); const bt = mesh(g, geo('boot', () => new T.BoxGeometry(.32, .14, .16)), boot, ankle.x + .06, ankle.y - .05, ankle.z); mesh(g, geo('stir', () => new T.TorusGeometry(.12, .02, 5, 10)), steel, ankle.x, ankle.y - .06, ankle.z).rotation.y = Math.PI / 2; }
      // 軀幹：腰細肩寬，略前傾
      const torso = mesh(g, lathe('rtorso', [[.2, 0], [.27, .15], [.26, .4], [.3, .62], [.34, .8], [.2, .9]], 12), coat, 0, Y0, 0); torso.rotation.z = -.08;
      // 札甲：一圈圈甲片（鐵甲騎），或皮甲胸片（刀戟、騎射）
      if (kind === 'armor') for (let i = 0; i < 5; i++) mesh(g, geo('lam', () => new T.TorusGeometry(.29, .03, 4, 14)), M(0x2b2f36), 0, Y0 + .18 + i * .14, 0).rotation.x = Math.PI / 2;
      if (kind === 'blade' || kind === 'ride') { const bp = mesh(g, geo('bplate', () => new T.BoxGeometry(.22, .5, .5)), M(0x7a4a2a), .22, Y0 + .5, 0); for (let i = 0; i < 3; i++) mesh(g, geo('bstrip', () => new T.BoxGeometry(.04, .06, .5)), M(0x4a2a18), .34, Y0 + .32 + i * .16, 0); }
      if (side === 'xn') { mesh(g, geo('xfur', () => new T.TorusGeometry(.3, .07, 6, 14)), M(0xd8c8a8), 0, Y0 + .85, 0).rotation.x = Math.PI / 2;  // 毛領
        mesh(g, geo('xbelt', () => new T.TorusGeometry(.27, .04, 5, 14)), M(0x3a2418), 0, Y0 + .2, 0).rotation.x = Math.PI / 2; }
      // 肩、脖子、頭
      const shL = V(.02, Y0 + .85, .3), shR = V(.02, Y0 + .85, -.3);
      ball(g, shL, .13, coat, 7); ball(g, shR, .13, coat, 7);
      limb(g, V(0, Y0 + .88, 0), V(.02, Y0 + 1.05, 0), .09, .09, skin, 6);
      const head = ball(g, V(.03, Y0 + 1.25, 0), .2, skin, 12); head.scale.set(.95, 1.05, .9);
      for (const s of [-1, 1]) ball(g, V(.2, Y0 + 1.28, s * .08), .028, M(0x111111), 5);   // 眼睛
      ball(g, V(.22, Y0 + 1.2, 0), .035, skin, 5);                                           // 鼻
      mesh(g, geo('brow', () => new T.BoxGeometry(.04, .025, .22)), M(0x2a1a10), .19, Y0 + 1.34, 0);
      if (kind === 'guide' || (side === 'xn' && pose === 1)) ball(g, V(.17, Y0 + 1.1, 0), .09, M(0x2a1a10), 6).scale.set(.8, 1.1, 1); // 鬍子
      // 頭盔／帽
      if (side === 'han') {
        if (kind === 'guide') { ball(g, V(.03, Y0 + 1.33, 0), .22, M(0x5a4030), 10).scale.set(1, .8, 1); mesh(g, geo('gfur', () => new T.TorusGeometry(.21, .07, 6, 14)), M(0x8a7050), .03, Y0 + 1.3, 0).rotation.x = Math.PI / 2; }
        else { const hm = kind === 'armor' ? M(0x3e434c, { metalness: .6, roughness: .35 }) : M(0x6a4a2a);
          mesh(g, geo('helm', () => new T.SphereGeometry(.23, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55)), hm, .03, Y0 + 1.3, 0);
          mesh(g, geo('helmb', () => new T.CylinderGeometry(.25, .25, .06, 12)), M(0x2a2420), .03, Y0 + 1.3, 0);
          if (kind === 'armor') for (const s of [-1, 1]) mesh(g, geo('cheek', () => new T.BoxGeometry(.18, .26, .06)), hm, .05, Y0 + 1.15, s * .2);  // 護頰
          const pl = limb(g, V(-.02, Y0 + 1.52, 0), V(-.2, Y0 + 1.95, 0), .03, .07, redM, 6); ball(g, V(-.22, Y0 + 1.98, 0), .09, redM, 6);     // 紅纓
        }
      } else {
        mesh(g, geo('xhat', () => new T.ConeGeometry(.24, .5, 10)), M(0x4a3426), .02, Y0 + 1.62, 0);
        mesh(g, geo('xhat2', () => new T.TorusGeometry(.22, .09, 6, 14)), M(0xd8c8a8), .02, Y0 + 1.4, 0).rotation.x = Math.PI / 2;
        limb(g, V(-.1, Y0 + 1.2, .18), V(-.22, Y0 + .75, .3), .035, .03, M(0x1a1210), 4); limb(g, V(-.1, Y0 + 1.2, -.18), V(-.22, Y0 + .75, -.3), .035, .03, M(0x1a1210), 4);  // 辮子
      }
      // 手臂與兵器（依兵種擺姿勢）
      const arm = (sh, elb, hand, m) => { limb(g, sh, elb, .09, .08, m); ball(g, elb, .08, m, 6); limb(g, elb, hand, .08, .07, m); ball(g, hand, .085, skin, 7); };
      const sleeve = kind === 'armor' ? M(0x4a3a30) : coat;
      if (kind === 'ride' || kind === 'bow') {
        // 左手持弓向前伸直，右手拉弦到頰邊
        const hl = V(.95, Y0 + .95, .05), hr = V(.05, Y0 + 1.15, -.1);
        arm(shL, V(.5, Y0 + .9, .3), hl, sleeve); arm(shR, V(-.25, Y0 + 1.0, -.45), hr, sleeve);
        const bow = mesh(g, geo('bow', () => new T.TorusGeometry(.72, .035, 6, 18, Math.PI * 1.05)), wood, hl.x, hl.y, hl.z); bow.rotation.y = Math.PI / 2; bow.rotation.z = Math.PI / 2 - .08;
        limb(g, V(hl.x - .02, hl.y + .7, hl.z), hr, .012, .012, M(0xe8e0c8), 3); limb(g, V(hl.x - .02, hl.y - .7, hl.z), hr, .012, .012, M(0xe8e0c8), 3);
        limb(g, hr, V(hl.x + .45, hl.y, hl.z), .02, .02, wood, 4); mesh(g, geo('arwt', () => new T.ConeGeometry(.045, .18, 5)), steel, hl.x + .5, hl.y, hl.z).rotation.z = -Math.PI / 2;
        const qv = mesh(g, geo('qv', () => new T.CylinderGeometry(.13, .11, .85, 8)), M(0x7a5a3a), -.35, Y0 + .35, -.45); qv.rotation.x = .35; qv.rotation.z = .5;
        for (let i = 0; i < 4; i++) limb(g, V(-.5 + i * .06, Y0 + .7, -.6 - i * .04), V(-.62 + i * .06, Y0 + 1.05, -.66 - i * .04), .018, .018, M(0xe8e0c8), 3);
        if (kind === 'bow') { const sab = mesh(g, geo('sab', () => new T.BoxGeometry(.06, .95, .13)), steel, -.22, Y0 + .1, .42); sab.rotation.x = .35; sab.rotation.z = .25; mesh(g, geo('sabh', () => new T.CylinderGeometry(.04, .04, .22, 6)), wood, -.1, Y0 + .6, .35).rotation.z = .25; }
      } else if (kind === 'blade' || kind === 'armor') {
        // 右手持戟，戟桿斜向前上；左手持韁（鐵甲）或持盾（刀戟）
        const hr = V(.55, Y0 + .55, -.42), hl = V(.5, Y0 + .7, .4);
        arm(shR, V(.15, Y0 + .45, -.5), hr, sleeve); arm(shL, V(.25, Y0 + .55, .55), hl, sleeve);
        const base = V(hr.x - .9, hr.y - .9, hr.z), tipd = V(hr.x + 1.6, hr.y + 2.6, hr.z);
        limb(g, base, tipd, .04, .035, wood, 6);
        const d = tipd.clone().sub(base).normalize(), tip = tipd.clone().add(d.clone().multiplyScalar(.35));
        const sp = mesh(g, geo('jit', () => new T.ConeGeometry(.07, .7, 6)), steel, 0, 0, 0); sp.position.copy(tip); sp.quaternion.setFromUnitVectors(V(0, 1, 0), d);
        const br = mesh(g, geo('jib', () => new T.BoxGeometry(.5, .14, .04)), steel, 0, 0, 0); br.position.copy(tipd).sub(d.clone().multiplyScalar(.3)).add(V(.22, 0, 0)); br.quaternion.setFromUnitVectors(V(0, 1, 0), d);
        ball(g, tipd.clone().sub(d.clone().multiplyScalar(.45)), .12, redM, 6);
        if (kind === 'blade') { const sh = mesh(g, geo('shd', () => new T.BoxGeometry(.1, .95, .62)), M(pal.shield || 0x8a2a22), hl.x + .08, hl.y, hl.z + .12); sh.rotation.y = .25; ball(g, V(hl.x + .15, hl.y, hl.z + .14), .09, gold, 6); }
        else limb(g, hl, V(1.1, Y0 + .3, .25), .02, .02, M(0x1e1612), 4);
        const dao = mesh(g, geo('dao', () => new T.BoxGeometry(.07, 1.05, .15)), steel, -.3, Y0 + .05, .35); dao.rotation.x = .3; dao.rotation.z = .15;
        mesh(g, geo('daor', () => new T.TorusGeometry(.08, .022, 5, 10)), gold, -.2, Y0 + .62, .2);
      } else {
        // 嚮導：右手向前指路，左手持韁
        const hr = V(.95, Y0 + 1.1, -.25), hl = V(.55, Y0 + .6, .3);
        arm(shR, V(.45, Y0 + 1.0, -.4), hr, sleeve); arm(shL, V(.25, Y0 + .5, .5), hl, sleeve);
        limb(g, hr, V(1.2, Y0 + 1.15, -.25), .03, .025, skin, 5);
        limb(g, hl, V(1.1, Y0 + .3, .2), .02, .02, M(0x1e1612), 4);
        mesh(g, geo('gbag', () => new T.SphereGeometry(.2, 8, 6)), M(0x8a7050), -.25, Y0 + .15, .4).scale.set(1, 1.3, .7);
      }
      // 披風（漢軍紅／鐵甲深色；匈奴皮袍下襬）
      const cape = mesh(g, geo('cape', () => new T.CylinderGeometry(.22, .55, 1.05, 10, 1, true, Math.PI * .5, Math.PI)), M(side === 'han' ? (kind === 'armor' ? 0x3a2a2a : 0x9a2a22) : 0x5a4636, { side: T.DoubleSide }), -.18, Y0 + .35, 0); cape.rotation.z = .3; cape.rotation.y = Math.PI / 2;
      return g;
    }
    // 騎兵＝馬＋人。回傳烘焙後的 group（每種材質一個網格）
    function cavalry(side, kind, seed = 0) {
      const g = new T.Group();
      const hcol = side === 'han' ? (kind === 'armor' ? 0x2a211c : kind === 'guide' ? 0x8a7050 : pal.horseHan) : pal.horseXn;
      const h = horse(hcol, { mane: 0x1e1612, padCol: side === 'han' ? 0x8a2a22 : 0x2a4a8a }); g.add(h);
      if (kind === 'armor') { // 馬鎧：當胸、身甲、面簾
        const am = M(0x3e434c, { metalness: .5, roughness: .45 });
        const bard = mesh(g, lathe('bard', [[.5, -1.3], [.74, -.9], [.76, -.2], [.72, .6], [.6, 1.2], [.3, 1.5]], 14, 'x'), am, 0, 1.55, 0); bard.scale.set(1, 1, .86);
        const champ = ball(g, V(1.5, 1.4, 0), .58, am, 10); champ.scale.set(.9, 1.1, .8);
        const neckg = limb(g, V(1.3, 1.9, 0), V(2.0, 2.9, 0), .44, .32, am, 10);
        for (let i = 0; i < 4; i++) mesh(g, geo('bardrow', () => new T.TorusGeometry(.74, .03, 4, 16)), M(0x2b2f36), -.8 + i * .5, 1.55, 0).rotation.y = Math.PI / 2;
        const chanfron = mesh(g, geo('chan', () => new T.BoxGeometry(.3, .9, .38)), am, 2.45, 2.65, 0); chanfron.rotation.z = -.95;
      }
      g.add(rider(side, kind, seed % 2));
      const out = bake(g); out.userData.kind = kind; out.userData.side = side;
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
