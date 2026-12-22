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
    await tap('random');
    await host.waitForSelector('.drawn>svg');
    await shot(host,'random',500);
    await tap('dismiss');
    await tap('import');
    await host.waitForSelector('.unpack');
    await host.locator('#file').setInputFiles(join(__dirname,'../soup/加餐示例.json'));
    await host.waitForSelector('.card.filed');
    assert.equal(await host.locator('.frame .art').evaluateAll(cards=>cards.filter(el=>getComputedStyle(el).backgroundImage.includes('/library.webp')).length),4);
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
    const sync = () => player.evaluate(async()=> (await import('/connection.js')).sync(true));
    const names = ['coast','phone','rail','garden','stage'];
    const panel = name=>name==='garden'?'glass':name;
    assert.match(await player.title(),/^疑案放映社/);
    assert.ok(await player.locator('.join-art').evaluate(el=>getComputedStyle(el).backgroundImage.includes('/hero.webp')));
    for (const retired of ['portraits','covers','banner','panels/garden','panels/garden-scenes']) {
      assert.equal((await fetch('http://127.0.0.1:'+port+'/'+retired+'.webp')).status,404);
    }
    const animations = new Set(), marks = new Set();
    const cells = new Set();
    const checkCell = async (name,position)=>{
      assert.equal(await player.locator('#scene .face').count(),0);
      const [url,cell,loaded] = await player.locator('#scene .still').evaluate(async el=>{
        const style = getComputedStyle(el,'::before'), img = new Image();
        img.src = style.backgroundImage.slice(5,-2);
        await img.decode();
        return [new URL(img.src).pathname,style.backgroundPosition,img.naturalWidth===img.naturalHeight && img.naturalWidth>0];
      });
      assert.equal(url,'/panels/'+panel(name)+'-scenes.webp');
      assert.ok(loaded);
      assert.equal(cell,position);
      cells.add(url+cell);
    };
    let id, peer;
    for (const [index,name] of names.entries()) {
      table.save(true,null,'start',{index,id:id??null});
      const room = table.view(true).room;
      id = room.id;
      const act = async (cmd,data={})=>{
        table.save(true,null,cmd,{id,...data});
        await sync();
      };
      if (!index) {
        peer = table.save(false,null,'join',{code:room.code,name:'小川'}).token;
        await player.fill('#name','小满');
        await player.fill('#code',room.code);
        await player.click('#join button');
      } else await sync();
      await player.waitForSelector('.table[data-theme="'+name+'"]');
      await audible(player,name);
      await checkLoop(player);
      assert.equal(await player.locator('#q1,dialog[open],#reel:not([hidden]),.secret').count(),0);
      for (let n=1;n<=4;n++) {
        if (n>1) await act('advance',{act:n-1});
        const sel = '#scene .art[data-theme="'+name+'"][data-chapter="'+n+'"] i+i';
        await player.waitForSelector(sel);
        const anim = await player.locator(sel).evaluate(el=>el.getAnimations()[0]?.animationName);
        assert.ok(anim);
        const image = await player.locator('#scene .art').evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
        assert.ok(image.includes('/panels/'+panel(name)+'.webp'));
        await checkCell(name,['0% 0%','100% 0%','0% 50%','100% 50%'][n-1]);
        animations.add(anim);
        assert.equal(await player.locator('#app [data-theme]:not([data-theme="'+name+'"])').count(),0);
        assert.equal(await player.evaluate(async()=> 'truth' in (await import('/connection.js')).room),false);
        if (n===1 || n===3) await shot(player,name+n,940);
        await player.keyboard.press('Escape');
        assert.equal(await player.locator('#scene').count(),0);
      }
      table.save(false,peer,'ask',{id,text:'这件事真的发生过吗？'});
      await sync();
      await player.waitForSelector('#reel .asking');
      if (!index) {
        await player.setViewportSize({width:568,height:320});
        assert.ok(await player.locator('#log').evaluate(el=>el.clientHeight>=60));
        await player.locator('#ask button').click({trial:true});
        await player.setViewportSize({width:390,height:844});
      }
      assert.ok(await player.locator('#reel .actor').evaluate((el,theme)=>getComputedStyle(el).backgroundImage.includes('/panels/'+theme+'.webp'),panel(name)));
      await player.click('[data-act=catchUp]');
      await act('answer',{qid:1,answer:['是','否','无关'][index%3]});
      marks.add(await player.locator('.react .emblem').evaluate(el=>getComputedStyle(el).animationName));
      await shot(player,name+'-reply');
      await player.click('[data-act=catchUp]');
      await act('hint',{index:0,qid:1});
      await player.waitForSelector('#reel .evidence');
      assert.equal(await player.locator('.found .emblem').count(),1);
      await player.click('[data-act=catchUp]');
      await act('hint',{index:1,qid:1,important:true});
      await player.waitForSelector('#scene.critical');
      await checkCell(name,'0% 100%');
      await player.keyboard.press('Escape');
      await act('reveal');
      await player.waitForSelector('.finale [data-theme="'+name+'"]');
      await checkCell(name,'100% 100%');
      await player.keyboard.press('Escape');
      await player.click('dialog .volume');
      await player.waitForSelector('dialog #mixer');
      assert.equal(await player.inputValue('#effects'),'38');
      const folio = await player.textContent('#folio');
      await player.locator('#music').press('ArrowRight');
      assert.equal(await player.inputValue('#music'),String(33+index));
      assert.equal(await player.textContent('#folio'),folio);
      await player.click('#mixer button');
      await player.waitForSelector('dialog[open] .pagebar');
      assert.equal(await player.isVisible('#reel'),false);
    }
    assert.equal(animations.size,20);
    assert.equal(cells.size,30);
    assert.equal(marks.size,5);
    await player.click('.dialog-head button');
    table.save(true,null,'import',{pack:{...table.view(true).library[0],title:'<自定义> 奇遇',cover:4}});
    table.save(true,null,'start',{id,index:5});
    await sync();
    await player.waitForSelector('.table[data-theme=paper]');
    await player.waitForSelector('#scene .gaze .crest');
    assert.equal(await player.locator('.face').count(),0);
    assert.ok(await player.locator('#scene .art').evaluate(el=>getComputedStyle(el).backgroundImage.includes('/hero.webp')));
    await player.emulateMedia({reducedMotion:'reduce'});
    await player.waitForSelector('#scene',{state:'detached',timeout:1200});
    await audible(player,'lobby');
    assert.equal(await player.evaluate(()=>document.getAnimations().length),0);
    assert.equal(await player.locator('#app .emblem,.cutin,.verdict,#scene').count(),0);
    assert.deepEqual(errors,[]);
    console.log('通过 5 个剧本、20 幕动效、5 种印记、随机抽题、导入、问答、提示、提前追赶、换房清场、自定义题包回退、6 首配乐、静音恢复与弹窗调音。');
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
