// 服务器：可见性和挑句子。用假连接收消息，检查谁收到了什么。
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { STORIES } from '../stories/index.js';

const E = STORIES[0];
const pcs = ['pc.a', 'pc.b', 'pc.c'];

function setup() {
  const room = new Room(E, { seed: 3 });
  const box = {};
  const conn = (name, extra) => { const c = { client: name, ...extra, got: [], send: m => c.got.push(m) }; box[name] = c; room.join(c); return c; };
  conn('host', { host: true });
  pcs.forEach((pc, i) => { conn('p' + i); room.apply({ role: 'player', client: 'p' + i }, { type: 'seat.claim', args: { pc, name: '名' + i } }); room.apply({ role: 'player', client: 'p' + i }, { type: 'seat.confirm' }); });
  conn('watch', { follow: 'pc.b' });
  const H = { role: 'host', client: 'host' }, P = i => ({ role: 'player', client: 'p' + i });
  const combo = (i, a, b) => { room.apply(P(i), { type: 'combo.propose', args: { a, b } }); const pr = room.state.combo.proposal; if (pr) pcs.forEach((pc, j) => { if (pr.votes[pc] === null) room.apply(P(j), { type: 'combo.vote', args: { id: pr.id, yes: true } }); }); };
  return { room, box, H, P, combo, last: n => box[n].got.at(-1) };
}

test('开场：三人看同一段大字；被困的人也看得到屋里的东西，只是做不了', () => {
  const s = setup();
  s.room.apply(s.H, { type: 'game.start' });
  assert.deepEqual(s.last('p0').beats[0].lines, s.last('p2').beats[0].lines);
  assert.ok(s.last('p0').beats[0].lines.length > 0);
  s.room.apply(s.H, { type: 'stage.next' });
  assert.equal(s.last('p0').view.cards.items.length, 3);
  assert.equal(s.last('p0').view.cards.pcs.find(c => c.id === 'pc.a').trapped, true);
  s.room.apply(s.P(0), { type: 'combo.propose', args: { a: 'pc.a', b: 'obj.pool' } });
  assert.deepEqual(s.last('p0').beats[0].cast, ['被困中，无法行动']);
  assert.equal(s.last('p2').beats.length, 0, '别人不知道');
});

test('密码从不下发给任何人', () => {
  const s = setup();
  s.room.apply(s.H, { type: 'game.start' }); s.room.apply(s.H, { type: 'stage.next' });
  s.combo(2, 'pc.c', 'obj.suitcase');
  assert.equal(s.last('p2').beats.find(b => b.kind === 'lock.prompt').data.length, 3);
  assert.ok(!s.last('p0').beats.some(b => b.kind === 'lock.prompt'), '密码盘只弹给发起人');
  for (const c of Object.values(s.box)) assert.ok(!JSON.stringify(c.got).includes('"000"') && !JSON.stringify(c.got).includes('ECHO'));
});

test('结算：叙述先、播报后，名字换成玩家起的', () => {
  const s = setup();
  s.room.apply(s.H, { type: 'game.start' }); s.room.apply(s.H, { type: 'stage.next' });
  s.combo(2, 'pc.c', 'obj.suitcase');
  s.room.apply(s.P(2), { type: 'lock.try', args: { lock: 'lock.suitcase', code: '000' } });
  const b = s.last('p1').beats.find(x => x.kind === 'lock.opened');
  assert.ok(b.narr.startsWith('锁开了'));
  assert.deepEqual(b.cast, ['名0 已脱困', '获得：钥匙']);
});

test('表决超时由服务器作废', () => {
  mock.timers.enable(Number(process.versions.node.split('.')[0]) >= 20 ? { apis: ['setTimeout'] } : ['setTimeout']);
  try {
    const s = setup();
    s.room.apply(s.H, { type: 'game.start' }); s.room.apply(s.H, { type: 'stage.next' });
    s.room.apply(s.P(2), { type: 'combo.propose', args: { a: 'pc.c', b: 'obj.pool' } });
    assert.ok(s.last('p2').view.proposal.deadline);
    mock.timers.tick(10001);
    assert.equal(s.room.state.combo.proposal, null);
    assert.deepEqual(s.last('p0').beats[0].cast, ['超时未表决，提案作废']);
  } finally { mock.timers.reset(); }
});

