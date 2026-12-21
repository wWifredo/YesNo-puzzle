import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { game } from '../soup/game.js';
import { serve } from '../soup/http.js';

async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(),'soup-test-'));
  const table = game(dir);
  const { players, desktop, local, port } = await serve(table,0);
  t.after(() => { players.close(); desktop.close(); });
  const call = (p, key = '') => async (cmd, body = {}, status = 200) => {
    const res = await fetch('http://127.0.0.1:'+p+'/api/'+cmd, {
      method:'POST', headers:{'content-type':'application/json',authorization:'Bearer '+key},
      body:JSON.stringify(body)
    });
    assert.equal(res.status,status,cmd);
    return res.json();
  };
  const {token} = await call(local)('login',{ticket:table.ticket});
  const host = call(local,token);
  await host('start',{index:0,id:null});
  const {room} = await host('state');
  const user = await call(port)('join',{code:room.code,name:'侦探一号'});
  return {dir,host,player:call(port,user.token),guest:call(port),desktop:call(local),room,
    wrongPort:call(port,token),user,ticket:table.ticket,port};
}

test('主持入口只收一次性凭证，玩家拿不到未公开的汤底、关键词、邀请码或别人的身份', async t => {
  const { desktop,guest,player,wrongPort,room,ticket,user,port } = await setup(t);
  await desktop('login',{ticket},403);
  await desktop('state',{},401);
  await guest('login',{ticket},403);
  await wrongPort('state',{},401);
  await guest('join',{name:'玩家',code:'wrong'},403);
  for(const cmd of ['answer','reveal','start','close','address','hint','import','note','advance','point'])
    await player(cmd,{id:room.id},403);
  const value = JSON.stringify(await player('state'));
  for (const hidden of [room.truth,room.code,room.clues[0].text,user.token,'library','keys'])
    assert.equal(value.includes(hidden),false);
  for (const file of ['/packs/首辑.json','/table.json','/host','/game.js'])
    assert.equal((await fetch('http://127.0.0.1:'+port+file)).status,404);
});

test('五道长汤都能从开局推到第四幕，未公开材料、主持手册和进度不发给玩家', async t => {
  const {host,player,room,dir,user} = await setup(t);
  const pack = JSON.parse(readFileSync(new URL('../soup/加餐示例.json',import.meta.url),'utf8'));
  await host('import',{pack});
  const {library} = await host('state');
  assert.equal(library.length,5);
  let id = room.id;
  for (const [index,p] of library.entries()) {
    assert.equal(p.chapters.length,4);
    assert.equal(p.clues.length,16);
    assert.equal(new Set(p.clues.map(c=>c.point)).size,16);
    if (index > 0) {
      await host('start',{index,id});
      id = (await player('state')).room.id;
    }
    for (let act=1; act<=4; act++) {
      const c = p.chapters[act-1];
      const state = (await player('state')).room;
      assert.equal(state.pages.length,act);
      assert.deepEqual(state.pages.at(-1),{title:c.title,page:c.page});
      const msg = JSON.stringify(state);
      for (const secret of [p.truth,p.cast,p.timeline,c.guide,...p.chapters.slice(act).map(x=>x.page),...p.clues.map(x=>x.point)])
        assert.ok(!msg.includes(secret));
      assert.equal(state.cleared,undefined);
      const clues = p.clues.filter(x=>x.act===act);
      assert.equal(clues.length,4);
      await player('ask',{id,text:clues[0].keys[0]+'有关吗？'});
      await host('answer',{id,qid:act,answer:'是'});
      const i = p.clues.indexOf(clues[0]);
      if (act<4) {
        await host('hint',{id,qid:act,index:i+4},400);
        await host('point',{id,index:i+4,done:true},400);
      }
      await host('hint',{id,qid:act,index:i});
      await host('point',{id,index:i,done:true});
      const restored = game(dir);
      assert.equal(restored.view(true).room.cleared.length,act);
      assert.equal(restored.view(false,user.token).room.sent.at(-1).text,clues[0].text);
      if (act<4) await host('advance',{id,act});
      await host('advance',{id,act},409);
    }
    await host('reveal',{id});
    assert.equal((await player('state')).room.truth,p.truth);
  }
});

