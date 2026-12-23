// 新建临时房间，保留原音乐和音效偏好。用实际音量包络检查曲目衔接。
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { game } = require('../soup/game');
const { serve } = require('../soup/http');

async function run() {
  const table = game(mkdtempSync(join(tmpdir(),'soup-score-')));
  require('./soup-fixture.cjs').seed(table);
  const {players,desktop,port,local}=await serve(table,0);
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']});
    const host=await browser.newPage({viewport:{width:1366,height:840}});
    const player=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    for (const p of [host,player]) {
      p.on('pageerror',e=>errors.push(e.name));
      p.setDefaultTimeout(6200);
      await p.addInitScript(()=>{
        const connect=MediaElementAudioSourceNode.prototype.connect;
        MediaElementAudioSourceNode.prototype.connect=function(fader) {
          this.mediaElement.fader=fader.gain;
          return connect.call(this,fader);
        };
        window.activeMusic=()=>[...document.querySelectorAll('audio')].filter(el=>!el.paused && el.readyState>=2 && el.fader?.value>.02);
      });
    }
    // 与桌面外壳一致的标志，验证首屏无需点击启动。手机仍走手势路径。
    await host.addInitScript(()=>{window.chrome.webview={postMessage(){}};});
    const tap=(p,a)=>p.locator('[data-act="'+a+'"]').first().click();
    const sync=p=>p.evaluate(async()=> (await import('/connection.js')).sync(true));
    const both=()=>Promise.all([sync(host),sync(player)]);
    const stable=(p,name)=>p.waitForFunction(tune=>{
      const a=document.getElementById('bgm');
      return a.dataset.tune===tune && a.currentTime>0 && a.fader.value>.985 &&
        a.loop && activeMusic().length===1 && activeMusic()[0]===a;
    },name);
    const pair=(p,a,b)=>p.waitForFunction(([left,right])=>{
      const tracks=activeMusic();
      if(tracks.length!==2 || ![left,right].every(n=>tracks.some(el=>el.dataset.tune===n)))return false;
      const [x,y]=tracks.map(el=>el.fader.value);
      return x>.33 && y>.33 && Math.abs(x*x+y*y-1)<.055;
    },[a,b]);
    const volume=(p,v)=>p.locator('#music').evaluate((m,v)=>{
      m.value=v;m.dispatchEvent(new Event('input'));
    },v);
    const loop=async(p,name)=>{
      await stable(p,name);
      await p.locator('#bgm').evaluate(a=>{a.currentTime=a.duration-.22;});
      await p.waitForFunction(()=>{const a=document.getElementById('bgm');return !a.paused&&!a.seeking&&a.currentTime>.03&&a.currentTime<1;});
    };
    await host.goto('http://127.0.0.1:'+local+'/#desktop='+table.ticket);
    await stable(host,'lobby');
    const first=await host.locator('#bgm').evaluate(a=>a.currentTime);
    let release;
    const pending=new Promise(r=>{release=r;});
    await host.route('**/selection.mp3*',async route=>{await pending;await route.continue();});
    await tap(host,'detail');
    await host.waitForFunction(()=>document.querySelector('audio:not(#bgm)').dataset.tune==='selection');
    await host.waitForTimeout(360);
    await stable(host,'lobby');
    assert.ok(await host.locator('#bgm').evaluate(a=>a.currentTime)>first+.25);
    release();
    await pair(host,'lobby','selection');
    await loop(host,'selection');
    await tap(host,'preview');
    await pair(host,'selection','reading');
    await loop(host,'reading');
    await tap(host,'dismiss');
    await stable(host,'lobby');
    await tap(host,'detail');
    await tap(host,'dismiss');
    await host.waitForTimeout(350);
    await stable(host,'lobby');
    await tap(host,'detail');
    await tap(host,'start');
    await host.waitForSelector('.invite');
    await stable(host,'lobby');
    await tap(host,'dismiss');
    const {id,code}=table.view(true).room;
    await player.goto('http://127.0.0.1:'+port);
    assert.equal(await player.locator('#bgm').getAttribute('src'),null);
    await player.tap('#name');
    await player.fill('#name','小满');
    await player.fill('#code',code);
    await stable(player,'lobby');
    await player.tap('#join button');
    await player.waitForSelector('.opening');
    await player.keyboard.press('Escape');
    await stable(player,'lobby');
    await tap(host,'truth');
    await stable(host,'reading');
    await stable(player,'lobby');
    await tap(host,'dismiss');
    await stable(host,'lobby');
    await tap(player,'dossier');
    await pair(player,'lobby','reading');
    await volume(player,0);
    assert.ok(await player.evaluate(()=>[...document.querySelectorAll('audio')].every(a=>a.paused)));
    await volume(player,34);
    await stable(player,'reading');
    for (const act of [1,2]) {
      table.save(true,null,'advance',{id,act});
      await both();
    }
    await stable(player,'reading');
    await stable(host,'pursuit');
    await tap(player,'dismiss');
    await pair(player,'reading','pursuit');
    await loop(player,'pursuit');
    await player.reload();
    await player.waitForSelector('#log');
    await player.tap('#question');
    await stable(player,'pursuit');
    await tap(player,'dossier');
    await stable(player,'reading');
    table.save(true,null,'reveal',{id});
    await both();
    for(const page of [host,player]){
      await page.waitForSelector('#scene.ending');
      assert.notEqual(await page.locator('#bgm').getAttribute('data-tune'),'credits','印章前不换回顾曲');
    }
    await stable(host,'credits');
    await loop(player,'credits');
    await player.waitForSelector('#scene',{state:'detached'});
    await tap(player,'dismiss');
    await stable(player,'credits');
    const playhead=await player.locator('#bgm').evaluate(a=>a.currentTime);
    await tap(player,'truth');
    await player.waitForTimeout(450);
    assert.ok(await player.locator('#bgm').evaluate((a,old)=>a.dataset.tune==='credits' && a.currentTime>old,playhead));
    await tap(player,'dismiss');
    await tap(host,'dismiss');
    await tap(host,'next');
    await stable(host,'lobby');
    await tap(host,'detail');
    await tap(host,'start');
    await sync(player);
    await stable(player,'lobby');
    assert.equal(await player.inputValue('#music'),'34');
    assert.deepEqual(errors,[]);
    console.log('首屏、慢加载保留原曲、双轨渐变、四首循环、快速关页、静音、主持私读、阅读中换幕和揭晓、刷新恢复与下一局均通过。');
  } finally {
    await browser?.close();
    players.close();
    desktop.close();
  }
}
run().catch(e=>{console.error(e.name,e.message.split('\n')[0].replace(/#desktop=\S+/g,'#…'),e.stack.match(/soup-score.cjs:\d+/g));process.exitCode=1;});
