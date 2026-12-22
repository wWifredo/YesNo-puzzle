const { randomBytes } = require('node:crypto');
const soup = require('../engine/modules/soup.js').default;
const { check, field, publicAddress } = require('./validation');
const { library, importPack } = require('./packs');
const store = require('./store');
const { view:roomView } = require('./view');

const answers = ['是','否','无关'];
const secret = () => randomBytes(24).toString('hex');

function game(dir) {
  let data = store.load(dir);
  const current = () => library(data.extra).find(p => p.title === data.room.title);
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
    return roomView(data, host, token, version(), seen);
  }

  function change(host, token, action, body) {
    const r = data.room;
    if (action === 'join' && !host) {
      check(r && r.code === body.code, '邀请码错误或房间已关闭',403);
      const name = field(body.name, 16, '昵称');
      check(!r.players.some(p => p.name === name), '这个昵称已有人使用');
      check(r.players.length < 48, '房间已满');
      const player = {name,token:secret()};
      r.players.push(player);
      return { token:player.token };
    }
    const player = r?.players.find(p => p.token === token);
    if (action === 'leave' && player && !host) {
      r.players = r.players.filter(p => p !== player);
      return;
    }
    check(host || (action === 'ask' && player), '没有操作权限',403);
    if (action === 'address') {
      data.address = publicAddress(body.address);
      return;
    }
    if (action === 'import') return importPack(data.extra, body.pack);
    check(body.id === (r?.id ?? null), '本局已经切换，请刷新后再试',409);
    if (action === 'start') {
      check(!r || r.revealed, '请先揭晓本局汤底');
      const puzzle = Number.isInteger(body.index) && library(data.extra)[body.index];
      check(puzzle, '请选题');
      data.room = { id:secret().slice(0,20), title:puzzle.title, code:r?.code ?? randomBytes(5).toString('hex').toUpperCase(),
        players:r?.players ?? [], sent:[], revealed:false, act:1, cleared:[] };
      soup.init(data.room);
      return;
    }
    check(r, '请先开房');
    if (action === 'close') { data.room = null; return; }
    if (action === 'note') {
      check(typeof body.text === 'string' && body.text.length <= 12000,'笔记超过字数上限');
      r.note = body.text;
      return;
    }
    check(!r.revealed, '本局已经揭晓');
    const ctx = {
      stage:() => ({module:'soup'}), state:r, pc:player?.name,
      chapter:() => ({soup:{answers}}), emit() {}
    };
    if (action === 'ask' && !host) {
      check(r.soup.log.length < 500, '本局提问已达上限');
      const error = soup.commands['soup.ask'](ctx, {text:field(body.text,120,'问题')});
      check(!error,'请等待上个问题得到回答');
    } else if (action === 'answer') {
      const error = soup.commands['soup.answer'](ctx, {qid:body.qid, answer:body.answer});
      check(!error,'问题已回答或答案无效');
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
      r.revealed = true;
    } else check(false,'不支持的操作');
  }

  function save(...args) {
    const previous = structuredClone(data);
    try {
      const result = change(...args);
      store.write(dir, data);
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
