// 第四章 · 三名领主（三场对手战）。依据：source/html/chapter4-boss1/2/3-game.html（原型，规则以它为准）+ source/docs/chapter4-design-draft.md。
// 第一关卡 鼠鼠大王：挑洞（一人出战）；第二关卡 百变小鹦：默契问答；最终关卡 三神：押骰。
// 生命和技能道具从第三章带过来；这一章倒下就是倒下（不用前几章的“同伴凑生命”）。
// 技能 / 道具在战斗里的效果写成挂接（见 engine/schema/combat.js），按原型的结算顺序排；名字、横幅、句子在 text.js。
// 原型里标“主持人裁定”的（共战类、全队承伤类在第一关卡、催眠瓦斯）不在这里，写进了主持人备忘。

// 角色：猫 pc.a，狗 pc.b，龟 pc.c
const SK = {
  zhishui: 'skill.a.kungfu.1.a', miaohou: 'skill.a.kungfu.1.b', jieli: 'skill.a.kungfu.1.c', taxue: 'skill.a.kungfu.2.a', shuishang: 'skill.a.kungfu.2.b',
  shulei: 'skill.a.kungfu.2.c', hajimi: 'skill.a.kungfu.3.a', xueshenghui: 'skill.a.zhaocai.1.b', shiren: 'skill.a.zhaocai.1.d', heian: 'skill.a.zhaocai.2.b',
  poshui: 'skill.a.zhaocai.2.c', yulun: 'skill.a.zhaocai.2.d', kaobei: 'skill.a.zhaocai.3.d',
  tutian: 'skill.b.dogtaoist.1.b', biluo: 'skill.b.dogtaoist.1.c', wulei: 'skill.b.dogtaoist.2.a', cibei: 'skill.b.dogtaoist.2.b', xiaotian: 'skill.b.dogtaoist.3',
  baidun: 'skill.b.steel.1.a2', paoche: 'skill.b.steel.1.b1', chaoyin: 'skill.b.steel.1.b2', paotai: 'skill.b.steel.1.c1', jingzhun: 'skill.b.steel.1.c2',
  yinqing: 'skill.b.steel.2.b', guangshu: 'skill.b.steel.2.c',
  renfeng: 'skill.c.ninja.1.a', juhe: 'skill.c.ninja.1.b', wulang: 'skill.c.ninja.1.c', guige: 'skill.c.ninja.2.b', zhigao: 'skill.c.ninja.3.d.x',
  gaoya: 'skill.c.watercannon.1.a', wanfute: 'skill.c.watercannon.1.c', yanjiang: 'skill.c.watercannon.2.a', zhiyu: 'skill.c.watercannon.2.b',
  haigui: 'skill.c.watercannon.2.c', lizi: 'skill.c.watercannon.3.a', jixie: 'skill.c.watercannon.3.c',
  shichong: 'skill.c.groom.1.a', duxin: 'skill.c.groom.2.a', nanqiang: 'skill.c.groom.2.b', qizi: 'skill.c.groom.3.a',
};
const IT = {
  huojian: 'item.huojian', chaijie: 'item.chaijie', yiyan: 'item.yiyan', yanwu: 'item.yanwu', xunzhang: 'item.xunzhang',
  qiubite: 'item.qiubite', zhutiao: 'item.zhutiao', fangda: 'item.fangda', renyimen: 'item.renyimen', linghun: 'item.linghun',
};

// 一、二关卡共用的救人链（原型顺序：第二引擎 → 忍者勋章 / 至高忍者 → 妻子登场 → 任意门）
const deathChain = p => [
  { id: `${p}.yinqing`, by: SK.yinqing, pc: 'pc.b', act: 'revive', chance: 0.5, hp: 20 },
  { id: `${p}.xunzhang`, by: [IT.xunzhang, SK.zhigao], pc: 'pc.c', act: 'revive', chance: 0.5, hp: 1 },
  { id: `${p}.qizi`, by: SK.qizi, pc: 'pc.c', act: 'streak', per: 2, die: 6 },
  { id: `${p}.renyimen`, by: IT.renyimen, pc: 'pc.a', act: 'rescue', hp: 10 },
];

