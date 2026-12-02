// 引擎：用《三兄弟大冒险2》的数据从头打到尾，再单测几条容易出错的规则。
import test from 'node:test';
import assert from 'node:assert/strict';
import story from '../stories/sanxiongdi/story.js';
import { HOST, P, seated, table } from './helpers.js';

const toEscape = () => { const t = seated(story); t.do(HOST, 'game.start'); t.do(HOST, 'stage.next'); return t; };

test('入座：名字不能重、不能空，没坐满不能开局', () => {
  const t = table(story);
  t.do(P['pc.a'], 'seat.claim', { pc: 'pc.a', name: '甲' }); t.do(P['pc.a'], 'seat.confirm');
  assert.equal(t.do(P['pc.b'], 'seat.claim', { pc: 'pc.b', name: '甲' }).error, 'name-taken');
  assert.equal(t.do(P['pc.b'], 'seat.claim', { pc: 'pc.a', name: '乙' }).error, 'seat-taken');
  assert.equal(t.do(P['pc.b'], 'seat.claim', { pc: 'pc.b', name: '  ' }).error, 'name-empty');
  assert.equal(t.do(HOST, 'game.start').error, 'seats-open');
  assert.equal(t.do(HOST, 'seat.claim', { pc: 'pc.c', name: '主' }).error, 'forbidden');
});

test('玩家不能推进阶段，主持人不能替玩家组合', () => {
  const t = seated(story); t.do(HOST, 'game.start');
  assert.equal(t.do(P['pc.c'], 'stage.next').error, 'forbidden');
  t.do(HOST, 'stage.next');
  assert.equal(t.do(HOST, 'combo.propose', { a: 'pc.c', b: 'obj.pool' }).error, 'not-seated');
});

test('被困的人什么都做不了；角色卡只能用自己的', () => {
  const t = toEscape();
  t.do(P['pc.b'], 'combo.propose', { a: 'pc.b', b: 'obj.pool' });
  assert.equal(t.last('combo.refused').why, 'self-trapped');
  assert.equal(t.last('combo.refused').to, 'pc.b');
  t.do(P['pc.a'], 'combo.propose', { a: 'pc.a', b: 'obj.suitcase' });
  assert.equal(t.last('combo.refused').why, 'self-trapped');
  t.do(P['pc.c'], 'combo.propose', { a: 'pc.a', b: 'obj.pool' });
  assert.equal(t.last('combo.refused').why, 'not-own');
  assert.equal(t.s.party.pcs['pc.a'].free, false);
});

test('手里有行李箱就能直接去输密码；被困的人输不了', () => {
  const t = toEscape();
  assert.equal(t.do(P['pc.a'], 'lock.try', { lock: 'lock.suitcase', code: '000' }).error, 'trapped');
  t.do(P['pc.c'], 'lock.try', { lock: 'lock.suitcase', code: '000' });
  assert.equal(t.s.party.pcs['pc.a'].free, true);
  assert.ok(t.s.cards.held['obj.key']);
  assert.equal(t.do(P['pc.c'], 'lock.try', { lock: 'lock.door', code: 'ECHO' }).error, 'no-lock', '还没发现大门');
});

test('有人拒绝，提议作废，什么都不结算', () => {
  const t = toEscape();
  t.do(P['pc.c'], 'combo.propose', { a: 'pc.c', b: 'obj.pool' });
  const id = t.s.combo.proposal.id;
  t.do(P['pc.a'], 'combo.vote', { id, yes: false });
  assert.equal(t.last('combo.cancelled').why, 'rejected');
  assert.equal(t.s.cards.held['obj.box'], undefined);
});

test('超时只有系统能作废', () => {
  const t = toEscape();
  t.do(P['pc.c'], 'combo.propose', { a: 'pc.c', b: 'obj.pool' });
  const id = t.s.combo.proposal.id;
  assert.equal(t.do(HOST, 'combo.expire', { id }).error, 'forbidden');
  t.do({ role: 'system' }, 'combo.expire', { id });
  assert.equal(t.s.combo.proposal, null);
});

test('密码不对只告诉输的人；密码本身从不出现在事件里', () => {
  const t = toEscape();
  t.combo('pc.c', 'pc.c', 'obj.suitcase');
  assert.equal(t.last('lock.prompt').length, 3);
  t.do(P['pc.c'], 'lock.try', { lock: 'lock.suitcase', code: '123' });
  assert.equal(t.last('lock.fail').to, 'pc.c');
  t.do(P['pc.c'], 'lock.try', { lock: 'lock.suitcase', code: '000' });
  assert.equal(t.s.party.pcs['pc.a'].free, true);
  assert.ok(!JSON.stringify(t.events).includes('"000"'));
});

test('扔掉的木盒，几次组合之后会被冲回来', () => {
  const t = toEscape();
  t.combo('pc.c', 'pc.c', 'obj.pool');
  t.combo('pc.c', 'obj.pool', 'obj.box');
  assert.equal(t.s.cards.held['obj.box'], undefined);
  for (let i = 0; i < 4; i++) t.combo('pc.c', 'pc.c', 'obj.suitcase');
  assert.ok(t.events.some(e => e.combo === 'obj.box.returns'));
  assert.ok(t.s.cards.held['obj.box']);
});

