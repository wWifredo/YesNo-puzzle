// 检查真实点击产生的声音，避免同一条消息在演出条和历史记录各响一次。
const {chromium}=require('playwright-core');
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {game}=require('../soup/game');
const {serve}=require('../soup/http');

async function run() {
  const table=game(mkdtempSync(join(tmpdir(),'soup-sound-')));
  require('./soup-fixture.cjs').seed(table);
  const {players,desktop,port,local}=await serve(table,0);
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome'});
    const host=await browser.newPage({viewport:{width:1366,height:850}});
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    for (const page of [host,p]) {
      page.setDefaultTimeout(5500);
      page.on('pageerror',err=>errors.push(err.name));
      await page.addInitScript(()=>{
        localStorage.setItem('soup.volume.music','0');
        const start=AudioBufferSourceNode.prototype.start;
        window.played=[];
        AudioBufferSourceNode.prototype.start=function(...args) {
          if (this.buffer.numberOfChannels===1) window.played.push(this);
          return start.apply(this,args);
        };
      });
    }
    const tap=(page,act)=>page.locator('[data-act="'+act+'"]').first().click();
    const sync=page=>page.evaluate(async()=> (await import('/connection.js')).sync(true));
    const clear=page=>page.evaluate(()=>{window.played.length=0;});
    const heard=async(page,kind,voice='lobby',instant=false)=>{
      const result=await page.evaluate(async([k,v,quick])=>{
        const {effectBuffer}=await import('/effects.js');
        const list=window.played.splice(0);
        if (list.length!==1) return list.length;
        const expected=effectBuffer(list[0].context,k,v,quick).getChannelData(0);
        const actual=list[0].buffer.getChannelData(0);
        return actual.length===expected.length && actual.every((a,i)=>a===expected[i]);
      },[kind,voice,instant]);
      assert.equal(result,true,voice+' '+kind+' 应只播放一次且音色正确，实际 '+result);
    };
    const shot=async(sel,file)=>{
      const group=host.locator(sel).first();
      await group.scrollIntoViewIfNeeded();
      if (process.env.SOUP_SHOTS) await group.screenshot({path:join(process.env.SOUP_SHOTS,file+'.png'),animations:'disabled'});
      assert.ok(await group.evaluate(el=>[...el.querySelectorAll('button')].every(btn=>{
        const r=btn.getBoundingClientRect(), s=btn.querySelector('small');
        return r.left>=0 && r.right<=innerWidth && r.height>=42 && s?.offsetWidth>0 &&
          btn.scrollWidth<=btn.clientWidth+1 && s.scrollWidth<=s.clientWidth+1;
      })),file+' 选项和说明可见');
    };
    await host.goto('http://127.0.0.1:'+local+'/#desktop='+table.ticket);
    await tap(host,'random');
    await heard(host,'random');
    await tap(host,'dismiss');
    await heard(host,'close');
    await tap(host,'settings');
    await heard(host,'settings');
    await host.click('#settings button');
    await host.waitForSelector('#toast:not(:empty)');
    await heard(host,'saved');
    await p.goto('http://127.0.0.1:'+port);
    await p.tap('#join button');
    await heard(p,'error');
    assert.ok(await p.textContent('#toast'));
    table.save(true,null,'import',{pack:require('./soup-fixture.cjs').fixture(5)});
    await sync(host);
    let id=null;
    for (const [index,v] of ['lobby','lobby'].entries()) {
      if (id) table.save(true,null,'reveal',{id});
      table.save(true,null,'start',{index,id});
      const room=table.view(true).room;
      id=room.id;
      await sync(host);
      if (!index) {
        await p.fill('#name','小满');
        await p.fill('#code',room.code);
        await p.tap('#join button');
        await sync(host);
        await host.waitForSelector('#count:has-text("1 人")');
        await heard(host,'guest');
      } else await sync(p);
      await p.waitForSelector('#scene.opening');
      await p.keyboard.press('Escape');
      assert.match(await p.textContent('#log'),/不影响推理/);
      for (const [j,sound] of ['yes','no','aside'].entries()) {
        const q='#q'+(j+1);
        await clear(p);
        await clear(host);
        await p.fill('#question','第'+(j+1)+'个判断？');
        await p.tap('#ask button');
        await p.waitForSelector(q+' .pending');
        await heard(p,'send',v);
        await sync(host);
        await host.waitForSelector(q+' .reply');
        await heard(host,'question',v);
        if (!index && j===0) {
          for (const width of [1366,390,320,1366]) {
            await host.setViewportSize({width,height:width===320?568:850});
            await shot(q+' .reply','choice-'+width);
          }
          assert.deepEqual(await host.locator(q+' .reply small').allTextContents(),['符合事实','与事实不符','不影响推理']);
        }
        if (await p.isVisible('#reel')) await tap(p,'catchUp');
        await clear(p);
        await host.locator(q+' .reply button').nth(j).click();
        await host.waitForSelector(q+' .ans');
        await heard(host,sound,v);
        await sync(p);
        await p.waitForSelector('#frame .reply'+j);
        await sync(p);
        await heard(p,sound,v);
        await tap(p,'catchUp');
        await heard(p,'catchUp');
        if (!index && !j) {
          await shot('.hint-send','hint-desktop');
          await host.setViewportSize({width:390,height:844});
          await tap(host,'hints');
          await shot('.hint-send','hint-mobile');
          await host.setViewportSize({width:1366,height:850});
          await clear(host);
          await tap(host,'point');
          await host.waitForSelector('.point[aria-pressed=true]');
          await heard(host,'point');
          await tap(host,'point');
          await host.waitForSelector('.point[aria-pressed=true]',{state:'detached'});
          await heard(host,'unpoint');
        }
      }
      for (const [act,sound,selector] of [['hint','clue','#reel .evidence'],['keyHint','critical','#scene.critical']]) {
        await tap(host,act);
        await host.waitForSelector(sound==='clue'?'.hint:not(.important)':'.hint.important');
        await heard(host,sound,v);
        await sync(p);
        await p.waitForSelector(selector);
        await heard(p,sound,v);
        if (act==='hint') await tap(p,'catchUp');
        else await p.keyboard.press('Escape');
        await clear(p);
      }
      table.save(true,null,'advance',{id,act:1});
      await sync(p);
      await sync(host);
      await heard(p,'chapter',v);
      await heard(host,'chapter',v);
      await p.keyboard.press('Escape');
    }
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.fill('#question','最后一问？');
    await p.tap('#ask button');
    await p.waitForSelector('#q4 .pending');
    await clear(p);
    table.save(true,null,'answer',{id,qid:4,answer:'无关'});
    await sync(p);
    await heard(p,'aside','lobby',true);
    await tap(p,'mark');
    await heard(p,'mark');
    await tap(p,'notes');
    await heard(p,'notes');
    await tap(p,'mark');
    await heard(p,'duplicate');
    assert.match(await p.textContent('#toast'),/已在笔记本/);
    await tap(p,'notes');
    await clear(p);
    await tap(p,'dossier');
    await heard(p,'dossier');
    await p.keyboard.press('ArrowRight');
    await heard(p,'nextPage');
    await p.keyboard.press('ArrowLeft');
    await heard(p,'prev');
    await tap(p,'dismiss');
    await heard(p,'close');
    await p.route('**/api/ask',route=>route.abort());
    await p.fill('#question','失败的请求不应播放成功音');
    await p.tap('#ask button');
    await p.waitForSelector('#toast:has-text("连接中断")');
    await heard(p,'error');
    assert.equal(await p.locator('#q5').count(),0);
    await p.locator('#effects').evaluate(e=>{e.value=0;e.dispatchEvent(new Event('input'));});
    await p.evaluate(async()=>{const {chime}=await import('/audio.js');chime('yes');chime('error','ui');});
    assert.equal(await p.evaluate(()=>played.length),0);
    assert.deepEqual(errors,[]);
    console.log('双端发送和接收、6 次判定、两类线索和换幕逐样本核对通过。支持减少动态效果和独立静音，验证无重复播放、表单校验及小屏选项。');
  } finally {
    await browser?.close();
    players.close();
    desktop.close();
  }
}
run().catch(e=>{console.error(e.name,e.message.split('\n')[0].replace(/#desktop=\S+/g,'#…'),e.stack.match(/soup-effects.cjs:\d+/g));process.exitCode=1;});
