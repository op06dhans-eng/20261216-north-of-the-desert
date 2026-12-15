// 產生課堂用單一 HTML：所有程式（three.js、條碼、連線設定、規則、畫面）都內嵌，直接點兩下打開就能用。
// 課堂連線仍需要網路（Firebase 連線程式從 gstatic 載入）；條碼與「軍事訓練」的回連一律指向網路版網址。
// 用法：node build-single.js 對戰輸出.html 訓練輸出.html
const fs = require('fs'), path = require('path');
const dir = __dirname, out = process.argv[2] || 'single.html', out2 = process.argv[3] || 'train_single.html';
const ONLINE = 'https://op06dhans-eng.github.io/20261216-north-of-the-desert/';
const noEnd = s => s.replace(/<\/script/gi, '<\\/script');
function inline(file, expect) {
  let html = fs.readFileSync(path.join(dir, file), 'utf8'); let n = 0;
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => { n++; return `<script>${noEnd(fs.readFileSync(path.join(dir, src.split('?')[0]), 'utf8'))}</script>`; });
  if (n !== expect) throw new Error(file + ' script 數量和預期不同：' + n);
  return html;
}
let b = inline('train.html', 1).replace(/href="index.html"/g, `href="${ONLINE}"`).replace(/location\.href='index\.html'/g, `location.href='${ONLINE}'`);
fs.writeFileSync(out2, b);
// 課堂用檔把訓練整個內嵌（base64），首頁按鈕用 iframe 打開，不換頁；在預覽視窗裡也能玩
let a = inline('index.html', 3).replace('</body>', `<script type="text/plain" id="trainsrc">${Buffer.from(b, 'utf8').toString('base64')}</script>\n</body>`);
fs.writeFileSync(out, a);
console.log('寫出', out, (fs.statSync(out).size / 1024).toFixed(0), 'KB;', out2, (fs.statSync(out2).size / 1024).toFixed(0), 'KB');
