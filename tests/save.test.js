// 存档：主机程序重开后接着玩；几个剧本各存各的；重新开始会删掉存档。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { create } from '../server/index.js';
import { saver } from '../server/save.js';

const pcs = ['pc.a', 'pc.b', 'pc.c'];
const H = { role: 'host', client: 'host' }, P = i => ({ role: 'player', client: 'p' + i });
const boot = dataDir => create({ isHost: () => true, readBody: async () => '', json: () => {}, dataDir });

function played(dir) {
  const g = boot(dir);
  pcs.forEach((pc, i) => { g.room.apply(P(i), { type: 'seat.claim', args: { pc, name: '名' + i } }); g.room.apply(P(i), { type: 'seat.confirm' }); });
  g.room.apply(H, { type: 'game.start' }); g.room.apply(H, { type: 'stage.next' });
  return g;
}

test('主机重开：读回存档，停在原来的阶段，名字和座位都在', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-save-'));
  const g1 = played(dir);
  g1.store.flush();
  assert.ok(fs.existsSync(g1.store.file));
  const g2 = boot(dir);
  assert.equal(g2.room.state.stage, g1.room.state.stage);
  assert.equal(g2.room.state.party.pcs['pc.b'].name, '名1');
  assert.equal(g2.room.state.party.pcs['pc.b'].client, 'p1');
});

test('读档时还挂着的提议按超时作废，不会卡住', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-save-'));
  const g1 = played(dir);
  g1.room.apply(P(2), { type: 'combo.propose', args: { a: 'pc.c', b: 'obj.pool' } });
  assert.ok(g1.room.state.combo.proposal);
  g1.store.flush();
  for (const t of g1.room.timers.values()) clearTimeout(t);
  const g2 = boot(dir);
  assert.equal(g2.room.state.combo.proposal, null);
});

test('重新开始会删掉这个剧本的存档；坏掉的存档当没有', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-save-'));
  const g1 = played(dir);
  g1.store.flush();
  g1.room.reset();
  assert.ok(!fs.existsSync(g1.store.file));
  fs.mkdirSync(path.dirname(g1.store.file), { recursive: true });
  fs.writeFileSync(g1.store.file, '{坏的');
  assert.equal(boot(dir).room.state.phase, 'lobby');
});

test('不同剧本各存各的文件', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-save-'));
  assert.notEqual(saver(dir, 'story.a').file, saver(dir, 'story.b').file);
});
