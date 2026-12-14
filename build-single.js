// 產生課堂用單一 HTML：所有程式（three.js、條碼、規則、畫面）都內嵌，直接點兩下打開就能用。
// 課堂連線仍需要網路（Firebase 連線程式從 gstatic 載入）；條碼一律指向網路版網址。
// 用法：node build-single.js 輸出檔.html
const fs = require('fs'), path = require('path');
const dir = __dirname, out = process.argv[2] || 'single.html';
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const noEnd = s => s.replace(/<\/script/gi, '<\\/script');
let n = 0;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => { n++; return `<script>${noEnd(fs.readFileSync(path.join(dir, src.split('?')[0]), 'utf8'))}</script>`; });
if (n !== 9) throw new Error('script 數量和預期不同：' + n);
fs.writeFileSync(out, html);
console.log('寫出', out, (fs.statSync(out).size / 1024).toFixed(0), 'KB');
