// 第四章三场对手战：用剧本的真实数据，从某一幕直接开打（像读档一样把状态摆到那一幕前面），单测规则。
import test from 'node:test';
import assert from 'node:assert/strict';
import story from '../stories/sanxiongdi/story.js';
import T from '../stories/sanxiongdi/text.js';
import { view } from '../server/view.js';
import ch4 from '../stories/sanxiongdi/ch4/chapter.js';
import { next, seedOf } from '../engine/core/rng.js';
import { HOST, P, seated } from './helpers.js';

const B3ROUNDS = ch4.stages.find(s => s.id === 'ch4.b3').combat.wager.rounds;
const RID = id => B3ROUNDS.findIndex(r => r.id === id);
// 钉死骰子点数：给 state.rng 换一个种子，使接下来的一次掷骰（或一连两次）正好出想要的点数
const seedForFace = f => { for (let s = 1; ; s++) { const sd = seedOf(s); if (1 + Math.floor(next(sd).value * 6) === f) return sd; } };
const seedForPair = (a, b) => {
  for (let s = 1; ; s++) {
    const sd = seedOf(s), r1 = next(sd);
    if (1 + Math.floor(r1.value * 6) !== a) continue;
    if (1 + Math.floor(next(r1.seed).value * 6) === b) return sd;
  }
};
const rollDie = (t, pc, face) => { t.s.rng = seedForFace(face); t.do(P[pc], 'wager.roll', {}); };
const rollPair = (t, pc, a, b) => { t.s.rng = seedForPair(a, b); t.do(P[pc], 'wager.roll', {}); };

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
// 三神：把当前回合摆成指定的玩法（三人各 20 点生命），三人同押一法各 1 点
const atRound = id => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  t.C().wager.idx = RID(id);
  return t;
};
const voteAll = (t, choice, stake = 1) => { for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice, stake }); };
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

