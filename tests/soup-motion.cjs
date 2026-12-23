// 用本机 Chrome 和 playwright-core 运行 node tests/soup-motion.cjs。
const { chromium } = require('playwright-core');
const { game } = require('../soup/game');
const { serve } = require('../soup/http');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');

async function run() {
  const browser = await chromium.launch({channel:'chrome'});
  const table = game(mkdtempSync(join(tmpdir(),'turtle-motion-')));
  require('./soup-fixture.cjs').seed(table);
  const {players,desktop,port} = await serve(table,0);
  try {
    table.save(true,null,'start',{index:0,id:null});
    const {id,code} = table.view(true).room;
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(5000);
    const host = async (cmd,body) => {
      table.save(true,null,cmd,{id,...body});
      await page.evaluate(async () => (await import('/connection.js')).sync(true));
    };
    await page.goto('http://127.0.0.1:'+port);
    await page.fill('#code',code);
    await page.fill('#name','小满');
    await page.click('#join button');
    await page.waitForSelector('#scene.opening');
    for (const [width,height] of [[568,320],[844,390],[390,844]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>{
        const card=document.querySelector('.opening .splash')?.getBoundingClientRect();
        return card && card.top>=0 && card.left>=0 && card.bottom<=innerHeight && card.right<=innerWidth;
      });
    }
    await page.touchscreen.tap(195,422);
    assert.equal(await page.locator('#scene').count(),0);
    assert.ok(await page.isVisible('.case-title'));
    await page.click('#question');
    await page.fill('#question','输入中的草稿');
    await host('advance',{act:1});
    assert.equal(await page.locator('#scene').count(),0);
    assert.equal(await page.inputValue('#question'),'输入中的草稿');
    await page.locator('#question').blur();
    await host('advance',{act:2});
    await page.waitForSelector('#scene.chapter');
    for (const [i,answer] of ['是','否','无关'].entries()) {
      const qid = i+1;
      await page.fill('#question','第'+qid+'问？');
      await page.click('#ask button');
      await page.waitForSelector('#q'+qid+' .pending');
      await page.click('[data-act=catchUp]');
      await host('answer',{qid,answer});
      const sel = '#q'+qid+' .react .ans';
      await page.waitForSelector(sel);
      assert.equal(await page.locator('#q'+qid+' .react').evaluate(el=>getComputedStyle(el,'::before').animationName),'answerStreak');
      assert.equal(await page.locator(sel+' .medal').count(),1);
      assert.equal(await page.locator('.face').count(),0);
      assert.equal(await page.locator(sel).evaluate(el=>getComputedStyle(el).animationName),['approve','reject','aside'][i]);
      for (const parent of [sel,'#reel .reply'+i]) {
        const strokes = await page.locator(parent+' .answer-mark').evaluate(svg=>
          [...svg.children].map(el=>[getComputedStyle(el).animationName,getComputedStyle(el).animationDelay]));
        assert.deepEqual(strokes,[
          [['draw','0.24s']],
          [['draw','0.24s'],['draw','0.47s']],
          [['offTrack','0.18s'],['dotHop','0.63s'],['dotHop','0.77s'],['dotHop','0.91s']]
        ][i]);
      }
      await page.click('[data-act=catchUp]');
    }
    await host('hint',{index:0,qid:3});
    await page.waitForSelector('.hint.found');
    assert.equal(await page.locator('#q3 .react').count(),0);
    await page.waitForSelector('.collect');
    await page.waitForSelector('.collect',{state:'detached'});
    await page.click('#q3 .mark');
    await page.waitForSelector('.collect');
    assert.match(await page.inputValue('#note'),/第3问/);
    await page.reload();
    await page.waitForSelector('#q3 .ans');
    assert.equal(await page.locator('.ans .answer-mark *').evaluateAll(nodes=>
      nodes.every(el=>getComputedStyle(el).animationName==='none')),true);
    assert.equal(await page.locator('#scene,.react,.found,.collect,.mine,.incoming').count(),0);
    await page.emulateMedia({reducedMotion:'reduce'});
    await host('advance',{act:3});
    await host('hint',{index:1,qid:3});
    assert.equal(await page.locator('#scene,.found,.collect').count(),0);
    assert.equal(await page.locator('.hint').count(),2);
    await host('reveal',{});
    await page.waitForSelector('.verdict');
    assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
    assert.deepEqual(errors,[]);
    console.log('动效检查通过：入场、跳过、换幕、草稿、三种回答、收纳、刷新、减少动态效果和揭晓');
  } finally {
    await browser.close();
    players.close();
    desktop.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
