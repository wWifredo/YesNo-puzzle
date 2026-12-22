const { check } = require('./validation');
const { library } = require('./packs');

// 权限检查必须早于版本比较。玩家可见的字段在这里逐项列出。
function view(data, host, token, version, seen) {
  const r = data.room;
  const me = r?.players.find(p => p.token === token);
  check(host || me, '房间已关闭或身份已失效，请重新加入', 401);
  if (seen === version) return { version:seen };
  const result = { version, room:null };
  const puzzles = library(data.extra);
  if (host) Object.assign(result, { library:puzzles, address:data.address });
  if (!r) return result;

  const { title, surface, tag, difficulty, cover, truth, chapters, clues } = puzzles.find(p => p.title === r.title);
  result.room = {
    id:r.id, title, surface, tag, difficulty, cover,
    players:r.players.map(p => p.name), me:me?.name, questions:r.soup.log,
    sent:r.sent, revealed:r.revealed
  };
  if (r.revealed || host) result.room.truth = truth;
  if (chapters) {
    result.room.pages = chapters.slice(0,r.revealed ? chapters.length : r.act).map(({title,page})=>({title,page}));
  }
  if (host) Object.assign(result.room, { code:r.code, clues, note:r.note || '', cleared:r.cleared || [] });
  return result;
}

module.exports = { view };