test('鼠鼠大王：猫打中它 = 基础 1 + 天敌克制 1 + 喵吼功 1；龟打中不再减半', () => {
  const t = fight('ch4.b1', { skills: { 'pc.a': ['skill.a.kungfu.1.b'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.king') });
  assert.equal(t.C().foe.hp, 6); // 开战 9（师傅压制 +3）− 3
  const f = t.C().log.find(e => e.k === 'formula');
  assert.ok(f.host, '伤害构成只给主持人');
  const u = fight('ch4.b1');
  u.do(HOST, 'slots.fighter', { pc: 'pc.c' });
  u.do(P['pc.c'], 'slots.hit', { slot: slotOf(u, 'hole.king') });
  assert.equal(u.C().foe.hp, 8); // 9 − 基础 1，不减半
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

test('鼠鼠大王：居合第一次击中 +2、第二次不再加成；不再秒杀', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.ninja.1.b'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.c' });
  t.do(P['pc.c'], 'slots.hit', { slot: slotOf(t, 'hole.king') });
  assert.equal(t.C().foe.hp, 6); // 9 −（基础 1 + 居合 2）
  assert.equal(t.C().out, null);
  t.do(P['pc.c'], 'slots.hit', { slot: slotOf(t, 'hole.king') });
  assert.equal(t.C().foe.hp, 5); // 第二次只剩基础 1
});

test('鼠鼠大王：打赢了狗没掉过血吐天纳地 +10；主持人继续到「王冠滚落」', () => {
  const t = fight('ch4.b1', { skills: { 'pc.a': ['skill.a.kungfu.1.b'], 'pc.b': ['skill.b.dogtaoist.1.b'] } });
  const b0 = t.hp('pc.b');
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  assert.equal(t.do(HOST, 'stage.next').error, 'not-yet');
  for (let i = 0; i < 3; i++) t.do(P['pc.a'], 'slots.hit', { slot: slotOf(t, 'hole.king') }); // 每击 3 点：9 → 0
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

test('鼠鼠大王：放大缩小灯要先提案、全员同意才能选目标；只能用一次；缩小打掉对手两成（最少 1）', () => {
  const t = fight('ch4.b1', { items: { 'pc.a': ['item.fangda'] } });
  // 没提案通过，直接用不行
  assert.equal(t.do(P['pc.a'], 'combat.tool', { tool: 'b1.fangda', target: 'foe' }).error, 'not-now');
  // 不是持有者，发不起提案
  assert.equal(t.do(P['pc.b'], 'combat.propose', { kind: 'tool', id: 'b1.fangda' }).error, 'not-yours');
  t.do(P['pc.a'], 'combat.propose', { kind: 'tool', id: 'b1.fangda' });
  // 还没全票通过，照样用不了
  assert.equal(t.do(P['pc.a'], 'combat.tool', { tool: 'b1.fangda', target: 'foe' }).error, 'not-now');
  t.do(P['pc.b'], 'combat.vote', { id: t.C().prop.id, yes: true });
  t.do(P['pc.c'], 'combat.vote', { id: t.C().prop.id, yes: true });
  t.do(P['pc.a'], 'combat.tool', { tool: 'b1.fangda', target: 'foe' });
  assert.equal(t.C().foe.hp, 8); // 9 − max(1, floor(9 × 0.2)) = 9 − 1
  // 用过了：再提案也发不出去
  assert.equal(t.do(P['pc.a'], 'combat.propose', { kind: 'tool', id: 'b1.fangda' }).error, 'not-now');
});

test('鼠鼠大王：师傅压制——开战时它生命 +3（共 9）；龟的岩浆炮打它不再减半', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.watercannon.2.a'] } });
  assert.equal(t.C().foe.hp, 9);
  assert.equal(t.C().foe.max, 9);
  assert.ok(t.C().log.some(e => e.h === 'b1.shifu'), '开战播报师傅压制');
  t.do(HOST, 'slots.fighter', { pc: 'pc.c' });
  t.do(P['pc.c'], 'slots.hit', { slot: slotOf(t, 'hole.king') });
  assert.equal(t.C().foe.hp, 7); // 岩浆炮基础 2，不减半
});

test('海龟汤：龟不出战也能发动；没全票不执行，有人拒绝作废且不消耗；命中 BOSS −3 不直接获胜；整场一次', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.watercannon.2.c'] }, seed: 4 }); // seed 4：执行时命中汤底
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' }); // 出战的是猫，龟在旁边
  t.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' });
  assert.equal(t.C().foe.hp, 9, '还没表决完，不执行');
  assert.ok(!t.C().used['b1.haigui']);
  t.do(P['pc.a'], 'combat.vote', { id: t.C().prop.id, yes: false }); // 有人拒绝 → 作废
  assert.equal(t.C().prop, null);
  assert.ok(!t.C().used['b1.haigui'], '作废不消耗');
  assert.equal(t.C().foe.hp, 9);
  // 重新提案，全员同意 → 执行
  t.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' });
  t.do(P['pc.a'], 'combat.vote', { id: t.C().prop.id, yes: true });
  t.do(P['pc.b'], 'combat.vote', { id: t.C().prop.id, yes: true });
  assert.equal(t.C().foe.hp, 6); // 命中：BOSS −3
  assert.equal(t.C().out, null);
  assert.equal(t.C().used['b1.haigui'], 1);
  assert.equal(t.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' }).error, 'not-now', '整场只能发动一次');
});

test('海龟汤：没命中自己 −3、血量够就不死；BOSS 只剩 3 血时命中直接获胜；第二关没有这个技能', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.watercannon.2.c'] }, seed: 1 }); // seed 1：执行时未命中
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  const c0 = t.hp('pc.c');
  t.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' });
  t.do(P['pc.a'], 'combat.vote', { id: t.C().prop.id, yes: true });
  t.do(P['pc.b'], 'combat.vote', { id: t.C().prop.id, yes: true });
  assert.equal(t.hp('pc.c'), c0 - 3);
  assert.equal(t.C().out, null);
  assert.equal(t.C().foe.hp, 9);
  const u = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.watercannon.2.c'] }, seed: 4 }); // seed 4：命中
  u.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  u.C().foe.hp = 3; // 摆到命中即赢的血量
  u.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' });
  u.do(P['pc.a'], 'combat.vote', { id: u.C().prop.id, yes: true });
  u.do(P['pc.b'], 'combat.vote', { id: u.C().prop.id, yes: true });
  assert.equal(u.C().out, 'win');
  const v = fight('ch4.b2', { skills: { 'pc.c': ['skill.c.watercannon.2.c'] } });
  assert.equal(v.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' }).error, 'not-now', '第二关发不出海龟汤提案');
});

test('战斗提案：超时由服务器作废，不消耗', () => {
  const t = fight('ch4.b1', { skills: { 'pc.c': ['skill.c.watercannon.2.c'] } });
  t.do(HOST, 'slots.fighter', { pc: 'pc.a' });
  t.do(P['pc.c'], 'combat.propose', { kind: 'gamble', id: 'b1.haigui' });
  t.do({ role: 'system' }, 'combat.expire', { id: t.C().prop.id });
  assert.equal(t.C().prop, null);
  assert.ok(!t.C().used['b1.haigui']);
  assert.equal(t.C().foe.hp, 9);
});

test('百变小鹦：水上漂——答案不一致扣血时，猫能闪避不掉这 1 点', () => {
  const t = fight('ch4.b2', { skills: { 'pc.a': ['skill.a.kungfu.2.b'] }, seed: 2 }); // seed 2：闪避触发
  t.do(HOST, 'quiz.next');
  const a0 = t.hp('pc.a'), b0 = t.hp('pc.b');
  t.do(P['pc.a'], 'quiz.answer', { opt: 0 });
  t.do(P['pc.b'], 'quiz.answer', { opt: 0 });
  t.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.equal(t.hp('pc.a'), a0, '闪避成功，不掉血');
  assert.equal(t.hp('pc.b'), b0 - 1, '没有水上漂的人照样掉');
  assert.ok(t.C().log.some(e => e.h === 'b2.shuishang'));
  const u = fight('ch4.b2', { skills: { 'pc.a': ['skill.a.kungfu.2.b'] }, seed: 5 }); // seed 5：闪避不触发（抽题改池抽后种子重新校准）
  u.do(HOST, 'quiz.next');
  const ua0 = u.hp('pc.a');
  u.do(P['pc.a'], 'quiz.answer', { opt: 0 });
  u.do(P['pc.b'], 'quiz.answer', { opt: 0 });
  u.do(P['pc.c'], 'quiz.answer', { opt: 1 });
  assert.equal(u.hp('pc.a'), ua0 - 1);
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
  assert.equal(t.C().foe.hp, 3);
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


const B2 = ch4.stages.find(s => s.id === 'ch4.b2').combat.quiz;
const B2TEXT = T.chapters.ch4.combat['ch4.b2'].quiz;
const WILD_MARK = '【无厘头】';

test('百变小鹦题库：定稿 67 题，分类计数对；小知识都有正确答案与百科，题面无标记残留', () => {
  assert.equal(B2.bank.length, 67);
  const cats = {};
  for (const q of B2.bank) cats[q.cat] = (cats[q.cat] || 0) + 1;
  assert.deepEqual(cats, { daily: 20, truth: 7, know: 20, brain: 20 });
  assert.equal(B2.bank.filter(q => q.wild).length, 5, '带无厘头选项的题 5 道（全在真心话，日常已无无厘头题）');
  assert.equal(B2.wildMax, 3);
  assert.equal(B2.knowMax, 4);
  for (const q of B2.bank) {
    const x = B2TEXT[q.id];
    assert.ok(x?.q && x.opts.length === q.opts, q.id);
    const all = [x.q, ...x.opts, x.baike || '', x.baikeSrc || ''].join('');
    assert.ok(!all.includes(WILD_MARK) && !all.includes('正确答案：'), q.id + ' 有标记残留');
    if (q.cat === 'know') {
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.opts, q.id + ' 答案序号');
      assert.ok(x.baike?.length > 10 && x.baikeSrc, q.id + ' 百科与出处');
    } else {
      assert.equal(q.answer, undefined, q.id + ' 非小知识题不带答案');
      assert.equal(x.baike, undefined, q.id + ' 非小知识题不带百科');
    }
  }
});

test('百变小鹦抽题：一局不重复；无厘头最多 3 道、小知识最多 4 道，满额后不再出该类题', () => {
  const t = fight('ch4.b2', { hp: { 'pc.a': 99, 'pc.b': 99, 'pc.c': 99 } });
  t.C().foe.hp = 999; // 摆成打不完的局，专看抽题
  const byId = Object.fromEntries(B2.bank.map(q => [q.id, q]));
  const seen = [];
  let wildFullAt = -1, knowFullAt = -1;
  for (let i = 0; i < 49; i++) {
    t.do(HOST, 'quiz.next');
    seen.push(t.C().quiz.cur);
    if (t.C().quiz.wild === 3 && wildFullAt < 0) wildFullAt = i;
    if (t.C().quiz.know === 4 && knowFullAt < 0) knowFullAt = i;
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'quiz.answer', { opt: 0 });
    assert.equal(t.C().out, null);
  }
  // 双上限下能不重复出的题共 49 道（42 道普通 + 无厘头 3 + 小知识 4），抽满 49 题正好抽干可出池，第一轮内不重复
  assert.equal(new Set(seen).size, 49, '一轮内题目不重复');
  assert.ok(seen.filter(id => byId[id].wild).length <= 3, '无厘头题出现不超过 3 道');
  assert.ok(seen.filter(id => byId[id].cat === 'know').length <= 4, '小知识题出现不超过 4 道');
  // 穿插规则：第一题必是普通题；任意两道穿插题之间至少隔 2 道普通题
  const isInter = id => byId[id].wild || byId[id].cat === 'know';
  assert.ok(!isInter(seen[0]), '第一题必是普通题');
  const interAt = seen.map((id, i) => isInter(id) ? i : -1).filter(i => i >= 0);
  assert.equal(interAt.length, 7, '穿插题共 7 道（无厘头 3 + 小知识 4）');
  for (let k = 1; k < interAt.length; k++) assert.ok(interAt[k] - interAt[k - 1] >= 3, '两道穿插题之间至少隔 2 道普通题');
  assert.ok(wildFullAt >= 0 && knowFullAt >= 0, '49 题内两类都应抽满上限');
  seen.forEach((id, i) => {
    if (i > wildFullAt) assert.ok(!byId[id].wild, `第 ${i + 1} 题 ${id}：无厘头满额后不应再出`);
    if (i > knowFullAt) assert.ok(byId[id].cat !== 'know', `第 ${i + 1} 题 ${id}：小知识满额后不应再出`);
  });
});

test('百变小鹦抽题权重：日常权重 3 倍——300 局第一题里日常显著多于其他单类，第一题从不是穿插题', () => {
  const firsts = { daily: 0, brain: 0, truth: 0, inter: 0 };
  for (let s = 1; s <= 300; s++) {
    const t = fight('ch4.b2', { seed: s });
    t.do(HOST, 'quiz.next');
    const q = B2.bank.find(x => x.id === t.C().quiz.cur);
    if (q.wild || q.cat === 'know') firsts.inter++;
    else firsts[q.cat]++;
  }
  assert.equal(firsts.inter, 0, '第一题必是普通题');
  // 期望占比：日常 60/82 ≈ 73%、脑洞 20/82 ≈ 24%、真心话普通题 2/82 ≈ 2%（实测 226 / 65 / 9）
  assert.ok(firsts.daily > firsts.brain * 2, `日常 ${firsts.daily} 应显著多于脑洞 ${firsts.brain}（权重 3 倍）`);
});

test('百变小鹦穿插：无厘头与小知识都满额后，全程只出普通题', () => {
  const t = fight('ch4.b2', { hp: { 'pc.a': 99, 'pc.b': 99, 'pc.c': 99 } });
  t.C().foe.hp = 999;
  t.C().quiz.wild = 3; t.C().quiz.know = 4; // 摆成两类都满额
  const byId = Object.fromEntries(B2.bank.map(q => [q.id, q]));
  for (let i = 0; i < 10; i++) {
    t.do(HOST, 'quiz.next');
    const q = byId[t.C().quiz.cur];
    assert.ok(!q.wild && q.cat !== 'know', `第 ${i + 1} 题 ${q.id}：满额后不应再穿插`);
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'quiz.answer', { opt: 0 });
    assert.equal(t.C().out, null);
  }
});

test('百变小鹦百科卡：小知识题结算后进百科卡阶段，玩家翻不了页、主持人才行；非小知识题无此阶段', () => {
  const only = id => B2.bank.map(q => q.id).filter(x => x !== id);
  const t = fight('ch4.b2');
  t.C().quiz.used.push(...only('q.31')); // 摆池：只剩章鱼题（小知识）
  t.do(HOST, 'quiz.next');
  assert.equal(t.C().quiz.cur, 'q.31');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'quiz.answer', { opt: 0 });
  assert.equal(t.C().quiz.phase, 'baike');
  assert.equal(t.do(P['pc.a'], 'quiz.next').error, 'not-now', '百科卡阶段玩家点下一题无效');
  assert.equal(t.C().quiz.phase, 'baike');
  t.do(HOST, 'quiz.next');
  assert.equal(t.C().quiz.phase, 'ask');
  const u = fight('ch4.b2');
  u.C().quiz.used.push(...only('q.01')); // 只剩日常题
  u.do(HOST, 'quiz.next');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) u.do(P[pc], 'quiz.answer', { opt: 0 });
  assert.equal(u.C().quiz.phase, 'shown', '非小知识题结算后停在亮答案阶段，没有百科卡');
});

test('百变小鹦视图：小知识出题时主持人就看到正确答案与百科，玩家视图里没有；百科卡阶段全员可见', () => {
  const t = fight('ch4.b2');
  t.C().quiz.used.push(...B2.bank.map(q => q.id).filter(x => x !== 'q.31'));
  t.do(HOST, 'quiz.next');
  const body = B2TEXT['q.31'].baike;
  const hv = view(story, T, t.s, { role: 'host' });
  assert.equal(hv.combat.quiz.hostKnow.key, 'A');
  assert.equal(hv.combat.quiz.hostKnow.body, body);
  assert.equal(hv.combat.quiz.baike, null, '作答阶段还没有百科卡');
  const pv = view(story, T, t.s, { role: 'player', pc: 'pc.a', client: 'ca' });
  assert.equal(pv.combat.quiz.hostKnow, null, '玩家视图不带主持人预览');
  assert.equal(pv.combat.quiz.baike, null);
  assert.ok(!JSON.stringify(pv.combat).includes(body), '玩家视图不得包含百科正文');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'quiz.answer', { opt: 0 });
  const pv2 = view(story, T, t.s, { role: 'player', pc: 'pc.b', client: 'cb' });
  assert.equal(pv2.combat.quiz.phase, 'baike');
  assert.equal(pv2.combat.quiz.baike.body, body, '百科卡阶段玩家也能看到百科卡');
  assert.equal(pv2.combat.quiz.baike.key, 'A');
});

