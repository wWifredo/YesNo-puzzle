const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const { game } = require('./game');
const { serve } = require('./http');

function fail(message) {
  console.error(message);
  spawnSync('powershell.exe', ['-NoProfile','-Command',
    "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show($env:SOUP_ERROR, '疑案放映社')"],
    { windowsHide:true, env:{...process.env,SOUP_ERROR:message} });
  process.exit(1);
}

async function run() {
  const dir = process.env.SOUP_DATA || path.join(process.env.LOCALAPPDATA || os.homedir(),'TurtleDetective');
  const table = game(dir);
  const { local } = await serve(table, Number(process.env.WAN_PORT || 8849));
  const src = path.join(__dirname,'../apps/desktop/win');
  const win = path.join(dir,'window');
  fs.mkdirSync(win,{recursive:true});
  for (const file of fs.readdirSync(src)) {
    fs.writeFileSync(path.join(win,file),fs.readFileSync(path.join(src,file)));
  }
  const icon = path.join(win,'icon.ico');
  fs.writeFileSync(icon,fs.readFileSync(path.join(src,'../pages/icon.ico')));
  // 片段只在客户端读取，首次兑换后立即失效，不会随 HTTP 地址转发。
  const url = 'http://127.0.0.1:' + local + '/#desktop=' + table.ticket;
  const app = spawn(path.join(win,'JbsWindow.exe'), [url, path.join(dir,'webview'),'1460,940',icon], {stdio:'ignore'});
  app.on('error',() => fail('无法打开主持窗口，请检查 WebView2 运行环境。'));
  app.on('exit',code => {
    if (code) fail('主持窗口意外关闭，请检查 WebView2 运行环境。');
    process.exit(0);
  });
}
run().catch(e => fail(e.code === 'EADDRINUSE' ? '玩家端口已被占用，请检查是否已经打开疑案放映社，或设置 WAN_PORT。' : '无法启动，请检查存档、目录权限和端口设置。'));
