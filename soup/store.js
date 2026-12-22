const fs = require('node:fs');
const path = require('node:path');

function load(dir) {
  fs.mkdirSync(dir, {recursive:true});
  const file = path.join(dir,'table.json');
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : { extra:[], address:'', room:null };
  // 老版本前四个下标属于已移除的短汤，先识别旧房间再调整题库。
  const old = data.room;
  const retired = p => p?.title === '只亮了一秒' && p.surface?.startsWith('老人每天傍晚都要盯着对面楼顶那块广告牌。');
  if (old && !old.title) {
    const imported = data.extra[old.index - 4];
    if (imported && !retired(imported)) old.title = imported.title;
    else {
      data.retiredRoom = old;
      data.room = null;
    }
  }
  data.extra = data.extra.filter(p => !retired(p));
  return data;
}

function write(dir, data) {
  const file = path.join(dir,'table.json');
  fs.writeFileSync(file+'.tmp', JSON.stringify(data));
  fs.renameSync(file+'.tmp', file);
}

module.exports = { load, write };