test('三神：押法要过半，注额各自下注、赌注是注额之和；只有轮到的人能掷；赢了加自己的注额 × 赔率', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  assert.equal(t.C().goal, 1000);
  t.do(P['pc.a'], 'wager.vote', { choice: 'big', stake: 3 });
  t.do(P['pc.b'], 'wager.vote', { choice: 'small', stake: 5 });
  assert.equal(t.do(P['pc.b'], 'wager.vote', { choice: 'big', stake: 5 }).error, 'submitted');
  t.do(P['pc.c'], 'wager.vote', { choice: 'big', stake: 9 });
  assert.deepEqual(t.C().wager.bet, { v: 'big', odds: 2, stakes: { 'pc.a': 3, 'pc.b': 5, 'pc.c': 9 }, total: 17 });
  assert.equal(t.C().wager.cur, 'pc.a');
  assert.equal(t.do(P['pc.b'], 'wager.roll', {}).error, 'not-yours');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
  const W = t.C().wager, won = W.total >= 11;
  const stakes = { 'pc.a': 3, 'pc.b': 5, 'pc.c': 9 };
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), won ? 20 + stakes[pc] * 2 : 20 - stakes[pc]);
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

test('三神：第 5 回合起最低押注 10——跨档先播报；注额之和不够不锁定、整注重投，够了才锁定', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  t.C().wager.phase = 'done'; t.C().wager.round = 4; // 摆到第 4 回合结束
  t.do(HOST, 'wager.next');
  assert.equal(t.C().wager.round, 5);
  assert.equal(t.C().wager.min, 10);
  assert.ok(t.C().log.some(e => e.h === 'b3.minup'), '跨入新档位先全屏播报');
  // 第 5 回合的玩法是随机抽的；把状态摆成奇偶轮再测注额（最低押注本身与玩法无关）
  t.C().wager.idx = RID('r.parity');
  if (t.C().wager.phase !== 'vote') { t.C().wager.phase = 'vote'; t.C().wager.queue = []; t.C().wager.cur = null; t.C().wager.leg = 0; t.C().wager.firstSum = null; }
  // 奇偶轮：每人押 1 点，总注额 3 < 10 → 不锁定
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'odd', stake: 1 });
  assert.equal(t.C().wager.phase, 'vote');
  assert.equal(t.C().wager.bet, null);
  assert.deepEqual(t.C().wager.votes, {}, '整注退回，押法票一并作废');
  assert.ok(t.C().log.some(e => e.k === 'lowbet'));
  // 重投：4 + 3 + 3 = 10，达标锁定
  t.do(P['pc.a'], 'wager.vote', { choice: 'odd', stake: 4 });
  t.do(P['pc.b'], 'wager.vote', { choice: 'odd', stake: 3 });
  t.do(P['pc.c'], 'wager.vote', { choice: 'odd', stake: 3 });
  assert.deepEqual(t.C().wager.bet, { v: 'odd', odds: 2, stakes: { 'pc.a': 4, 'pc.b': 3, 'pc.c': 3 }, total: 10 });
  assert.equal(t.C().wager.phase, 'roll');
});

