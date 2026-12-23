import fixtureData from './soup-fixture.cjs';
const {seed,fixture} = fixtureData;
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { game } from '../soup/game.js';
import { serve } from '../soup/http.js';
import { publicAddress } from '../soup/validation.js';

const catalog = JSON.parse(readFileSync(new URL('../soup/packs/catalog.json',import.meta.url),'utf8'));

test('投稿四篇的手册和未发线索保密，超过评分基准仍允许全队提问', () => {
  const dir = mkdtempSync(join(tmpdir(),'soup-stories-'));
  const table = game(dir,Date.now,catalog);
  const host = ()=>table.view(true).room;
  assert.deepEqual(table.view(true).library.map(p=>p.title),['R1Z1规则怪谈','替罪','444寝室','谎言之界']);
  for (const name of ['陆舟','沈砚','阿禾','林夏']) assert.ok(JSON.stringify(catalog[3]).includes(name));
  assert.equal(catalog[0].surface.match(/^【红】/gm).length,5);
  for (const [index,p] of catalog.entries()) {
    table.save(true,null,'start',{index,id:host()?.id??null});
    const {id,code}=host();
    const {token} = table.save(false,null,'join',{code,name:'读者'+index});
    const read=()=>table.view(false,token).room;
    const visible=JSON.stringify(read());
    for(const secret of [p.cast,p.timeline,p.truth,p.chapters[0].guide,...p.clues.map(c=>c.text)])
      assert.ok(!visible.includes(JSON.stringify(secret)));
    for (const answer of ['是','否','无关']) assert.ok(p.chapters[0].guide.includes('答'+answer+'。'));
    assert.equal(read().remaining,undefined);
    assert.equal(read().result,undefined);
    const other=table.save(false,null,'join',{code,name:'队员'+index});
    for(let qid=1;qid<=p.scoreBase;qid++){
      table.save(false,token,'ask',{id,text:'提问'+qid});
      table.save(true,null,'answer',{id,qid,answer:'否'});
    }
    table.save(false,other.token,'ask',{id,text:'多问一个问题？'});
    assert.throws(()=>table.save(false,other.token,'ask',{id,text:'重复提交'}),/等待/);
    if(!p.endings)assert.throws(()=>table.save(true,null,'reveal',{id,ending:'normal'}),/结局/);
    table.save(true,null,'reveal',{id,solved:true,score:100});
    assert.equal(read().result.scoreBase,p.scoreBase);
    assert.ok(read().result.score<80 && read().result.score>78);
    assert.deepEqual(read().result,host().result);
    assert.equal(read().truth,p.truth);
  }
});

test('导入题按整桌提交次数结算，未解开不给分，分数随存档保留，旧题无基准可恢复', () => {
  const dir=mkdtempSync(join(tmpdir(),'soup-points-'));
  let table=game(dir);
  const host=()=>table.view(true).room;
  const send=(action,params={})=>table.save(true,null,action,{id:host()?.id??null,...params});
  for(const scoreBase of [null,0,-1,'20',2.5]) {
    assert.throws(()=>send('import',{pack:{...fixture(1),scoreBase}}),/评分基准/);
  }
  send('import',{pack:[fixture(1),{...fixture(2),scoreBase:10}]});
  send('start',{index:0});
  const {token}=table.save(false,null,'join',{name:'甲',code:host().code});
  assert.throws(()=>send('reveal',{solved:'false'}),/猜中/);
  send('reveal',{solved:false});
  assert.deepEqual(host().result,{score:null,scoreBase:20});
  const file=join(dir,'native-table.json');
  const legacy=JSON.parse(readFileSync(file,'utf8'));
  delete legacy.extra[0].scoreBase;
  delete legacy.room.result;
  writeFileSync(file,JSON.stringify(legacy));
  table=game(dir);
  assert.equal(host().result,undefined);
  for(const [index,count,expected] of [[0,10,90],[0,20,80],[0,30,70],[1,10,80],[1,40,20],[1,41,400/22]]) {
    send('start',{index});
    const id=host().id;
    for(let qid=1;qid<=count;qid++){
      table.save(false,token,'ask',{id,text:'再试一次？'});
      send('answer',{qid,answer:'是'});
    }
    send('reveal',{solved:true});
    assert.equal(host().result.score,expected);
    table=game(dir);
    assert.equal(table.view(false,token).room.result.score,expected);
  }
});

