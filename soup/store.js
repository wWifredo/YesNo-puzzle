const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// 原生版首次读取旧存档，之后只写自己的文件，旧版仍能读取原件。
const nativeFile = dir => path.join(dir, 'native-table.json');

function load(dir) {
  fs.mkdirSync(dir, {recursive:true});
  const file = fs.existsSync(nativeFile(dir)) ? nativeFile(dir) : path.join(dir,'table.json');
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : { extra:[], address:'', room:null };
  // 老版本前四个下标属于已移除的短汤，先识别旧房间再调整题库。
  const old = data.room;
  const retired = p => p?.title === '只亮了一秒' && p.surface?.startsWith('老人每天傍晚都要盯着对面楼顶那块广告牌。');
  if (old && !old.title && !old.waiting) {
    const imported = data.extra[old.index - 4];
    if (imported && !retired(imported)) old.title = imported.title;
    else data.room = null;
  }
  data.extra = data.extra.filter(p => !retired(p));
  // 只识别原封不动的旧示例。用户改编过的同名题仍保留。
  data.extra = data.extra.filter(p=>createHash('sha256').update(JSON.stringify(p)).digest('hex') !== 'bb051cb5ccd6c6f52eac7682a92bb9b6604241e053aa77acc05b54b425e727e1');
  if (data.room?.title && !data.room.catalogTitle && !data.extra.some(p=>p.title===data.room.title)) data.room=null;
  return data;
}

function write(dir, data) {
  const file = nativeFile(dir);
  fs.writeFileSync(file+'.tmp', JSON.stringify(data));
  fs.renameSync(file+'.tmp', file);
}

module.exports = { load, write };
