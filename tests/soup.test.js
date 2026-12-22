import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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
    wrongPort:call(port,token),user,ticket:table.ticket,port,local,asPlayer:key=>call(port,key)};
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
  for (const file of ['/packs/首辑.json','/table.json','/host','/game.js','/store.js','/validation.js','/view.js','/packs.js'])
    assert.equal((await fetch('http://127.0.0.1:'+port+file)).status,404);
});

test('只有主持人能发关键线索，普通线索兼容旧存档，未发内容保持私密', async t => {
  const {host,player,room:{id,clues},dir,user} = await setup(t);
  await player('ask',{id,text:'那盏灯还亮着吗？'});
  const clue = {id,qid:1,index:0,important:true};
  await player('hint',clue,403);
  await host('hint',clue,400);
  await host('answer',{id,qid:1,answer:'是'});
  await host('hint',{...clue,important:'false'},400);
  await host('hint',{...clue,index:4},400);
  assert.deepEqual((await player('state')).room.sent,[]);
  await host('hint',clue);
  await host('hint',{...clue,important:false},400);
  await host('hint',{id,qid:1,index:1});
  const sent = [
    {qid:1,index:0,text:clues[0].text,important:true},
    {qid:1,index:1,text:clues[1].text}
  ];
  const visible = (await player('state')).room;
  assert.deepEqual(visible.sent,sent);
  assert.equal(JSON.stringify(visible).includes(clues[2].text),false);
  assert.deepEqual(game(dir).view(false,user.token).room.sent,sent);
});

test('十首循环曲与两段短乐支持手机试读、并发按段读取和无效范围处理，只开放指定文件', async t => {
  const {port,local} = await setup(t);
  const base = p => 'http://127.0.0.1:'+p+'/music/';
  const tracks = ['lobby','coast','phone','rail','garden','stage','selection','reading','pursuit','credits','critical','finale'];
  const sources = tracks.map(track=>readFileSync(new URL('../soup/web/music/'+track+'.mp3',import.meta.url)));
  await Promise.all(Array.from({length:48},async (_,i)=>{
    const k = i%tracks.length, file = sources[k];
    const start = i===0 ? 0 : i*100, end = start+1;
    const res=await fetch(base(i<tracks.length?local:port)+tracks[k]+'.mp3?v=2',{headers:{Range:'bytes='+start+'-'+end}});
    assert.equal(res.status,206);
    assert.equal(res.headers.get('content-type'),'audio/mpeg');
    assert.equal(res.headers.get('content-range'),'bytes '+start+'-'+end+'/'+file.length);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),file.subarray(start,end+1));
  }));
  const url=base(port)+'lobby.mp3';
  const read=range=>fetch(url,{headers:{Range:range}});
  assert.equal((await read('bytes=9999999999-')).status,416);
  assert.equal((await read('bytes=128-1')).status,416);
  assert.deepEqual(Buffer.from(await (await read('bytes=-10')).arrayBuffer()),sources[0].subarray(-10));
  assert.equal((await fetch(base(port)+'hidden.mp3')).status,404);
  assert.deepEqual(Buffer.from(await (await fetch(url)).arrayBuffer()),sources[0]);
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

test('玩家刷新先核对身份，换局后不能继续读到上一局汤底和主持笔记', async t => {
  const { host, player, guest, room:{id} } = await setup(t);
  await host('note',{id,text:'主持人记录'});
  const { version } = await player('state');
  assert.deepEqual(await player('state',{version}), {version});
  await guest('state',{version},401);
  await host('reveal',{id});
  const revealed = await player('state',{version});
  assert.ok(revealed.room.truth);
  assert.equal(revealed.room.note,undefined);
  await host('start',{id,index:'1'},400);
  await host('start',{id,index:1});
  const next = await player('state',{version:revealed.version});
  assert.deepEqual(Object.keys(next).sort(), ['room','version']);
  assert.deepEqual(Object.keys(next.room).sort(), [
    'cover','difficulty','id','me','pages','players','questions','revealed','sent','surface','tag','title'
  ]);
  assert.equal(next.room.pages.length,1);
});

test('临时存档无法写入时，内存、版本号和磁盘存档都保留上一次成功的内容', () => {
  const dir = mkdtempSync(join(tmpdir(),'soup-write-'));
  const table = game(dir);
  table.save(true,null,'start',{id:null,index:0});
  const {id} = table.view(true).room;
  table.save(true,null,'note',{id,text:'原笔记'});
  const { version } = table.view(true);
  mkdirSync(join(dir,'table.json.tmp'));
  assert.throws(() => table.save(true,null,'note',{id,text:'写入失败的笔记'}));
  assert.equal(table.view(true).version,version);
  assert.equal(table.view(true).room.note,'原笔记');
  assert.equal(game(dir).view(true).room.note,'原笔记');
});

test('主持窗口和玩家入口都能加载完整的浏览器模块，兼容穿透入口', async t => {
  const {port, local} = await setup(t);
  const web = new URL('../soup/web/',import.meta.url);
  const assets = readdirSync(web).filter(name => /\.(js|css)$/.test(name));
  for (const endpoint of [port,local]) {
    const base = 'http://127.0.0.1:'+endpoint;
    for (const route of ['/', '/game', '/game/']) {
      const page = await fetch(base+route);
      assert.equal(page.status,200);
      assert.match(await page.text(), /<script type="module" src="\/app\.js">/);
    }
    for (const file of assets) {
      const response = await fetch(base+'/'+file);
      assert.equal(response.status,200,file);
      assert.match(response.headers.get('content-type'),file.endsWith('.js')?/javascript/:/text\/css/);
      assert.equal(await response.text(),readFileSync(new URL(file,web),'utf8'));
    }
  }
});

test('48 人同时提问，主持人倒序作答，全部玩家收到相同问答和线索', async t => {
  const {host, player, guest, asPlayer, room:{code,id}} = await setup(t);
  const others = await Promise.all(Array.from({length:47},(_,i) =>
    guest('join',{code,name:'队员'+i})));
  const clients = [player,...others.map(u=>asPlayer(u.token))];
  await guest('join',{code,name:'满员测试'},400);
  await Promise.all(clients.map((client,i)=>client('ask',{id,text:'第'+i+'条问题？'})));
  await player('ask',{id,text:'未回答前重复提交'},400);
  const initial = (await host('state')).room;
  assert.equal(initial.questions.length,48);
  assert.equal(new Set(initial.questions.map(q=>q.pc)).size,48);
  const answers = ['是','否','无关'];
  for (const q of initial.questions.toReversed()) {
    await host('answer',{id,qid:q.qid,answer:answers[q.qid%3]});
  }
  await host('hint',{id,qid:31,index:0});
  const final = (await host('state')).room;
  for (const q of final.questions) assert.equal(q.answer, answers[q.qid%3]);
  await Promise.all(clients.map(async client=>{
    const data = (await client('state')).room;
    assert.deepEqual(data.questions,final.questions);
    assert.deepEqual(data.sent,final.sent);
    assert.equal(data.sent[0].qid,31);
    assert.equal(data.truth,undefined);
  }));
  await player('ask',{id,text:'回答后可以继续问吗？'});
  assert.equal((await host('state')).room.questions.length,49);
});