test('旧内置房间退出题库，原存档仍在。自定义题目按标题恢复', () => {
  const dir = mkdtempSync(join(tmpdir(),'soup-old-'));
  const file = join(dir,'table.json');
  const room = {index:0,id:'old',players:[],sent:[],soup:{log:[]},note:'旧记录'};
  const extra = [{title:'只亮了一秒',surface:'老人每天傍晚都要盯着对面楼顶那块广告牌。'},{title:'私人题目',clues:[]}];
  writeFileSync(file, JSON.stringify({extra,room}));
  const fresh = game(dir);
  assert.equal(fresh.view(true).room,null);
  assert.equal(fresh.view(true).library.length,5);
  fresh.save(true,null,'start',{id:null,index:0});
  assert.equal(JSON.parse(readFileSync(file)).retiredRoom.note,'旧记录');
  room.index=5;
  writeFileSync(file, JSON.stringify({extra,room}));
  const restored = game(dir).view(true).room;
  assert.equal(restored.title,'私人题目');
  assert.equal(restored.note,'旧记录');
});

test('分幕题包拒收无效幕次和缺少回答依据的章节', async t => {
  const {host} = await setup(t);
  const pack = JSON.parse(readFileSync(new URL('../soup/加餐示例.json',import.meta.url),'utf8'));
  pack.clues[0].act=5;
  await host('import',{pack},400);
  pack.clues[0].act=1;
  pack.chapters[1].guide='';
  await host('import',{pack},400);
  assert.equal((await host('state')).library.length,4);
});

test('主动离开后凭证失效，昵称可再次加入，问答记录保留', async t => {
  const {host,guest,player,room:{id,code}} = await setup(t);
  await player('ask',{id,text:'灯塔有人吗？'});
  await player('leave');
  await player('state',{},401);
  const {room} = await host('state');
  assert.deepEqual(room.players,[]);
  assert.equal(room.questions.length,1);
  await guest('join',{code,name:'侦探一号'});
});

test('逐问作答、发送线索、异常重试、重新打开存档和换汤', async t => {
  const {host,player,room:{id,truth},dir,user} = await setup(t);
  await host('note',{id,text:'主持人私密记录'});
  assert.equal(game(dir).view(true).room.note,'主持人私密记录');
  assert.equal((await player('state')).room.note,undefined);
  await player('ask',{id,text:'   '},400);
  await player('ask',{id,text:'船还在航行吗？'});
  await player('ask',{id,text:'重复'},400);
  const clue = {id,index:0,qid:1};
  await host('hint',clue,400);
  await host('answer',{id,qid:1,answer:'不知道'},400);
  await host('answer',{id,qid:1,answer:'否'});
  await host('answer',{id,qid:1,answer:'是'},400);
  assert.equal((await player('state')).room.sent.length,0);
  await host('hint',clue);
  await host('hint',clue,400);
  const saved = game(dir).view(false,user.token).room;
  assert.equal(saved.sent.length,1);
  assert.equal(saved.sent[0].qid,1);
  assert.equal(saved.questions[0].answer,'否');
  await host('start',{id,index:1},400);
  await host('reveal',{id});
  assert.equal((await player('state')).room.truth,truth);
  await host('start',{id,index:1});
  await player('ask',{id,text:'上局延迟'},409);
  const next = (await player('state')).room;
  assert.equal(next.questions.length,0);
  assert.equal(next.truth,undefined);
  await host('close',{id:next.id});
  await player('state',{},401);
});

test('批量导入完整校验，重复与无效题不写入，穿透地址生成仅含邀请码的链接和本地二维码', async t => {
  const {host,room,dir} = await setup(t);
  const sample = {title:'试题',surface:'问',truth:'答',clues:[{keys:['雨'],text:'看天'}]};
  await host('import',{pack:[sample,{}]},400);
  await host('import',{pack:[sample,sample]},400);
  await host('import',{pack:sample});
  await host('import',{pack:sample},400);
  await host('address',{address:'javascript:alert(1)'},400);
  await host('address',{address:'https://test.example/game'});
  const s = await host('state');
  assert.equal(s.invite,'https://test.example/#'+room.code);
  assert.match(s.qr,/^data:image\/gif;base64,/);
  assert.equal(game(dir).view(true).library.length,5);
  assert.equal(s.library.at(-1).title,'试题');
});
