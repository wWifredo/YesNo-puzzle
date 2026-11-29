// 剧本杀工坊 · 本地服务器
// 运行：node server.js   （或双击打包好的 exe）
// 主持人在这台电脑上打开 http://localhost:端口 ；玩家在同一 Wi-Fi 下用手机打开局域网地址。
// 只有本机（主持人）的请求能改动牌桌；剧本包由 Claude 另外整理好，拖进来就能开桌。
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { exec, spawn } = require("child_process");
const qrcode = require("qrcode-generator");

const PUB = path.join(__dirname, "public");
const BUILD = (() => { try { const h = require("crypto").createHash("sha1"); for (const f of [__filename, path.join(PUB, "home.html"), path.join(PUB, "p.html"), path.join(PUB, "start.html"), path.join(PUB, "install.html"), path.join(PUB, "assets/flowmap.js"), path.join(PUB, "assets/sbx.js"), path.join(PUB, "assets/sbxp.js"), path.join(PUB, "assets/sbmap.js")]) h.update(fs.readFileSync(f)); const wv = path.join(PUB, "win/JbsWindow.exe"); if (fs.existsSync(wv)) h.update(fs.readFileSync(wv)); return h.digest("hex").slice(0, 12); } catch { return "dev"; } })();
const DATA = process.env.JBS_DATA || path.join(os.homedir(), ".jubensha-workshop");
const BLOBS = path.join(DATA, "blobs");
fs.mkdirSync(BLOBS, { recursive: true });
const CFG_F = path.join(DATA, "config.json");
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
// 打包成 Windows exe 时没有黑窗口：日志写进数据目录
const IS_GUI = !!process.pkg && process.platform === "win32";
if (IS_GUI) {
  const LOG_F = path.join(DATA, "workshop.log");
  const w = (...a) => { try { fs.appendFileSync(LOG_F, new Date().toISOString() + " " + a.map(x => typeof x === "string" ? x : (x && x.stack) || JSON.stringify(x)).join(" ") + "\n"); } catch {} };
  console.log = console.info = console.warn = console.error = w;
  process.on("uncaughtException", e => w("[uncaught]", e));
}
// ---------- Windows 安装：双击下载的 exe 弹出安装窗口（选安装位置、快捷方式），装好后从桌面打开 ----------
// 双击新版本 → 弹出「更新」；双击旧版本或同版本 → 直接打开装好的那个。可以在「设置 → 应用」里卸载。
const LOCAL = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
const DEF_DIR = path.join(LOCAL, "剧本杀工坊"), PTR = path.join(DEF_DIR, "install.json"), EXE_NAME = "剧本杀工坊.exe";
const UNINST = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\JBSWorkshop";
const BUILD_TIME = readJSON(path.join(PUB, "build.json"), {}).time || "";
let installedNote = process.env.JBS_INSTALLED || "", MODE = "app", installHow = "";
const installDir = () => { const d = readJSON(PTR, {}).dir; if (d && fs.existsSync(path.join(d, EXE_NAME))) return d; return fs.existsSync(path.join(DEF_DIR, EXE_NAME)) ? DEF_DIR : ""; };
const verOf = dir => readJSON(path.join(dir, "version.json"), {}).time || "";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const psq = s => "'" + String(s).replace(/'/g, "''") + "'";
// 跑一段 PowerShell，拿回它打印的文字（UTF-8）
function psOut(script, ms = 120000) { return new Promise(ok => { let out = "";
  const c = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-EncodedCommand", Buffer.from("[Console]::OutputEncoding = [System.Text.Encoding]::UTF8\n" + script, "utf16le").toString("base64")], { windowsHide:true, stdio:["ignore", "pipe", "ignore"] });
  c.stdout.on("data", d => { out += d.toString("utf8"); });
  const t = setTimeout(() => { try { c.kill(); } catch {} ok(out); }, ms); c.on("exit", () => { clearTimeout(t); ok(out); }); c.on("error", () => { clearTimeout(t); ok(out); }); }); }
const lnkPaths = `@([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))`;
const makeShortcuts = (dir, desktop, menu) => psOut(`$ws = New-Object -ComObject WScript.Shell
$want = @(); if (${desktop ? "$true" : "$false"}) { $want += [Environment]::GetFolderPath('Desktop') }; if (${menu ? "$true" : "$false"}) { $want += [Environment]::GetFolderPath('Programs') }
foreach ($d in $want) { if (-not $d) { continue }
  $s = $ws.CreateShortcut((Join-Path $d '剧本杀工坊.lnk'))
  $s.TargetPath = ${psq(path.join(dir, EXE_NAME))}; $s.WorkingDirectory = ${psq(dir)}; $s.IconLocation = ${psq(path.join(dir, "icon.ico") + ",0")}; $s.Description = '剧本杀工坊'
  $s.Save() }
Write-Output 'ok'`, 30000);
const registerUninstall = dir => psOut(`$k = ${psq(UNINST)}
New-Item -Path $k -Force | Out-Null
Set-ItemProperty -Path $k -Name DisplayName -Value '剧本杀工坊'
Set-ItemProperty -Path $k -Name DisplayVersion -Value ${psq(BUILD_TIME.slice(0, 16).replace("T", " "))}
Set-ItemProperty -Path $k -Name Publisher -Value '剧本杀工坊'
Set-ItemProperty -Path $k -Name DisplayIcon -Value ${psq(path.join(dir, "icon.ico"))}
Set-ItemProperty -Path $k -Name InstallLocation -Value ${psq(dir)}
Set-ItemProperty -Path $k -Name UninstallString -Value ${psq('"' + path.join(dir, EXE_NAME) + '" --uninstall')}
New-ItemProperty -Path $k -Name NoModify -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $k -Name NoRepair -Value 1 -PropertyType DWord -Force | Out-Null
Write-Output 'ok'`, 30000);
async function quitRunning() { for (let port = 8848; port < 8860; port++) { try {
  const j = await (await fetch(`http://127.0.0.1:${port}/api/ping`, { signal:AbortSignal.timeout(400) })).json(); if (j?.app !== "jbs-workshop") continue;
  await fetch(`http://127.0.0.1:${port}/api/quit`, { method:"POST", headers:{ "content-type":"application/json" }, body:"{}", signal:AbortSignal.timeout(1500) }).catch(() => {});
  for (let i = 0; i < 30; i++) { await sleep(150); try { await fetch(`http://127.0.0.1:${port}/api/ping`, { signal:AbortSignal.timeout(300) }); } catch { break; } } } catch {} } }
// 开始时决定：正常运行 / 打开装好的那个 / 弹出安装窗口 / 卸载
async function launcher() {
  if (!process.pkg || process.platform !== "win32" || process.env.JBS_NO_INSTALL) return "app";
  if (process.argv.includes("--uninstall")) { await uninstall(); return "exit"; }
  const dir = installDir();
  if (dir && path.resolve(dir, EXE_NAME).toLowerCase() === path.resolve(process.execPath).toLowerCase()) return "app";
  if (BUILD_TIME && verOf(path.dirname(process.execPath)) === BUILD_TIME) return "app";
  if (dir && BUILD_TIME && verOf(dir) >= BUILD_TIME) { spawn(path.join(dir, EXE_NAME), [], { detached:true, stdio:"ignore", cwd:dir }).unref(); return "exit"; }
  return "install";
}
async function doInstall(dir, desktop, menu) {
  const exe = path.join(dir, EXE_NAME), existed = !!installDir();
  try { fs.mkdirSync(dir, { recursive:true }); } catch (e) { return { ok:false, code:["EPERM", "EACCES"].includes(e.code) ? "perm" : "mkdir" }; }
  let done = false, perm = false;
  for (let i = 0; i < 12 && !done; i++) {
    try { fs.copyFileSync(process.execPath, exe + ".new"); fs.renameSync(exe + ".new", exe); done = true; }
    catch (e) { if (["EPERM", "EACCES"].includes(e.code) && !fs.existsSync(exe)) { perm = true; break; } if (i === 1) await quitRunning(); await sleep(400); } }
  if (!done) return { ok:false, code:perm ? "perm" : "copy" };
  try { fs.writeFileSync(path.join(dir, "icon.ico"), fs.readFileSync(path.join(PUB, "icon.ico"))); } catch {}
  fs.writeFileSync(path.join(dir, "version.json"), JSON.stringify({ time:BUILD_TIME, build:BUILD }));
  try { fs.mkdirSync(DEF_DIR, { recursive:true }); fs.writeFileSync(PTR, JSON.stringify({ dir, desktop:!!desktop, menu:!!menu })); } catch {}
  await makeShortcuts(dir, desktop, menu); await registerUninstall(dir);
  installHow = existed ? "update" : "new"; return { ok:true, how:installHow, dir };
}
async function uninstall() {
  const yes = (await psOut(`Add-Type -AssemblyName PresentationFramework
[System.Windows.MessageBox]::Show('确定卸载剧本杀工坊吗？剧本库和存档会保留。', '卸载剧本杀工坊', 'YesNo', 'Question')`)).includes("Yes");
  if (!yes) return; await quitRunning();
  const dir = path.dirname(process.execPath);
  await psOut(`foreach ($d in ${lnkPaths}) { if ($d) { Remove-Item -LiteralPath (Join-Path $d '剧本杀工坊.lnk') -Force -ErrorAction SilentlyContinue } }
Remove-Item -Path ${psq(UNINST)} -Recurse -Force -ErrorAction SilentlyContinue
Write-Output 'ok'`, 30000);
  try { fs.unlinkSync(PTR); } catch {}
  // 只删自己装的三个文件，文件夹空了才删（不会删别的东西）
  const files = [EXE_NAME, "icon.ico", "version.json"].map(f => `"${path.join(dir, f)}"`).join(" ");
  spawn("cmd.exe", ["/c", `ping 127.0.0.1 -n 3 >nul & del /f /q ${files} & rmdir "${dir}"`], { detached:true, stdio:"ignore", windowsHide:true }).unref();
  await psOut(`Add-Type -AssemblyName PresentationFramework
[System.Windows.MessageBox]::Show('剧本杀工坊已卸载。', '卸载剧本杀工坊') | Out-Null`);
}
async function installEp(req, res, p) {
  if (!isLocal(req)) return json(res, 403, { code:"local_only" });
  let b = {}; if (req.method === "POST") { try { b = JSON.parse(await readBody(req, 8192) || "{}"); } catch { return json(res, 400, { code:"bad_json" }); } }
  if (p === "/api/install/info") { const dir = installDir(); return json(res, 200, { desktop:true, menu:true, ...readJSON(PTR, {}), dir:dir || DEF_DIR, update:!!dir, have:dir ? verOf(dir) : "", ver:BUILD_TIME }); }
  if (p === "/api/install/browse") {
    const out = (await psOut(`Add-Type -AssemblyName System.Windows.Forms
$f = New-Object System.Windows.Forms.Form; $f.TopMost = $true; $f.ShowInTaskbar = $false; $f.Opacity = 0; $f.Show(); $f.Activate()
$d = New-Object System.Windows.Forms.FolderBrowserDialog
$d.Description = '选择安装位置'; $d.ShowNewFolderButton = $true; $d.SelectedPath = ${psq(String(b.dir || DEF_DIR))}
if ($d.ShowDialog($f) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }
$f.Close()`)).trim().split(/\r?\n/).pop() || "";
    if (!out) return json(res, 200, { cancel:true });
    return json(res, 200, { dir:path.basename(out) === "剧本杀工坊" ? out : path.join(out, "剧本杀工坊") });
  }
  if (p === "/api/install/run") { const dir = String(b.dir || ""); if (!path.isAbsolute(dir) || dir.length < 4) return json(res, 400, { code:"bad_dir" }); return json(res, 200, await doInstall(path.normalize(dir), b.desktop !== false, b.menu !== false)); }
  if (p === "/api/install/open") { const dir = installDir(); if (!dir) return json(res, 404, { code:"not_installed" });
    spawn(path.join(dir, EXE_NAME), [], { detached:true, stdio:"ignore", cwd:dir, env:{ ...process.env, JBS_INSTALLED:installHow || "new" } }).unref(); json(res, 200, { ok:true }); setTimeout(() => process.exit(0), 1200); return; }
  json(res, 404, { code:"not_found" });
}
// ---------- 主持人登录：开始页输入代码，记在这台电脑上 ----------
const HOST_CODE = () => String(cfg.hostCode || "1250621975");
const cookieOf = req => Object.fromEntries(String(req.headers.cookie || "").split(";").map(x => x.trim().split("=")).filter(x => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
const isHost = req => isLocal(req) && !!cfg.hostToken && cookieOf(req).jbs_host === cfg.hostToken;
let loginFails = [];
async function hostLogin(req, res){
  if (!isLocal(req)) return json(res, 403, { code:"local_only" });
  loginFails = loginFails.filter(t => Date.now() - t < 60000); if (loginFails.length >= 8) return json(res, 429, { code:"slow" });
  let b; try { b = JSON.parse(await readBody(req, 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  if (String(b.code || "").trim() !== HOST_CODE()) { loginFails.push(Date.now()); return json(res, 401, { code:"wrong" }); }
  if (!cfg.hostToken) { cfg = { ...cfg, hostToken:crypto.randomBytes(18).toString("hex") }; try { fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 }); } catch {} }
  res.writeHead(200, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store", "set-cookie":`jbs_host=${cfg.hostToken}; Path=/; Max-Age=31536000; SameSite=Strict; HttpOnly` }); res.end(JSON.stringify({ ok:true }));
}
function servePage(file, boot){ return (req, res) => { fs.readFile(path.join(PUB, file), "utf8", (e, html) => { if (e) return json(res, 404, { code:"not_found" });
  res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(html.replace("<!--BOOT-->", `<script>window.__JBS_BOOT__=${JSON.stringify(boot(req)).replace(/</g, "\\u003c")}</script>`)); }); }; }
const serveStart = servePage("start.html", req => ({ ver:BUILD_TIME, host:isHost(req), gui:IS_GUI }));
const serveInstall = servePage("install.html", () => ({ ver:BUILD_TIME }));
// 应用窗口：Windows 优先使用独立原生 WebView2 客户端容器（无浏览器外壳/手势/快捷菜单）；不可用时回退 Chrome/Edge 无地址栏模式
const CLIENT_DIR = path.join(DATA, "client");
const WIN_CLIENT_FILES = ["JbsWindow.exe", "WebView2Loader.dll", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll"];
const EDGE_DISABLE_FEATURES = [
  "msEdgeMouseGestureSupported", "msEdgeMouseGestureDefaultEnabled", "msNurturingMouseGesture",
  "msEdgeCircleToCopilotInMouseGesture", "msEdgeScribbleToCopilotInMouseGesture",
  "msEdgeSuperDragDropSupported", "msEdgeSuperDragDropSupportedChina",
  "msEdgeSuperDragDefaultEnabled", "msEdgeSuperDragDefaultEnabledChina", "msEdgeComposeInlineMiniMenu"
].join(",");
const syncWinClient = () => {
  const srcExe = path.join(PUB, "win", "JbsWindow.exe");
  if (!fs.existsSync(srcExe)) return "";
  try { fs.mkdirSync(CLIENT_DIR, { recursive: true }); } catch {}
  const verFile = path.join(CLIENT_DIR, "ver.txt"), dstExe = path.join(CLIENT_DIR, "JbsWindow.exe");
  let curVer = "";
  try { curVer = fs.readFileSync(verFile, "utf8").trim(); } catch {}
  const need = curVer !== BUILD || WIN_CLIENT_FILES.some(f => !fs.existsSync(path.join(CLIENT_DIR, f))) || !fs.existsSync(path.join(CLIENT_DIR, "icon.ico"));
  if (need) {
    for (const f of WIN_CLIENT_FILES) {
      const s = path.join(PUB, "win", f), d = path.join(CLIENT_DIR, f);
      if (fs.existsSync(s)) try { fs.writeFileSync(d, fs.readFileSync(s)); } catch {}
    }
    const ico = path.join(PUB, "icon.ico");
    if (fs.existsSync(ico)) try { fs.writeFileSync(path.join(CLIENT_DIR, "icon.ico"), fs.readFileSync(ico)); } catch {}
    if (WIN_CLIENT_FILES.every(f => fs.existsSync(path.join(CLIENT_DIR, f)))) try { fs.writeFileSync(verFile, BUILD); } catch {}
  }
  return fs.existsSync(dstExe) ? dstExe : "";
};
const patchEdgePrefs = () => {
  try {
    const dir = path.join(DATA, "window", "Default"), file = path.join(dir, "Preferences");
    const pref = readJSON(file, {});
    pref.mouse_gesture = Object.assign({}, pref.mouse_gesture, { enabled: false, track: false, hint: false, circle_to_copilot_in_web_page_enabled: false });
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(pref));
  } catch {}
};
const findBrowser = () => {
  if (process.platform !== "win32") return null;
  const roots = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean), list = [];
  for (const r of roots) list.push(path.join(r, "Google", "Chrome", "Application", "chrome.exe"));
  for (const r of roots) list.push(path.join(r, "Microsoft", "Edge", "Application", "msedge.exe"));
  return list.find(f => { try { return fs.existsSync(f); } catch { return false; } }) || null;
};
// 主持人页面连上过、又断开超过 limit 秒，就当窗口关了，程序退出；一直没连上的话 90 秒后退出
let watching = false;
const quitWhenHostGone = (limit = 4) => { if (watching) return; watching = true; let gone = 0, seen = false;
  setInterval(() => { if (live.hosts.size || live.apps.size) { seen = true; gone = 0; return; } gone++;
    if ((seen && gone >= limit) || gone >= 90) { console.log("窗口已关闭，退出"); process.exit(0); } }, 1000); };
const openBrowserApp = (url, handoff, size = "1440,900") => {
  const exe = findBrowser();
  if (!exe) { openBrowser(url); if (!handoff) quitWhenHostGone(20); return; }
  const isEdge = /msedge\.exe$/i.test(exe);
  if (isEdge) patchEdgePrefs();
  try {
    const args = [`--app=${url}`, `--user-data-dir=${path.join(DATA, "window")}`, "--no-first-run", "--no-default-browser-check", "--disable-background-mode", "--disable-extensions", "--disable-sync", `--window-size=${size}`, "--lang=zh-CN"];
    if (isEdge) args.push(`--disable-features=${EDGE_DISABLE_FEATURES}`);
    const c = spawn(exe, args, { stdio:"ignore", windowsHide:false, detached:!!handoff });
    c.on("error", e => { console.error("[window]", e.message); openBrowser(url); });
    if (handoff) c.unref(); else quitWhenHostGone();
  } catch (e) { console.error("[window]", e.message); openBrowser(url); }
};
// handoff：第二次双击时由马上要退出的进程打开窗口，窗口不能跟着它一起被关掉
const openApp = (url, handoff, size = "1440,900") => {
  if (process.platform === "win32") {
    const clientExe = syncWinClient();
    if (clientExe) {
      let fellBack = false;
      const fallback = reason => { if (fellBack) return; fellBack = true; console.error("[client]", reason); openBrowserApp(url, handoff, size); };
      try {
        const c = spawn(clientExe, [url, path.join(DATA, "webview"), size, path.join(CLIENT_DIR, "icon.ico")], { stdio:"ignore", windowsHide:false, detached:!!handoff });
        c.on("error", e => fallback(e.message));
        c.on("exit", code => {
          if (code === 42) fallback("WebView2 不可用，回退浏览器窗口");
          else if (!handoff && code === 0) setTimeout(() => { if (!live.hosts.size && !live.apps.size) process.exit(0); }, 800);
        });
        if (handoff) c.unref(); else quitWhenHostGone();
        return;
      } catch (e) { fallback(e.message); return; }
    }
  }
  openBrowserApp(url, handoff, size);
};
const openBrowser = url => {
  const cmd = process.platform === "win32" ? `cmd /c start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, { windowsHide:true }, () => {});
};
let cfg = readJSON(CFG_F, {});

const MIME = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json", ".woff2":"font/woff2", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp", ".gif":"image/gif", ".svg":"image/svg+xml", ".ico":"image/x-icon" };
const isLocal = req => !req.wan && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress || "");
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
// 外网（樱花等内网穿透）：穿透到 WAN_PORT；主持人填上穿透给的地址，生成玩家链接和二维码
let WAN_PORT = 0;
const wanInfo = () => { const a = cfg.wanAddr || "", url = a ? a + "/p" : ""; return { port:WAN_PORT, addr:a, url, qr:url ? qrOf(url) : "" }; };
async function setWan(req, res){
  let b; try { b = JSON.parse(await readBody(req, 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  let a = String(b.addr || "").trim().replace(/\/+$/, "").replace(/\/p$/, "");
  if (a && !/^https?:\/\//i.test(a)) a = "https://" + a; // 樱花等国内节点要开「自动 HTTPS」，默认按 https
  if (a && !/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(a)) return json(res, 400, { code:"bad_addr" });
  cfg = { ...cfg, wanAddr:a.toLowerCase() }; try { fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 }); } catch {}
  json(res, 200, wanInfo());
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
// 主持人这台电脑打开 / 是剧本库主界面；地址和二维码由这里注入
let homeTpl = null;
let fwAsked = false;
function serveHome(req, res){
  if (!fwAsked) { fwAsked = true; setTimeout(autoFirewall, 1500); }
  homeTpl ||= fs.readFileSync(path.join(PUB, "home.html"), "utf8");
  const boot = { host: true, lan: lan("/p"), wan: WAN_PORT ? wanInfo() : null, gui: IS_GUI, win: process.platform === "win32", ver: BUILD_TIME, installed: installedNote };
  installedNote = "";
  const html = homeTpl.replace("<!--BOOT-->", `<script>window.__JBS_BOOT__=${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>`);
  res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(html);
}
function servePlayer(req, res){
  fs.readFile(path.join(PUB, "p.html"), (e, buf) => { if (e) return json(res, 404, { code:"not_found" }); res.writeHead(200, { "content-type":MIME[".html"], "cache-control":"no-store" }); res.end(buf); });
}

/* ---------------- 牌桌直播：主持人推送内容、所有人掷骰 ---------------- */
const live = { posts:[], log:[], table:null, seats:{}, answers:{}, requests:[], chats:{}, auction:null, hosts:new Set(), players:new Map(), screens:new Set(), peeks:new Map(), apps:new Set(), closed:{}, reads:{}, rolloff:null, banned:new Set(), members:new Map(), sbx:null };
const reqFor = id => live.requests.filter(r => r.pid === id).map(r => ({ id:r.id, kind:r.kind, ask:r.ask, item:r.item || "" }));
const answersOf = role => Object.fromEntries(Object.entries(live.answers).filter(([, a]) => role && a[role] != null).map(([k, a]) => [k, a[role]]));
const OFFLINE_MS = Number(process.env.JBS_OFFLINE_MS) || 5 * 60 * 1000; // 掉线留位 5 分钟
const voteTotal = () => live.table?.shared ? live.members.size : Object.keys(live.seats).length;
const isOpenAsk = askId => live.posts.some(x => x.ask?.id === askId && x.ask.open);
const votesOf = askId => { const a = live.answers[askId] || {}, op = isOpenAsk(askId), sh = !!live.table?.shared || op, by = {};
  if (sh) for (const [k, v] of Object.entries(a)) (by[v] ||= []).push(chatName(k.slice(2)));
  const tos = live.posts.filter(p => p.ask?.id === askId).map(p => p.to), total = op ? live.members.size : tos.length && !tos.includes("all") ? new Set(tos).size : voteTotal();
  return { ask:askId, n:Object.keys(a).length, total, ...(sh ? { by, offline:[...live.members.values()].filter(m => !m.on).map(m => m.name) } : {}) }; };
const sendVotes = askId => toPlayers(() => ({ type:"votes", ...votesOf(askId) }));
const answersFor = (role, id) => live.table?.shared ? answersOf("p:" + id) : { ...answersOf("p:" + id), ...answersOf(role) };
const sendTo = (res, m) => res.write("data: " + JSON.stringify(m) + "\n\n");
const roleOf = id => Object.keys(live.seats).find(r => live.seats[r].id === id) || "";
const seatsPub = () => Object.fromEntries(Object.entries(live.seats).map(([r, x]) => [r, x.name]));
const seatIds = () => Object.fromEntries(Object.entries(live.seats).map(([r, x]) => [r, x.id]));
const roster = () => [...live.members.values()].map(m => ({ id:m.id, name:m.name, role:roleOf(m.id), on:m.on, off:m.on ? 0 : m.offSince, left:m.on ? 0 : Math.max(0, OFFLINE_MS - (Date.now() - m.offSince)) }));
const seen = (post, role) => post.to === "all" || (!!role && post.to === role) || (!!live.table?.shared && post.to === live.table.shared);
const tableFor = role => live.table ? { key:live.table.key, title:live.table.title, roles:live.table.roles, dice:live.table.dice, pick:live.table.pick, phase:live.table.phase, cover:live.table.cover, people:roster().map(x => x.name),
  shared:live.table.shared || "", kinds:live.table.kinds || {}, glossary:live.table.glossary || {}, outTitle:live.table.outTitle || "", foes:live.table.foes || [], pickOpen:live.table.pickOpen !== false, pickText:live.table.pickText || "", me:(role || live.table.shared) ? (live.table.stats[role || live.table.shared] || null) : null } : null;
const toHosts = m => { for (const r of live.hosts) sendTo(r, m); };
const toPlayers = fn => { for (const [r, p] of [...live.players, ...live.peeks]) { const m = fn(roleOf(p.id), p); if (m) sendTo(r, m); } };
const toScreens = m => { for (const r of live.screens) sendTo(r, m); };
const toAll = (m, hostOnly) => { toHosts(m); if (!hostOnly) { toPlayers(() => m); toScreens(m); } };
// 牌桌、座位变了：主持人拿全部，玩家各自只拿自己的数值
const syncTable = () => { if (live.table?.shared) for (const ask of Object.keys(live.answers)) if (!live.closed[ask]) sendVotes(ask);
  toHosts({ type:"table", table:live.table, seats:seatsPub(), seatIds:seatIds(), players:roster() });
  toPlayers((role, pl) => { const changed = pl.sent !== role; pl.sent = role;
    return { type:"table", table:tableFor(role), seats:seatsPub(), role, ...(changed ? { posts:live.posts.filter(p => seen(p, role)), mine:answersFor(role, pl.id), pending:reqFor(pl.id), sbx:live.sbx?.[role] || null } : {}) }; });
  toScreens({ type:"table", table:tableFor(""), seats:seatsPub(), role:"" });
};
function liveEvents(req, res, url){
  const role = url.searchParams.get("role"), host = role === "host" && isHost(req);
  res.writeHead(200, { "content-type":"text/event-stream; charset=utf-8", "cache-control":"no-store", connection:"keep-alive", "x-accel-buffering":"no" });
  res.write("retry: 2000\n\n");
  if (host) { live.hosts.add(res); sendTo(res, { type:"init", build:BUILD, posts:live.posts, log:live.log, players:roster(), table:live.table, seats:seatsPub(), answers:live.answers, requests:live.requests, chats:live.chats, seatIds:seatIds(), auction:live.auction , reads:Object.fromEntries(Object.entries(live.reads).map(([g, x]) => [g, [...x]])), rolloff:rollState() }); }
  else if (role === "host") { sendTo(res, { type:"login" }); return res.end(); }
  else if (role === "app" && isLocal(req)) { live.apps.add(res); sendTo(res, { type:"init", build:BUILD }); }
  else if (role === "peek" && isHost(req)) {
    const id = String(url.searchParams.get("id") || "").replace(/[^\w-]/g, "").slice(0, 40) || "peek", seat = roleOf(id), name = [...live.players.values()].find(x => x.id === id)?.name || "玩家";
    live.peeks.set(res, { id, name, sent:seat });
    sendTo(res, { type:"init", build:BUILD, posts:live.posts.filter(p => seen(p, seat)), rolls:live.log.filter(e => e.kind === "roll" && !e.hidden).slice(-20), table:tableFor(seat), seats:seatsPub(), role:seat, mine:answersFor(seat, id), pending:reqFor(id), chat:live.chats[id]?.msgs || [], auction:live.auction, closed:Object.keys(live.closed), votes:Object.keys(live.answers).map(votesOf), reads:readsFor(id), rolloff:rollState(), sbx:live.sbx?.[seat] || null, peek:{ id, name } });
  }
  else if (role === "screen") { live.screens.add(res); sendTo(res, { type:"init", build:BUILD, auction:live.auction, posts:live.posts.filter(p => p.to === "all"), rolls:live.log.filter(e => e.kind === "roll" && !e.hidden).slice(-20), table:tableFor(""), seats:seatsPub(), role:"" }); }
  else {
    const id = String(url.searchParams.get("id") || "").replace(/[^\w-]/g, "").slice(0, 40) || crypto.randomBytes(6).toString("hex");
    if (live.banned.has(id)) { sendTo(res, { type:"kicked" }); return res.end(); }
    const name = String(url.searchParams.get("name") || "").trim().slice(0, 16) || "玩家";
    const seat = roleOf(id); live.players.set(res, { id, name, sent:seat }); if (seat) live.seats[seat].name = name;
    const mem = live.members.get(id); if (mem && !mem.on) pushLog({ kind:"note", who:"工坊", text:`${name} 重新连上了` }); live.members.set(id, { id, name, on:true, offSince:0 });
    sendTo(res, { type:"init", build:BUILD, posts:live.posts.filter(p => seen(p, seat)), rolls:live.log.filter(e => e.kind === "roll" && !e.hidden).slice(-20), table:tableFor(seat), seats:seatsPub(), role:seat, mine:answersFor(seat, id), pending:reqFor(id), chat:live.chats[id]?.msgs || [], auction:live.auction, closed:Object.keys(live.closed), votes:Object.keys(live.answers).map(votesOf), reads:readsFor(id), rolloff:rollState(), sbx:live.sbx?.[seat] || null });
    syncTable();
  }
  const beat = setInterval(() => res.write(": k\n\n"), 20000);
  res.on("close", () => { clearInterval(beat); live.hosts.delete(res); live.screens.delete(res); live.peeks.delete(res); live.apps.delete(res); const pl = live.players.get(res);
    if (live.players.delete(res)) { const m = pl && live.members.get(pl.id); if (m && ![...live.players.values()].some(x => x.id === pl.id)) { m.on = false; m.offSince = Date.now(); pushLog({ kind:"note", who:"工坊", text:`${m.name} 掉线了，5 分钟内回来不影响` }); } syncTable(); } });
}
const pushLog = e => { e.t = Date.now(); e.id = crypto.randomBytes(4).toString("hex"); live.log.push(e); if (live.log.length > 300) live.log.shift();
  toHosts({ type:"log", entry:e }); if (e.kind === "roll" && !e.hidden) { toPlayers(() => ({ type:"roll", entry:e })); toScreens({ type:"roll", entry:e }); } };
const coc = (r, s) => r === 1 ? "大成功" : (r === 100 || (s < 50 && r >= 96)) ? "大失败" : r <= Math.floor(s / 5) ? "极难成功" : r <= Math.floor(s / 2) ? "困难成功" : r <= s ? "成功" : "失败";
const DICE_FACES = new Set([2, 3, 4, 5, 6, 8, 10, 12, 20, 100]);
function parseDiceExpr(input) {
  const raw = String(input || "").replace(/\s+/g, "").toLowerCase();
  if (!/^(?:\d{0,2}d\d{1,3}|\d{1,4})(?:[+-](?:\d{0,2}d\d{1,3}|\d{1,4}))*$/.test(raw)) return null;
  const parts = raw.match(/[+-]?[^+-]+/g) || [];
  if (!parts.length || parts.length > 5) return null;
  const terms = []; let mod = 0, count = 0;
  for (const p of parts) {
    const sign = p[0] === "-" ? -1 : 1, body = p.replace(/^[+-]/, "");
    const dm = /^(\d{0,2})d(\d{1,3})$/.exec(body);
    if (dm) {
      if (sign < 0) return null;
      const n = +(dm[1] || 1), f = +dm[2];
      if (n < 1 || n > 20 || !DICE_FACES.has(f)) return null;
      count += n; if (count > 30) return null;
      terms.push({ n, f });
    } else {
      const k = +body; if (!Number.isInteger(k) || k < 0 || k > 999) return null;
      mod += sign * k;
    }
  }
  if (!terms.length) return null;
  const expr = terms.map(t => `${t.n}d${t.f}`).join("+") + (mod ? (mod > 0 ? "+" : "") + mod : "");
  return { terms, mod, expr };
}
const lastRoll = new Map();
async function roll(req, res){
  const ip = req.socket.remoteAddress || "", now = Date.now();
  if (now - (lastRoll.get(ip) || 0) < 200) return json(res, 429, { code:"slow" }); lastRoll.set(ip, now);
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const parsed = parseDiceExpr(b.expr);
  if (!parsed) return json(res, 400, { code:"bad_dice" });
  const bp = Math.trunc(Number(b.bp) || 0);
  const isSingle100 = parsed.terms.length === 1 && parsed.terms[0].n === 1 && parsed.terms[0].f === 100 && parsed.mod === 0;
  if (bp !== 0 && (!isSingle100 || bp < -2 || bp > 2)) return json(res, 400, { code:"bad_dice" });
  const host = isHost(req) && b.host === true;
  let rolls, total;
  if (bp !== 0) {
    const u = crypto.randomInt(0, 10), tens = Array.from({ length:1 + Math.abs(bp) }, () => crypto.randomInt(0, 10) * 10);
    rolls = tens.map(t => (t === 0 && u === 0) ? 100 : (t + u));
    total = bp > 0 ? Math.min(...rolls) : Math.max(...rolls);
  } else {
    rolls = [];
    for (const t of parsed.terms) for (let i = 0; i < t.n; i++) rolls.push(crypto.randomInt(1, t.f + 1));
    total = rolls.reduce((a, c) => a + c, 0) + parsed.mod;
  }
  const label = str(b.label, 24).trim();
  const e = { kind:"roll", who:host ? "主持人" : (String(b.name || "").trim().slice(0, 24) || "玩家"), host, expr:parsed.expr, rolls, total, hidden:host && b.hidden === true, ...(bp ? { bp } : {}), ...(label ? { label } : {}) };
  const skill = Math.floor(Number(b.skill));
  if (isSingle100 && skill >= 1 && skill <= 999) { e.skill = skill; e.level = coc(e.total, skill); }
  const chk = typeof b.check === "string" ? b.check.replace(/[^\w#/:-]/g, "").slice(0, 80) : "";
  if (chk && isSingle100) { const r = roleOf(String(b.pid || "")); if (r) { e.check = chk; e.role = r; } }
  pushLog(e); json(res, 200, { ok:true, entry:e });
}
const cleanPost = (b, to) => {
  if (!["image", "text", "answer", "reveal", "map"].includes(b?.kind)) return null;
  const m = b.kind === "map" && b.map && typeof b.map === "object" ? b.map : null, S_ = (v, n) => String(v ?? "").slice(0, n);
  if (b.kind === "map" && !m) return null;
  const map = m ? { cols:(Array.isArray(m.cols) ? m.cols : []).slice(0, 16).map(x => S_(x, 20)),
    nodes:(Array.isArray(m.nodes) ? m.nodes : []).slice(0, 120).map(x => ({ id:S_(x?.id, 40), col:Math.max(0, Math.min(15, Math.floor(+x?.col) || 0)), label:S_(x?.label, 30), sub:S_(x?.sub, 40), desc:S_(x?.desc, 400), hint:S_(x?.hint, 200), end:!!x?.end, on:!!x?.on })),
    edges:(Array.isArray(m.edges) ? m.edges : []).slice(0, 300).filter(e => Array.isArray(e)).map(e => [S_(e[0], 40), S_(e[1], 40)]) } : null;
  const src = typeof b.src === "string" && /^\/_blob\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(b.src) ? b.src : "";
  const ask = b.ask && typeof b.ask.id === "string" && Array.isArray(b.ask.options) && b.ask.options.length
    ? { id:b.ask.id.slice(0, 80), mode:b.ask.mode === "vote" ? "vote" : "each", options:b.ask.options.slice(0, 12).map(x => String(x).slice(0, 80)), ...(b.ask.q ? { q:String(b.ask.q).slice(0, 2000) } : {}),
        ...(Array.isArray(b.ask.off) ? { off:b.ask.off.slice(0, 12).map(x => String(x || "").slice(0, 300)) } : {}), ...(b.ask.open ? { open:true } : {}) } : null;
  const banner = b.banner && typeof b.banner === "object" ? { title:String(b.banner.title || "").slice(0, 40), big:String(b.banner.big || "").slice(0, 40), sub:String(b.banner.sub || "").slice(0, 160), tone:b.banner.tone === "bad" ? "bad" : "warn" } : null;
  const read = typeof b.read === "string" ? b.read.replace(/[^\w-]/g, "").slice(0, 40) : "";
  const check = b.check && typeof b.check === "object" && typeof b.check.id === "string" ? { id:b.check.id.replace(/[^\w#/:-]/g, "").slice(0, 80), label:String(b.check.label || "").slice(0, 40),
    targets:Object.fromEntries(Object.entries(b.check.targets && typeof b.check.targets === "object" ? b.check.targets : {}).slice(0, 24).map(([k, v]) => [String(k).slice(0, 24), Math.max(0, Math.min(999, Math.floor(+v) || 0))])), ...([-2, -1, 1, 2].includes(+b.check.bp) ? { bp:+b.check.bp } : {}), ...(b.check.push ? { push:true } : {}) } : null;
  return { id:crypto.randomBytes(5).toString("hex"), kind:b.kind, src, text:String(b.text || "").slice(0, 20000), title:String(b.title || "").slice(0, 100), n:Math.floor(Number(b.n)) || 0, to, t:Date.now(), ...(ask ? { ask } : {}), ...(map ? { map } : {}), ...(banner ? { banner } : {}), ...(read ? { read } : {}), ...(check ? { check } : {}) };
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
  for (const p of live.posts) if (ids.includes(p.id) && p.read) delete live.reads[p.read];
  live.posts = live.posts.filter(p => !ids.includes(p.id));
  toAll({ type:"retract", ids }); json(res, 200, { ok:true });
}
const str = (v, n) => String(v ?? "").slice(0, n);
async function tableEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 1024 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const key = str(b.key, 80), roles = (Array.isArray(b.roles) ? b.roles : []).slice(0, 24).map(r => ({ name:str(r?.name, 24).trim(), tag:str(r?.tag, 48), intro:str(r?.intro, 800), brief:str(r?.brief, 200), detail:str(r?.detail, 4000) })).filter(r => r.name);
  const c = b.cover && typeof b.cover === "object" ? b.cover : {}, cover = { title:str(c.title, 80), subtitle:str(c.subtitle, 200), players:str(c.players, 60), duration:str(c.duration, 40), genre:str(c.genre, 48), intro:str(c.intro, 4000) };
  const phase = ["lobby", "intro", "pick", "play"].includes(b.phase) ? b.phase : "play";
  const stats = {};
  for (const r of roles) { const x = b.stats?.[r.name]; if (!x || typeof x !== "object") continue;
    const sk = (Array.isArray(x.skills) ? x.skills : []).slice(0, 60).map(v => ({ name:str(v?.name, 24).trim(), value:Math.round(+v?.value) || 0 })).filter(v => v.name && v.value > 0);
    stats[r.name] = { rank:str(x.rank, 20), dead:!!x.dead, out:!!x.out,
      status:(Array.isArray(x.status) ? x.status : []).slice(0, 12).map(v => ({ name:str(v?.name, 30), kind:str(v?.kind, 12), left:Math.round(+v?.left) || 0, text:str(v?.text, 12) })),
      ...(x.fx && typeof x.fx === "object" ? { fx:{ k:str(x.fx.k, 8), t:Math.round(+x.fx.t) || 0, text:str(x.fx.text, 80) } } : {}), stats:(Array.isArray(x.stats) ? x.stats : []).slice(0, 16).map(v => ({ name:str(v?.name, 16), value:Number(v?.value) || 0 })),
      ...(sk.length ? { skills:sk } : {}),
      ...(x.silver != null ? { silver:str(x.silver, 40) } : {}), ...(Number.isFinite(+x.silverN) && x.silverN !== null && x.silverN !== "" ? { silverN:Math.round(+x.silverN) } : {}),
      ...(Array.isArray(x.items) ? { items:x.items.slice(0, 80).map(v => str(v, 40)) } : {}),
      ...(x.itemUse && typeof x.itemUse === "object" ? { itemUse:Object.fromEntries(Object.entries(x.itemUse).slice(0, 80).map(([k, v]) => [str(k, 40), (Array.isArray(v) ? v : []).slice(0, 8).map(o => ({ i:Math.round(+o?.i) || 0, for:str(o?.for, 30), on:str(o?.on, 24) }))])) } : {}),
      ...(x.itemInfo && typeof x.itemInfo === "object" ? { itemInfo:Object.fromEntries(Object.entries(x.itemInfo).slice(0, 80).map(([k, v]) => [str(k, 40), str(v, 1000)])) } : {}) }; }
  if (!live.table || live.table.key !== key) { live.posts = []; live.seats = {}; live.answers = {}; live.closed = {}; live.reads = {}; live.rolloff = null; live.banned = new Set(); for (const [k, m] of live.members) if (!m.on) live.members.delete(k); live.requests = []; live.chats = {}; live.auction = null; live.sbx = null; toAll({ type:"reset" }); }
  for (const r of Object.keys(live.seats)) if (!roles.some(x => x.name === r)) delete live.seats[r];
  const shared = roles.some(r => r.name === b.shared) ? b.shared : "";
  const kinds = b.kinds && typeof b.kinds === "object" ? Object.fromEntries(Object.entries(b.kinds).slice(0, 300).map(([k, v]) => [str(k, 40), { kind:str(v?.kind, 8), desc:str(v?.desc, 400) }])) : {};
  const glossary = b.glossary && typeof b.glossary === "object" ? Object.fromEntries(Object.entries(b.glossary).slice(0, 300).map(([k, v]) => [str(k, 40), str(v, 500)]).filter(([k, v]) => k && v)) : {};
  const foes = (Array.isArray(b.foes) ? b.foes : []).slice(0, 6).map(x => ({ name:str(x?.name, 24).trim(), hp:Number(x?.hp) || 0, max:Number(x?.max) || 0, desc:str(x?.desc, 300) })).filter(x => x.name);
  live.table = { key, title:str(b.title, 80), roles, dice:!!b.dice, pick:Number(b.pick) || 0, phase, cover, stats, shared, kinds, glossary, outTitle:str(b.outTitle, 12), foes, pickOpen:b.pickOpen !== false, pickText:str(b.pickText, 60) };
  syncTable(); json(res, 200, { ok:true });
}
// 自由调查（sandbox）：主持人页面算好每个角色看到的画面，工坊按座位转给玩家；玩家的行动原样转给主持人
async function sbxEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 8 * 1024 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  const v = b.views && typeof b.views === "object" ? b.views : null; live.sbx = v;
  toPlayers((role, pl) => ({ type:"sbx", view:v?.[role] || null })); json(res, 200, { ok:true });
}
async function actEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 8192)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40), role = roleOf(pid);
  if (!role) return json(res, 403, { code:"no_role" });
  const a = b.a && typeof b.a === "object" ? b.a : null; if (!a) return json(res, 400, { code:"bad_act" });
  toHosts({ type:"act", pid, role, name:chatName(pid), a:JSON.parse(JSON.stringify(a).slice(0, 4000)) }); json(res, 200, { ok:true });
}
async function answer(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40), askId = String(b.ask || ""), open = isOpenAsk(askId), sh = live.table?.shared || (open ? "_" : ""), seat = roleOf(pid);
  if (!seat && !(sh && [...live.players.values()].some(x => x.id === pid))) return json(res, 403, { code:"no_role" });
  const role = open ? "" : seat || sh, key = sh ? "p:" + pid : role;
  const post = live.posts.find(x => x.ask?.id === askId && seen(x, role)); if (!post) return json(res, 404, { code:"no_question" });
  if (live.table?.stats?.[role]?.dead && !askId.startsWith("revive:")) return json(res, 409, { code:"dead" });
  const choice = Math.floor(Number(b.choice)); if (!(choice >= 0 && choice < post.ask.options.length)) return json(res, 400, { code:"bad_choice" });
  if (post.ask.off?.[choice]) return json(res, 409, { code:"not_allowed" });
  if (live.closed[askId]) return json(res, 409, { code:"closed" });
  const a = live.answers[askId] ||= {}; if (a[key] != null) return json(res, 409, { code:"answered", choice:a[key] });
  a[key] = choice;
  toHosts({ type:"answers", ask:askId, answers:a });
  toPlayers((r, pl) => (sh ? pl.id === pid : r === role) ? { type:"myanswer", ask:askId, choice } : null); sendVotes(askId);
  json(res, 200, { ok:true, choice });
}
// 玩家自己取消已确定的选择（题还没关之前），不用主持人同意
async function cancelAnswer(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40), askId = String(b.ask || ""), open = isOpenAsk(askId), sh = live.table?.shared || (open ? "_" : ""), seat = roleOf(pid), role = open ? "_" : seat || sh, key = sh ? "p:" + pid : role;
  if (!role) return json(res, 403, { code:"no_role" });
  if (live.closed[askId]) return json(res, 409, { code:"closed" });
  const a = live.answers[askId]; if (!a || a[key] == null) return json(res, 404, { code:"no_answer" });
  delete a[key]; toHosts({ type:"answers", ask:askId, answers:a });
  toPlayers((r, pl) => (sh ? pl.id === pid : r === role) ? { type:"myanswer", ask:askId, choice:null } : null); sendVotes(askId); json(res, 200, { ok:true });
}
// 阅读完毕：大家都读完，主持人那边才继续
const readsFor = pid => Object.entries(live.reads).map(([g, s]) => ({ gate:g, n:s.size, total:voteTotal(), by:[...s].map(chatName), me:s.has(pid) }));
const sendReads = g => { const s = live.reads[g] || new Set();  toHosts({ type:"reads", gate:g, ids:[...s] }); toPlayers((r, pl) => ({ type:"reads", gate:g, n:s.size, total:voteTotal(), by:[...s].map(chatName), me:s.has(pl.id) })); };
async function readEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 2048)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40), g = String(b.gate || "");
  if (![...live.players.values()].some(x => x.id === pid)) return json(res, 403, { code:"not_joined" });
  if (!live.posts.some(p => p.read === g)) return json(res, 404, { code:"no_gate" });
  (live.reads[g] ||= new Set()).add(pid); sendReads(g); json(res, 200, { ok:true });
}
// 平票掷骰：点数先定好，最大的只有一个；每个人自己点「掷骰」才揭晓
const rollState = () => live.rolloff ? { id:live.rolloff.id, ask:live.rolloff.ask, title:live.rolloff.title, people:live.rolloff.people.map(x => ({ pid:x.pid, name:x.name, label:x.label, opt:x.opt, done:x.done, roll:x.done ? x.roll : null })) } : null;
const sendRoll = () => { const st = rollState(); toHosts({ type:"rolloff", rolloff:st }); toPlayers(() => ({ type:"rolloff", rolloff:st })); toScreens({ type:"rolloff", rolloff:st }); };
async function rolloffEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 16 * 1024)); } catch { return json(res, 400, { code:"bad_json" }); }
  if (b.close) { live.rolloff = null; sendRoll(); return json(res, 200, { ok:true }); }
  if (b.force) { live.rolloff?.people.forEach(x => { x.done = true; }); sendRoll(); return json(res, 200, { ok:true }); }
  const people = (Array.isArray(b.people) ? b.people : []).slice(0, 40).map(x => { const pid = String(x?.pid || "").replace(/[^\w-]/g, "").slice(0, 40); return { pid, name:str(x?.name, 16) || chatName(pid), label:str(x?.label, 80), opt:Math.floor(+x?.opt) || 0, done:false, roll:0 }; }).filter(x => x.pid);
  if (people.length < 2) return json(res, 400, { code:"too_few" });
  let rolls; do { rolls = people.map(() => 1 + crypto.randomInt(6)); } while (rolls.filter(v => v === Math.max(...rolls)).length > 1);
  people.forEach((x, i) => { x.roll = rolls[i]; });
  live.rolloff = { id:crypto.randomBytes(4).toString("hex"), ask:str(b.ask, 80), title:str(b.title, 80), people }; sendRoll(); json(res, 200, { ok:true });
}
async function rollMine(req, res){
  let b; try { b = JSON.parse(await readBody(req, 2048)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40), x = live.rolloff?.people.find(y => y.pid === pid);
  if (!x) return json(res, 404, { code:"not_in_roll" }); x.done = true; sendRoll(); json(res, 200, { roll:x.roll });
}
// 主持人把玩家移出房间：断开、让出座位、这一局不能再连进来；还没定下来的投票、阅读、掷骰里去掉他
async function kickEp(req, res){
  let b; try { b = JSON.parse(await readBody(req, 2048)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 40); if (!pid) return json(res, 400, { code:"bad_id" });
  dropMember(pid, true); json(res, 200, { ok:true });
}
// 移出一个人：主持人踢（ban = 这一局不能再进）或掉线超时（之后还能重新进来）
function dropMember(pid, ban){
  const m = live.members.get(pid); if (ban) live.banned.add(pid); live.members.delete(pid);
  for (const [r, pl] of [...live.players]) if (pl.id === pid) { sendTo(r, { type:"kicked" }); live.players.delete(r); r.end(); }
  for (const [role, x] of Object.entries(live.seats)) if (x.id === pid) delete live.seats[role];
  for (const [ask, a] of Object.entries(live.answers)) if (!live.closed[ask] && a["p:" + pid] != null) { delete a["p:" + pid]; toHosts({ type:"answers", ask, answers:a }); sendVotes(ask); }
  for (const [g, s] of Object.entries(live.reads)) if (s.delete(pid)) sendReads(g);
  const x = live.rolloff?.people.find(y => y.pid === pid && !y.done); if (x) { x.done = true; sendRoll(); }
  if (!ban && m) pushLog({ kind:"note", who:"工坊", text:`${m.name} 掉线超过 5 分钟，已移出` });
  syncTable();
}
setInterval(() => { const now = Date.now(); for (const m of [...live.members.values()]) if (!m.on && m.offSince && now - m.offSince >= OFFLINE_MS) dropMember(m.id, false); }, 5000);
async function request(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const pid = str(b.id, 40).replace(/[^\w-]/g, ""), role = roleOf(pid); if (!role) return json(res, 403, { code:"no_role" });
  const kind = ["seat", "answer", "item"].includes(b.kind) ? b.kind : ""; if (!kind) return json(res, 400, { code:"bad_kind" });
  let item = "", eff = -1, target = "";
  if (kind === "item") { if (live.table?.stats?.[role]?.dead) return json(res, 409, { code:"dead" }); item = str(b.item, 40); if (!(live.table?.stats?.[role]?.items || []).includes(item)) return json(res, 400, { code:"no_item" });
    eff = Number.isInteger(+b.eff) ? Math.max(-1, +b.eff) : -1; target = str(b.target, 24); if (target && !(live.table?.roles || []).some(r => r.name === target)) return json(res, 400, { code:"bad_target" }); }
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
const chatName = id => live.members.get(id)?.name || [...live.players.values()].find(x => x.id === id)?.name || Object.values(live.seats).find(x => x.id === id)?.name || live.chats[id]?.name || "玩家";
function chatPush(pid, from, text) {
  const c = live.chats[pid] ||= { name:"", msgs:[] }; c.name = chatName(pid);
  const msg = { id:crypto.randomBytes(4).toString("hex"), from, text, t:Date.now() }; c.msgs.push(msg); if (c.msgs.length > 200) c.msgs.shift();
  toHosts({ type:"chat", pid, name:c.name, role:roleOf(pid), msg });
  for (const [r, pl] of [...live.players, ...live.peeks]) if (pl.id === pid) sendTo(r, { type:"chat", msg });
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
  const askId = String(b.ask || ""); delete live.answers[askId]; delete live.closed[askId];
  toHosts({ type:"answers", ask:askId, answers:{} }); toPlayers(() => ({ type:"myanswer", ask:askId, choice:null })); toPlayers(() => ({ type:"closed", ask:askId, on:false })); sendVotes(askId); json(res, 200, { ok:true });
}
async function closeAsk(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const askId = String(b.ask || "").slice(0, 80), on = b.open !== true; if (!askId) return json(res, 400, { code:"bad_ask" });
  if (on) live.closed[askId] = 1; else delete live.closed[askId];
  toPlayers(() => ({ type:"closed", ask:askId, on })); toScreens({ type:"closed", ask:askId, on }); json(res, 200, { ok:true });
}
async function seat(req, res){
  let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
  const role = str(b.role, 24);
  if (isHost(req) && b.host === true) {
    if (b.assign && typeof b.assign === "object") { const id = str(b.assign.id, 40).replace(/[^\w-]/g, ""), to = str(b.assign.role, 24);
      if (!id || !to) return json(res, 400, { code:"bad_assign" });
      for (const r of Object.keys(live.seats)) if (live.seats[r].id === id) delete live.seats[r];
      live.seats[to] = { id, name:chatName(id) }; syncTable(); return json(res, 200, { ok:true }); }
    if (b.release) delete live.seats[role]; syncTable(); return json(res, 200, { ok:true }); }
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
// 随版本带的剧本（打包时从 jvben/ 复制进来）：主持人页面打开剧本库时自动导入 / 更新
const BUNDLE_DIR = path.join(PUB, "jvben");
const bundled = () => { try { return fs.readdirSync(BUNDLE_DIR).filter(f => /\.jbs$/i.test(f)).map(f => { const buf = fs.readFileSync(path.join(BUNDLE_DIR, f)); return { name:f.replace(/\.jbs$/i, ""), hash:crypto.createHash("sha1").update(buf).digest("hex").slice(0, 16), size:buf.length }; }); } catch { return []; } };
async function bundledEp(req, res, p){
  if (p === "/api/bundled" && req.method === "GET") return json(res, 200, { list:bundled(), seen:cfg.bundleSeen || {} });
  if (p === "/api/bundled/seen" && req.method === "POST") { let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code:"bad_json" }); }
    cfg = { ...cfg, bundleSeen:{ ...(cfg.bundleSeen || {}), [str(b.name, 80)]:str(b.hash, 32) } }; try { fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 }); } catch {} return json(res, 200, { ok:true }); }
  const name = decodeURIComponent(p.slice("/api/bundled/".length)), f = bundled().find(x => x.name === name); if (!f) return json(res, 404, { code:"not_found" });
  res.writeHead(200, { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" }); fs.createReadStream(path.join(BUNDLE_DIR, name + ".jbs")).pipe(res); }
async function library(req, res){
  if (req.method === "GET") return json(res, 200, { items:readJSON(LIB_F, []) });
  if (req.method !== "PUT") return json(res, 405, { code:"method" });
  let buf; try { buf = await readBody(req, 50 * 1024 * 1024); if (!Array.isArray(JSON.parse(buf))) throw 0; } catch { return json(res, 400, { code:"bad_json" }); }
  const tmp = LIB_F + "." + crypto.randomBytes(4).toString("hex") + ".tmp"; // 同时保存好几次时各写各的临时文件，免得互相改名失败
  fs.writeFile(tmp, buf, e => { if (e) return json(res, 500, { code:"write" }); fs.rename(tmp, LIB_F, e2 => { if (e2) fs.unlink(tmp, () => {}); json(res, e2 ? 500 : 200, { ok:!e2 }); }); });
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
    res.writeHead(200, { "content-type":MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control":"no-cache" });
    res.end(buf);
  });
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

const handle = async (req, res) => {
  try {
    const url = new URL(req.url, "http://x"), p = url.pathname;
    if (MODE === "install") {
      if (p === "/" || p === "/install") return serveInstall(req, res);
      if (p.startsWith("/api/install/")) return installEp(req, res, p);
      if (p === "/api/live") return liveEvents(req, res, url);
      if (p === "/api/ping") return json(res, 200, { app:"jbs-installer", build:BUILD });
      if (p.startsWith("/assets/") || p === "/favicon.svg") return serveStatic(req, res, p);
      return json(res, 404, { code:"not_found" });
    }
    const go = loc => { res.writeHead(302, { location:loc }); res.end(); };
    if (p === "/" || p === "/index.html") { if (!isLocal(req)) return go("/p"); return isHost(req) ? serveHome(req, res) : go("/start"); }
    if (p === "/start") return isLocal(req) ? serveStart(req, res) : go("/p");
    if (p === "/api/host-login" && req.method === "POST") return hostLogin(req, res);
    if (p === "/api/quit" && req.method === "POST") { if (!isLocal(req)) return json(res, 403, { code:"local_only" }); json(res, 200, { ok:true }); setTimeout(() => process.exit(0), 300); return; }
    if (p === "/api/host-logout" && req.method === "POST") { if (!isLocal(req)) return json(res, 403, { code:"local_only" }); res.writeHead(200, { "content-type":"application/json", "set-cookie":"jbs_host=; Path=/; Max-Age=0; SameSite=Strict; HttpOnly" }); return res.end("{}"); }
    if (p === "/home.html") return json(res, 404, { code:"not_found" });
    if (p === "/p") return servePlayer(req, res);
    if (p === "/api/ping") return json(res, 200, { app:"jbs-workshop", build:BUILD });
    if (p === "/api/live") return liveEvents(req, res, url);
    if (p === "/api/roll" && req.method === "POST") return roll(req, res);
    if (p === "/api/seat" && req.method === "POST") return seat(req, res);
    if (p === "/api/answer" && req.method === "POST") return answer(req, res);
    if (p === "/api/act" && req.method === "POST") return actEp(req, res);
    if (p === "/api/answer/cancel" && req.method === "POST") return cancelAnswer(req, res);
    if (p === "/api/read" && req.method === "POST") return readEp(req, res);
    if (p === "/api/rolloff/roll" && req.method === "POST") return rollMine(req, res);
    if (p === "/api/request" && req.method === "POST") return request(req, res);
    if (p === "/api/chat" && req.method === "POST") return chatPlayer(req, res);
    if (p === "/api/bid" && req.method === "POST") return bidEp(req, res);
    if (p.startsWith("/_blob/")) return blob(req, res, p.slice(7));
    if (p.startsWith("/api/")) {
      if (!isHost(req)) return json(res, 403, { code:"host_only" });
      if (p === "/api/assets" && req.method === "POST") return upload(req, res);
      if (p === "/api/post" && req.method === "POST") return postEp(req, res);
      if (p === "/api/retract" && req.method === "POST") return retract(req, res);
      if (p === "/api/table" && req.method === "POST") return tableEp(req, res);
      if (p === "/api/sbx" && req.method === "POST") return sbxEp(req, res);
      if (p === "/api/answers/clear" && req.method === "POST") return clearAnswers(req, res);
      if (p === "/api/answers/close" && req.method === "POST") return closeAsk(req, res);
      if (p === "/api/rolloff" && req.method === "POST") return rolloffEp(req, res);
      if (p === "/api/kick" && req.method === "POST") return kickEp(req, res);
      if (p === "/api/log/trim" && req.method === "POST") { let b; try { b = JSON.parse(await readBody(req, 1024)); } catch { return json(res, 400, { code:"bad_json" }); } const after = +b.after || 0; live.log = live.log.filter(e => e.t <= after); toHosts({ type:"logtrim", after }); return json(res, 200, { ok:true }); }
      if (p === "/api/chat/host" && req.method === "POST") return chatHost(req, res);
      if (p === "/api/auction" && req.method === "POST") return auctionEp(req, res);
      if (p === "/api/request/resolve" && req.method === "POST") return resolveReq(req, res);
      if (p === "/api/note" && req.method === "POST") { let b; try { b = JSON.parse(await readBody(req, 8192)); } catch { return json(res, 400, { code:"bad_json" }); } pushLog({ kind:"note", who:"主持人", text:String(b.text || "").slice(0, 300) }); return json(res, 200, { ok:true }); }
      if (p === "/api/library") return library(req, res);
      if (p.startsWith("/api/bundled")) return bundledEp(req, res, p);
      if (p === "/api/fetch" && req.method === "POST") return fetchPage(req, res);
      if (p === "/api/lan" && req.method === "POST") return setLan(req, res);
      if (p === "/api/wan" && req.method === "POST") return setWan(req, res);
      if (p === "/api/firewall") return firewall(req, res);
      return json(res, 404, { code:"not_found" });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { code:"method" });
    serveStatic(req, res, p);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { code:"server" }); else res.end(); }
};
const server = http.createServer(handle);
server.requestTimeout = 0; // 实时推送是长连接
const wan = http.createServer((req, res) => { req.wan = true; handle(req, res); });
wan.requestTimeout = 0; let wanTries = 0;
wan.on("error", e => { if (e.code === "EADDRINUSE" && wanTries++ < 10) { WAN_PORT++; setTimeout(() => wan.listen(WAN_PORT, "127.0.0.1"), 50); } else { console.error("外网端口启动失败：", e.message); WAN_PORT = 0; } });
wan.on("listening", () => console.log("  外网穿透：把穿透指向本机 127.0.0.1:" + WAN_PORT + "\n"));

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
  if (MODE === "install") { PORT = server.address().port; if (!process.env.JBS_NO_OPEN) openApp(`http://localhost:${PORT}/install`, false, "820,600"); console.log("安装窗口：http://localhost:" + PORT + "/install"); return; }
  const local = `http://localhost:${PORT}/`, l = lan();
  console.log("\n  剧本杀工坊已启动\n");
  console.log("  主持人（这台电脑）：" + local);
  l.urls.forEach(u => console.log("  玩家（同一 Wi-Fi）：" + u));
  console.log("\n  数据保存在：" + DATA);
  console.log("  关闭这个窗口即可退出。\n");
  if (!WAN_PORT) { WAN_PORT = Number(process.env.WAN_PORT) || PORT + 1; wan.listen(WAN_PORT, "127.0.0.1"); }
  if (!process.env.JBS_NO_OPEN) openApp(local + "start");
});
launcher().then(r => { if (r === "exit") { setTimeout(() => process.exit(0), 300); return; } if (r === "install" || process.env.JBS_FORCE_INSTALL) { MODE = "install"; server.listen(0, "127.0.0.1"); return; } server.listen(PORT, "0.0.0.0"); });