const boss1 = {
  mode: 'slots',
  anyDeathLose: true,
  foe: { hp: 6 },
  // 师傅压制：龟在场，开战时鼠鼠大王生命 +3（上限跟着涨）
  foeBonus: [{ id: 'b1.shifu', pc: 'pc.c', n: 3 }],
  lose: 'ch4.b1.lost',
  slots: {
    contents: ['hole.king', 'hole.choco', 'hole.hoard', 'hole.dog', 'hole.mate'],
    kinds: { 'hole.king': 'foe', 'hole.choco': 'trap', 'hole.hoard': 'cache', 'hole.dog': 'bite', 'hole.mate': 'ally' },
    trap: { pcs: ['pc.a', 'pc.b'], n: 1 },
    // 误伤：洞里是没出战的那位猫或龟（手册 E 洞「龟/猫」）
    ally: { 'pc.a': 'pc.c', '*': 'pc.a' },
    // 猫：天敌克制 +1；龟：师傅压制（见 foeBonus）；狗：多管闲事，猫和龟都倒下才能上
    fighters: { 'pc.a': { plus: 1 }, 'pc.c': {}, 'pc.b': { bench: ['pc.a', 'pc.c'] } },
    maxReveal: 3,
  },
  start: [{ id: 'b1.kaobei', by: SK.kaobei, pc: 'pc.a', act: 'copyMax' }],
  reveal: [
    { id: 'b1.hajimi', by: SK.hajimi, pc: 'pc.a', act: 'reveal', need: 'fighter', unless: SK.shiren },
    { id: 'b1.shiren', by: SK.shiren, pc: 'pc.a', act: 'reveal', need: 'fighter', prefer: ['hole.dog'] },
    { id: 'b1.cibei', by: SK.cibei, pc: 'pc.b', act: 'reveal', need: 'alive' },
    { id: 'b1.duxin', by: SK.duxin, pc: 'pc.c', act: 'reveal', need: 'fighter' },
    { id: 'b1.huojian', by: IT.huojian, pc: 'pc.c', act: 'reveal', need: 'alive' },
    { id: 'b1.yiyan', by: IT.yiyan, pc: 'pc.c', act: 'reveal', need: 'alive', prefer: ['hole.choco', 'hole.dog'], only: true },
  ],
  picks: [
    { id: 'b1.gaoya', by: SK.gaoya, pc: 'pc.c', act: 'picks', n: 3, same: true },
    { id: 'b1.jieli', by: SK.jieli, pc: 'pc.a', act: 'picks', n: 2 },
    { id: 'b1.xueshenghui', by: SK.xueshenghui, pc: 'pc.a', act: 'picks', n: 2 },
    { id: 'b1.wanfute', by: SK.wanfute, pc: 'pc.c', act: 'picks', n: 2 },
  ],
  attack: [
    { id: 'b1.juhe', by: SK.juhe, pc: 'pc.c', act: 'plus', n: 2, once: 'fight' },
    { id: 'b1.yanjiang', by: SK.yanjiang, pc: 'pc.c', act: 'base', n: 2 },
    { id: 'b1.miaohou', by: SK.miaohou, pc: 'pc.a', act: 'plus', n: 1 },
    { id: 'b1.shulei', by: SK.shulei, pc: 'pc.a', act: 'plus', n: 1 },
    { id: 'b1.poshui', by: SK.poshui, pc: 'pc.a', act: 'plus', n: 1 },
  ],
  cache: [{ id: 'b1.heian', by: SK.heian, pc: 'pc.a', act: 'spoil', n: 1 }],
  hurt: [
    { id: 'b1.chaoyin', by: SK.chaoyin, pc: 'pc.b', act: 'dodge', chance: 5 / 6 },
    { id: 'b1.biluo', by: SK.biluo, pc: 'pc.b', act: 'redirect', chance: 0.5 },
    { id: 'b1.zhishui', by: SK.zhishui, pc: 'pc.a', act: 'immune', source: 'trap' },
    { id: 'b1.renfeng', by: SK.renfeng, pc: 'pc.c', act: 'immune', source: 'ally', from: 'pc.a' },
    { id: 'b1.qiubite', by: IT.qiubite, pc: 'pc.a', act: 'halve' },
    { id: 'b1.yulun', by: SK.yulun, pc: 'pc.a', act: 'negate', chance: 0.5, limit: 2 },
    { id: 'b1.guige', by: [SK.guige, SK.zhigao], pc: 'pc.c', act: 'negate', chance: 0.5 },
    { id: 'b1.zhutiao', by: IT.zhutiao, pc: 'pc.a', act: 'lethal' },
  ],
  after: [
    { id: 'b1.wulei', by: SK.wulei, pc: 'pc.b', act: 'splash', to: 'others', n: 1, foe: true, once: 'fight' },
    { id: 'b1.wulang', by: SK.wulang, pc: 'pc.c', act: 'splash', to: ['pc.b'], n: 'same', foe: true, from: 'pc.a' },
    { id: 'b1.shichong', by: SK.shichong, pc: 'pc.c', act: 'splash', to: 'others', n: 'same', foe: true, once: 'round' },
    { id: 'b1.zhiyu', by: SK.zhiyu, pc: 'pc.c', act: 'mend', n: 1 },
  ],
  death: deathChain('b1'),
  win: [{ id: 'b1.tutian', by: SK.tutian, pc: 'pc.b', act: 'unscathed', hp: 10 }],
  gamble: { id: 'b1.haigui', by: SK.haigui, pc: 'pc.c', chance: 0.5, foe: 3, self: 3 },
  tools: [{ id: 'b1.fangda', by: IT.fangda, pc: 'pc.a', grow: 5, shrink: 0.2 }],
};