test('三神：存活者生命合计低于最低押注时强制全押——只投押法，注额自动等于全部生命', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 3, 'pc.b': 3, 'pc.c': 3 } }); // 合计 9
  t.C().wager.phase = 'done'; t.C().wager.round = 4;
  t.do(HOST, 'wager.next'); // 第 5 回合最低 10 > 9
  assert.equal(t.C().wager.allin, true);
  assert.ok(t.C().log.some(e => e.h === 'b3.allin'), '强制全押有播报');
  // 第 5 回合的玩法是随机抽的；摆成奇偶轮再投票（全押口径与玩法无关）
  t.C().wager.idx = RID('r.parity');
  if (t.C().wager.phase !== 'vote') { t.C().wager.phase = 'vote'; t.C().wager.queue = []; t.C().wager.cur = null; t.C().wager.leg = 0; t.C().wager.firstSum = null; }
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'odd' }); // 不带注额
  assert.deepEqual(t.C().wager.bet.stakes, { 'pc.a': 3, 'pc.b': 3, 'pc.c': 3 });
  assert.equal(t.C().wager.bet.total, 9);
  assert.equal(t.C().wager.phase, 'roll');
});

test('三神：没过半重投；粒子光束炮把目标线降到 900；巨型炮台在「比上轮（等于 5）」那一局自己定点数', () => {
  const t = fight('ch4.b3', { skills: { 'pc.b': ['skill.b.steel.2.c', 'skill.b.steel.1.c1'] } });
  assert.equal(t.C().goal, 900);
  t.C().wager.idx = RID('r.vs5'); t.C().wager.round = 3; // 炮台按玩法认，不按第几回合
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
    t.C().wager.min = 0; // 这条只测手镯：不让第 5 回合起的最低押注把小额注卡住（最低押注有专测）
    // 抽到两段投掷的回合会停在第一轮投掷阶段：摆回投票阶段，按大小轮继续测
    if (t.C().wager.phase === 'roll') { const W = t.C().wager; W.phase = 'vote'; W.queue = []; W.cur = null; W.leg = 0; W.firstSum = null; }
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
  const t = fight('ch4.b3', { skills: { 'pc.c': ['skill.c.watercannon.3.c'] }, hp: { 'pc.a': 5, 'pc.b': 5, 'pc.c': 5 } });
  // 每回合全员全押（注额 = 全部生命，押该回合第一个选项）：输了就全倒下，靠种子把这一串回合打到输为止
  const alive = () => ['pc.a', 'pc.b', 'pc.c'].filter(pc => !t.C().down[pc]);
  for (let i = 0; i < 100 && !t.C().out; i++) {
    const W = t.C().wager;
    if (W.phase === 'roll') for (const pc of alive()) t.do(P[pc], 'wager.roll', {}); // 两段投掷的第一轮
    if (t.C().wager.phase === 'vote') {
      const choice = B3ROUNDS[t.C().wager.idx].choices[0].v;
      for (const pc of alive()) t.do(P[pc], 'wager.vote', { choice, stake: t.hp(pc) });
    }
    if (t.C().wager.phase === 'roll') for (const pc of alive()) t.do(P[pc], 'wager.roll', {});
    if (!t.C().out && t.C().wager.phase === 'done') t.do(HOST, 'wager.next');
  }
  assert.ok(t.C().log.some(e => e.h === 'b3.jixie') || t.C().used['b3.jixie'], '机械躯体救过一次');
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

test('三神：粒子光束炮带行动前 fx；人数减少时按存活者缩放门槛、算上轮基准，剩 1 人时同数按两颗骰子同点判全同', () => {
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
  // 跳到同数轮（每人 2 颗骰子），1 人时两颗骰子同点 = 全同，押「全同」按此判胜负
  t.C().wager.idx = RID('r.same');
  t.do(P['pc.a'], 'wager.vote', { choice: 'all', stake: 1 });
  t.do(P['pc.a'], 'wager.roll', {});
  const d = t.C().wager.dice['pc.a'];
  assert.equal(d.length, 2);
  assert.equal(t.hp('pc.a') > 19, d[0] === d[1]);
});

test('三神：前四回合只在老三样里轮换（大小→比上轮→奇偶→大小）', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  const plan = [['r.bigsmall', 'big'], ['r.vs5', 'big'], ['r.parity', 'odd'], ['r.bigsmall', 'big']];
  for (const [id, choice] of plan) {
    assert.equal(B3ROUNDS[t.C().wager.idx].id, id, `第 ${t.C().wager.round} 回合的玩法`);
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice, stake: 1 });
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
    assert.equal(t.C().wager.phase, 'done');
    t.do(HOST, 'wager.next');
  }
  assert.equal(t.C().wager.round, 5);
});

