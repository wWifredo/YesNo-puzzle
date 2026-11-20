// Download the Google Fonts used by the page (woff2 slices) and write a local fonts.css.
// usage: node fetch_fonts.js <outDir>
const fs = require("fs"), path = require("path");
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const URL_CSS = "https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Serif+SC:wght@400;700&family=ZCOOL+QingKe+HuangYou&family=ZCOOL+XiaoWei&family=Zhi+Mang+Xing&display=swap";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
(async () => {
  let css = await (await fetch(URL_CSS, { headers: { "user-agent": UA } })).text();
  const urls = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))];
  let total = 0, i = 0;
  const q = urls.slice();
  const work = async () => { while (q.length) { const u = q.shift(); const name = "f" + (urls.indexOf(u)).toString(36) + ".woff2";
    const buf = Buffer.from(await (await fetch(u)).arrayBuffer()); fs.writeFileSync(path.join(out, name), buf); total += buf.length; i++; } };
  await Promise.all(Array.from({ length: 12 }, work));
  urls.forEach((u, k) => { css = css.split(u).join("f" + k.toString(36) + ".woff2"); });
  fs.writeFileSync(path.join(out, "fonts.css"), css);
  console.log(urls.length, "files", (total / 1048576).toFixed(1), "MB");
})().catch(e => { console.error(e); process.exit(1); });