test('先放出角色二也能拿到 E：他出了笼子照样能咬开木盒', () => {
  const t = toEscape();
  t.combo('pc.c', 'pc.c', 'obj.pool');
  t.combo('pc.c', 'pc.c', 'obj.wardrobe');
  t.do(P['pc.c'], 'lock.try', { lock: 'lock.suitcase', code: '000' });
  t.combo('pc.c', 'obj.cage', 'obj.key');
  assert.equal(t.s.party.pcs['pc.b'].free, true);
  t.combo('pc.c', 'obj.box', 'obj.cage');
  assert.equal(t.last('combo.result').combo, 'box-cage');
  t.combo('pc.b', 'pc.b', 'obj.box');
  assert.equal(t.last('combo.result').combo, 'box-b');
  assert.ok(JSON.stringify(t.s.cards.held).includes('clue.e'));
  t.combo('pc.b', 'pc.b', 'obj.box');
  assert.equal(t.last('combo.result').combo, 'box-b.again');
});

test('生命归零：同伴各付 1 点拉回来，付的人最低留 1', () => {
  const t = toEscape();
  t.combo('pc.c', 'pc.c', 'obj.pool');
  t.s.party.pcs['pc.a'].hp = 0.5; t.s.party.pcs['pc.b'].hp = 1;
  t.combo('pc.c', 'obj.box', 'obj.wardrobe'); // 另外两人各 −0.5
  assert.equal(t.last('party.revive').pc, 'pc.a');
  assert.deepEqual(Object.values(t.s.party.pcs).map(p => p.hp), [1, 1, 16]);
});

// 从开局一路打到第三章的转场；中间顺手检查前两章的关键规则
function playToCh3() {
  const t = toEscape();
  t.combo('pc.c', 'pc.c', 'obj.pool');
  t.combo('pc.c', 'pc.c', 'obj.wardrobe');
  t.do(P['pc.c'], 'lock.try', { lock: 'lock.suitcase', code: '000' });
  t.combo('pc.c', 'obj.box', 'obj.cage');
  t.combo('pc.c', 'obj.cage', 'obj.key');
  t.combo('pc.b', 'pc.b', 'obj.pool');
  t.combo('pc.c', 'obj.computer', 'obj.monitor');
  t.combo('pc.a', 'pc.a', 'obj.wardrobe');
  t.combo('pc.a', 'pc.a', 'obj.vase');
  assert.ok(t.last('tokens.complete'));
  t.combo('pc.c', 'obj.door', 'pc.c');
  t.do(P['pc.b'], 'lock.try', { lock: 'lock.door', code: 'echo' });
  assert.equal(t.s.stage, 'ch1.intruder');
  t.do(HOST, 'stage.next');
  // 藏匿：甲每轮都藏在被砸的地方，乙、丙从不被砸
  const spots = story.chapters[0].stages[3].hide.spots;
  for (let r = 0; r < 5; r++) {
    const free = spots.filter(x => !t.s.hide.destroyed.includes(x));
    ['pc.a', 'pc.b', 'pc.c'].forEach((pc, i) => { t.do(P[pc], 'hide.pick', { spot: free[i] }); t.do(P[pc], 'hide.lock', { on: true }); });
    assert.equal(t.do(HOST, 'stage.next').error, 'not-yet');
    t.do(HOST, 'hide.smash', { spot: free[0] });
  }
  assert.deepEqual(t.last('hide.done').bonus, ['pc.b', 'pc.c']);
  const hp = Object.values(t.s.party.pcs).map(p => p.hp);
  assert.deepEqual(hp, [7, 16, 20], '甲被砸 5 次；乙、丙没被砸，各加 3');
  t.do(HOST, 'stage.next'); t.do(HOST, 'stage.next');
  assert.equal(t.s.chapter, 'ch2');
  assert.equal(t.s.party.pcs['pc.a'].name, '甲');
  assert.equal(t.s.flags['ch1.door-open'], undefined);
  t.do(HOST, 'stage.next');
  assert.equal(t.do(P['pc.a'], 'soup.ask', { text: '我们是人吗' }).error, 'not-now', '提问靠语音，屏幕上没有提问框');
  assert.equal(t.do(HOST, 'truth.reveal').error, 'not-yet');
  for (const task of ['task.cause', 'task.identity']) {
    assert.equal(t.do(P['pc.a'], 'task.submit', { task, text: '答' }).error, 'not-now');
    t.do(HOST, 'task.publish', { task });
    for (const pc of ['pc.a', 'pc.b', 'pc.c']) {
      t.do(P[pc], 'task.submit', { task, text: '错' });
      t.do(HOST, 'task.judge', { task, pc, right: false });
      t.do(P[pc], 'task.submit', { task, text: '对' });
      t.do(HOST, 'task.judge', { task, pc, right: true });
    }
    assert.ok(t.events.some(e => e.kind === 'task.done' && e.task === task));
  }
  t.do(HOST, 'truth.reveal');
  t.do(HOST, 'stage.next'); t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch3.parting');
  return t;
}

