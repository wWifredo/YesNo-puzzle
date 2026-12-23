import { theme, chapter as actNumber, emblem } from './themes.js';
import { chime, playCue, stopCue, stopSignal, sealEnding, finishEnding } from './audio.js';
import { $, app, modal, art, esc, icon, crest, toast, answers, answerMark } from './ui.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const canAnimate = () => !reducedMotion.matches && !document.hidden;

const still = '<div class="still"></div>';
function titleCard(room, opening, act, drawn) {
  const chapter = room.pages?.at(-1);
  const label = chapter ? '第 '+room.pages.length+' 幕' : '案件开启';
  return `<div class="splash">
    <div class="shot">${art(room)}${drawn && !opening ? still : ''}<div class="ink-rays"></div></div>
    ${drawn?'':`<div class="cameo">${crest}<b>${['!?','!','…','!!'][act-1]}</b></div>`}
    <div class="splash-copy"><span>${icon('bolt')}${label}</span>
      <strong>${esc(opening ? room.title : chapter.title)}</strong>
      <small>${esc(opening ? chapter?.title || room.tag : chapter.page)}</small>
    </div></div>`;
}

function closeUp(room, kind, drawn) {
  const clue = kind==='critical';
  const words = {opening:'推理开始', critical:'关键线索', ending:'真相大白'}[kind];
  const backdrop = kind==='ending' ? (drawn ? '' : '<div class="last-page"><i></i><i></i><i></i></div>') :
    clue ? '<div class="burst-rays"></div>' : '';
  return `${backdrop}<div class="${drawn && kind==='ending'?'last-shot':'rush-cut'}">
    ${drawn ? still : `<div class="speed"></div><div class="gaze">${crest}<i></i></div>`}
    <div class="impact-word">${[...words].map(c=>'<b>'+c+'</b>').join('')}<i>!</i></div>
    <div class="cut-tag">${emblem(room)||icon('search')}${clue?'问题 #'+room.qid:esc(room.title)}</div>
    </div>${clue?`<div class="slip"><strong>${esc(room.text)}</strong></div>`:''}
    ${kind==='ending'?'<div class="case-seal">结案</div>':''}`;
}

window.addEventListener('resize',()=>{
  // 转屏会让隐藏过的正文或插画重建动画，沿用开场的起点。
  const start = document.querySelector('#scene.opening')?.getAnimations()[0]?.startTime;
  if (start != null) {
    for (const animation of document.querySelector('.case').getAnimations({subtree:true})) {
      if (animation.startTime == null) animation.startTime = start;
    }
  }
});

export function scene(room, kind) {
  if (!canAnimate()) return false;
  const ending = kind==='ending';
  const side = document.querySelector('.side.expanded');
  if (!ending && (modal.open || room.revealed || document.activeElement.matches('input,textarea') ||
      (side && getComputedStyle(side).position==='fixed'))) return false;
  $('scene')?.remove();
  const el = document.createElement('div');
  el.id = 'scene';
  el.className = kind;
  const act = (actNumber(room)-1)%4+1;
  el.dataset.act = act;
  el.dataset.theme = theme(room);
  const drawn = el.dataset.theme!=='paper';
  el.setAttribute('aria-hidden','true');
  const content = `<div class="backprint"></div><div class="rip"></div>` +
    (kind==='opening'||kind==='chapter' ? titleCard(room,kind==='opening',act,drawn) : '') +
    (kind==='chapter' ? '' : closeUp(room,kind,drawn));
  el.innerHTML = kind==='opening'
    ? `<div class="turn-sheet"><div class="turn-face">${content}</div>
        <div class="fold-back">${emblem(room)||icon('search')}</div></div>
      <div class="crease"></div>`
    : content;
  (ending ? modal : app).append(el);
  if (kind==='opening') {
    document.querySelector('.table').classList.add('introduced');
    chime('open');
  }
  el.addEventListener('animationstart',e=>{
    if (e.animationName==='strikeType' && el.isConnected && kind!=='critical') chime('strike');
    if (e.animationName==='sealCase' && el.isConnected) sealEnding();
  });
  el.addEventListener('animationend',e=>{ if (e.target===el && el.isConnected) {
    if (ending) { sealEnding(); el.remove(); }
    else skipScene();
  } });
  return true;
}
function skipScene() {
  if ($('scene')) { finishEnding(true); stopCue(); stopSignal(); }
  $('scene')?.remove();
  if (!playing && queue.length) nextFrame();
}
// 等点击目标确定再收镜，触屏按下时就移除遮罩会误点下面的按钮。
document.addEventListener('click',skipScene,true);
document.addEventListener('wheel',skipScene,{passive:true});
document.addEventListener('keydown',e=>{
  if ($('scene')?.classList.contains('ending') && e.key==='Escape') e.preventDefault();
  skipScene();
});
document.addEventListener('focusin',e=>{ if (e.target.matches('input,textarea')) skipScene(); });