test('旧存档已累积 500 问可以继续，新局基准改变不追改旧成绩',()=>{
  const dir=mkdtempSync(join(tmpdir(),'soup-long-'));
  const story={...fixture(1),scoreBase:20};
  let table=game(dir,Date.now,[story]);
  table.save(true,null,'start',{index:0,id:null});
  const {id,code}=table.view(true).room;
  const {token}=table.save(false,null,'join',{name:'甲',code});
  const file=join(dir,'native-table.json');
  const saved=JSON.parse(readFileSync(file,'utf8'));
  saved.room.soup={next:501,log:Array.from({length:500},(_,i)=>({qid:i+1,text:'确认？',pc:'甲',answer:'是'}))};
  writeFileSync(file,JSON.stringify(saved));
  table=game(dir,Date.now,[story]);
  table.save(false,token,'ask',{id,text:'第 501 问？'});
  table.save(true,null,'answer',{id,qid:501,answer:'是'});
  table.save(true,null,'reveal',{id,solved:true});
  table=game(dir,Date.now,[{...story,scoreBase:50}]);
  assert.deepEqual(table.view(false,token).room.result,{scoreBase:20,score:400/441});
});

test('乱序、重复答复、暂停重连与两种投降结局，只按已回答的顺序推进', () => {
  for(const ending of ['reverse','normal']){
    const dir = mkdtempSync(join(tmpdir(),'soup-ending-'));
    let table=game(dir,Date.now,catalog);
    const host=()=>table.view(true).room;
    const send=(cmd,params={})=>table.save(true,null,cmd,{id:host()?.id??null,...params});
    send('start',{index:3});
    const [a,b]=['甲','乙'].map(name=>table.save(false,null,'join',{name,code:host().code}).token);
    const player=()=>table.view(false,a).room;
    for(const token of [a,b]) table.save(false,token,'ask',{id:host().id,text:'我们可以投降吗？'});
    assert.equal(host().phase,'正');
    assert.equal(player().phase,undefined);
    assert.throws(()=>table.save(false,a,'reveal',{id:host().id,ending}),/权限/);
    send('answer',{qid:2,answer:'无关'});
    assert.throws(()=>send('answer',{qid:2,answer:'是'}),/已回答/);
    send('hint',{qid:2,index:0});
    assert.equal(host().phase,'反');
    send('pause');
    table=game(dir,Date.now,catalog);
    assert.equal(player().phase,undefined);
    send('resume');
    assert.equal(host().phase,'反');
    assert.equal(player().questions[1].order,1);
    assert.equal(player().truth,undefined);
    if(ending==='normal'){
      send('answer',{qid:1,answer:'否'});
      assert.deepEqual(player().questions.map(q=>q.order),[2,1]);
      assert.equal(host().phase,'正');
    }
    assert.throws(()=>send('reveal',{ending:'other'}),/结局/);
    assert.equal(player().revealed,false);
    send('reveal',{ending});
    table=game(dir,Date.now,catalog);
    assert.equal(player().truth,catalog[3].truth+'\n\n'+catalog[3].endings[ending]);
    assert.deepEqual(player().result,{scoreBase:40,score:99});
    assert.equal(host().truth,player().truth);
    assert.equal(player().endings,undefined);
    assert.throws(()=>send('reveal',{ending}),/已.*揭晓/);
  }
});

async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(),'soup-test-'));
  const table = game(dir);
  seed(table);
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
  for (const file of ['/packs/catalog.json','/packs/private.json','/table.json','/native-table.json','/host','/game.js','/store.js','/validation.js','/view.js','/packs.js'])
    assert.equal((await fetch('http://127.0.0.1:'+port+file)).status,404);
});

