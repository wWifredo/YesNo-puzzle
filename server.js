// 剧本杀工坊 · 本地服务器（外壳）：安装窗口、开始页、主持人登录、局域网和内网穿透、应用窗口。
// 游戏本身（三兄弟大冒险2）在 server/、engine/、client/、stories/，挂在 /game 下面。
// 运行：node server.js   （或双击打包好的 exe）。主持人在这台电脑上进开始页；玩家在同一 Wi-Fi 下打开局域网地址。
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { exec, spawn } = require("child_process");

const PUB = path.join(__dirname, "apps", "desktop", "pages"), WIN = path.join(__dirname, "apps", "desktop", "win");
const BUILD = (() => { try { const h = require("crypto").createHash("sha1"); for (const f of [__filename, path.join(PUB, "start.html"), path.join(PUB, "install.html")]) h.update(fs.readFileSync(f)); const wv = path.join(WIN, "JbsWindow.exe"); if (fs.existsSync(wv)) h.update(fs.readFileSync(wv)); return h.digest("hex").slice(0, 12); } catch { return "dev"; } })();
const DATA = process.env.JBS_DATA || path.join(os.homedir(), ".jubensha-workshop");
fs.mkdirSync(DATA, { recursive: true });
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
const BUILD_TIME = readJSON(path.join(__dirname, "apps", "desktop", "build.json"), {}).time || "";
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
[System.Windows.MessageBox]::Show('确定卸载剧本杀工坊吗？存档会保留。', '卸载剧本杀工坊', 'YesNo', 'Question')`)).includes("Yes");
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
// 开始页：第一次打开时顺便请 Windows 放行防火墙（玩家的设备才连得进来）
let fwAsked = false;
const startPage = servePage("start.html", req => ({ ver:BUILD_TIME, host:isHost(req), gui:IS_GUI }));
const serveStart = (req, res) => { if (!fwAsked) { fwAsked = true; setTimeout(autoFirewall, 1500); } startPage(req, res); };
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
  const srcExe = path.join(WIN, "JbsWindow.exe");
  if (!fs.existsSync(srcExe)) return "";
  try { fs.mkdirSync(CLIENT_DIR, { recursive: true }); } catch {}
  const verFile = path.join(CLIENT_DIR, "ver.txt"), dstExe = path.join(CLIENT_DIR, "JbsWindow.exe");
  let curVer = "";
  try { curVer = fs.readFileSync(verFile, "utf8").trim(); } catch {}
  const need = curVer !== BUILD || WIN_CLIENT_FILES.some(f => !fs.existsSync(path.join(CLIENT_DIR, f))) || !fs.existsSync(path.join(CLIENT_DIR, "icon.ico"));
  if (need) {
    for (const f of WIN_CLIENT_FILES) {
      const s = path.join(WIN, f), d = path.join(CLIENT_DIR, f);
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
const quitWhenHostGone = (limit = 8) => { if (watching) return; watching = true; let gone = 0, seen = false;
  setInterval(() => { if (live.apps.size || game?.hostCount()) { seen = true; gone = 0; return; } gone++;
    if ((seen && gone >= limit) || gone >= 90) { console.log("窗口已关闭，退出"); process.exit(0); } }, 1000); };
const openBrowserApp = (url, handoff, size = "1680,1040", maximize = false) => {
  const exe = findBrowser();
  if (!exe) { openBrowser(url); if (!handoff) quitWhenHostGone(20); return; }
  const isEdge = /msedge\.exe$/i.test(exe);
  if (isEdge) patchEdgePrefs();
  try {
    const args = [`--app=${url}`, `--user-data-dir=${path.join(DATA, "window")}`, "--no-first-run", "--no-default-browser-check", "--disable-background-mode", "--disable-extensions", "--disable-sync", ...(maximize ? ["--start-maximized"] : [`--window-size=${size}`]), "--lang=zh-CN"];
    if (isEdge) args.push(`--disable-features=${EDGE_DISABLE_FEATURES}`);
    const c = spawn(exe, args, { stdio:"ignore", windowsHide:false, detached:!!handoff });
    c.on("error", e => { console.error("[window]", e.message); openBrowser(url); });
    if (handoff) c.unref(); else quitWhenHostGone();
  } catch (e) { console.error("[window]", e.message); openBrowser(url); }
};
// handoff：第二次双击时由马上要退出的进程打开窗口，窗口不能跟着它一起被关掉
const openApp = (url, handoff, size = "3200,1900") => {
  const isMain = size === "3200,1900";
  const browserSize = isMain ? "1680,1040" : "1100,740";
  if (process.platform === "win32") {
    const clientExe = syncWinClient();
    if (clientExe) {
      let fellBack = false;
      const fallback = reason => { if (fellBack) return; fellBack = true; console.error("[client]", reason); openBrowserApp(url, handoff, browserSize, isMain); };
      try {
        const c = spawn(clientExe, [url, path.join(DATA, "webview"), size, path.join(CLIENT_DIR, "icon.ico")], { stdio:"ignore", windowsHide:false, detached:!!handoff });
        c.on("error", e => fallback(e.message));
        c.on("exit", code => {
          if (code === 42) fallback("WebView2 不可用，回退浏览器窗口");
          else if (!handoff && code === 0) setTimeout(() => { if (!live.apps.size && !game?.hostCount()) process.exit(0); }, 800);
        });
        if (handoff) c.unref(); else quitWhenHostGone();
        return;
      } catch (e) { fallback(e.message); return; }
    }
  }
  openBrowserApp(url, handoff, browserSize, isMain);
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
function lan(suffix = "/game"){
  return { urls:lanList().map(x => `http://${x.ip}:${PORT}${suffix}`) };
}
// 外网（樱花等内网穿透）：穿透到 WAN_PORT；主持人在游戏的主持人页填上穿透给的地址，玩家链接就多一条
let WAN_PORT = 0;
function saveWan(raw){
  let a = String(raw || "").trim().replace(/\/+$/, "").replace(/\/game$/, "");
  if (a && !/^https?:\/\//i.test(a)) a = "https://" + a; // 樱花等国内节点要开「自动 HTTPS」，默认按 https
  if (a && !/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(a)) return { error:"bad_addr" };
  cfg = { ...cfg, wanAddr:a.toLowerCase() }; try { fs.writeFileSync(CFG_F, JSON.stringify(cfg, null, 2), { mode:0o600 }); } catch {}
  return { addr:cfg.wanAddr, port:WAN_PORT };
}
// 放行防火墙：Windows 弹出管理员确认，点「是」后给这个程序加一条入站允许规则（所有网络类型）
const FW = "JBS Workshop";
const fwHas = () => new Promise(r => exec(`netsh advfirewall firewall show rule name="${FW}"`, { windowsHide:true }, e => r(!e)));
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

/* ---------------- 窗口在不在：开始页、安装页连着这条线；窗口都关了，工坊就退出 ---------------- */
const live = { apps:new Set() };
function liveEvents(req, res, url){
  res.writeHead(200, { "content-type":"text/event-stream; charset=utf-8", "cache-control":"no-store", connection:"keep-alive", "x-accel-buffering":"no" });
  res.write("retry: 2000\n\n");
  if (url.searchParams.get("role") === "app" && isLocal(req)) live.apps.add(res);
  res.write("data: " + JSON.stringify({ type:"init", build:BUILD }) + "\n\n");
  const beat = setInterval(() => res.write(": k\n\n"), 20000);
  res.on("close", () => { clearInterval(beat); live.apps.delete(res); });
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


// 新框架的游戏（server/ 目录，ES 模块）：挂在 /game 下面，主持人登录、局域网、外网穿透都沿用这里的
let game = null;
// 打包成 exe 时，ES 模块读不到包里的文件：先把游戏文件解到数据目录（文件有变才重解一份），再从那里加载
function gameEntry(){
  if (!process.pkg) return "./server/index.js";
  const dirs = ["server", "engine", "client", "stories"], files = [];
  const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else files.push(f); } };
  for (const d of dirs) { const f = path.join(__dirname, d); if (fs.existsSync(f)) walk(f); }
  const h = crypto.createHash("sha1"); for (const f of files) h.update(path.relative(__dirname, f) + ":" + fs.statSync(f).size + ";");
  const tag = h.digest("hex").slice(0, 12), root = path.join(DATA, "game-files"), out = path.join(root, tag);
  if (!fs.existsSync(path.join(out, ".ok"))) {
    for (const f of files) { const to = path.join(out, path.relative(__dirname, f)); fs.mkdirSync(path.dirname(to), { recursive:true }); fs.writeFileSync(to, path.basename(f) === "package.json" ? '{ "type": "module" }' : fs.readFileSync(f)); } // 打包时 package.json 会被改成 commonjs，这几个目录本来都只写 type: module
    fs.writeFileSync(path.join(out, ".ok"), "");
    for (const old of fs.readdirSync(root)) if (old !== tag) fs.rmSync(path.join(root, old), { recursive:true, force:true });
  }
  return require("url").pathToFileURL(path.join(out, "server", "index.js")).href;
}
const gameReady = import(gameEntry()).then(m => { game = m.create({ isHost, readBody, json, dataDir:DATA, links: () => ({ lan: lan("/game").urls, wan: cfg.wanAddr ? cfg.wanAddr + "/game" : "", port: WAN_PORT }), setWan: saveWan }); }).catch(e => console.error("游戏模块加载失败：", e.message));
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
    if (p === "/" || p === "/index.html") { if (!isLocal(req)) return go("/game"); return go(isHost(req) ? "/game/host" : "/start"); }
    if (p === "/start") return isLocal(req) ? serveStart(req, res) : go("/game");
    if (p === "/api/host-login" && req.method === "POST") return hostLogin(req, res);
    if (p === "/api/quit" && req.method === "POST") { if (!isLocal(req)) return json(res, 403, { code:"local_only" }); json(res, 200, { ok:true }); setTimeout(() => process.exit(0), 300); return; }
    if (p === "/api/host-logout" && req.method === "POST") { if (!isLocal(req)) return json(res, 403, { code:"local_only" }); res.writeHead(200, { "content-type":"application/json", "set-cookie":"jbs_host=; Path=/; Max-Age=0; SameSite=Strict; HttpOnly" }); return res.end("{}"); }
    if (p === "/api/ping") return json(res, 200, { app:"jbs-workshop", build:BUILD });
    if (p === "/api/live") return liveEvents(req, res, url);
    if (p === "/game" || p.startsWith("/game/")) { await gameReady; return game ? game.handle(req, res, url) : json(res, 503, { code:"game_unavailable" }); }
    if (p.startsWith("/api/")) {
      if (!isHost(req)) return json(res, 403, { code:"host_only" });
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
  if (MODE === "install") { PORT = server.address().port; if (!process.env.JBS_NO_OPEN) openApp(`http://localhost:${PORT}/install`, false, "1760,1120"); console.log("安装窗口：http://localhost:" + PORT + "/install"); return; }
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
