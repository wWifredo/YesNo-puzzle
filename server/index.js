// 游戏服务器：挂在原来的 server.js 下面的 /game。只认 HTTP + SSE，不认识任何剧本内容。
//   GET  /game            玩家页（iPad Safari / PC 都是这个）
//   GET  /game/host       主持人页（只有本机登录过的主持人能进）
//   GET  /game/c/...      客户端代码
//   GET  /game/s/...      剧本素材（只开放图片和音乐）
//   GET  /game/api/live   推送（SSE）：?client=&key=&follow=
//   POST /game/api/cmd    发指令 { type, args }
//   POST /game/api/reset  主持人重开一局（同时删掉这个剧本的存档）
// 存档：传了 dataDir 才存（见 save.js）；主机程序重开时自动读回来。
//   GET  /game/api/links  主持人拿玩家加入的地址（局域网 / 外网穿透）
//   POST /game/api/wan    主持人填内网穿透给的外网地址（存在外壳的设置里）
//   POST /game/api/fx     在场感：鼠标位置、点击特效（见 presence.js），只转发、不进引擎

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Room } from './room.js';
import { saver } from './save.js';
import { presence } from './presence.js';
import { serveFile } from './assets.js';
import { STORIES } from '../stories/index.js';

const CLIENT = new URL('../client/', import.meta.url);
const CLIENT_DIR = fileURLToPath(CLIENT);
const ASSET_VER = Date.now().toString(36);

async function serveHtml(res, rel) {
  try {
    const html = (await readFile(join(CLIENT_DIR, rel), 'utf8')).replaceAll('/game/c/', `/game/c-${ASSET_VER}/`);
    const buf = Buffer.from(html, 'utf8');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-length': buf.length });
    res.end(buf);
  } catch {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end('{"code":"not_found"}');
  }
}

export function create({ isHost, readBody, json, links = () => ({}), setWan = null, dataDir = null }) {
  const entry = STORIES[0];
  const room = new Room(entry);
  const keys = new Map(); // client → key：第一次用这个 client 的人占住它，别人冒充不了

  // 存档：玩家的 client/key 也存，主机重开后大家用原来的浏览器刷新就回到自己的座位
  const store = dataDir ? saver(dataDir, entry.story.id) : null;
  const saved = store?.load(room.state.schema);
  if (saved) { for (const [k, v] of saved.keys || []) keys.set(k, v); room.restore(saved.state); }
  const save = () => store?.save(room.state, [...keys]);
  const fx = presence(room);
  room.onChange = () => { save(); fx.sync(); };
  room.onReset = () => store?.clear();
  if (store) process.on('exit', () => store.flush());

  const catalog = () => STORIES.map((s, idx) => {
    const firstCh = s.text.chapters[s.story.chapters[0]?.id];
    const cover = firstCh?.scene ? `/game/s/${firstCh.scene}` : '';
    const hasSave = idx === 0 && (room.state.phase !== 'lobby' || Object.values(room.state.party.pcs).some(p => p.client));
    return {
      id: s.story.id,
      title: s.text.title,
      players: s.story.pcs.length,
      chapters: s.story.chapters.length,
      cover,
      hasSave,
      phase: idx === 0 ? room.state.phase : 'lobby',
    };
  });

  const clientOf = (url, req) => {
    const id = String(url.searchParams.get('client') || req.headers['x-game-client'] || '');
    const key = String(url.searchParams.get('key') || req.headers['x-game-key'] || '');
    if (!/^[a-z0-9]{8,40}$/i.test(id) || key.length < 8) return null;
    if (!keys.has(id)) { keys.set(id, key); save(); }
    return keys.get(id) === key ? id : null;
  };

  async function handle(req, res, url) {
    const p = url.pathname.replace(/^\/game/, '') || '/';
    const host = isHost(req);
    if (p === '/' && req.method === 'GET') return serveHtml(res, 'player/index.html');
    if (p === '/host' && req.method === 'GET') {
      if (!host) { res.writeHead(302, { location: '/start' }); return res.end(); }
      return serveHtml(res, 'host/index.html');
    }
    const cm = /^\/c(?:-[a-z0-9]+)?\/(.+)$/i.exec(p);
    if (cm) return serveFile(res, CLIENT, cm[1], ['shared/', 'player/', 'platform/', ...(host ? ['host/'] : [])], req.headers.range);
    if (p.startsWith('/s/')) return serveFile(res, entry.dir, p.slice(3), entry.assets, req.headers.range);
    if (p === '/api/live') {
      const asHost = url.searchParams.get('role') === 'host';
      if (asHost && !host) return json(res, 403, { code: 'host_only' });
      const client = asHost ? 'host' : clientOf(url, req);
      if (!client) return json(res, 400, { code: 'bad_client' });
      res.socket?.setNoDelay?.(true);
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write('retry: 1500\n\n');
      let closed = false;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        room.leave(conn);
        if (!asHost) fx.leave(client);
      };
      const conn = {
        host: asHost, client, follow: url.searchParams.get('follow') || '', watch: url.searchParams.get('watch') === '1',
        send: m => {
          if (closed || res.writableEnded || res.destroyed) return cleanup();
          try { res.write('data: ' + JSON.stringify(m) + '\n\n'); } catch { cleanup(); }
        },
      };
      room.join(conn);
      const ping = setInterval(() => {
        if (closed || res.writableEnded || res.destroyed) return cleanup();
        try { res.write(': ping\n\n'); } catch { cleanup(); }
      }, 20000);
      req.on('close', cleanup);
      res.on('close', cleanup);
      return;
    }
    if (p === '/api/cmd' && req.method === 'POST') {
      let b; try { b = JSON.parse(await readBody(req, 4096)); } catch { return json(res, 400, { code: 'bad_json' }); }
      const asHost = b.host === true;
      if (asHost && !host) return json(res, 403, { code: 'host_only' });
      const client = asHost ? 'host' : clientOf(url, req);
      if (!client) return json(res, 400, { code: 'bad_client' });
      const r = room.apply(asHost ? { role: 'host', client: 'host' } : { role: 'player', client }, { type: b.type, args: b.args || {} });
      return json(res, r.error ? 409 : 200, r);
    }
    if (p === '/api/fx' && req.method === 'POST') {
      let b; try { b = JSON.parse(await readBody(req, 512)); } catch { return json(res, 400, { code: 'bad_json' }); }
      const client = clientOf(url, req);
      if (!client) return json(res, 400, { code: 'bad_client' });
      return json(res, 200, fx.input(client, b));
    }
    if (p === '/api/stories') {
      if (!host) return json(res, 403, { code: 'host_only' });
      return json(res, 200, { stories: catalog() });
    }
    if (p === '/api/links') {
      if (!host) return json(res, 403, { code: 'host_only' });
      return json(res, 200, links());
    }
    if (p === '/api/wan' && req.method === 'POST') {
      if (!host || !setWan) return json(res, 403, { code: 'host_only' });
      let b; try { b = JSON.parse(await readBody(req, 1024)); } catch { return json(res, 400, { code: 'bad_json' }); }
      const r = setWan(b.addr);
      return json(res, r.error ? 400 : 200, r.error ? { code: r.error } : links());
    }
    if (p === '/api/reset' && req.method === 'POST') {
      if (!host) return json(res, 403, { code: 'host_only' });
      room.reset();
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { code: 'not_found' });
  }

  // 主持人页还开着几个（原 server.js 靠这个判断窗口是不是关了）
  const hostCount = () => [...room.conns].filter(c => c.host).length;
  return { handle, room, hostCount, store, catalog };
}
