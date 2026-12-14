// 出塞 —— 揭曉：漠北之戰（西元前 119 年）史實說明動畫，在遊戲的立體戰場上播放（不需網路）
// 依據：《中國歷代戰爭史》第三冊第六卷第六章「第六次作戰：漢匈漠北大決戰」（書頁 179–183）與附圖三—一〇六、一〇七；
//       《中國戰爭史地圖集》〈漠北之戰〉；段漢中〈秦漢車、騎戰法研究〉。
(function (root) {
  'use strict';
  const U = (side, at, t, n) => Array.from({ length: n }, () => ({ at, t, s: side }));
  const H = (at, t, n) => U('han', at, t, n), X = (at, t, n) => U('xn', at, t, n);
  const join = (...L) => { const o = { han: [], xn: [] }; for (const l of L) for (const u of l) o[u.s].push({ at: u.at, t: u.t }); return o; };
  // 每一步：text（字幕）、units（這一步結束時的部隊）、moves（這一步的行軍動畫）、arrows、flash（交戰閃光）
  const STEPS = [
    { text: '<b>揭曉：剛剛打的，是西元前 119 年（漢武帝元狩四年）的「漠北之戰」。</b><br>南軍是漢軍，北軍是匈奴。地圖上的地名現在換成真正的名字。',
      units: join(X('nc', 'bow', 8), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)) },
    { text: '<b>一、趙信的計策。</b>投降匈奴的趙信替單于出主意：「漢兵越過大漠，人馬疲乏，匈奴可以坐等收拾他們。」於是匈奴把輜重遠遠移到北方，主力在漠北等待。<span class="src">（《中國歷代戰爭史》第三冊，頁 181）</span>',
      units: join(X('nc', 'bow', 8), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)), arrows: [{ side: 'xn', path: ['nc', 'ty'] }, { side: 'xn', path: ['ne', 'lj'] }] },
    { text: '<b>二、兩路出塞。</b>漢武帝派大將軍衛青、驃騎將軍霍去病各率精騎五萬，後面還有數十萬步兵運送輜重。原本霍去病走西路，俘虜說單于在東，臨時對調：<b>衛青出定襄（西路），霍去病出代郡（東路）</b>。',
      units: join(H('gw', 'cart', 3), H('gw', 'blade', 3), H('gw', 'armor', 1), H('ge', 'blade', 3), H('ge', 'ride', 2), X('nc', 'bow', 8), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)) },
    { text: '<b>三、李廣失道。</b>衛青出塞後得知單于的位置，自己率主力走正面，派前將軍李廣、右將軍趙食其走東道繞過去。東道迂迴、水草少，兩人<b>沒有嚮導，迷了路</b>，沒趕上會戰。李廣事後自殺。<span class="src">（頁 181–182；附圖三—一〇七註「前右軍失道未參加會戰」）</span>',
      moves: [{ s: 'han', c: { cart: 3, blade: 2, armor: 1 }, path: ['gw', 'dw'] }, { s: 'han', c: { blade: 1 }, path: ['gw', 'dc', 'de'] }],
      units: join(H('dw', 'cart', 3), H('dw', 'blade', 2), H('dw', 'armor', 1), H('de', 'blade', 1), H('ge', 'blade', 3), H('ge', 'ride', 2), X('nc', 'bow', 8), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)), extra: { dehan: '李廣、趙食其　迷路' } },
    { text: '<b>四、武剛車自環為營。</b>衛青出塞千餘里，正面遇上單于大軍嚴陣以待。他先命令<b>武剛車環繞成營</b>，防備匈奴騎兵突擊，然後才派五千騎出擊；單于派一萬騎迎戰。<span class="src">（頁 181；段文頁 75）</span>',
      moves: [{ s: 'han', c: { cart: 3, blade: 2, armor: 1 }, path: ['dw', 'nw'] }, { s: 'xn', c: { bow: 8 }, path: ['nc', 'nw'] }],
      units: join(H('nw', 'cart', 3), H('nw', 'blade', 2), H('nw', 'armor', 1), H('de', 'blade', 1), H('ge', 'blade', 3), H('ge', 'ride', 2), X('nw', 'bow', 8), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)), flash: ['nw', '車環 ×2'] },
    { text: '<b>五、大風起，兩翼包圍。</b>激戰到黃昏，忽然大風颳起，沙礫打在臉上，兩軍看不見彼此。衛青趁機派出左右兩翼<b>包圍</b>單于。單于見漢軍兵多、士馬強，自知打不過。<span class="src">（頁 182；附圖三—一〇七）</span>',
      units: join(H('nw', 'cart', 3), H('nw', 'blade', 2), H('nw', 'armor', 1), H('de', 'blade', 1), H('ge', 'blade', 3), H('ge', 'ride', 2), X('nw', 'bow', 8), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)),
      arrows: [{ side: 'han', path: ['dw', 'nw'] }, { side: 'han', path: ['nc', 'nw'] }], flash: ['nw', '合圍 ×1.5'] },
    { text: '<b>六、單于突圍，往西北逃走。</b>單于乘六匹騾拉的車，帶著幾百名壯騎突圍，往西北逃走；匈奴兵在混戰中潰散。這就是遊戲裡的「遇攻即散」：漢軍斬首一萬九千，卻沒抓到單于。<span class="src">（頁 182）</span>',
      moves: [{ s: 'xn', c: { bow: 2 }, path: ['nw', 'ty'] }],
      units: join(H('nw', 'cart', 3), H('nw', 'blade', 2), H('nw', 'armor', 1), H('de', 'blade', 1), H('ge', 'blade', 3), H('ge', 'ride', 2), X('ty', 'bow', 2), X('ne', 'bow', 4), X('ty', 'herd', 1), X('lj', 'herd', 1)), flash: ['nw', '遇攻即散'] },
    { text: '<b>七、追到窴顏山趙信城。</b>衛青派輕騎連夜追擊，自己率主力跟在後面，追了二百多里，到窴顏山趙信城，<b>拿到匈奴囤積的糧食</b>，讓軍隊吃飽休息一天，把剩下的糧食燒掉才班師。<span class="src">（頁 182）</span>',
      moves: [{ s: 'han', c: { blade: 2, armor: 1 }, path: ['nw', 'ty'] }],
      units: join(H('nw', 'cart', 3), H('ty', 'blade', 2), H('ty', 'armor', 1), H('de', 'blade', 1), H('ge', 'blade', 3), H('ge', 'ride', 2), X('ne', 'bow', 4), X('lj', 'herd', 1)), flash: ['ty', '得匈奴積粟'] },
    { text: '<b>八、霍去病：輕騎急進，因糧於敵。</b>東路的霍去病<b>不帶輜重，只帶少量乾糧</b>，輕騎急進兩千多里，和左賢王激戰，左賢王大敗。霍去病「取食於敵」，一路追到狼居胥山，祭天封山，殲敵七萬多人。<span class="src">（頁 182–183；段文頁 77–78）</span>',
      moves: [{ s: 'han', c: { blade: 3, ride: 2 }, path: ['ge', 'de', 'ne'] }],
      units: join(H('nw', 'cart', 3), H('ty', 'blade', 2), H('ty', 'armor', 1), H('de', 'blade', 1), H('ne', 'blade', 3), H('ne', 'ride', 2), X('ne', 'bow', 4), X('lj', 'herd', 1)), flash: ['ne', '霍去病 vs 左賢王'] },
    { text: '<b>九、封狼居胥。</b>左賢王的部眾潰逃，霍去病追到狼居胥山。此後「漠南無王庭」，匈奴往更北方遷徙。但漢軍也付出代價：士卒死者數萬，馬死十餘萬匹，此後很多年無力再大舉出塞。<span class="src">（頁 183）</span>',
      moves: [{ s: 'han', c: { blade: 3, ride: 2 }, path: ['ne', 'lj'] }],
      units: join(H('nw', 'cart', 3), H('ty', 'blade', 2), H('ty', 'armor', 1), H('de', 'blade', 1), H('lj', 'blade', 3), H('lj', 'ride', 2)), flash: ['lj', '封狼居胥'] },
    { text: '<b>對照遊戲規則：</b>武剛車結環 ×2（衛青先結營再出騎）；合圍 ×1.5（大風中兩翼包圍）；遇攻即散（單于突圍、匈奴潰散）；沒有嚮導會迷路（李廣、趙食其）；城寨積粟與畜群可以補糧（衛青得積粟、霍去病因糧於敵）；北軍可以把畜群藏到遠方（趙信「遠其輜重」）。<br><b>討論：</b>你們在遊戲裡怎麼用車、怎麼用騎？和衛青、霍去病、李廣比起來，像誰？',
      units: join(H('nw', 'cart', 3), H('ty', 'blade', 2), H('ty', 'armor', 1), H('de', 'blade', 1), H('lj', 'blade', 3), H('lj', 'ride', 2)) },
  ];
  const NM = { han: '漢軍', xn: '匈奴' };
  function open(o) {
    const S = o.S, cap = o.caption; if (!S) return;
    let k = 0, ctl = { skip: false }, running = false;
    const bar = document.createElement('div'); bar.id = 'storybar';
    bar.style.cssText = 'position:absolute;left:8px;right:8px;top:8px;z-index:4;display:flex;gap:6px;justify-content:flex-start;flex-wrap:wrap';
    bar.innerHTML = '<button data-s="-1">◀ 上一步</button><button data-s="1">下一步 ▶</button><button data-s="x">✕ 結束揭曉</button><span id="storyk" style="color:#ffe2a8;align-self:center;font-weight:700"></span>';
    bar.querySelectorAll('button').forEach(b => { b.style.cssText = 'background:rgba(60,20,8,.85);color:#fff;border:1px solid #ffb050;border-radius:8px;padding:6px 12px;font-size:14px'; });
    document.getElementById('map').appendChild(bar);
    const mb = document.getElementById('mapbtn'); if (mb) mb.style.display = 'none';
    const st = document.createElement('style'); st.textContent = '#cap .src{color:#c8b890;font-size:12px} #cap{font-size:15px;line-height:1.6;max-height:48%;overflow:auto}'; document.head.appendChild(st);
    S.relabel(true); S.home();
    const extraOf = s => (s.extra ? Object.fromEntries(Object.entries(s.extra).map(([a, b]) => [a.slice(0, 2) + a.slice(2), b])) : null);
    async function show(i, animate) {
      ctl.skip = true; await new Promise(r => setTimeout(r, 30)); ctl = { skip: false }; const my = ctl;
      k = Math.max(0, Math.min(STEPS.length - 1, i)); const s = STEPS[k];
      document.getElementById('storyk').textContent = `${k + 1} ／ ${STEPS.length}`;
      cap(s.text);
      const prev = k > 0 ? STEPS[k - 1].units : s.units;
      if (animate && s.moves) {
        const moving = {}; for (const m of s.moves) for (const t in m.c) moving[m.s + m.path[0] + t] = (moving[m.s + m.path[0] + t] || 0) + m.c[t];
        const keep = { han: [], xn: [] }; for (const side of ['han', 'xn']) for (const u of prev[side]) { const key = side + u.at + u.t; if (moving[key] > 0) moving[key]--; else keep[side].push(u); }
        S.setUnits({ units: keep, see: null, arrows: [], names: NM });
        await S.playMoves(s.moves, 1300, my);
        if (my.skip) return;
      }
      S.setUnits({ units: s.units, see: null, arrows: s.arrows || [], names: NM, extra: s.extra ? { [Object.keys(s.extra)[0].slice(0, 2) + 'han']: Object.values(s.extra)[0] } : null });
      if (s.flash && animate) await S.flash(s.flash[0], s.flash[1], 2200, my);
    }
    bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.s;
      if (a === 'x') { ctl.skip = true; bar.remove(); st.remove(); if (mb) mb.style.display = ''; cap(''); S.relabel(false); if (o.after) o.after(); return; }
      show(k + +a, +a > 0); });
    show(0, false);
  }
  root.CSStory = { open, STEPS };
})(typeof window !== 'undefined' ? window : globalThis);
