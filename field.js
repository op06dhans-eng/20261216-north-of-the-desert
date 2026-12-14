// 出塞 第三版 —— 戰場棋盤：衛青遇單于處的一片漠北草原。7 欄 × 9 列的格點，上北下南。
// 地形：grass 草原、hill 小丘（視野遠、守得住）、dune 沙丘（騎兵只能走 1 格）、river 河（只能從渡口過）、ford 渡口、camp 匈奴輜重營地。
(function (root) {
  'use strict';
  const W = 7, D = 9, CELL = 12;
  const ROWS = [
    'ggggggg',   // 0 北：輜重營在 (3,0)
    'rrfrrfr',   // 1 余吾水，兩個渡口 (2,1)(5,1)
    'ggggggg',   // 2
    'gghgggg',   // 3 小丘 (2,3)
    'ggggggg',   // 4
    'ddgggdd',   // 5 兩側沙丘
    'gggghgg',   // 6 小丘 (4,6)
    'ggggggg',   // 7
    'ggggggg',   // 8 南：漢軍由此進場
  ];
  const KIND = { g: 'grass', h: 'hill', d: 'dune', r: 'river', f: 'ford', c: 'camp' };
  const cells = {}; for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) cells[x + ',' + y] = KIND[ROWS[y][x]];
  cells['3,0'] = 'camp';
  const kind = (x, y) => cells[x + ',' + y] || null;
  const inside = (x, y) => x >= 0 && x < W && y >= 0 && y < D;
  const passable = (x, y) => inside(x, y) && kind(x, y) !== 'river';
  // 場景座標：格點中心
  const toXZ = (x, y) => [(x - (W - 1) / 2) * CELL, (y - (D - 1) / 2) * CELL];
  const api = { W, D, CELL, ROWS, cells, kind, inside, passable, toXZ, CAMP: [3, 0], FORDS: [[2, 1], [5, 1]] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSField = api;
})(typeof window !== 'undefined' ? window : globalThis);
