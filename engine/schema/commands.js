// 指令登记表：玩家端和主持人端只能发这些指令。
// who：host 主持人；seat 已入座的玩家；any 任何连接（还没入座也行）；system 只有服务器自己能发（计时器）
// args：参数名 → 类型（'string' | 'number' | 'boolean' | 'array' | 'id'），带 ? 的可以不写

export const COMMANDS = {
  'seat.claim':   { who: 'any',  args: { pc: 'id', name: 'string?' }, doc: '选一个角色并起名' },
  'seat.confirm': { who: 'any',  args: {}, doc: '确认自己选的角色' },
  'seat.release': { who: 'any',  args: {}, doc: '放弃自己选的角色' },
  'game.start':   { who: 'host', args: {}, doc: '三人都确认后开局' },
  'stage.next':   { who: 'host', args: {}, doc: '黑屏转场后继续' },
  'host.gotoChapter': { who: 'host', args: { id: 'id' }, doc: '主持人跳回段落存档点重开这一段' },

  'combo.propose':{ who: 'seat', args: { a: 'id', b: 'id' }, doc: '提议把两张卡组合' },
  'combo.vote':   { who: 'seat', args: { id: 'number', yes: 'boolean' }, doc: '同意或拒绝别人的提议' },
  'combo.expire': { who: 'system', args: { id: 'number' }, doc: '提议超时作废' },
  'token.order':  { who: 'seat', args: { order: 'array' }, doc: '调整收集到的密码片段的顺序' },
  'lock.try':     { who: 'seat', args: { lock: 'id', code: 'string' }, doc: '在密码盘上输入密码' },

  'hide.pick':    { who: 'seat', args: { spot: 'id' }, doc: '选一处藏身的地方' },
  'hide.lock':    { who: 'seat', args: { on: 'boolean' }, doc: '藏好了（或者改主意）' },
  'hide.smash':   { who: 'host', args: { spot: 'id' }, doc: '主持人砸一处' },

  'soup.ask':     { who: 'seat', args: { text: 'string' }, doc: '向主持人提一个问题' },
  'soup.answer':  { who: 'host', args: { qid: 'number', answer: 'id' }, doc: '主持人回答：是 / 不是 / 不重要' },
  'task.publish': { who: 'host', args: { task: 'id' }, doc: '发布一个隐藏任务' },
  'task.submit':  { who: 'seat', args: { task: 'id', text: 'string' }, doc: '填答案' },
  'task.judge':   { who: 'host', args: { task: 'id', pc: 'id', right: 'boolean' }, doc: '主持人判对错' },
  'truth.reveal': { who: 'host', args: {}, doc: '宣读汤底' },

  'kit.use':      { who: 'seat', args: { item: 'id' }, doc: '用掉自己道具栏里的一件道具（能用的才行，例如吃了回血）' },

  'journey.begin':  { who: 'any', args: { pc: 'id' }, doc: '开始某个人的个人线（本人或主持人）' },
  'journey.route':  { who: 'any', args: { route: 'id' }, doc: '个人线：选一条提升路线' },
  'journey.choose': { who: 'any', args: { choice: 'id' }, doc: '个人线：在这一节里做选择' },
  'journey.give':   { who: 'any', args: { item: 'id' }, doc: '个人线：这个选项要用道具，把道具拿出来' },
  'journey.next':   { who: 'any', args: {}, doc: '个人线：继续（下一节 / 回到选人）' },

  'combat.prompt':  { who: 'any', args: { yes: 'boolean' }, doc: '战斗：被问到的人拍板（推不推门、要不要重掷、用不用道具）；主持人可以替他点' },
  'combat.propose': { who: 'any', args: { kind: 'id', id: 'id' }, doc: '战斗：对主动技能 / 道具发起提案，全员同意才执行' },
  'combat.vote':    { who: 'seat', args: { id: 'number', yes: 'boolean' }, doc: '战斗：同意或拒绝别人的提案' },
  'combat.expire':  { who: 'system', args: { id: 'number' }, doc: '战斗：提案超时作废' },
  'combat.tool':    { who: 'any', args: { tool: 'id', target: 'id' }, doc: '战斗：提案通过后，拿出道具选目标：一个人（角色 ID）或对手（foe）' },
  'combat.hostRevive': { who: 'host', args: { pc: 'id' }, doc: '战斗（押骰）：主持人复活一个倒下的玩家，给他 1 点生命（下一回合再参与），不限次数' },
  'combat.hostRewind': { who: 'host', args: {}, doc: '战斗（押骰）：主持人把这一回合回溯到还没开始选择时，整回合重来' },
  'slots.fighter':  { who: 'any', args: { pc: 'id' }, doc: '挑洞：定谁出战' },
  'slots.hit':      { who: 'any', args: { slot: 'number' }, doc: '挑洞：出战的人（或主持人）挑一格' },
  'quiz.next':      { who: 'any', args: {}, doc: '问答：出下一题' },
  'quiz.answer':    { who: 'seat', args: { opt: 'number' }, doc: '问答：暗中作答（只能自己答）' },
  'wager.vote':     { who: 'seat', args: { choice: 'id?', stake: 'number?' }, doc: '押骰：投票（押法和注额）；不用押的回合只是确定' },
  'wager.roll':     { who: 'any', args: { face: 'number?' }, doc: '押骰：轮到的人掷骰（能定点数的写 face）' },
  'wager.next':     { who: 'any', args: {}, doc: '押骰：下一回合' },
};

const TYPE = {
  string: v => typeof v === 'string' && v.length <= 400,
  number: v => Number.isInteger(v),
  boolean: v => typeof v === 'boolean',
  array: v => Array.isArray(v) && v.length <= 40,
  id: v => typeof v === 'string' && /^[a-z0-9][a-z0-9.\-_|*]{0,63}$/i.test(v),
};

// 返回错误说明（只给开发和主持人日志看），没问题返回 null
export function checkCommand(cmd) {
  if (!cmd || typeof cmd !== 'object') return '指令不是对象';
  const def = COMMANDS[cmd.type];
  if (!def) return `没登记的指令：${cmd.type}`;
  const args = cmd.args || {};
  for (const [k, t] of Object.entries(def.args)) {
    const opt = t.endsWith('?'), tt = opt ? t.slice(0, -1) : t;
    if (args[k] == null) { if (!opt) return `${cmd.type} 缺参数 ${k}`; continue; }
    if (!TYPE[tt](args[k])) return `${cmd.type} 参数 ${k} 类型不对`;
  }
  for (const k of Object.keys(args)) if (!(k in def.args)) return `${cmd.type} 多了参数 ${k}`;
  return null;
}
