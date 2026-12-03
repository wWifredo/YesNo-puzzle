// 战斗挂接登记表：剧本把“谁有某个技能 / 道具 → 战斗里发生什么”写成一条条挂接（hook），这里登记每种挂接能做什么。
// 新增一种挂接：先在这里登记，再在 engine/modules/combat/ 里写处理，再写测试。
//
// 一条挂接：{ id, by, pc, act, ...参数 }
//   id   稳定 ID（文案按它挑横幅和句子）
//   by   技能或道具的 ID（可以是数组：有其中任意一个就算；横幅名字用他有的第一个）
//   pc   谁身上的
//   act  下面登记的一种
// 可选：unless（他还有这个技能 / 道具时不生效）、source / from / tag（只对这类伤害生效）
//
// phase：挂在伤害管线的哪一段
//   hurt   扣血之前（躲开、转走、免疫、减半、抵消）
//   after  扣血之后（波及别人、给队友回血）
//   death  生命见底时的救人链（按顺序，救回来就停）
//   rescued 有人被救回来时（额外加生命）
//   start  这一战开始时；win 这一战赢了时
//   reveal / picks / attack / cache：挑洞玩法；sit / agree / bear：问答玩法；fix / reroll / undo：押骰玩法

export const ACTS = {
  dodge:    { phase: 'hurt',   args: { chance: 'number' }, doc: '按概率躲开这次伤害' },
  redirect: { phase: 'hurt',   args: { chance: 'number' }, doc: '按概率把这次伤害转给对手' },
  immune:   { phase: 'hurt',   args: {}, doc: '对符合 source / from / tag 的伤害免疫' },
  halve:    { phase: 'hurt',   args: {}, doc: '伤害减半（向下取整），减到 0 就没事' },
  negate:   { phase: 'hurt',   args: { chance: 'number', limit: 'number?' }, doc: '按概率抵消这次伤害；limit：这一战最多生效几次' },
  lethal:   { phase: 'hurt',   args: {}, doc: '这一下会致命时躲开（这一战一次）' },
  splash:   { phase: 'after',  args: { to: 'pcs', n: 'number|same', foe: 'boolean?', once: 'fight|round?' }, doc: '受伤后让别人（others 或列出的角色）和对手也受伤，不再触发他们的挂接' },
  mend:     { phase: 'after',  args: { n: 'number' }, doc: '受伤后给生命最低的队友回血' },
  revive:   { phase: 'death',  args: { hp: 'number', chance: 'number?', once: 'boolean?' }, doc: '按概率以 hp 点生命回来；once：这一战只判一次' },
  streak:   { phase: 'death',  args: { per: 'number', die: 'number' }, doc: '一直掷骰，单数加 per 点，双数停；加到了就以这么多生命回来（这一战一次）' },
  lucky:    { phase: 'death',  args: { plus: 'number', die: 'number' }, doc: '掷一次骰，单数以“点数 + plus”回来（这一战一次）' },
  rescue:   { phase: 'death',  args: { hp: 'number' }, doc: '队友倒下时，持有人决定用不用（用掉这件道具）；用了以 hp 点回来' },
  boost:    { phase: 'rescued',args: { hp: 'number' }, doc: '别人被救回来时，被救的人再加 hp' },
  copyMax:  { phase: 'start',  args: {}, doc: '开战时自己的生命变成全队最高的' },
  goal:     { phase: 'start',  args: { delta: 'number' }, doc: '开战时把目标线改一点（押骰玩法）' },
  unscathed:{ phase: 'win',    args: { hp: 'number' }, doc: '赢了、而且这一战没掉过血、还站着：加 hp' },
  reveal:   { phase: 'reveal', args: { need: 'fighter|alive', prefer: 'ids?', only: 'boolean?' }, doc: '每回合开始排除一个错误的格子：随机；写了 prefer 就先排这些内容（一样都没排掉才随机，only 时不随机）' },
  picks:    { phase: 'picks',  args: { n: 'number', same: 'boolean?' }, doc: '出战时一回合能挑几次；same：只能反复打同一格' },
  kill:     { phase: 'attack', args: {}, doc: '出战时打中对手直接打倒' },
  base:     { phase: 'attack', args: { n: 'number' }, doc: '出战时基础伤害变成 n' },
  plus:     { phase: 'attack', args: { n: 'number', once: 'fight|round?' }, doc: '出战时伤害 +n（误伤、被咬也算）；once：这一战只在第一次打中对手时加' },
  spoil:    { phase: 'cache',  args: { n: 'number' }, doc: '出战时挑到补给格：不回血，改成对手 −n' },
  surge:    { phase: 'agree',  args: { n: 'number' }, doc: '大家答得一样时，对手多掉 n（要他还站着）' },
  bear:     { phase: 'bear',   args: {}, doc: '队伍一起挨打时，这个人一个人扛下全部（伤害 = 挨打人数）' },
  fix:      { phase: 'fix',    args: { round: 'id' }, doc: '当前回合是指定的玩法时，不掷，自己定第一颗骰子的点数' },
  reroll:   { phase: 'reroll', args: {}, doc: '自己掷完后可以重掷一次（这一战一次），掷完当场决定' },
  undo:     { phase: 'undo',   args: {}, doc: '这一轮输了时可以让他的生命回到这一轮开始（用掉这件道具）' },
};

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const ARG = {
  number: isNum,
  'number?': v => v == null || isNum(v),
  'boolean?': v => v == null || typeof v === 'boolean',
  pcs: v => v === 'others' || (Array.isArray(v) && v.every(x => typeof x === 'string')),
  'number|same': v => v === 'same' || isNum(v),
  'fight|round?': v => v == null || v === 'fight' || v === 'round',
  'fighter|alive': v => v === 'fighter' || v === 'alive',
  'ids?': v => v == null || (Array.isArray(v) && v.every(x => typeof x === 'string')),
  numbers: v => Array.isArray(v) && v.every(isNum),
  id: v => typeof v === 'string' && v.length > 0,
};
const COMMON = ['id', 'by', 'pc', 'act', 'unless', 'source', 'from', 'tag'];

// 校验一条挂接；phase 给了就要求挂在对的段上。返回错误列表
export function checkHook(h, phase, where = '') {
  const w = `${where} ${h?.id || '?'}`;
  if (!h || typeof h !== 'object') return [`${w} 挂接不是对象`];
  const def = ACTS[h.act];
  if (!def) return [`${w} 没登记的挂接：${h.act}`];
  if (phase && def.phase !== phase) return [`${w} ${h.act} 只能挂在 ${def.phase}，不能挂在 ${phase}`];
  const errs = [];
  if (!h.id || !h.by || !h.pc) errs.push(`${w} 缺 id / by / pc`);
  for (const [k, t] of Object.entries(def.args)) if (!ARG[t](h[k])) errs.push(`${w} 参数 ${k} 不对`);
  for (const k of Object.keys(h)) if (!COMMON.includes(k) && !(k in def.args)) errs.push(`${w} 多了参数 ${k}`);
  return errs;
}