test('只有主持人能发关键线索，普通线索兼容旧存档，未发内容保持私密', async t => {
  const {host,player,room:{id,clues},dir,user} = await setup(t);
  await player('ask',{id,text:'字迹清晰吗？'});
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

test('五首循环曲与两段短乐支持手机试读、并发按段读取和无效范围处理，只开放指定文件', async t => {
  const {port,local} = await setup(t);
  const base = p => 'http://127.0.0.1:'+p+'/music/';
  const tracks = ['lobby','selection','reading','pursuit','credits','critical','finale'];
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

test('测试题包均能从开局推到第四幕，未公开材料、主持手册和进度不发给玩家', async t => {
  const {host,player,room,dir,user} = await setup(t);
  const pack = fixture(5);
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

test('内置题逐篇校验主持资料，拒收重名和缺少判定的条目', () => {
  const catalog=JSON.parse(readFileSync(new URL('../soup/packs/catalog.json',import.meta.url),'utf8'));
  const dir=mkdtempSync(join(tmpdir(),'soup-catalog-'));
  const gameWith=items=>game(dir,Date.now,items);
  const library=gameWith(catalog).view(true).library;
  assert.equal(library.length,catalog.length);
  for(const p of library) {
    assert.ok(p.cast && p.timeline && p.chapters?.every(c=>c.page && c.guide));
    assert.ok(p.clues.length>0);
  }
  const a=fixture(1);
  assert.throws(()=>gameWith([a,a]),/标题重复/);
  assert.throws(()=>gameWith([a,{...fixture(2),chapters:[{title:'第二案',page:'公开材料'}]}]),/主持提示/);
});

test('内置题与旧自定义题同名时保留两份，暂停重启按原题恢复，手册不发给玩家', () => {
  const dir=mkdtempSync(join(tmpdir(),'soup-bundled-'));
  const old=game(dir);
  const a=fixture(1), b=fixture(2);
  a.chapters[0].guide='第一篇私读判定';
  b.chapters[0].guide='第二篇私读判定';
  const own={...fixture(3),title:a.title};
  old.save(true,null,'import',{pack:[own,{...fixture(4),title:a.title+'（内置）'}]});
  old.save(true,null,'start',{id:null,index:0});
  const g=game(dir,Date.now,[a,b]);
  const state=g.view(true);
  assert.equal(state.room.truth,own.truth);
  assert.equal(state.library[0].title,a.title+'（内置2）');
  assert.equal(state.library[1].chapters[0].guide,b.chapters[0].guide);
  assert.equal(new Set(state.library.map(p=>p.title)).size,4);
  assert.throws(()=>g.save(true,null,'import',{pack:[fixture(9),b]}),/标题重复/);
  assert.equal(g.view(true).library.length,4);
  const send=(table,cmd,params={})=>table.save(true,null,cmd,{id:table.view(true).room.id,...params});
  send(g,'pause');
  send(g,'start',{index:0,replace:true});
  const {token}=g.save(false,null,'join',{name:'小树',code:state.room.code});
  const publicView=JSON.stringify(g.view(false,token));
  for (const value of [a.truth,a.cast,a.timeline,a.chapters[0].guide,b.chapters[0].guide,'catalogTitle','library'])
    assert.ok(!publicView.includes(value));
  send(g,'pause',{note:'内置题主持笔记'});
  const restored=game(dir,Date.now,[b,a]);
  send(restored,'resume');
  assert.equal(restored.view(true).room.truth,a.truth);
  assert.equal(restored.view(true).room.note,'内置题主持笔记');
  send(restored,'reveal');
  assert.equal(restored.view(false,token).room.truth,a.truth);
  assert.ok(!JSON.stringify(restored.view(false,token)).includes(a.chapters[0].guide));
  const disk=JSON.parse(readFileSync(join(dir,'native-table.json'),'utf8'));
  assert.equal(disk.extra.length,2);
  assert.ok(!JSON.stringify(disk).includes(a.chapters[0].guide));
  assert.equal(game(dir,Date.now,[b]).view(true).room,null);
});

test('没有内置题时显示空库，已下架的存档回到选本页，自有题包保留', () => {
  const dir=mkdtempSync(join(tmpdir(),'soup-blank-'));
  const g=game(dir);
  assert.deepEqual(g.view(true).library,[]);
  assert.throws(()=>g.save(true,null,'start',{id:null,index:0}),/选题/);
  const file=join(dir,'table.json');
  const previous=JSON.stringify({extra:[fixture(1)],address:'',room:{title:'不存在的题',players:[]}});
  writeFileSync(file,previous);
  const migrated=game(dir);
  const h=migrated.view(true);
  assert.equal(h.room,null);
  assert.equal(h.library.length,1);
  migrated.save(true,null,'import',{pack:fixture(2)});
  assert.equal(game(dir).view(true).library.length,2);
  assert.equal(readFileSync(file,'utf8'),previous);
});

test('旧内置房间退出题库，原存档仍在。自定义题目按标题恢复', () => {
  const dir = mkdtempSync(join(tmpdir(),'soup-old-'));
  const file = join(dir,'table.json');
  const room = {index:0,id:'old',players:[],sent:[],soup:{log:[]},note:'旧记录'};
  const extra = [{title:'只亮了一秒',surface:'老人每天傍晚都要盯着对面楼顶那块广告牌。'},{title:'私人题目',clues:[]}];
  writeFileSync(file, JSON.stringify({extra,room}));
  const fresh = game(dir);
  assert.equal(fresh.view(true).room,null);
  assert.equal(fresh.view(true).library.length,1);
  fresh.save(true,null,'start',{id:null,index:0});
  assert.equal(JSON.parse(readFileSync(file)).room.note,'旧记录');
  assert.equal(game(dir).view(true).room.title,'私人题目');
  room.index=5;
  const other = mkdtempSync(join(tmpdir(),'soup-index-'));
  writeFileSync(join(other,'table.json'), JSON.stringify({extra,room}));
  const restored = game(other).view(true).room;
  assert.equal(restored.title,'私人题目');
  assert.equal(restored.note,'旧记录');
});

test('分幕题包拒收无效幕次和缺少回答依据的章节', async t => {
  const {host} = await setup(t);
  const pack = fixture(5);
  pack.clues[0].act=5;
  await host('import',{pack},400);
  pack.clues[0].act=1;
  pack.chapters[1].guide='';
  await host('import',{pack},400);
  assert.equal((await host('state')).library.length,4);
});

test('主动离开后凭证失效，昵称可再次加入，问答记录保留', async t => {
  const {host,guest,player,room:{id,code}} = await setup(t);
  await player('ask',{id,text:'这里有人吗？'});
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
  await player('ask',{id,text:'人还在吗？'});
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

test('公网带端口默认 HTTPS，本机和私网默认 HTTP，完整地址尊重原协议', () => {
  for (const host of ['relay.test','game.example.nyat.app','192.168.0.1.example','172.32.0.1','127.example','[2001:db8::1]'])
    assert.equal(publicAddress(host+':57851'),'https://'+host+':57851');
  for (const host of ['localhost','table.local','127.0.0.1','192.168.0.1','172.16.1.1','172.31.255.1','10.0.1.1','[::1]','[fd00::1]'])
    assert.equal(publicAddress(host+':8849'),'http://'+host+':8849');
  assert.equal(publicAddress('http://relay.test:57851/'),'http://relay.test:57851');
  assert.equal(publicAddress('https://127.0.0.1:8849'),'https://127.0.0.1:8849');
  assert.equal(publicAddress('127.0.0.1:443'),'http://127.0.0.1:443');
  assert.equal(publicAddress('relay.test:80'),'https://relay.test:80');
});

test('自定义端口开等候室，改地址、重启与选题保留原班玩家和邀请码', async t => {
  const {host,guest,dir,room,asPlayer} = await setup(t);
  await host('close',{id:room.id});
  await host('address',{address:''});
  assert.equal((await host('state')).room,null);
  for (const address of ['host.test:70000','http://user@host.test','https://host.test/#desktop=test','https://host.test/sub/path','bad address'])
    await host('address',{address},400);
  assert.equal((await host('state')).room,null);
  await host('address',{address:'http://relay.test:57851'});
  const waiting = await host('state');
  const {id,code} = waiting.room;
  assert.equal(waiting.room.waiting,true);
  assert.match(code,/^[A-F0-9]{10}$/);
  assert.notEqual(code,room.code);
  assert.equal(waiting.invite,'http://relay.test:57851/#'+code);
  assert.match(waiting.qr,/^data:image\/gif;base64,/);
  const {token} = await guest('join',{name:'阿青',code});
  const player = asPlayer(token);
  const first = await player('state');
  assert.deepEqual(first.room,{id,waiting:true,players:['阿青'],presence:['在线'],me:'阿青'});
  for (const key of ['library','address','invite','qr','port']) assert.ok(!(key in first));
  await player('ask',{id,text:'问题？'},400);
  await player('start',{id,index:0},403);
  await host('reveal',{id},400);
  await host('address',{address:'  relay.test:57851  '});
  const changed = await host('state');
  assert.equal(changed.invite,'https://relay.test:57851/#'+code);
  assert.notEqual(changed.qr,waiting.qr);
  await host('address',{address:'https://relay.test:bad'},400);
  assert.equal((await host('state')).invite,changed.invite);
  const restored = game(dir);
  assert.deepEqual(restored.view(false,token).room,first.room);
  assert.equal(restored.view(true).room.code,code);
  restored.save(true,null,'start',{id,index:1});
  const playing = restored.view(false,token).room;
  assert.notEqual(playing.id,id);
  assert.equal(playing.title,waiting.library[1].title);
  assert.deepEqual(playing.players,['阿青']);
  assert.equal(playing.me,'阿青');
  assert.equal(playing.pages.length,1);
  assert.equal(restored.view(true).room.code,code);
  assert.throws(()=>restored.save(false,token,'ask',{id,text:'旧请求'}),/已经切换/);
  restored.save(false,token,'ask',{id:playing.id,text:'现在可以提问了？'});
  restored.save(true,null,'address',{address:'relay.test'});
  assert.equal(restored.view(true).address,'https://relay.test');
  assert.equal(restored.view(false,token).room.questions.length,1);
});

test('等候室可离开、满员、关闭和重新邀请，关闭后旧链接失效', async t => {
  const {host,guest,room,asPlayer} = await setup(t);
  await host('close',{id:room.id});
  const address = 'http://relay.test:12000';
  await host('address',{address});
  const {code,id} = (await host('state')).room;
  const first = await guest('join',{code,name:'小夏'});
  await guest('join',{code,name:'小夏'},400);
  await asPlayer(first.token)('leave');
  await asPlayer(first.token)('state',{},401);
  const players = await Promise.all(Array.from({length:48},(_,i)=>guest('join',{code,name:'同桌'+i})));
  await guest('join',{code,name:'候补'},400);
  assert.equal((await host('state')).room.players.length,48);
  await host('close',{id});
  await asPlayer(players[0].token)('state',{},401);
  await host('address',{address});
  const next = (await host('state')).room;
  assert.notEqual(next.code,code);
  assert.deepEqual(next.players,[]);
  await guest('join',{code,name:'旧票'},403);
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
    'cover','difficulty','id','me','pages','players','presence','questions','revealed','sent','surface','tag','title'
  ]);
  assert.equal(next.room.pages.length,1);
});

test('心跳即使版本没变也有效，10 秒暂离、60 秒离线，重启不伪造在线记录', () => {
  let now = 100;
  const dir = mkdtempSync(join(tmpdir(),'soup-online-'));
  const g = game(dir,()=>now);
  g.save(true,null,'address',{address:'relay.test'});
  const {code} = g.view(true).room;
  const {token} = g.save(false,null,'join',{name:'月月',code});
  const before = readFileSync(join(dir,'native-table.json'),'utf8');
  const first = g.view(true);
  assert.deepEqual(first.room.presence,['在线']);
  now += 9000;
  assert.deepEqual(g.view(false,token,first.version),{version:first.version});
  now += 9999;
  assert.equal(g.view(true,null,first.version).room,undefined);
  now++;
  const away = g.view(true,null,first.version);
  assert.deepEqual(away.room.presence,['暂离']);
  now += 50000;
  const gone = g.view(true,null,away.version);
  assert.deepEqual(gone.room.presence,['离线']);
  assert.deepEqual(g.view(false,token,gone.version).room.presence,['在线']);
  assert.equal(readFileSync(join(dir,'native-table.json'),'utf8'),before);
  assert.deepEqual(game(dir).view(true).room.presence,['离线']);
});

test('全员回等候室，重启后继续原局，迟到请求不能串局，换本需要确认', async t => {
  const {host,player,dir,user,room:{id,code}} = await setup(t);
  await player('ask',{id,text:'到过现场吗？'});
  await host('answer',{id,qid:1,answer:'是'});
  await host('hint',{id,index:0,qid:1});
  await host('point',{id,index:0,done:true});
  await host('advance',{id,act:1});
  await player('pause',{id},403);
  await host('pause',{id,note:'刚输入的笔记'});
  const wait = (await host('state')).room;
  assert.ok(wait.waiting && wait.paused);
  assert.equal(wait.code,code);
  assert.notEqual(wait.id,id);
  const pub = (await player('state')).room;
  for(const key of ['title','note','questions','sent','pages','truth','seatIds']) assert.ok(!(key in pub));
  await player('ask',{id:wait.id,text:'等候中'},400);
  await player('resume',{id:wait.id},403);
  await host('start',{id:wait.id,index:1},409);
  const g=game(dir);
  g.save(true,null,'resume',{id:wait.id});
  const live=g.view(true).room;
  assert.equal(live.bookId,id);
  assert.equal(live.code,code);
  assert.equal(live.pages.length,2);
  assert.equal(live.note,'刚输入的笔记');
  assert.deepEqual(live.cleared,[0]);
  assert.equal(live.sent.length,1);
  assert.equal(g.view(false,user.token).room.questions[0].answer,'是');
  assert.throws(()=>g.save(false,user.token,'ask',{id,text:'迟到'}), /切换/);
  g.save(true,null,'pause',{id:live.id});
  g.save(true,null,'start',{id:g.view(true).room.id,index:1,replace:true});
  const next=g.view(true).room;
  assert.equal(next.code,code);
  assert.equal(next.note,'');
  assert.deepEqual(next.questions,[]);
  assert.deepEqual(next.players,live.players);
});

test('主持人能移出局内和等候室成员，旧操作不能误踢同名新玩家，原链接有效', async t => {
  const {host,player,guest,user,asPlayer,room:{id,code}} = await setup(t);
  const seat=(await host('state')).room.seatIds[0];
  assert.ok(seat && seat!==user.token);
  await player('ask',{id,text:'问题保留吗？'});
  await player('kick',{id,seat},403);
  await host('kick',{id,seat});
  await player('state',{},401);
  const {token}=await guest('join',{code,name:'侦探一号'});
  await host('kick',{id,seat},409);
  await asPlayer(token)('ask',{id,text:'同名新玩家可以提问吗？'});
  await guest('ask',{id,text:'无权限'},403);
  await host('pause',{id});
  const wait=(await host('state')).room;
  assert.notEqual(wait.seatIds[0],seat);
  await host('kick',{id:wait.id,seat:wait.seatIds[0]});
  assert.equal((await host('state')).room.players.length,0);
  await host('resume',{id:wait.id});
  assert.equal((await host('state')).room.questions.length,2);
});

test('临时存档无法写入时，内存、版本号和磁盘存档都保留上一次成功的内容', () => {
  const dir = mkdtempSync(join(tmpdir(),'soup-write-'));
  const table = game(dir);
  seed(table);
  table.save(true,null,'start',{id:null,index:0});
  const {id} = table.view(true).room;
  table.save(true,null,'note',{id,text:'原笔记'});
  const { version } = table.view(true);
  mkdirSync(join(dir,'native-table.json.tmp'));
  assert.throws(() => table.save(true,null,'note',{id,text:'写入失败的笔记'}));
  assert.equal(table.view(true).version,version);
  assert.equal(table.view(true).room.note,'原笔记');
  assert.equal(game(dir).view(true).room.note,'原笔记');
});

test('开发预览和玩家入口能加载完整的浏览器模块，兼容穿透入口', async t => {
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
