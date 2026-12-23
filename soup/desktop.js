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
  const table = game(dir, Date.now, require('./packs/catalog.json'));
  const { local } = await serve(table, Number(process.env.WAN_PORT || 8849), true);
  const win = path.join(dir,'native');
  fs.mkdirSync(win,{recursive:true});
  const exe = path.join(win,'Host.exe');
  fs.writeFileSync(exe,fs.readFileSync(path.join(__dirname,'../dist/native/Host.exe')));
  const music = path.join(__dirname,'web/music');
  for (const file of fs.readdirSync(music)) {
    if (file.endsWith('.mp3')) fs.writeFileSync(path.join(win,file),fs.readFileSync(path.join(music,file)));
  }
  // 主持票据只通过子进程的标准输入传递。
  const app = spawn(exe, [String(local)], {stdio:['pipe','ignore','ignore']});
  app.stdin.on('error',()=>{});
  app.stdin.end(table.ticket+'\n');
  app.on('error',() => fail('无法打开原生主持窗口，请检查 .NET Framework 4.8 和目录权限。'));
  app.on('exit',code => {
    if (code) fail('主持窗口意外关闭，请检查 .NET Framework 4.8。');
    process.exit(0);
  });
}
run().catch(e => fail(e.code === 'EADDRINUSE' ? '玩家端口已被占用，请检查是否已经打开疑案放映社，或设置 WAN_PORT。' : '无法启动，请检查存档、目录权限和端口设置。'));