test('藏匿：主持人看不到谁藏在哪；砸中谁大家都知道', () => {
  const s = setup();
  s.room.apply(s.H, { type: 'game.start' });
  const st = structuredClone(s.room.state);
  // 直接跳到藏匿阶段
  s.room.state = { ...st, chapter: 'ch1', stage: 'ch1.intruder' };
  s.room.apply(s.H, { type: 'stage.next' });
  pcs.forEach((pc, i) => s.room.apply(s.P(i), { type: 'hide.pick', args: { spot: 'spot.pool' } }));
  assert.deepEqual(s.last('host').view.hide.spot, {});
  assert.equal(s.last('p1').view.hide.spot['pc.a'], 'spot.pool');
  pcs.forEach((pc, i) => s.room.apply(s.P(i), { type: 'hide.lock', args: { on: true } }));
  s.room.apply(s.H, { type: 'hide.smash', args: { spot: 'spot.pool' } });
  assert.ok(s.last('p0').beats[0].narr.includes('名0') && s.last('p0').beats[0].narr.includes('被砸中了'));
  assert.ok(s.last('host').beats[0].narr.includes('名0'));
});

test('第二章：三段汤面合在一起给所有人看同一份（不标人名）；汤底等任务完成才给玩家', () => {
  const s = setup();
  s.room.apply(s.H, { type: 'game.start' });
  s.room.state = { ...structuredClone(s.room.state), chapter: 'ch1', stage: 'ch1.end' };
  s.room.apply(s.H, { type: 'stage.next' }); s.room.apply(s.H, { type: 'stage.next' });
  const a = s.last('p0').view;
  assert.deepEqual(Object.keys(a.faces), ['all']);
  assert.equal(a.faces.all, s.last('p1').view.faces.all);
  assert.equal(a.faces.all, s.last('host').view.faces.all);
  assert.ok(a.faces.all.includes('我是被疼醒的') && a.faces.all.includes('那天门没有关严') && a.faces.all.includes('我住在窗边'));
  assert.equal(a.tasks.all, null, '玩家不知道有几个隐藏任务');
  const before = JSON.stringify(s.box.p0.got);
  assert.ok(!before.includes('狗贩子') && !before.includes('安乐'));
  s.room.apply(s.H, { type: 'task.publish', args: { task: 'task.identity' } });
  pcs.forEach((pc, i) => { s.room.apply(s.P(i), { type: 'task.submit', args: { task: 'task.identity', text: '我知道了' } }); s.room.apply(s.H, { type: 'task.judge', args: { task: 'task.identity', pc, right: true } }); });
  const v = s.last('p1').view;
  assert.equal(v.tasks.reveal.length, 1);
  assert.ok(!JSON.stringify(v).includes('狗贩子'), '死因还没揭晓');
  assert.equal(v.tasks.list[0].subs['pc.a'].text, undefined, '看不到别人填的答案');
  assert.deepEqual(s.last('p1').beats.at(-1).cast, ['隐藏任务 · 找到身份 —— 已完成']);
});

