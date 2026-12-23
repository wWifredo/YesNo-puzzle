// 用真实浏览器检查排队、追赶、长文分页和屏幕旋转。
const { chromium } = require('playwright-core');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const assert = require('node:assert/strict');
const { game } = require('../soup/game');
const { serve } = require('../soup/http');

async function run() {
  const catalog = require('../soup/packs/catalog.json');
  const table = game(mkdtempSync(join(tmpdir(),'soup-book-')),Date.now,catalog);
  require('./soup-fixture.cjs').seed(table);
  const {players,desktop,port} = await serve(table,0);
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    const p = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    p.on('pageerror',error=>errors.push(error.name));
    p.setDefaultTimeout(6500);
    const sync = () => p.evaluate(async()=> (await import('/connection.js')).sync(true));
    const truth = Array.from({length:115},(_,i)=>'第'+i+'段，纸条上写着一扇窗。每一行都要完整保留，直到最后一页。').join('\n\n')+'【完】';
    const puzzle = {...structuredClone(table.view(true).library[catalog.length]),title:'翻页测试'.repeat(8),truth};
    puzzle.chapters[0].title = '首幕标题'.repeat(8);
    table.save(true,null,'import',{pack:puzzle});
    table.save(true,null,'start',{id:null,index:table.view(true).library.length-1});
    const {id,code} = table.view(true).room;
    const host = (cmd,data)=>table.save(true,null,cmd,{id,...data});
    await p.goto('http://127.0.0.1:'+port+'/game/');
    await p.fill('#name','阿辰');
    await p.fill('#code',code);
    await p.click('#join button');
    await p.waitForSelector('#scene');
    await p.setViewportSize({width:568,height:320});
    await p.waitForFunction(()=>{
      const card=document.querySelector('.opening .splash');
      if (!card) return false;
      const rect=card.getBoundingClientRect();
      return rect.top>=0 && rect.bottom<=innerHeight && card.querySelector('.shot').offsetWidth===card.clientWidth;
    });
    await p.setViewportSize({width:390,height:844});
    await p.click('#question');
    const peers = Array.from({length:6},(_,i)=>table.save(false,null,'join',{name:'同桌'+i,code}));
    peers.forEach(({token},i)=>table.save(false,token,'ask',{id,text:'第'+i+'个人的问题？'}));
    await sync();
    await p.waitForSelector('#reel .guest');
    assert.equal(await p.locator('#log article').count(),6);
    await p.waitForFunction(()=>document.querySelector('#reelCount')?.textContent==='11');
    const log = p.locator('#log');
    await log.evaluate(el=>el.scrollTop=0);
    assert.ok(await log.evaluate(el=>el.scrollHeight>el.clientHeight));
    await p.locator('[data-act=catchUp]').evaluate(el=>el.scrollIntoView({block:'nearest',inline:'center'}));
    assert.equal(await p.locator('#reel').evaluate(el=>el.scrollLeft),0);
    await p.click('[data-act=catchUp]');
    assert.equal(await p.isVisible('#reel'),false);
    assert.ok(await log.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<2));
    await p.fill('#question','我的草稿');
    host('answer',{qid:3,answer:'否'});
    host('hint',{qid:3,index:0});
    await sync();
    await p.waitForSelector('#reel .reply1');
    await p.waitForSelector('#reel .evidence');
    assert.equal(await p.inputValue('#question'),'我的草稿');
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForSelector('#reel',{state:'hidden'});
    host('reveal');
    await sync();
    await p.waitForSelector('.reader .verdict');
    assert.equal(await p.textContent('.leaves p'),truth);
    for (const [width,height] of [[390,844],[844,390],[320,568],[768,1024],[1366,820]]) {
      await p.setViewportSize({width,height});
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const result = await p.evaluate(()=>{
        const paper = document.querySelector('.paper');
        const leaves = document.querySelector('.leaves');
        const box = paper.getBoundingClientRect();
        const span = document.createRange();
        span.selectNodeContents(leaves.querySelector('p'));
        const rects = [...span.getClientRects()].filter(r=>r.width>1);
        const pages = Number(document.querySelector('#folio').textContent.split('/')[1]);
        const next = document.querySelector('[data-act=nextPage]');
        const prev = document.querySelector('[data-act=prev]');
        for(let n=0;n<pages && !prev.disabled;n++) prev.click();
        const start = paper.scrollLeft;
        const bar = getComputedStyle(paper).scrollbarWidth;
        let clipped = 0;
        for(let i=0;i<pages;i++){
          const left = paper.scrollLeft;
          const range = [...span.getClientRects()].filter(r=>r.width>1 && r.left>=box.left-1 && r.left<box.right-1);
          clipped += range.filter(r=>r.right>box.right+1 || r.top<box.top-1 || r.bottom>box.bottom+1).length;
          if(Math.abs(left-i*box.width)>1 || !range.length) clipped++;
          if(i+1<pages) next.click();
        }
        const last = [...span.getClientRects()].filter(r=>r.width>1).at(-1);
        return {start,bar,pages,clipped,lines:rects.length,end:!document.querySelector('.end').hidden &&
          last.left>=box.left-1 && last.right<=box.right+1 && last.bottom<=box.bottom+1,
          body:document.querySelector('.dialog-body').scrollHeight-paper.closest('.dialog-body').clientHeight};
      });
      console.log(width,height,result);
      assert.ok(result.pages>1 && result.lines>0);
      assert.equal(result.bar,'none');
      assert.equal(result.start,0);
      assert.equal(result.body,0);
      assert.equal(result.clipped,0);
      assert.equal(result.end,true);
    }
    await p.keyboard.press('ArrowLeft');
    assert.equal(await p.isVisible('[data-act=nextPage]'),true);
    await p.keyboard.press('ArrowRight');
    await p.click('.pagebar .end');
    await p.waitForSelector('dialog[open]',{state:'detached'});
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.setViewportSize({width:390,height:844});
    await p.click('[data-act=truth]');
    await p.waitForSelector('.writing .lit');
    const partial=()=>p.locator('.leaves p').evaluate(el=>{
      const paper=el.closest('.paper'),left=paper.scrollLeft;
      const chars=[...el.children].filter(c=>c.offsetWidth && c.offsetLeft>=left-.5 && c.offsetLeft<left+paper.clientWidth-.5);
      const alphas=chars.map(c=>Number(getComputedStyle(c).opacity));
      return [alphas.length,alphas.filter(n=>n>0).length,alphas.filter(n=>n===1).length];
    });
    await p.waitForTimeout(320);
    const [total,lit,solid]=await partial();
    assert.ok(solid>0 && lit>solid && lit<total,'逐字亮起 '+[total,lit,solid]);
    assert.equal(await p.textContent('.leaves p'),truth);
    // 浏览器在 touchend 后派发 click。直接检查跳过处理器返回的同一帧。
    await p.locator('.paper').evaluate(el=>el.addEventListener('click',()=>{
      window.skippedAtClick=!el.classList.contains('writing');
    },{once:true}));
    await p.tap('.paper');
    await p.waitForFunction(()=>window.skippedAtClick!==undefined,null,{timeout:600});
    assert.equal(await p.evaluate(()=>window.skippedAtClick),true,'点击事件内完成跳过');
    assert.equal((await partial())[2],total,'点击跳过立即显示本页');
    await p.locator('.paper').evaluate(el=>{
      el.ontouchstart({touches:[{clientX:260}]});
      el.ontouchend({changedTouches:[{clientX:30}]});
    });
    await p.waitForFunction(()=>document.querySelector('#folio').textContent.startsWith('2 /') &&
      [...document.querySelectorAll('.writing .lit')].some(el=>el.offsetLeft>=el.closest('.paper').scrollLeft));
    await p.waitForTimeout(100);
    const [second,n]=await partial();
    assert.ok(n>0 && n<second,'滑动换页后继续逐字显示');
    await p.keyboard.press('Space');
    assert.equal((await partial())[2],second);
    await p.keyboard.press('ArrowRight');
    await p.waitForSelector('.writing');
    await p.setViewportSize({width:844,height:390});
    await p.waitForSelector('.writing',{state:'detached'});
    assert.equal(await p.textContent('.leaves p'),truth,'转屏后保留完整内容');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await p.locator('.writing').count(),0,'回看不重播');
    for(let n=0;n<3;n++)await p.keyboard.press('ArrowRight');
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForSelector('.writing',{state:'detached'});
    await p.setViewportSize({width:375,height:812});
    for(const [index,story] of catalog.entries()) {
      table.save(true,null,'start',{id:table.view(true).room.id,index});
      await sync();
      const room=table.view(true).room;
      assert.equal(await p.textContent('.surface'),story.surface);
      assert.equal(await p.locator('.surface .red-rule').count(),index===0?5:0);
      await p.click('[data-act=dossier]');
      assert.equal(await p.textContent('.leaves p'),story.surface);
      assert.equal(await p.locator('.leaves .red-rule').count(),index===0?5:0);
      await p.keyboard.press('Escape');
      for(let qid=1;qid<=31;qid++) {
        table.save(false,peers[0].token,'ask',{id:room.id,text:'再问一次？'});
        table.save(true,null,'answer',{id:room.id,qid,answer:'否'});
      }
      await sync();
      assert.ok(await p.isEnabled('#question'));
      assert.match(await p.textContent('#stats'),/^31 问/);
      assert.doesNotMatch(await p.textContent('#stats'),/正轮|反轮|剩/);
      table.save(true,null,'reveal',{id:room.id,solved:index!==1,ending:story.endings?'normal':undefined});
      await sync();
      assert.equal(await p.textContent('.team-score strong'),['79.33 分','未解开','58.67 分','84.5 分'][index]);
      assert.ok(await p.locator('.team-score').evaluate(el=>el.getBoundingClientRect().right<el.nextElementSibling.getBoundingClientRect().left));
      if(process.env.SOUP_SHOTS)await p.screenshot({path:join(process.env.SOUP_SHOTS,'player-score-'+index+'.png')});
      assert.equal(await p.textContent('.leaves p'),story.truth+(story.endings?'\n\n'+story.endings.normal:''));
    }
    assert.deepEqual(errors,[]);
    console.log('多人分镜、跳过积压、草稿、减弱动态、横竖屏长文和键盘翻页通过');
  } finally {
    await browser?.close();
    players.close();
    desktop.close();
  }
}
run().catch(error=>{ console.error(error.name,error.message.split('\n')[0],error.stack.match(/soup-reader.cjs:\d+/g));process.exitCode=1; });
