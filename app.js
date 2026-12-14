// 出塞 —— 畫面與連線：老師開房間、兩隊掃條碼、整軍、秘密同時下令、重播、揭曉
(async function () {
  'use strict';
  const R = window.CSR, B = window.CSB;
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const SOLO = ['han', 'xn'].includes(params.get('solo')) ? params.get('solo') : '';
  let role = SOLO ? 'A' : params.get('role');
  let room = SOLO ? 'SOLO' : (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const LOCAL = params.get('local') === '1', LQ = LOCAL ? '&local=1' : '';
  const TN = { A: '甲隊', B: '乙隊' }, SN = { han: '南軍', xn: '北軍' }, OT = { A: 'B', B: 'A' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const parse = v => { if (v == null) return null; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return null; } };
  const f = R.fmt, T = R.TYPES, NN = n => R.nodeName(n);
  const panel = $('#panel'), cap = $('#cap'), mapbtn = $('#mapbtn');
  const DESC = {
    ride: '輕裝弓騎，也是斥候。一回合走 2 格，看得到 2 格遠（其他部隊只看得到相鄰 1 格）。騎射不如北軍，戰力 0.75。',
    blade: '持長戟、環刀的突騎，戰力 1.25。打贏時讓敵人折損更重；把北軍圍住時能全數殲滅。',
    armor: '披鐵甲的突騎，戰力 1.5，要受兩次傷才倒下。',
    cart: '載糧、載弩手的兵車，戰力 1，一回合只走 1 格。有車在場，全隊結成車環，戰力 ×2，北軍來攻打不下時散不開。同一格或相鄰的部隊從車上補乾糧。不能主動衝進有敵軍的點位。',
    guide: '熟悉大漠道路的胡人，不能作戰。命令裡有嚮導，部隊才能一回合走 2 格；沒有嚮導會迷路，每回合只走 1 格。每一路最多 1 名。',
    bow: '弓騎：戰力 1，一回合走 2 格，看得到相鄰 1 格，不用帶糧。打輸時會「遇攻即散」：散成小群消失一回合，再在附近重新聚集；但被合圍、或衝撞車環失敗時散不開。',
    herd: '畜群：不能作戰，一回合走 1 格。南軍站上沒有弓騎保護的畜群就會奪走（南軍 +2）。',
  };
  const sideTag = s => `<span class="${s === 'han' ? 'tagH' : 'tagX'}">${SN[s]}</span>`;
  function toast(msg, color) { const t = $('#toast'); t.textContent = msg; t.style.background = color || 'var(--ok)'; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(() => (t.style.display = 'none'), 2600); }
  function setNet(st, msg) { const d = $('#net'); d.className = st; d.textContent = st === 'ok' ? '● 已連線' : st === 'local' ? '● 單機測試' : st === 'solo' ? '● 對電腦' : st === 'off' ? '● 連線中斷，重連中…' : '● 連線錯誤：' + (msg || ''); }
  const caption = (t) => { cap.innerHTML = t || ''; cap.style.display = t ? 'block' : 'none'; };

  // ====================== 同步層 ======================
  function memBackend() {
    const data = {}, subs = {};
    return { set: (p, v) => { data[p] = v == null ? null : JSON.parse(JSON.stringify(v)); (subs[p] || []).slice().forEach(cb => setTimeout(() => cb(data[p]), 0)); return Promise.resolve(); },
      on: (p, cb) => { (subs[p] ||= []).push(cb); cb(data[p] ?? null); } };
  }
  async function makeBackend() {
    if (SOLO) { setNet('solo'); return memBackend(); }
    const cfg = LOCAL ? null : window.FIREBASE_CONFIG;
    if (cfg) try {
      const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
      const { getDatabase, ref, onValue, set } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');
      const db = getDatabase(initializeApp(cfg));
      onValue(ref(db, '.info/connected'), s => setNet(s.val() ? 'ok' : 'off'));
      const P = p => ref(db, `hong/CS_${room}/${p}`);
      return { set: (p, v) => set(P(p), v == null ? null : JSON.stringify(v)).catch(e => setNet('err', e.message)), on: (p, cb) => onValue(P(p), s => cb(parse(s.val())), e => setNet('err', e.message)) };
    } catch (e) { setNet('err', '無法載入連線程式'); return null; }
    setNet('local');
    const mem = {}, store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } } };
    let bc = null; try { bc = new BroadcastChannel('chusai'); } catch (e) { }
    const pre = `chusai:${room}:`, subs = {}, read = p => parse(store.get(pre + p)), fire = p => (subs[p] || []).forEach(cb => cb(read(p)));
    if (bc) bc.onmessage = e => { if (e.data && e.data.room === room) fire(e.data.p); };
    addEventListener('storage', e => { if (e.key && e.key.startsWith(pre)) fire(e.key.slice(pre.length)); });
    return { set: (p, v) => { store.set(pre + p, JSON.stringify(v ?? null)); try { bc && bc.postMessage({ room, p }); } catch (e) { } fire(p); return Promise.resolve(); }, on: (p, cb) => { (subs[p] ||= []).push(cb); cb(read(p)); } };
  }

  // ====================== 條碼 ======================
  const ONLINE = window.CS_ONLINE || 'https://op06dhans-eng.github.io/20261216-north-of-the-desert/', WEBOK = /^https?:$/.test(location.protocol);
  const joinUrl = r => `${WEBOK ? location.origin + location.pathname : ONLINE}?role=${r}&room=${room}${WEBOK ? LQ : ''}`;
  const qrSvg = t => { try { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); } catch (e) { return ''; } };

  // ====================== 首頁 ======================
  if (!SOLO && (!['A', 'B', 'ref'].includes(role) || !room)) {
    if (role === 'ref') { location.search = `?role=ref&room=${Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('')}${LQ}`; return; }
    $('#top .side').textContent = '出塞';
    panel.innerHTML = `<div class="card"><h2>出塞</h2>
      <p class="sub" style="margin-top:0">一方從長城的兩個塞口出發，要穿過大漠去找北方遊牧部隊的主力、城寨和畜群；另一方熟悉草原、來去如風，要讓遠來的敵軍人困馬乏、空手而回。雙方看不到對方，每回合同時秘密下令。兩局互換陣營，分數相加。</p>
      <p style="margin-bottom:6px"><b>先自己試一局（對電腦）：</b></p>
      <div class="row"><a class="btn han" href="?solo=han" style="flex:1;text-align:center;text-decoration:none">我當南軍（出塞）</a><a class="btn xn" href="?solo=xn" style="flex:1;text-align:center;text-decoration:none">我當北軍（草原）</a></div></div>
      <div class="card"><p style="margin-top:0"><b>課堂對戰：</b>請掃描老師畫面上的條碼，或輸入房號：</p>
      <input id="hroom" placeholder="房號（四碼）" maxlength="8" autocapitalize="characters" style="width:100%;padding:8px;border-radius:8px;border:1.5px solid var(--line);margin-bottom:8px">
      <div class="row"><button class="btn" id="ha" style="flex:1">加入甲隊</button><button class="btn" id="hb" style="flex:1">加入乙隊</button></div>
      <button class="btn go wide" id="hk" style="margin-top:12px;background:var(--gold);border-color:var(--gold);color:#fff">我是老師：開一間新房間</button>
      <p class="sub" style="margin:10px 0 0">同一台電腦開老師、甲隊、乙隊三個視窗測試：<a href="?role=ref&room=TEST&local=1">單機測試</a>。</p></div>`;
    const go = r => { const code = $('#hroom').value.trim().toUpperCase(); if (!code) { $('#hroom').focus(); $('#hroom').placeholder = '請先輸入房號'; return; } location.search = `?role=${r}&room=${encodeURIComponent(code)}`; };
    $('#ha').onclick = () => go('A'); $('#hb').onclick = () => go('B'); $('#hk').onclick = () => (location.search = '?role=ref');
    return;
  }
  document.body.className = role === 'ref' ? 'ref' : 'team';
  const net = await makeBackend();
  if (!net) { panel.innerHTML = `<div class="card"><h2>連不上線</h2><p>這台裝置載入不了連線程式（可能是網路不通，或是在預覽視窗裡打開；請下載後用 Chrome、Edge 或 Safari 開）。</p><p>遊戲網址：<a href="${ONLINE}">${ONLINE}</a></p><button class="btn" onclick="location.reload()">重試</button></div>`; return; }

  // ====================== 立體地圖 ======================
  let S = null;
  const onTap = n => { if (tapHandler) tapHandler(n); };
  let tapHandler = null;
  try { S = CSScene.create($('#map3'), { onTap, keep: params.get('keep') === '1', onLost: () => toast('立體地圖暫停了，請重新整理', 'var(--warn)') }); }
  catch (e) { $('#map3').innerHTML = `<div style="color:#fff;padding:20px">這台裝置畫不出立體地圖（${esc(e.message)}）。請換 Chrome、Edge 或 Safari 再試。</div>`; }
  window.__S = S;
  mapbtn.innerHTML = '<button id="mhome">回到全圖</button>';
  $('#mhome').onclick = () => S && S.home();
  const draw = st => { if (S) S.setUnits(st); };

  // ---- 文字
  const listStr = c => R.listStr(c, [...R.HAN_TYPES, ...R.XN_TYPES]);
  const cntOf = L => R.countBy(L);
  function battleText(b, me) {
    const res = { scatter: '北軍弓騎打不過，四散奔逃（遇攻即散），下一回合消失，再下一回合會在附近重新聚集', wipe: b.win === 'han' ? '北軍被圍住逃不掉，全數殲滅' : '南軍退路被截斷，全數覆沒', retreat: b.to ? (b.win === 'han' ? `北軍散不開，退到${NN(b.to)}` : `南軍敗退到${NN(b.to)}`) : '', tie: '勢均力敵，雙方各有折損，都留在原地' }[b.res] || '';
    const why = s => (b.why[s].length ? '（' + b.why[s].join('、') + '）' : '');
    return `<b>【${NN(b.at)}交戰】</b>南軍 ${listStr(b.before.han)}，戰力 ${f(b.pw.han)}${why('han')}；北軍 ${listStr(b.before.xn)}，戰力 ${f(b.pw.xn)}${why('xn')}。<br>${b.win ? (b.win === 'han' ? '南軍' : '北軍') + '勝。' : ''}${res}。折損：南軍 ${b.loss.han}、北軍 ${b.loss.xn}。`;
  }
  function reportHtml(rep, side) {
    if (!rep) return '';
    const L = [];
    for (const b of rep.battles) L.push(battleText(b, side));
    for (const c of rep.caps) L.push(c.k === 'herd' ? `<b>【畜群被奪】</b>南軍在${NN(c.at)}奪得一群牲畜（南軍 +2），當地南軍補滿乾糧。` : `<b>【城寨失守】</b>南軍攻下北方城寨，取得城中積粟（南軍 +3），附近南軍補滿乾糧、車上加糧。`);
    if (rep.starved && rep.starved.length) L.push(`<b>【斷糧潰散】</b>${rep.starved.length} 隊因為連續斷糧而潰散（北軍 +${rep.starved.length}）：${[...new Set(rep.starved)].map(NN).join('、')}。`);
    if (rep.regroup && rep.regroup.length) L.push(`<b>【重新聚集】</b>先前散開的 ${rep.regroup.length} 隊弓騎回來了：${[...new Set(rep.regroup)].map(NN).join('、')}。`);
    if (rep.scout) L.push(`<b>【斥候回報】</b>有一群牲畜在${rep.scout}邊的草原。`);
    if (side && rep.seenMoves && rep.seenMoves.length) L.push(`<b>【看到敵軍移動】</b>${rep.seenMoves.map(m => `${listStr(m.n)}：${m.path.map(NN).join(' → ')}`).join('；')}`);
    if (!L.length) L.push('這一回合沒有交戰。');
    return L.map(x => `<div class="rep">${x}</div>`).join('');
  }
  // 戰場動畫：先畫出移動前的部隊（扣掉要移動的），走完再畫結果
  let playing = false;
  async function playTurn(prevUnits, moves, battles, finalState, label) {
    if (!S) { draw(finalState); return; }
    playing = true;
    const movingFrom = {}; for (const m of moves) for (const t in m.n) movingFrom[m.s + m.path[0] + t] = (movingFrom[m.s + m.path[0] + t] || 0) + m.n[t];
    const keep = { han: [], xn: [] };
    for (const s of ['han', 'xn']) for (const u of (prevUnits[s] || [])) { const k = s + u.at + u.t; if (movingFrom[k] > 0) movingFrom[k]--; else keep[s].push(u); }
    S.setUnits({ units: keep, see: finalState.see, arrows: [] });
    caption(`<b>${label}</b>　部隊移動中…`);
    await S.playMoves(moves.map(m => ({ s: m.s, c: m.n, path: m.path })), 1100);
    const mid = { han: [...keep.han], xn: [...keep.xn] };
    for (const m of moves) for (const t in m.n) for (let i = 0; i < m.n[t]; i++) mid[m.s].push({ at: m.path[m.path.length - 1], t });
    S.setUnits({ units: mid, see: finalState.see, arrows: [] });
    for (const b of battles) { caption(`<b>${label}</b>　${battleText(b)}`); await S.flash(b.at, `${NN(b.at)} 交戰`, 2600); }
    caption(''); draw(finalState); playing = false;
  }

  // ====================== 老師（裁判） ======================
  // 資料：match（局數、陣營、總分）、full（目前這一局）、view/A、view/B（各隊看得到的）、setup/A|B、orders/A|B
  async function referee(opt = {}) {
    let onChange = () => { };
    let match = null, g = null, set = { A: null, B: null }, ord = { A: null, B: null }, botFor = { A: null, B: null }, botMem = { A: {}, B: {} }, lastPlayed = 0;
    const sideOf = t => match.side[t], teamOf = s => (match.side.A === s ? 'A' : 'B');
    const newMatch = () => ({ v: R.VERSION, mid: Math.random().toString(36).slice(2, 8), round: 1, side: { A: opt.soloSide || 'han', B: R.other(opt.soloSide || 'han') }, total: { A: 0, B: 0 }, rounds: [] });
    const publish = () => {
      net.set('full', { match, g });
      for (const t of ['A', 'B']) net.set('view/' + t, { ...R.viewFor(g, sideOf(t)), team: t, match });
    };
    const freshRound = () => { g = R.newGame(); set = { A: null, B: null }; ord = { A: null, B: null }; botMem = { A: {}, B: {} }; net.set('setup/A', null); net.set('setup/B', null); net.set('orders/A', null); net.set('orders/B', null); publish(); };
    const validSet = t => set[t] && set[t].gid === g.gid && !R.checkSetup(g.cfg, sideOf(t), set[t].s).length;
    const validOrd = t => ord[t] && ord[t].gid === g.gid && ord[t].turn === g.turn;
    function tryAdvance() {
      if (!g) return;
      if (g.phase === 'setup') {
        for (const t of ['A', 'B']) if (botFor[t] && !validSet(t)) set[t] = { gid: g.gid, s: botFor[t].setup };
        if (validSet('A') && validSet('B')) { g = R.applySetup(g, { [sideOf('A')]: set.A.s, [sideOf('B')]: set.B.s }); publish(); onChange(); setTimeout(tryAdvance, 50); }
        return;
      }
      if (g.phase !== 'playing') return;
      for (const t of ['A', 'B']) if (botFor[t] && !validOrd(t)) ord[t] = { gid: g.gid, turn: g.turn, o: botFor[t].order(R.viewFor(g, sideOf(t)), botMem[t]) };
      if (validOrd('A') && validOrd('B')) resolve();
    }
    function resolve(force) {
      const o = {}; for (const t of ['A', 'B']) o[sideOf(t)] = validOrd(t) ? ord[t].o : [];
      g = R.resolveTurn(g, o);
      if (g.phase === 'over' && !match.rounds.some(r => r.gid === g.gid)) {
        const r = { gid: g.gid, round: match.round, side: { ...match.side }, A: g.score[sideOf('A')], B: g.score[sideOf('B')], han: g.score.han, xn: g.score.xn, reason: g.over.reason };
        match.rounds.push(r); match.total.A += r.A; match.total.B += r.B;
      }
      publish(); onChange(true);
      if (botFor.A && botFor.B && g.phase !== 'over') setTimeout(tryAdvance, opt.solo ? 50 : 400);
    }
    net.on('setup/A', v => { set.A = v; tryAdvance(); onChange(); });
    net.on('setup/B', v => { set.B = v; tryAdvance(); onChange(); });
    net.on('orders/A', v => { ord.A = v; tryAdvance(); onChange(); });
    net.on('orders/B', v => { ord.B = v; tryAdvance(); onChange(); });
    await new Promise(res => net.on('full', v => { if (!g) { if (v && v.match && v.match.v === R.VERSION && v.g && v.g.v === R.VERSION && !opt.solo) { match = v.match; g = v.g; lastPlayed = g.hist.length; } else { match = newMatch(); freshRound(); } res(); } }));
    if (opt.solo) { botFor.B = opt.bot; }
    const api = {
      get match() { return match; }, get g() { return g; }, set, ord, botFor, validSet, validOrd, sideOf, teamOf,
      nextRound() { match.round = 2; match.side = { A: match.side.B, B: match.side.A }; freshRound(); onChange(); },
      restartRound() { match.rounds = match.rounds.filter(r => r.gid !== g.gid); match.total = { A: match.rounds.reduce((a, r) => a + r.A, 0), B: match.rounds.reduce((a, r) => a + r.B, 0) }; freshRound(); onChange(); },
      resetAll() { match = newMatch(); freshRound(); onChange(); },
      force() { if (g.phase === 'playing') resolve(true); },
      bot(t, on) { botFor[t] = on ? B.randomBot(sideOf(t)) : null; tryAdvance(); onChange(); },
      tryAdvance,
    };
    api.onChange = fn => (onChange = fn);
    return api;
  }

  // 依完整局面畫圖（老師、揭曉、重播用）
  const unitsOf = (L, s) => L.filter(u => u.s === s && !u.dead && !u.gone).map(u => ({ at: u.at, t: u.t }));
  const fullState = (g, extra = {}) => ({ units: { han: unitsOf(g.units, 'han'), xn: unitsOf(g.units, 'xn') }, see: null, ...extra });

  if (role === 'ref') return refereeUI();
  return teamUI();

  // ====================== 老師畫面 ======================
  async function refereeUI() {
    document.body.classList.add('ref');
    $('#top .side').textContent = `老師（裁判）｜房號 ${room}`;
    const ref = await referee();
    let replayK = null, busy = false;
    const arrowsOf = () => { const A = []; const g = ref.g; if (g.phase !== 'playing') return A; for (const t of ['A', 'B']) if (ref.validOrd(t)) for (const o of R.sanitize(g, ref.sideOf(t), ref.ord[t].o)) A.push({ side: ref.sideOf(t), path: [o.from, ...o.path] }); return A; };
    async function render(fresh) {
      const g = ref.g, m = ref.match;
      $('#tturn').textContent = `第 ${m.round} 局　` + (g.phase === 'setup' ? '整軍中' : g.phase === 'over' ? '本局結束' : `第 ${g.turn}／${g.cfg.turns} 回合`);
      if (fresh && g.hist.length > 1 && !busy) {
        const h = g.hist[g.hist.length - 1], prev = g.hist[g.hist.length - 2]; busy = true;
        await playTurn({ han: unitsOf(prev.units, 'han'), xn: unitsOf(prev.units, 'xn') }, h.moves.map(x => ({ s: x.s, n: x.c, path: x.path })), h.battles, fullState(g, { arrows: arrowsOf() }), `第 ${h.turn} 回合`);
        busy = false; return render();
      } else if (!busy && replayK == null) draw(fullState(g, { arrows: arrowsOf() }));
      const st = t => { const s = ref.sideOf(t); const done = g.phase === 'setup' ? ref.validSet(t) : g.phase === 'playing' ? ref.validOrd(t) : true; return `<div><b>${TN[t]}</b>：${sideTag(s)}　${g.phase === 'over' ? '' : done ? '✓ 已送出' : '還在討論…'}${ref.botFor[t] ? '（電腦代打）' : ''}</div>`; };
      const last = g.hist.length > 1 ? g.hist[g.hist.length - 1] : null;
      const rounds = m.rounds.map(r => `<tr><td>第 ${r.round} 局</td><td>${r.side.A === 'han' ? '南軍' : '北軍'} ${r.A}</td><td>${r.side.B === 'han' ? '南軍' : '北軍'} ${r.B}</td></tr>`).join('');
      panel.innerHTML = `
        <div class="card"><h2>掃條碼加入（房號 ${room}）</h2><p class="sub" style="margin-top:0">每一隊用一台手機或平板，掃自己那一隊的條碼。第一局甲隊當${SN[m.round === 1 ? m.side.A : m.side.B]}，第二局互換。</p>
          <div class="qr">${['A', 'B'].map(t => `<div><b>${TN[t]}（這一局：${SN[ref.sideOf(t)]}）</b>${qrSvg(joinUrl(t))}<a href="${joinUrl(t)}" target="_blank">${esc(joinUrl(t))}</a></div>`).join('')}</div></div>
        <div class="card"><h2>第 ${m.round} 局　${g.phase === 'setup' ? '整軍' : g.phase === 'over' ? '結束' : `第 ${g.turn} 回合`}</h2>${st('A')}${st('B')}
          <div class="score" style="margin-top:8px"><div>本局 南軍<b>${g.score.han}</b></div><div>本局 北軍<b>${g.score.xn}</b></div></div>
          ${g.over ? `<div class="okbox">本局結束：${esc(g.over.reason)}。南軍 ${g.over.han}，北軍 ${g.over.xn}。</div>` : ''}
          <table class="t" style="margin-top:8px"><tr><th></th><th>甲隊</th><th>乙隊</th></tr>${rounds}<tr><td><b>總分</b></td><td><b>${m.total.A}</b></td><td><b>${m.total.B}</b></td></tr></table>
          <div class="row" style="margin-top:10px">
            ${g.phase === 'over' && m.round === 1 ? '<button class="btn go" data-a="next">開始第二局（互換陣營）</button>' : ''}
            ${g.phase === 'over' && m.round === 2 ? '<button class="btn go" data-a="story">揭曉：這是哪一場戰爭？</button>' : ''}
            ${g.hist.length > 1 ? '<button class="btn sm" data-a="replay">逐回合重播</button>' : ''}
          </div></div>
        ${last ? `<div class="card"><h2>第 ${last.turn} 回合戰報（雙方全部）</h2>${reportHtml({ ...last, regroup: last.regroup, starved: last.starved }, null)}
          <h3>雙方命令</h3>${['han', 'xn'].map(s => `<div class="rep">${sideTag(s)} ${last.moves.filter(x => x.s === s).map(x => `${listStr(x.c)}：${x.path.map(NN).join(' → ')}`).join('；') || '全軍原地不動'}</div>`).join('')}</div>` : ''}
        <div class="card"><h2>老師工具</h2>
          <div class="row">${['A', 'B'].map(t => `<button class="btn sm" data-a="bot" data-t="${t}">${ref.botFor[t] ? '取消' : ''}${TN[t]}電腦代打</button>`).join('')}
          ${g.phase === 'playing' ? '<button class="btn sm" data-a="force">強制結算本回合（沒下令的原地不動）</button>' : ''}</div>
          <div class="row" style="margin-top:8px"><button class="btn sm" data-a="restart">重開這一局</button><button class="btn sm" data-a="reset">全部重來（回到第一局）</button>${g.phase !== 'setup' ? '<button class="btn sm" data-a="rules">規則說明</button>' : '<button class="btn sm" data-a="rules">規則說明</button>'}</div>
          <p class="sub" style="margin-bottom:0">地圖上看得到雙方全部部隊；已經送出的命令會畫成箭頭。學生畫面只看得到自己視野內的敵軍。</p></div>
        <div id="extra"></div>`;
      panel.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a, b.dataset.t));
    }
    async function act(a, t) {
      if (a === 'next') { if (confirm('開始第二局？兩隊互換陣營。')) ref.nextRound(); }
      else if (a === 'restart') { if (confirm('重開這一局？這一局的進度會清掉。')) ref.restartRound(); }
      else if (a === 'reset') { if (confirm('全部重來？兩局的分數都會清掉。')) ref.resetAll(); }
      else if (a === 'force') ref.force();
      else if (a === 'bot') ref.bot(t, !ref.botFor[t]);
      else if (a === 'replay') replay();
      else if (a === 'rules') { $('#extra').innerHTML = `<div class="card">${rulesHtml()}</div>`; $('#extra').scrollIntoView({ behavior: 'smooth' }); }
      else if (a === 'story') { window.CSStory ? CSStory.open({ S, caption, after: () => render() }) : toast('史實說明還沒放進來'); }
    }
    async function replay() {
      const g = ref.g; if (g.hist.length < 2) return; replayK = 1;
      const show = async k => {
        const h = g.hist[k], prev = g.hist[k - 1];
        $('#extra').innerHTML = `<div class="card"><h2>重播：第 ${h.turn} 回合</h2>${reportHtml(h, null)}<div class="row"><button class="btn sm" id="rp">◀ 上一回合</button><button class="btn sm" id="rn">下一回合 ▶</button><button class="btn sm" id="rx">結束重播</button></div></div>`;
        $('#rp').disabled = k <= 1; $('#rn').disabled = k >= g.hist.length - 1;
        $('#rp').onclick = () => show(k - 1); $('#rn').onclick = () => show(k + 1); $('#rx').onclick = () => { replayK = null; $('#extra').innerHTML = ''; render(); };
        busy = true; await playTurn({ han: unitsOf(prev.units, 'han'), xn: unitsOf(prev.units, 'xn') }, h.moves.map(x => ({ s: x.s, n: x.c, path: x.path })), h.battles, { units: { han: unitsOf(h.units, 'han'), xn: unitsOf(h.units, 'xn') }, see: null }, `重播第 ${h.turn} 回合`); busy = false;
      };
      await show(1); $('#extra').scrollIntoView({ behavior: 'smooth' });
    }
    ref.onChange(fresh => render(fresh));
    render();
  }

  // ====================== 隊伍畫面 ======================
  async function teamUI() {
    let ref = null;
    if (SOLO) { ref = await referee({ solo: true, soloSide: SOLO, bot: B.randomBot(R.other(SOLO)) }); ref.tryAdvance(); }
    const team = role;
    let v = null, prevV = null, draft = null, sel = null, pick = {}, orders = [], sentKey = '', played = '';
    const me = () => v && v.side, foe = () => R.other(me());
    const key = () => v ? `${v.gid}:${v.turn}:${v.phase}` : '';
    net.on('view/' + team, async x => {
      if (!x || x.v !== R.VERSION) { v = null; render(); return; }
      const old = v; v = x;
      if (!old || old.gid !== v.gid) { draft = null; orders = []; sel = null; pick = {}; sentKey = ''; }
      document.body.className = 'team ' + v.side;
      $('#top .side').textContent = `${SOLO ? '' : TN[team] + '｜'}你是${SN[v.side]}${SOLO ? '（對電腦）' : ''}`;
      const k = v.gid + ':' + (v.report ? v.report.turn : 0);
      if (old && old.gid === v.gid && v.report && played !== k && old.turn !== v.turn) {
        played = k; orders = []; sel = null; pick = {}; render(true);
        await playTurn({ [v.side]: old.mine.map(u => ({ at: u.at, t: u.t })), [R.other(v.side)]: old.enemy }, [...v.report.moves, ...v.report.seenMoves.filter(m => m.path.length > 1)], v.report.battles, viewState(), `第 ${v.report.turn} 回合`);
        render();
      } else { played = k; render(); }
    });
    function viewState(extra = {}) {
      if (!v) return { units: { han: [], xn: [] } };
      const s = v.side, e = R.other(s);
      const st = { units: { [s]: v.mine.map(u => ({ at: u.at, t: u.t })), [e]: v.enemy }, see: v.phase === 'over' ? null : v.see, ...extra };
      return st;
    }
    // ---- 整軍
    function setupUI() {
      const s = me(), cfg = v.cfg;
      if (!draft) draft = s === 'han' ? { gw: {}, ge: {} } : { bows: {}, herds: [] };
      const errs = R.checkSetup(cfg, s, draft), sentNow = sentKey === key();
      let h = '';
      if (s === 'han') {
        const total = {}; for (const r of R.GATES) for (const t of R.HAN_TYPES) total[t] = (total[t] || 0) + (+draft[r][t] || 0);
        const cost = R.costOf(total);
        h += `<div class="card"><h2>整軍：你是${sideTag('han')}，要出塞遠征</h2>
          <p class="sub" style="margin-top:0">用 ${cfg.budget} 點編組部隊，分配到西路、東路兩個塞口出發（可以只走一路）。目標：找到北軍並擊破、奪走他們的畜群、攻下北方城寨。${cfg.turns} 回合後結算。</p>
          <div class="big">已用 <b style="color:${cost > cfg.budget ? 'var(--warn)' : 'var(--ink)'}">${cost}</b> ／ ${cfg.budget} 點</div>
          <table class="t" style="margin-top:6px"><tr><th>兵種</th><th>西路</th><th>東路</th></tr>
          ${R.HAN_TYPES.map(t => `<tr><td><b>${T[t].name}</b>（${T[t].cost} 點）<span class="tdesc">${DESC[t]}</span></td>${R.GATES.map(r => `<td><span class="ctr"><button data-r="${r}" data-t="${t}" data-d="-1" ${sentNow ? 'disabled' : ''}>－</button><b>${+draft[r][t] || 0}</b><button data-r="${r}" data-t="${t}" data-d="1" ${sentNow ? 'disabled' : ''}>＋</button></span></td>`).join('')}</tr>`).join('')}
          </table>`;
      } else {
        const n = Object.values(draft.bows).reduce((a, b) => a + (+b || 0), 0);
        h += `<div class="card"><h2>布陣：你是${sideTag('xn')}，在自己的草原上</h2>
          <p class="sub" style="margin-top:0">把 ${cfg.xnBows} 隊弓騎和 ${cfg.herds} 群畜群放到北方的點位上。南軍會從南邊兩個塞口出發，穿過大漠來找你。守住城寨、保住畜群、讓南軍損兵折將。${cfg.turns} 回合後結算。</p>
          <div class="big">弓騎 <b>${n}</b> ／ ${cfg.xnBows}　畜群 <b>${draft.herds.length}</b> ／ ${cfg.herds}</div>
          <table class="t" style="margin-top:6px"><tr><th>點位</th><th>弓騎</th><th>畜群</th></tr>
          ${R.XN_OK.map(nd => `<tr><td><b>${NN(nd)}</b>${nd === 'ty' ? '<span class="tdesc">城中有積粟</span>' : ''}</td><td><span class="ctr"><button data-n="${nd}" data-d="-1" ${sentNow ? 'disabled' : ''}>－</button><b>${+draft.bows[nd] || 0}</b><button data-n="${nd}" data-d="1" ${sentNow ? 'disabled' : ''}>＋</button></span></td><td>${R.HERD_OK.includes(nd) ? `<input type="checkbox" data-h="${nd}" ${draft.herds.includes(nd) ? 'checked' : ''} ${sentNow ? 'disabled' : ''} style="width:22px;height:22px">` : ''}</td></tr>`).join('')}
          </table><p class="sub">${DESC.bow}<br>${DESC.herd}</p>`;
      }
      h += errs.length ? `<div class="warnbox">${errs.map(esc).join('<br>')}</div>` : '<div class="okbox">編組完成，可以送出。</div>';
      h += sentNow ? `<div class="okbox">已送出，等對方完成整軍…</div><button class="btn sm" id="unsend">我要修改</button>` : `<button class="btn go wide" id="send" ${errs.length ? 'disabled' : ''}>送出${s === 'han' ? '整軍' : '布陣'}</button>`;
      h += `</div><div class="card">${rulesHtml(s)}</div>`;
      panel.innerHTML = h;
      panel.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const c = draft[b.dataset.r]; c[b.dataset.t] = Math.max(0, (+c[b.dataset.t] || 0) + +b.dataset.d); setupUI(); });
      panel.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { draft.bows[b.dataset.n] = Math.max(0, (+draft.bows[b.dataset.n] || 0) + +b.dataset.d); setupUI(); });
      panel.querySelectorAll('[data-h]').forEach(b => b.onchange = () => { const nd = b.dataset.h; draft.herds = b.checked ? [...draft.herds.filter(x => x !== nd), nd].slice(-v.cfg.herds) : draft.herds.filter(x => x !== nd); setupUI(); });
      if ($('#send')) $('#send').onclick = () => { net.set('setup/' + team, { gid: v.gid, s: draft }); sentKey = key(); setupUI(); toast('已送出'); };
      if ($('#unsend')) $('#unsend').onclick = () => { net.set('setup/' + team, null); sentKey = ''; setupUI(); };
      // 地圖預覽
      const pv = { han: [], xn: [] };
      if (s === 'han') { for (const r of R.GATES) for (const t of R.HAN_TYPES) for (let i = 0; i < (+draft[r][t] || 0); i++) pv.han.push({ at: r, t }); }
      else { for (const nd in draft.bows) for (let i = 0; i < (+draft.bows[nd] || 0); i++) pv.xn.push({ at: nd, t: 'bow' }); for (const nd of draft.herds) pv.xn.push({ at: nd, t: 'herd' }); }
      draw({ units: pv, see: s === 'han' ? ['gw', 'ge', 'dw', 'dc', 'de'] : null });
      tapHandler = s === 'xn' && !sentNow ? (nd => { if (!R.XN_OK.includes(nd)) return toast('弓騎只能放在大漠以北', 'var(--warn)'); const n = Object.values(draft.bows).reduce((a, b) => a + (+b || 0), 0); if (n < v.cfg.xnBows) { draft.bows[nd] = (+draft.bows[nd] || 0) + 1; setupUI(); } else toast('弓騎已經放滿了；用表格的「－」減少', 'var(--warn)'); }) : null;
    }
    // ---- 下令
    const remainAt = n => { const L = v.mine.filter(u => u.at === n), used = {}; for (const o of orders) if (o.from === n) for (const t in o.n) used[t] = (used[t] || 0) + o.n[t]; const c = R.countBy(L); for (const t in used) c[t] -= used[t]; return c; };
    const speedOf = (n, pk) => { const types = Object.keys(pk).filter(t => pk[t] > 0); if (!types.length) return 0; let sp = Math.min(...types.map(t => T[t].sp)); if (me() === 'han' && !pk.guide && sp > 1) sp = 1; return sp; };
    const enemyAt = n => v.enemy.filter(u => u.at === n);
    const visEnemyStart = n => enemyAt(n).filter(u => u.t !== 'herd').length > 0;
    function reach() {
      if (!sel) return [];
      const sp = speedOf(sel, pick); if (!sp) return [];
      const one = R.ADJ[sel].filter(n => !(blockFirst() && visEnemyStart(n)));
      const out = one.map(n => ({ n, path: [n] }));
      if (sp >= 2) for (const a of one) { if (visEnemyStart(a)) continue; for (const b of R.ADJ[a]) if (b !== sel && !out.some(x => x.n === b)) out.push({ n: b, path: [a, b] }); }
      return out;
    }
    const blockFirst = () => (pick.cart > 0 || pick.herd > 0);
    function destNote(n) {
      const notes = []; let warn = false;
      const mine = Object.keys(pick).reduce((a, t) => a + (pick[t] || 0) * T[t].str, 0);
      const e = enemyAt(n).filter(u => u.t === 'bow'), eh = enemyAt(n).filter(u => u.t !== 'bow');
      if (me() === 'han') {
        if (e.length) { const ring = pick.cart > 0 || v.mine.some(u => u.at === n && u.t === 'cart'); const mp = mine * (ring ? v.cfg.ring : 1); notes.push(`看得到北軍弓騎 ${e.length} 隊（戰力約 ${e.length}）。你派去的戰力約 ${f(mp)}${ring ? '（含車環 ×2）' : ''}${mp > e.length ? '：可能打得贏，但他們一敗就四散，除非被合圍' : '：打不過'}`); warn = mp <= e.length; }
        if (eh.some(u => u.t === 'herd')) notes.push(e.length ? '那裡有畜群，但有弓騎護著' : '那裡有畜群，站上去就能奪走（+2）');
        if (n === 'ty' && v.city !== 'han') notes.push('北方城寨：沒有北軍守時站上去就攻下（+3），城中積粟補滿附近部隊的乾糧');
        if (R.CSN || false) { }
        if (CSR.NODES[n].kind === 'desert') notes.push('大漠：每回合多吃一份乾糧');
        if (!pick.guide && R.GATES.includes(sel) === false && false) { }
        if (R.GATES.includes(n)) notes.push('回到塞口：補滿乾糧');
        const carts = v.mine.filter(u => u.t === 'cart').map(u => u.at);
        if (!pick.cart && !R.GATES.includes(n) && !carts.some(c => R.dist(c, n) <= 1)) notes.push('離武剛車太遠，補不到糧（靠隨身乾糧）');
      } else {
        const h = enemyAt(n).filter(u => u.s !== 'xn');
        const HU = enemyAt(n); if (HU.length) { const ring = HU.some(u => u.t === 'cart'); const hp = HU.reduce((a, u) => a + T[u.t].str, 0) * (ring ? v.cfg.ring : 1); notes.push(`看得到南軍 ${listStr(R.countBy(HU))}，戰力約 ${f(hp)}${ring ? '（有武剛車，結成車環 ×2）' : ''}；你派去的戰力 ${f(mine)}${mine > hp ? '：打得贏' : '：打不過'}${ring && mine <= hp ? '。衝撞車環失敗，散不開' : ''}`); warn = mine <= hp; }
        if (n === 'ty') notes.push('北方城寨：最後一回合結束時沒被南軍攻下，你就得 3 分');
      }
      return { t: notes.join('。'), warn };
    }
    function ordersUI() {
      const s = me(), sentNow = sentKey === key(), cfg = v.cfg;
      const nodes = [...new Set(v.mine.map(u => u.at))].sort((a, b) => R.NODES[a].y - R.NODES[b].y);
      let h = `<div class="card"><h2>第 ${v.turn}／${cfg.turns} 回合：${sideTag(s)}下令</h2>
        <div class="score"><div>南軍得分<b>${v.score.han}</b></div><div>北軍得分<b>${v.score.xn}</b></div></div>
        ${v.scoutNote && s === 'han' ? `<div class="okbox">${esc(v.scoutNote)}</div>` : ''}
        ${v.gone ? `<div class="sub">另有 ${v.gone} 隊弓騎散開中，下一回合結束時重新聚集。</div>` : ''}`;
      if (sentNow) {
        h += `<div class="okbox">命令已送出，等對方…</div>${orders.map(o => `<div class="ord">${esc(ordText(o))}</div>`).join('') || '<div class="sub">全軍原地不動</div>'}<button class="btn sm" id="unsend" style="margin-top:6px">我要改命令</button></div>`;
      } else {
        h += `<h3>1. 選一個點位的部隊（也可以直接點地圖）</h3>${nodes.map(n => { const c = remainAt(n), L = v.mine.filter(u => u.at === n); const fd = s === 'han' ? Math.min(...L.filter(u => u.t !== 'cart').map(u => u.food), 9) : 9;
          return `<button class="stack ${n === sel ? 'on' : ''}" data-s="${n}"><b>${NN(n)}</b>：${listStr(c) === '無' ? '（都已下令）' : listStr(c)}${s === 'han' && fd < 9 && !R.GATES.includes(n) ? `<span class="food" title="乾糧">　乾糧${[0, 1, 2].map(i => `<i class="${i < fd ? 'on' : ''}"></i>`).join('')}</span>${fd <= 0 ? ' <b style="color:var(--warn)">斷糧！</b>' : ''}` : ''}${s === 'han' && L.some(u => u.t === 'cart') ? `<span class="sub">　車上存糧 ${L.filter(u => u.t === 'cart').reduce((a, u) => a + (v.cart[u.id] || 0), 0)}</span>` : ''}</button>`; }).join('')}`;
        if (sel) {
          const c = remainAt(sel), types = Object.keys(c).filter(t => c[t] > 0);
          h += `<h3>2. ${NN(sel)}：要派哪些部隊？</h3><table class="t">${types.map(t => `<tr><td>${T[t].name}<span class="tdesc">還有 ${c[t]}</span></td><td><span class="ctr"><button data-p="${t}" data-d="-1">－</button><b>${pick[t] || 0}</b><button data-p="${t}" data-d="1">＋</button></span></td></tr>`).join('')}</table>
            <div class="row" style="margin-top:6px"><button class="btn sm" id="all">全部派出</button><button class="btn sm" id="none">清除</button></div>`;
          const sp = speedOf(sel, pick);
          if (sp) {
            if (s === 'han' && !pick.guide && Object.keys(pick).some(t => pick[t] > 0 && T[t].sp > 1)) h += `<div class="warnbox">這一隊沒有嚮導，會迷路：每回合只能走 1 格。</div>`;
            h += `<h3>3. 去哪裡？（地圖上發亮的點位也可以直接點）</h3>${reach().map(x => { const d = destNote(x.n); return `<button class="dest ${d.warn ? 'warn' : ''}" data-go="${x.n}">→ ${NN(x.n)}${x.path.length > 1 ? `（經${NN(x.path[0])}，走兩格）` : ''}${d.t ? `<small>${esc(d.t)}</small>` : ''}</button>`; }).join('') || '<div class="sub">沒有能去的地方（武剛車、畜群不能走進有敵軍的點位）。</div>'}`;
          } else h += `<div class="sub">先用 ＋ 選要派的部隊。沒下令的部隊原地不動${s === 'han' ? '（有武剛車在場就結成車環）' : ''}。</div>`;
        }
        h += `<h3>這一回合的命令</h3>${orders.map((o, i) => `<div class="ord"><span>${esc(ordText(o))}</span><button data-x="${i}">✕</button></div>`).join('') || '<div class="sub">還沒有命令：沒下令的部隊原地不動。</div>'}
          <button class="btn go wide" id="send" style="margin-top:10px">送出第 ${v.turn} 回合命令</button></div>`;
      }
      if (v.report) h += `<div class="card"><h2>第 ${v.report.turn} 回合戰報</h2>${reportHtml(v.report, s)}</div>`;
      h += `<div class="card">${rulesHtml(s)}</div>`;
      panel.innerHTML = h;
      panel.querySelectorAll('[data-s]').forEach(b => b.onclick = () => selectNode(b.dataset.s));
      panel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const t = b.dataset.p, c = remainAt(sel); pick[t] = Math.max(0, Math.min(c[t] || 0, (pick[t] || 0) + +b.dataset.d)); ordersUI(); });
      panel.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goTo(b.dataset.go));
      panel.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { orders.splice(+b.dataset.x, 1); ordersUI(); });
      if ($('#all')) $('#all').onclick = () => { pick = { ...remainAt(sel) }; ordersUI(); };
      if ($('#none')) $('#none').onclick = () => { pick = {}; ordersUI(); };
      if ($('#send')) $('#send').onclick = () => { net.set('orders/' + team, { gid: v.gid, turn: v.turn, o: orders }); sentKey = key(); sel = null; pick = {}; ordersUI(); toast('命令已送出'); };
      if ($('#unsend')) $('#unsend').onclick = () => { net.set('orders/' + team, null); sentKey = ''; ordersUI(); };
      const tg = reach().map(x => x.n);
      if (!playing) draw(viewState({ sel, targets: tg, mineAt: nodes, arrows: orders.map(o => ({ side: s, path: [o.from, ...o.path] })) }));
      tapHandler = sentNow ? null : (n => { if (sel && tg.includes(n)) goTo(n); else if (v.mine.some(u => u.at === n)) selectNode(n); });
    }
    function selectNode(n) { sel = sel === n ? null : n; pick = {}; if (sel) { const c = remainAt(sel); for (const t in c) if (c[t] > 0) pick[t] = c[t]; } ordersUI(); }
    function goTo(n) { const x = reach().find(r => r.n === n); if (!x) return; const nn = {}; for (const t in pick) if (pick[t] > 0) nn[t] = pick[t]; orders.push({ from: sel, path: x.path, n: nn }); sel = null; pick = {}; ordersUI(); }
    const ordText = o => `${NN(o.from)} → ${o.path.map(NN).join(' → ')}：${listStr(o.n)}`;
    // ---- 結束
    function overUI() {
      const s = me(), m = v.match;
      const won = v.score[s] > v.score[R.other(s)] ? '你們這一局得分較高！' : v.score[s] < v.score[R.other(s)] ? '這一局對方得分較高。' : '這一局雙方同分。';
      panel.innerHTML = `<div class="card"><h2>本局結束：${esc(v.over.reason)}</h2>
        <div class="score"><div>南軍<b>${v.score.han}</b></div><div>北軍<b>${v.score.xn}</b></div></div><p class="big">${won}</p>
        <p class="sub">地圖上現在顯示雙方全部的部隊。${SOLO ? '' : m.round === 1 ? '等老師開始第二局：兩隊互換陣營。' : '兩局都打完了，等老師揭曉。'}</p>
        ${m && !SOLO ? `<table class="t"><tr><th></th><th>甲隊</th><th>乙隊</th></tr>${m.rounds.map(r => `<tr><td>第 ${r.round} 局</td><td>${r.A}</td><td>${r.B}</td></tr>`).join('')}<tr><td><b>總分</b></td><td><b>${m.total.A}</b></td><td><b>${m.total.B}</b></td></tr></table>` : ''}
        ${SOLO ? `<p>電腦對手的打法：${esc(ref.botFor.B ? ref.botFor.B.name : '')}</p><div class="row"><a class="btn" href="?solo=${s}">再玩一次</a><a class="btn ${R.other(s)}" href="?solo=${R.other(s)}">換邊（當${SN[R.other(s)]}）</a><button class="btn go" id="story">揭曉：這是哪一場戰爭？</button></div>` : ''}</div>
        ${v.report ? `<div class="card"><h2>最後一回合戰報</h2>${reportHtml(v.report, s)}</div>` : ''}`;
      if ($('#story')) $('#story').onclick = () => (window.CSStory ? CSStory.open({ S, caption, after: () => render() }) : toast('史實說明還沒放進來'));
      if (!playing) draw(viewState()); tapHandler = null;
    }
    function render(skipDraw) {
      if (!v) { panel.innerHTML = `<div class="card"><h2>等老師開局…</h2><p class="sub">房號 ${room}。老師開好房間後，這個畫面會自動更新。</p></div>`; return; }
      $('#tturn').textContent = (v.match && !SOLO ? `第 ${v.match.round} 局　` : '') + (v.phase === 'setup' ? '整軍' : v.phase === 'over' ? '本局結束' : `第 ${v.turn}／${v.cfg.turns} 回合`);
      if (v.phase === 'setup') setupUI(); else if (v.phase === 'playing') ordersUI(); else overUI();
    }
    render();
  }

  // ====================== 說明 ======================
  function rulesHtml(s) {
    return `<h2>規則重點</h2><div class="sub" style="color:var(--ink)">
      <p><b>每回合：</b>雙方同時秘密下令。看不到的地方蓋著雪霧和問號，要派部隊靠近才看得到。</p>
      <p><b>交戰：</b>同一個點位上有雙方部隊就交戰，戰力高的勝。敗方折損＝勝方戰力 ×0.4，勝方折損＝敗方戰力 ×0.2（四捨五入）。走兩格的部隊，如果半路那一格有原地不動的敵軍，會在那裡停下交戰。</p>
      <p><b>合圍：</b>同一回合從兩個以上的方向攻進同一點位（原地不動也算一個方向），戰力 ×1.5。武剛車結成的車環不怕合圍。</p>
      <p><b>敗退：</b>南軍打輸就往塞口方向退一格，退路被堵死就全軍覆沒。北軍打輸就「遇攻即散」（見下），除非被合圍或衝撞車環失敗；那時南軍若有刀戟騎或鐵甲騎在場，北軍全數殲滅。</p>
      <p><b>南軍的糧：</b>騎兵和嚮導出塞時帶 ${R.DEFAULTS.food} 回合乾糧，每回合吃 1，在大漠多吃 1。武剛車在同一格或相鄰就從車上補滿（每輛車載 ${R.DEFAULTS.cartFood} 份）；回到塞口、奪到畜群、攻下城寨也能補滿。乾糧吃完戰力減半，連續 2 回合沒糧就潰散。北軍不用帶糧。</p>
      <p><b>計分：</b>南軍：殲滅北軍弓騎每隊 +1、奪得畜群每群 +2、攻下北方城寨 +3。北軍：南軍每損失一隊（戰死、潰散、斷糧都算）+1，第 8 回合結束時城寨還沒被攻下 +3。兩局互換陣營，分數相加。</p>
      ${s !== 'xn' ? `<p><b>南軍兵種：</b></p>${R.HAN_TYPES.map(t => `<p>・${T[t].name}（${T[t].cost} 點）：${DESC[t]}</p>`).join('')}` : ''}
      ${s !== 'han' ? `<p><b>北軍：</b></p><p>・${DESC.bow}</p><p>・${DESC.herd}</p>` : ''}</div>`;
  }
})();