test('第三章个人线：大家都看得到走到哪，只有本人能点；「可获得」和技能图鉴只给主持人', async () => {
  const s = setup();
  const H = s.H;
  // 跳到第三章（只看视图，不走前两章）
  const { enterStage } = await import('../engine/core/stages.js');
  const { MODULES } = await import('../engine/core/game.js');
  const st = structuredClone(s.room.state);
  const ctx = { state: st, story: E.story, emit() {}, stage: () => null, chapter: () => null };
  st.phase = 'play';
  enterStage(ctx, MODULES, 'ch3', 'ch3.lines');
  s.room.state = st; s.room.push([]);
  assert.equal(s.last('p0').view.journey.people[0].mine, true);
  assert.equal(s.last('p0').view.journey.people[1].mine, true, '选人阶段全员可投票');
  assert.equal(s.last('p0').view.journey.vote.need, true);
  s.room.apply(s.P(0), { type: 'journey.begin', args: { pc: 'pc.a' } });
  assert.equal(s.last('p0').view.journey.phase, 'select', '第一人投票后尚未生效');
  assert.equal(s.last('p0').view.journey.vote.cast, 1);
  assert.equal(s.last('p0').view.journey.people[0].votes, 1);
  assert.equal(s.last('p0').view.journey.people[0].votedByMe, true);
  s.room.apply(s.P(1), { type: 'journey.begin', args: { pc: 'pc.a' } });
  s.room.apply(s.P(2), { type: 'journey.begin', args: { pc: 'pc.b' } });
  assert.equal(s.last('p0').view.journey.phase, 'route', '2-1 票多生效');
  s.room.apply(s.P(0), { type: 'journey.route', args: { route: 'route.a.kungfu' } });
  s.room.apply(s.P(0), { type: 'journey.next' });
  const a = s.last('p0').view.journey, b = s.last('p1').view.journey, h = s.last('host').view;
  assert.equal(a.cur.mine, true); assert.equal(b.cur.mine, false);
  assert.ok(a.log.some(x => x.kind === 'say'));
  assert.deepEqual(a.log, b.log, '旁观的人看到同样的经过');
  assert.ok(a.options.length === 4 && !a.options[0].rewards, '玩家看不到选项能得到什么');
  assert.ok(a.options.every(o => !o.thumb), '选项不带图标，防止干扰玩家选择');
  assert.ok(h.journey.options[0].rewards.length, '主持人看得到');
  assert.ok(h.host.atlas.length === 3 && !s.last('p0').view.host);
  assert.match(a.cur.name, /（猫）$/);
  s.room.apply(s.P(0), { type: 'journey.choose', args: { choice: 'a.kungfu.1.a' } });
  assert.ok(s.last('p1').beats.some(x => x.cast?.some(c => c.includes('获得技能'))));
  assert.equal(s.last('p0').view.kit['pc.a'].skills[0].grade, 'A级');
  assert.match(s.last('p1').view.bgm, /猫/, '谁在走线就放谁的曲子，大家听同一首');
  assert.ok(h.host.read?.length && !s.last('p0').view.host && !JSON.stringify(s.last('p0')).includes('两年之后密室处集合'), '宣读稿只给主持人');
});

// 第四章：直接摆到某一场战斗（只看视图）
async function atFight(stageId, kit = {}) {
  const s = setup();
  const { enterStage } = await import('../engine/core/stages.js');
  const { MODULES } = await import('../engine/core/game.js');
  const st = structuredClone(s.room.state);
  const ctx = { state: st, story: E.story, emit() {}, stage: () => E.story.chapters.find(c => c.id === st.chapter)?.stages.find(x => x.id === st.stage), chapter: () => E.story.chapters.find(c => c.id === st.chapter), run() {} };
  st.phase = 'play';
  for (const [pc, k] of Object.entries(kit)) Object.assign(st.kit, { skills: { ...st.kit.skills, [pc]: k.skills || [] }, items: { ...st.kit.items, [pc]: k.items || [] } });
  enterStage(ctx, MODULES, 'ch4', stageId);
  s.room.state = st; s.room.push([]);
  return s;
}

test('第四章挑洞：洞里是什么只有主持人知道；伤害构成只给主持人；画风和曲子跟着这一场', async () => {
  const s = await atFight('ch4.b1');
  assert.equal(s.last('p0').view.combat.slots.vote.need, true);
  s.room.apply(s.P(0), { type: 'slots.fighter', args: { pc: 'pc.a' } });
  assert.equal(s.last('p0').view.combat.slots.phase, 'choose', '第一人投票后尚未生效');
  assert.equal(s.last('p0').view.combat.slots.vote.cast, 1);
  s.room.apply(s.P(1), { type: 'slots.fighter', args: { pc: 'pc.a' } });
  s.room.apply(s.P(2), { type: 'slots.fighter', args: { pc: 'pc.c' } });
  const p = s.last('p1').view, h = s.last('host').view;
  assert.equal(h.combat.host.map.length, 5);
  assert.ok(!p.combat.host && !JSON.stringify(p).includes('layout'), '玩家拿不到洞的布局');
  for (const name of ['巧克力酱', '囤货区', '被困的狗狗']) assert.ok(!JSON.stringify(p.combat).includes(name), name);
  assert.equal(p.combat.slots.mine, false); assert.equal(s.last('p0').view.combat.slots.mine, true);
  assert.equal(p.theme, 'burrow'); assert.match(p.bgm, /BOSS1/);
  const king = s.room.state.combat.slots.layout.indexOf('hole.king');
  s.room.apply(s.P(0), { type: 'slots.hit', args: { slot: king } });
  assert.ok(s.last('host').view.combat.log.some(x => x.text?.startsWith('伤害构成')));
  assert.ok(!s.last('p1').view.combat.log.some(x => x.text?.startsWith('伤害构成')));
  assert.ok(s.last('p1').view.combat.log.some(x => x.kind === 'banner' && x.banner.kind === '天敌克制'));
});

