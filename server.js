// 剧本杀工坊 · 本地服务器
// 运行：node server.js   （或双击打包好的 exe）
// 主持人在这台电脑上打开 http://localhost:端口 ；玩家在同一 Wi-Fi 下用手机打开局域网地址。
// API Key 只保存在这台电脑上，只有本机请求能调用 Claude 和改动牌桌数据。
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { exec, spawn } = require("child_process");
const Anthropic = require("@anthropic-ai/sdk");
const qrcode = require("qrcode-generator");

const MODEL = "claude-opus-5-5";
const PUB = path.join(__dirname, "public");
const BUILD = (() => { try { const h = require("crypto").createHash("sha1"); for (const f of [__filename, path.join(PUB, "home.html"), path.join(PUB, "p.html")]) h.update(fs.readFileSync(f)); return h.digest("hex").slice(0, 12); } catch { return "dev"; } })();
const DATA = process.env.JBS_DATA || path.join(os.homedir(), ".jubensha-workshop");
const BLOBS = path.join(DATA, "blobs");
fs.mkdirSync(BLOBS, { recursive: true });
const CFG_F = path.join(DATA, "config.json"), DB_F = path.join(DATA, "table.json"), STATE_F = path.join(DATA, "scripts.json");
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
// 打包成 Windows exe 时没有黑窗口：日志写进数据目录
const IS_GUI = !!process.pkg && process.platform === "win32";
if (IS_GUI) {
  const LOG_F = path.join(DATA, "workshop.log");
  const w = (...a) => { try { fs.appendFileSync(LOG_F, new Date().toISOString() + " " + a.map(x => typeof x === "string" ? x : (x && x.stack) || JSON.stringify(x)).join(" ") + "\n"); } catch {} };
  console.log = console.info = console.warn = console.error = w;
  process.on("uncaughtException", e => w("[uncaught]", e));
}
// 应用窗口：Edge / Chrome 的独立窗口模式，没有地址栏和标签页；窗口关了程序就退出
const findBrowser = () => {
  if (process.platform !== "win32") return null;
  const roots = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean), list = [];
  for (const r of roots) list.push(path.join(r, "Microsoft", "Edge", "Application", "msedge.exe"), path.join(r, "Google", "Chrome", "Application", "chrome.exe"));
  return list.find(f => { try { return fs.existsSync(f); } catch { return false; } }) || null;
};
// 主持人页面连上过、又断开超过 limit 秒，就当窗口关了，程序退出；一直没连上的话 90 秒后退出
let watching = false;
const quitWhenHostGone = (limit = 4) => { if (watching) return; watching = true; let gone = 0, seen = false;
  setInterval(() => { if (live.hosts.size) { seen = true; gone = 0; return; } gone++;
    if ((seen && gone >= limit) || gone >= 90) { console.log("窗口已关闭，退出"); process.exit(0); } }, 1000); };
