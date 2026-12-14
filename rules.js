// 出塞 —— 規則引擎（純邏輯，瀏覽器與 Node 共用）
// 一方是「南軍」（出塞遠征：車、騎、嚮導），一方是「北軍」（遊牧：弓騎、畜群）。
// 每局 8 回合，雙方秘密同時下令；兩局互換陣營，分數相加。
(function (root) {
  'use strict';
  const VERSION = 1;
  const DEFAULTS = {
    turns: 8, budget: 16, xnBows: 12, herds: 2,
    food: 3,            // 騎兵、嚮導隨身乾糧（回合）
    cartFood: 12,       // 每輛武剛車載的糧（回合數，分給附近的部隊）
    ring: 2,            // 車環：有武剛車在場（車不能主動衝進敵陣，所以一定是守），同一點位的南軍戰力 ×2
    wrap: 1.5,          // 合圍：從兩個以上方向同時到達（原地不動也算一個方向）
    hungry: 0.5,        // 斷糧戰力 ×0.5
    starve: 2,          // 斷糧滿幾回合就潰散
    hitW: 0.4,          // 敗方折損 = 勝方戰力 × 0.4
    hitL: 0.2,          // 勝方折損 = 敗方戰力 × 0.2
    blade: 1.5,         // 短兵：南軍勝且有刀戟騎在場，敗方折損 ×1.5；北軍被圍住逃不了就全滅
    scout: 3,           // 第幾回合結束時，南軍還沒看過任何畜群，就收到斥候回報
  };
  // 兵種：cost＝整軍點數，str＝戰力，sp＝每回合最多走幾格，see＝看得多遠
  const TYPES = {
    ride: { side: 'han', name: '邊郡騎射', short: '騎射', cost: 1, str: 0.6, sp: 2, see: 2, hits: 1 },
    blade: { side: 'han', name: '刀戟騎', short: '刀戟', cost: 2, str: 1.25, sp: 2, see: 1, hits: 1 },
    armor: { side: 'han', name: '鐵甲騎', short: '鐵甲', cost: 3, str: 1.5, sp: 2, see: 1, hits: 2 },
    cart: { side: 'han', name: '武剛車', short: '車', cost: 2, str: 1, sp: 1, see: 1, hits: 1 },
    guide: { side: 'han', name: '胡騎嚮導', short: '嚮導', cost: 1, str: 0, sp: 2, see: 1, hits: 1 },
    bow: { side: 'xn', name: '弓騎', short: '弓騎', cost: 0, str: 1, sp: 2, see: 1, hits: 1 },
    herd: { side: 'xn', name: '畜群', short: '畜群', cost: 0, str: 0, sp: 1, see: 0, hits: 0 },
  };
  const HAN_TYPES = ['ride', 'blade', 'armor', 'cart', 'guide'], XN_TYPES = ['bow', 'herd'];
  const N = (kind, x, y, name, real, lab) => ({ kind, x, y, name, real, lab });
  // 座標：左西右東、上北下南（畫布 800×440）
  const NODES = {
    gw: N('gate', 275, 396, '西路塞口', '定襄'), ge: N('gate', 525, 396, '東路塞口', '代郡'),
    dw: N('desert', 170, 296, '大漠西', '大漠西'), dc: N('desert', 400, 296, '大漠中', '大漠'), de: N('desert', 630, 296, '大漠東', '大漠東'),
    nw: N('north', 190, 186, '北原西', '衛青遇單于處'), nc: N('north', 400, 186, '北原中', '單于庭'), ne: N('north', 610, 186, '北原東', '左賢王部'),
    ty: N('city', 250, 80, '北方城寨', '窴顏山・趙信城'), lj: N('mount', 560, 80, '北山', '狼居胥山'),
  };
  const EDGES = [['gw', 'dw'], ['gw', 'dc'], ['ge', 'dc'], ['ge', 'de'], ['dw', 'dc'], ['dc', 'de'], ['dw', 'nw'], ['dc', 'nw'], ['dc', 'nc'], ['dc', 'ne'], ['de', 'ne'],
    ['nw', 'nc'], ['nc', 'ne'], ['nw', 'ty'], ['nc', 'ty'], ['nc', 'lj'], ['ne', 'lj']];
  const ADJ = {}; for (const k in NODES) ADJ[k] = [];
  for (const [a, b] of EDGES) { ADJ[a].push(b); ADJ[b].push(a); }
  const GATES = ['gw', 'ge'], NORTH = ['nw', 'nc', 'ne', 'ty', 'lj'], HERD_OK = ['nw', 'nc', 'ne', 'lj'], XN_OK = ['dw', 'dc', 'de', 'nw', 'nc', 'ne', 'ty', 'lj'];
  const other = s => (s === 'han' ? 'xn' : 'han');
  const sideName = s => (s === 'han' ? '南軍' : '北軍');
  const nodeName = (n, real) => (real ? NODES[n].real : NODES[n].name);
  const DIST = {};
  for (const a in NODES) { DIST[a] = { [a]: 0 }; const q = [a]; while (q.length) { const x = q.shift(); for (const y of ADJ[x]) if (!(y in DIST[a])) { DIST[a][y] = DIST[a][x] + 1; q.push(y); } } }
  const dist = (a, b) => DIST[a][b];
  const fmt = n => (Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : String(+n.toFixed(2)));
  const clone = o => JSON.parse(JSON.stringify(o));
  // 雙方的編成用 {type: 數量} 表示
  const countBy = L => { const c = {}; for (const u of L) c[u.t] = (c[u.t] || 0) + 1; return c; };
  const listStr = (c, types) => (types || Object.keys(TYPES)).filter(t => c[t]).map(t => `${TYPES[t].short} ${c[t]}`).join('、') || '無';
  const costOf = c => HAN_TYPES.reduce((t, k) => t + (+c[k] || 0) * TYPES[k].cost, 0);

  function newGame(opts = {}) {
    const cfg = { ...DEFAULTS, ...opts };
    return { v: VERSION, gid: Math.random().toString(36).slice(2, 8), cfg, turn: 0, phase: 'setup', units: [], cart: {}, score: { han: 0, xn: 0 }, gain: [],
      city: null, cityT: 0, seenHerd: false, scoutNote: null, hist: [], setup: null, over: null };
  }
  // ---------- 整軍 ----------
  // 南軍：{ gw: {ride, blade, armor, cart, guide}, ge: {...} }；北軍：{ bows: {node: n}, herds: [n, n] }
  function checkSetup(cfg, s, o) {
    const errs = [];
    if (!o || typeof o !== 'object') return ['還沒整軍'];
    if (s === 'han') {
      let total = {}, roads = 0;
      for (const r of GATES) { const c = o[r] || {}; let any = 0; for (const k of HAN_TYPES) { const n = Math.floor(+c[k] || 0); if (n < 0) errs.push('數量不能是負的'); total[k] = (total[k] || 0) + n; any += n; } if ((+c.guide || 0) > 1) errs.push('每一路最多一名嚮導'); if (any) roads++; }
      const cost = costOf(total);
      if (cost > cfg.budget) errs.push(`超過 ${cfg.budget} 點（現在 ${cost} 點）`);
      if (!roads) errs.push('至少要派一支部隊');
      for (const r of GATES) { const c = o[r] || {}; if ((+c.guide || 0) && !HAN_TYPES.some(k => k !== 'guide' && +c[k] > 0)) errs.push('嚮導不能單獨一路出塞'); }
    } else {
      let n = 0; for (const k in (o.bows || {})) { if (!XN_OK.includes(k)) errs.push('弓騎只能布置在大漠、北原、城寨、北山'); n += Math.floor(+o.bows[k] || 0); }
      if (n !== cfg.xnBows) errs.push(`弓騎要剛好 ${cfg.xnBows} 隊（現在 ${n}）`);
      const h = o.herds || []; if (h.length !== cfg.herds) errs.push(`畜群要放 ${cfg.herds} 群`);
      if (h.some(x => !HERD_OK.includes(x))) errs.push('畜群只能放在北原或北山（不能放在城寨）');
      if (new Set(h).size !== h.length) errs.push('兩群畜群要放在不同點位');
    }
    return errs;
  }
  function applySetup(prev, setup) {
    const g = clone(prev); if (g.phase !== 'setup') return g;
    let id = 1; const cfg = g.cfg;
    for (const r of GATES) { const c = setup.han[r] || {}; for (const k of HAN_TYPES) for (let i = 0; i < (Math.floor(+c[k] || 0)); i++) { const u = { id: 'h' + id++, s: 'han', t: k, at: r, food: cfg.food, starve: 0 }; g.units.push(u); if (k === 'cart') g.cart[u.id] = cfg.cartFood; } }
    for (const n in setup.xn.bows) for (let i = 0; i < Math.floor(+setup.xn.bows[n] || 0); i++) g.units.push({ id: 'x' + id++, s: 'xn', t: 'bow', at: n });
    for (const n of setup.xn.herds) g.units.push({ id: 'x' + id++, s: 'xn', t: 'herd', at: n });
    g.setup = clone(setup); g.phase = 'playing'; g.turn = 1;
    g.hist.push({ turn: 0, kind: 'setup', units: clone(g.units) });
    return g;
  }
  // ---------- 查詢 ----------
  const alive = g => g.units.filter(u => !u.dead && !u.gone);
  const unitsAt = (g, s, n) => alive(g).filter(u => u.s === s && u.at === n);
  function sightOf(g, s) {
    const see = new Set();
    for (const u of alive(g)) if (u.s === s) { const r = TYPES[u.t].see; for (const m in NODES) if (dist(u.at, m) <= r) see.add(m); }
    return see;
  }
  const strOf = (u) => TYPES[u.t].str * (u.s === 'han' && u.food <= 0 && !GATES.includes(u.at) ? DEFAULTS.hungry : 1);
  // ---------- 命令 ----------
  // 一道命令：{ from, path:[一格] 或 [兩格], n:{type: 數量} }
  function sanitize(g, s, list) {
    const out = [], used = new Set();
    const start = {}; for (const u of alive(g)) if (u.t !== 'herd') (start[u.at] ||= { han: 0, xn: 0 })[u.s]++;
    for (const o of Array.isArray(list) ? list : []) {
      if (!o || !NODES[o.from] || !Array.isArray(o.path) || !o.path.length) continue;
      const here = alive(g).filter(u => u.s === s && u.at === o.from && !used.has(u.id));
      const ids = [];
      for (const t in (o.n || {})) {
        const want = Math.max(0, Math.floor(+o.n[t] || 0));
        const pool = here.filter(u => u.t === t && !ids.includes(u.id)).sort((a, b) => (b.food || 0) - (a.food || 0));
        for (const u of pool.slice(0, want)) ids.push(u.id);
      }
      if (!ids.length) continue;
      const us = ids.map(i => g.units.find(u => u.id === i));
      let sp = Math.min(...us.map(u => TYPES[u.t].sp));
      if (s === 'han' && !us.some(u => u.t === 'guide') && sp > 1) sp = 1;          // 沒有嚮導：迷路，每回合只走一格
      const p = []; let at = o.from;
      for (const x of o.path.slice(0, sp)) { if (!ADJ[at].includes(x) || x === o.from) break; p.push(x); at = x; }
      if (!p.length) continue;
      // 武剛車不能直接衝進有敵軍的點位；畜群不能走進有南軍的點位
      if (us.some(u => u.t === 'cart' || u.t === 'herd') && start[p[0]] && start[p[0]][other(s)]) continue;
      if (us.some(u => u.t === 'herd') && p.length > 1) p.length = 1;
      if (us.every(u => u.t === 'guide')) continue;                                     // 嚮導不能單獨行動
      ids.forEach(i => used.add(i)); out.push({ from: o.from, path: p, ids });
    }
    return out;
  }
  // ---------- 回合結算 ----------
  function resolveTurn(prev, ordersIn, opt = {}) {
    const g = clone(prev); if (g.phase !== 'playing') return g;
    const cfg = g.cfg, S = ['han', 'xn'], ev = [], say = (t, vis, m) => ev.push({ t, vis, ...(m || {}) });
    const O = { han: sanitize(g, 'han', ordersIn && ordersIn.han), xn: sanitize(g, 'xn', ordersIn && ordersIn.xn) };
    const byId = {}; for (const u of g.units) byId[u.id] = u;
    const start = {}; for (const u of alive(g)) start[u.id] = u.at;
    const moving = {}; for (const s of S) for (const o of O[s]) for (const i of o.ids) moving[i] = o;
    // 一、移動：兩格的行軍，若中途那一格有原地不動的敵軍，就在那裡停下（撞見）
    const stays = n => alive(g).some(u => u.at === n && !moving[u.id]);
    const moves = [], dirOf = {};
    for (const s of S) for (const o of O[s]) {
      let p = o.path.slice();
      if (p.length === 2 && alive(g).some(u => u.s === other(s) && u.at === p[0] && !moving[u.id] && u.t !== 'herd')) p = p.slice(0, 1);
      for (const i of o.ids) { const u = byId[i]; u.at = p[p.length - 1]; dirOf[i] = p.length > 1 ? p[p.length - 2] : o.from; }
      moves.push({ s, ids: o.ids, c: countBy(o.ids.map(i => byId[i])), path: [o.from, ...p] });
    }
    for (const u of alive(g)) if (!(u.id in dirOf)) dirOf[u.id] = 'stay';
    // 二、交戰
    const battles = [];
    for (const n in NODES) {
      const H = unitsAt(g, 'han', n), X = unitsAt(g, 'xn', n).filter(u => u.t === 'bow');
      if (!H.length || !X.length) continue;
      const ringCart = H.find(u => u.t === 'cart');
      const dirs = s => new Set((s === 'han' ? H : X).map(u => dirOf[u.id]));
      const wrapH = dirs('han').size >= 2, wrapX = dirs('xn').size >= 2 && !ringCart;
      let pH = H.reduce((t, u) => t + strOf(u), 0), pX = X.reduce((t, u) => t + strOf(u), 0);
      const why = { han: [], xn: [] };
      if (ringCart) { pH *= cfg.ring; why.han.push(`車環 ×${cfg.ring}`); }
      if (wrapH) { pH *= cfg.wrap; why.han.push(`合圍 ×${cfg.wrap}`); }
      if (wrapX) { pX *= cfg.wrap; why.xn.push(`合圍 ×${cfg.wrap}`); }
      if (H.some(u => u.food <= 0 && !GATES.includes(u.at))) why.han.push('有部隊斷糧 ×0.5');
      const hasBlade = H.some(u => u.t === 'blade' || u.t === 'armor');
      const b = { at: n, pw: { han: +pH.toFixed(2), xn: +pX.toFixed(2) }, why, before: { han: countBy(H), xn: countBy(X) }, ring: !!ringCart, wrapH, wrapX, win: null, loss: { han: 0, xn: 0 } };
      const killX = k => { let d = 0; for (const u of X) { if (k <= 0) break; if (!u.dead) { u.dead = true; u.died = g.turn; k--; d++; } } b.loss.xn += d; g.score.han += d; return d; };
      const killH = k => { const order = ['ride', 'blade', 'armor', 'cart', 'guide']; let d = 0; let hp = k;
        for (const t of order) for (const u of H) { if (hp <= 0) break; if (u.t !== t || u.dead) continue; const need = TYPES[t].hits; if (t === 'armor' && hp < need) { hp = 0; break; } u.dead = true; u.died = g.turn; hp -= need; d++; }
        if (H.every(u => u.dead || u.t === 'guide')) for (const u of H) if (!u.dead) { u.dead = true; u.died = g.turn; d++; }
        b.loss.han += d; g.score.xn += d; return d; };
      if (Math.abs(pH - pX) < 1e-9) {
        killH(Math.round(pX * cfg.hitL)); killX(Math.round(pH * cfg.hitL)); b.res = 'tie';
      } else if (pH > pX) {
        b.win = 'han';
        const pinned = wrapH || !!ringCart;
        killH(Math.round(pX * cfg.hitL));
        if (pinned && hasBlade) { killX(X.length); b.res = 'wipe'; }
        else {
          killX(Math.round(pH * cfg.hitW * (hasBlade ? cfg.blade : 1)));
          const left = X.filter(u => !u.dead);
          if (left.length) {
            if (pinned) { // 被圍住或衝陣受挫，散不開：往沒有南軍的地方退一格，退不了就全滅
              const to = ADJ[n].filter(m => !unitsAt(g, 'han', m).length).sort((a, c) => dist(c, 'gw') + dist(c, 'ge') - dist(a, 'gw') - dist(a, 'ge'))[0];
              if (to) { left.forEach(u => (u.at = to)); b.res = 'retreat'; b.to = to; } else { killX(left.length); b.res = 'wipe'; }
            } else { // 遇攻即散：散成小群，下一回合消失，再下一回合重新聚集
              left.forEach(u => { u.gone = g.turn + 1; u.scatterFrom = n; }); b.res = 'scatter';
            }
          } else b.res = 'wipe';
        }
      } else {
        b.win = 'xn';
        killX(Math.round(pH * cfg.hitL));
        killH(Math.round(pX * cfg.hitW));
        const left = H.filter(u => !u.dead);
        if (left.length) {
          const to = ADJ[n].filter(m => !unitsAt(g, 'xn', m).filter(u => u.t === 'bow').length).sort((a, c) => Math.min(dist(a, 'gw'), dist(a, 'ge')) - Math.min(dist(c, 'gw'), dist(c, 'ge')))[0];
          if (to) { left.forEach(u => (u.at = to)); b.res = 'retreat'; b.to = to; } else { const d = left.length; left.forEach(u => { u.dead = true; u.died = g.turn; }); b.loss.han += d; g.score.xn += d; b.res = 'wipe'; }
        } else b.res = 'wipe';
      }
      b.after = { han: countBy(H.filter(u => !u.dead)), xn: countBy(X.filter(u => !u.dead && !u.gone)) };
      battles.push(b);
    }
    // 三、畜群與城寨
    const caps = [];
    for (const u of alive(g)) if (u.t === 'herd') {
      const H = unitsAt(g, 'han', u.at), X = unitsAt(g, 'xn', u.at).filter(x => x.t === 'bow');
      if (H.some(x => x.t !== 'guide') && !X.length) { u.dead = true; u.died = g.turn; u.taken = true; g.score.han += 2; caps.push({ k: 'herd', at: u.at }); for (const h of H) h.food = cfg.food; for (const h of H) if (h.t === 'cart') g.cart[h.id] = (g.cart[h.id] || 0) + 3; }
    }
    if (!g.city) { const H = unitsAt(g, 'han', 'ty'), X = unitsAt(g, 'xn', 'ty').filter(x => x.t === 'bow');
      if (H.some(x => x.t !== 'guide') && !X.length) { g.city = 'han'; g.cityT = g.turn; g.score.han += 3; caps.push({ k: 'city', at: 'ty' }); for (const h of alive(g)) if (h.s === 'han' && dist(h.at, 'ty') <= 1) h.food = cfg.food; for (const h of H) if (h.t === 'cart') g.cart[h.id] = (g.cart[h.id] || 0) + 6; } }
    // 四、糧食：出塞的南軍每回合吃 1，在大漠多吃 1；武剛車在同一點位或相鄰點位，就從車上補滿
    const starved = [];
    for (const u of alive(g)) if (u.s === 'han') {
      if (GATES.includes(u.at)) { u.food = cfg.food; u.starve = 0; continue; }
      if (u.t === 'cart') continue;
      u.food = Math.max(0, u.food - 1 - (NODES[u.at].kind === 'desert' ? 1 : 0));
    }
    for (const u of alive(g)) if (u.s === 'han' && u.t !== 'cart' && u.food < cfg.food && !GATES.includes(u.at)) {
      const carts = alive(g).filter(c => c.s === 'han' && c.t === 'cart' && dist(c.at, u.at) <= 1 && (g.cart[c.id] || 0) > 0).sort((a, c) => dist(a.at, u.at) - dist(c.at, u.at) || g.cart[c.id] - g.cart[a.id]);
      for (const c of carts) { const need = cfg.food - u.food, give = Math.min(need, g.cart[c.id]); g.cart[c.id] -= give; u.food += give; if (u.food >= cfg.food) break; }
    }
    for (const u of alive(g)) if (u.s === 'han' && u.t !== 'cart' && !GATES.includes(u.at)) {
      if (u.food <= 0) { u.starve++; if (u.starve >= cfg.starve) { u.dead = true; u.died = g.turn; u.starved = true; g.score.xn += 1; starved.push(u.at); } } else u.starve = 0;
    }
    // 武剛車：附近沒有自己的騎兵護衛、車上的糧也吃完了，就沒有意義了——車本身不會餓死
    // 五、散開的北軍重新聚集：散開那一回合的下一回合結束時，回到離散開處 2 格內、沒有南軍的點位
    const regroup = [];
    for (const u of g.units) if (u.gone && u.gone <= g.turn && !u.dead) {
      const near = Object.keys(NODES).filter(m => !GATES.includes(m) && dist(m, u.scatterFrom) <= 2 && !unitsAt(g, 'han', m).length);
      const herd = alive(g).filter(x => x.s === 'xn' && x.t === 'herd');
      near.sort((a, c) => score(c) - score(a)); function score(m) { return (unitsAt(g, 'xn', m).filter(x => x.t === 'bow').length ? 3 : 0) + (herd.some(h => h.at === m) ? 2 : 0) - dist(m, u.scatterFrom) * 0.1 + (m === 'ty' ? 1 : 0); }
      if (near.length) { u.at = near[0]; delete u.gone; regroup.push(u.at); } else { u.dead = true; u.died = g.turn; }
    }
    // 六、斥候回報
    const seeH = sightOf(g, 'han');
    if (alive(g).some(u => u.t === 'herd' && seeH.has(u.at))) g.seenHerd = true;
    let scout = null;
    if (g.turn === cfg.scout && !g.seenHerd) { const h = alive(g).find(u => u.t === 'herd'); if (h) { const x = NODES[h.at].x; scout = x < 330 ? '西' : x > 470 ? '東' : '中'; g.scoutNote = `斥候回報：有一群牲畜在${scout}邊的草原。`; } }
    // 七、記錄、判斷結束
    g.hist.push({ turn: g.turn, kind: 'turn', moves, battles, caps, starved, regroup, scout, orders: O, units: clone(g.units), score: { ...g.score }, cart: { ...g.cart } });
    const hanLeft = alive(g).filter(u => u.s === 'han' && u.t !== 'guide').length + g.units.filter(u => u.s === 'han' && u.gone).length;
    const xnLeft = g.units.filter(u => u.s === 'xn' && u.t === 'bow' && !u.dead).length;
    if (g.turn >= cfg.turns || !hanLeft || !xnLeft) {
      if (g.city !== 'han') { g.score.xn += 3; g.city = 'xn'; }
      g.phase = 'over'; g.over = { reason: !hanLeft ? '南軍全軍覆沒' : !xnLeft ? '北軍弓騎全滅' : `${cfg.turns} 回合結束`, han: g.score.han, xn: g.score.xn };
    } else g.turn++;
    return g;
  }
  // ---------- 視野 ----------
  function viewFor(g, s) {
    const see = sightOf(g, s), e = other(s);
    const mine = alive(g).filter(u => u.s === s).map(u => ({ id: u.id, t: u.t, at: u.at, food: u.food, starve: u.starve }));
    const gone = g.units.filter(u => u.s === s && u.gone && !u.dead).length;
    const enemy = g.phase === 'over' ? alive(g).filter(u => u.s === e).map(u => ({ t: u.t, at: u.at })) : alive(g).filter(u => u.s === e && see.has(u.at)).map(u => ({ t: u.t, at: u.at }));
    const last = g.hist[g.hist.length - 1];
    let report = null;
    if (last && last.kind === 'turn') {
      const lp = g.hist.length > 1 ? g.hist[g.hist.length - 2] : null;
      const seeAfter = see; // 看得到才知道
      report = { turn: last.turn, battles: last.battles.filter(b => true), caps: last.caps, starved: s === 'han' ? last.starved : [], regroup: s === 'xn' ? last.regroup : [], scout: s === 'han' ? last.scout : null,
        moves: last.moves.filter(m => m.s === s).map(m => ({ s, n: m.c, path: m.path })), seenMoves: last.moves.filter(m => m.s !== s && m.path.some(n => seeAfter.has(n))).map(m => ({ s: m.s, n: countBy(m.ids.map(i => g.units.find(u => u.id === i))), path: m.path.filter(n => seeAfter.has(n) || g.phase === 'over') })) };
    }
    return { v: VERSION, gid: g.gid, side: s, turn: g.turn, phase: g.phase, cfg: g.cfg, see: [...see], mine, gone, enemy, cart: s === 'han' ? g.cart : null, score: g.score, city: g.city, scoutNote: s === 'han' ? g.scoutNote : null, report, over: g.over, setupDone: g.phase !== 'setup' };
  }
  function publicView(g) { return { v: VERSION, gid: g.gid, turn: g.turn, phase: g.phase, score: g.score, city: g.city, over: g.over, n: { han: alive(g).filter(u => u.s === 'han').length, xn: alive(g).filter(u => u.s === 'xn' && u.t === 'bow').length } }; }

  const api = { VERSION, DEFAULTS, TYPES, HAN_TYPES, XN_TYPES, NODES, EDGES, ADJ, GATES, NORTH, HERD_OK, XN_OK, other, sideName, nodeName, dist, fmt, clone, countBy, listStr, costOf,
    newGame, checkSetup, applySetup, alive, unitsAt, sightOf, strOf, sanitize, resolveTurn, viewFor, publicView };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSR = api;
})(typeof window !== 'undefined' ? window : globalThis);
