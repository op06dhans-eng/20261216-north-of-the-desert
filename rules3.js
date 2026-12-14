// 出塞 第三版 —— 五軍對陣規則引擎（南軍五軍 vs 北軍五部），棋盤見 field.js。
// 和畫面、連線無關，Node 與瀏覽器都能跑。所有數字都是設計值，集中在 P。
(function (root) {
  'use strict';
  const F = (typeof module !== 'undefined' && module.exports) ? require('./field.js') : root.CSField;
  const VERSION = 4;
  const P = {
    rounds: 8,
    hp: 3,
    speed: { cav: 2, cart: 1, camp: 0 },
    side: 1.5,        // 從側面攻擊、側面沒有友軍掩護（和夾水對陣相同）
    rear: 2,          // 從後方攻擊、後方沒有友軍掩護
    ring: 2.0,        // 結成車營的中軍防守 ×2；車營沒有側面、後方之分
    hill: 1.5,        // 在小丘上防守
    scatK: 0.8,       // 散開尚未收攏（上一回合散開北撤）時的戰力
    hanMelee: 1.2,    // 南軍騎兵主動攻擊（短兵近戰）
    hpK: 0.5,         // 戰力 = 基本 ×(hpK + (1-hpK)×hp/滿)：三格 1.0、兩格 .83、一格 .67
    sight: 2, hillSight: 3,
    // 戰果門檻（攻方合計 ÷ 守方），和夾水對陣相同
    destroyR: 2,      // 側面或後方打、達 2 倍：擊潰
    halfR: 1.5,       // 守方折半、退一格
    repulseR: 2 / 3,  // 不到這個數：攻方折半、敗退
  };
  const ARMIES = [
    { id: 'hF', side: 'han', name: '前軍', kind: 'cav', t: 'ride', str: 1.0, x: 3, y: 6 },
    { id: 'hL', side: 'han', name: '左軍', kind: 'cav', t: 'blade', str: 1.0, x: 2, y: 7 },
    { id: 'hM', side: 'han', name: '中軍（兵車）', kind: 'cart', t: 'cart', str: 1.0, x: 3, y: 7 },
    { id: 'hR', side: 'han', name: '右軍', kind: 'cav', t: 'armor', str: 1.0, x: 4, y: 7 },
    { id: 'hB', side: 'han', name: '後軍', kind: 'cav', t: 'blade', str: 1.0, x: 3, y: 8 },
    { id: 'xS', side: 'xn', name: '本部大帳', kind: 'cav', t: 'bow', str: 1.4, x: 3, y: 2 },
    { id: 'xL', side: 'xn', name: '左翼', kind: 'cav', t: 'bow', str: 1.0, x: 5, y: 3 },
    { id: 'xR', side: 'xn', name: '右翼', kind: 'cav', t: 'bow', str: 1.0, x: 1, y: 3 },
    { id: 'xY', side: 'xn', name: '游騎', kind: 'cav', t: 'bow', str: 0.8, x: 6, y: 4 },
    { id: 'xC', side: 'xn', name: '輜重營', kind: 'camp', t: 'camp', str: 0, x: 3, y: 0 },
  ];
  const IDS = ARMIES.map(a => a.id);
  const ORDERS = { adv: '前進', atk: '攻擊', hold: '駐守', ring: '結車營', scatter: '散開北撤' };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 北 東 南 西
  const key = (x, y) => x + ',' + y;
  const clone = o => JSON.parse(JSON.stringify(o));
  const other = s => (s === 'han' ? 'xn' : 'han');
  const md = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

  function newGame(opts = {}) {
    const armies = {};
    for (const a of ARMIES) armies[a.id] = { ...a, hp: a.kind === 'camp' ? 1 : P.hp, maxHp: a.kind === 'camp' ? 1 : P.hp, face: a.side === 'han' ? [0, -1] : [0, 1], ring: false, scat: 0, alive: true };
    return { v: VERSION, gid: opts.gid || Math.random().toString(36).slice(2, 8), round: 1, phase: 'playing', over: null, armies, hist: [], seen: { han: {}, xn: {} }, fog: opts.fog !== false };
  }
  const alive = g => IDS.map(i => g.armies[i]).filter(a => a.alive);
  const at = (g, x, y) => alive(g).find(a => a.x === x && a.y === y) || null;
  const speedOf = a => P.speed[a.kind];
  const effStr = a => a.str * (P.hpK + (1 - P.hpK) * a.hp / a.maxHp) * (a.scat ? P.scatK : 1);

  // 視野：每一軸兩格（小丘三格），用棋盤距離（斜角也算一格）
  function sightOf(g, side) {
    const S = {};
    for (const a of alive(g)) {
      if (a.side !== side) continue;
      const r = F.kind(a.x, a.y) === 'hill' ? P.hillSight : P.sight;
      for (let y = 0; y < F.D; y++) for (let x = 0; x < F.W; x++) if (cheb(a.x, a.y, x, y) <= r) S[key(x, y)] = 1;
    }
    return S;
  }

  // 最短路：四方向，不能走河；敵軍擋路要繞，友軍不算障礙（它多半也在動，真的沒讓開就在走路時停下）。
  // 同樣長的路先走「直的」：先沿離目標比較遠的那個軸走，再轉彎，玩家看起來才像「往前走」而不是「先往旁邊閃」。
  function bfs(g, from, goal, blockEnemy, selfId) {
    const me = g.armies[selfId]; const occ = {};
    for (const a of alive(g)) if (a.id !== selfId && (!me || a.side !== me.side)) occ[key(a.x, a.y)] = a;
    const dist = {}; const q = [[goal[0], goal[1]]]; dist[key(goal[0], goal[1])] = 0;
    while (q.length) { const [x, y] = q.shift(); const d = dist[key(x, y)];
      for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = key(nx, ny); if (!F.passable(nx, ny) || k in dist) continue; if (occ[k] && !(nx === from.x && ny === from.y)) continue; dist[k] = d + 1; q.push([nx, ny]); } }
    const sk = key(from.x, from.y); if (!(sk in dist)) return null;
    const path = [[from.x, from.y]]; let cur = [from.x, from.y], last = null;
    while (dist[key(cur[0], cur[1])] > 0) {
      const d0 = dist[key(cur[0], cur[1])];
      const cands = DIRS.map(([dx, dy]) => [cur[0] + dx, cur[1] + dy, dx, dy]).filter(([x, y]) => dist[key(x, y)] === d0 - 1);
      const ax = Math.abs(goal[0] - cur[0]), ay = Math.abs(goal[1] - cur[1]);
      cands.sort((p, q2) => { const sp = (last && p[2] === last[0] && p[3] === last[1] ? 2 : 0) + ((p[2] ? ax : ay) >= (p[2] ? ay : ax) ? 1 : 0), sq = (last && q2[2] === last[0] && q2[3] === last[1] ? 2 : 0) + ((q2[2] ? ax : ay) >= (q2[2] ? ay : ax) ? 1 : 0); return sq - sp; });
      const n = cands[0]; last = [n[2], n[3]]; cur = [n[0], n[1]]; path.push(cur);
    }
    return path; // 含起點
  }

  // 一方這回合的命令整理成每一軍的 {k, to|tg}
  function sanitize(g, side, ordIn) {
    const out = {};
    const ord = ordIn || {};
    for (const a of alive(g)) {
      if (a.side !== side) continue;
      let o = ord[a.id] || { k: 'hold' };
      if (a.kind === 'camp') o = { k: 'hold' };
      if (o.k === 'ring' && a.kind !== 'cart') o = { k: 'hold' };
      if (o.k === 'scatter' && side !== 'xn') o = { k: 'hold' };
      if ((o.k === 'atk' || o.k === 'scatter') && a.scat) o = { k: 'hold', why: 'scat' }; // 散開未收攏：不能攻擊，也不能再散
      if (o.k === 'atk') { const t = g.armies[o.tg]; if (!t || !t.alive || t.side === side) o = { k: 'hold' }; }
      if (o.k === 'adv') { if (!o.to || !F.passable(o.to[0], o.to[1])) o = { k: 'hold' }; }
      out[a.id] = o;
    }
    return out;
  }

  // 攻擊方向：攻擊者在守方的前／側／後
  function relDir(def, atkPos) {
    const dx = Math.sign(atkPos[0] - def.x), dy = Math.sign(atkPos[1] - def.y);
    if (dx === def.face[0] && dy === def.face[1]) return 'front';
    if (dx === -def.face[0] && dy === -def.face[1]) return 'rear';
    return 'side';
  }
  // 側翼掩護：守方的另一支友軍緊靠著攻擊者（含斜角）就算有警戒部隊在那一側
  function covered(g, def, atkPos) {
    return alive(g).some(f => f.side === def.side && f.id !== def.id && f.kind !== 'camp' && cheb(f.x, f.y, atkPos[0], atkPos[1]) <= 1);
  }
  const homeDir = side => (side === 'han' ? [0, 1] : [0, -1]); // 退路方向：南軍往南、北軍往北

  function resolveTurn(prev, ordersIn) {
    const g = clone(prev);
    if (g.phase !== 'playing') return g;
    const A = g.armies;
    const ord = { han: sanitize(g, 'han', ordersIn.han), xn: sanitize(g, 'xn', ordersIn.xn) };
    const log = { round: g.round, orders: { ...ord.han, ...ord.xn }, moves: [], battles: [], notes: [], before: {} };
    for (const a of alive(g)) log.before[a.id] = { x: a.x, y: a.y, hp: a.hp, face: a.face.slice(), ring: a.ring, scat: a.scat };
    const start = {}; for (const a of alive(g)) start[a.id] = { x: a.x, y: a.y };
    const untouch = {};

    // 1. 散開北撤：先走，兩格，往北、離最近的敵軍遠；這回合不會被攻擊
    for (const a of alive(g)) {
      const o = ord[a.side][a.id]; if (o.k !== 'scatter') continue;
      untouch[a.id] = 1; a.ring = false;
      const foes = alive(g).filter(f => f.side !== a.side);
      let path = [[a.x, a.y]];
      for (let s = 0; s < 2; s++) {
        const cur = path[path.length - 1];
        const cands = DIRS.map(([dx, dy]) => [cur[0] + dx, cur[1] + dy]).filter(([x, y]) => F.passable(x, y) && !at(g, x, y) && !(x === F.CAMP[0] && y === F.CAMP[1]));
        if (!cands.length) break;
        const score = ([x, y]) => (a.side === 'xn' ? -y : y) * 2 + Math.min(...foes.map(f => Math.abs(f.x - x) + Math.abs(f.y - y)), 9) * 1 + (F.kind(x, y) === 'dune' ? -3 : 0);
        cands.sort((p, q) => score(q) - score(p));
        const nx = cands[0];
        if (score(nx) < score(cur) - 1) break;
        a.x = nx[0]; a.y = nx[1]; path.push(nx);
        if (F.kind(nx[0], nx[1]) === 'dune') break;
      }
      if (path.length === 1) { delete untouch[a.id]; log.notes.push({ t: 'noScatter', id: a.id }); continue; } // 無路可散＝原地不動，照樣會被打
      a.scat = 2; // 這回合散開、下回合收攏（不能攻擊、不能再散）
      log.moves.push({ id: a.id, path, k: 'scatter' });
    }

    // 2. 其他移動：前進＝往目標走；攻擊＝走到目標旁邊。騎 2 步、車 1 步，逐步同時走，互搶同一格就都停
    const plan = {};
    for (const a of alive(g)) {
      const o = ord[a.side][a.id];
      if (o.k === 'ring') { a.ring = true; log.notes.push({ t: 'ring', id: a.id }); continue; }
      if (o.k === 'adv' || o.k === 'atk') {
        if (a.ring) { a.ring = false; log.notes.push({ t: 'unring', id: a.id }); }
        let goal = o.k === 'adv' ? o.to : [start[o.tg].x, start[o.tg].y];
        const path = bfs(g, a, goal, true, a.id);
        if (!path) { log.notes.push({ t: 'noPath', id: a.id }); continue; }
        { const occ = at(g, goal[0], goal[1]); if (o.k === 'atk' || occ && occ.side !== a.side) path.pop(); } // 目標是敵軍：停在它旁邊（友軍會讓開；沒讓開就在走路時停）
        plan[a.id] = { path: path.slice(1), done: [[a.x, a.y]], left: speedOf(a), o };
      }
    }
    for (let step = 0; step < 2; step++) {
      const movedThisStep = new Set();
      for (let pass = 0; pass < 6; pass++) { // 同一步裡反覆試：前面的友軍先讓開，後面的就能跟上
        const want = {};
        for (const id in plan) {
          const p = plan[id], a = A[id];
          if (!a.alive || p.left <= 0 || !p.path.length || movedThisStep.has(id)) continue;
          const nx = p.path[0];
          if (F.kind(a.x, a.y) === 'dune' && step > 0) { p.left = 0; continue; } // 在沙丘上出發只走一格
          (want[key(nx[0], nx[1])] ||= []).push(id);
        }
        let progressed = false;
        for (const k in want) {
          const ids = want[k], [x, y] = k.split(',').map(Number);
          const occ = at(g, x, y);
          if (occ) {
            if (occ.side !== A[ids[0]].side) { // 敵軍在那裡：停在前面（攻擊在第 3 步算）
              for (const id of ids) { plan[id].left = 0; if (occ.kind === 'camp' && A[id].side === 'han') plan[id].capture = true; }
            } else if (!(plan[occ.id] && plan[occ.id].left > 0 && plan[occ.id].path.length && !movedThisStep.has(occ.id))) {
              for (const id of ids) plan[id].left = 0; // 友軍站著不動：這回合走不過去
            } // 否則：友軍正要走，等下一輪再試
            continue;
          }
          if (ids.length > 1) {
            const sides = new Set(ids.map(i => A[i].side));
            if (sides.size > 1) { // 遭遇：兩軍都想進同一格，雙方停下，在第 3 步當作互相攻擊
              for (const id of ids) { plan[id].left = 0; plan[id].meet = ids.filter(j => A[j].side !== A[id].side); }
              log.notes.push({ t: 'meet', ids, at: [x, y] });
            } else { // 友軍搶同一格：先到先得（順序照 IDS），其餘等下一輪（可能改走別條）或停
              const first = ids[0]; for (const id of ids.slice(1)) plan[id].left = 0;
              move(first, x, y); movedThisStep.add(first); progressed = true;
            }
            continue;
          }
          move(ids[0], x, y); movedThisStep.add(ids[0]); progressed = true;
        }
        if (!progressed) break;
      }
      // 這一步沒走成、而且是被還沒讓開的友軍擋住的：這回合到此為止
      for (const id in plan) { const p = plan[id]; if (!movedThisStep.has(id) && p.left > 0 && p.path.length) { const nx = p.path[0]; if (at(g, nx[0], nx[1])) p.left = 0; } }
    }
    function move(id, x, y) {
      const a = A[id], p = plan[id];
      a.face = [Math.sign(x - a.x), Math.sign(y - a.y)];
      a.x = x; a.y = y; p.path.shift(); p.done.push([x, y]); p.left--;
      if (F.kind(x, y) === 'dune') p.left = 0;
      if (a.side === 'han' && x === F.CAMP[0] && y === F.CAMP[1]) p.capture = true;
    }
    for (const id in plan) if (plan[id].done.length > 1) log.moves.push({ id, path: plan[id].done, k: plan[id].o.k });

    // 3. 交戰：攻擊命令且目標現在就在旁邊 → 攻擊；遭遇戰雙方互攻；輜重營被碰到就被奪
    const attacks = []; // {atk, def, pos}
    for (const id in plan) {
      const p = plan[id], a = A[id]; if (!a.alive) continue;
      if (p.o.k === 'atk') {
        const t = A[p.o.tg];
        if (t.alive && md(a, t) === 1 && !untouch[t.id]) { attacks.push({ atk: id, def: t.id }); a.face = [Math.sign(t.x - a.x), Math.sign(t.y - a.y)]; }
        else log.notes.push({ t: 'miss', id, tg: p.o.tg, scat: !!untouch[p.o.tg] });
      }
      if (p.meet) for (const j of p.meet) if (A[j].alive && md(a, A[j]) <= 2) attacks.push({ atk: id, def: j, meet: true });
      if (p.capture) {
        const c = A.xC; if (c.alive && md(a, c) <= 1) { c.alive = false; a.x = c.x; a.y = c.y; log.notes.push({ t: 'capture', id }); }
      }
    }
    // 奪營：直接攻擊輜重營也算
    for (const k of attacks) if (k.def === 'xC' && A.xC.alive) { A.xC.alive = false; const a = A[k.atk]; a.x = F.CAMP[0]; a.y = F.CAMP[1]; log.notes.push({ t: 'capture', id: k.atk }); }
    // 互相攻擊（甲打乙、乙也打甲）只算一場遭遇：保留一邊，對方是單獨被打時當遭遇戰（不算側後）
    for (let i = 0; i < attacks.length; i++) {
      const k = attacks[i]; if (k.def === 'xC') continue;
      const j = attacks.findIndex((q, qi) => qi > i && q.atk === k.def && q.def === k.atk);
      if (j < 0) continue;
      attacks.splice(j, 1);
      if (!attacks.some(q => q !== k && q.def === k.def)) k.meet = true;
      log.notes.push({ t: 'mutual', ids: [k.atk, k.def] });
    }
    const byDef = {};
    for (const k of attacks) { if (k.def === 'xC') continue; (byDef[k.def] ||= []).push(k); }
    const dmg = {}, retreat = {}; // id -> hp 損失、退幾格與方向來源
    const addDmg = (id, n) => { dmg[id] = (dmg[id] || 0) + n; };
    const half = hp => Math.ceil(hp) / 2; // 折半：三格→1.5、兩格→1、一格→0.5
    for (const defId in byDef) {
      const d = A[defId], ks = byDef[defId];
      const meet = ks.some(k => k.meet);
      let atkSum = 0, decisive = false; const parts = [];
      for (const k of ks) {
        const a = A[k.atk]; let p = effStr(a); const f = [];
        if (a.side === 'han' && a.kind === 'cav' && !k.meet) { p *= P.hanMelee; f.push('短兵×' + P.hanMelee); }
        if (!k.meet && !d.ring) {
          const rd = relDir(d, [a.x, a.y]);
          if (rd !== 'front') {
            if (covered(g, d, [a.x, a.y])) f.push(rd === 'rear' ? '後方有友軍掩護，不加成' : '側翼有友軍掩護，不加成');
            else { const m = rd === 'rear' ? P.rear : P.side; p *= m; decisive = true; f.push((rd === 'rear' ? '後方×' : '側面×') + m); }
          }
        }
        if (a.scat) f.push('散開中×' + P.scatK);
        atkSum += p; parts.push({ id: a.id, p: +p.toFixed(2), f });
      }
      const main = parts.slice().sort((x, y) => y.p - x.p)[0].id; // 主攻（最強的一軍）承擔攻方折損、進佔
      let dp = effStr(d); const df = [];
      if (d.ring) { dp *= P.ring; df.push('車營×' + P.ring); }
      if (F.kind(d.x, d.y) === 'hill' && !meet) { dp *= P.hill; df.push('小丘×' + P.hill); }
      if (d.scat) df.push('散開中×' + P.scatK);
      const r = Math.round(atkSum / Math.max(dp, 1e-6) * 1e6) / 1e6;
      let res;
      // 戰果（和夾水對陣相同）：正面只能打退；側面或後方打、而且攻守比達 2 倍，才能擊潰
      if (decisive && r >= P.destroyR) { res = 'destroy'; addDmg(defId, d.hp); }
      else if (r >= P.halfR) { res = 'half'; addDmg(defId, half(d.hp)); retreat[defId] = { n: 1, from: ks.map(k => k.atk) }; }
      else if (r > 1 + 1e-9) { res = 'push'; addDmg(defId, 1); addDmg(main, .5); retreat[defId] = { n: 1, from: ks.map(k => k.atk) }; }
      else if (Math.abs(r - 1) <= 1e-9) { res = 'even'; addDmg(defId, .5); addDmg(main, .5); }
      else if (r >= P.repulseR) { res = 'repulse'; addDmg(main, 1); addDmg(defId, .5); }
      else { res = 'rout'; for (const k of ks) { addDmg(k.atk, half(A[k.atk].hp)); retreat[k.atk] = { n: 1, from: [defId] }; } }
      log.battles.push({ def: defId, at: [d.x, d.y], atk: parts, main, atkSum: +atkSum.toFixed(2), decisive, def_p: +dp.toFixed(2), def_f: df, r: +r.toFixed(2), res, meet });
    }
    // 套用折損
    for (const id in dmg) { const a = A[id]; a.hp = Math.round((a.hp - dmg[id]) * 2) / 2; if (a.hp <= 0) { a.hp = 0; a.alive = false; log.notes.push({ t: 'broken', id }); } }
    // 退卻一格：先離開打它的那一軍、再往自家方向；無路可退再折損一格
    for (const id in retreat) {
      const a = A[id]; if (!a.alive) continue;
      const n = retreat[id].n;
      const from = retreat[id].from.map(i => log.before[i] ? A[i] : null).filter(Boolean);
      const path = [[a.x, a.y]];
      for (let s = 0; s < n; s++) {
        const cur = path[path.length - 1];
        const cands = DIRS.map(([dx, dy]) => [cur[0] + dx, cur[1] + dy]).filter(([x, y]) => F.passable(x, y) && !at(g, x, y) && !(x === F.CAMP[0] && y === F.CAMP[1]));
        if (!cands.length) { if (s === 0) { a.hp -= 1; log.notes.push({ t: 'cornered', id }); if (a.hp <= 0) { a.hp = 0; a.alive = false; log.notes.push({ t: 'broken', id }); } } break; }
        const hd = homeDir(a.side);
        const score = ([x, y]) => Math.min(...from.map(f => Math.abs(f.x - x) + Math.abs(f.y - y)), 9) * 2 + (x * hd[0] + y * hd[1]) + (F.kind(x, y) === 'dune' ? -2 : 0);
        cands.sort((p, q) => score(q) - score(p));
        a.x = cands[0][0]; a.y = cands[0][1]; path.push(cands[0]);
      }
      if (path.length > 1) { if (a.ring) { a.ring = false; log.notes.push({ t: 'unring', id }); } log.moves.push({ id, path, k: 'retreat' }); }
    }
    // 追擊：守方退走或被擊潰，主攻的一軍（自己沒退、不是車營、不是遭遇戰）進佔空出來的那一格
    for (const defId in byDef) {
      const b = log.battles.find(x => x.def === defId);
      if (!b || !(b.res === 'destroy' || b.res === 'half' || b.res === 'push') || b.meet) continue;
      const a = A[b.main]; const pos = b.at;
      if (a && a.alive && !a.ring && !retreat[a.id] && !at(g, pos[0], pos[1])) { log.moves.push({ id: a.id, path: [[a.x, a.y], pos], k: 'chase' }); a.x = pos[0]; a.y = pos[1]; }
    }
    // 散開計數：本回合散開＝2，下回合結束歸 0
    for (const a of alive(g)) if (a.scat && !untouch[a.id]) a.scat = Math.max(0, a.scat - 1);
    // 視野紀錄（給重播與迷霧）
    for (const s of ['han', 'xn']) {
      const S = sightOf(g, s);
      for (const a of alive(g)) if (a.side !== s && S[key(a.x, a.y)]) g.seen[s][a.id] = { x: a.x, y: a.y, round: g.round };
    }
    // 勝負
    const camp = !A.xC.alive;
    if (!A.xS.alive && !A.hM.alive) g.over = { win: 'draw', why: 'both', round: g.round };
    else if (!A.xS.alive) g.over = { win: 'han', why: 'shanyu', round: g.round };
    else if (camp) g.over = { win: 'han', why: 'camp', round: g.round };
    else if (!A.hM.alive) g.over = { win: 'xn', why: 'center', round: g.round };
    else if (g.round >= P.rounds) g.over = { win: 'xn', why: 'time', round: g.round };
    g.hist.push(log);
    if (g.over) g.phase = 'over'; else g.round++;
    return g;
  }

  // 一方看得到的局面
  function viewFor(g, side) {
    const S = sightOf(g, side), v = clone(g); v.side = side; v.see = Object.keys(S).map(k => k.split(',').map(Number));
    if (g.fog) for (const id of IDS) { const a = v.armies[id]; if (a.side !== side && a.alive && !S[key(a.x, a.y)]) { a.hidden = true; const l = g.seen[side][id]; a.last = l || null; a.x = l ? l.x : -1; a.y = l ? l.y : -1; } }
    return v;
  }
  const api = { VERSION, P, ARMIES, IDS, ORDERS, DIRS, newGame, resolveTurn, viewFor, sightOf, sanitize, alive, at, effStr, bfs, relDir, covered, key, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSR3 = api;
})(typeof window !== 'undefined' ? window : globalThis);
