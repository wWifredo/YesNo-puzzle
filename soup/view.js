const { check } = require('./validation');

// 权限检查必须早于版本比较。玩家可见的字段在这里逐项列出。
function view(data, host, token, version, seen, presence, library) {
  const r = data.room;
  const me = r?.players.find(p => p.token === token);
  check(host || me, '房间已关闭或身份已失效，请重新加入', 401);
  if (seen === version) return { version:seen };
  const result = { version, room:null };
  const puzzles = library();
  if (host) Object.assign(result, { library:puzzles, address:data.address });
  if (!r) return result;

  result.room = { id:r.id, players:r.players.map(p => p.name), presence, me:me?.name };
  if (host) Object.assign(result.room,{code:r.code,seatIds:r.players.map(p=>p.seat)});
  if (r.waiting) {
    result.room.waiting = true;
    if (r.title) result.room.paused = host ? {title:r.title,act:r.act,revealed:r.revealed} : true;
    return result;
  }
  if (r.bookId) result.room.bookId = r.bookId;
  const { title, surface, tag, difficulty, cover, truth, chapters, clues, endings } = puzzles.find(p => p.title === r.title);
  Object.assign(result.room, {
    title, surface, tag, difficulty, cover, questions:r.soup.log, sent:r.sent, revealed:r.revealed
  });
  if (r.revealed && r.result) result.room.result = r.result;
  if (host && endings && !r.revealed)
    result.room.phase = r.soup.log.filter(q=>q.answer).length % 2 ? '反' : '正';
  if (r.revealed || host) {
    const ending = r.revealed && r.ending && endings?.[r.ending];
    result.room.truth = ending ? truth + '\n\n' + ending : truth;
  }
  if (chapters) {
    result.room.pages = chapters.slice(0,r.revealed ? chapters.length : r.act).map(({title,page})=>({title,page}));
  }
  if (host) Object.assign(result.room, { clues, note:r.note || '', cleared:r.cleared || [] });
  return result;
}

module.exports = { view };
