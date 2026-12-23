// 用临时存档跑一局，包括特写期间的抢答、换幕、揭晓与重进。
const { chromium } = require('playwright-core');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { game } = require('../soup/game');
const { serve } = require('../soup/http');

async function run() {
  const table = game(mkdtempSync(join(tmpdir(),'soup-cuts-')));
  require('./soup-fixture.cjs').seed(table);
  const { players, desktop, port, local } = await serve(table,0);
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    const host = await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
    const p = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    for (const page of [host,p]) await page.addInitScript(()=>{
      const connect = GainNode.prototype.connect;
      GainNode.prototype.connect = function(node) {
        if (node instanceof GainNode && !window.backing) window.backing = this.gain;
        return connect.call(this,node);
      };
      const start = AudioBufferSourceNode.prototype.start;
      window.accents = 0;
      window.cues = [];
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.buffer.numberOfChannels===1) window.accents++;
        else window.cues.push(this);
        return start.apply(this,args);
      };
    });
    const ducked = pg => pg.waitForFunction(()=>window.backing.value<.32);
    const restored = pg => pg.waitForFunction(()=>window.backing.value>.98);
    const errors = [];
    for (const pg of [host,p]) {
      pg.setDefaultTimeout(7500);
      pg.on('pageerror',e=>errors.push(e.name));
    }
    const sync = pg => pg.evaluate(async()=> (await import('/connection.js')).sync(true));
    const tap = act => host.locator('[data-act="'+act+'"]').first().click();
    const gone = selector => p.waitForSelector(selector,{state:'detached'});
    const covered = () => p.locator('[data-act=leave]').evaluate(button=>{
      const r = button.getBoundingClientRect();
      return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('#scene');
    });
    const opening = '#scene.opening';
    await host.goto('http://127.0.0.1:'+local+'/#desktop='+table.ticket);
    await host.locator('.card').nth(1).click();
    await tap('start');
    await host.waitForSelector('dialog .invite');
    await tap('dismiss');
    const {id,code,clues} = table.view(true).room;
    const peer = table.save(false,null,'join',{code,name:'小川'}).token;
    const ask = text => table.save(false,peer,'ask',{id,text});
    await p.goto('http://127.0.0.1:'+port);
    await p.fill('#name','小满');
    await p.fill('#code',code);
    await p.tap('#join button');
    await p.waitForSelector(opening);
    assert.equal(await p.locator('.surface').evaluate(el=>getComputedStyle(el).clipPath),'inset(0px 0px 100%)');
    ask('这是同一天发生的吗？');
    await sync(p);
    assert.equal(await p.locator('#q1').count(),1);
    assert.equal(await p.isVisible('#reel'),false);
    await p.waitForFunction(()=>document.querySelector('.impact-word')?.getAnimations()[0]?.currentTime>2230);
    assert.equal(await p.textContent('.impact-word'),'推理开始!');
    assert.equal(await p.evaluate(()=>window.accents),2,'开场一次振铃和一次斜切');
    assert.ok(await covered(),'开场特写应挡住离开按钮，避免跳过时误触');
    await p.waitForFunction(()=>document.querySelector('.opening')?.getAnimations()[0]?.currentTime>3160);
    assert.ok(await p.locator('.splash').evaluate(el=>el.getBoundingClientRect().width>=el.offsetWidth*.9),
      '翻页时开场卡不能缩成小图');
    await p.setViewportSize({width:844,height:390});
    const turn = await p.evaluate(async()=>{
      const scene = document.querySelector('.opening'), back = scene.querySelector('.fold-back');
      const card = scene.querySelector('.splash');
      const text = [...document.querySelectorAll('header, .case-copy, .case-art .ribbon')];
      const shown = el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true});
      let covered = false;
      while (scene.isConnected && shown(scene)) {
        if (text.some(shown)) return '提前显字';
        if (card.getBoundingClientRect().width < card.offsetWidth*.9) return '卡片缩小';
        if (back.contains(document.elementFromPoint(innerWidth/2,innerHeight/2))) covered = true;
        await new Promise(requestAnimationFrame);
      }
      return covered ? '翻页完成' : '纸背未遮住画面';
    });
    assert.equal(turn,'翻页完成');
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>document.querySelector('.opening')?.getAnimations()[0]?.currentTime>4850);
    assert.equal(await p.locator('.surface').evaluate(el=>getComputedStyle(el).clipPath),'none',
      '横屏转回竖屏时正文应跟上开场进度');
    await gone(opening);
    assert.ok(await p.isVisible('.case-title'));
    assert.equal(await p.locator('.surface').evaluate(el=>getComputedStyle(el).clipPath),'none');
    await p.waitForSelector('#reel .asking');
    await p.tap('[data-act=catchUp]');
    await sync(host);
    await host.locator('.reply button').nth(1).click();
    await tap('hint');
    await sync(p);
    assert.equal(await p.locator('.hint.important').count(),0);
    await p.waitForSelector('#reel .evidence:not(.decisive)');
    assert.equal(await p.evaluate(()=>window.cues.length),0,'普通线索不触发短乐');
    await p.tap('[data-act=catchUp]');
    await tap('keyHint');
    await sync(p);
    await p.waitForSelector('#scene.critical .slip');
    await Promise.all([ducked(host),ducked(p)]);
    for (const pg of [host,p]) assert.deepEqual(await pg.evaluate(()=>window.cues.map(s=>Math.round(s.buffer.duration))),[2]);
    assert.ok(await covered(),'关键特写应挡住离开按钮');
    assert.equal(await p.isVisible('#reel'),false,'全屏特写下面不重复播放线索条');
    assert.equal(await p.textContent('.slip strong'),clues[1].text);
    assert.equal(await p.locator('.hint.important').count(),1);
    assert.equal(await p.locator('#clues .important').count(),1);
    assert.equal(await p.locator('.secret,[data-act=keyHint]').count(),0);
    assert.ok(!await p.evaluate(async()=> 'truth' in (await import('/connection.js')).room));
    ask('新的提问能否同步？');
    table.save(true,null,'advance',{id,act:1});
    await sync(p);
    assert.equal(await p.locator('#q2').count(),1);
    assert.equal(await p.locator('#scene.critical').count(),1);
    await p.waitForSelector('#scene.chapter');
    await Promise.all([restored(host),restored(p)]);
    assert.equal(await p.textContent('#scene .splash-copy small'),table.view(true).room.pages[1].page);
    const exit = await p.locator('[data-act=leave]').boundingBox();
    await p.touchscreen.tap(exit.x+exit.width/2,exit.y+exit.height/2);
    await gone('#scene');
    assert.equal(await p.locator('dialog[open]').count(),0,'跳过特写不能点到离开按钮');
    await p.waitForSelector('#reel .asking');
    await p.tap('[data-act=catchUp]');
    await p.fill('#question','我的输入草稿');
    table.save(true,null,'hint',{id,index:2,qid:1,important:true});
    await sync(p);
    await p.waitForSelector('.cutin.decisive');
    await ducked(p);
    assert.equal(await p.locator('#scene').count(),0);
    assert.equal(await p.inputValue('#question'),'我的输入草稿');
    // 无头 Chrome 的标签页始终可见，模拟系统发送的后台切换信号。
    await p.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await p.locator('.cutin,#scene').count(),0);
    assert.ok(await p.locator('#bgm').evaluate(audio=>audio.paused));
    await p.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await p.waitForFunction(()=>!document.getElementById('bgm').paused);
    await restored(p);
    assert.equal(await p.locator('.cutin,#scene').count(),0);
    assert.equal(await p.inputValue('#question'),'我的输入草稿');
    await p.tap('#notes');
    await p.waitForSelector('.side.expanded #note');
    table.save(true,null,'advance',{id,act:2});
    await sync(p);
    assert.equal(await p.locator('#scene').count(),0,'手机笔记抽屉打开时保留阅读位置');
    await p.reload();
    await p.waitForSelector('#q2');
    assert.equal(await p.locator('#scene,.cutin').count(),0);
    assert.equal(await p.locator('#q1 .hint.important').count(),2);
    await p.setViewportSize({width:1024,height:768});
    await p.tap('#hints');
    await p.waitForFunction(()=>document.getElementById('bgm').currentTime>.25);
    assert.equal(await p.evaluate(()=>window.cues.length),0,'重进不补播历史短乐');
    table.save(true,null,'hint',{id,index:3,qid:1,important:true});
    await sync(p);
    assert.equal(await p.locator('#scene.critical').count(),1,'宽屏常驻侧栏不能禁用特写');
    await p.waitForSelector('#scene.critical');
    await ducked(p);
    await p.evaluate(()=>window.cues[0].addEventListener('ended',()=>window.cutShort=true));
    const beforeEnding = await p.evaluate(()=>window.accents);
    table.save(true,null,'reveal',{id});
    await sync(p);
    await p.waitForSelector('dialog #scene.ending');
    assert.equal(await p.evaluate(()=>window.cues.length),1,'印章前不放结案短乐');
    assert.equal(await p.locator('.writing .lit').count(),0);
    await p.waitForFunction(()=>window.cutShort && window.cues.length===2);
    assert.equal(await p.locator('.writing .lit').count(),0,'遮罩退净前不出字');
    assert.equal(await p.locator('.leaves p span').first().evaluate(el=>getComputedStyle(el).opacity),'0');
    const drop=await p.evaluate(()=>[window.cues[1].buffer.duration,window.backing.value]);
    assert.ok(drop[0]>3 && drop[1]<.32,'切入结案时持续压低配乐 '+drop.join(' / '));
    assert.equal(await p.locator('#app #scene,.cutin').count(),0);
    await p.waitForFunction(before=>window.accents>=before+2,beforeEnding);
    assert.equal(await p.textContent('.case-seal'),'结案');
    await p.keyboard.press('Escape');
    await gone('#scene');
    await restored(p);
    assert.equal(await p.isVisible('dialog .verdict'),true);
    assert.equal(await p.textContent('.leaves p'),table.view(true).room.truth);
    await p.click('dialog [data-act=dismiss]');
    await p.click('[data-act=truth]');
    assert.equal(await p.locator('#scene,.finale').count(),0);
    assert.equal(await p.evaluate(async()=>{
      const {chime} = await import('/audio.js');
      const before = window.accents;
      document.querySelector('#effects').value = 0;
      chime('strike');
      chime('finale');
      return window.accents-before;
    }),0,'静音时不播放斜切和落印声');
    const setMusic = value => p.locator('#music').evaluate((el,v)=>{
      el.value=v;
      el.dispatchEvent(new Event('input'));
    },value);
    const short = () => p.evaluate(async()=> (await import('/audio.js')).playCue('critical'));
    await short();
    await ducked(p);
    await setMusic(0);
    await short();
    await restored(p);
    assert.equal(await p.evaluate(()=>window.cues.length),3,'音效静音不影响短乐，音乐静音则同时关闭两者');
    assert.ok(await p.locator('#bgm').evaluate(el=>el.paused));
    await setMusic(24);
    await short();
    await ducked(p);
    await p.emulateMedia({reducedMotion:'reduce'});
    table.save(true,null,'start',{id,index:0});
    await sync(p);
    assert.equal(await p.locator('#scene,.important,.cutin,dialog[open],#q1').count(),0);
    await restored(p);
    assert.equal(await p.evaluate(()=>document.getAnimations().length),0);
    assert.deepEqual(errors,[]);
    console.log('分镜、抢答、换幕、输入保护、后台、重连、关键线索和结案短乐、音乐压低与恢复、跳过、独立静音和减少动态效果通过。');
  } finally {
    await browser?.close();
    players.close();
    desktop.close();
  }
}
run().catch(error=>{
  console.error(error.name,error.message.split('\n')[0].replace(/#desktop=\S+/g,'#…'),error.stack.match(/soup-cuts.cjs:\d+/g));
  process.exitCode=1;
});
