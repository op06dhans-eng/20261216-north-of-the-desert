// 出塞 第三版 —— 畫面與連線：老師開房間、兩隊掃條碼、開局教學、五軍同時秘密下令、重播、揭曉
(async function () {
  'use strict';
  const R = window.CSR3, B = window.CSB3, F = window.CSField;
  const $ = s => document.querySelector(s);
  // 不換頁就切換模式（首頁→對電腦、再玩一次、老師開房間）：在預覽視窗或被包起來的網頁裡，換網址會被擋，所以一律在頁內重開
  const nav = q => { try { history.replaceState(null, '', q); } catch (e) { } boot(q); };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-nav]'); if (a) { e.preventDefault(); nav(a.getAttribute('data-nav')); return; }
    const t = e.target.closest('[data-train]'); if (t) { e.preventDefault(); openTrain(); }
  });
  // 軍事訓練：課堂用單一檔把 train.html 內嵌成 base64，用 iframe 打開（不換頁）；網路版直接開 train.html
  function openTrain() {
    const src = document.getElementById('trainsrc');
    if (!src) { location.href = 'train.html'; return; }
    const html = new TextDecoder().decode(Uint8Array.from(atob(src.textContent.trim()), c => c.charCodeAt(0)));
    const fr = document.createElement('iframe'); fr.id = 'trainframe'; fr.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:5000;background:#000'; fr.setAttribute('allow', 'fullscreen');
    fr.srcdoc = html; document.body.appendChild(fr); setTimeout(() => { try { fr.contentWindow.focus(); } catch (e) { } }, 300);
  }
  window.__nav = nav; window.addEventListener('message', e => { if (e.data === 'cs-train-close') { const f = document.getElementById('trainframe'); if (f) f.remove(); } });
  boot(location.search);

  async function boot(search) {
  const params = new URLSearchParams(search);
  // 重開前清掉上一次的畫面
  if (window.__S) { try { window.__S.destroy(); } catch (e) { } window.__S = null; } window.SCENE_READY = false; window.__T = null;
  for (const id of ['panel', 'mapbtn', 'cap', 'hint', 'sendbar', 'tturn']) { const el = document.getElementById(id); if (el) el.innerHTML = ''; }
  { const sb = document.getElementById('storybar'); if (sb) sb.remove(); const tf = document.getElementById('trainframe'); if (tf) tf.remove(); }
  $('#cap').style.display = 'none'; $('#sendbar').style.display = 'none'; $('#tut').style.display = 'none'; $('#help').style.display = 'none'; document.body.className = 'home';
  const SOLO = ['han', 'xn'].includes(params.get('solo')) ? params.get('solo') : '';
  let role = SOLO ? 'A' : params.get('role');
  let room = SOLO ? 'SOLO' : (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const LOCAL = params.get('local') === '1', LQ = LOCAL ? '&local=1' : '';
  const TN = { A: '甲隊', B: '乙隊' }, SN = { han: '南軍', xn: '北軍' }, OT = { A: 'B', B: 'A' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const parse = v => { if (v == null) return null; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return null; } };
  const P = R.P, other = s => (s === 'han' ? 'xn' : 'han');
  const panel = $('#panel'), cap = $('#cap'), mapbtn = $('#mapbtn'), sendbar = $('#sendbar'), hint = $('#hint');
  const TERR = { grass: '草原', hill: '小丘', dune: '沙丘', river: '河', ford: '渡口', camp: '營地' };
  const cellName = c => `(${'甲乙丙丁戊己庚'[c[0]]}${c[1] + 1})${TERR[F.kind(c[0], c[1])] === '草原' ? '' : TERR[F.kind(c[0], c[1])]}`;
  const sideTag = s => `<span class="${s === 'han' ? 'tagH' : 'tagX'}">${SN[s]}</span>`;
  const f1 = x => (Math.round(x * 100) / 100).toString();
  function toast(msg, color) { const t = $('#toast'); t.textContent = msg; t.style.background = color || 'var(--ok)'; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(() => (t.style.display = 'none'), 2600); }
  function setNet(st, msg) { const d = $('#net'); d.className = st; d.textContent = st === 'ok' ? '● 已連線' : st === 'local' ? '● 單機測試' : st === 'solo' ? '● 對電腦' : st === 'off' ? '● 連線中斷，重連中…' : '● 連線錯誤：' + (msg || ''); }
  const caption = (t) => { cap.innerHTML = t || ''; cap.style.display = t ? 'block' : 'none'; };
  const setHint = (t) => { hint.innerHTML = t || ''; hint.style.display = t ? 'block' : 'none'; };
  const DESC = {
    hF: '輕裝弓騎，走在最前面探路、找敵軍。騎兵一回合走 2 格。',
    hL: '持長戟、環首刀的突騎，走在中軍左邊，替中軍擋住側面。主動攻擊 ×' + P.hanMelee + '（短兵近戰）。',
    hM: '兵車與弩手，載著全軍的糧，一回合只走 1 格。可以「結車營」：車圍成一圈不動，防守 ×' + P.ring + '，沒有側面、後方之分。中軍被擊潰＝這一局輸。',
    hR: '人馬披甲的重騎，走在中軍右邊，替中軍擋住側面。主動攻擊 ×' + P.hanMelee + '。',
    hB: '壓後的騎兵，守著中軍背後。主動攻擊 ×' + P.hanMelee + '。',
    xS: '首領所在的本隊，戰力最強（1.4）。被擊潰＝這一局輸。',
    xL: '左翼弓騎，來去如風。正面硬衝打不贏對方的騎兵，要繞到側面或後方。', xR: '右翼弓騎，來去如風。正面硬衝打不贏對方的騎兵，要繞到側面或後方。',
    xY: '人少（戰力 0.8）但最會繞路的游騎，適合繞到敵軍背後。',
    xC: '全部族的牛羊、帳幕和存糧，不能作戰、不能移動。被敵軍走進營地＝這一局輸。',
  };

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
      const Pp = p => ref(db, `hong/CS3_${room}/${p}`);
      return { set: (p, v) => set(Pp(p), v == null ? null : JSON.stringify(v)).catch(e => setNet('err', e.message)), on: (p, cb) => onValue(Pp(p), s => cb(parse(s.val())), e => setNet('err', e.message)) };
    } catch (e) { setNet('err', '無法載入連線程式'); return null; }
    setNet('local');
    const mem = {}, store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } } };
    let bc = null; try { bc = new BroadcastChannel('chusai3'); } catch (e) { }
    const pre = `chusai3:${room}:`, subs = {}, read = p => parse(store.get(pre + p)), fire = p => (subs[p] || []).forEach(cb => cb(read(p)));
    if (bc) bc.onmessage = e => { if (e.data && e.data.room === room) fire(e.data.p); };
    addEventListener('storage', e => { if (e.key && e.key.startsWith(pre)) fire(e.key.slice(pre.length)); });
    return { set: (p, v) => { store.set(pre + p, JSON.stringify(v ?? null)); try { bc && bc.postMessage({ room, p }); } catch (e) { } fire(p); return Promise.resolve(); }, on: (p, cb) => { (subs[p] ||= []).push(cb); cb(read(p)); } };
  }

  // ====================== 條碼 ======================
  const ONLINE = window.CS_ONLINE || 'https://op06dhans-eng.github.io/20261216-north-of-the-desert/', WEBOK = /^https?:$/.test(location.protocol) && !/claudeusercontent|claude\.ai/.test(location.host);
  const joinUrl = r => `${WEBOK ? location.origin + location.pathname : ONLINE}?role=${r}&room=${room}${WEBOK ? LQ : ''}`;
  const qrSvg = t => { try { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); } catch (e) { return ''; } };

  // ====================== 首頁 ======================
  if (!SOLO && (!['A', 'B', 'ref'].includes(role) || !room)) {
    if (role === 'ref') { nav(`?role=ref&room=${Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('')}${LQ}`); return; }
    $('#top .side').textContent = '出塞';
    panel.innerHTML = `<div class="card"><h2>出塞</h2>
      <p class="sub" style="margin-top:0">一支遠征軍帶著兵車和糧，深入草原找到了對手的主力；對手的騎兵來去如風，背後是全族的營地。雙方各有五支部隊，每回合同時秘密下令，${P.rounds} 回合定勝負。兩局互換陣營。</p>
      <p style="margin-bottom:6px"><b>先自己試一局（對電腦）：</b></p>
      <div class="row"><button class="btn han" data-nav="?solo=han" style="flex:1">我當南軍（遠征軍）</button><button class="btn xn" data-nav="?solo=xn" style="flex:1">我當北軍（草原）</button></div>
      <p style="margin:12px 0 6px"><b>出征前的軍事訓練（單人）：</b></p>
      <button class="btn wide" data-train style="display:block;width:100%">把兵車結成車營，擋住騎兵</button></div>
      <div class="card"><p style="margin-top:0"><b>課堂對戰：</b>請掃描老師畫面上的條碼，或輸入房號：</p>
      <input id="hroom" placeholder="房號（四碼）" maxlength="8" autocapitalize="characters" style="width:100%;padding:8px;border-radius:8px;border:1.5px solid var(--line);margin-bottom:8px">
      <div class="row"><button class="btn" id="ha" style="flex:1">加入甲隊</button><button class="btn" id="hb" style="flex:1">加入乙隊</button></div>
      <button class="btn go wide" id="hk" style="margin-top:12px;background:var(--gold);border-color:var(--gold);color:#fff">我是老師：開一間新房間</button>
      <p class="sub" style="margin:10px 0 0">同一台電腦開老師、甲隊、乙隊三個視窗測試：<a href="#" data-nav="?role=ref&room=TEST&local=1">單機測試</a>。</p></div>`;
    const go = r => { const code = $('#hroom').value.trim().toUpperCase(); if (!code) { $('#hroom').focus(); $('#hroom').placeholder = '請先輸入房號'; return; } nav(`?role=${r}&room=${encodeURIComponent(code)}`); };
    $('#ha').onclick = () => go('A'); $('#hb').onclick = () => go('B'); $('#hk').onclick = () => nav('?role=ref' + LQ);
    return;
  }
  document.body.className = role === 'ref' ? 'ref' : 'team';
  const net = await makeBackend();
  if (!net) { panel.innerHTML = `<div class="card"><h2>連不上線</h2><p>這台裝置載入不了連線程式（可能是網路不通，或是在預覽視窗裡打開；請下載後用 Chrome、Edge 或 Safari 開）。</p><p>遊戲網址：<a href="${ONLINE}">${ONLINE}</a></p><button class="btn" onclick="location.reload()">重試</button></div>`; return; }

  // ====================== 立體戰場 ======================
  let S = null, tapHandler = null;
  const onTap = c => { if (tapHandler) tapHandler(c); };
  try { S = CSFScene.create($('#map3'), { onTap, keep: params.get('keep') === '1', lowEnd: params.get('low') === '1', onLost: () => toast('立體地圖暫停了，請重新整理', 'var(--warn)') }); }
  catch (e) { $('#map3').innerHTML = `<div style="color:#fff;padding:20px">這台裝置畫不出立體戰場（${esc(e.message)}）。請換 Chrome、Edge 或 Safari 再試。</div>`; }
  window.__S = S;
  mapbtn.innerHTML = '<button id="mhome">回到全圖</button><button id="mfull">放大地圖</button>';
  $('#mhome').onclick = () => S && S.home(flipNow, 600);
  $('#mfull').onclick = () => { document.body.classList.toggle('mapfull'); $('#mfull').textContent = document.body.classList.contains('mapfull') ? '回到面板' : '放大地圖'; };
  let flipNow = false;
  const draw = st => { if (S) S.setUnits(st); };
  const TH = {}; const img = (a, cls) => { if (!S) return ''; const t = a.side === 'han' ? (a.kind === 'cart' ? 'cart' : a.t) : (a.kind === 'camp' ? 'herd' : 'bow'); const k = a.side + t; try { TH[k] ||= S.thumb(a.side, t); } catch (e) { return ''; } return `<img src="${TH[k]}" alt="" class="${cls || ''}">`; };
  const focusBtn = c => `<span class="btn sm" data-f="${c.join(',')}" style="margin-left:auto;white-space:nowrap">看這裡</span>`;
  const bindFocus = () => panel.querySelectorAll('[data-f]').forEach(b => b.onclick = e => { e.stopPropagation(); S && S.focus(b.dataset.f.split(',').map(Number)); });
  const hpDots = a => { let t = ''; for (let i = 0; i < (a.maxHp || 3); i++) t += a.hp >= i + 1 ? '●' : a.hp >= i + .5 ? '◐' : '○'; return t; };
  // 名牌上的加成（和夾水對陣一樣，看得到的數字都標在名牌上）
  const noteOf = a => { const n = []; if (a.side === 'han' && a.kind === 'cav') n.push('攻×' + P.hanMelee); if (a.ring) n.push('守×' + P.ring + ' 車營'); if (F.kind(a.x, a.y) === 'hill' && a.kind !== 'camp') n.push('守×' + P.hill + ' 小丘'); if (a.scat) n.push('散開中×' + P.scatK); return n.join('　'); };
  const withNotes = L => L.map(a => ({ ...a, note: noteOf(a) }));
  const armiesOf = (g, filter) => R.IDS.map(i => g.armies[i]).filter(a => a.alive && !a.hidden && (!filter || filter(a)));
  const stateOf = (g, extra = {}) => ({ armies: withNotes(armiesOf(g)), see: g.see || null, ...extra });

  // ---- 戰報文字
  const NM = (g, id) => { const a = g.armies[id]; return a ? `${sideTag(a.side)}${a.name}` : id; };
  const RES = { destroy: '<b>守方被擊潰</b>', half: '守方折損一半、退一格', push: '守方折損 1、退一格；主攻折損 0.5', even: '勢均力敵，雙方各折損 0.5，誰也不退', repulse: '攻不動：主攻折損 1，守方折損 0.5', rout: '攻方大敗：折損一半、退一格' };
  function battleText(g, b) {
    const atk = b.atk.map(a => `${NM(g, a.id)} ${f1(a.p)}${a.f.length ? '（' + a.f.join('、') + '）' : ''}`).join('＋');
    return `<b>【${cellName(b.at)}】</b>${b.meet ? '兩軍行進中相遇。' : ''}${atk} 攻 ${NM(g, b.def)} ${f1(b.def_p)}${b.def_f.length ? '（' + b.def_f.join('、') + '）' : ''}：攻 ${f1(b.atkSum)} ÷ 守 ${f1(b.def_p)} ＝ <b>${f1(b.r)} 倍</b>${b.decisive ? '，有人從側面或後方打' : ''}→ ${RES[b.res]}。`;
  }
  function notesText(g, log) {
    const L = [];
    const nm = id => NM(g, id);
    for (const n of log.notes) {
      if (n.t === 'miss') L.push(`${nm(n.id)}撲向${nm(n.tg)}，對方${n.scat ? '已經散開北撤，' : '已經不在那裡，'}攻擊落空。`);
      else if (n.t === 'ring') L.push(`${nm(n.id)}結成車營。`);
      else if (n.t === 'unring') L.push(`${nm(n.id)}解開車營。`);
      else if (n.t === 'capture') L.push(`<b>${nm(n.id)}衝進了北軍的營地！</b>`);
      else if (n.t === 'broken') L.push(`<b>${nm(n.id)}被擊破，退出戰場。</b>`);
      else if (n.t === 'cornered') L.push(`${nm(n.id)}無路可退，再折損一格。`);
      else if (n.t === 'noScatter') L.push(`${nm(n.id)}想散開北撤，但四面都走不了，只能原地固守。`);
      else if (n.t === 'noPath') L.push(`${nm(n.id)}被擋住，走不過去。`);
    }
    for (const m of log.moves) if (m.k === 'scatter') L.push(`${nm(m.id)}散開北撤到${cellName(m.path[m.path.length - 1])}，這回合沒人打得到它；下回合戰力 ×${P.scatK}、不能攻擊。`);
    for (const m of log.moves) if (m.k === 'retreat') L.push(`${nm(m.id)}退到${cellName(m.path[m.path.length - 1])}。`);
    for (const m of log.moves) if (m.k === 'chase') L.push(`${nm(m.id)}進佔${cellName(m.path[1])}。`);
    return L;
  }
  function reportHtml(g, log, side) {
    if (!log) return '';
    const L = log.battles.map(b => battleText(g, b)).concat(notesText(g, log));
    if (!L.length) L.push('這一回合沒有交戰。');
    return L.map(x => `<div class="rep">${x}</div>`).join('');
  }
  const ordText = (g, id, o) => { const a = g.armies[id]; if (!o || !a) return ''; return o.k === 'adv' ? `${a.name}：前進到${cellName(o.to)}` : o.k === 'atk' ? `${a.name}：攻擊${g.armies[o.tg] ? g.armies[o.tg].name : ''}` : o.k === 'ring' ? `${a.name}：結車營` : o.k === 'scatter' ? `${a.name}：散開北撤` : `${a.name}：駐守`; };

  // ---- 回合動畫：先畫移動前的部隊，播行軍，閃交戰，再播退卻與進佔，最後畫結果
  let playing = false;
  async function playTurn(g, log, finalState, label, visibleIds) {
    if (!S || !log) { draw(finalState); return; }
    playing = true;
    const vis = id => !visibleIds || visibleIds.has(id);
    const before = {}; for (const id in log.before) before[id] = { ...g.armies[id], ...log.before[id], alive: true };
    const mv1 = log.moves.filter(m => (m.k === 'adv' || m.k === 'atk' || m.k === 'scatter') && vis(m.id));
    const mv2 = log.moves.filter(m => (m.k === 'retreat' || m.k === 'chase') && vis(m.id));
    const movingIds = new Set(mv1.map(m => m.id));
    const staticArmies = Object.values(before).filter(a => !movingIds.has(a.id) && vis(a.id));
    S.setUnits({ armies: staticArmies, see: finalState.see, arrows: [] });
    caption(`<b>${label}</b>　部隊移動中…`);
    await S.playMoves(mv1.map(m => ({ army: before[m.id], path: m.path })), 1000);
    const mid = {}; for (const a of Object.values(before)) if (vis(a.id)) mid[a.id] = { ...a };
    for (const m of mv1) if (mid[m.id]) { const e = m.path[m.path.length - 1]; mid[m.id].x = e[0]; mid[m.id].y = e[1]; const p = m.path[m.path.length - 2]; mid[m.id].face = [Math.sign(e[0] - p[0]), Math.sign(e[1] - p[1])]; }
    for (const n of log.notes) if (n.t === 'ring' && mid[n.id]) mid[n.id].ring = true; else if (n.t === 'unring' && mid[n.id]) mid[n.id].ring = false;
    S.setUnits({ armies: Object.values(mid), see: finalState.see, arrows: [] });
    for (const b of log.battles) { if (!vis(b.def) && !b.atk.some(a => vis(a.id))) continue; caption(`<b>${label}</b>　${battleText(g, b)}`); await S.flash(b.at, `${cellName(b.at)} 交戰`, 2400); }
    for (const n of log.notes) if (n.t === 'capture' && vis(n.id)) { caption(`<b>${label}</b>　${NM(g, n.id)}衝進營地！`); await S.flash(F.CAMP, '營地失守', 2000); }
    for (const n of log.notes) if (n.t === 'broken' && mid[n.id]) { caption(`<b>${label}</b>　${NM(g, n.id)}被擊破`); await S.flash([mid[n.id].x, mid[n.id].y], `${g.armies[n.id].name}被擊破`, 1600); delete mid[n.id]; }
    const movingIds2 = new Set(mv2.map(m => m.id));
    S.setUnits({ armies: Object.values(mid).filter(a => !movingIds2.has(a.id)), see: finalState.see, arrows: [] });
    if (mv2.length) { caption(`<b>${label}</b>　敗退與進佔…`); await S.playMoves(mv2.map(m => ({ army: mid[m.id] || before[m.id], path: m.path })), 900); }
    caption(''); draw(finalState); playing = false;
  }

  // ====================== 開局教學 ======================
  const tut = $('#tut'), tutbox = $('#tutbox');
  function tutorial(side, onDone, g0) {
    const g = g0 || R.newGame();
    const pic = id => { const a = g.armies[id]; return `<div>${img(a)}${a.name}</div>`; };
    const mineIds = R.IDS.filter(i => g.armies[i].side === side);
    const GOAL = side === 'han' ? `擊潰對方的<b>本部大帳</b>，或任何一支部隊<b>走進對方營地</b>（北邊河對岸）。${P.rounds} 回合內做不到就輸。` : `擊潰對方的<b>中軍（兵車）</b>；或守到第 ${P.rounds} 回合結束，本部大帳和營地都還在。`;
    const common = [
      { h: '每回合怎麼下令', b: `<p><span class="k">1</span>點一支自己的部隊（面板或地圖都可以）。地圖上會<b>亮起它走得到的格子</b>（寫著格名），<b>紅圈</b>是打得到的敵軍。</p><p><span class="k">2</span>點亮起的格子＝<b>前進</b>到那裡；點紅圈的敵軍＝<b>攻擊</b>它；也可以按<b>駐守</b>${side === 'han' ? '，中軍可以<b>結車營</b>' : '或<b>散開北撤</b>'}。</p><p><span class="k">3</span>按最下面的<b>「送出命令」</b>。雙方都送出後同時結算，地圖播出行軍和交戰。沒下令的部隊原地駐守。</p><p class="sub">騎兵一回合走 2 格、兵車 1 格；沙丘裡只走 1 格；河只能從渡口過。</p>` },
      { h: '交戰一句話', b: `<p><b>正面打只能把對方打退；要擊潰一軍，得從側面或後方打。</b>（和夾水對陣一樣）</p><p>戰果看<b>攻方合計 ÷ 守方</b>：超過 1 倍，守方折損、退一格；剛好 1 倍，雙方各折損 0.5；不到 1 倍，攻方吃虧。<b>從側面打 ×${P.side}、後方 ×${P.rear}，達 2 倍就擊潰</b>；${P.halfR} 倍以上守方折損一半。</p><p><b>但守方旁邊如果有它的友軍護著那一側（側翼警戒），側面、後方就沒有加成。</b>名牌上的小三角＝部隊面向。</p><p>每支部隊 3 格兵力（●●●），打光就被擊潰。${side === 'han' ? `你的騎兵主動攻擊 ×${P.hanMelee}（短兵近戰）；中軍結車營防守 ×${P.ring}。` : `對方騎兵近戰比你強，別正面硬衝；用兩翼繞到它側面、後方，或打落單的。`}這些加成都寫在名牌上。</p>` },
      { h: '例：一回合怎麼算', b: `<p>南軍中軍在<b>丁6</b>結車營，左軍在<b>丙6</b>、右軍在<b>戊6</b>站在它兩側，都面向北。</p><p><span class="k">1</span>北軍左翼從<b>丙5</b>攻左軍：在左軍正面，1.0 ÷ 1.0 ＝ <b>1 倍</b> → 勢均力敵，各折 0.5，誰也不退。</p><p><span class="k">2</span>北軍游騎繞到<b>乙6</b>，從左軍<b>側面</b>攻：×${P.side}。左軍旁邊的中軍在丁6，離乙6不相鄰，護不到這一側 → 攻 1.5 ÷ 守 1.0 ＝ <b>1.5 倍</b> → 左軍折半、退一格。</p><p><span class="k">3</span>如果左翼和游騎<b>同一回合一起打</b>：1.0＋1.5 ＝ 2.5 倍，而且有人從側面打 → <b>左軍被擊潰</b>。</p><p><span class="k">4</span>換成有人打車營裡的中軍：守 1.0×${P.ring} ＝ 2，單支 1.0 只有 0.5 倍 → 攻方折半敗退。</p><p class="sub">結算後的戰報會把每一場的算式寫出來。</p>` },
    ];
    const H = [
      { h: `你是${SN.han}：遠征軍`, b: `<p>你帶著五支部隊、兵車和糧，深入草原，終於找到對手的主力。他們的營地在北邊河的對岸。</p><div class="okbox"><b>你的目標：</b>${GOAL}</div><p><b>你輸</b>：<b>中軍（兵車）</b>被擊潰，或 ${P.rounds} 回合結束時兩樣都沒做到。</p><p class="sub">兩局互換陣營。兩隊各贏一局時，用<b>比較少的回合</b>贏的那一隊獲勝。</p>` },
      { h: '你的五支部隊', b: `<div class="pics">${mineIds.map(pic).join('')}</div><p>${mineIds.map(i => `<b>${g.armies[i].name}</b>：${DESC[i]}`).join('</p><p>')}</p>` },
      ...common,
    ];
    const X = [
      { h: `你是${SN.xn}：草原的主人`, b: `<p>遠征軍帶著兵車找上門來了。你的騎兵來去如風；但你的營地（北邊河對岸）不能動，裡面是全族的牛羊和存糧。</p><div class="okbox"><b>你的目標：</b>${GOAL}</div><p><b>你輸</b>：本部大帳被擊潰，或任何一支敵軍走進營地。</p><p class="sub">兩局互換陣營。兩隊各贏一局時，用<b>比較少的回合</b>贏的那一隊獲勝。</p>` },
      { h: '你的五支部隊', b: `<div class="pics">${mineIds.map(pic).join('')}</div><p>${mineIds.map(i => `<b>${g.armies[i].name}</b>：${DESC[i]}`).join('</p><p>')}</p>` },
      ...common,
    ];
    const steps = side === 'han' ? H : X; let k = 0;
    const show = () => { const s = steps[k]; tutbox.innerHTML = `<h2>${s.h}</h2>${s.b}<div class="nav"><button class="btn sm" id="tp" ${k ? '' : 'disabled'}>◀ 上一頁</button><span class="dots">${k + 1} ／ ${steps.length}</span>${k < steps.length - 1 ? '<button class="btn go sm" id="tn">下一頁 ▶</button>' : '<button class="btn go sm" id="tn">開始</button>'}</div><button class="btn sm" id="tx" style="position:absolute;right:10px;top:10px">略過</button>`;
      $('#tp').onclick = () => { k--; show(); }; $('#tn').onclick = () => { if (k < steps.length - 1) { k++; show(); } else close(); }; $('#tx').onclick = close; tutbox.scrollTop = 0; };
    const close = () => { tut.style.display = 'none'; if (onDone) onDone(); };
    tut.style.display = 'flex'; show();
  }
  function rulesHtml(side) {
    const g = R.newGame();
    return `<div class="sub" style="color:var(--ink)">
      <p><b>一句話：</b>正面打只能把對方打退；要擊潰一軍，得從側面或後方打——但守方旁邊有友軍護著那一側時，側面、後方沒有加成。</p>
      <p><b>勝負：</b>南軍擊潰北軍的本部大帳、或走進北軍營地就贏；北軍擊潰南軍的中軍（兵車）就贏，或撐過 ${P.rounds} 回合（本部與營地都保住）。兩局互換陣營；各贏一局時，用較少回合贏的隊伍獲勝。</p>
      <p><b>每回合：</b>雙方同時秘密下令，每支部隊一道：前進／攻擊／駐守／結車營（南軍中軍）／散開北撤（北軍）。騎兵走 2 格、兵車走 1 格、沙丘裡只走 1 格、河只能從渡口過，走到敵軍面前就停。沒下令＝駐守。兩軍行進中搶同一格會相遇交戰（算正面）。</p>
      <p><b>戰果</b>（攻方合計 ÷ 守方）：超過 1 倍，守方折損 1、退一格，主攻折損 0.5；剛好 1 倍，雙方各折損 0.5，誰也不退；${f1(P.repulseR)}～1 倍，主攻折損 1、守方 0.5；更低，攻方折損一半、退一格。<b>${P.halfR} 倍以上守方折損一半、退一格；有人從側面或後方打、而且達 ${P.destroyR} 倍，守方被擊潰。</b>每支部隊 3 格兵力，兵力少戰力也降（3 格 1.0、2 格 0.83、1 格 0.67）。打退對方的主攻一軍進佔它退出的格子；無路可退再折損 1。</p>
      <p><b>側面、後方：</b>從守方側面攻擊 ×${P.side}，從後方攻擊 ×${P.rear}；守方的另一支部隊緊靠著攻方（含斜角）時沒有加成（側翼警戒）。部隊面向＝最後一步移動的方向（名牌下的小三角）；攻擊後轉向目標。</p>
      <p><b>兵種：</b>南軍騎兵主動攻擊 ×${P.hanMelee}（短兵近戰）。<b>結車營：</b>南軍中軍不動，從下一回合起防守 ×${P.ring}，沒有側面、後方之分，也不追擊；前進或攻擊就解開。<b>散開北撤：</b>北軍部隊往北、往遠離敵軍的方向退 2 格，這回合誰也打不到它；下一回合不能攻擊、不能再散開，戰力 ×${P.scatK}。</p>
      <p><b>地形：</b>小丘上防守 ×${P.hill}、視野 ${P.hillSight} 格；其他部隊視野 ${P.sight} 格。北軍營地不能作戰、不能移動。</p>
      <p><b>部隊：</b></p>${R.IDS.filter(i => !side || g.armies[i].side === side).map(i => `<p>・${sideTag(g.armies[i].side)}${g.armies[i].name}（戰力 ${g.armies[i].str}）：${DESC[i]}</p>`).join('')}</div>`;
  }

  // ====================== 老師（裁判） ======================
  async function referee(opt = {}) {
    let onChange = () => { };
    let match = null, g = null, ord = { A: null, B: null }, botFor = { A: null, B: null };
    const sideOf = t => match.side[t];
    const newMatch = () => ({ v: R.VERSION, mid: Math.random().toString(36).slice(2, 8), round: 1, side: { A: opt.soloSide || 'han', B: other(opt.soloSide || 'han') }, results: [] });
    const publish = () => { net.set('full', { match, g }); for (const t of ['A', 'B']) { const v = R.viewFor(g, sideOf(t)); v.team = t; v.match = match; v.last = g.hist.length ? g.hist[g.hist.length - 1] : null; net.set('view/' + t, v); } };
    const freshRound = () => { g = R.newGame(); ord = { A: null, B: null }; net.set('orders/A', null); net.set('orders/B', null); publish(); };
    const validOrd = t => ord[t] && ord[t].gid === g.gid && ord[t].round === g.round;
    function tryAdvance() {
      if (!g || g.phase !== 'playing') return;
      for (const t of ['A', 'B']) if (botFor[t] && !validOrd(t)) ord[t] = { gid: g.gid, round: g.round, o: botFor[t].order(R.viewFor(g, sideOf(t))) };
      if (validOrd('A') && validOrd('B')) resolve();
    }
    function resolve() {
      const o = {}; for (const t of ['A', 'B']) o[sideOf(t)] = validOrd(t) ? ord[t].o : {};
      g = R.resolveTurn(g, o);
      if (g.phase === 'over' && !match.results.some(r => r.gid === g.gid)) match.results.push({ gid: g.gid, round: match.round, side: { ...match.side }, win: g.over.win, why: g.over.why, rounds: g.over.round, team: g.over.win === 'draw' ? null : (match.side.A === g.over.win ? 'A' : 'B') });
      publish(); onChange(true);
      if (botFor.A && botFor.B && g.phase !== 'over') setTimeout(tryAdvance, opt.solo ? 50 : 400);
    }
    net.on('orders/A', v => { ord.A = v; tryAdvance(); onChange(); });
    net.on('orders/B', v => { ord.B = v; tryAdvance(); onChange(); });
    await new Promise(res => net.on('full', v => { if (!g) { if (v && v.match && v.match.v === R.VERSION && v.g && v.g.v === R.VERSION && !opt.solo) { match = v.match; g = v.g; } else { match = newMatch(); freshRound(); } res(); } }));
    if (opt.solo) botFor.B = opt.bot;
    const api = {
      get match() { return match; }, get g() { return g; }, ord, botFor, validOrd, sideOf,
      nextRound() { match.round = 2; match.side = { A: match.side.B, B: match.side.A }; freshRound(); onChange(); },
      restartRound() { match.results = match.results.filter(r => r.gid !== g.gid); freshRound(); onChange(); },
      resetAll() { match = newMatch(); freshRound(); onChange(); },
      force() { if (g.phase === 'playing') resolve(); },
      bot(t, on) { botFor[t] = on ? randomBot(sideOf(t)) : null; tryAdvance(); onChange(); },
      tryAdvance,
    };
    api.onChange = fn => (onChange = fn);
    return api;
  }
  function randomBot(side) { const plans = Object.keys(side === 'han' ? B.HAN_PLANS : B.XN_PLANS); const p = plans[Math.floor(Math.random() * plans.length)]; return side === 'han' ? B.makeHan(p, Date.now() % 1000) : B.makeXn(p, Date.now() % 1000); }
  const WHY = { shanyu: '北軍的本部大帳被擊破', camp: '南軍走進了北軍營地', center: '南軍的中軍（兵車）被擊破', time: `${P.rounds} 回合結束，北軍的本部與營地都保住了`, both: '雙方主力同時被擊破' };
  function matchSummary(m) {
    if (!m || !m.results.length) return '';
    const rows = m.results.map(r => `<tr><td>第 ${r.round} 局</td><td>${r.team ? TN[r.team] + '（' + SN[r.win] + '）' : '平手'}</td><td>第 ${r.rounds} 回合</td><td class="sub">${WHY[r.why] || ''}</td></tr>`).join('');
    let verdict = '';
    if (m.results.length === 2) { const [a, b] = m.results; if (a.team && b.team && a.team !== b.team) verdict = a.rounds === b.rounds ? '兩局各勝一局、回合數相同：平手。' : `兩局各勝一局；${TN[a.rounds < b.rounds ? a.team : b.team]}用比較少的回合贏，<b>${TN[a.rounds < b.rounds ? a.team : b.team]}獲勝</b>。`; else if (a.team && a.team === b.team) verdict = `<b>${TN[a.team]}兩局都贏，獲勝。</b>`; else { const t = a.team || b.team; verdict = t ? `<b>${TN[t]}獲勝</b>（另一局平手）。` : '兩局都平手。'; } }
    return `<table class="t"><tr><th></th><th>勝方</th><th>幾回合</th><th></th></tr>${rows}</table>${verdict ? `<p class="big" style="margin:8px 0 0">${verdict}</p>` : ''}`;
  }

  if (role === 'ref') return refereeUI();
  return teamUI();

  // ====================== 老師畫面 ======================
  async function refereeUI() {
    $('#top .side').textContent = `老師（裁判）｜房號 ${room}`;
    const ref = await referee();
    let replayK = null, busy = false;
    const arrowsOf = () => { const A = []; const g = ref.g; if (g.phase !== 'playing') return A; for (const t of ['A', 'B']) if (ref.validOrd(t)) { const s = ref.sideOf(t), o = R.sanitize(g, s, ref.ord[t].o); for (const id in o) { const a = g.armies[id], k = o[id]; if (k.k === 'adv') A.push({ side: s, path: [[a.x, a.y], k.to], label: a.name + ' 前進' }); else if (k.k === 'atk') { const tg = g.armies[k.tg]; A.push({ side: s, path: [[a.x, a.y], [tg.x, tg.y]], label: a.name + ' 攻擊' }); } } } return A; };
    async function render(fresh) {
      const g = ref.g, m = ref.match;
      $('#tturn').textContent = `第 ${m.round} 局　` + (g.phase === 'over' ? '本局結束' : `第 ${g.round}／${P.rounds} 回合`);
      if (fresh && g.hist.length && !busy) {
        const h = g.hist[g.hist.length - 1]; busy = true;
        await playTurn(g, h, stateOf(g, { arrows: arrowsOf() }), `第 ${h.round} 回合`);
        busy = false; return render();
      } else if (!busy && replayK == null) draw(stateOf(g, { arrows: arrowsOf() }));
      const st = t => { const s = ref.sideOf(t); const done = g.phase === 'playing' ? ref.validOrd(t) : true; return `<div><b>${TN[t]}</b>：${sideTag(s)}　${g.phase === 'over' ? '' : done ? '✓ 已送出' : '還在討論…'}${ref.botFor[t] ? '（電腦代打）' : ''}</div>`; };
      const last = g.hist.length ? g.hist[g.hist.length - 1] : null;
      panel.innerHTML = `
        <div class="card"><h2>掃條碼加入（房號 ${room}）</h2><p class="sub" style="margin-top:0">每一隊用一台手機或平板，掃自己那一隊的條碼。第一局甲隊當${SN[m.round === 1 ? m.side.A : m.side.B]}，第二局互換。學生打開後會先看到開局教學。</p>
          <div class="qr">${['A', 'B'].map(t => `<div><b>${TN[t]}（這一局：${SN[ref.sideOf(t)]}）</b>${qrSvg(joinUrl(t))}<a href="${joinUrl(t)}" target="_blank">${esc(joinUrl(t))}</a></div>`).join('')}</div></div>
        <div class="card"><h2>第 ${m.round} 局　${g.phase === 'over' ? '結束' : `第 ${g.round} 回合`}</h2>${st('A')}${st('B')}
          ${g.over ? `<div class="okbox">本局結束（第 ${g.over.round} 回合）：${WHY[g.over.why]}。${g.over.win === 'draw' ? '平手' : SN[g.over.win] + '勝'}。</div>` : ''}
          ${matchSummary(m)}
          <div class="row" style="margin-top:10px">
            ${g.phase === 'over' && m.round === 1 ? '<button class="btn go" data-a="next">開始第二局（互換陣營）</button>' : ''}
            ${g.phase === 'over' && m.round === 2 ? '<button class="btn go" data-a="story">揭曉：這是哪一場戰爭？</button>' : ''}
            ${g.hist.length ? '<button class="btn sm" data-a="replay">逐回合重播</button>' : ''}
            ${g.phase === 'over' ? '<button class="btn sm" data-a="story">史實說明動畫</button>' : ''}
          </div></div>
        ${last ? `<div class="card"><h2>第 ${last.round} 回合戰報（雙方全部）</h2>${reportHtml(g, last)}
          <h3>雙方命令</h3>${['han', 'xn'].map(s => `<div class="rep">${sideTag(s)} ${Object.keys(last.orders).filter(id => g.armies[id].side === s && last.orders[id].k !== 'hold').map(id => esc(ordText(g, id, last.orders[id]))).join('；') || '全軍駐守'}</div>`).join('')}</div>` : ''}
        <div class="card"><h2>老師工具</h2>
          <div class="row">${['A', 'B'].map(t => `<button class="btn sm" data-a="bot" data-t="${t}">${ref.botFor[t] ? '取消' : ''}${TN[t]}電腦代打</button>`).join('')}
          ${g.phase === 'playing' ? '<button class="btn sm" data-a="force">強制結算本回合（沒下令的駐守）</button>' : ''}</div>
          <div class="row" style="margin-top:8px"><button class="btn sm" data-a="restart">重開這一局</button><button class="btn sm" data-a="reset">全部重來（回到第一局）</button><button class="btn sm" data-a="rules">規則說明</button><button class="btn sm" data-a="tutH">看南軍教學</button><button class="btn sm" data-a="tutX">看北軍教學</button></div>
          <p class="sub" style="margin-bottom:0">地圖上看得到雙方全部部隊；已經送出的命令會畫成箭頭。學生畫面只看得到自己視野內的敵軍。</p></div>
        <div id="extra"></div>`;
      panel.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a, b.dataset.t));
    }
    async function act(a, t) {
      if (a === 'next') { if (confirm('開始第二局？兩隊互換陣營。')) ref.nextRound(); }
      else if (a === 'restart') { if (confirm('重開這一局？這一局的進度會清掉。')) ref.restartRound(); }
      else if (a === 'reset') { if (confirm('全部重來？兩局的結果都會清掉。')) ref.resetAll(); }
      else if (a === 'force') ref.force();
      else if (a === 'bot') ref.bot(t, !ref.botFor[t]);
      else if (a === 'replay') replay();
      else if (a === 'rules') { $('#extra').innerHTML = `<div class="card">${rulesHtml()}</div>`; $('#extra').scrollIntoView({ behavior: 'smooth' }); }
      else if (a === 'tutH') tutorial('han'); else if (a === 'tutX') tutorial('xn');
      else if (a === 'story') { window.CSStory3 ? CSStory3.open({ S, caption, after: () => render() }) : toast('史實說明還沒放進來'); }
    }
    async function replay() {
      const g = ref.g; if (!g.hist.length) return; replayK = 0;
      const show = async k => {
        const h = g.hist[k];
        $('#extra').innerHTML = `<div class="card"><h2>重播：第 ${h.round} 回合</h2>${reportHtml(g, h)}<div class="row"><button class="btn sm" id="rp">◀ 上一回合</button><button class="btn sm" id="rn">下一回合 ▶</button><button class="btn sm" id="rx">結束重播</button></div></div>`;
        $('#rp').disabled = k <= 0; $('#rn').disabled = k >= g.hist.length - 1;
        $('#rp').onclick = () => show(k - 1); $('#rn').onclick = () => show(k + 1); $('#rx').onclick = () => { replayK = null; $('#extra').innerHTML = ''; render(); };
        // 這一回合結束時的局面：下一回合的 before，或現在
        const after = k + 1 < g.hist.length ? Object.keys(g.hist[k + 1].before).map(id => ({ ...g.armies[id], ...g.hist[k + 1].before[id], alive: true })) : armiesOf(g);
        busy = true; await playTurn(g, h, { armies: after, see: null }, `重播第 ${h.round} 回合`); busy = false;
      };
      await show(0); $('#extra').scrollIntoView({ behavior: 'smooth' });
    }
    $('#help').style.display = ''; $('#help').onclick = () => act('rules');
    ref.onChange(fresh => render(fresh));
    render();
  }

  // ====================== 隊伍畫面 ======================
  async function teamUI() {
    let ref = null;
    if (SOLO) { ref = await referee({ solo: true, soloSide: SOLO, bot: randomBot(other(SOLO)) }); ref.tryAdvance(); }
    const team = role;
    let v = null, sel = null, kind = null, orders = {}, sentKey = '', played = '', tutShown = '';
    const me = () => v && v.side;
    const key = () => v ? `${v.gid}:${v.round}:${v.phase}` : '';
    $('#help').style.display = ''; $('#help').onclick = () => { if (me()) tutorial(me(), null, v); };
    net.on('view/' + team, async x => {
      if (!x || x.v !== R.VERSION) { v = null; render(); return; }
      const old = v; v = x;
      if (!old || old.gid !== v.gid) { orders = {}; sel = null; kind = null; sentKey = ''; }
      document.body.className = 'team ' + v.side + (document.body.classList.contains('mapfull') ? ' mapfull' : '');
      $('#top .side').textContent = `${SOLO ? '' : TN[team] + '｜'}你是${SN[v.side]}${SOLO ? '（對電腦）' : ''}`;
      flipNow = v.side === 'xn';
      if (!old || old.gid !== v.gid) { if (S) S.home(flipNow, 0); }
      if (v.round === 1 && !v.last && tutShown !== v.gid + v.side) { tutShown = v.gid + v.side; render(); tutorial(v.side, () => render(), v); return; }
      const k = v.gid + ':' + (v.last ? v.last.round : 0);
      if (old && old.gid === v.gid && v.last && played !== k && (old.round !== v.round || old.phase !== v.phase)) {
        played = k; orders = {}; sel = null; kind = null; render(true);
        // 自己看得到的才播：自己全部＋這回合開始或結束時在視野內的敵軍
        const visIds = new Set(R.IDS.filter(id => v.armies[id].side === v.side || !v.armies[id].hidden));
        for (const id of R.IDS) { const a = old.armies[id]; if (a && a.alive && !a.hidden) visIds.add(id); }
        await playTurn(v, v.last, viewState(), `第 ${v.last.round} 回合`, visIds);
        render();
      } else { played = k; render(); }
    });
    function viewState(extra = {}) { if (!v) return { armies: [] }; return { armies: withNotes(armiesOf(v)), see: v.phase === 'over' ? null : v.see, ...extra }; }
    // ---- 可到達的格子：四方向最短路，不穿過任何看得到的部隊；沙丘終止；從沙丘出發只走一格
    function reach(a) {
      const sp = P.speed[a.kind]; if (!sp) return [];
      // 和規則引擎一樣：敵軍擋路、友軍可以穿過（它多半也會動），但不能停在友軍身上
      const occ = {}; for (const b of armiesOf(v)) if (b.id !== a.id) occ[b.x + ',' + b.y] = b;
      const out = [], seen = { [a.x + ',' + a.y]: 0 }; let fr = [[a.x, a.y, 0]];
      const maxS = F.kind(a.x, a.y) === 'dune' ? 1 : sp;
      while (fr.length) { const nx = []; for (const [x, y, d] of fr) { if (d >= maxS) continue; if (d > 0 && F.kind(x, y) === 'dune') continue; for (const [dx, dy] of R.DIRS) { const X = x + dx, Y = y + dy, k = X + ',' + Y; if (!F.passable(X, Y) || k in seen) continue; seen[k] = d + 1; const o = occ[k]; if (o) { if (o.side !== a.side) { if (o.kind === 'camp' && a.side === 'han') out.push([X, Y]); continue; } nx.push([X, Y, d + 1]); continue; } out.push([X, Y]); nx.push([X, Y, d + 1]); } } fr = nx; }
      return out;
    }
    function attackable(a) {
      const cells = new Set(reach(a).map(c => c.join(','))); cells.add(a.x + ',' + a.y);
      return armiesOf(v, b => b.side !== a.side && !b.hidden).filter(t => R.DIRS.some(([dx, dy]) => cells.has((t.x + dx) + ',' + (t.y + dy))));
    }
    function estText(a, t) {
      if (t.kind === 'camp') return '走進營地就贏了';
      const r = B.est(v, a, t); if (!r) return '';
      return `你 ${f1(R.effStr(a) * (a.side === 'han' ? P.hanMelee : 1))} 對 ${f1(R.effStr(t))}${t.ring ? '（車營×' + P.ring + '）' : ''}${F.kind(t.x, t.y) === 'hill' ? '（小丘×' + P.hill + '）' : ''}；單獨打最好約 ${f1(r)} 倍${r >= P.destroyR ? '，側後打可擊潰' : r >= P.halfR ? '，可打退並折半' : r > 1 ? '，可打退' : r >= 1 ? '，勢均力敵' : '，會吃虧'}`;
    }
    function ordersUI() {
      const s = me(), sentNow = sentKey === key();
      const mineL = armiesOf(v, a => a.side === s), a = sel ? v.armies[sel] : null;
      const GOAL = s === 'han' ? `擊潰對方<b>本部大帳</b>，或走進對方<b>營地</b>（北邊河對岸）；${P.rounds} 回合內` : `擊潰對方<b>中軍（兵車）</b>，或守到第 ${P.rounds} 回合結束`;
      let h = `<div class="card"><h2>第 ${v.round}／${P.rounds} 回合：${sideTag(s)}下令</h2><div class="goal">目標：${GOAL}</div>`;
      if (sentNow) {
        h += `<div class="okbox">命令已送出，等對方…</div>${mineL.map(x => `<div class="ord">${esc(ordText(v, x.id, orders[x.id] || { k: 'hold' }))}</div>`).join('')}<button class="btn sm" id="unsend" style="margin-top:6px">我要改命令</button></div>`;
      } else {
        h += `<p class="sub" style="margin:0 0 4px">點一支部隊，再點地圖上亮起的格子（前進）或紅圈的敵軍（攻擊）。沒下令的部隊駐守。</p>`;
        for (const x of mineL) { const o = orders[x.id]; const terr = TERR[F.kind(x.x, x.y)];
          h += `<button class="army ${x.id === sel ? 'on' : ''}" data-s="${x.id}">${img(x)}<div class="grow"><div class="nm">${x.name} <span class="hp">${hpDots(x)}</span>${x.ring ? ' <span class="tagH">車營</span>' : ''}${x.scat ? ' <span class="sub">散開中</span>' : ''}</div><div class="od">${terr !== '草原' ? terr + '　' : ''}${x.kind === 'camp' ? '不能動' : o ? '<b>' + esc(ordText(v, x.id, o).split('：')[1]) + '</b>' : '駐守'}</div></div>${focusBtn([x.x, x.y])}</button>`; }
        if (a && a.kind !== 'camp') {
          const kinds = [['adv', '前進', '點地圖上發亮的格子'], ['atk', '攻擊', '選一支看得到的敵軍'], ['hold', '駐守', '原地不動' + (F.kind(a.x, a.y) === 'hill' ? '（小丘防守 ×' + P.hill + '）' : '')]];
          if (a.kind === 'cart') kinds.push(['ring', a.ring ? '維持車營' : '結車營', `不動，下回合起防守 ×${P.ring}，沒有側面、後方之分`]);
          if (s === 'xn') kinds.push(['scatter', '散開北撤', a.scat ? '散開中，這回合不能再散' : '退 2 格，這回合打不到你；下回合不能攻擊']);
          h += `<h3>${a.name}：選命令</h3><div class="kinds">${kinds.map(([k, n, d]) => `<button data-k="${k}" class="${kind === k ? 'on' : ''}" ${(k === 'atk' || k === 'scatter') && a.scat ? 'disabled' : ''}>${n}<small>${d}</small></button>`).join('')}</div>`;
          if (kind === 'atk') { const T = attackable(a); h += T.length ? T.map(t => `<button class="dest ${B.est(v, a, t) > 1 || t.kind === 'camp' ? '' : 'warn'}" data-tg="${t.id}">攻擊 ${t.name}（${cellName([t.x, t.y])}）<small>${esc(estText(a, t))}</small></button>`).join('') : '<div class="sub">附近沒有看得到、走得到的敵軍。先前進靠近，或等對方露面。</div>'; }
          if (kind === 'adv') h += `<div class="sub">點地圖上亮起的格子＝前進到那裡；點紅圈的敵軍＝攻擊。${a.kind === 'cart' ? '兵車一回合只走 1 格。' : '騎兵走 2 格，沙丘裡只走 1 格。'}${a.ring ? '前進會解開車營。' : ''}</div>`;
        }
        h += '</div>';
      }
      if (v.last) h += `<div class="card"><h2>第 ${v.last.round} 回合戰報</h2>${reportHtml(v, v.last, s)}</div>`;
      h += `<div class="card"><details class="rules"><summary>規則全文</summary>${rulesHtml(s)}</details></div>`;
      panel.innerHTML = h;
      sendbar.style.display = sentNow ? 'none' : 'block'; const n = Object.keys(orders).length; sendbar.innerHTML = `<button class="btn go wide" id="send">送出第 ${v.round} 回合命令${n ? `（${n} 支已下令${n < mineL.filter(x => x.kind !== 'camp').length ? '，其餘駐守' : ''}）` : '（全軍駐守）'}</button>`;
      panel.querySelectorAll('[data-s]').forEach(b => b.onclick = () => selectArmy(b.dataset.s));
      panel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === 'hold' || k === 'ring' || k === 'scatter') { orders[sel] = { k }; sel = null; kind = null; } else kind = k; ordersUI(); });
      panel.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { orders[sel] = { k: 'atk', tg: b.dataset.tg }; sel = null; kind = null; ordersUI(); });
      bindFocus();
      if ($('#send')) $('#send').onclick = () => { net.set('orders/' + team, { gid: v.gid, round: v.round, o: orders }); sentKey = key(); sel = null; kind = null; ordersUI(); toast('命令已送出'); };
      if ($('#unsend')) $('#unsend').onclick = () => { net.set('orders/' + team, null); sentKey = ''; ordersUI(); };
      const tg = a && kind === 'adv' ? reach(a) : []; const foesL = a && (kind === 'adv' || kind === 'atk') ? attackable(a) : [];
      const arrows = Object.keys(orders).map(id => { const x = v.armies[id], o = orders[id]; if (o.k === 'adv') return { side: s, path: [[x.x, x.y], o.to], label: x.name + ' 前進' }; if (o.k === 'atk') { const t = v.armies[o.tg]; return { side: s, path: [[x.x, x.y], [t.x, t.y]], label: x.name + ' 攻擊' }; } return null; }).filter(Boolean);
      if (!playing) draw(viewState({ sel: a ? [a.x, a.y] : null, targets: tg, foes: foesL.map(t => [t.x, t.y]), mineAt: mineL.map(x => [x.x, x.y]), arrows }));
      setHint(sentNow ? '' : a ? (kind === 'adv' ? `${a.name}：點亮起的格子＝前進；點紅圈敵軍＝攻擊` : kind === 'atk' ? `${a.name}：點紅圈的敵軍` : `${a.name}：選一個命令`) : '點自己的部隊開始下令');
      tapHandler = sentNow ? (c => S && S.focus(c)) : (c => {
        const k = c.join(',');
        if (a && kind === 'adv' && tg.some(t => t.join(',') === k)) { orders[sel] = { k: 'adv', to: c }; sel = null; kind = null; ordersUI(); return; }
        const foe = foesL.find(x => x.x === c[0] && x.y === c[1]); if (a && foe) { orders[sel] = { k: 'atk', tg: foe.id }; sel = null; kind = null; ordersUI(); toast(`${a.name}：攻擊${foe.name}`); return; }
        const m = mineL.find(x => x.x === c[0] && x.y === c[1]); if (m) { selectArmy(m.id); S && S.focus(c); return; }
        if (S) S.focus(c);
      });
    }
    window.__T = { get v() { return v; }, setOrder: (id, o) => { orders[id] = o; ordersUI(); }, send: () => $('#send') && $('#send').click(), get playing() { return playing; } };
    function selectArmy(id) { sel = sel === id ? null : id; kind = sel ? (v.armies[id].kind === 'camp' ? null : 'adv') : null; ordersUI(); }
    function overUI() {
      const s = me(), m = v.match, won = v.over.win === s;
      panel.innerHTML = `<div class="card"><h2>本局結束：${WHY[v.over.why]}</h2><p class="big">${v.over.win === 'draw' ? '平手。' : won ? `你們贏了這一局（第 ${v.over.round} 回合）！` : `這一局對方贏了（第 ${v.over.round} 回合）。`}</p>
        <p class="sub">地圖上現在顯示雙方全部的部隊。${SOLO ? '' : m.round === 1 ? '等老師開始第二局：兩隊互換陣營。' : '兩局都打完了，等老師揭曉。'}</p>
        ${m && !SOLO ? matchSummary(m) : ''}
        ${SOLO ? `<p>電腦對手的打法：${esc(ref.botFor.B ? ref.botFor.B.name : '')}</p><div class="row"><button class="btn" data-nav="?solo=${s}">再玩一次</button><button class="btn ${other(s)}" data-nav="?solo=${other(s)}">換邊（當${SN[other(s)]}）</button><button class="btn go" id="story">揭曉：這是哪一場戰爭？</button></div>` : ''}</div>
        ${v.last ? `<div class="card"><h2>最後一回合戰報</h2>${reportHtml(v, v.last, s)}</div>` : ''}`;
      sendbar.style.display = 'none'; setHint('');
      if ($('#story')) $('#story').onclick = () => (window.CSStory3 ? CSStory3.open({ S, caption, after: () => render() }) : toast('史實說明還沒放進來'));
      if (!playing) draw(viewState()); tapHandler = c => S && S.focus(c);
    }
    function render() {
      if (!v) { panel.innerHTML = `<div class="card"><h2>等老師開局…</h2><p class="sub">房號 ${room}。老師開好房間後，這個畫面會自動更新。</p></div>`; sendbar.style.display = 'none'; return; }
      $('#tturn').textContent = (v.match && !SOLO ? `第 ${v.match.round} 局　` : '') + (v.phase === 'over' ? '本局結束' : `第 ${v.round}／${P.rounds} 回合`);
      if (v.phase === 'playing') ordersUI(); else overUI();
    }
    render();
  }
  }
})();
