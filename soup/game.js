const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const soup = require('../engine/modules/soup.js').default;
const originals = require('./packs/首辑.json').map(validate);

const answers = ['是','否','无关'];
const secret = () => randomBytes(24).toString('hex');

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

function field(value, max, label) {
  check(typeof value === 'string' && value.trim() && value.length <= max, label + '应为 1 至 ' + max + ' 个字符');
  return value.trim();
}

function validate(item) {
  check(item && Array.isArray(item.clues) && item.clues.length <= 20, '每道题需要 clues 数组，最多 20 条线索');
  let story;
  if (item.chapters !== undefined) {
    check(Array.isArray(item.chapters) && item.chapters.length >= 1 && item.chapters.length <= 10, '分幕题需要 1 至 10 幕');
    story = {
      minutes:field(item.minutes, 16, '预计时长'),
      cast:field(item.cast, 1500, '人物关系'),
      timeline:field(item.timeline, 3000, '时间线'),
      chapters:item.chapters.map(c => ({
        title:field(c?.title,32,'幕名'), page:field(c?.page,1500,'幕内材料'), guide:field(c?.guide,1500,'主持提示')
      }))
    };
  }
  return {
    ...story,
    title: field(item.title, 32, '标题'),
    tag: field(item.tag ?? '定制', 8, '分类'),
    difficulty: field(item.difficulty ?? '进阶', 6, '难度'),
    cover: [0,1,2,3].includes(item.cover) ? item.cover : 4,
    surface: field(item.surface, 1500, '汤面'),
    truth: field(item.truth, 5000, '汤底'),
    clues: item.clues.map(c => {
      check(Array.isArray(c?.keys) && c.keys.length <= 20, '每条线索需要 keys 数组，最多 20 个关键词');
      const clue = { keys:c.keys.map(k => field(k, 20, '关键词')), text:field(c.text, 240, '线索') };
      if (story) {
        check(Number.isInteger(c.act) && c.act >= 1 && c.act <= story.chapters.length,'线索所属幕次无效');
        clue.act = c.act;
        clue.point = field(c.point,120,'推理点');
      }
      return clue;
    })
  };
}

function publicAddress(input) {
  if (input === '') return '';
  const raw = field(input, 255, '公网地址');
  let url;
  try { url = new URL(raw.includes('://') ? raw : 'https://' + raw); } catch {}
  check(url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
    !url.search && !url.hash && ['/', '/game','/game/'].includes(url.pathname), '请填穿透域名或完整的 HTTP(S) 地址，不含额外路径和参数');
  return url.origin;
}

function game(dir) {
  fs.mkdirSync(dir, {recursive:true});
  const file = path.join(dir,'table.json');
  let data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : { extra:[], address:'', room:null };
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
  const library = () => [...originals, ...data.extra];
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
    const r = data.room;
    const me = r?.players.find(p => p.token === token);
    check(host || me, '房间已关闭或身份已失效，请重新加入', 401);
    if (seen === version()) return { version:seen };
    const result = { version:version(), room:null };
    if (host) Object.assign(result, { library:library(), address:data.address });
    if (r) {
      const { title, surface, tag, difficulty, cover, truth, chapters, clues } = current();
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
    }
    return result;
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
    if (action === 'import') {
      const list = Array.isArray(body.pack) ? body.pack : [body.pack];
      check(list.length > 0 && list.length <= 50 && data.extra.length + list.length <= 500, '一次可导入 1 至 50 题，题库最多增加 500 题');
      const names = new Set(library().map(item => item.title));
      const items = list.map(validate);
      for (const item of items) {
        check(!names.has(item.title), '标题重复，未导入任何题目：' + item.title);
        names.add(item.title);
      }
      data.extra.push(...items);
      return { imported:items.length };
    }
    check(body.id === (r?.id ?? null), '本局已经切换，请刷新后再试',409);
    if (action === 'start') {
      check(!r || r.revealed, '请先揭晓本局汤底');
      check(Number.isInteger(body.index) && library()[body.index], '请选题');
      data.room = { id:secret().slice(0,20), title:library()[body.index].title, code:r?.code ?? randomBytes(5).toString('hex').toUpperCase(),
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
      check(Number.isInteger(body.index) && clue && !r.sent.some(x => x.index === body.index), '线索无效或已经发出');
      check(!clue.act || clue.act <= r.act, '请先开启对应幕次');
      check(r.soup.log.some(q => q.qid === body.qid && q.answer), '请先回答对应的问题');
      r.sent.push({qid:body.qid, index:body.index, text:clue.text});
    } else if (action === 'reveal') {
      r.revealed = true;
    } else check(false,'不支持的操作');
  }
  function save(...args) {
    const previous = structuredClone(data);
    try {
      const result = change(...args);
      fs.writeFileSync(file+'.tmp', JSON.stringify(data));
      fs.renameSync(file+'.tmp', file);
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
