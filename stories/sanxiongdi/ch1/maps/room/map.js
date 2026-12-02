// 地图包：密室。第一章只有这一张地图，关卡 1（脱困）和关卡 2（藏匿）都在这里。
// 规则数据（卡、组合、密码锁、藏身点）在这里；给人看的字全在 text.js。
// 依据：source/docs/chapter1-final.md（定稿）+ source/html/chapter1-game.html（原型）。两者不一致处见 README.md「待你定」。

const has = card => ({ has: { card } });
const notHas = card => ({ notHas: { card } });
const trapped = pc => ({ trapped: { pc } });
const free = pc => ({ free: { pc } });
const flag = f => ({ flag: { flag: f } });
const notFlag = f => ({ notFlag: { flag: f } });
const tok = v => ({ token: { group: 'letters', value: v } });
const actor = pc => ({ actor: { pc } });
const gain = card => ({ gain: { card } });
const lose = (card, how = 'gone', silent = false) => ({ lose: silent ? { card, how, silent } : { card, how } });
const hp = (pc, delta) => ({ hp: { pc, delta } });
const letter = (value, card) => ({ token: { group: 'letters', value, card } });
const setFlag = f => ({ flag: { flag: f } });
const note = n => ({ hostNote: { note: n } });

// 一个组合：pair 两张卡；variants 从上往下，第一个条件满足的生效；没写 if 的是兜底
const c = (a, b, ...variants) => ({ pair: [a, b], variants });
const v = (id, effects = [], cond) => (cond ? { id, if: cond, effects } : { id, effects });

// 显示器没了、H 还没拿到时，提醒主持人：这个字母只能靠猜了（定稿：主持人须给提示）
const monitorGone = (id, how) => [
  v(id, [lose('obj.monitor', how)], tok('H')),
  v(id, [lose('obj.monitor', how), note('monitor-gone')]),
];

export const map = {
  schema: 1,
  id: 'map.room',
  ports: { start: { scene: 'scene.room' }, door: { scene: 'scene.room', lock: 'lock.door' } },
  requires: [],
  exports: [],
};

export const cards = {
  'pc.a': { kind: 'pc' }, 'pc.b': { kind: 'pc' }, 'pc.c': { kind: 'pc' },
  'obj.pool': { kind: 'obj' }, 'obj.suitcase': { kind: 'obj' }, 'obj.wardrobe': { kind: 'obj' },
  'obj.box': { kind: 'obj' }, 'obj.monitor': { kind: 'obj' }, 'obj.key': { kind: 'obj' },
  'obj.vase': { kind: 'obj' }, 'obj.cage': { kind: 'obj' }, 'obj.computer': { kind: 'obj' },
  'obj.door': { kind: 'obj' }, 'obj.heart': { kind: 'obj' },
  'note.first': { kind: 'obj', hint: { group: 'letters', at: 'first' } },
  'note.last': { kind: 'obj', hint: { group: 'letters', at: 'last' } },
  'clue.e': { kind: 'clue' }, 'clue.c': { kind: 'clue' }, 'clue.h': { kind: 'clue' }, 'clue.o': { kind: 'clue' },
};

// 道具组里的显示顺序（和原型一致）
export const deckOrder = ['obj.suitcase', 'obj.pool', 'obj.wardrobe', 'obj.box', 'obj.monitor', 'obj.key', 'obj.vase', 'obj.cage', 'obj.computer', 'obj.door', 'obj.heart', 'note.first', 'note.last'];

export const tokenGroups = { letters: { values: ['E', 'C', 'H', 'O'], lock: 'lock.door' } };

export const locks = {
  'lock.suitcase': { card: 'obj.suitcase', code: '000', charset: 'digits', onOpen: [{ free: { pc: 'pc.a' } }, setFlag('ch1.suitcase-open'), gain('obj.key')] },
  'lock.door': { card: 'obj.door', code: 'ECHO', charset: 'letters', onOpen: [setFlag('ch1.door-open'), { stageDone: {} }] },
};

// 被困的人够得着的组合（定稿：A 能撕开行李箱）
export const reach = { 'pc.a': ['obj.suitcase|pc.a'] };

const eat = pc => c('obj.heart', pc, v('heart.eat', [hp(pc, 1), lose('obj.heart')]));

