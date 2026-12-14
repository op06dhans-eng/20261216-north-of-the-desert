// 出塞 第三版 —— 揭曉：漠北之戰（西元前 119 年）衛青對單于，在遊戲的戰場棋盤上播放（不需網路）
// 依據：《中國歷代戰爭史》第三冊第六卷第六章（書頁 179–183）與附圖三—一〇六、一〇七；段漢中〈秦漢車、騎戰法研究〉頁 75–78；
//       側翼警戒：美軍 FM 3-90 Tactics 第 12 章 Security Operations（screen／guard／cover）。
(function (root) {
  'use strict';
  const F = root.CSField;
  const A = (id, side, name, kind, x, y, extra) => ({ id, side, name, kind, x, y, hp: 3, maxHp: 3, face: side === 'han' ? [0, -1] : [0, 1], t: { hF: 'ride', hL: 'blade', hR: 'armor', hB: 'blade' }[id] || 'bow', ...(extra || {}) });
  const han = (o = {}) => [
    A('hF', 'han', '前將軍 李廣', 'cav', 3, 6, o.hF), A('hL', 'han', '左將軍 公孫賀', 'cav', 2, 7, o.hL), A('hM', 'han', '衛青中軍・武剛車', 'cart', 3, 7, o.hM),
    A('hR', 'han', '右將軍 趙食其', 'cav', 4, 7, o.hR), A('hB', 'han', '後將軍 曹襄', 'cav', 3, 8, o.hB),
  ].filter(a => !(o.drop || []).includes(a.id));
  const xn = (o = {}) => [
    A('xS', 'xn', '單于本部（約一萬騎）', 'cav', 3, 2, o.xS), A('xL', 'xn', '匈奴左翼', 'cav', 5, 3, o.xL), A('xR', 'xn', '匈奴右翼', 'cav', 1, 3, o.xR),
    A('xC', 'xn', '輜重（趙信城方向）', 'camp', 3, 0, { hp: 1, maxHp: 1 }),
  ].filter(a => !(o.drop || []).includes(a.id));
  const at = (x, y, extra) => ({ x, y, ...(extra || {}) });
  const NM = { han: '漢', xn: '匈奴' };
  // 每一步：text（字幕）、armies（這一步結束時的部隊）、moves（行軍動畫，依 id 找上一步的部隊）、arrows、flash
  const STEPS = [
    { text: '<b>揭曉：剛剛打的，是西元前 119 年（漢武帝元狩四年）「漠北之戰」裡衛青和單于的那一仗。</b><br>南軍是漢軍大將軍衛青的五軍，北軍是匈奴單于本部。部隊的名牌現在換成真正的名字。<span class="src">（《中國歷代戰爭史》第三冊，頁 179–183；附圖三—一〇六、一〇七）</span>',
      armies: [...han(), ...xn()] },
    { text: '<b>一、五軍出定襄。</b>衛青率五萬騎出定襄：前將軍李廣、左將軍公孫賀、右將軍趙食其、後將軍曹襄，自己在中軍帶著武剛車和輜重。附圖三—一〇六畫的就是這個樣子：<b>中軍縱隊走中間，左右各有一支警戒部隊</b>，前面有前鋒，後面有後衛。<span class="src">（頁 181；附圖三—一〇六）</span>',
      armies: [...han(), ...xn()], arrows: [{ side: 'han', path: [[3, 7], [3, 5]], label: '中軍縱隊' }, { side: 'han', path: [[2, 7], [2, 5]], label: '左翼警戒', thin: true }, { side: 'han', path: [[4, 7], [4, 5]], label: '右翼警戒', thin: true }] },
    { text: '<b>側翼警戒是什麼？</b>美軍野戰教範 FM 3-90 把走在主力旁邊的部隊叫「警戒部隊」，分三級：<b>幕（screen）</b>只負責早期預警；<b>衛（guard）</b>要能打一陣子、替主力爭取時間和空間；<b>掩護（cover）</b>能獨立作戰。要點是：<b>和主力同步前進、站在主力與敵人之間、主力停下時佔住要點、始終保持接觸</b>。遊戲裡「側面有友軍緊靠著攻擊者就沒有側擊加成」，就是在做這件事。<span class="src">（FM 3-90 Tactics, ch. 12 Security Operations）</span>',
      armies: [...han(), ...xn()], arrows: [{ side: 'xn', path: [[5, 3], [5, 5], [4, 6]], label: '想繞側面', color: 0x4a98ff, ghost: true }, { side: 'han', path: [[4, 7], [4, 6]], label: '警戒部隊擋住', thin: true }] },
    { text: '<b>二、前右軍失道。</b>衛青抓到俘虜、知道單于就在正面，卻把前將軍李廣和右將軍趙食其併成一路，改走<b>東道</b>繞到敵後。東道迂迴、缺水草，又沒有嚮導，兩軍<b>迷了路，沒趕上會戰</b>（附圖三—一〇七註「前右軍失道未參加會戰」）。衛青正面只剩中、左、後三軍。<span class="src">（頁 181–182）</span>',
      moves: [{ id: 'hF', path: [[3, 6], [4, 6], [5, 6], [6, 6]] }, { id: 'hR', path: [[4, 7], [5, 7], [6, 7]] }],
      armies: [...han({ drop: ['hF', 'hR'] }), ...xn()], flash: [[6, 6], '前右軍東道失道'] },
    { text: '<b>三、武剛車自環為營。</b>衛青出塞一千多里，越過大漠，正面遇上單于大軍嚴陣以待。他先命令<b>武剛車環繞成營</b>，擋住匈奴騎兵的衝擊，然後才派<b>五千騎</b>出擊；單于也派<b>一萬騎</b>迎戰。這就是你們剛才練的「結車營」，也是遊戲裡中軍防守 ×2 的由來。<span class="src">（頁 181；段漢中頁 75「武剛車自環為營，以一侵以二收」）</span>',
      moves: [{ id: 'hM', path: [[3, 7], [3, 6], [3, 5]] }, { id: 'hL', path: [[2, 7], [2, 6], [2, 5]] }, { id: 'hB', path: [[3, 8], [3, 7], [3, 6]] }, { id: 'xS', path: [[3, 2], [3, 3]] }],
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 5, { ring: true }), hL: at(2, 5), hB: at(3, 6) }), ...xn({ xS: at(3, 3) })], flash: [[3, 5], '武剛車自環為營'] },
    { text: '<b>四、大風起，兩翼包圍。</b>激戰到黃昏，忽然大風颳起，沙礫打在臉上，兩軍看不見彼此。衛青趁機從<b>左右兩翼</b>派兵包圍單于——附圖三—一〇七畫出的就是這兩條箭頭。單于看漢軍兵多、士馬還強，知道打不過。<span class="src">（頁 182；附圖三—一〇七）</span>',
      moves: [{ id: 'hL', path: [[2, 5], [2, 4], [2, 3]] }, { id: 'hB', path: [[3, 6], [4, 5], [4, 4], [4, 3]] }],
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 5, { ring: true }), hL: at(2, 3, { face: [1, 0] }), hB: at(4, 3, { face: [-1, 0] }) }), ...xn({ xS: at(3, 3) })],
      arrows: [{ side: 'han', path: [[2, 3], [3, 3]], label: '左翼包抄' }, { side: 'han', path: [[4, 3], [3, 3]], label: '右翼包抄' }], flash: [[3, 3], '兩翼從側面包抄 ×1.5'] },
    { text: '<b>五、單于突圍，往西北逃走。</b>單于乘六匹騾拉的車，帶幾百名壯騎突圍，往<b>西北</b>逃走；匈奴兵在混戰中潰散。這就是遊戲裡的「散開北撤」與北軍敗退多退一格：漢軍斬首一萬九千，卻沒抓到單于。<span class="src">（頁 182）</span>',
      moves: [{ id: 'xS', path: [[3, 3], [2, 2], [2, 1], [1, 0]] }, { id: 'xL', path: [[5, 3], [5, 2], [5, 1]] }, { id: 'xR', path: [[1, 3], [1, 2], [0, 2]] }],
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 5, { ring: true }), hL: at(2, 3), hB: at(4, 3) }), ...xn({ xS: at(1, 0, { hp: 1, name: '單于（數百騎突圍）' }), xL: at(5, 1, { hp: 1 }), xR: at(0, 2, { hp: 1 }) })], flash: [[2, 1], '單于西北突圍'] },
    { text: '<b>六、追到窴顏山趙信城。</b>衛青派輕騎連夜追擊，自己率主力跟上，追了二百多里，到窴顏山下的趙信城，<b>拿到匈奴囤積的糧食</b>，讓軍隊吃飽休息一天，把剩下的糧食燒掉才班師。遊戲裡「走進輜重營地就贏」，說的就是這一步。<span class="src">（頁 182）</span>',
      moves: [{ id: 'hL', path: [[2, 3], [2, 2], [2, 1], [3, 0]] }, { id: 'hM', path: [[3, 5], [3, 4], [3, 3]] }],
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 3), hL: at(3, 0), hB: at(4, 3) }), ...xn({ drop: ['xC'], xS: at(1, 0, { hp: 1, name: '單于（數百騎突圍）' }), xL: at(5, 1, { hp: 1 }), xR: at(0, 2, { hp: 1 }) })], flash: [[3, 0], '得趙信城積粟'] },
    { text: '<b>車守騎攻、短兵破陣。</b>段漢中把衛青這一仗當成「車守騎攻」戰法的典型戰例，分四段：<b>車騎同速越漠</b>；<b>武剛車自環為營</b>，車上步兵倚車射箭；<b>縱五千騎</b>，騎兵一分為三「以一侵，以二收」（孫臏八陣）；<b>追到窴顏山趙信城，得積粟食軍</b>。他說衛霍車騎戰法的要害在<b>破騎兵軍陣——短兵合戰之法</b>：長戟、環首刀、鐵甲，近戰打贏木弓骨鏃的匈奴弓騎。遊戲裡南軍騎兵主動攻擊 ×1.2、北軍弓騎單獨正面衝擊打折，就是這一句。<span class="src">（段漢中頁 64 關鍵詞「車守騎攻、短兵破陣」；頁 75、79）</span>',
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 3), hL: at(3, 0), hB: at(4, 3) }), ...xn({ drop: ['xC'], xS: at(1, 0, { hp: 1, name: '單于（數百騎突圍）' }), xL: at(5, 1, { hp: 1 }), xR: at(0, 2, { hp: 1 }) })] },
    { text: '<b>反例：李廣。</b>段漢中說李廣「完全仿效匈奴」的騎射打法，是<b>邯鄲學步</b>：用匈奴的長處和匈奴比，守不能堅、攻不能破陣，所以屢戰屢敗；衛青則「以車兵構築野戰防禦工事和進攻出發陣地，將騎兵分為正面攻擊部隊和側翼包抄的預備隊」。你們剛才如果把騎兵散開去和弓騎對射、把中軍丟在後面，就是李廣。<span class="src">（段漢中頁 73–74、79）</span>',
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 3), hL: at(3, 0), hB: at(4, 3) }), ...xn({ drop: ['xC'], xS: at(1, 0, { hp: 1, name: '單于（數百騎突圍）' }), xL: at(5, 1, { hp: 1 }), xR: at(0, 2, { hp: 1 }) })] },
    { text: '<b>七、另一路：霍去病。</b>同時出代郡的驃騎將軍霍去病<b>不帶輜重、只帶少量乾糧</b>，輕騎急進兩千多里，大破左賢王，追到狼居胥山封山祭天而還，殲敵七萬多。段漢中把兩路對照：衛青<b>攜行輜重、以車制騎</b>，霍去病<b>因糧於敵</b>。此後「漠南無王庭」，但漢軍也損失慘重，十四萬匹馬回來不到三萬。<span class="src">（頁 182–183；段漢中頁 77–78）</span>',
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 3), hL: at(3, 0), hB: at(4, 3) }), ...xn({ drop: ['xC'], xS: at(1, 0, { hp: 1, name: '單于（數百騎突圍）' }), xL: at(5, 1, { hp: 1 }), xR: at(0, 2, { hp: 1 }) })] },
    { text: '<b>對照遊戲規則：</b>側面、後方攻擊有加成，但旁邊有友軍就沒有（<b>側翼警戒</b>，附圖一〇六的縱隊＋左右警戒部隊，FM 3-90 的 screen／guard／cover）；正面只能打退、側後達 2 倍才能擊潰（<b>以正合，以奇勝</b>）；中軍結車營防守 ×2、沒有側面後方之分（<b>武剛車自環為營</b>）；兩翼繞到側面 ×1.5（<b>大風中兩翼包圍</b>）；北軍散開北撤、這回合打不到（<b>單于突圍、匈奴潰散</b>）；走進輜重營地就贏（<b>趙信城積粟</b>）。<br><b>討論：</b>你們的左右軍走在哪裡？中軍什麼時候結車營？對方有沒有繞到你們側面或背後？和衛青比起來，哪一步不一樣？段漢中說漢軍靠環首刀、雙轅車取勝，這兩點是他從出土文物推論的，史書沒有直接寫——你覺得推得過去嗎？',
      armies: [...han({ drop: ['hF', 'hR'], hM: at(3, 3), hL: at(3, 0), hB: at(4, 3) }), ...xn({ drop: ['xC'], xS: at(1, 0, { hp: 1, name: '單于（數百騎突圍）' }), xL: at(5, 1, { hp: 1 }), xR: at(0, 2, { hp: 1 }) })] },
  ];
  function open(o) {
    const S = o.S, cap = o.caption; if (!S) return;
    let k = 0, ctl = { skip: false };
    const bar = document.createElement('div'); bar.id = 'storybar';
    bar.style.cssText = 'position:absolute;left:8px;right:8px;top:8px;z-index:4;display:flex;gap:6px;justify-content:flex-start;flex-wrap:wrap';
    bar.innerHTML = '<button data-s="-1">◀ 上一步</button><button data-s="1">下一步 ▶</button><button data-s="x">✕ 結束揭曉</button><span id="storyk" style="color:#ffe2a8;align-self:center;font-weight:700"></span>';
    bar.querySelectorAll('button').forEach(b => { b.style.cssText = 'background:rgba(60,20,8,.85);color:#fff;border:1px solid #ffb050;border-radius:8px;padding:6px 12px;font-size:14px'; });
    document.getElementById('map').appendChild(bar);
    const mb = document.getElementById('mapbtn'), hint = document.getElementById('hint'); if (mb) mb.style.display = 'none'; if (hint) hint.style.display = 'none';
    S.home(false);
    async function show(i, animate) {
      ctl.skip = true; await new Promise(r => setTimeout(r, 30)); ctl = { skip: false }; const my = ctl;
      k = Math.max(0, Math.min(STEPS.length - 1, i)); const s = STEPS[k];
      document.getElementById('storyk').textContent = `${k + 1} ／ ${STEPS.length}`;
      cap(s.text);
      const prev = k > 0 ? STEPS[k - 1].armies : s.armies;
      if (animate && s.moves) {
        const moving = new Set(s.moves.map(m => m.id));
        S.setUnits({ armies: prev.filter(a => !moving.has(a.id)), see: null, arrows: [], names: NM });
        await S.playMoves(s.moves.map(m => ({ army: prev.find(a => a.id === m.id) || s.armies.find(a => a.id === m.id), path: m.path })), 1200, my);
        if (my.skip) return;
      }
      S.setUnits({ armies: s.armies, see: null, arrows: s.arrows || [], names: NM });
      if (s.flash && animate) await S.flash(s.flash[0], s.flash[1], 2200, my);
    }
    bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.s;
      if (a === 'x') { ctl.skip = true; bar.remove(); if (mb) mb.style.display = ''; cap(''); if (o.after) o.after(); return; }
      show(k + +a, +a > 0); });
    show(0, false);
  }
  root.CSStory3 = { open, STEPS };
})(typeof window !== 'undefined' ? window : globalThis);
