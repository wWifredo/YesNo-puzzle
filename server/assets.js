// 只读的静态文件：客户端代码、剧本素材（图片、音乐）。路径只能落在允许的目录里。

import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { normalize, join, extname, sep } from 'node:path';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

// base：允许的根目录；allow：根目录下允许的子目录前缀（空表示整个根目录）
export async function serveFile(res, base, rel, allow = ['']) {
  const root = fileURLToPath(base);
  const clean = normalize(decodeURIComponent(rel)).replace(/^([/\\])+/, '');
  if (clean.startsWith('..') || !allow.some(a => clean.split(sep).join('/').startsWith(a))) return notFound(res);
  const file = join(root, clean);
  if (!file.startsWith(root)) return notFound(res);
  try {
    if (!(await stat(file)).isFile()) return notFound(res);
    const buf = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': extname(file) === '.html' ? 'no-store' : 'max-age=3600', 'content-length': buf.length });
    res.end(buf);
  } catch { notFound(res); }
}

function notFound(res) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"code":"not_found"}'); }
