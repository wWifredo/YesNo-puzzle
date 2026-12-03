// 段落存档点与主持人跳章：进入段落自动记录、跳回时整份状态还原、后面的存档点作废、只有主持人能跳、只有主持人视图有列表。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import story from '../stories/sanxiongdi/story.js';
import { STORIES } from '../stories/index.js';
import { view } from '../server/view.js';
import { HOST, P, seated } from './helpers.js';

const T = STORIES[0].text;
// 把当前阶段摆到目标段落的前一幕，再由主持人推进——enterStage 会在进入目标段落时记存档点
const enter = (t, chapter, stage) => { Object.assign(t.s, { chapter, stage }); t.do(HOST, 'stage.next'); };
const toB3 = t => { enter(t, 'ch4', 'ch4.b1.intro'); enter(t, 'ch4', 'ch4.b2.intro'); enter(t, 'ch4', 'ch4.b3.intro'); };

test('存档点声明：七个段落入口与标签', () => {
  assert.deepEqual(story.checkpoints, [
    { stage: 'ch1.intro', label: '第一章 · 密室' },
    { stage: 'ch1.intruder', label: '第一章 · 藏匿' },
    { stage: 'ch2.title', label: '第二章 · 海龟汤' },
    { stage: 'ch3.parting', label: '第三章 · 分别' },
    { stage: 'ch4.b1', label: '终章 · 鼠鼠大王' },
    { stage: 'ch4.b2', label: '终章 · 百变小鹦' },
    { stage: 'ch4.b3', label: '终章 · 三神' },
  ]);
});

test('存档点：进入段落时自动记录', () => {
  const t = seated(story); t.do(HOST, 'game.start');
  assert.deepEqual(Object.keys(t.s.checkpoints), ['ch1.intro']);
  assert.equal(t.s.checkpoints['ch1.intro'].label, '第一章 · 密室');
  enter(t, 'ch1', 'ch1.end'); assert.equal(t.s.stage, 'ch2.title');
  enter(t, 'ch2', 'ch2.farewell'); assert.equal(t.s.stage, 'ch3.parting');
  toB3(t); assert.equal(t.s.stage, 'ch4.b3');
  assert.deepEqual(Object.keys(t.s.checkpoints), ['ch1.intro', 'ch2.title', 'ch3.parting', 'ch4.b1', 'ch4.b2', 'ch4.b3']);
  assert.equal(t.s.checkpoints['ch4.b3'].label, '终章 · 三神');
});

test('存档点：密室结算推进进入藏匿入口也记录', () => {
  const t = seated(story); t.do(HOST, 'game.start'); t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch1.escape');
  t.s.pendingAdvance = true; // 密室走完时游戏就是置这个旗标，结算末尾由 flow 统一推进
  t.s.locks.seen['lock.suitcase'] = true;
  const r = t.do(P['pc.c'], 'lock.try', { lock: 'lock.suitcase', code: '000' });
  assert.equal(r.error, undefined);
  assert.equal(t.s.stage, 'ch1.intruder');
  assert.equal(t.s.checkpoints['ch1.intruder']?.label, '第一章 · 藏匿');
});

test('跳章：三神里改动过的状态跳回三神存档点，回到刚进三神的样子', () => {
  const t = seated(story); t.do(HOST, 'game.start');
  t.s.kit.skills['pc.c'] = ['c.shuipao.gaoya']; // 第三章所得，进三神前就带着
  toB3(t);
  const hp0 = t.s.party.pcs['pc.a'].hp, goal0 = t.s.combat.goal;
  // 在三神里走完一轮，并改动状态（生命、已用记录、多带的技能）
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.vote', { choice: 'big', stake: 5 });
  t.do(HOST, 'wager.next');
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) t.do(P[pc], 'wager.roll', {});
  t.do(HOST, 'wager.next');
  assert.equal(t.s.combat.wager.round, 2);
  t.s.party.pcs['pc.a'].hp = 2;
  t.s.combat.used['x.test'] = true;
  t.s.kit.skills['pc.c'].push('c.shuipao.yanjiang');
  const r = t.do(HOST, 'host.gotoChapter', { id: 'ch4.b3' });
  assert.equal(r.error, undefined);
  assert.equal(t.s.stage, 'ch4.b3');
  assert.equal(t.s.combat.wager.round, 1);
  assert.equal(t.s.combat.goal, goal0);
  assert.deepEqual(t.s.combat.used, {});
  assert.equal(t.s.party.pcs['pc.a'].hp, hp0);
  assert.equal(t.s.party.pcs['pc.a'].name, '甲');
  assert.deepEqual(t.s.kit.skills['pc.c'], ['c.shuipao.gaoya']);
  // 三神是最后一个段落：跳回后已记录的存档点一个不少、也没有更靠后的（本局直达终章，二、三章未进入故不在列）
  assert.deepEqual(Object.keys(t.s.checkpoints), ['ch1.intro', 'ch4.b1', 'ch4.b2', 'ch4.b3']);
});

test('跳章：跳回第二章后第三章起的存档点作废；玩家无权跳章；存档点列表只给主持人', () => {
  const t = seated(story); t.do(HOST, 'game.start');
  enter(t, 'ch1', 'ch1.end'); enter(t, 'ch2', 'ch2.farewell'); toB3(t);
  let hv = view(story, T, t.s, { role: 'host' });
  assert.deepEqual(hv.checkpoints.map(c => c.id), ['ch1.intro', 'ch2.title', 'ch3.parting', 'ch4.b1', 'ch4.b2', 'ch4.b3']);
  assert.equal(hv.checkpoints.at(-1).current, true);
  assert.equal(hv.checkpoints.at(-1).label, '终章 · 三神');
  assert.equal(view(story, T, t.s, { role: 'player', pc: 'pc.a', client: 'ca' }).checkpoints, undefined);
  assert.equal(t.do(P['pc.a'], 'host.gotoChapter', { id: 'ch2.title' }).error, 'forbidden');
  assert.equal(t.do(HOST, 'host.gotoChapter', { id: 'ch2.title' }).error, undefined);
  assert.equal(t.s.stage, 'ch2.title');
  assert.equal(t.s.chapter, 'ch2');
  assert.deepEqual(Object.keys(t.s.checkpoints), ['ch1.intro', 'ch2.title']);
  assert.equal(t.do(HOST, 'host.gotoChapter', { id: 'ch4.b3' }).error, 'no-checkpoint');
  hv = view(story, T, t.s, { role: 'host' });
  assert.deepEqual(hv.checkpoints.map(c => c.id), ['ch1.intro', 'ch2.title']);
  assert.equal(hv.checkpoints.at(-1).current, true);
});
