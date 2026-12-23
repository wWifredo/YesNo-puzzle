// 本机 Chrome 运行三个独立会话。通过界面操作，让玩家按真实轮询节奏收取更新。
const { chromium } = require('playwright-core');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { game } = require('../soup/game');
const { serve } = require('../soup/http');

const click = (page, act) => page.locator('[data-act="'+act+'"]').first().click();

async function run() {
  const table = game(mkdtempSync(join(tmpdir(),'soup-flow-')));
  require('./soup-fixture.cjs').seed(table);
  const { players, desktop, local, port } = await serve(table,0);
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    const errors = [];
    async function open(width, height) {
      const page = await browser.newPage({viewport:{width,height}, isMobile:width<1000, hasTouch:width<1000});
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => errors.push(error.name));
      return page;
    }
    const host = await open(1366,860), phone = await open(390,844), tablet = await open(820,1180);
    await host.goto('http://127.0.0.1:'+local+'/#desktop='+table.ticket);
    const paste = (selector,text) => host.locator(selector).evaluate((input,value)=>{
      const data = new DataTransfer();
      data.setData('text/plain',value);
      input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    },text);
    await paste('#tunnel','relay.test:99999');
    await host.waitForSelector('#toast:not(:empty)');
    assert.equal(table.view(true).room,null);
    await paste('#tunnel','relay.test:57851');
    await host.waitForSelector('dialog[open] .invite');
    const code = table.view(true).room.code;
    assert.equal(await host.inputValue('dialog input'),'https://relay.test:57851/#'+code);
    assert.equal(await host.textContent('.invite .code'),code);
    assert.ok((await host.textContent('.invite small')).includes('127.0.0.1:'+port));
    await host.waitForFunction(()=>document.querySelector('.invite img')?.naturalWidth>0);
    await host.click('.invite [data-act=settings]');
    assert.equal(await host.inputValue('#address'),'https://relay.test:57851');
    await paste('#address','127.0.0.1:'+port);
    await host.waitForSelector('dialog[open] .invite');
    const invite = await host.inputValue('dialog input');
    assert.equal(invite,'http://127.0.0.1:'+port+'/#'+code);

    async function enter(player, name, ready='#question') {
      await player.goto(invite);
      assert.equal(await player.locator('#code').inputValue(),code);
      await player.fill('#name',name);
      await player.click('#join button');
      await player.waitForSelector(ready);
      assert.equal(await player.locator('.secret,[data-act="manual"],[data-act="invite"]').count(),0);
    }
    await enter(phone,'小满','#seats');
    await host.waitForSelector('.invite [data-joined]:has-text("1")');
    await click(host,'dismiss');
    await host.fill('#search','校对稿1');
    await enter(tablet,'小川','#seats');
    await phone.waitForSelector('#seats:has-text("小川")');
    await host.waitForSelector('#seats:has-text("小川")');
    assert.equal(await host.inputValue('#search'),'校对稿1');
    await phone.reload();
    await phone.waitForSelector('#seats:has-text("小满")');
    assert.equal(await phone.locator('#question,.case').count(),0);
    await host.reload();
    await host.waitForSelector('#seats:has-text("小满")');
    await click(host,'detail');
    await click(host,'start');
    for(const p of [phone,tablet]) await p.waitForSelector('#question');
    assert.equal(table.view(true).room.code,code);
    await phone.fill('#question','邮戳能证明总人数吗？');
    await phone.click('#ask button');
    await host.locator('.reply button').nth(1).click();
    await host.locator('.clue.match [data-act="hint"]').first().click();
    for (const player of [phone,tablet]) await player.waitForSelector('#q1 .hint');
    await tablet.fill('#question','登记人能证明吗？');
    await tablet.click('#ask button');
    await host.locator('.reply button').first().click();
    await phone.waitForSelector('#q2 .ans');
    await click(host,'forQ');
    assert.equal(await host.getAttribute('#related','value'),'1');
    await click(host,'choose');
    await host.click('[data-act="chooseQ"][data-q="2"]');
    assert.equal(await host.getAttribute('#related','value'),'2');
    await click(host,'point');
    await host.waitForSelector('.point[aria-pressed="true"]');
    await click(host,'manual');
    await host.waitForSelector('dialog .manual');
    await click(host,'dismiss');
    await click(host,'advance');
    await click(host,'publish');
    await phone.waitForSelector('#evidence:has-text("材料 2")');
    await click(phone,'dossier');
    await phone.click('[data-act="part"][data-index="1"]');
    await phone.waitForSelector('dialog:has-text("第 1 份公开记录")');
    await click(phone,'dismiss');

    await click(host,'notes');
    await host.fill('#note','主持人记录');
    await host.waitForSelector('#saved:has-text("已保存")');
    await host.reload();
    await click(host,'notes');
    assert.equal(await host.inputValue('#note'),'主持人记录');
    await click(phone,'mark');
    assert.match(await phone.inputValue('#note'),/总人数/);
    await phone.fill('#note','玩家记录');
    await click(phone,'notes');
    await phone.waitForSelector('#note',{state:'hidden'});
    await phone.reload();
    await click(phone,'notes');
    assert.equal(await phone.inputValue('#note'),'玩家记录');
    assert.equal(await tablet.inputValue('#note'),'');
    await phone.locator('#note').selectText();
    assert.equal(await phone.locator('#note').evaluate(e=>e.selectionEnd-e.selectionStart),4);
    await click(phone,'notes');

    const title=await host.locator('.case h2').boundingBox();
    await host.mouse.move(title.x+5,title.y+10);
    await host.mouse.down();
    await host.mouse.move(title.x+285,title.y+220,{steps:12});
    await host.mouse.up();
    assert.equal(await host.evaluate(()=>getSelection().toString()),'');
    await click(phone,'roster');
    await phone.waitForSelector('.roster .seat:has-text("在线")');
    assert.equal(await phone.locator('[data-act=kick]').count(),0);
    await click(host,'pause');
    await click(host,'pauseNow');
    for (const p of [phone,tablet]) {
      await p.waitForSelector('.waiting #seats');
      assert.equal(await p.locator('#scene,dialog[open],#question').count(),0);
    }
    await host.reload();
    await host.waitForSelector('.resume');
    await host.locator('button.card').nth(1).click();
    await click(host,'start');
    await host.waitForSelector('[data-act=replace]');
    await click(host,'dismiss');
    await click(host,'back');
    for(const p of [phone,tablet]) await p.waitForSelector('#q1 .hint');
    assert.equal(await phone.inputValue('#note'),'玩家记录');
    assert.equal(await host.inputValue('#note'),'主持人记录');
    assert.equal(table.view(true).room.code,code);
    await click(host,'roster');
    await host.locator('.seat:has-text("小川") button').click();
    await click(host,'kickNow');
    await tablet.waitForSelector('#join');
    await enter(tablet,'小川');
    await host.waitForSelector('#count:has-text("2 人在线")');
    await click(host,'reveal');
    await click(host,'show');
    await phone.waitForSelector('dialog[open] .verdict');
    assert.equal(await phone.textContent('.team-score strong'),table.view(true).room.result.score+' 分');
    await click(phone,'dismiss');
    await click(phone,'truth');
    await phone.waitForSelector('dialog[open] .verdict');
    assert.equal(await phone.textContent('.team-score strong'),await host.textContent('.team-score strong'));
    await click(host,'dismiss');
    await click(host,'next');
    await click(host,'back');
    await click(host,'next');
    await host.locator('button.card').nth(1).click();
    await click(host,'start');
    await phone.waitForSelector('.case h2:has-text("校对稿2")');
    assert.equal(await phone.inputValue('#note'),'');
    assert.equal(await phone.locator('dialog[open],.secret,#q1').count(),0);
    await click(phone,'leave');
    await click(phone,'leaveNow');
    await phone.waitForSelector('#join');
    await enter(phone,'小满');
    await click(host,'close');
    await click(host,'endNow');
    for (const player of [phone,tablet]) await player.waitForSelector('#join');
    await click(host,'import');
    await host.locator('#file').setInputFiles({name:'pack.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(require('./soup-fixture.cjs').fixture(5)))});
    await host.locator('.card:has-text("校对稿5")').click();
    await click(host,'start');
    await host.waitForSelector('.case h2:has-text("校对稿5")');
    assert.deepEqual(errors,[]);
    console.log('粘贴开房、邀请链接与二维码、等候室名单与刷新、全员开场、问答、笔记、揭晓、换题、重进、关房和导入通过。');
  } finally {
    await browser?.close();
    players.close();
    desktop.close();
  }
}
run().catch(error=>{
  console.error(error.name, error.message.split('\n')[0].replace(/#desktop=\S+/g,'#…'), error.stack.match(/soup-flow.cjs:\d+/g));
  process.exitCode = 1;
});