test('第四章问答：答案亮之前，玩家只看得到自己的；主持人实时看；亮了大家都看得到', async () => {
  const s = await atFight('ch4.b2');
  s.room.apply(s.P(0), { type: 'quiz.next' });
  assert.equal(s.last('p0').view.combat.quiz.phase, 'intro', '第一人点下一题不立即跳转');
  assert.equal(s.last('p0').view.combat.quiz.next, null);
  assert.deepEqual(s.last('p0').view.combat.quiz.nextReady, { cast: 1, total: 3, mine: true });
  assert.ok(s.last('p1').view.combat.quiz.next);
  assert.deepEqual(s.last('p1').view.combat.quiz.nextReady, { cast: 1, total: 3, mine: false });
  s.room.apply(s.P(1), { type: 'quiz.next' });
  s.room.apply(s.P(2), { type: 'quiz.next' });
  assert.equal(s.last('p0').view.combat.quiz.phase, 'ask');
  s.room.apply(s.P(0), { type: 'quiz.answer', args: { opt: 1 } });
  const mine = s.last('p0').view.combat.quiz.cols, other = s.last('p1').view.combat.quiz.cols, h = s.last('host').view.combat.quiz.cols;
  assert.equal(mine[0].answer, 1); assert.equal(other[0].answer, null); assert.equal(other[0].state, 'done'); assert.equal(h[0].answer, 1);
  assert.equal(s.last('p1').view.combat.quiz.cols[1].mine, true);
  s.room.apply(s.P(1), { type: 'quiz.answer', args: { opt: 0 } });
  s.room.apply(s.P(2), { type: 'quiz.answer', args: { opt: 1 } });
  const after = s.last('p1').view.combat;
  assert.deepEqual(after.quiz.cols.map(c => c.answer), [1, 0, 1]);
  assert.deepEqual(after.log.filter(x => x.kind === 'banner' && x.banner.kind === '亮出答案').map(x => x.pc), ['pc.a', 'pc.c', 'pc.b']);
  assert.equal(s.last('p1').view.theme, 'grove');
});

test('第四章押骰：票没投齐只看得到谁投了；主持人看得到押什么', async () => {
  const s = await atFight('ch4.b3');
  s.room.apply(s.P(0), { type: 'wager.vote', args: { choice: 'big', stake: 4 } });
  assert.equal(s.last('p1').view.combat.wager.seats[0].vote, null);
  assert.equal(s.last('p1').view.combat.wager.seats[0].voted, true);
  assert.deepEqual(s.last('host').view.combat.wager.seats[0].vote, { v: 'big', stake: 4 });
  assert.deepEqual(s.last('p0').view.combat.wager.seats[0].vote, { v: 'big', stake: 4 });
  assert.equal(s.last('p1').view.combat.wager.head.length, 3);
  assert.equal(s.last('p1').view.theme, 'temple');
});

test('旁观者：大厅可选旁观且不占名额；开局后进入旁观视角且不能操作第三、四章按钮', async () => {
  const s = setup();
  const seen = [];
  const spec = { host: false, client: 'spec1', follow: 'pc.a', watch: true, send: m => seen.push(m) };
  s.room.join(spec);
  assert.equal(seen.at(-1).view.me.watching, true);
  assert.match(seen.at(-1).view.me.watchName, /肥鱼/);
  assert.equal(seen.at(-1).view.spectators, 1);
  assert.equal(s.last('host').view.spectators, 1);
  assert.equal(s.room.apply(s.H, { type: 'game.start' }).ok, true);
  assert.equal(seen.at(-1).view.me.role, 'spectator');
  // 进入第四章挑洞，确认旁观者拿不到任何可操作权限
  const { enterStage } = await import('../engine/core/stages.js');
  const { MODULES } = await import('../engine/core/game.js');
  const st = structuredClone(s.room.state);
  const ctx = { state: st, story: E.story, emit() {}, stage: () => E.story.chapters.find(c => c.id === st.chapter)?.stages.find(x => x.id === st.stage), chapter: () => E.story.chapters.find(c => c.id === st.chapter), run() {} };
  enterStage(ctx, MODULES, 'ch4', 'ch4.b1');
  s.room.state = st; s.room.push([]);
  assert.equal(seen.at(-1).view.combat.slots.canChoose, false);
  enterStage(ctx, MODULES, 'ch3', 'ch3.lines');
  s.room.state = st; s.room.push([]);
  assert.ok(seen.at(-1).view.journey.people.every(p => p.mine === false));
});
