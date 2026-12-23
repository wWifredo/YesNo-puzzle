// 独立临时存档，同一名玩家连续换题。设置 SOUP_SHOTS 可保留本次画面。
const { chromium } = require('playwright-core');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { game } = require('../soup/game');
const { serve } = require('../soup/http');

async function run() {
  const table = game(mkdtempSync(join(tmpdir(),'soup-theme-')));
  const { players, desktop, port, local } = await serve(table,0);
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    const host = await browser.newPage({viewport:{width:1366,height:860}});
    const player = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    for (const page of [host,player]) {
      page.setDefaultTimeout(6000);
      page.on('pageerror',e=>errors.push(e.name));
      page.on('response',r=>{ if (r.status()>=400) errors.push(r.status()); });
    }
    async function shot(page, name, ms=650) {
      if (!process.env.SOUP_SHOTS) return;
      await page.waitForTimeout(ms);
      await page.screenshot({path:join(process.env.SOUP_SHOTS,name+'.png')});
    }
    const tap = act => host.locator('[data-act="'+act+'"]').first().click();
    await host.goto('http://127.0.0.1:'+local+'/#desktop='+table.ticket);
    const audible = (page,track) => page.waitForFunction(name=>{
      const audio = document.getElementById('bgm');
      return audio.currentSrc && new URL(audio.currentSrc).pathname==='/music/'+name+'.mp3' &&
        !audio.paused && audio.currentTime>0 && audio.loop;
    },track);
    async function checkLoop(page) {
      await page.locator('#bgm').evaluate(audio=>{ audio.currentTime=audio.duration-.35; });
      await page.waitForFunction(()=>{
        const audio=document.getElementById('bgm');
        return !audio.seeking && !audio.paused && audio.currentTime>.03 && audio.currentTime<2;
      });
    }
    assert.equal(await host.locator('#bgm').getAttribute('src'),null);
    await host.click('.bar .volume');
    await audible(host,'lobby');
    await checkLoop(host);
    await host.locator('#music').press('Home');
    assert.ok(await host.locator('#bgm').evaluate(audio=>audio.paused));
    await host.locator('#effects').press('Home');
    await host.reload();
    await host.click('.bar .volume');
    assert.equal(await host.inputValue('#music'),'0');
    assert.equal(await host.inputValue('#effects'),'0');
    await host.locator('#music').press('ArrowRight');
    await audible(host,'lobby');
    await host.keyboard.press('Escape');
    await host.waitForSelector('#mixer',{state:'hidden'});
    assert.equal(await host.locator('.card,[data-act=random]').count(),0);
    require('./soup-fixture.cjs').seed(table);
    await host.reload();
    await tap('random');
    await host.waitForSelector('.drawn>svg');
    await shot(host,'random',500);
    await tap('dismiss');
    await tap('import');
    await host.waitForSelector('.unpack');
    await host.locator('#file').setInputFiles({name:'long.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...require('./soup-fixture.cjs').fixture(5),surface:'长文分页测试。'.repeat(60)}))});
    await host.waitForSelector('.card.filed');
    assert.equal(await host.locator('.frame .art').evaluateAll(cards=>cards.filter(el=>getComputedStyle(el).backgroundImage.includes('/hero.webp')).length),5);
    assert.match(await host.title(),/^疑案放映社/);
    assert.match(await host.textContent('.brand>div'),/^疑案放映社/);
    assert.ok(await host.locator('.hero-art').evaluate(el=>getComputedStyle(el).backgroundImage.includes('/hero.webp')));
    assert.equal(await host.locator('.card').evaluateAll(cards=>new Set(cards.map(card=>card.offsetTop)).size),1);
    await shot(host,'library',950);
    await host.setViewportSize({width:1280,height:720});
    await host.locator('.card.filed').click();
    await host.waitForSelector('.selection');
    await shot(host,'detail',1100);
    const actionsVisible = () => host.locator('.selection .actions button').evaluateAll(buttons=>
      buttons.length===2 && buttons.every(button=>{
        const r=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
          && r.bottom<=button.closest('.dialog-body').getBoundingClientRect().bottom;
      }));
    assert.ok(await actionsVisible());
    assert.equal(await host.locator('.selection .leaves p').textContent(),table.view(true).library[4].surface);
    await host.setViewportSize({width:1024,height:540});
    await tap('nextPage');
    await host.waitForSelector('.selection .turn-left');
    assert.match(await host.textContent('#folio'),/^2 /);
    assert.ok(await actionsVisible());
    await tap('preview');
    await host.waitForSelector('dialog .manual');
    await tap('dismiss');
    await player.goto('http://127.0.0.1:'+port);
    await player.waitForSelector('#join');
    await shot(player,'pass',900);
    table.save(true,null,'start',{index:0,id:null});
    const {code}=table.view(true).room;
    await player.fill('#name','小满');
    await player.fill('#code',code);
    await player.click('#join button');
    await player.waitForSelector('.table[data-theme=paper]');
    await player.waitForSelector('#scene .gaze .crest');
    assert.equal(await player.locator('.face').count(),0);
    assert.ok(await player.locator('#scene .art').evaluate(el=>getComputedStyle(el).backgroundImage.includes('/hero.webp')));
    await player.emulateMedia({reducedMotion:'reduce'});
    await player.waitForSelector('#scene',{state:'detached',timeout:1200});
    await audible(player,'lobby');
    assert.equal(await player.evaluate(()=>document.getAnimations().length),0);
    assert.equal(await player.locator('.cutin,.verdict,#scene').count(),0);
    assert.deepEqual(errors,[]);
    console.log('空题库、随机抽题、导入、长文、通用分镜和减少动态效果通过。');
  } finally {
    await browser?.close();
    players.close();
    desktop.close();
  }
}
run().catch(error=>{
  console.error(error.name,error.message.split('\n')[0].replace(/#desktop=\S+/g,'#…'),error.stack.match(/soup-themes.cjs:\d+/g));
  process.exitCode = 1;
});
