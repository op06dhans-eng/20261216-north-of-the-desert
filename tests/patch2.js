// edits: [old, new] unique, or [old, new, "all"] replaceAll (must occur >=1)
const fs = require("fs");
const [file, editsFile] = process.argv.slice(2);
let s = fs.readFileSync(file, "utf8");
const edits = require(require("path").resolve(editsFile));
let n = 0;
for (const [a, b, mode] of edits) {
  const i = s.indexOf(a);
  if (i < 0) { console.error("NOT FOUND:\n" + a.slice(0, 300)); process.exit(1); }
  if (mode === "all") { s = s.split(a).join(b); n++; continue; }
  if (s.indexOf(a, i + 1) >= 0) { console.error("NOT UNIQUE:\n" + a.slice(0, 300)); process.exit(1); }
  s = s.slice(0, i) + b + s.slice(i + a.length);
  n++;
}
fs.writeFileSync(file, s);
console.log("applied", n, "edits");
