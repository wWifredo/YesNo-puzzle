// 第四章三场对手战：用剧本的真实数据，从某一幕直接开打（像读档一样把状态摆到那一幕前面），单测规则。
import test from 'node:test';
import assert from 'node:assert/strict';
import story from '../stories/sanxiongdi/story.js';
import { HOST, P, seated } from './helpers.js';

const BEFORE = { 'ch4.b1': 'ch4.b1.intro', 'ch4.b2': 'ch4.b2.intro', 'ch4.b3': 'ch4.b3.intro' };

// 摆好：谁有什么技能道具、各自多少血，然后从前一幕按继续进战斗
function fight(stage, { skills = {}, items = {}, hp = {}, seed = 7 } = {}) {
  const t = seated(story, seed);
  t.do(HOST, 'game.start');
  Object.assign(t.s, { chapter: 'ch4', stage: BEFORE[stage] });
  for (const [pc, l] of Object.entries(skills)) t.s.kit.skills[pc] = l;
  for (const [pc, l] of Object.entries(items)) t.s.kit.items[pc] = l;
  for (const [pc, n] of Object.entries(hp)) t.s.party.pcs[pc].hp = n;
  t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, stage);
  t.C = () => t.s.combat;
  t.hp = pc => t.s.party.pcs[pc].hp;
  return t;
}
const slotOf = (t, id) => t.C().slots.layout.indexOf(id);
const free = (t, id) => { const S = t.C().slots; return S.layout.findIndex((c, i) => c === id && !S.excluded[i]); };

test('鼠鼠大王：狗在猫和龟倒下之前上不了场；选出战者需全员投票按票多生效；只有出战的人（或主持人）能挑洞', () => {
  const t = fight('ch4.b1');
  assert.equal(t.do(P['pc.b'], 'slots.fighter', { pc: 'pc.b' }).error, 'not-now');
  // 第一人投票不立即生效，重复投票被拒
  t.do(P['pc.b'], 'slots.fighter', { pc: 'pc.c' });
  assert.equal(t.C().slots.phase, 'choose');
  assert.equal(t.C().slots.fighter, null);
  assert.equal(t.do(P['pc.b'], 'slots.fighter', { pc: 'pc.a' }).error, 'submitted');
  // 2-1 多数胜出
  t.do(P['pc.a'], 'slots.fighter', { pc: 'pc.a' });
  assert.equal(t.C().slots.phase, 'choose');
  t.do(P['pc.c'], 'slots.fighter', { pc: 'pc.a' });
  assert.equal(t.C().slots.fighter, 'pc.a');
  assert.equal(t.C().slots.layout.length, 5);
  assert.equal(t.do(P['pc.b'], 'slots.hit', { slot: 0 }).error, 'not-yours');
  assert.equal(t.do(HOST, 'slots.hit', { slot: 9 }).error, 'bad-slot');
});

