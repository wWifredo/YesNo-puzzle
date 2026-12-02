// 从原型 HTML 里取出内嵌的配图（形如 const ART3 = { key:"data:image/jpeg;base64,..." }），一张存一个文件。
// 用法：node tools/extract-art/index.js <原型.html> <对象名> <输出目录>
// 输出的是生成物：不要手改，原型换了图就重新跑一遍。
import fs from 'node:fs';
import path from 'node:path';

const [html, name, out] = process.argv.slice(2);
if (!html || !name || !out) { console.error('用法：node tools/extract-art/index.js <原型.html> <对象名> <输出目录>'); process.exit(1); }
const src = fs.readFileSync(html, 'utf8');
const start = src.indexOf(`const ${name} = {`);
if (start < 0) { console.error(`找不到 const ${name}`); process.exit(1); }
const end = src.indexOf('};', start);
const body = src.slice(start, end);
const re = /([a-z0-9_]+)\s*:\s*"data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)"/gi;
fs.mkdirSync(out, { recursive: true });
let n = 0;
for (const m of body.matchAll(re)) {
  const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
  fs.writeFileSync(path.join(out, `${m[1]}.${ext}`), Buffer.from(m[3], 'base64'));
  n++;
}
console.log(`取出 ${n} 张 → ${out}`);
