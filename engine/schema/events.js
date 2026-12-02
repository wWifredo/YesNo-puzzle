// 事件登记表：引擎结算后只发这些“语义事件”，不发句子。
// 句子由服务器按剧本的文案表挑（见 server/text.js），可见范围由服务器按 to 分发。
// to：all 所有人；host 只有主持人；players 所有玩家和旁观者；actor 发起这条指令的人；其余写角色 ID

export const EVENTS = {
  'stage.enter':     { to: 'all',  doc: '进入一个阶段（转场、玩法、结尾）' },
  'combo.proposed':  { to: 'all',  doc: '有人提议组合两张卡' },
  'combo.cancelled': { to: 'all',  doc: '提议作废：有人拒绝或超时' },
  'combo.refused':   { to: 'actor', doc: '这个组合现在做不了（被困、用了别人的角色卡）' },
  'combo.result':    { to: 'all',  doc: '组合结算' },
  'tokens.complete': { to: 'all',  doc: '一组密码片段集齐了' },
  'party.revive':    { to: 'all',  doc: '有人倒下，同伴凑生命把他拉回来' },
  'lock.prompt':     { to: 'actor', doc: '打开密码盘' },
  'lock.fail':       { to: 'actor', doc: '密码不对' },
  'lock.opened':     { to: 'all',  doc: '密码锁打开' },
  'hide.round':      { to: 'all',  doc: '新一轮藏匿开始' },
  'hide.smash':      { to: 'all',  doc: '主持人砸了一处' },
  'hide.done':       { to: 'all',  doc: '藏匿结束，结算奖励' },
  'soup.asked':      { to: 'all',  doc: '有人提问' },
  'soup.answered':   { to: 'all',  doc: '主持人回答' },
  'task.published':  { to: 'all',  doc: '主持人发布了一个隐藏任务' },
  'task.submitted':  { to: 'all',  doc: '有人填了答案' },
  'task.judged':     { to: 'all',  doc: '主持人判了一份答案' },
  'task.done':       { to: 'all',  doc: '三人都答对，揭晓这一部分' },
  'truth.revealed':  { to: 'all',  doc: '主持人宣读了汤底' },
  'host.note':       { to: 'host', doc: '给主持人的提示' },
};