test('三神：单押拆选项——押 6 只认 6、押 15 只认 15、双押两个都算（赔率 20 / 20 / 10）', () => {
  let t = atRound('r.six15'); // 押 6，合计正好 6 → 赢
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 1); rollDie(t, 'pc.b', 2); rollDie(t, 'pc.c', 3);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.six15'); // 押 6，合计 15 → 不算中
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 5); rollDie(t, 'pc.b', 5); rollDie(t, 'pc.c', 5);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 19);
  t = atRound('r.six15'); // 押 15，合计 15 → 赢
  voteAll(t, 'hi');
  rollDie(t, 'pc.a', 5); rollDie(t, 'pc.b', 5); rollDie(t, 'pc.c', 5);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.six15'); // 押 6 或 15，合计 6 → 赢，赔率只有 10
  voteAll(t, 'both');
  rollDie(t, 'pc.a', 1); rollDie(t, 'pc.b', 2); rollDie(t, 'pc.c', 3);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 30);
});

test('三神：押 3 或 18 同样拆三项——押 3 只认 3、押 18 只认 18、双押赔率 10', () => {
  let t = atRound('r.three18');
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 1); rollDie(t, 'pc.b', 1); rollDie(t, 'pc.c', 1); // 合计 3
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.three18');
  voteAll(t, 'hi');
  rollDie(t, 'pc.a', 6); rollDie(t, 'pc.b', 6); rollDie(t, 'pc.c', 6); // 合计 18
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.three18'); // 押 3 掷出 18 → 不算中
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 6); rollDie(t, 'pc.b', 6); rollDie(t, 'pc.c', 6);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 19);
  t = atRound('r.three18');
  voteAll(t, 'both');
  rollDie(t, 'pc.a', 6); rollDie(t, 'pc.b', 6); rollDie(t, 'pc.c', 6);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 30);
});

