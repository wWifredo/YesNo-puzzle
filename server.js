// 剧本杀工坊 · 本地服务器
// 运行：node server.js   （或双击打包好的 exe）
// 主持人在这台电脑上打开 http://localhost:端口 ；玩家在同一 Wi-Fi 下用手机打开局域网地址。
// API Key 只保存在这台电脑上，只有本机请求能调用 Claude 和改动牌桌数据。
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { exec } = require("child_process");
const Anthropic = require("@anthropic-ai/sdk");
const qrcode = require("qrcode-generator");

const MODEL = "claude-opus-5-5";
const PUB = path.join(__dirname, "public");
const DATA = process.env.JBS_DATA || path.join(os.homedir(), ".jubensha-workshop");
const BLOBS = path.join(DATA, "blobs");
fs.mkdirSync(BLOBS, { recursive: true });
const CFG_F = path.join(DATA, "config.json"), DB_F = path.join(DATA, "table.json"), STATE_F = path.join(DATA, "scripts.json");
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
let cfg = readJSON(CFG_F, {});
const docs = readJSON(DB_F, {});
let saveTimer = 0;
const saveDB = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => fs.writeFile(DB_F, JSON.stringify(docs), () => {}), 300); };

const MIME = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json", ".woff2":"font/woff2", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp", ".gif":"image/gif", ".svg":"image/svg+xml", ".ico":"image/x-icon" };
const isLocal = req => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress || "");
const json = (res, code, obj) => { res.writeHead(code, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" }); res.end(JSON.stringify(obj)); };
const readBody = (req, limit) => new Promise((ok, bad) => { const parts = []; let n = 0;
  req.on("data", c => { n += c.length; if (n > limit) { bad(Object.assign(new Error("too large"), { code:"prompt_too_large" })); req.destroy(); } else parts.push(c); });
  req.on("end", () => ok(Buffer.concat(parts))); req.on("error", bad); });

let PORT = Number(process.env.PORT) || 8848;
function lan(){
  const rank = a => a.startsWith("192.168.") ? 0 : a.startsWith("10.") ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(a) ? 2 : 3;
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && (i.family === "IPv4" || i.family === 4) && !i.internal && !i.address.startsWith("169.254.")).map(i => i.address).sort((a, b) => rank(a) - rank(b));
  const urls = ips.map(ip => `http://${ip}:${PORT}/#play`);
  let qr = "";
  if (urls[0]) { const q = qrcode(0, "M"); q.addData(urls[0]); q.make(); qr = "data:image/svg+xml;base64," + Buffer.from(q.createSvgTag({ cellSize:4, margin:2, scalable:true })).toString("base64"); }
  return { urls, qr };
}

/* ---------------- 页面 ---------------- */
let indexTpl = null;
function serveIndex(req, res){
  indexTpl ||= fs.readFileSync(path.join(PUB, "index.html"), "utf8");
  const host = isLocal(req);
  let state = null; if (host) { try { state = fs.readFileSync(STATE_F, "utf8"); } catch {} }
  const boot = { host, hasKey: host && !!cfg.apiKey, baseURL: host ? (cfg.baseURL || "") : "", lan: host ? lan() : null, state };
  const html = indexTpl.replace("<!--BOOT-->", `<script>window.__JBS_BOOT__=${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>`);
  res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(html);
}
// 主持人这台电脑打开 / 是剧本库主界面；地址和二维码由这里注入
let homeTpl = null;
function serveHome(req, res){
  homeTpl ||= fs.readFileSync(path.join(PUB, "home.html"), "utf8");
  const boot = { host: true, lan: lan() };
  const html = homeTpl.replace("<!--BOOT-->", `<script>window.__JBS_BOOT__=${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>`);
  res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(html);
}
function serveStatic(req, res, pathname){
  const file = path.normalize(path.join(PUB, decodeURIComponent(pathname)));
  if (!file.startsWith(PUB + path.sep)) return json(res, 403, { code:"forbidden" });
  fs.readFile(file, (e, buf) => {
    if (e) return json(res, 404, { code:"not_found" });
    res.writeHead(200, { "content-type":MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control":pathname.startsWith("/vendor/") ? "public, max-age=604800" : "no-cache" });
    res.end(buf);
  });
}

/* ---------------- Claude ---------------- */
const client = () => new Anthropic({ apiKey:cfg.apiKey, baseURL:cfg.baseURL || undefined, maxRetries:3, timeout:30 * 60 * 1000 });
function errCode(e){
  if (e instanceof Anthropic.APIUserAbortError) return "cancelled";
  if (e instanceof Anthropic.AuthenticationError) return "auth";
  if (e instanceof Anthropic.PermissionDeniedError) return "not_granted";
  if (e instanceof Anthropic.RateLimitError) return "rate_limited";
  if (e instanceof Anthropic.APIConnectionError) return "network";
  if (e instanceof Anthropic.APIError) { if (e.status === 413) return "prompt_too_large"; if (e.status === 529 || e.status >= 500) return "overloaded"; if (e.status === 400) return "bad_request"; }
  return "server";
}
async function sample(req, res){
  if (!cfg.apiKey) return json(res, 400, { code:"no_key" });
  let body; try { body = JSON.parse(await readBody(req, 64 * 1024 * 1024)); } catch (e) { return json(res, 413, { code:e.code || "bad_request" }); }
  const effort = ["low","medium","high","xhigh","max"].includes(body.effort) ? body.effort : "medium";
  const content = [...(Array.isArray(body.images) ? body.images : []).map(im => ({ type:"image", source:{ type:"base64", media_type:im.media_type, data:im.data } })), { type:"text", text:String(body.prompt || "") }];
  const params = { model:MODEL, max_tokens:body.json ? 128000 : 32000, output_config:{ effort }, messages:[{ role:"user", content }] };
  res.writeHead(200, { "content-type":"text/event-stream; charset=utf-8", "cache-control":"no-store", connection:"keep-alive", "x-accel-buffering":"no" });
  const send = o => res.write("data: " + JSON.stringify(o) + "\n\n");
  const ac = new AbortController();
  res.on("close", () => { if (!res.writableFinished) ac.abort(); });
  const beat = setInterval(() => res.write(": keep-alive\n\n"), 15000);
  try {
    const c = client();
    // 官方接口上打开服务端拒答回退；自定义中转地址可能不认识这个测试参数，就只发标准请求
    const stream = cfg.baseURL ? c.messages.stream(params, { signal:ac.signal })
      : c.beta.messages.stream({ ...params, betas:["server-side-fallback-2026-07-01"], fallbacks:"default" }, { signal:ac.signal });
    for await (const ev of stream) if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send({ type:"text", text:ev.delta.text });
    const msg = await stream.finalMessage();
    send({ type:"done", stop_reason:msg.stop_reason, model:msg.model });
  } catch (e) {
    const code = errCode(e);
    if (code !== "cancelled") { console.error("[Claude]", code, e?.status || "", e?.message || e); send({ type:"error", code, message:String(e?.message || "").slice(0, 300) }); }
  } finally { clearInterval(beat); res.end(); }
}

/* ---------------- 牌桌数据（只有主持人能写，所有人能读） ---------------- */
const clients = new Set();
const broadcast = m => { const s = "data: " + JSON.stringify(m) + "\n\n"; for (const r of clients) r.write(s); };
const okPath = p => /^[\w-]{1,40}\/[\w-]{1,80}$/.test(p || "");
function events(req, res){
  res.writeHead(200, { "content-type":"text/event-stream; charset=utf-8", "cache-control":"no-store", connection:"keep-alive", "x-accel-buffering":"no" });
  res.write("retry: 2000\n\n"); res.write("data: " + JSON.stringify({ type:"all", docs }) + "\n\n");
  clients.add(res); const beat = setInterval(() => res.write(": keep-alive\n\n"), 20000);
  res.on("close", () => { clearInterval(beat); clients.delete(res); });
}
async function dbDoc(req, res, url){
  const p = url.searchParams.get("path"); if (!okPath(p)) return json(res, 400, { code:"bad_path" });
  if (req.method === "GET") return json(res, 200, { exists:p in docs, data:docs[p] ?? null });
  if (!isLocal(req)) return json(res, 403, { code:"host_only" });
  if (req.method === "PUT") { let d; try { d = JSON.parse(await readBody(req, 8 * 1024 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); } docs[p] = d; saveDB(); broadcast({ type:"set", path:p, data:d }); return json(res, 200, { ok:true }); }
  if (req.method === "DELETE") { delete docs[p]; saveDB(); broadcast({ type:"del", path:p }); return json(res, 200, { ok:true }); }
  json(res, 405, { code:"method" });
}
function dbCol(req, res, url){
  const n = url.searchParams.get("name") || "";
  json(res, 200, { docs:Object.keys(docs).filter(k => k.split("/")[0] === n).map(k => ({ id:k.split("/")[1], data:docs[k] })) });
}

/* ---------------- 图片（地图、封面） ---------------- */
const EXT = { "image/jpeg":".jpg", "image/png":".png", "image/webp":".webp", "image/gif":".gif" };
async function upload(req, res){
  const ext = EXT[(req.headers["content-type"] || "").split(";")[0]]; if (!ext) return json(res, 415, { code:"type" });
  let buf; try { buf = await readBody(req, 20 * 1024 * 1024); } catch { return json(res, 413, { code:"too_large" }); }
  const id = crypto.randomBytes(12).toString("hex") + ext; fs.writeFile(path.join(BLOBS, id), buf, e => e ? json(res, 500, { code:"write" }) : json(res, 200, { id }));
}
function blob(req, res, id){
  if (!/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(id)) return json(res, 404, { code:"not_found" });
  fs.readFile(path.join(BLOBS, id), (e, buf) => { if (e) return json(res, 404, { code:"not_found" }); res.writeHead(200, { "content-type":MIME[path.extname(id)], "cache-control":"public, max-age=31536000, immutable" }); res.end(buf); });
}

async function saveState(req, res){
  let buf; try { buf = await readBody(req, 60 * 1024 * 1024); JSON.parse(buf); } catch { return json(res, 400, { code:"bad_json" }); }
  fs.writeFile(STATE_F + ".tmp", buf, e => { if (e) return json(res, 500, { code:"write" }); fs.rename(STATE_F + ".tmp", STATE_F, e2 => json(res, e2 ? 500 : 200, { ok:!e2 })); });
}
async function config(req, res){
  let b; try { b = JSON.parse(await readBody(req, 64 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const key = String(b.apiKey || "").trim(), base = String(b.baseURL || "").trim().replace(/\/+$/, "");
  if (!key) return json(res, 400, { code:"no_key" });
  if (base && !/^https?:\/\/[^\s]+$/i.test(base)) return json(res, 400, { code:"bad_url" });
  cfg = { ...cfg, apiKey:key, baseURL:base };
  fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 });
  json(res, 200, { ok:true });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x"), p = url.pathname;
    if (p === "/" || p === "/index.html") return isLocal(req) ? serveHome(req, res) : serveIndex(req, res);
    if (p === "/console") return serveIndex(req, res);
    if (p === "/home.html") return json(res, 404, { code:"not_found" });
    if (p === "/api/db/events") return events(req, res);
    if (p === "/api/db") return dbDoc(req, res, url);
    if (p === "/api/db/col") return dbCol(req, res, url);
    if (p.startsWith("/_blob/")) return blob(req, res, p.slice(7));
    if (p.startsWith("/api/")) {
      if (!isLocal(req)) return json(res, 403, { code:"host_only" });
      if (p === "/api/sample" && req.method === "POST") return sample(req, res);
      if (p === "/api/config" && req.method === "POST") return config(req, res);
      if (p === "/api/assets" && req.method === "POST") return upload(req, res);
      if (p === "/api/state" && req.method === "POST") return saveState(req, res);
      return json(res, 404, { code:"not_found" });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { code:"method" });
    serveStatic(req, res, p);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { code:"server" }); else res.end(); }
});
server.requestTimeout = 0; // 长剧本整理可能持续十几分钟

let tries = 0;
server.on("error", e => {
  if (e.code === "EADDRINUSE" && tries++ < 10) { PORT++; setTimeout(() => server.listen(PORT, "0.0.0.0"), 50); return; }
  console.error("启动失败：", e.message); process.exitCode = 1;
});
server.on("listening", () => {
  const local = `http://localhost:${PORT}/`, l = lan();
  console.log("\n  剧本杀工坊已启动\n");
  console.log("  主持人（这台电脑）：" + local);
  l.urls.forEach(u => console.log("  玩家（同一 Wi-Fi）：" + u));
  console.log("\n  数据保存在：" + DATA);
  console.log("  关闭这个窗口即可退出。\n");
  if (!process.env.JBS_NO_OPEN) {
    const cmd = process.platform === "win32" ? `cmd /c start "" "${local}"` : process.platform === "darwin" ? `open "${local}"` : `xdg-open "${local}"`;
    exec(cmd, () => {});
  }
});
server.listen(PORT, "0.0.0.0");