export const combos = [
  // —— 水潭 ——
  c('pc.c', 'obj.pool',
    v('pool-c.deep', [], [has('obj.box'), notHas('obj.monitor'), trapped('pc.b')]),
    v('pool-c.heavy', [], [has('obj.box'), notHas('obj.monitor'), free('pc.b')]),
    v('pool-c.box', [gain('obj.box')])),
  c('pc.a', 'obj.pool', v('pool-a', [hp('pc.a', -1)])),
  c('pc.b', 'obj.pool', v('pool-b', [gain('obj.monitor')])),
  c('obj.pool', 'obj.suitcase', v('pool-suitcase')),
  c('obj.pool', 'obj.wardrobe', v('pool-wardrobe', [hp('actor', -1)])),
  c('obj.monitor', 'obj.pool', ...monitorGone('pool-monitor', 'gone')),
  c('obj.computer', 'obj.pool', v('pool-computer', [hp('actor', 1)])),
  c('obj.key', 'obj.pool', v('pool-key')),
  c('obj.cage', 'obj.pool', v('pool-cage.b', [hp('actor', -2)], trapped('pc.b')), v('pool-cage', [hp('actor', -1)])),
  c('obj.pool', 'obj.vase', v('pool-vase', [hp('actor', -1)])),
  c('obj.box', 'obj.pool', v('pool-box', [lose('obj.box'), { respawn: { card: 'obj.box', after: 2, unlessToken: 'E' } }])),

  // —— 行李箱 ——
  c('pc.c', 'obj.suitcase', v('suitcase-c.open', [], flag('ch1.suitcase-open')), v('suitcase-c', [{ openLock: { lock: 'lock.suitcase' } }])),
  c('pc.a', 'obj.suitcase',
    v('suitcase-a.tear', [{ free: { pc: 'pc.a' } }, setFlag('ch1.suitcase-open'), gain('obj.key')], [trapped('pc.a'), notFlag('ch1.suitcase-open')]),
    v('suitcase-a')),
  c('pc.b', 'obj.suitcase', v('mark-b')),
  c('obj.monitor', 'obj.suitcase', v('suitcase-monitor')),
  c('obj.computer', 'obj.suitcase', v('suitcase-computer')),
  c('obj.key', 'obj.suitcase', v('suitcase-key', [lose('obj.key', 'gone', true)])),
  c('obj.cage', 'obj.suitcase', v('suitcase-cage.b', [hp('pc.b', -1)], trapped('pc.b')), v('suitcase-cage')),
  c('obj.suitcase', 'obj.wardrobe', v('suitcase-wardrobe')),
  c('obj.suitcase', 'obj.vase', v('suitcase-vase')),
  c('obj.box', 'obj.suitcase', v('suitcase-box')),

  // —— 衣柜 ——
  c('pc.c', 'obj.wardrobe',
    v('wardrobe-c.again', [], has('obj.cage')),
    v('wardrobe-c', [setFlag('ch1.hidden-room'), gain('obj.cage'), gain('obj.vase'), gain('obj.computer'), gain('obj.door')])),
  c('pc.a', 'obj.wardrobe', v('wardrobe-a.again', [], tok('C')), v('wardrobe-a', [letter('C', 'clue.c')])),
  c('pc.b', 'obj.wardrobe', v('mark-b')),
  c('obj.monitor', 'obj.wardrobe', v('wardrobe-monitor')),
  c('obj.computer', 'obj.wardrobe', v('wardrobe-computer')),
  c('obj.key', 'obj.wardrobe', v('wardrobe-key.empty', [], flag('ch1.heart-taken')), v('wardrobe-key', [setFlag('ch1.heart-taken'), gain('obj.heart')])),
  c('obj.cage', 'obj.wardrobe', v('wardrobe-cage.b', [hp('actor', -2)], trapped('pc.b')), v('wardrobe-cage')),
  c('obj.vase', 'obj.wardrobe', v('wardrobe-vase')),
  c('obj.box', 'obj.wardrobe', v('wardrobe-box', [hp('others', -0.5)])),

  // —— 木盒 ——
  c('pc.a', 'obj.box', v('box-a')),
  c('pc.c', 'obj.box', v('box-c')),
  c('pc.b', 'obj.box', v('box-b.again', [], tok('E')), v('box-b', [letter('E', 'clue.e')])),
  c('obj.box', 'obj.cage', v('box-cage.again', [], [trapped('pc.b'), tok('E')]), v('box-cage.b', [letter('E', 'clue.e')], trapped('pc.b')), v('box-cage')),
  c('obj.box', 'obj.key', v('box-key')),
  c('obj.box', 'obj.monitor', ...monitorGone('box-monitor', 'broken')),
  c('obj.box', 'obj.computer', v('box-computer')),
  c('obj.box', 'obj.vase', v('box-vase', [letter('O', 'clue.o'), lose('obj.vase', 'broken')])),

  // —— 电脑 ——
  c('pc.a', 'obj.computer', v('computer-broken')),
  c('pc.c', 'obj.computer', v('computer-broken')),
  c('pc.b', 'obj.computer', v('mark-b')),
  c('obj.computer', 'obj.monitor', v('computer-monitor.again', [], flag('ch1.computer-on')), v('computer-monitor', [setFlag('ch1.computer-on'), letter('H', 'clue.h')])),
  c('obj.computer', 'obj.key', v('computer-key')),
  c('obj.cage', 'obj.computer', v('cage-computer.b', [], trapped('pc.b')), v('cage-computer')),
  c('obj.computer', 'obj.vase',
    v('computer-vase.before', [hp('actor', -1), letter('O', 'clue.o'), lose('obj.vase', 'broken')], notFlag('ch1.computer-on')),
    v('computer-vase.done', [], has('note.first')),
    v('computer-vase.after', [gain('note.first')])),

  // —— 钥匙 ——
  c('obj.cage', 'obj.key', v('cage-key.b', [{ free: { pc: 'pc.b' } }], trapped('pc.b')), v('cage-key')),
  c('obj.key', 'obj.monitor', ...monitorGone('key-monitor', 'broken')),
  c('obj.key', 'obj.vase', v('key-vase')),
  c('pc.b', 'obj.key', v('key-b')),
  c('pc.a', 'obj.key', v('key-a')),
  c('pc.c', 'obj.key', v('key-c')),

  // —— 显示器 ——
  c('pc.a', 'obj.monitor', ...monitorGone('monitor-a', 'gone')),
  c('pc.b', 'obj.monitor', v('monitor-b')),
  c('pc.c', 'obj.monitor', v('monitor-c', [hp('pc.c', 1)])),
  c('obj.cage', 'obj.monitor', v('cage-monitor')),
  c('obj.monitor', 'obj.vase', v('monitor-vase')),

  // —— 花瓶 ——
  c('pc.a', 'obj.vase', v('vase-a.again', [], tok('O')), v('vase-a', [letter('O', 'clue.o')])),
  c('pc.b', 'obj.vase', v('mark-b')),
  c('pc.c', 'obj.vase', v('vase-c')),
  c('obj.cage', 'obj.vase', v('cage-vase.b', [], trapped('pc.b')), v('cage-vase')),

  // —— 囚笼 · 人物之间 ——
  c('pc.a', 'obj.cage', v('cage-a.b', [], trapped('pc.b')), v('cage-a')),
  c('pc.c', 'obj.cage', v('cage-c.b', [], trapped('pc.b')), v('cage-c.done', [], has('note.last')), v('cage-c', [gain('note.last')])),
  c('pc.b', 'obj.cage', v('mark-b')),
  c('pc.a', 'pc.b', v('ab.b', [], actor('pc.b')), v('ab', [hp('pc.a', -1)])),
  c('pc.a', 'pc.c', v('ac.c', [], actor('pc.c')), v('ac')),
  c('pc.b', 'pc.c', v('bc.c', [hp('pc.b', 1)], actor('pc.c')), v('bc')),

  // —— 红水晶爱心：谁吃谁加 ——
  eat('pc.a'), eat('pc.b'), eat('pc.c'),

  // —— 大门：拿什么碰它都弹出密码盘，不用表决 ——
  { pair: ['obj.door', '*'], instant: true, variants: [v('door', [{ openLock: { lock: 'lock.door' } }])] },
];

export const hide = {
  spots: ['spot.pool', 'spot.wardrobe', 'spot.room', 'spot.cage', 'spot.desk', 'spot.corner', 'spot.vase', 'spot.suitcase'],
  rounds: 5,
  hit: -1,
  bonus: 3,
};