test('三神：极端拆三项——押小极端只认低端、押大极端只认高端、押极端两端都算', () => {
  // 三人时：小极端 = 合计 ≤ 5，大极端 = 合计 ≥ 16
  let t = atRound('r.extreme');
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 1); rollDie(t, 'pc.b', 1); rollDie(t, 'pc.c', 2); // 合计 4
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.extreme'); // 押大极端掷出 4 → 不算中
  voteAll(t, 'hi');
  rollDie(t, 'pc.a', 1); rollDie(t, 'pc.b', 1); rollDie(t, 'pc.c', 2);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 19);
  t = atRound('r.extreme');
  voteAll(t, 'hi');
  rollDie(t, 'pc.a', 6); rollDie(t, 'pc.b', 6); rollDie(t, 'pc.c', 5); // 合计 17
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.extreme'); // 押极端：高端也算，赔率 10
  voteAll(t, 'ext');
  rollDie(t, 'pc.a', 6); rollDie(t, 'pc.b', 6); rollDie(t, 'pc.c', 5);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 30);
  t = atRound('r.extreme'); // 押极端掷出中段 → 输
  voteAll(t, 'ext');
  rollDie(t, 'pc.a', 3); rollDie(t, 'pc.b', 3); rollDie(t, 'pc.c', 4); // 合计 10
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 19);
});

