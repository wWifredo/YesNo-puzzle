// 效果和条件的登记表。新增效果或条件：先在这里登记，再写处理函数，再写测试。
// 剧本数据里的每个效果 / 条件都必须能在这里找到，校验器（tests/schema）会扫一遍所有剧本。
//
// 写法：{ 名字: { args: { 参数名: '类型说明' }, doc: '做什么' } }
// 参数类型：'card' 卡片 ID，'pc' 角色 ID（或 'actor' / 'others'），'flag' 旗标名，'number'，'string'，'lock' 密码锁 ID，'skill' 技能 ID，'item' 道具 ID

export const EFFECTS = {
  gain:    { args: { card: 'card' }, doc: '队伍得到一张卡（道具、线索、地点）' },
  lose:    { args: { card: 'card', how: 'string?', silent: 'boolean?' }, doc: '队伍失去一张卡。how：gone 不见了 / broken 坏了；silent：不播报（放回、锁起来的东西，下次想用才发现没了）' },
  hp:      { args: { pc: 'pc', delta: 'number' }, doc: '改生命。pc 可以是角色 ID、actor（发起人）、others（发起人以外的人）' },
  free:    { args: { pc: 'pc' }, doc: '角色脱困，可以行动' },
  flag:    { args: { flag: 'flag' }, doc: '记下一个旗标' },
  token:   { args: { group: 'string', value: 'string', card: 'card' }, doc: '收集一个密码片段（同时得到对应的卡）' },
  openLock:{ args: { lock: 'lock' }, doc: '给发起人打开一个密码锁的输入盘' },
  respawn: { args: { card: 'card', after: 'number', unlessToken: 'string?' }, doc: '这张卡在之后第 N 次组合结算后回到队伍里' },
  hostNote:{ args: { note: 'string' }, doc: '给主持人一条提示（只主持人看得到）' },
  stageDone:{ args: {}, doc: '当前阶段结束，进入下一阶段' },
  learn:   { args: { pc: 'pc', skill: 'skill' }, doc: '角色领悟一个技能（技能自带的生命加成同时生效）。pc 可以是 actor' },
  give:    { args: { pc: 'pc', item: 'item' }, doc: '角色得到一件道具，放进他自己的道具栏（装备类的生命加成同时生效）' },
  take:    { args: { pc: 'pc', item: 'item', how: 'string?' }, doc: '从角色的道具栏拿走一件道具。how：used 用掉 / returned 还回去 / became 化成了技能' },
};

export const CONDITIONS = {
  has:     { args: { card: 'card' }, doc: '队伍有这张卡' },
  notHas:  { args: { card: 'card' }, doc: '队伍没有这张卡' },
  free:    { args: { pc: 'pc' }, doc: '这个角色已经脱困' },
  trapped: { args: { pc: 'pc' }, doc: '这个角色还被困着' },
  flag:    { args: { flag: 'flag' }, doc: '旗标已经记下' },
  notFlag: { args: { flag: 'flag' }, doc: '旗标还没记下' },
  token:   { args: { group: 'string', value: 'string' }, doc: '这个密码片段已经收集到' },
  actor:   { args: { pc: 'pc' }, doc: '这次组合是这个角色发起的（同一对卡，谁发起结果不同）' },
  knows:   { args: { pc: 'pc', skill: 'skill' }, doc: '角色已经领悟了这个技能' },
  holds:   { args: { pc: 'pc', item: 'item' }, doc: '角色的道具栏里有这件道具' },
};

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);

// 校验一个效果；返回错误列表（空表示没问题）
export function checkEffect(e, where = '') {
  if (!isObj(e)) return [`${where} 效果不是对象`];
  const keys = Object.keys(e);
  if (keys.length !== 1) return [`${where} 一个效果只能写一种：${keys.join(',')}`];
  const [name] = keys, def = EFFECTS[name];
  if (!def) return [`${where} 没登记的效果：${name}`];
  return checkArgs(def.args, e[name], `${where} ${name}`);
}

export function checkCondition(c, where = '') {
  if (c == null) return [];
  if (Array.isArray(c)) return c.flatMap((x, i) => checkCondition(x, `${where}[${i}]`));
  if (!isObj(c)) return [`${where} 条件不是对象`];
  const keys = Object.keys(c);
  if (keys.length !== 1) return [`${where} 一个条件只能写一种：${keys.join(',')}`];
  const [name] = keys, def = CONDITIONS[name];
  if (!def) return [`${where} 没登记的条件：${name}`];
  return checkArgs(def.args, c[name], `${where} ${name}`);
}

function checkArgs(spec, val, where) {
  if (!isObj(val)) return Object.keys(spec).length ? [`${where} 参数要写成对象`] : [];
  const errs = [];
  for (const [k, t] of Object.entries(spec)) if (!t.endsWith('?') && val[k] == null) errs.push(`${where} 缺参数 ${k}`);
  for (const k of Object.keys(val)) if (!(k in spec)) errs.push(`${where} 多了参数 ${k}`);
  return errs;
}