test('鼠鼠大王：猫打中它 = 基础 1 + 天敌克制 1 + 喵吼功 1；龟打中减半（最少 1）', () => {
  const t = fight('ch4.b1', { skills: { 'pc.a': ['skill.a.kungfu.1.b'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.king') });
  assert.equal(t.C().foe.hp, 3);
  const f = t.C().log.find(e => e.k === 'formula');
  assert.ok(f.host, '伤害构成只给主持人');
  const u = fight('ch4.b1');
  u.do(HOST, 'slots.fighter', { pc: 'pc.c' });
  u.do(P['pc.c'], 'slots.hit', { slot: slotOf(u, 'hole.king') });
  assert.equal(u.C().foe.hp, 5);
});

test('鼠鼠大王：识人树先排狗洞，有了识人树哈基米之眼不再排；排掉的洞挑不了', () => {
  const t = fight('ch4.b1', { skills: { 'pc.a': ['skill.a.zhaocai.1.d', 'skill.a.kungfu.3.a'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  const S = t.C().slots;
  assert.deepEqual(Object.keys(S.excluded).map(Number), [slotOf(t, 'hole.dog')]);
  assert.ok(!t.C().log.some(e => e.h === 'b1.hajimi'));
  assert.equal(t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.dog') }).error, 'bad-slot');
});

test('鼠鼠大王：心如止水不怕巧克力酱，狗照样掉；一回合挑完就洗牌', () => {
  const t = fight('ch4.b1', { skills: { 'pc.a': ['skill.a.kungfu.1.a'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  const a0 = t.hp('pc.a'), b0 = t.hp('pc.b'), r0 = t.C().slots.round;
  t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.choco') });
  assert.equal(t.hp('pc.a'), a0);
  assert.equal(t.hp('pc.b'), b0 - 1);
  assert.equal(t.C().slots.round, r0 + 1);
});

test('鼠鼠大王：误伤到龟，龟倒下时猫可以推任意门（只有猫或主持人能拍板），门用掉', () => {
  const t = fight('ch4.b1', { items: { 'pc.a': ['item.renyimen'] }, hp: { 'pc.c': 1 } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.mate') });
  assert.equal(t.C().prompt.kind, 'rescue');
  assert.equal(t.C().prompt.target, 'pc.c');
  assert.equal(t.do(P['pc.a'], 'slots.hit', { slot: 0 }).error, 'not-now', '等拍板时别的都停');
  assert.equal(t.do(P['pc.c'], 'combat.prompt', { yes: true }).error, 'not-yours');
  t.do(P['pc.a'], 'combat.prompt', { yes: true });
  assert.equal(t.hp('pc.c'), 10);
  assert.deepEqual(t.s.kit.items['pc.a'], []);
  assert.equal(t.C().slots.phase, 'hit');
});

test('鼠鼠大王：居合直接打倒；赢了狗没掉过血吐天纳地 +10；主持人继续到「王冠滚落」', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.ninja.1.b'], 'pc.b': ['skill.b.dogtaoist.1.b'] } });
  const b0 = t.hp('pc.b');
  t.do(HOST, 'slots.fighter', { pc: 'pc.c' });
  assert.equal(t.do(HOST, 'stage.next').error, 'not-yet');
  t.do(P['pc.c'], 'slots.hit', { slot: slotOf(t, 'hole.king') });
  assert.equal(t.C().out, 'win');
  assert.equal(t.hp('pc.b'), b0 + 10);
  t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch4.b1.won');
});

test('鼠鼠大王：任一人最终倒下即判负并记录死者，走到结局零，最后结束整局', () => {
  const t = fight('ch4.b1', { hp: { 'pc.a': 10, 'pc.c': 10, 'pc.b': 1 } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.choco') });
  assert.equal(t.C().out, 'lose');
  assert.equal(t.C().victim, 'pc.b');
  assert.equal(t.do(HOST, 'slots.fighter', { pc: 'pc.c' }).error, 'not-now');
  t.do(HOST, 'stage.next'); assert.equal(t.s.stage, 'ch4.b1.lost');
  t.do(HOST, 'stage.next'); assert.equal(t.s.stage, 'ch4.b1.fell');
  t.do(HOST, 'stage.next'); assert.equal(t.s.phase, 'over');
});

test('鼠鼠大王：放大缩小灯只能用一次；缩小打掉对手两成（最少 1）', () => {
  const t = fight('ch4.b1', { items: { 'pc.a': ['item.fangda'] } });
  assert.equal(t.do(P['pc.b'], 'combat.tool', { tool: 'b1.fangda', target: 'foe' }).error, 'not-yours');
  t.do(P['pc.a'], 'combat.tool', { tool: 'b1.fangda', target: 'foe' });
  assert.equal(t.C().foe.hp, 5);
  assert.equal(t.do(P['pc.a'], 'combat.tool', { tool: 'b1.fangda', target: 'pc.b' }).error, 'not-now');
});

test('鼠鼠大王：高压水炮一回合连打同一个洞三次', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.watercannon.1.a'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.c' });
  const i = free(t, 'hole.hoard');
  t.do(P['pc.c'], 'slots.hit', { slot: i });
  const other = [0, 1, 2, 3, 4].find(x => x !== i && !t.C().slots.excluded[x]);
  assert.equal(t.do(P['pc.c'], 'slots.hit', { slot: other }).error, 'bad-slot');
  t.do(P['pc.c'], 'slots.hit', { slot: i });
  t.do(P['pc.c'], 'slots.hit', { slot: i });
  assert.equal(t.C().slots.round, 2);
});

test('百变小鹦：下一题需全员确认；主持人不能替人答；全一样对手掉血（粒子炮 +1），不一样参加的人各掉 1', () => {
  const t = fight('ch4.b2', { skills: { 'pc.c': ['skill.c.watercannon.3.a'] } });
  assert.equal(t.do(P['pc.a'], 'quiz.answer', { opt: 0 }).error, 'not-now');
  // 第一人、第二人点第一题不会立即跳转，重复点返回 submitted
  t.do(P['pc.a'], 'quiz.next');
  assert.equal(t.C().quiz.phase, 'intro');
  assert.equal(t.do(P['pc.a'], 'quiz.next').error, 'submitted');
  t.do(P['pc.b'], 'quiz.next');
  assert.equal(t.C().quiz.phase, 'intro');
  t.do(P['pc.c'], 'quiz.next');
  assert.equal(t.C().quiz.phase, 'ask');
  assert.equal(t.do(HOST, 'quiz.answer', { opt: 0 }).error, 'not-seated', '主持人不能替人答');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'quiz.answer', { opt: 1 });
  assert.equal(t.C().foe.hp, 2);
  const shows = t.C().log.filter(e => e.h === 'show');
  assert.equal(shows.length, 3);
  // 亮完答案后点下一题同样需全员确认
  t.do(P['pc.a'], 'quiz.next');
  assert.equal(t.C().quiz.phase, 'shown');
  t.do(P['pc.b'], 'quiz.next');
  t.do(P['pc.c'], 'quiz.next');
  assert.equal(t.C().quiz.phase, 'ask');
  const hp0 = ['pc.a', 'pc.b', 'pc.c'].map(t.hp);
  t.do(P['pc.a'], 'quiz.answer', { opt: 0 }); t.do(P['pc.b'], 'quiz.answer', { opt: 0 });
  assert.equal(t.C().quiz.phase, 'ask');
  t.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.deepEqual(['pc.a', 'pc.b', 'pc.c'].map(t.hp), hp0.map(n => n - 1));
  assert.deepEqual(t.C().log.filter(e => e.h === 'show').map(e => e.a.pc), ['pc.a', 'pc.b', 'pc.c'], '一样的先亮，不一样的最后');
});

test('百变小鹦：踏雪无痕选的不是最少的那个就不掉；男强人一个人扛下全部', () => {
  const t = fight('ch4.b2', { skills: { 'pc.a': ['skill.a.kungfu.2.a'] } });
  t.do(HOST, 'quiz.next');
  const a0 = t.hp('pc.a'), c0 = t.hp('pc.c');
  t.do(P['pc.a'], 'quiz.answer', { opt: 0 }); t.do(P['pc.b'], 'quiz.answer', { opt: 0 }); t.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.equal(t.hp('pc.a'), a0);
  assert.equal(t.hp('pc.c'), c0 - 1);
  const u = fight('ch4.b2', { skills: { 'pc.c': ['skill.c.groom.2.b'] } });
  u.do(HOST, 'quiz.next');
  const h0 = ['pc.a', 'pc.b', 'pc.c'].map(u.hp);
  u.do(P['pc.a'], 'quiz.answer', { opt: 0 }); u.do(P['pc.b'], 'quiz.answer', { opt: 1 }); u.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.deepEqual(['pc.a', 'pc.b', 'pc.c'].map(u.hp), [h0[0], h0[1], h0[2] - 3]);
});

test('百变小鹦：水上漂只能在两题之间选，选了就不答也不挨打', () => {
  const t = fight('ch4.b2', { skills: { 'pc.a': ['skill.a.kungfu.2.b'] } });
  assert.equal(t.do(P['pc.b'], 'quiz.sit').error, 'not-now');
  t.do(P['pc.a'], 'quiz.sit');
  t.do(HOST, 'quiz.next');
  assert.equal(t.do(P['pc.a'], 'quiz.answer', { opt: 0 }).error, 'not-yours');
  const a0 = t.hp('pc.a');
  t.do(P['pc.b'], 'quiz.answer', { opt: 0 }); t.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.equal(t.C().quiz.phase, 'shown');
  assert.equal(t.hp('pc.a'), a0);
});

test('三神：押法要过半，注额取中间数；只有轮到的人能掷；赢了加注额 × 赔率', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  assert.equal(t.C().goal, 1000);
  t.do(P['pc.a'], 'wager.vote', { choice: 'big', stake: 3 });
  t.do(P['pc.b'], 'wager.vote', { choice: 'small', stake: 5 });
  assert.equal(t.do(P['pc.b'], 'wager.vote', { choice: 'big', stake: 5 }).error, 'submitted');
  t.do(P['pc.c'], 'wager.vote', { choice: 'big', stake: 9 });
  assert.deepEqual(t.C().wager.bet, { v: 'big', odds: 2, stake: 5 });
  assert.equal(t.C().wager.cur, 'pc.a');
  assert.equal(t.do(P['pc.b'], 'wager.roll', {}).error, 'not-yours');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
  const W = t.C().wager, won = W.total >= 11;
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), won ? 30 : 15);
  assert.equal(W.phase, 'done');
  // 下一回合同样需全员确认
  t.do(P['pc.a'], 'wager.next');
  assert.equal(t.C().wager.phase, 'done');
  assert.equal(t.do(P['pc.a'], 'wager.next').error, 'submitted');
  t.do(P['pc.b'], 'wager.next');
  t.do(P['pc.c'], 'wager.next');
  assert.equal(t.C().wager.phase, 'vote');
  assert.equal(t.C().wager.round, 2);
});

test('三神：没过半重投；粒子光束炮把目标线降到 900；巨型炮台第三回合自己定点数', () => {
  const t = fight('ch4.b3', { skills: { 'pc.b': ['skill.b.steel.2.c', 'skill.b.steel.1.c1'] } });
  assert.equal(t.C().goal, 900);
  t.C().wager.idx = 2; t.C().wager.round = 3;
  t.do(P['pc.a'], 'wager.vote', { choice: 'big', stake: 1 });
  t.do(P['pc.b'], 'wager.vote', { choice: 'small', stake: 1 });
  t.do(P['pc.c'], 'wager.vote', { choice: 'eq', stake: 1 });
  assert.equal(t.C().wager.phase, 'vote');
  assert.deepEqual(t.C().wager.votes, {});
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'big', stake: 1 });
  t.do(P['pc.a'], 'wager.roll', {});
  assert.equal(t.do(P['pc.b'], 'wager.roll', {}).error, 'bad-face');
  t.do(P['pc.b'], 'wager.roll', { face: 6 });
  assert.equal(t.C().wager.dice['pc.b'][0], 6);
});

test('三神：输了的猫可以用灵魂互换手镯让这一轮不算；生命合计过目标线就赢', () => {
  const t = fight('ch4.b3', { items: { 'pc.a': ['item.linghun'] }, hp: { 'pc.a': 10, 'pc.b': 10, 'pc.c': 10 }, seed: 3 });
  let tries = 0;
  for (; tries < 30; tries++) {
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'small', stake: 2 });
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
    if (t.C().prompt) break;
    t.do(HOST, 'wager.next');
    t.C().wager.idx = 0;
  }
  assert.equal(t.C().prompt.kind, 'undo');
  const start = t.C().wager.start['pc.a'];
  t.do(P['pc.a'], 'combat.prompt', { yes: true });
  assert.equal(t.hp('pc.a'), start);
  assert.deepEqual(t.s.kit.items['pc.a'], []);
  const u = fight('ch4.b3', { hp: { 'pc.a': 400, 'pc.b': 400, 'pc.c': 400 } });
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) u.do(P[pc], 'wager.vote', { choice: 'big', stake: 1 });
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) u.do(P[pc], 'wager.roll', {});
  assert.equal(u.C().out, 'win', '1200 > 1000');
});

test('三神：生命见底先过救人链（机械躯体），全倒下就输', () => {
  const t = fight('ch4.b3', { skills: { 'pc.c': ['skill.c.watercannon.3.c'] }, hp: { 'pc.a': 1, 'pc.b': 1, 'pc.c': 1 } });
  t.C().wager.idx = 6; // 天罚：合计单数每人 −5
  for (let i = 0; i < 20 && !t.C().out; i++) {
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) if (!t.C().down[pc]) t.do(P[pc], 'wager.vote', {});
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) if (!t.C().down[pc]) t.do(P[pc], 'wager.roll', {});
    if (!t.C().out) { t.do(HOST, 'wager.next'); t.C().wager.idx = 6; }
  }
  assert.ok(t.C().log.some(e => e.h === 'b3.jixie') || t.C().used['b3.jixie']);
  assert.equal(t.C().out, 'lose');
  t.do(HOST, 'stage.next'); assert.equal(t.s.stage, 'ch4.b3.lost');
  t.do(HOST, 'stage.next'); assert.equal(t.s.stage, 'ch4.end2');
});

test('百变小鹦：任一人最终倒下即判负进入结局一', () => {
  const t = fight('ch4.b2', { hp: { 'pc.a': 1, 'pc.b': 10, 'pc.c': 10 } });
  t.do(HOST, 'quiz.next');
  t.do(P['pc.a'], 'quiz.answer', { opt: 0 });
  t.do(P['pc.b'], 'quiz.answer', { opt: 1 });
  t.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.equal(t.C().out, 'lose');
  assert.equal(t.C().victim, 'pc.a');
  t.do(HOST, 'stage.next'); assert.equal(t.s.stage, 'ch4.b2.lost');
  t.do(HOST, 'stage.next'); assert.equal(t.s.stage, 'ch4.b2.fell');
});

test('三神：粒子光束炮带行动前 fx；人数减少时按存活者缩放门槛、算上轮基准，剩 1 人时同数判两颗骰子相等', () => {
  const t = fight('ch4.b3', { skills: { 'pc.b': ['skill.b.steel.2.c'] }, hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  const fxLog = t.C().log.find(e => e.h === 'b3.guangshu');
  assert.deepEqual(fxLog.a.fx, { target: 'goal', from: 1000, to: 900 });
  // 先跑一回合 1 颗骰子记录 prevSums
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'big', stake: 1 });
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
  assert.ok(t.C().wager.prevSums[1]['pc.a'] >= 1);
  // 模拟 pc.b 和 pc.c 阵亡，只剩 pc.a 1 人
  t.C().down['pc.b'] = true; t.C().down['pc.c'] = true;
  t.s.party.pcs['pc.b'].hp = 0; t.s.party.pcs['pc.c'].hp = 0;
  t.do(P['pc.a'], 'wager.next'); // 只有存活的 pc.a 确认就能进下一回合
  assert.equal(t.C().wager.phase, 'vote');
  assert.equal(t.C().wager.round, 2);
  // 跳到同数轮（idx 12，每人 2 颗骰子），1 人时按两颗骰子是否相等判胜负
  t.C().wager.idx = 12;
  t.do(P['pc.a'], 'wager.vote', { choice: 'same', stake: 1 });
  t.do(P['pc.a'], 'wager.roll', {});
  const d = t.C().wager.dice['pc.a'];
  assert.equal(d.length, 2);
  assert.equal(t.hp('pc.a') > 19, d[0] === d[1]);
});