export function newChapter(room) {
  if ($('scene')) {
    const {title,cover,pages} = room;
    queue.push({kind:'chapter',title,cover,pages,important:true});
  } else {
    chime('chapter');
    if (!scene(room,'chapter')) toast('新材料已公开 · '+room.pages.at(-1).title);
  }
}

export function collect(from, tabId) {
  if (!canAnimate() || modal.open || !from?.animate) return;
  const target = $(tabId), to = target.getBoundingClientRect();
  const hit = () => target.animate([
    {transform:'scale(1)'},{transform:'scale(1.08)',background:'#ffe36e'},{transform:'scale(1)'}
  ],{duration:320});
  const box = from.getBoundingClientRect(), log = $('log').getBoundingClientRect();
  if (box.bottom < log.top || box.top > log.bottom) return hit();
  const x = box.x + box.width/2, y = box.y + box.height/2;
  const dx = to.x + to.width/2 - x, dy = to.y + to.height/2 - y;
  const chip = document.createElement('span');
  chip.className = 'collect';
  chip.innerHTML = icon(tabId === 'notes' ? 'star' : 'bulb');
  app.append(chip);
  const flight = chip.animate([
    {transform:`translate(${x}px,${y}px) scale(.5) rotate(-35deg)`},
    {transform:`translate(${x+dx*.38+30}px,${Math.max(24,y+dy*.38-68)}px) scale(1.2) rotate(12deg)`,offset:.38},
    {transform:`translate(${x+dx}px,${y+dy}px) scale(.4) rotate(35deg)`}
  ],{duration:590,easing:'cubic-bezier(.24,.55,.42,1)'});
  flight.onfinish = () => {
    chip.remove();
    if (target.isConnected && canAnimate()) hit();
  };
}

export function animateQuestion(form) {
  if (canAnimate()) form.querySelector('svg').animate?.([
    {transform:'translateX(-4px)'},{transform:'translate(14px,-9px) rotate(-25deg)',opacity:0}
  ],{duration:320,easing:'ease-in'});
}

// 动画只消费公开事件。问答记录和提问权限始终使用最新房间状态。
let timer, playing;
const queue = [];
export function catchUp() {
  finishEnding(true);
  stopCue();
  stopSignal();
  $('scene')?.remove();
  finishReel();
}

function finishReel() {
  clearTimeout(timer);
  playing = null;
  queue.length = 0;
  if ($('reel')) {
    $('reel').hidden = true;
    $('frame').replaceChildren();
  }
}