// handoff：第二次双击时由马上要退出的进程打开窗口，窗口不能跟着它一起被关掉
const openApp = (url, handoff) => {
  const exe = findBrowser();
  if (!exe) { openBrowser(url); if (!handoff) quitWhenHostGone(20); return; }
  try {
    const c = spawn(exe, [`--app=${url}`, `--user-data-dir=${path.join(DATA, "window")}`, "--no-first-run", "--no-default-browser-check", "--disable-background-mode", "--disable-extensions", "--disable-sync", "--window-size=1440,900", "--lang=zh-CN"], { stdio:"ignore", windowsHide:false, detached:!!handoff });
    c.on("error", e => { console.error("[window]", e.message); openBrowser(url); });
    if (handoff) c.unref(); else quitWhenHostGone();
  } catch (e) { console.error("[window]", e.message); openBrowser(url); }
};
const openBrowser = url => {
  const cmd = process.platform === "win32" ? `cmd /c start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, { windowsHide:true }, () => {});
};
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
// 局域网地址：Wi-Fi、有线网卡排前面；VMware、VirtualBox、Hyper-V、VPN、代理软件的虚拟网卡排后面；主持人选过的地址排第一
const VIRT = /vmware|virtualbox|vbox|vethernet|hyper-v|wsl|docker|loopback|tailscale|zerotier|radmin|hamachi|npcap|bluetooth|蓝牙|vpn|wintun|clash|mihomo|sing-?box|v2ray|\btap\b|tap-windows|\btun\b|utun|vnic|virtual|虚拟|bridge|^br-|^veth|awdl|llw|wireguard|host-only|仅主机/i;
const REAL = /wi-?fi|wlan|无线|wireless|ethernet|以太网|^eth\d|^en\d|^wl/i;
function lanList(){
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const i of list || []) {
    if (!(i.family === "IPv4" || i.family === 4) || i.internal || i.address.startsWith("169.254.")) continue;
    const a = i.address, priv = a.startsWith("192.168.") || a.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(a);
    let sc = 0; if (VIRT.test(name)) sc += 100; else if (REAL.test(name)) sc -= 20; if (!priv) sc += 40; if (/^198\.1[89]\./.test(a)) sc += 80; if (/\.1$/.test(a)) sc += 8; if (cfg.lanIp === a) sc -= 1000;
    out.push({ ip:a, name, sc });
  }
  return out.sort((x, y) => x.sc - y.sc);
}
const qrOf = url => { const q = qrcode(0, "M"); q.addData(url); q.make(); return "data:image/svg+xml;base64," + Buffer.from(q.createSvgTag({ cellSize:4, margin:2, scalable:true })).toString("base64"); };
function lan(suffix = "/#play"){
  const list = lanList().map(x => ({ ip:x.ip, name:x.name, url:`http://${x.ip}:${PORT}${suffix}` }));
  return { urls:list.map(x => x.url), qr:list[0] ? qrOf(list[0].url) : "", list:list.map(x => ({ ...x, qr:qrOf(x.url) })) };
}
// 主持人选定的地址：记下来，下次排第一
async function setLan(req, res){
  let b; try { b = JSON.parse(await readBody(req, 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const ip = String(b.ip || ""); if (!lanList().some(x => x.ip === ip)) return json(res, 400, { code:"bad_ip" });
  cfg = { ...cfg, lanIp:ip }; try { fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 }); } catch {}
  json(res, 200, { ok:true });
}
// 放行防火墙：Windows 弹出管理员确认，点「是」后给这个程序加一条入站允许规则（所有网络类型）
const FW = "JBS Workshop";
const fwHas = () => new Promise(r => exec(`netsh advfirewall firewall show rule name="${FW}"`, { windowsHide:true }, e => r(!e)));
async function firewall(req, res){
  if (process.platform !== "win32") return json(res, 200, { win:false });
  if (req.method === "GET") return json(res, 200, { win:true, rule:await fwHas() });
  askFirewall(); json(res, 200, { ok:true });
}
function askFirewall(){
  const exe = process.execPath.replace(/'/g, "''");
  const ps = `Start-Process -FilePath 'netsh.exe' -Verb RunAs -WindowStyle Hidden -ArgumentList 'advfirewall firewall add rule name="${FW}" dir=in action=allow program="${exe}" enable=yes profile=any'`;
  try { const c = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand", Buffer.from(ps, "utf16le").toString("base64")], { windowsHide:true, stdio:"ignore" });
    c.on("error", e => console.error("[firewall]", e.message)); } catch (e) { console.error("[firewall]", e.message); }
}
// 第一次在这台电脑上运行这个程序时：防火墙里没有放行规则，就请 Windows 弹一次确认，点「是」后玩家手机才连得进来
async function autoFirewall(){
  if (process.platform !== "win32" || process.env.JBS_NO_OPEN || cfg.fwFor === process.execPath) return;
  cfg = { ...cfg, fwFor:process.execPath }; try { fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 }); } catch {}
  if (!(await fwHas())) askFirewall();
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
  const boot = { host: true, lan: lan("/p"), gui: IS_GUI, win: process.platform === "win32" };
  const html = homeTpl.replace("<!--BOOT-->", `<script>window.__JBS_BOOT__=${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>`);
  res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(html);
}
function servePlayer(req, res){
  fs.readFile(path.join(PUB, "p.html"), (e, buf) => { if (e) return json(res, 404, { code:"not_found" }); res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(buf); });
}

/* ---------------- 牌桌直播：主持人推送内容、所有人掷骰 ---------------- */
const live = { posts:[], log:[], table:null, seats:{}, answers:{}, requests:[], chats:{}, auction:null, hosts:new Set(), players:new Map(), screens:new Set() };
const reqFor = id => live.requests.filter(r => r.pid === id).map(r => ({ id:r.id, kind:r.kind, ask:r.ask, item:r.item || "" }));
const answersOf = role => Object.fromEntries(Object.entries(live.answers).filter(([, a]) => role && a[role] != null).map(([k, a]) => [k, a[role]]));
const answersFor = (role, id) => live.table?.shared ? answersOf("p:" + id) : answersOf(role);
const sendTo = (res, m) => res.write("data: " + JSON.stringify(m) + "\n\n");
const roleOf = id => Object.keys(live.seats).find(r => live.seats[r].id === id) || "";
const seatsPub = () => Object.fromEntries(Object.entries(live.seats).map(([r, x]) => [r, x.name]));
const seatIds = () => Object.fromEntries(Object.entries(live.seats).map(([r, x]) => [r, x.id]));
const roster = () => [...new Map([...live.players.values()].map(p => [p.id, p.name])).entries()].map(([id, name]) => ({ id, name, role:roleOf(id) }));
const seen = (post, role) => post.to === "all" || (!!role && post.to === role) || (!!live.table?.shared && post.to === live.table.shared);
const tableFor = role => live.table ? { key:live.table.key, title:live.table.title, roles:live.table.roles, dice:live.table.dice, pick:live.table.pick, phase:live.table.phase, cover:live.table.cover, people:roster().map(x => x.name),
  shared:live.table.shared || "", kinds:live.table.kinds || {}, outTitle:live.table.outTitle || "", me:(role || live.table.shared) ? (live.table.stats[role || live.table.shared] || null) : null } : null;
