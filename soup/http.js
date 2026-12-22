const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const qr = require('qrcode-generator');
const { check } = require('./validation');

const scripts = ['app','ui','connection','host','player','room','notes','motion','reader','themes','audio','effects'];
const themes = ['coast','phone','rail','garden','stage'];
const files = {
  ...Object.fromEntries(['lobby',...themes,'selection','reading','pursuit','credits','critical','finale']
    .map(name => ['/music/'+name+'.mp3','audio/mpeg'])),
  ...Object.fromEntries(themes.map(name => name==='garden'?'glass':name).flatMap(name => [name,name+'-scenes'].map(file => ['/panels/'+file+'.webp','image/webp']))),
  '/audio.css':'text/css; charset=utf-8',
  ...Object.fromEntries(scripts.map(name => ['/'+name+'.js','text/javascript; charset=utf-8'])),
  '/index.html':'text/html; charset=utf-8',
  '/performance.css':'text/css; charset=utf-8',
  '/themes.css':'text/css; charset=utf-8',
  '/cuts.css':'text/css; charset=utf-8',
  '/paper.css':'text/css; charset=utf-8',
  '/style.css':'text/css; charset=utf-8', '/hero.webp':'image/webp',
  '/library.webp':'image/webp'
};

// 手机媒体播放器会先试读文件头，再按字节范围请求音频。
async function sendTrack(file, range, res) {
  const size = (await fs.promises.stat(file)).size;
  const part = range?.match(/^bytes=(\d*)-(\d*)$/);
  const start = part?.[1] ? Number(part[1]) : Math.max(0,size-Number(part?.[2] || size));
  const end = part?.[1] && part[2] ? Math.min(size-1, Number(part[2])) : size-1;
  res.setHeader('Accept-Ranges','bytes');
  if (start>end) {
    res.writeHead(416,{'Content-Range':'bytes */'+size});
    return res.end();
  }
  if (part) res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
  res.writeHead(part?206:200,{'Content-Type':'audio/mpeg','Content-Length':end-start+1,'Cache-Control':'private, max-age=86400'});
  const stream = fs.createReadStream(file,{start,end});
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy());
  stream.pipe(res);
}

async function read(req, max) {
  check(req.headers['content-type'] === 'application/json', '请求格式错误',415);
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= max, '请求过大',413);
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch {}
  check(body && typeof body === 'object' && !Array.isArray(body), '无法读取请求');
  return body;
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject);
      resolve(server.address().port);
    });
  });
}

async function serve(game, port) {
  let windowEnd = 0, failures = 0;
  const handler = desktop => async (req, res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    const json = (code, value) => {
      res.writeHead(code, {'content-type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(value));
    };
    try {
      const route = req.url.split('?')[0];
      if (req.method === 'GET') {
        const file = ['/', '/game', '/game/'].includes(route) ? '/index.html' : route;
        check(Object.hasOwn(files, file), '页面不存在',404);
        if (files[file]==='audio/mpeg') return await sendTrack(path.join(__dirname,'web',file),req.headers.range,res);
        const content = fs.readFileSync(path.join(__dirname, 'web', file));
        res.writeHead(200, {'content-type':files[file], 'cache-control': file.endsWith('.webp') ? 'private, max-age=86400' : 'no-store'});
        return res.end(content);
      }
      check(req.method === 'POST' && route.startsWith('/api/'), '页面不存在',404);
      const action = route.slice(5);
      const token = req.headers.authorization?.replace(/^Bearer /,'');
      const host = desktop && game.isHost(token);
      const body = await read(req, host && action === 'import' ? 1048576 : host && action === 'note' ? 80000 : 4096);
      if (desktop && action === 'login') return json(200, {token:game.login(body.ticket)});
      check(!desktop || host, '请从客户端进入',401);
      if (action === 'state') {
        const state = game.view(host,token,body.version);
        if (host && 'room' in state) {
          state.port = port;
          if (state.room) {
            const origin = state.address || 'http://127.0.0.1:' + port;
            state.invite = origin + '/#' + state.room.code;
            const code = qr(0,'M');
            code.addData(state.invite);
            code.make();
            state.qr = code.createDataURL(5);
          }
        }
        return json(200,state);
      }
      if (action === 'join') {
        if (Date.now() > windowEnd) { failures = 0; windowEnd = Date.now() + 60000; }
        check(failures < 50, '尝试太频繁，请稍后再试',429);
        failures++;
      }
      const result = game.save(host,token,action,body);
      if (action === 'join') failures--;
      json(200,result);
    } catch (e) {
      json(e.status || 500, {error:e.status ? e.message : '保存或读取失败，请检查本机存储空间和权限'});
    }
  };
  const players = http.createServer(handler(false));
  const desktop = http.createServer(handler(true));
  port = await listen(players, port);
  const local = await listen(desktop, 0);
  return { players, desktop, local, port };
}
module.exports = { serve };