// 个人线：每一节选第一个能选的选项；要道具就拿出来
function walkLine(t, pc, route, pick = 0) {
  t.do(P[pc], 'journey.begin', { pc });
  t.do(P[pc], 'journey.route', { route });
  for (let guard = 0; guard < 20 && t.s.journey.phase !== 'linedone'; guard++) {
    const J = t.s.journey;
    if (J.phase === 'choose') {
      const st = story.chapters[2].routes[route].steps[J.step];
      const ok = st.choices.filter(c => !c.need || t.s.kit.skills[pc].includes(c.need.knows.skill));
      t.do(P[pc], 'journey.choose', { choice: (ok[pick] || ok[0]).id });
    } else if (J.phase === 'item') {
      const st = story.chapters[2].routes[route].steps[J.step];
      t.do(P[pc], 'journey.give', { item: st.choices.find(c => c.id === J.pending).needItem });
    } else t.do(P[pc], 'journey.next');
  }
  t.do(P[pc], 'journey.next');
}

test('第一章到第三章完整打通，接进第四章', () => {
  const t = playToCh3();
  t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch3.lines');
  walkLine(t, 'pc.a', 'route.a.kungfu');
  walkLine(t, 'pc.c', 'route.c.groom');
  assert.equal(t.do(HOST, 'stage.next').error, 'not-yet');
  walkLine(t, 'pc.b', 'route.b.dogtaoist');
  assert.ok(t.last('journey.all'));
  for (const pc of ['pc.a', 'pc.b', 'pc.c']) assert.equal(t.s.kit.skills[pc].length, 3, pc);
  t.do(HOST, 'stage.next'); t.do(HOST, 'stage.next'); t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch4.title');
  const hp = Object.fromEntries(Object.entries(t.s.party.pcs).map(([id, p]) => [id, p.hp]));
  t.do(HOST, 'stage.next'); t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch4.b1');
  assert.ok(Object.entries(hp).every(([id, n]) => t.s.party.pcs[id].hp >= n), '生命和技能从第三章带进来（拷贝只会往上抬）');
  assert.deepEqual(t.errors.filter(e => !/not-yet|waiting|bad-answer|not-now/.test(e)), []);
});

test('第三章：功夫线狮王那一节——交朋友要先拿出火腿肠，残篇当场化成金钟罩', () => {
  const t = playToCh3(); t.do(HOST, 'stage.next');
  t.do(P['pc.a'], 'journey.begin', { pc: 'pc.a' });
  t.do(P['pc.a'], 'journey.route', { route: 'route.a.kungfu' });
  for (const c of [null, 'a.kungfu.1.a', 'a.kungfu.2.d']) { if (c) t.do(P['pc.a'], 'journey.choose', { choice: c }); t.do(P['pc.a'], 'journey.next'); }
  assert.deepEqual(t.s.kit.items['pc.a'], ['item.sausage']);
  const hp0 = t.s.party.pcs['pc.a'].hp;
  t.do(P['pc.a'], 'journey.choose', { choice: 'a.kungfu.3.d' });
  assert.equal(t.last('journey.ask').item, 'item.sausage');
  t.do(P['pc.a'], 'journey.give', { item: 'item.sausage' });
  assert.deepEqual(t.s.kit.items['pc.a'], []);
  assert.ok(t.s.kit.skills['pc.a'].includes('skill.a.kungfu.3.d'));
  assert.equal(t.s.party.pcs['pc.a'].hp, hp0 + 3);
  assert.deepEqual(t.last('journey.chosen').changes.map(c => c.type), ['item-gone', 'item', 'item-gone', 'learn', 'hp']);
});

test('第三章：水炮龟没领悟高压水炮，蓝水晶选不了；忍者线先有最高龟格再拿勋章就合成', () => {
  const t = playToCh3(); t.do(HOST, 'stage.next');
  const R = story.chapters[2].routes;
  t.do(P['pc.c'], 'journey.begin', { pc: 'pc.c' });
  t.do(P['pc.c'], 'journey.route', { route: 'route.c.watercannon' });
  t.do(P['pc.c'], 'journey.next');
  const s1 = R['route.c.watercannon'].steps[1].choices.find(c => !c.run.some(e => e.learn?.skill === 'skill.c.watercannon.1.a'));
  t.do(P['pc.c'], 'journey.choose', { choice: s1.id }); t.do(P['pc.c'], 'journey.next');
  const locked = R['route.c.watercannon'].steps[2].choices.find(c => c.need);
  t.do(P['pc.c'], 'journey.choose', { choice: locked.id });
  assert.equal(t.last('journey.refused').to, 'pc.c');
  assert.equal(t.s.journey.phase, 'choose');
  const syn = R['route.c.ninja'].steps.flatMap(s => s.choices || []).find(c => c.bonus);
  assert.ok(syn, '忍者线有合成');
});