test('三神：中段拆三项——押低段只认前半（9–10）、押高段只认后半（11–12）、押中段整段都算', () => {
  let t = atRound('r.middle');
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 3); rollDie(t, 'pc.b', 3); rollDie(t, 'pc.c', 4); // 合计 10，赔率 4
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 24);
  t = atRound('r.middle'); // 押低段掷出 12 → 不算中
  voteAll(t, 'lo');
  rollDie(t, 'pc.a', 4); rollDie(t, 'pc.b', 4); rollDie(t, 'pc.c', 4);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 19);
  t = atRound('r.middle');
  voteAll(t, 'hi');
  rollDie(t, 'pc.a', 3); rollDie(t, 'pc.b', 4); rollDie(t, 'pc.c', 4); // 合计 11
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 24);
  t = atRound('r.middle'); // 押中段：12 也算，赔率 2
  voteAll(t, 'mid');
  rollDie(t, 'pc.a', 4); rollDie(t, 'pc.b', 4); rollDie(t, 'pc.c', 4);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 22);
});

test('三神：同数改押形态——全不同（2 倍）/ 两人相同（5 倍）/ 三人全同（20 倍），按三人各自合计的形态判', () => {
  let t = atRound('r.same'); // 三人各自合计都是 3
  voteAll(t, 'all');
  rollPair(t, 'pc.a', 1, 2); rollPair(t, 'pc.b', 1, 2); rollPair(t, 'pc.c', 1, 2);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 40);
  t = atRound('r.same'); // 合计 3、3、4：恰好两人相同
  voteAll(t, 'pair');
  rollPair(t, 'pc.a', 1, 2); rollPair(t, 'pc.b', 1, 2); rollPair(t, 'pc.c', 2, 2);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 25);
  t = atRound('r.same'); // 合计 3、4、5：全都不同
  voteAll(t, 'none');
  rollPair(t, 'pc.a', 1, 2); rollPair(t, 'pc.b', 1, 3); rollPair(t, 'pc.c', 2, 3);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 22);
  t = atRound('r.same'); // 两人相同的局押了全同 → 输
  voteAll(t, 'all');
  rollPair(t, 'pc.a', 1, 2); rollPair(t, 'pc.b', 1, 2); rollPair(t, 'pc.c', 2, 2);
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 19);
});

test('三神：双骰两投——先投第一轮记下合计，再投票押第二轮比第一轮大 / 小 / 等于（赔率 2 / 2 / 10）', () => {
  const cases = [
    { seed: 20, choice: 'big', odds: 2, first: 19, second: 20 },
    { seed: 41, choice: 'small', odds: 2, first: 27, second: 19 },
    { seed: 185, choice: 'eq', odds: 10, first: 22, second: 22 },
  ];
  for (const { seed, choice, odds, first, second } of cases) {
    const t = fight('ch4.b3', { seed, hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
    t.C().wager.phase = 'done'; t.C().wager.round = 4; // 摆到第 4 回合结束
    t.do(HOST, 'wager.next'); // 第 5 回合起全池随机抽：这三个种子都抽到双骰两投（不是老三样，证明第 5 回合起能抽到其他玩法）
    assert.equal(B3ROUNDS[t.C().wager.idx].id, 'r.vs2');
    // 第一轮先投：这时投票还没开放
    assert.equal(t.C().wager.phase, 'roll');
    assert.equal(t.do(P['pc.a'], 'wager.vote', { choice, stake: 4 }).error, 'not-now');
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
    assert.equal(t.C().wager.firstSum, first, '第一轮合计记进本回合状态');
    assert.equal(t.C().wager.phase, 'vote', '第一轮投完才开放投票');
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice, stake: 4 });
    assert.equal(t.C().wager.phase, 'roll');
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
    assert.equal(t.C().wager.phase, 'done');
    assert.equal(Object.values(t.C().wager.sums).reduce((s, n) => s + n, 0), second);
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.hp(pc), 20 + 4 * odds, '判定基线是第一轮合计，赢了按自己注额 × 赔率结算');
    assert.equal(t.C().wager.last[2], second, '第二轮合计照旧记入 last，供之后的比上轮类回合当基准');
  }
});