// 题库：定稿 67 题（日常纠结 20 / 高中真心话 7 / 冷门小知识 20 / 脑洞大开 20）。
// cat 分类；wild 是带无厘头选项的题（共 5 道，全在真心话，题面已剥掉文档标记）；小知识带 answer（正确选项序号）。
// 题面文字在 text.js 的 quiz 里；小知识的百科卡正文（baike）与出处（baikeSrc）也在那边。
const BANK = [
 { id: 'q.01', opts: 3, cat: 'daily'},
 { id: 'q.02', opts: 2, cat: 'daily'},
 { id: 'q.03', opts: 3, cat: 'daily'},
 { id: 'q.04', opts: 2, cat: 'daily'},
 { id: 'q.05', opts: 3, cat: 'daily'},
 { id: 'q.06', opts: 2, cat: 'daily'},
 { id: 'q.07', opts: 2, cat: 'daily'},
 { id: 'q.08', opts: 2, cat: 'daily'},
 { id: 'q.09', opts: 3, cat: 'daily'},
 { id: 'q.10', opts: 2, cat: 'daily'},
 { id: 'q.11', opts: 3, cat: 'daily'},
 { id: 'q.12', opts: 3, cat: 'daily'},
 { id: 'q.13', opts: 3, cat: 'daily'},
 { id: 'q.14', opts: 3, cat: 'daily'},
 { id: 'q.15', opts: 3, cat: 'daily'},
 { id: 'q.16', opts: 3, cat: 'daily'},
 { id: 'q.17', opts: 2, cat: 'daily'},
 { id: 'q.18', opts: 3, cat: 'daily'},
 { id: 'q.19', opts: 3, cat: 'daily'},
 { id: 'q.20', opts: 3, cat: 'daily'},
 { id: 'q.21', opts: 3, cat: 'truth', wild: true },
 { id: 'q.22', opts: 3, cat: 'truth', wild: true },
 { id: 'q.23', opts: 3, cat: 'truth'},
 { id: 'q.24', opts: 3, cat: 'truth', wild: true },
 { id: 'q.25', opts: 3, cat: 'truth', wild: true },
 { id: 'q.26', opts: 3, cat: 'truth'},
 { id: 'q.27', opts: 3, cat: 'truth', wild: true },
 { id: 'q.28', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.29', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.30', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.31', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.32', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.33', opts: 3, cat: 'know', answer: 1 },
 { id: 'q.34', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.35', opts: 3, cat: 'know', answer: 1 },
 { id: 'q.36', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.37', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.38', opts: 3, cat: 'know', answer: 2 },
 { id: 'q.39', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.40', opts: 3, cat: 'know', answer: 2 },
 { id: 'q.41', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.42', opts: 3, cat: 'know', answer: 1 },
 { id: 'q.43', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.44', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.45', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.46', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.47', opts: 3, cat: 'know', answer: 0 },
 { id: 'q.48', opts: 3, cat: 'brain'},
 { id: 'q.49', opts: 3, cat: 'brain'},
 { id: 'q.50', opts: 3, cat: 'brain'},
 { id: 'q.51', opts: 3, cat: 'brain'},
 { id: 'q.52', opts: 3, cat: 'brain'},
 { id: 'q.53', opts: 3, cat: 'brain'},
 { id: 'q.54', opts: 3, cat: 'brain'},
 { id: 'q.55', opts: 3, cat: 'brain'},
 { id: 'q.56', opts: 3, cat: 'brain'},
 { id: 'q.57', opts: 3, cat: 'brain'},
 { id: 'q.58', opts: 3, cat: 'brain'},
 { id: 'q.59', opts: 3, cat: 'brain'},
 { id: 'q.60', opts: 3, cat: 'brain'},
 { id: 'q.61', opts: 3, cat: 'brain'},
 { id: 'q.62', opts: 3, cat: 'brain'},
 { id: 'q.63', opts: 3, cat: 'brain'},
 { id: 'q.64', opts: 3, cat: 'brain'},
 { id: 'q.65', opts: 3, cat: 'brain'},
 { id: 'q.66', opts: 3, cat: 'brain'},
 { id: 'q.67', opts: 3, cat: 'brain'},
];

const boss2 = {
  mode: 'quiz',
  anyDeathLose: true,
  foe: { hp: 5 },
  lose: 'ch4.b2.lost',
  quiz: { bank: BANK, wildMax: 3, knowMax: 4 },
  agree: [{ id: 'b2.lizi', by: SK.lizi, pc: 'pc.c', act: 'surge', n: 1 }],
  // 一人扛下全部：龟壳拆卸器 → 男强人 → 百吨大王的守护（原型顺序）
  bear: [
    { id: 'b2.chaijie', by: IT.chaijie, pc: 'pc.c', act: 'bear' },
    { id: 'b2.nanqiang', by: SK.nanqiang, pc: 'pc.c', act: 'bear' },
    { id: 'b2.baidun', by: SK.baidun, pc: 'pc.b', act: 'bear' },
  ],
  hurt: [
    { id: 'b2.taxue', by: SK.taxue, pc: 'pc.a', act: 'immune', source: 'miss', tag: 'notLeast' },
    { id: 'b2.yanwu', by: IT.yanwu, pc: 'pc.c', act: 'immune', source: 'miss', tag: 'notLeast' },
    { id: 'b2.chaoyin', by: SK.chaoyin, pc: 'pc.b', act: 'dodge', chance: 5 / 6 },
    { id: 'b2.yulun', by: SK.yulun, pc: 'pc.a', act: 'negate', chance: 0.5, limit: 2 },
    { id: 'b2.shuishang', by: SK.shuishang, pc: 'pc.a', act: 'dodge', chance: 0.5 },
    { id: 'b2.guige', by: [SK.guige, SK.zhigao], pc: 'pc.c', act: 'negate', chance: 0.5 },
    { id: 'b2.qiubite', by: IT.qiubite, pc: 'pc.a', act: 'halve' },
    { id: 'b2.zhutiao', by: IT.zhutiao, pc: 'pc.a', act: 'lethal' },
  ],
  after: [{ id: 'b2.zhiyu', by: SK.zhiyu, pc: 'pc.c', act: 'mend', n: 1 }],
  death: deathChain('b2'),
};

// 三神：十种玩法（前四回合只在大小 / 比上轮 / 奇偶里轮换，第五回合起加权随机抽），判定全看骰子合计
const R = (id, choices, win, extra = {}) => ({ id, dice: 1, choices, win, ...extra });
const BS = { big: { gte: 'bigAt' }, small: { lte: 'bigMax' } };
const VS = { big: { gt: 'last' }, small: { lt: 'last' }, eq: { eq: 'last' } };
const boss3 = {
  mode: 'wager',
  goal: 1000,
  lose: 'ch4.b3.lost',
  announceLow: true,
  wager: {
    rounds: [
      R('r.bigsmall', [{ v: 'big', odds: 2 }, { v: 'small', odds: 2 }], BS),
      R('r.vs5', [{ v: 'big', odds: 2 }, { v: 'small', odds: 2 }, { v: 'eq', odds: 5 }], VS),
      R('r.parity', [{ v: 'odd', odds: 2 }, { v: 'even', odds: 2 }], { odd: { odd: true }, even: { even: true } }),
      R('r.extreme', [{ v: 'lo', odds: 20 }, { v: 'hi', odds: 20 }, { v: 'ext', odds: 10 }],
        { lo: { lte: 'extLo' }, hi: { gte: 'extHi' }, ext: { any: [{ lte: 'extLo' }, { gte: 'extHi' }] } }),
      R('r.six15', [{ v: 'lo', odds: 20 }, { v: 'hi', odds: 20 }, { v: 'both', odds: 10 }],
        { lo: { in: 'six15Lo' }, hi: { in: 'six15Hi' }, both: { in: 'six15' } }),
      R('r.middle', [{ v: 'lo', odds: 4 }, { v: 'hi', odds: 4 }, { v: 'mid', odds: 2 }],
        { lo: { between: 'midLo' }, hi: { between: 'midHi' }, mid: { between: 'mid' } }),
      R('r.three18', [{ v: 'lo', odds: 20 }, { v: 'hi', odds: 20 }, { v: 'both', odds: 10 }],
        { lo: { in: 'three18Lo' }, hi: { in: 'three18Hi' }, both: { in: 'three18' } }),
      { id: 'r.same', dice: 2, choices: [{ v: 'none', odds: 2 }, { v: 'pair', odds: 5 }, { v: 'all', odds: 20 }], win: { none: { sameKind: 'none' }, pair: { sameKind: 'pair' }, all: { sameKind: 'all' } } },
      { id: 'r.vs2', dice: 2, twoPhase: true, choices: [{ v: 'big', odds: 2 }, { v: 'small', odds: 2 }, { v: 'eq', odds: 10 }], win: VS },
      R('r.last', [{ v: 't11', odds: 2 }, { v: 't13', odds: 3 }, { v: 't16', odds: 10 }], { t11: { gte: 't11' }, t13: { gte: 't13' }, t16: { gte: 't16' } }),
    ],
  },
  start: [{ id: 'b3.guangshu', by: SK.guangshu, pc: 'pc.b', act: 'goal', delta: -100 }],
  fix: [{ id: 'b3.paotai', by: SK.paotai, pc: 'pc.b', act: 'fix', round: 'r.vs5' }],
  reroll: [{ id: 'b3.jingzhun', by: SK.jingzhun, pc: 'pc.b', act: 'reroll' }],
  undo: [{ id: 'b3.linghun', by: IT.linghun, pc: 'pc.a', act: 'undo' }],
  // 原型顺序：机械躯体 → 啸天 → 第二引擎 → 妻子登场 → 任意门；超级跑车在别人被救回来时 +5
  death: [
    { id: 'b3.jixie', by: SK.jixie, pc: 'pc.c', act: 'revive', hp: 20, once: true },
    { id: 'b3.xiaotian', by: SK.xiaotian, pc: 'pc.b', act: 'revive', chance: 0.5, hp: 100, once: true },
    { id: 'b3.yinqing', by: SK.yinqing, pc: 'pc.b', act: 'revive', chance: 0.5, hp: 20 },
    { id: 'b3.qizi', by: SK.qizi, pc: 'pc.c', act: 'lucky', plus: 2, die: 6 },
    { id: 'b3.renyimen', by: IT.renyimen, pc: 'pc.a', act: 'rescue', hp: 10 },
  ],
  rescued: [{ id: 'b3.paoche', by: SK.paoche, pc: 'pc.b', act: 'boost', hp: 5 }],
};

export default {
  id: 'ch4',
  vote: { seconds: 10 },
  maps: [],
  entry: { trapped: [], cards: [] },
  exit: { carry: ['party.name', 'party.hp', 'kit'] },
  revive: null,
  stages: [
    { id: 'ch4.title', type: 'gate' },
    { id: 'ch4.b1.intro', type: 'gate' },
    { id: 'ch4.b1', type: 'play', module: 'combat', combat: boss1 },
    { id: 'ch4.b1.won', type: 'gate' },
    { id: 'ch4.b1.pass', type: 'gate' },
    { id: 'ch4.b2.title', type: 'gate' },
    { id: 'ch4.b2.intro', type: 'gate' },
    { id: 'ch4.b2', type: 'play', module: 'combat', combat: boss2 },
    { id: 'ch4.b2.won', type: 'gate' },
    { id: 'ch4.b2.pass', type: 'gate' },
    { id: 'ch4.b3.intro', type: 'gate' },
    { id: 'ch4.b3', type: 'play', module: 'combat', combat: boss3 },
    { id: 'ch4.b3.won', type: 'gate' },
    { id: 'ch4.end3', type: 'gate', next: '@over' },
    // 输了的去处（全员倒在前两关的结局走向待定，先照原型收尾）
    { id: 'ch4.b1.lost', type: 'gate' },
    { id: 'ch4.b1.fell', type: 'gate', next: '@over' },
    { id: 'ch4.b2.lost', type: 'gate' },
    { id: 'ch4.b2.fell', type: 'gate', next: '@over' },
    { id: 'ch4.b3.lost', type: 'gate' },
    { id: 'ch4.end2', type: 'gate', next: '@over' },
  ],
};