function nextFrame() {
  const reel = $('reel');
  if (!reel || !canAnimate() || !queue.length) return finishReel();
  if ($('scene')) {
    playing = null;
    reel.hidden = true;
    return;
  }
  // 关键线索接在当前画格后，避免几十个入场通知把它压到一局结束。
  const priority = queue.findIndex(item=>item.important);
  const item = priority>0 ? queue.splice(priority,1)[0] : queue.shift();
  // 排队期间不抢先报答案。演出条与问答记录共用一次提示。
  if (item.sound) chime(item.sound);
  if (item.sound==='critical') playCue('critical');
  if (item.kind==='chapter' || (item.important && scene(item,'critical'))) {
    playing = null;
    reel.hidden = true;
    $('frame').replaceChildren();
    if (item.kind==='chapter') newChapter(item);
    if (!$('scene')) nextFrame();
    return;
  }
  playing = item;
  const {kind,label,text,mark,important} = playing;
  const log = $('log'), pinned = log.scrollHeight-log.scrollTop-log.clientHeight<85;
  reel.hidden = false;
  $('frame').innerHTML = `<div class="cutin ${kind}${important?' decisive':''}">
    <div class="actor">${mark}</div>
    <div class="line"><b>${esc(label)}</b><strong>${esc(text)}</strong></div>
    <div class="tempo"></div></div>`;
  $('reelCount').textContent = queue.length+1;
  if (pinned) log.scrollTop = log.scrollHeight;
  timer = setTimeout(nextFrame,important?3900:kind==='evidence'?3100:2450);
}

const judgments = ['yes','no','aside'];

export function playUpdates(room, old, host) {
  if (room.revealed && old?.revealed) return;
  if (!old || room.revealed) return catchUp();
  const sent=room.sent.slice(old.sent.length);
  const asked=room.questions.slice(old.questions.length);
  if (asked.some(q=>q.pc===room.me)) chime('send','ui');
  // 主持端和减少动态效果的玩家不走演出队列，一批消息只报最高优先级。
  if (host || !canAnimate()) {
    const reply=room.questions.findLast(q=>q.answer && !old.questions[q.qid-1]?.answer);
    if (sent.some(c=>c.important)) { chime('critical'); playCue('critical'); }
    else if (sent.length) chime('clue');
    else if (old.pages?.length!==room.pages?.length) chime('chapter');
    else if (reply) chime(judgments[answers.indexOf(reply.answer)]);
    else if (asked.some(q=>q.pc!==room.me)) chime('question');
    else if (room.players.some(name=>!old.players.includes(name))) chime('guest');
    return;
  }
  for (const name of room.players) if (!old.players.includes(name)) {
    queue.push({kind:'guest',sound:'guest',label:'侦探入场',text:name,mark:icon('people')+'<i>★</i>'});
  }
  // 交替问答可能在同一次同步里按题号倒序答复。
  const batch = room.questions.filter(q=>!old.questions[q.qid-1] || (q.answer && !old.questions[q.qid-1].answer));
  if (batch.some(q=>q.order)) batch.sort((a,b)=>(a.order||Infinity)-(b.order||Infinity));
  for (const q of batch) {
    const prior = old.questions[q.qid-1];
    const label = '#'+q.qid+' · '+q.pc;
    if (!prior) queue.push({kind:'asking',sound:q.pc===room.me?null:'question',label,text:q.text,mark:icon('chat')+'<i>?</i>'});
    if (q.answer && !prior?.answer) {
      const type = answers.indexOf(q.answer);
      queue.push({kind:'reply'+type,sound:judgments[type],label:label+'　'+q.text,text:q.answer,mark:answerMark(type)});
    }
  }
  for (const clue of sent) {
    queue.push({kind:'evidence',sound:clue.important?'critical':'clue',title:room.title,qid:clue.qid,important:clue.important,
      label:(clue.important?'关键线索':'新线索')+' · #'+clue.qid,text:clue.text,mark:icon('bulb')+'<i>!</i>'});
  }
  if (!playing && queue.length) nextFrame();
  else if (playing) $('reelCount').textContent = queue.length+1;
}

reducedMotion.addEventListener('change',()=>{ if (reducedMotion.matches) catchUp(); });
document.addEventListener('visibilitychange',()=>{ if (document.hidden) catchUp(); });
