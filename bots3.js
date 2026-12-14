// 出塞 第三版 —— 電腦對手。每一方幾種打法，order(view) 回傳 {id:{k,to|tg}}。view 來自 CSR3.viewFor（有迷霧）。
(function (root) {
  'use strict';
  const R = (typeof module !== 'undefined' && module.exports) ? require('./rules3.js') : root.CSR3;
  const F = (typeof module !== 'undefined' && module.exports) ? require('./field.js') : root.CSField;
  const rng = seed => { let s = (seed * 9301 + 49297) % 233280 || 1; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
  const md = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const vis = (v, side) => Object.values(v.armies).filter(a => a.alive && a.side !== side && !a.hidden && a.kind !== 'camp');
  const mine = (v, side) => Object.values(v.armies).filter(a => a.alive && a.side === side && a.kind !== 'camp');
  const free = (v, x, y) => F.passable(x, y) && !Object.values(v.armies).some(a => a.alive && !a.hidden && a.x === x && a.y === y);
  const clampCell = (x, y) => [Math.max(0, Math.min(F.W - 1, x)), Math.max(0, Math.min(F.D - 1, y))];
  // 預估攻擊 t 的攻守比（a 走到 t 旁邊最近的一格）
  function est(v, a, t) {
    const reach = R.P.speed[a.kind] + 1;
    if (md(a, t) > reach) return 0;
    let best = 0;
    for (const [dx, dy] of R.DIRS) {
      const c = [t.x + dx, t.y + dy];
      if (!(c[0] === a.x && c[1] === a.y) && !free(v, c[0], c[1])) continue;
      if (md(a, { x: c[0], y: c[1] }) > R.P.speed[a.kind]) continue;
      let p = R.effStr(a);
      if (a.side === 'han' && a.kind === 'cav') p *= R.P.hanMelee;
      let frontal = true;
      if (!t.ring) { const rd = R.relDir(t, c); if (rd !== 'front') { frontal = false; if (!R.covered(v, t, c)) p *= rd === 'rear' ? R.P.rear : R.P.side; } }
      if (a.side === 'xn' && frontal) p *= R.P.xnFront;
      let d = R.effStr(t) * (t.ring ? R.P.ring : 1) * (F.kind(t.x, t.y) === 'hill' ? R.P.hill : 1);
      best = Math.max(best, p / d);
    }
    return best;
  }
  // 貪婪分派攻擊：合計比 ≥ need 才打
  function assign(v, side, atkers, targets, need, out) {
    for (const t of targets.sort((p, q) => (q.id === 'xS' || q.id === 'hM' ? 1 : 0) - (p.id === 'xS' || p.id === 'hM' ? 1 : 0))) {
      const cands = atkers.filter(a => !out[a.id] && est(v, a, t) > 0).map(a => ({ a, r: est(v, a, t) })).sort((p, q) => q.r - p.r);
      if (!cands.length) continue;
      let sum = 0; const use = [];
      for (const c of cands) { sum += c.r; use.push(c); if (sum >= need && (use.length >= 2 || c.r >= need)) break; }
      const wrapBonus = use.length >= 2 && !t.ring ? R.P.wrap : 1;
      if (sum * wrapBonus >= need) for (const c of use) out[c.a.id] = { k: 'atk', tg: t.id };
    }
  }
  const goto = (v, a, x, y) => { [x, y] = clampCell(x, y); if (x === a.x && y === a.y) return { k: 'hold' }; if (!F.passable(x, y)) { for (const [dx, dy] of R.DIRS) if (F.passable(x + dx, y + dy)) return { k: 'adv', to: [x + dx, y + dy] }; return { k: 'hold' }; } return { k: 'adv', to: [x, y] }; };

  const HAN_PLANS = {
    '縱隊側翼警戒': (v, rnd, m) => {
      const out = {}, A = v.armies, M = A.hM, foes = vis(v, 'han');
      const threat = foes.some(f => md(f, M) <= 3);
      // 中軍：敵軍貼近就結環，否則每回合往北一格
      if (M.alive) out.hM = threat ? { k: 'ring' } : goto(v, M, 3, Math.max(2, M.y - 1));
      const my = M.alive ? { x: 3, y: threat ? M.y : Math.max(2, M.y - 1) } : { x: 3, y: 4 };
      const want = { hF: [my.x, my.y - 2], hL: [my.x - 1, my.y - 1], hR: [my.x + 1, my.y - 1], hB: [my.x, my.y + 1] };
      const cav = mine(v, 'han').filter(a => a.kind === 'cav');
      // 單于露面就合攻；靠近警戒位置的敵軍就打
      // 貼到中軍旁邊的敵軍先打（以一侵以二收）
      assign(v, 'han', cav, foes.filter(f => md(f, M) <= 2), 1.0, out);
      const xs = foes.find(f => f.id === 'xS');
      if (xs) assign(v, 'han', cav, [xs], 1.1, out);
      assign(v, 'han', cav, foes, 1.3, out);
      // 第 5 回合起單于還抓不到：前軍改走渡口奪營
      if (v.round >= 5 && A.hF.alive && !out.hF) { const c = A.xC; out.hF = md(A.hF, c) <= 3 ? { k: 'atk', tg: 'xC' } : goto(v, A.hF, A.hF.y <= 2 ? 3 : 2, A.hF.y <= 1 ? 0 : A.hF.y <= 2 ? 1 : A.hF.y - 2); }
      for (const a of cav) if (!out[a.id]) out[a.id] = goto(v, a, ...want[a.id]);
      return out;
    },
    '全軍撲單于': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'han'), cav = mine(v, 'han').filter(a => a.kind === 'cav');
      if (A.hM.alive) out.hM = rnd() < .5 || A.hM.y <= 5 ? { k: 'ring' } : goto(v, A.hM, 3, A.hM.y - 1);
      const xs = foes.find(f => f.id === 'xS');
      assign(v, 'han', cav, xs ? [xs] : foes, 1.0, out);
      const tg = xs || (v.seen.han.xS ? v.seen.han.xS : { x: 3, y: 2 });
      for (const a of cav) if (!out[a.id]) out[a.id] = goto(v, a, tg.x + (a.id === 'hL' ? -1 : a.id === 'hR' ? 1 : 0), tg.y + 1 + (a.id === 'hB' ? 1 : 0));
      return out;
    },
    '分兵奪營': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'han'), cav = mine(v, 'han').filter(a => a.kind === 'cav');
      if (A.hM.alive) out.hM = foes.some(f => md(f, A.hM) <= 2) ? { k: 'ring' } : goto(v, A.hM, 3, Math.max(4, A.hM.y - 1));
      // 前軍與左軍走西邊渡口奪營，右軍後軍護中軍
      for (const id of ['hF', 'hL']) { const a = A[id]; if (!a.alive) continue; const camp = A.xC; if (md(a, camp) <= 3) out[id] = { k: 'atk', tg: 'xC' }; else out[id] = goto(v, a, id === 'hF' ? 2 : 1, a.y <= 1 ? 0 : a.y <= 2 ? 1 : a.y - 2); }
      assign(v, 'han', cav.filter(a => !out[a.id]), foes.filter(f => md(f, A.hM) <= 3), 1.2, out);
      for (const a of cav) if (!out[a.id]) out[a.id] = goto(v, a, 3 + (a.id === 'hR' ? 1 : 0), A.hM.alive ? A.hM.y - (a.id === 'hR' ? 1 : -1) : 4);
      return out;
    },
    '龜縮車營': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'han'), cav = mine(v, 'han').filter(a => a.kind === 'cav');
      if (A.hM.alive) out.hM = { k: 'ring' };
      assign(v, 'han', cav, foes.filter(f => md(f, A.hM) <= 2), 1.2, out);
      const want = { hF: [3, 6], hL: [2, 7], hR: [4, 7], hB: [3, 8] };
      for (const a of cav) if (!out[a.id]) out[a.id] = goto(v, a, ...want[a.id]);
      return out;
    },
  };
  const XN_PLANS = {
    '兩翼包抄': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'xn'), cav = mine(v, 'xn');
      const S = A.xS;
      // 單于：敵軍逼到兩格內就散開，否則守在河南岸
      if (S.alive) { const near = foes.filter(f => md(f, S) <= 2); out.xS = near.length ? (near.length === 1 && est(v, S, near[0]) >= 1.2 ? { k: 'atk', tg: near[0].id } : { k: 'scatter' }) : goto(v, S, 3, 2); }
      // 翼和游騎：挑側後無掩護、比 ≥1.3 的目標；否則往敵軍兩側繞
      const others = cav.filter(a => a.id !== 'xS');
      assign(v, 'xn', others, foes.filter(f => f.id !== 'hM' || f.ring === false).sort(() => rnd() - .5), 1.1 + rnd() * .3, out);
      const M = foes.find(f => f.id === 'hM') || (v.seen.xn.hM ? v.seen.xn.hM : { x: 3, y: 7 });
      const want = { xL: [Math.min(6, M.x + 2), M.y], xR: [Math.max(0, M.x - 2), M.y], xY: [M.x + (rnd() < .5 ? 2 : -2), Math.min(8, M.y + 1)] };
      // 單于被盯上：左右翼回到單于兩側當警戒（側翼有友軍就沒有側擊加成）
      if (S.alive && foes.some(f => md(f, S) <= 3)) { want.xL = [S.x + 1, S.y]; want.xR = [S.x - 1, S.y]; }
      for (const a of others) if (!out[a.id]) { const w = want[a.id]; out[a.id] = free(v, w[0], w[1]) ? goto(v, a, w[0], w[1]) : goto(v, a, w[0], w[1] - 1); }
      return out;
    },
    '直撲中軍': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'xn'), cav = mine(v, 'xn');
      const M = foes.find(f => f.id === 'hM');
      if (M) assign(v, 'xn', cav, [M], 1.0, out);
      assign(v, 'xn', cav.filter(a => !out[a.id]), foes, 1.3, out);
      const tg = M || (v.seen.xn.hM ? v.seen.xn.hM : { x: 3, y: 7 });
      const off = { xS: [0, -1], xL: [1, 0], xR: [-1, 0], xY: [0, 1] };
      for (const a of cav) if (!out[a.id]) out[a.id] = goto(v, a, tg.x + off[a.id][0] * 2, tg.y + off[a.id][1] * 2);
      return out;
    },
    '誘敵散聚': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'xn'), cav = mine(v, 'xn');
      // 誰被兩格內的敵軍盯上就散開；孤立的敵軍（旁邊沒友軍）就合攻
      const lone = foes.filter(f => !Object.values(v.armies).some(g => g.alive && g.side === 'han' && g.id !== f.id && cheb(g, f) <= 1));
      assign(v, 'xn', cav, lone, 1.2, out);
      for (const a of cav) {
        if (out[a.id]) continue;
        const near = foes.filter(f => md(f, a) <= 2);
        if (near.length && !a.scat) out[a.id] = { k: 'scatter' };
        else if (a.y > 4) out[a.id] = goto(v, a, a.x, a.y - 1);
        else out[a.id] = goto(v, a, a.x + (a.x < 3 ? -0 : 0), Math.min(a.y + 1, 4));
      }
      return out;
    },
    '守住輜重': (v, rnd) => {
      const out = {}, A = v.armies, foes = vis(v, 'xn'), cav = mine(v, 'xn');
      const post = { xS: [3, 2], xL: [5, 1], xR: [2, 1], xY: [4, 2] };
      assign(v, 'xn', cav, foes.filter(f => f.y <= 3), 1.2, out);
      for (const a of cav) if (!out[a.id]) { const p = post[a.id]; out[a.id] = (a.x === p[0] && a.y === p[1]) ? { k: 'hold' } : goto(v, a, p[0], p[1]); }
      return out;
    },
  };
  const make = (side, plan, seed) => { const f = (side === 'han' ? HAN_PLANS : XN_PLANS)[plan]; const rnd = rng(seed || 1); return { name: plan, side, order: (v, mem) => f(v, rnd, mem) }; };
  const api = { HAN_PLANS, XN_PLANS, makeHan: (p, s) => make('han', p, s), makeXn: (p, s) => make('xn', p, s), est };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSB3 = api;
})(typeof window !== 'undefined' ? window : globalThis);
