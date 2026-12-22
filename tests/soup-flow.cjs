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
  const { players, desktop, local } = await serve(table,0);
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
    await click(host,'settings');
    await host.fill('#address','https://example.test');
    await host.click('#settings button');
    await click(host,'settings');
    assert.equal(await host.inputValue('#address'),'https://example.test');
    await host.fill('#address','');
    await host.click('#settings button');
    await click(host,'detail');
    await click(host,'start');
    const invite = await host.locator('dialog input').inputValue();
    await click(host,'dismiss');

    async function enter(player, name) {
      await player.goto(invite);
      await player.fill('#name',name);
      await player.click('#join button');
      await player.waitForSelector('#question');
      assert.equal(await player.locator('.secret,[data-act="manual"],[data-act="invite"]').count(),0);
    }
    await enter(phone,'小满');
    await enter(tablet,'小川');
    await phone.fill('#question','十二指的就是岛上的总人数吗？');
    await phone.click('#ask button');
    await host.locator('.reply button').nth(1).click();
    await host.locator('.clue.match [data-act="hint"]').first().click();
    for (const player of [phone,tablet]) await player.waitForSelector('#q1 .hint');
    await tablet.fill('#question','交钥匙的人可以代表其他家人吗？');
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
    await phone.waitForSelector('#evidence:has-text("多出的一扇窗")');
    await click(phone,'dossier');
    await phone.click('[data-act="part"][data-index="1"]');
    await phone.waitForSelector('dialog:has-text("渡船交接单")');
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
    await click(phone,'notes');

    await click(host,'reveal');
    await click(host,'show');
    await phone.waitForSelector('dialog[open] .verdict');
    await click(phone,'dismiss');
    await click(phone,'truth');
    await phone.waitForSelector('dialog[open] .verdict');
    await click(host,'dismiss');
    await click(host,'next');
    await click(host,'back');
    await click(host,'next');
    await host.locator('button.card').nth(1).click();
    await click(host,'start');
    await phone.waitForSelector('.case h2:has-text("请在昨天留言")');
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
    await host.locator('#file').setInputFiles(join(__dirname,'../soup/加餐示例.json'));
    await host.locator('.card:has-text("谢幕前请失明")').click();
    await click(host,'start');
    await host.waitForSelector('.case h2:has-text("谢幕前请失明")');
    assert.deepEqual(errors,[]);
    console.log('联机检查通过。主持、手机、平板同步，笔记隔离与恢复，揭晓、返回、换题、重进、关房和导入均已验证。');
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
