// 出塞 —— 電腦對手：只用自己這一方看得到的資訊下令
(function (root) {
  'use strict';
  const R = root.CSR || (typeof require !== 'undefined' ? require('./rules.js') : null);
  const T = R.TYPES, ADJ = R.ADJ, dist = R.dist;
  const rnd = (m) => { m.seed = (m.seed * 1103515245 + 12345) & 0x7fffffff; return m.seed / 0x7fffffff; };
  function pathTo(a, b, avoid) { if (a === b) return []; const prev = { [a]: null }, q = [a]; while (q.length) { const x = q.shift(); for (const y of ADJ[x]) if (!(y in prev) && !(avoid && avoid(y) && y !== b)) { prev[y] = x; if (y === b) { const p = [y]; let k = x; while (k !== a) { p.unshift(k); k = prev[k]; } return p; } q.push(y); } } return []; }
  const cnt = (L, t) => L.filter(u => u.t === t).length;
  const byNode = L => { const m = {}; for (const u of L) (m[u.at] ||= []).push(u); return m; };
  const nOf = L => { const c = {}; for (const u of L) c[u.t] = (c[u.t] || 0) + 1; return c; };

  // ---------------- 整軍 ----------------
  const HAN_SETUPS = {
    '學匈奴（全騎射輕裝直奔）': { gw: { ride: 7, guide: 1 }, ge: { ride: 7, guide: 1 } },
    '車騎並進（一路武剛車加刀戟騎）': { gw: { cart: 3, blade: 3, armor: 1, guide: 1 }, ge: {} },
    '兩路分進（西路車騎、東路輕騎）': { gw: { cart: 2, blade: 2, guide: 1 }, ge: { blade: 2, ride: 2, guide: 1 } },
    '重甲突騎（鐵甲刀戟，不帶車）': { gw: { armor: 2, blade: 2, guide: 1 }, ge: { blade: 1, ride: 2, guide: 1 } },
    '兩路車營（兩路都帶車）': { gw: { cart: 2, blade: 2, guide: 1 }, ge: { cart: 2, blade: 1, guide: 1 } },
    '車騎加斥候（車營加騎射探路）': { gw: { cart: 2, blade: 2, ride: 4, guide: 1 }, ge: { ride: 2, guide: 1 } },
  };
  const XN_SETUPS = {
    '守城護畜（分守城寨與兩群畜群）': { bows: { ty: 4, nw: 4, ne: 4 }, herds: ['nw', 'ne'] },
    '遠其輜重（畜群藏北山，弓騎在北原等）': { bows: { nc: 8, nw: 4 }, herds: ['lj', 'ne'] },
    '以逸待勞（集中守城，畜群在北原）': { bows: { ty: 10, nc: 2 }, herds: ['nc', 'lj'] },
    '前出大漠（弓騎在大漠截擊）': { bows: { dc: 6, dw: 3, de: 3 }, herds: ['nc', 'lj'] },
    '誘敵深入（畜群當餌，弓騎埋伏兩側）': { bows: { nw: 6, lj: 6 }, herds: ['nc', 'ne'] },
  };
  // ---------------- 南軍 ----------------
  // plan: { escort: 輕騎跟著車走, dare: 進攻要多少倍優勢, hunt: 先找畜群還是先取城寨 }
  function hanBot(plan) {
    return (v, m) => {
      m.seed ||= 12345 + (v.gid || 'a').charCodeAt(0) * 97 + (plan.salt || 0);
      const mine = v.mine, orders = [], used = new Set(), dare = plan.dare || 1.2;
      const foe = byNode(v.enemy.filter(u => u.t === 'bow')), herds = v.enemy.filter(u => u.t === 'herd').map(u => u.at);
      m.herd = [...new Set([...(m.herd || []).filter(n => !(v.see.includes(n) && !herds.includes(n))), ...herds])];
      const foeP = n => (foe[n] ? foe[n].length : 0);
      if (!m.guess) m.guess = ['nw', 'nc', 'ne', 'lj'][Math.floor(rnd(m) * 4)];
      const scoutDir = v.scoutNote ? (v.scoutNote.includes('西') ? 'nw' : v.scoutNote.includes('東') ? 'ne' : 'nc') : null;
      const herdGoals = [...m.herd, scoutDir || m.guess].filter(Boolean);
      const goals = plan.hunt ? [...herdGoals, ...(v.city !== 'han' ? ['ty'] : [])] : [...(v.city !== 'han' ? ['ty'] : []), ...herdGoals];
      const stacks = byNode(mine);
      const send = (from, L, path) => { L = L.filter(u => !used.has(u.id)); if (!L.length || !path.length) return; L.forEach(u => used.add(u.id)); orders.push({ from, path, n: nOf(L) }); };
      const pw = L => L.reduce((t, u) => t + T[u.t].str * (u.food <= 0 && !R.GATES.includes(u.at) ? 0.5 : 1), 0);
      const cartNodes = Object.keys(stacks).filter(n => stacks[n].some(u => u.t === 'cart'));
      const valueAt = n => (m.herd.includes(n) ? 2 : 0) + (n === 'ty' && v.city !== 'han' ? 3 : 0) + foeP(n) * 0.5;
      for (const n of Object.keys(stacks).sort((a, b) => (cartNodes.includes(b) ? 1 : 0) - (cartNodes.includes(a) ? 1 : 0))) {
        const L = stacks[n], carts = L.filter(u => u.t === 'cart'), cav = L.filter(u => u.t !== 'cart' && u.t !== 'guide'), guide = L.filter(u => u.t === 'guide');
        const sp = guide.length ? 2 : 1, myP = pw(cav), minFood = Math.min(...cav.map(u => u.food), 9);
        // 1. 一格（有嚮導兩格）內，有打得過、值得打的目標
        let best = null, bestV = 0;
        for (const t in NODES_) { const d = dist(n, t); if (!d || d > sp) continue; const val = valueAt(t); if (!val) continue; if (myP <= foeP(t) * dare + (foeP(t) ? 0.3 : 0)) continue; if (carts.length && d > 1) continue; if (val > bestV) { best = t; bestV = val; } }
        if (best && cav.length) { const p = pathTo(n, best, x => foeP(x) > 0 && x !== best); send(n, [...cav, ...guide], p.slice(0, sp)); continue; }
        if (carts.length) {
          // 車營：往目標推進一格（前面那一格有敵軍就停下結環）
          const goal = goals.find(x => x !== n && dist(n, x) >= 1) || 'ty';
          const stage = dist(n, goal) === 1 && foeP(goal) ? n : goal;
          if (stage === n) continue;
          const p = pathTo(n, stage, x => foeP(x) > 0); if (!p.length || foeP(p[0]) > 0) continue;
          if (rnd(m) < (plan.pause || 0)) continue;
          send(n, L, p.slice(0, 1)); continue;
        }
        if (!cav.length) { if (guide.length && cartNodes.length) { /* 嚮導單獨不能動 */ } continue; }
        // 2. 糧快吃完：往車或塞口走
        const nearCart = cartNodes.some(c => dist(c, n) <= 1);
        if (minFood <= 1 && !nearCart && !R.GATES.includes(n)) {
          const targets = cartNodes.length ? cartNodes : R.GATES;
          const tgt = targets.slice().sort((a, b) => dist(n, a) - dist(n, b))[0];
          send(n, [...cav, ...guide], pathTo(n, tgt, x => foeP(x) > 0).slice(0, sp)); continue;
        }
        // 3. 附近有打不過的敵軍：退向車營或塞口
        const threat = Object.keys(foe).some(t => dist(t, n) <= 2 && foeP(t) * 1.0 > myP);
        if (threat && !nearCart) { const targets = cartNodes.length ? cartNodes : R.GATES; const tgt = targets.slice().sort((a, b) => dist(n, a) - dist(n, b))[0]; if (tgt !== n) send(n, [...cav, ...guide], pathTo(n, tgt, x => foeP(x) > 0).slice(0, sp)); continue; }
        // 4. 跟車：輕騎留在車營一格內
        if (plan.escort && cartNodes.length) { const c = cartNodes.slice().sort((a, b) => dist(n, a) - dist(n, b))[0]; if (dist(c, n) > 0) send(n, [...cav, ...guide], pathTo(n, c, x => foeP(x) > 0).slice(0, sp)); continue; }
        // 5. 輕騎：往目標前進
        const goal = goals.find(x => x !== n); if (!goal) continue;
        const p = pathTo(n, goal, x => foeP(x) > 0 && foeP(x) * dare >= myP);
        if (p.length) send(n, [...cav, ...guide], foeP(p[0]) ? p.slice(0, 1) : p.slice(0, sp));
      }
      return orders;
    };
  }
  const NODES_ = R.NODES;
  // ---------------- 北軍 ----------------
  function xnBot(plan) {
    return (v, m) => {
      m.seed ||= 777 + (v.gid || 'a').charCodeAt(1 % (v.gid || 'a').length) * 31 + (plan.salt || 0);
      const orders = [], used = new Set();
      const bows = v.mine.filter(u => u.t === 'bow'), herds = v.mine.filter(u => u.t === 'herd');
      const han = byNode(v.enemy); const hanAt = Object.keys(han);
      const hanP = n => { const L = han[n] || []; let p = L.reduce((t, u) => t + T[u.t].str, 0); if (L.some(u => u.t === 'cart')) p *= 2; return p; };
      const send = (from, L, path) => { L = L.filter(u => !used.has(u.id)); if (!L.length || !path.length) return; L.forEach(u => used.add(u.id)); orders.push({ from, path, n: nOf(L) }); };
      // 1. 畜群：南軍靠近就往遠處移
      for (const h of herds) {
        const d0 = Math.min(...hanAt.map(n => dist(n, h.at)), 9);
        if (d0 <= 2) { const opts = ADJ[h.at].filter(x => !han[x] && !R.GATES.includes(x) && x !== 'ty' && !(['dw', 'dc', 'de'].includes(x))).sort((a, b) => Math.min(...hanAt.map(n => dist(n, b))) - Math.min(...hanAt.map(n => dist(n, a)))); if (opts.length && Math.min(...hanAt.map(n => dist(n, opts[0])), 9) > d0) send(h.at, [h], [opts[0]]); }
      }
      // 2. 找可以打的南軍：兩回合內走得到的弓騎都算進去
      const st = byNode(bows);
      let best = null;
      for (const t of hanAt) {
        const hp = hanP(t); if (!hp) continue;
        const from = Object.keys(st).filter(n => dist(n, t) <= 2 && (dist(n, t) === 1 || ADJ[n].some(x => ADJ[x].includes(t) && !han[x])));
        const dirs = new Set(from.map(n => dist(n, t) === 1 ? n : ADJ[n].find(x => ADJ[x].includes(t) && !han[x])));
        let myP = from.reduce((a, n) => a + st[n].length, 0); if (dirs.size >= 2 && !(han[t] || []).some(u => u.t === 'cart')) myP *= 1.5;
        const ratio = myP / hp;
        if (ratio >= plan.dare && (!best || ratio * hp > best.r * best.hp)) best = { t, from, r: ratio, hp };
      }
      if (best) for (const n of best.from) { const p = dist(n, best.t) === 1 ? [best.t] : [ADJ[n].find(x => ADJ[x].includes(best.t) && !han[x]), best.t]; send(n, st[n], p); }
      // 2.5 守住目標：南軍逼近城寨或畜群時，派足夠的弓騎站上去，讓南軍不敢攻
      if (plan.hold) {
        const targets = ['ty', ...herds.map(h => h.at)];
        for (const t of targets) {
          const threat = hanAt.filter(n => dist(n, t) <= 2).reduce((a, n) => a + (han[n] || []).filter(u => u.t !== 'cart').reduce((b, u) => b + T[u.t].str, 0), 0);
          if (!threat || han[t]) continue;
          let have = (st[t] || []).filter(u => !used.has(u.id)).length; if (st[t]) st[t].forEach(u => used.add(u.id));
          for (const n of Object.keys(st).sort((a, b) => dist(a, t) - dist(b, t))) { if (have >= threat * 1.4 + 1 || n === t || dist(n, t) > 2) continue; const L = st[n].filter(u => !used.has(u.id)); const p = pathTo(n, t, x => !!han[x]); if (!L.length || !p.length || p.length > 2) continue; send(n, L, p); have += L.length; }
        }
      }
      // 3. 其他弓騎：回到防守位置（護畜群或守城）；南軍強大逼近就避開
      for (const n in st) {
        const L = st[n].filter(u => !used.has(u.id)); if (!L.length) continue;
        const danger = hanAt.some(t => dist(t, n) <= 1 && hanP(t) > L.length * 1.2);
        let goal = plan.home(v, m, herds, n);
        if (danger) { const away = ADJ[n].filter(x => !han[x] && !R.GATES.includes(x)).sort((a, b) => Math.min(...hanAt.map(t => dist(t, b))) - Math.min(...hanAt.map(t => dist(t, a))))[0]; if (away) { send(n, L, [away]); continue; } }
        if (goal && goal !== n) { const p = pathTo(n, goal, x => !!han[x]); if (p.length) send(n, L, p.slice(0, 2)); }
      }
      return orders;
    };
  }
  const XN_HOME = {
    guard: (v, m, herds, n) => { const t = ['ty', ...herds.map(h => h.at)]; return t.sort((a, b) => dist(n, a) - dist(n, b))[0]; },
    city: () => 'ty',
    herd: (v, m, herds, n) => (herds.length ? herds.map(h => h.at).sort((a, b) => dist(n, a) - dist(n, b))[0] : 'ty'),
    front: (v, m, herds, n) => (v.turn <= 3 ? n : 'ty'),
  };
  const HAN_PLANS = { plain: { dare: 1.2 }, escort: { dare: 1.1, escort: true }, hunt: { dare: 1.2, hunt: true }, escortHunt: { dare: 1.1, escort: true, hunt: true }, bold: { dare: 0.9, hunt: true } };
  const XN_PLANS = {
    '守勢': { dare: 1.6, home: XN_HOME.guard, hold: true }, '城守': { dare: 1.8, home: XN_HOME.city, hold: true }, '護畜': { dare: 1.4, home: XN_HOME.herd },
    '求戰': { dare: 1.1, home: XN_HOME.guard }, '大漠截擊': { dare: 1.2, home: XN_HOME.front }, '求戰護城': { dare: 1.2, home: XN_HOME.guard, hold: true },
  };
  function makeHan(setupName, planName, salt) { planName = planName || (setupName.includes('車') ? 'escort' : 'plain'); return { side: 'han', name: setupName + '・' + planName, setup: HAN_SETUPS[setupName], order: hanBot({ ...HAN_PLANS[planName], salt: salt || 0 }) }; }
  function makeXn(setupName, planName, salt) { return { side: 'xn', name: setupName + '・' + planName, setup: XN_SETUPS[setupName], order: xnBot({ ...XN_PLANS[planName], salt: salt || 0 }) }; }
  function randomBot(side, r) { r = r || Math.random; if (side === 'han') { const k = Object.keys(HAN_SETUPS), p = Object.keys(HAN_PLANS); return makeHan(k[Math.floor(r() * k.length)], p[Math.floor(r() * p.length)]); } const a = Object.keys(XN_SETUPS), b = Object.keys(XN_PLANS); return makeXn(a[Math.floor(r() * a.length)], b[Math.floor(r() * b.length)]); }
  const api = { HAN_SETUPS, XN_SETUPS, HAN_PLANS, XN_PLANS, hanBot, xnBot, makeHan, makeXn, randomBot, pathTo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSB = api;
})(typeof window !== 'undefined' ? window : globalThis);
