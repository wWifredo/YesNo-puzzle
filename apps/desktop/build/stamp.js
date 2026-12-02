// 打包前记下这次打包的时间：安装时用它判断双击的 exe 比已经装好的新还是旧。
// usage: node apps/desktop/build/stamp.js
"use strict";
const fs = require("fs"), path = require("path");
const out = path.join(__dirname, "..", "build.json");
fs.writeFileSync(out, JSON.stringify({ time: new Date().toISOString().replace(/\.\d+Z$/, "Z") }));
console.log("build time ->", path.relative(process.cwd(), out));
