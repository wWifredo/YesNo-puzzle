// 只读的静态文件：客户端代码、剧本素材（图片、音乐）。路径只能落在允许的目录里。

import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { normalize, join, extname, sep } from 'node:path';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

// base：允许的根目录；allow：根目录下允许的子目录前缀（空表示整个根目录）
export async function serveFile(res, base, rel, allow = [''], range = null) {
  const root = fileURLToPath(base);
  let decoded;
  try { decoded = decodeURIComponent(rel); } catch { return notFound(res); }
  const clean = normalize(decoded).replace(/^([/\\])+/, '');
  if (clean.startsWith('..') || !allow.some(a => clean.split(sep).join('/').startsWith(a))) return notFound(res);
  const file = join(root, clean);
  if (!file.startsWith(root)) return notFound(res);
  try {
    if (!(await stat(file)).isFile()) return notFound(res);
    let buf = await readFile(file);
    let ext = extname(file).toLowerCase();
    // 过渡格式：二进制图片无法直传进仓库时，以 base64 文本存放在 source/images-b64/（.b64，单行无换行），
    // 这里解码回 JPEG 按图片伺服；将来能直传图片后删掉这段即可。
    if (ext === '.b64' && clean.split(sep).join('/').startsWith('source/images-b64/')) {
      buf = Buffer.from(buf.toString('utf8').replace(/\s+/g, ''), 'base64');
      ext = '.jpg';
    }
    const cc = ext === '.html' ? 'no-store' : (ext === '.js' || ext === '.css' || ext === '.json') ? 'no-cache' : 'max-age=3600';
    const headers = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': cc, 'accept-ranges': 'bytes' };
    if (range && buf.length > 0) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (m && (m[1] !== '' || m[2] !== '')) {
        let start = m[1] === '' ? Math.max(0, buf.length - Number(m[2])) : Number(m[1]);
        let end = m[2] === '' ? buf.length - 1 : Math.min(buf.length - 1, Number(m[2]));
        if (m[1] === '') end = buf.length - 1;
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= buf.length) {
          res.writeHead(416, { 'content-range': `bytes */${buf.length}` });
          return res.end();
        }
        const chunk = buf.subarray(start, end + 1);
        res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${buf.length}`, 'content-length': chunk.length });
        return res.end(chunk);
      }
    }
    res.writeHead(200, { ...headers, 'content-length': buf.length });
    res.end(buf);
  } catch { notFound(res); }
}

function notFound(res) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"code":"not_found"}'); }