test('三神：主持人复活倒下的人——给 1 点生命，本回合不插队，下一回合正常参与；活人不能复活', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  // 摆状态：甲这一回合倒下了（连不能救的标记一起摆上）
  t.s.party.pcs['pc.a'].hp = 0; t.C().down['pc.a'] = true; t.C().noRevive['pc.a'] = true;
  assert.equal(t.do(HOST, 'combat.hostRevive', { pc: 'pc.b' }).error, 'not-down');
  assert.equal(t.do(HOST, 'combat.hostRevive', { pc: 'pc.a' }).error, undefined);
  assert.equal(t.hp('pc.a'), 1);
  assert.equal(t.C().down['pc.a'], undefined);
  assert.equal(t.C().noRevive['pc.a'], undefined);
  // 本回合甲不插队：投不了票；乙丙两人投完就锁定、投掷
  assert.equal(t.do(P['pc.a'], 'wager.vote', { choice: 'big', stake: 1 }).error, 'not-yours');
  t.do(P['pc.b'], 'wager.vote', { choice: 'big', stake: 2 });
  t.do(P['pc.c'], 'wager.vote', { choice: 'big', stake: 2 });
  assert.equal(t.C().wager.phase, 'roll');
  assert.equal(t.C().wager.cur, 'pc.b');
  t.do(P['pc.b'], 'wager.roll', {});
  t.do(P['pc.c'], 'wager.roll', {});
  assert.equal(t.C().wager.phase, 'done');
  assert.equal(t.C().out, null, '有人被唤回，战斗没有误判负');
  // 下一回合：甲正常投票参与
  t.do(HOST, 'wager.next');
  assert.equal(t.C().wager.round, 2);
  assert.equal(t.do(P['pc.a'], 'wager.vote', { choice: 'big', stake: 1 }).error, undefined);
  assert.ok(t.C().wager.votes['pc.a']);
});

test('三神：复活不限次数——同一个人倒下两次、复活两次都行', () => {
  const t = fight('ch4.b3');
  for (let i = 0; i < 2; i++) {
    t.s.party.pcs['pc.c'].hp = 0; t.C().down['pc.c'] = true;
    assert.equal(t.do(HOST, 'combat.hostRevive', { pc: 'pc.c' }).error, undefined);
    assert.equal(t.hp('pc.c'), 1);
    assert.equal(t.C().down['pc.c'], undefined);
  }
});

test('三神：主持人回溯——生命、倒下、已用记录、投票都回到回合开始，之后能重新走完这一回合', () => {
  const t = fight('ch4.b3', { hp: { 'pc.a': 20, 'pc.b': 20, 'pc.c': 20 } });
  assert.equal(t.C().wager.round, 1);
  assert.ok(t.C().snap, '回合开始时存了快照');
  for (const [pc, stake] of [['pc.a', 3], ['pc.b', 5], ['pc.c', 9]]) t.do(P[pc], 'wager.vote', { choice: 'big', stake });
  assert.equal(t.C().wager.phase, 'roll');
  // 半路出事：甲倒下、乙生命被改、还多了一条已用记录
  t.s.party.pcs['pc.a'].hp = 0; t.C().down['pc.a'] = true;
  t.s.party.pcs['pc.b'].hp = 7;
  t.C().used['b3.test'] = 1;
  assert.equal(t.do(HOST, 'combat.hostRewind').error, undefined);
  assert.equal(t.C().wager.round, 1);
  assert.equal(t.C().wager.phase, 'vote');
  assert.deepEqual(t.C().wager.votes, {});
  assert.equal(t.C().wager.bet, null);
  assert.deepEqual(t.C().used, {});
  assert.equal(t.hp('pc.a'), 20); assert.equal(t.hp('pc.b'), 20); assert.equal(t.hp('pc.c'), 20);
  assert.equal(t.C().down['pc.a'], undefined);
  // 记录换了一幕，只剩回溯这一条（这一回合已播的不会再重复进历史）
  assert.equal(t.C().log.length, 1);
  assert.equal(t.C().log[0].k, 'rewind');
  // 重新走完这一回合
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'small', stake: 1 });
  assert.equal(t.C().wager.phase, 'roll');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
  assert.equal(t.C().wager.phase, 'done');
});

test('三神：复活和回溯只有主持人能用；别的关卡用不了', () => {
  const t = fight('ch4.b3');
  t.s.party.pcs['pc.a'].hp = 0; t.C().down['pc.a'] = true;
  assert.equal(t.do(P['pc.b'], 'combat.hostRevive', { pc: 'pc.a' }).error, 'forbidden');
  assert.equal(t.do(P['pc.b'], 'combat.hostRewind').error, 'forbidden');
  assert.equal(t.hp('pc.a'), 0);
  assert.equal(t.C().down['pc.a'], true);
  const u = fight('ch4.b1');
  assert.equal(u.do(HOST, 'combat.hostRewind').error, 'not-now');
  assert.equal(u.do(HOST, 'combat.hostRevive', { pc: 'pc.a' }).error, 'not-now');
});
