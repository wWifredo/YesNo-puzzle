const {spawn}=require('node:child_process');
const fs=require('node:fs');
const {join,resolve}=require('node:path');
const {tmpdir}=require('node:os');
const {game}=require('../soup/game');
const {serve}=require('../soup/http');
const {fixture}=require('./soup-fixture.cjs');
const assert=require('node:assert/strict');

async function run(){
  const dir=fs.mkdtempSync(join(tmpdir(),'native-room-'));
  const catalog=[...require('../soup/packs/catalog.json'),fixture(1)];
  const table=game(dir,Date.now,catalog);
  const {players,desktop,local}=await serve(table,0,true);
  try {
    const shots=resolve(process.env.SOUP_SHOTS||'dist/qa/native');
    fs.mkdirSync(shots,{recursive:true});
    const file=join(dir,'review.json');
    const long=fixture(2);
    long.truth='第一次核对，登记的是谁？第二次核对，时间为什么变了。\n\n'.repeat(85)+'文末';
    fs.writeFileSync(file,JSON.stringify([long]));
    const review=join(dir,'Review.exe');
    fs.copyFileSync('dist/native/Review.exe',review);
    for(const song of fs.readdirSync('soup/web/music').filter(n=>n.endsWith('.mp3')))
      fs.copyFileSync(join('soup/web/music',song),join(dir,song));
    assert.equal((await fetch('http://127.0.0.1:'+local+'/')).status,404);
    const child=spawn(review,[String(local)],{
      env:{...process.env,SOUP_SHOTS:shots,SOUP_FIXTURE:file},windowsHide:true,
      timeout:85000,stdio:['pipe','inherit','inherit']
    });
    child.stdin.end(table.ticket+'\n');
    const exit=await new Promise((ok,no)=>{child.on('error',no);child.on('exit',ok)});
    assert.equal(exit,0);
    assert.equal(game(dir,Date.now,catalog).view(true).room.revealed,true);
  } finally {players.close();desktop.close();}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
