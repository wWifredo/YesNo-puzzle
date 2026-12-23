const { randomBytes } = require('node:crypto');
const soup = require('../engine/modules/soup.js').default;
const { check, field, publicAddress } = require('./validation');
const { builtins, importPack, defaultScoreBase } = require('./packs');
const store = require('./store');
const { view:roomView } = require('./view');

const answers = ['是','否','无关'];
// 每个基准扣 20 分。低于 20 分后平滑递减，长局仍能靠少提问拿更高分。
function teamScore(count,base) {
  const deduction = 20 * count / base;
  return deduction <= 80 ? 100 - deduction : 400 / (deduction - 60);
}
const secret = () => randomBytes(24).toString('hex');
const newRoom = previous => ({
  id:secret().slice(0,20),
  code:previous?.code ?? randomBytes(5).toString('hex').toUpperCase(),
  players:previous?.players ?? []
});

function game(dir, now = Date.now, catalog = []) {
  let data = store.load(dir);
  for (const story of data.extra) story.scoreBase ??= defaultScoreBase;
  const included = builtins(catalog,data.extra);
  const library = () => included.concat(data.extra);
  if (data.room?.catalogTitle) {
    const story = included[catalog.findIndex(p=>p.title.trim()===data.room.catalogTitle)];
    if (story) data.room.title = story.title;
    else data.room = null;
  }
  for (const p of data.room?.players || []) p.seat ??= secret().slice(0,20);
  const active = new Map();
  const current = () => library().find(p => p.title === data.room.title);
  const revision = secret().slice(0,10);
  let count = 0;
  const version = () => revision + '-' + count;
  const hostKey = secret();
  let ticket = secret();

  function login(input) {
    check(ticket && input === ticket, '请从 Windows 客户端启动', 403);
    ticket = null;
    return hostKey;
  }

  function view(host, token, seen) {
    const time = now();
    const presence = (data.room?.players || []).map(p => {
      if (!host && p.token === token) active.set(token,time);
      const age = time - (active.get(p.token) ?? -Infinity);
      return age < 10000 ? '在线' : age < 60000 ? '暂离' : '离线';
    });
    // 心跳不写存档，也不让每次轮询都重新下载剧本。
    const stamp = version() + '-' + presence.map(s=>s[0]).join('');
    return roomView(data, host, token, stamp, seen, presence, library);
  }

  function remove(r,player) {
    r.players = r.players.filter(p => p !== player);
    for (const q of r.soup?.log || []) if (q.pc === player.name) q.departed = true;
  }

  function note(r,text) {
    check(typeof text === 'string' && text.length <= 12000,'笔记超过字数上限');
    r.note = text;
  }

  function change(host, token, action, body) {
    const r = data.room;
    if (action === 'join' && !host) {
      check(r && r.code === body.code, '邀请码错误或房间已关闭',403);
      const name = field(body.name, 16, '昵称');
      check(!r.players.some(p => p.name === name), '这个昵称已有人使用');
      check(r.players.length < 48, '房间已满');
      const player = {name,token:secret(),seat:secret().slice(0,20)};
      r.players.push(player);
      return { token:player.token };
    }
    const player = r?.players.find(p => p.token === token);
    if (action === 'leave' && player && !host) {
      return remove(r,player);
    }
    check(host || (action === 'ask' && player), '没有操作权限',403);
    if (action === 'address') {
      data.address = publicAddress(body.address);
      if (!r && data.address) data.room = {...newRoom(),waiting:true};
      return;
    }
    if (action === 'import') return importPack(data.extra, body.pack, included);
    check(body.id === (r?.id ?? null), '本局已经切换，请刷新后再试',409);
    if (action === 'start') {
      check(!r || r.waiting || r.revealed, '请先揭晓本局汤底');
      check(!r?.title || r.revealed || body.replace===true, '请先确认是否结束暂停中的剧本',409);
      const puzzle = Number.isInteger(body.index) && library()[body.index];
      check(puzzle, '请选题');
      data.room = { ...newRoom(r), title:puzzle.title, sent:[], revealed:false, act:1, cleared:[] };
      if (body.index<included.length) data.room.catalogTitle = catalog[body.index].title.trim();
      soup.init(data.room);
      return;
    }
    check(r, '请先开房');
    if (action === 'close') { data.room = null; return; }
    if (action === 'kick') {
      const target = r.players.find(p => p.seat === body.seat);
      check(target,'该玩家已离开，请重新查看名单',409);
      return remove(r,target);
    }
    if (action === 'resume') {
      check(r.waiting && r.title,'没有暂停的剧本');
      r.waiting = false;
      r.id = secret().slice(0,20);
      return;
    }
    check(!r.waiting, '请等待主持人选择剧本');
    if (action === 'pause') {
      if (body.note !== undefined) note(r,body.note);
      r.bookId ??= r.id;
      r.id = secret().slice(0,20);
      r.waiting = true;
      return;
    }
    if (action === 'note') return note(r,body.text);
    check(!r.revealed, '本局已经揭晓');
    const ctx = {
      stage:() => ({module:'soup'}), state:r, pc:player?.name,
      chapter:() => ({soup:{answers}}), emit() {}
    };
    if (action === 'ask' && !host) {
      const error = soup.commands['soup.ask'](ctx, {text:field(body.text,120,'问题')});
      check(!error,'请等待上个问题得到回答');
    } else if (action === 'answer') {
      const error = soup.commands['soup.answer'](ctx, {qid:body.qid, answer:body.answer});
      check(!error,'问题已回答或答案无效');
      if (current().endings) {
        // 一次同步可能收到几条回答。公开实际答序，轮次含义只在主持端显示。
        const log = r.soup.log;
        log.find(q=>q.qid===body.qid).order = log.filter(q=>q.answer).length;
      }
    } else if (action === 'advance') {
      check(body.act === r.act && r.act < current().chapters?.length, '幕次已更新或已经到达终幕',409);
      r.act++;
    } else if (action === 'point') {
      check(Number.isInteger(body.index) && current().clues[body.index]?.act <= r.act && typeof body.done === 'boolean', '推理点无效');
      r.cleared = r.cleared.filter(i => i !== body.index);
      if (body.done) r.cleared.push(body.index);
    } else if (action === 'hint') {
      const clue = current().clues[body.index];
      check(body.important === undefined || typeof body.important === 'boolean','线索类型无效');
      check(Number.isInteger(body.index) && clue && !r.sent.some(x => x.index === body.index), '线索无效或已经发出');
      check(!clue.act || clue.act <= r.act, '请先开启对应幕次');
      check(r.soup.log.some(q => q.qid === body.qid && q.answer), '请先回答对应的问题');
      const sent = {qid:body.qid, index:body.index, text:clue.text};
      if (body.important) sent.important = true;
      r.sent.push(sent);
    } else if (action === 'reveal') {
      check(body.solved === undefined || typeof body.solved === 'boolean','请确认是否猜中');
      if (body.ending !== undefined) {
        check(current().endings && ['normal','reverse'].includes(body.ending),'结局无效');
        r.ending = body.ending;
      }
      const {scoreBase} = current();
      r.result = {scoreBase, score:(r.ending || body.solved) ? teamScore(r.soup.log.length,scoreBase) : null};
      r.revealed = true;
    } else check(false,'不支持的操作');
  }

  function save(...args) {
    const previous = structuredClone(data);
    try {
      const result = change(...args);
      store.write(dir, data);
      if (result?.token) active.set(result.token,now());
      if (active.size > (data.room?.players.length ?? 0)) {
        for (const key of active.keys()) if (!data.room?.players.some(p=>p.token===key)) active.delete(key);
      }
      count++;
      return result ?? {};
    } catch (e) {
      data = previous;
      throw e;
    }
  }
  return { view, save, ticket, login, isHost:key => key === hostKey };
}
module.exports = { game, check };
