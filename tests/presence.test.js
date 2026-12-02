// 在场感：别人的鼠标和点击特效。只转发给同桌的其他玩家和旁观者；主持人不收；藏匿时关掉；限速。
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { presence } from '../server/presence.js';
import { STORIES } from '../stories/index.js';

const pcs = ['pc.a', 'pc.b', 'pc.c'];
function setup() {
  let now = 1000;
  const room = new Room(STORIES[0], { seed: 3, clock: { now: () => now } });
  const fx = presence(room);
  const box = {};
  const conn = (name, extra) => { const c = { client: name, ...extra, got: [], send: m => { if (m.fx) c.got.push(m.fx); } }; box[name] = c; room.join(c); return c; };
  conn('host', { host: true });
  pcs.forEach((pc, i) => { conn('p' + i); room.apply({ role: 'player', client: 'p' + i }, { type: 'seat.claim', args: { pc, name: '名' + i } }); room.apply({ role: 'player', client: 'p' + i }, { type: 'seat.confirm' }); });
  conn('watch');
  room.apply({ role: 'host', client: 'host' }, { type: 'game.start' });
  return { room, fx, box, tick: ms => { now += ms; } };
}

test('点一下：其他玩家和旁观者都收到，自己和主持人不收；不带真实 client', () => {
  const s = setup();
  s.fx.input('watch', { t: 'tap', x: 0.5, y: 0.25 });
  for (const n of ['p0', 'p1', 'p2']) assert.equal(s.box[n].got.at(-1).t, 'tap');
  assert.equal(s.box.watch.got.length, 0);
  assert.equal(s.box.host.got.length, 0);
  const m = s.box.p0.got.at(-1);
  assert.match(m.name, /肥鱼/); assert.equal(m.seat, false); assert.equal(m.ef, 'fish');
  assert.ok(!JSON.stringify(m).includes('watch'));
  s.fx.input('watch', { t: 'move', x: 0.4, y: 0.4 });
  assert.equal(s.box.p0.got.at(-1).name, m.name, '同一旁观者名字保持不变');
  s.fx.input('p1', { t: 'move', x: 2, y: -1 });
  const mv = s.box.p0.got.at(-1);
  assert.equal(mv.name, '名1'); assert.deepEqual([mv.x, mv.y], [1, 0], '越界的坐标夹回窗口里');
});

test('限速：一秒里最多 25 次点击', () => {
  const s = setup();
  for (let i = 0; i < 40; i++) s.fx.input('p0', { t: 'tap', x: 0.1, y: 0.1 });
  assert.equal(s.box.p1.got.length, 25);
  s.tick(1000);
  s.fx.input('p0', { t: 'tap', x: 0.1, y: 0.1 });
  assert.equal(s.box.p1.got.length, 26);
});

test('藏匿阶段整个关掉：鼠标会暴露藏在哪', () => {
  const s = setup();
  s.fx.sync();
  s.room.state = { ...s.room.state, stage: 'ch1.hide' }; // 只看阶段，不走完前面的流程
  assert.equal(s.fx.quiet(), true);
  s.fx.sync();
  assert.equal(s.box.p1.got.at(-1).t, 'clear', '进藏匿时叫大家收掉别人的鼠标');
  assert.equal(s.box.host.got.length, 0);
  s.box.p1.got.length = 0;
  s.fx.input('p0', { t: 'move', x: 0.3, y: 0.3 });
  assert.equal(s.box.p1.got.length, 0);
});

test('不认识的消息、没连上的人都不转发', () => {
  const s = setup();
  assert.equal(s.fx.input('p0', { t: 'boom' }).error, 'bad');
  assert.equal(s.fx.input('nobody', { t: 'tap', x: 0, y: 0 }).error, 'not-here');
});

test('对手战暗选阶段（问答作答、押骰投票）同样关掉在场感', () => {
  const s = setup();
  s.fx.sync();
  s.room.state = { ...s.room.state, chapter: 'ch4', stage: 'ch4.b2', combat: { mode: 'quiz', quiz: { phase: 'ask' } } };
  assert.equal(s.fx.quiet(), true);
  s.fx.sync();
  assert.equal(s.box.p1.got.at(-1).t, 'clear');
  s.box.p1.got.length = 0;
  s.fx.input('p0', { t: 'tap', x: 0.4, y: 0.5 });
  assert.equal(s.box.p1.got.length, 0);

  s.room.state = { ...s.room.state, combat: { mode: 'quiz', quiz: { phase: 'shown' } } };
  assert.equal(s.fx.quiet(), false);
  s.fx.sync();
  s.fx.input('p0', { t: 'tap', x: 0.4, y: 0.5 });
  assert.equal(s.box.p1.got.length, 1);

  s.room.state = { ...s.room.state, chapter: 'ch4', stage: 'ch4.b3', combat: { mode: 'wager', wager: { phase: 'vote' } } };
  assert.equal(s.fx.quiet(), true);
  s.fx.sync();
  assert.equal(s.box.p1.got.at(-1).t, 'clear');

  s.room.state = { ...s.room.state, combat: { mode: 'wager', wager: { phase: 'roll' } } };
  assert.equal(s.fx.quiet(), false);
});

test('点击特效同步随机类型；卡槽预览同时推给其他玩家和主持人', () => {
  const s = setup();
  s.fx.input('p0', { t: 'tap', x: 0.3, y: 0.6, ef: 'leaves' });
  assert.equal(s.box.p1.got.at(-1).ef, 'leaves');
  assert.equal(s.box.host.got.length, 0);

  s.fx.input('p0', { t: 'tap', x: 0.3, y: 0.6, ef: 'not-a-real-fx' });
  assert.equal(s.box.p1.got.at(-1).ef, undefined);

  s.fx.input('p2', { t: 'slot', i: 0, card: 'pc.c' });
  assert.deepEqual(s.box.p0.got.at(-1), { t: 'slot', id: 1, name: '名2', i: 0, card: 'pc.c' });
  assert.deepEqual(s.box.host.got.at(-1), { t: 'slot', id: 1, name: '名2', i: 0, card: 'pc.c' });
  assert.equal(s.box.p2.got.length, 2, '自己不收自己的预览');
  assert.equal(s.fx.input('p2', { t: 'slot', i: 3, card: 'pc.c' }).error, 'bad');
});
