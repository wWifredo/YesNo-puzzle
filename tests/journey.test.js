// 技能道具栏（kit）和个人线（journey）：用一个只有骨架的小剧本单测，不依赖任何剧情。
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOST, P, seated } from './helpers.js';

const L = (pc, skill) => ({ learn: { pc, skill } });
const story = {
  schema: 1, id: 'story.test',
  pcs: [{ id: 'pc.a', hp: 10 }, { id: 'pc.b', hp: 10 }, { id: 'pc.c', hp: 10 }],
  kit: {
    skills: { 'skill.one': { grade: 'A' }, 'skill.tough': { grade: 'B', hp: 2 }, 'skill.combo': { grade: 'S' } },
    items: { 'item.key': {}, 'item.food': { use: { hp: 3 } }, 'item.armor': { equip: { hp: 4 } } },
  },
  chapters: [{
    id: 'ch1', maps: [], entry: {}, journey: { routes: { 'pc.a': ['route.x'], 'pc.b': ['route.y'], 'pc.c': ['route.y'] } },
    routes: {
      'route.x': { steps: [
        { id: 'x.1', run: [{ give: { pc: 'actor', item: 'item.key' } }, { give: { pc: 'actor', item: 'item.food' } }], choices: [
          { id: 'x.1.a', need: { knows: { pc: 'actor', skill: 'skill.one' } }, run: [L('actor', 'skill.combo')] },
          { id: 'x.1.b', needItem: 'item.key', run: [L('actor', 'skill.one')], bonus: { when: { knows: { pc: 'actor', skill: 'skill.one' } }, run: [L('actor', 'skill.combo')] } },
        ] },
        { id: 'x.2', run: [L('actor', 'skill.tough'), { give: { pc: 'actor', item: 'item.armor' } }] },
      ] },
      'route.y': { steps: [{ id: 'y.1', choices: [{ id: 'y.1.a', run: [] }] }] },
    },
    stages: [{ id: 'ch1.lines', type: 'play', module: 'journey' }, { id: 'ch1.end', type: 'gate' }],
  }],
};

const start = () => { const t = seated(story); t.do(HOST, 'game.start'); return t; };

test('个人线选人需要全员投票按票多生效，平票重投；进入个人线后只有本人能选路线和选项', () => {
  const t = start();
  // 第一人投票不立即生效，重复投票被拒
  t.do(P['pc.b'], 'journey.begin', { pc: 'pc.a' });
  assert.equal(t.s.journey.phase, 'select');
  assert.equal(t.s.journey.cur, null);
  assert.equal(t.do(P['pc.b'], 'journey.begin', { pc: 'pc.b' }).error, 'submitted');
  // 1-1-1 平票重投
  t.do(P['pc.a'], 'journey.begin', { pc: 'pc.b' });
  t.do(P['pc.c'], 'journey.begin', { pc: 'pc.c' });
  assert.equal(t.s.journey.phase, 'select');
  assert.equal(t.s.journey.tie, true);
  assert.deepEqual(t.s.journey.votes, {});
  // 2-1 多数胜出
  t.do(P['pc.a'], 'journey.begin', { pc: 'pc.a' });
  t.do(P['pc.b'], 'journey.begin', { pc: 'pc.a' });
  t.do(P['pc.c'], 'journey.begin', { pc: 'pc.b' });
  assert.equal(t.s.journey.cur, 'pc.a');
  assert.equal(t.s.journey.phase, 'route');
  assert.equal(t.s.journey.tie, false);
  assert.equal(t.do(P['pc.b'], 'journey.route', { route: 'route.x' }).error, 'not-yours');
  assert.equal(t.do(P['pc.a'], 'journey.route', { route: 'route.y' }).error, 'no-route');
  assert.equal(t.do(P['pc.b'], 'journey.begin', { pc: 'pc.b' }).error, 'busy', '一次只走一个人');
});

test('没领悟需要的技能：只告诉选的人；要道具的选项先拿出道具才结算，再触发合成', () => {
  const t = start();
  t.do(HOST, 'journey.begin', { pc: 'pc.a' });
  t.do(P['pc.a'], 'journey.route', { route: 'route.x' });
  assert.deepEqual(t.s.kit.items['pc.a'], ['item.key', 'item.food']);
  t.do(P['pc.a'], 'journey.choose', { choice: 'x.1.a' });
  assert.equal(t.last('journey.refused').to, 'pc.a');
  assert.equal(t.s.journey.phase, 'choose');
  t.do(P['pc.a'], 'journey.choose', { choice: 'x.1.b' });
  assert.equal(t.s.journey.phase, 'item');
  assert.equal(t.do(P['pc.a'], 'journey.give', { item: 'item.food' }).error, 'wrong-item');
  t.do(P['pc.a'], 'journey.give', { item: 'item.key' });
  assert.deepEqual(t.s.kit.items['pc.a'], ['item.food']);
  assert.deepEqual(t.s.kit.skills['pc.a'], ['skill.one', 'skill.combo'], '领悟之后马上合成');
  const ch = t.last('journey.chosen').changes;
  assert.deepEqual(ch.filter(c => c.type === 'learn').map(c => !!c.syn), [false, true], '合成得到的标出来');
});

test('技能和装备的生命加成；能用的道具用掉回血；走完回到选人，全走完主持人才能继续', () => {
  const t = start();
  const run = (pc, route, choice) => { t.do(HOST, 'journey.begin', { pc }); t.do(P[pc], 'journey.route', { route }); if (choice) t.do(P[pc], 'journey.choose', { choice }); };
  run('pc.a', 'route.x', 'x.1.b'); t.do(P['pc.a'], 'journey.give', { item: 'item.key' });
  t.do(P['pc.a'], 'journey.next');
  assert.equal(t.s.party.pcs['pc.a'].hp, 16, '+2 技能 +4 装备');
  assert.equal(t.do(P['pc.a'], 'kit.use', { item: 'item.armor' }).error, 'not-usable');
  t.do(P['pc.a'], 'kit.use', { item: 'item.food' });
  assert.equal(t.s.party.pcs['pc.a'].hp, 19);
  assert.equal(t.do(P['pc.b'], 'kit.use', { item: 'item.food' }).error, 'no-item');
  t.do(P['pc.a'], 'journey.next');
  assert.equal(t.s.journey.phase, 'linedone');
  t.do(P['pc.a'], 'journey.next');
  assert.equal(t.do(P['pc.a'], 'journey.begin', { pc: 'pc.a' }).error, 'done');
  assert.equal(t.do(HOST, 'stage.next').error, 'not-yet');
  run('pc.b', 'route.y', 'y.1.a'); t.do(HOST, 'journey.next'); t.do(HOST, 'journey.next'); t.do(HOST, 'journey.next');
  // 只剩最后一个人时，玩家可直接开始无需再投票
  t.do(P['pc.c'], 'journey.begin', { pc: 'pc.c' });
  assert.equal(t.s.journey.cur, 'pc.c');
  t.do(P['pc.c'], 'journey.route', { route: 'route.y' });
  t.do(P['pc.c'], 'journey.choose', { choice: 'y.1.a' });
  t.do(HOST, 'journey.next'); t.do(HOST, 'journey.next'); t.do(HOST, 'journey.next');
  assert.ok(t.last('journey.all'));
  t.do(HOST, 'stage.next');
  assert.equal(t.s.stage, 'ch1.end');
  assert.deepEqual(t.s.kit.skills['pc.a'], ['skill.one', 'skill.combo', 'skill.tough'], '技能跟着人走');
});