const toHosts = m => { for (const r of live.hosts) sendTo(r, m); };
const toPlayers = fn => { for (const [r, p] of live.players) { const m = fn(roleOf(p.id), p); if (m) sendTo(r, m); } };
const toScreens = m => { for (const r of live.screens) sendTo(r, m); };
const toAll = (m, hostOnly) => { toHosts(m); if (!hostOnly) { toPlayers(() => m); toScreens(m); } };
// 牌桌、座位变了：主持人拿全部，玩家各自只拿自己的数值
const syncTable = () => {
  toHosts({ type:"table", table:live.table, seats:seatsPub(), seatIds:seatIds(), players:roster() });
  toPlayers((role, pl) => { const changed = pl.sent !== role; pl.sent = role;
    return { type:"table", table:tableFor(role), seats:seatsPub(), role, ...(changed ? { posts:live.posts.filter(p => seen(p, role)), mine:answersFor(role, pl.id), pending:reqFor(pl.id) } : {}) }; });
  toScreens({ type:"table", table:tableFor(""), seats:seatsPub(), role:"" });
};
function liveEvents(req, res, url){
  const role = url.searchParams.get("role"), host = role === "host" && isLocal(req);
  res.writeHead(200, { "content-type":"text/event-stream; charset=utf-8", "cache-control":"no-store", connection:"keep-alive", "x-accel-buffering":"no" });
  res.write("retry: 2000\n\n");
  if (host) { live.hosts.add(res); sendTo(res, { type:"init", build:BUILD, posts:live.posts, log:live.log, players:roster(), table:live.table, seats:seatsPub(), answers:live.answers, requests:live.requests, chats:live.chats, seatIds:seatIds(), auction:live.auction }); }
  else if (role === "screen") { live.screens.add(res); sendTo(res, { type:"init", build:BUILD, auction:live.auction, posts:live.posts.filter(p => p.to === "all"), rolls:live.log.filter(e => e.kind === "roll" && !e.hidden).slice(-20), table:tableFor(""), seats:seatsPub(), role:"" }); }
  else {
    const id = String(url.searchParams.get("id") || "").replace(/[^\w-]/g, "").slice(0, 40) || crypto.randomBytes(6).toString("hex");
    const name = String(url.searchParams.get("name") || "").trim().slice(0, 16) || "玩家";
    const seat = roleOf(id); live.players.set(res, { id, name, sent:seat }); if (seat) live.seats[seat].name = name;
    sendTo(res, { type:"init", build:BUILD, posts:live.posts.filter(p => seen(p, seat)), rolls:live.log.filter(e => e.kind === "roll" && !e.hidden).slice(-20), table:tableFor(seat), seats:seatsPub(), role:seat, mine:answersFor(seat, id), pending:reqFor(id), chat:live.chats[id]?.msgs || [], auction:live.auction });
    syncTable();
  }
  const beat = setInterval(() => res.write(": k\n\n"), 20000);
  res.on("close", () => { clearInterval(beat); live.hosts.delete(res); live.screens.delete(res); if (live.players.delete(res)) syncTable(); });
}
const pushLog = e => { e.t = Date.now(); e.id = crypto.randomBytes(4).toString("hex"); live.log.push(e); if (live.log.length > 300) live.log.shift();
  toHosts({ type:"log", entry:e }); if (e.kind === "roll" && !e.hidden) { toPlayers(() => ({ type:"roll", entry:e })); toScreens({ type:"roll", entry:e }); } };
const coc = (r, s) => r === 1 ? "大成功" : (r === 100 || (s < 50 && r >= 96)) ? "大失败" : r <= Math.floor(s / 5) ? "极难成功" : r <= Math.floor(s / 2) ? "困难成功" : r <= s ? "成功" : "失败";
const lastRoll = new Map();
async function roll(req, res){
  const ip = req.socket.remoteAddress || "", now = Date.now();
  if (now - (lastRoll.get(ip) || 0) < 200) return json(res, 429, { code:"slow" }); lastRoll.set(ip, now);
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const m = /^\s*(\d{0,2})d(\d{1,3})\s*([+-]\s*\d{1,3})?\s*$/i.exec(String(b.expr || ""));
  const n = m ? Math.min(Math.max(+(m[1] || 1), 1), 20) : 0, f = m ? +m[2] : 0, mod = m && m[3] ? +m[3].replace(/\s/g, "") : 0;
  if (!m || ![2, 3, 4, 6, 8, 10, 12, 20, 100].includes(f)) return json(res, 400, { code:"bad_dice" });
  const host = isLocal(req) && b.host === true;
  const rolls = Array.from({ length:n }, () => crypto.randomInt(1, f + 1));
  const e = { kind:"roll", who:host ? "主持人" : (String(b.name || "").trim().slice(0, 16) || "玩家"), host, expr:`${n}d${f}${mod ? (mod > 0 ? "+" : "") + mod : ""}`, rolls, total:rolls.reduce((a, c) => a + c, 0) + mod, hidden:host && b.hidden === true };
  const skill = Math.floor(Number(b.skill)); if (n === 1 && f === 100 && !mod && skill >= 1 && skill <= 999) { e.skill = skill; e.level = coc(e.total, skill); }
  pushLog(e); json(res, 200, { ok:true, entry:e });
}
const cleanPost = (b, to) => {
  if (!["image", "text", "answer", "reveal"].includes(b?.kind)) return null;
  const src = typeof b.src === "string" && /^\/_blob\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(b.src) ? b.src : "";
  const ask = b.ask && typeof b.ask.id === "string" && Array.isArray(b.ask.options) && b.ask.options.length
    ? { id:b.ask.id.slice(0, 80), mode:b.ask.mode === "vote" ? "vote" : "each", options:b.ask.options.slice(0, 8).map(x => String(x).slice(0, 60)) } : null;
  return { id:crypto.randomBytes(5).toString("hex"), kind:b.kind, src, text:String(b.text || "").slice(0, 20000), title:String(b.title || "").slice(0, 100), n:Math.floor(Number(b.n)) || 0, to, t:Date.now(), ...(ask ? { ask } : {}) };
};
const addPost = post => {
  live.posts.push(post); if (live.posts.length > 400) live.posts.shift();
  toHosts({ type:"post", post }); toPlayers(role => seen(post, role) ? { type:"post", post } : null); if (post.to === "all") toScreens({ type:"post", post });
};
async function postEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 512 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const roles = (live.table?.roles || []).map(r => r.name);
  const to = roles.includes(b.to) ? b.to : "all";
  const post = cleanPost(b, to); if (!post) return json(res, 400, { code:"bad_post" });
  addPost(post);
  if (b.log && typeof b.log.text === "string") pushLog({ kind:"note", who:"主持人", text:b.log.text.slice(0, 200) });
  json(res, 200, { ok:true, id:post.id });
}
async function retract(req, res){
  let b; try { b = JSON.parse(await readBody(req, 64 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const ids = b.all === true ? live.posts.map(p => p.id) : (Array.isArray(b.ids) ? b.ids.map(String) : []);
  live.posts = live.posts.filter(p => !ids.includes(p.id));
  toAll({ type:"retract", ids }); json(res, 200, { ok:true });
}
// 旧接口：当作发给全体
async function stage(req, res){
  let b; try { b = JSON.parse(await readBody(req, 512 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  if (b.stage) { const post = cleanPost(b.stage, "all"); if (post) addPost(post); }
  json(res, 200, { ok:true });
}
const str = (v, n) => String(v ?? "").slice(0, n);
async function tableEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 512 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const key = str(b.key, 80), roles = (Array.isArray(b.roles) ? b.roles : []).slice(0, 12).map(r => ({ name:str(r?.name, 16).trim(), tag:str(r?.tag, 20), intro:str(r?.intro, 400), brief:str(r?.brief, 80), detail:str(r?.detail, 1500) })).filter(r => r.name);
  const c = b.cover && typeof b.cover === "object" ? b.cover : {}, cover = { title:str(c.title, 80), subtitle:str(c.subtitle, 200), players:str(c.players, 60), duration:str(c.duration, 40), genre:str(c.genre, 40), intro:str(c.intro, 2000) };
  const phase = ["lobby", "intro", "pick", "play"].includes(b.phase) ? b.phase : "play";
  const stats = {};
  for (const r of roles) { const x = b.stats?.[r.name]; if (!x || typeof x !== "object") continue;
    stats[r.name] = { rank:str(x.rank, 20), dead:!!x.dead, out:!!x.out,
      status:(Array.isArray(x.status) ? x.status : []).slice(0, 12).map(v => ({ name:str(v?.name, 30), kind:str(v?.kind, 12), left:Math.round(+v?.left) || 0, text:str(v?.text, 12) })),
      ...(x.fx && typeof x.fx === "object" ? { fx:{ k:str(x.fx.k, 8), t:Math.round(+x.fx.t) || 0, text:str(x.fx.text, 80) } } : {}), stats:(Array.isArray(x.stats) ? x.stats : []).slice(0, 8).map(v => ({ name:str(v?.name, 16), value:Number(v?.value) || 0 })),
      ...(x.silver != null ? { silver:str(x.silver, 40) } : {}), ...(Number.isFinite(+x.silverN) && x.silverN !== null && x.silverN !== "" ? { silverN:Math.round(+x.silverN) } : {}),
      ...(Array.isArray(x.items) ? { items:x.items.slice(0, 40).map(v => str(v, 30)) } : {}),
      ...(x.itemUse && typeof x.itemUse === "object" ? { itemUse:Object.fromEntries(Object.entries(x.itemUse).slice(0, 40).map(([k, v]) => [str(k, 30), (Array.isArray(v) ? v : []).slice(0, 8).map(o => ({ i:Math.round(+o?.i) || 0, for:str(o?.for, 30), on:str(o?.on, 24) }))])) } : {}),
      ...(x.itemInfo && typeof x.itemInfo === "object" ? { itemInfo:Object.fromEntries(Object.entries(x.itemInfo).slice(0, 40).map(([k, v]) => [str(k, 30), str(v, 600)])) } : {}) }; }
  if (!live.table || live.table.key !== key) { live.posts = []; live.seats = {}; live.answers = {}; live.requests = []; live.chats = {}; live.auction = null; toAll({ type:"reset" }); }
  for (const r of Object.keys(live.seats)) if (!roles.some(x => x.name === r)) delete live.seats[r];
  const shared = roles.some(r => r.name === b.shared) ? b.shared : "";
  const kinds = b.kinds && typeof b.kinds === "object" ? Object.fromEntries(Object.entries(b.kinds).slice(0, 300).map(([k, v]) => [str(k, 30), { kind:str(v?.kind, 8), desc:str(v?.desc, 300) }])) : {};
  live.table = { key, title:str(b.title, 80), roles, dice:!!b.dice, pick:Number(b.pick) || 0, phase, cover, stats, shared, kinds, outTitle:str(b.outTitle, 12) };
  syncTable(); json(res, 200, { ok:true });
}
async function answer(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40), sh = live.table?.shared || "", seat = roleOf(pid);
  if (!seat && !(sh && [...live.players.values()].some(x => x.id === pid))) return json(res, 403, { code:"no_role" });
  const role = seat || sh, key = sh ? "p:" + pid : role;
  const askId = String(b.ask || ""), post = live.posts.find(x => x.ask?.id === askId && seen(x, role)); if (!post) return json(res, 404, { code:"no_question" });
  if (live.table?.stats?.[role]?.dead && !askId.startsWith("revive:")) return json(res, 409, { code:"dead" });
  const choice = Math.floor(Number(b.choice)); if (!(choice >= 0 && choice < post.ask.options.length)) return json(res, 400, { code:"bad_choice" });
  const a = live.answers[askId] ||= {}; if (a[key] != null) return json(res, 409, { code:"answered", choice:a[key] });
  a[key] = choice;
  toHosts({ type:"answers", ask:askId, answers:a });
  toPlayers((r, pl) => (sh ? pl.id === pid : r === role) ? { type:"myanswer", ask:askId, choice } : null);
  json(res, 200, { ok:true, choice });
}
async function request(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = str(b.id, 40).replace(/[^\w-]/g, ""), role = roleOf(pid); if (!role) return json(res, 403, { code:"no_role" });
  const kind = ["seat", "answer", "item"].includes(b.kind) ? b.kind : ""; if (!kind) return json(res, 400, { code:"bad_kind" });
  let item = "", eff = -1, target = "";
  if (kind === "item") { if (live.table?.stats?.[role]?.dead) return json(res, 409, { code:"dead" }); item = str(b.item, 30); if (!(live.table?.stats?.[role]?.items || []).includes(item)) return json(res, 400, { code:"no_item" });
    eff = Number.isInteger(+b.eff) ? Math.max(-1, +b.eff) : -1; target = str(b.target, 16); if (target && !(live.table?.roles || []).some(r => r.name === target)) return json(res, 400, { code:"bad_target" }); }
  const ask = kind === "answer" ? str(b.ask, 80) : "";
  if (kind === "answer" && live.answers[ask]?.[role] == null) return json(res, 400, { code:"not_answered" });
  if (live.requests.some(r => r.pid === pid && r.kind === kind && r.ask === ask && (r.item || "") === item)) return json(res, 200, { ok:true, dup:true });
  const label = kind === "answer" ? (live.posts.find(x => x.ask?.id === ask)?.title || "这道题") : "角色";
  live.requests.push({ id:crypto.randomBytes(4).toString("hex"), kind, ask, role, pid, name:live.seats[role]?.name || "玩家", label:kind === "item" ? item : label, item, eff, target, t:Date.now() });
  toHosts({ type:"requests", requests:live.requests }); json(res, 200, { ok:true });
}
async function resolveReq(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const r = live.requests.find(x => x.id === String(b.rid || "")); if (!r) return json(res, 404, { code:"no_request" });
  live.requests = live.requests.filter(x => x !== r);
  if (b.ok) {
    if (r.kind === "seat") { if (live.seats[r.role]?.id === r.pid) delete live.seats[r.role]; syncTable(); }
    else { const a = live.answers[r.ask]; if (a) delete a[r.role]; toHosts({ type:"answers", ask:r.ask, answers:a || {} }); toPlayers(role => role === r.role ? { type:"myanswer", ask:r.ask, choice:null } : null); }
  }
  toHosts({ type:"requests", requests:live.requests });
  toPlayers((role, pl) => pl.id === r.pid ? { type:"reqres", kind:r.kind, ask:r.ask, item:r.item || "", ok:!!b.ok } : null);
  json(res, 200, { ok:true });
}
const chatName = id => [...live.players.values()].find(x => x.id === id)?.name || Object.values(live.seats).find(x => x.id === id)?.name || live.chats[id]?.name || "玩家";
function chatPush(pid, from, text) {
  const c = live.chats[pid] ||= { name:"", msgs:[] }; c.name = chatName(pid);
  const msg = { id:crypto.randomBytes(4).toString("hex"), from, text, t:Date.now() }; c.msgs.push(msg); if (c.msgs.length > 200) c.msgs.shift();
  toHosts({ type:"chat", pid, name:c.name, role:roleOf(pid), msg });
  for (const [r, pl] of live.players) if (pl.id === pid) sendTo(r, { type:"chat", msg });
  return msg;
}
const chatAt = new Map();
async function chatPlayer(req, res){
  let b; try { b = JSON.parse(await readBody(req, 8192)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = str(b.id, 40).replace(/[^\w-]/g, ""), text = str(b.text, 500).trim();
  if (!pid || !text) return json(res, 400, { code:"empty" });
  if (![...live.players.values()].some(x => x.id === pid)) return json(res, 403, { code:"not_joined" });
  if (Date.now() - (chatAt.get(pid) || 0) < 300) return json(res, 429, { code:"slow" }); chatAt.set(pid, Date.now());
  json(res, 200, { ok:true, msg:chatPush(pid, "player", text) });
}
async function chatHost(req, res){
  let b; try { b = JSON.parse(await readBody(req, 8192)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = str(b.to, 40).replace(/[^\w-]/g, ""), text = str(b.text, 1000).trim();
  if (!pid || !text) return json(res, 400, { code:"empty" });
  json(res, 200, { ok:true, msg:chatPush(pid, "host", text) });
}
/* 拍卖：主持人开拍一件拍品，玩家在手机上出价（钱不够出不了），主持人落槌或流拍 */
async function auctionEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 16384)); } catch { return json(res, 400, { code:"bad_json" }); }
  if (b.action === "open") { const l = b.lot || {};
    live.auction = { id:crypto.randomBytes(4).toString("hex"), status:"open", bids:[], t:Date.now(),
      lot:{ key:str(l.key, 80), name:str(l.name, 60), grade:str(l.grade, 8), price:Math.max(0, Math.round(+l.price || 0)), step:Math.max(1, Math.round(+l.step || 1)), unit:str(l.unit, 4) || "两",
        intro:Array.isArray(l.intro) ? l.intro.slice(0, 8).map(x => ({ k:str(x?.k, 20), v:str(x?.v, 400) })) : [] } }; }
  else if (b.action === "close" && live.auction) { const top = live.auction.bids[live.auction.bids.length - 1] || null, sold = !!b.sold && !!top;
    live.auction.status = sold ? "sold" : "unsold"; live.auction.winner = sold ? top : null; }
  else if (b.action === "clear") live.auction = null;
  toAll({ type:"auction", auction:live.auction }); json(res, 200, { ok:true, auction:live.auction });
}
const bidAt = new Map();
async function bidEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = str(b.id, 40).replace(/[^\w-]/g, ""), role = roleOf(pid); if (!role) return json(res, 403, { code:"no_role" });
  const a = live.auction; if (!a || a.status !== "open") return json(res, 409, { code:"closed" });
  if (live.table?.stats?.[role]?.dead) return json(res, 409, { code:"dead" });
  const top = a.bids[a.bids.length - 1], min = top ? top.amount + a.lot.step : a.lot.price, amount = Math.round(+b.amount);
  if (top && top.role === role) return json(res, 409, { code:"top" });
  if (!Number.isFinite(amount) || amount < min) return json(res, 400, { code:"low", min });
  const bal = live.table?.stats?.[role]?.silverN; if (typeof bal === "number" && amount > bal) return json(res, 400, { code:"poor", bal });
  if (Date.now() - (bidAt.get(pid) || 0) < 250) return json(res, 429, { code:"slow" }); bidAt.set(pid, Date.now());
  a.bids.push({ role, name:live.seats[role]?.name || "玩家", amount, t:Date.now() }); if (a.bids.length > 100) a.bids.shift();
  toAll({ type:"auction", auction:a }); json(res, 200, { ok:true });
}
async function clearAnswers(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const askId = String(b.ask || ""); delete live.answers[askId];
  toHosts({ type:"answers", ask:askId, answers:{} }); toPlayers(() => ({ type:"myanswer", ask:askId, choice:null })); json(res, 200, { ok:true });
}
async function seat(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const role = str(b.role, 16);
  if (isLocal(req) && b.host === true) { if (b.release) delete live.seats[role]; syncTable(); return json(res, 200, { ok:true }); }
  const id = str(b.id, 40).replace(/[^\w-]/g, ""), name = str(b.name, 16).trim() || "玩家";
  if (!id) return json(res, 400, { code:"bad_id" });
  const cur = roleOf(id);
  if (!role) return json(res, 403, { code:"locked", role:cur });
  if (cur && cur !== role) return json(res, 409, { code:"locked", role:cur });
  if (!live.table?.roles.some(r => r.name === role)) return json(res, 400, { code:"no_role" });
  if (live.seats[role] && live.seats[role].id !== id) return json(res, 409, { code:"taken", by:live.seats[role].name });
  for (const r of Object.keys(live.seats)) if (live.seats[r].id === id) delete live.seats[r];
  live.seats[role] = { id, name }; syncTable(); json(res, 200, { ok:true });
}

/* ---------------- 剧本库与网址抓取（只有主持人） ---------------- */
const LIB_F = path.join(DATA, "library.json");
async function library(req, res){
  if (req.method === "GET") return json(res, 200, { items:readJSON(LIB_F, []) });
  if (req.method !== "PUT") return json(res, 405, { code:"method" });
  let buf; try { buf = await readBody(req, 50 * 1024 * 1024); if (!Array.isArray(JSON.parse(buf))) throw 0; } catch { return json(res, 400, { code:"bad_json" }); }
  fs.writeFile(LIB_F + ".tmp", buf, e => { if (e) return json(res, 500, { code:"write" }); fs.rename(LIB_F + ".tmp", LIB_F, e2 => json(res, e2 ? 500 : 200, { ok:!e2 })); });
}
const ENT = { amp:"&", lt:"<", gt:">", quot:'"', apos:"'", nbsp:" ", middot:"·", hellip:"…", mdash:"—", ldquo:"“", rdquo:"”", lsquo:"‘", rsquo:"’" };
const unent = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => { if (e[0] !== "#") return ENT[e.toLowerCase()] ?? m; try { return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)); } catch { return m; } });
const decodeHtml = (buf, type) => {
  let cs = (/charset=["']?([\w-]+)/i.exec(type) || [])[1] || (/<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.subarray(0, 4096).toString("latin1")) || [])[1] || "utf-8";
  cs = cs.toLowerCase(); if (cs === "gb2312") cs = "gbk";
  try { return new TextDecoder(cs).decode(buf); } catch { return buf.toString("utf8"); }
};
const sniff = b => b[0] === 0xff && b[1] === 0xd8 ? ".jpg" : b[0] === 0x89 && b[1] === 0x50 ? ".png" : b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" ? ".webp" : b.subarray(0, 3).toString() === "GIF" ? ".gif" : null;
const saveImg = buf => new Promise(ok => { const ext = sniff(buf); if (!ext) return ok(null); const id = crypto.randomBytes(12).toString("hex") + ext; fs.writeFile(path.join(BLOBS, id), buf, e => ok(e ? null : id)); });
async function grab(url, ref, limit, accept){
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
  try {
    const r = await fetch(url, { signal:ac.signal, redirect:"follow", headers:{ "user-agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36", accept, "accept-language":"zh-CN,zh;q=0.9", ...(ref ? { referer:ref } : {}) } });
    if (!r.ok) throw Object.assign(new Error("http " + r.status), { code:"http_" + r.status });
    if ((+r.headers.get("content-length") || 0) > limit) throw Object.assign(new Error("too large"), { code:"too_large" });
    const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > limit) throw Object.assign(new Error("too large"), { code:"too_large" });
    return { buf, type:(r.headers.get("content-type") || "").toLowerCase(), url:r.url || url };
  } finally { clearTimeout(t); }
}
async function fetchPage(req, res){
  let b; try { b = JSON.parse(await readBody(req, 8192)); } catch { return json(res, 400, { code:"bad_json" }); }
  let u; try { u = new URL(String(b.url || "").trim()); if (!/^https?:$/.test(u.protocol)) throw 0; } catch { return json(res, 400, { code:"bad_url" }); }
  let page; try { page = await grab(u.href, "", 8 * 1024 * 1024, "text/html,application/xhtml+xml,*/*;q=0.8"); } catch (e) { console.error("[fetch]", u.href, e.message); return json(res, 502, { code:e.code || "fetch" }); }
  if (page.type.startsWith("image/")) { const id = await saveImg(page.buf); return json(res, 200, { title:decodeURIComponent(u.pathname.split("/").pop() || u.hostname).slice(0, 80), text:"", images:id ? ["/_blob/" + id] : [], url:u.href }); }
  const html = decodeHtml(page.buf, page.type), base = page.url;
  const meta = p => (new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']+)`, "i").exec(html) || [])[1];
  const title = unent(meta("og:title") || (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || "").replace(/\s+/g, " ").trim().slice(0, 80) || u.hostname;
  const body = html.replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const imgs = [], seen = new Set(), add = s => { if (!s || s.startsWith("data:")) return; let a; try { a = new URL(unent(s.trim()), base).href; } catch { return; } if (/\.svg(\?|#|$)/i.test(a) || seen.has(a)) return; seen.add(a); imgs.push(a); };
  add(meta("og:image"));
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) { if (imgs.length >= 40) break; const tag = m[0]; add((/\sdata-(?:src|original|lazy-src|actualsrc)=["']([^"']+)/i.exec(tag) || /\ssrc=["']([^"']+)/i.exec(tag) || [])[1]); }
  const text = unent(body.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre|dd|dt)>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t\u00a0\u3000]+/g, " ").split("\n").map(s => s.trim()).filter(Boolean).join("\n").slice(0, 200000);
  const got = []; let i = 0;
  await Promise.all(Array.from({ length:4 }, async () => { while (i < imgs.length) { const k = i++; try { const g = await grab(imgs[k], base, 15 * 1024 * 1024, "image/avif,image/webp,image/*,*/*;q=0.8"); if (g.buf.length >= 6000) { const id = await saveImg(g.buf); if (id) got.push({ k, id }); } } catch {} } }));
  got.sort((a, c) => a.k - c.k);
  json(res, 200, { title, text, images:got.map(x => "/_blob/" + x.id), url:u.href });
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
    if (p === "/p") return servePlayer(req, res);
    if (p === "/api/ping") return json(res, 200, { app:"jbs-workshop", build:BUILD });
    if (p === "/api/live") return liveEvents(req, res, url);
    if (p === "/api/roll" && req.method === "POST") return roll(req, res);
    if (p === "/api/seat" && req.method === "POST") return seat(req, res);
    if (p === "/api/answer" && req.method === "POST") return answer(req, res);
    if (p === "/api/request" && req.method === "POST") return request(req, res);
    if (p === "/api/chat" && req.method === "POST") return chatPlayer(req, res);
    if (p === "/api/bid" && req.method === "POST") return bidEp(req, res);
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
      if (p === "/api/stage" && req.method === "POST") return stage(req, res);
      if (p === "/api/post" && req.method === "POST") return postEp(req, res);
      if (p === "/api/retract" && req.method === "POST") return retract(req, res);
      if (p === "/api/table" && req.method === "POST") return tableEp(req, res);
      if (p === "/api/answers/clear" && req.method === "POST") return clearAnswers(req, res);
      if (p === "/api/chat/host" && req.method === "POST") return chatHost(req, res);
      if (p === "/api/auction" && req.method === "POST") return auctionEp(req, res);
      if (p === "/api/request/resolve" && req.method === "POST") return resolveReq(req, res);
      if (p === "/api/note" && req.method === "POST") { let b; try { b = JSON.parse(await readBody(req, 8192)); } catch { return json(res, 400, { code:"bad_json" }); } pushLog({ kind:"note", who:"主持人", text:String(b.text || "").slice(0, 300) }); return json(res, 200, { ok:true }); }
      if (p === "/api/library") return library(req, res);
      if (p === "/api/fetch" && req.method === "POST") return fetchPage(req, res);
      if (p === "/api/lan" && req.method === "POST") return setLan(req, res);
      if (p === "/api/firewall") return firewall(req, res);
      if (p === "/api/quit" && req.method === "POST") { json(res, 200, { ok:true }); setTimeout(() => process.exit(0), 300); return; }
      return json(res, 404, { code:"not_found" });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { code:"method" });
    serveStatic(req, res, p);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { code:"server" }); else res.end(); }
});
server.requestTimeout = 0; // 长剧本整理可能持续十几分钟

let tries = 0; const replaced = new Set();
server.on("error", async e => {
  if (e.code === "EADDRINUSE" && tries++ < 10) {
    // 已经开着一个工坊：直接打开它，不再起第二个
    let info = null; try { const r = await fetch(`http://127.0.0.1:${PORT}/api/ping`, { signal:AbortSignal.timeout(1500) }); info = await r.json(); } catch {}
    if (info?.app === "jbs-workshop") {
      if (info.build === BUILD) { if (!process.env.JBS_NO_OPEN) openApp(`http://localhost:${PORT}/`, true); setTimeout(() => process.exit(0), 1500); return; }
      if (!replaced.has(PORT)) { replaced.add(PORT); console.log("关闭旧版本工坊", info.build || "(旧)", "端口", PORT);
        try { await fetch(`http://127.0.0.1:${PORT}/api/quit`, { method:"POST", headers:{ "content-type":"application/json" }, body:"{}", signal:AbortSignal.timeout(2000) }); } catch {}
        for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 150)); try { await fetch(`http://127.0.0.1:${PORT}/api/ping`, { signal:AbortSignal.timeout(400) }); } catch { break; } }
        setTimeout(() => server.listen(PORT, "0.0.0.0"), 200); return; }
    }
    PORT++; setTimeout(() => server.listen(PORT, "0.0.0.0"), 50); return;
  }
  console.error("启动失败：", e.message); process.exitCode = 1;
});
server.on("listening", () => {
  const local = `http://localhost:${PORT}/`, l = lan();
  console.log("\n  剧本杀工坊已启动\n");
  console.log("  主持人（这台电脑）：" + local);
  l.urls.forEach(u => console.log("  玩家（同一 Wi-Fi）：" + u));
  console.log("\n  数据保存在：" + DATA);
  console.log("  关闭这个窗口即可退出。\n");
  if (!process.env.JBS_NO_OPEN) openApp(local);
  setTimeout(autoFirewall, 2500);
});
server.listen(PORT, "0.0.0.0");
