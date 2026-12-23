import { theme, chapter, emblem } from './themes.js';
import { soundtrack, updateScore, beginEnding, sealEnding } from './audio.js';
import { $, app, esc, paperText, icon, btn, art, crest, header, dialog, toast, answers, answerMark, seats, online } from './ui.js';
import { readBook } from './reader.js';
import { host, room } from './connection.js';
import { hostHints } from './host.js';
import { questionForm, updateQuestion } from './player.js';
import { bindNotebook } from './notes.js';
import { canAnimate, collect, scene, newChapter, catchUp, playUpdates } from './motion.js';

export function dossier(latest=false) {
  const sections = [{tab:'汤面', title:room.title, text:room.surface}];
  room.pages?.forEach((c,i)=>sections.push({tab:'第'+(i+1)+'幕',title:c.title,text:c.page}));
  readBook('案件卷宗',sections,{start:latest?sections.length-1:0,finish:'继续推理'});
}

export function roster() {
  dialog('本局侦探',`<section class="copy roster"><b>在线 <span data-online>${online(room)}</span> · 入席 <span data-joined>${room.players.length}</span> 人</b>
    <div id="seats" aria-live="polite">${seats(room)}</div></section>`);
}

function resultLabel() {
  if (!room.result) return '已揭晓';
  return room.result.score == null ? '未解开' : Number(room.result.score.toFixed(2))+' 分';
}

export function showTruth(first=false) {
  const result = room.result ? `<div class="team-score"><strong>${resultLabel()}</strong>全队 ${room.questions.length} 问 · 基准 ${room.result.scoreBase} 问</div>` : '';
  const banner = `<div class="strip verdict${first?' finale':''}">${art(room)}${result}<b>真相大白</b></div>`;
  readBook(room.revealed?'汤底揭晓':'汤底 · 仅主持人',[{title:room.title,text:room.truth}],{banner,finish:'回顾问答',kind:room.revealed?'verdict-book':''});
}

const fitSurface = new ResizeObserver(([{target}]) => {
  const text = target.querySelector('.surface');
  const area = target.clientHeight - parseFloat(getComputedStyle(target).paddingBlockStart)*2;
  const rows = [...target.children].filter(el=>el!==text && el.offsetHeight);
  const gap = parseFloat(getComputedStyle(target).rowGap);
  const available = area - rows.reduce((sum,el)=>sum+el.offsetHeight+gap,0);
  const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
  text.style.setProperty('--lines',Math.max(1,Math.floor(available/lineHeight)));
  text.style.setProperty('--rows',Math.max(1,Math.round(text.clientHeight/lineHeight)));
});

export function roomPage() {
  catchUp();
  soundtrack(room);
  const controls = host ? btn('invite', icon('people')+'邀请玩家','yellow small') + btn('pause','全员回等候室','light small') + btn('close','解散房间','plain danger') :
    `<span class="player-name">${esc(room.me)}</span>`+btn('leave','离开','plain');
  app.innerHTML = header(host, controls) + `<main class="wrap table" data-theme="${theme(room)}">
    <section class="case panel">
      <div class="case-art">${art(room)}<span class="ribbon">汤面 · ${esc(room.tag)}</span></div>
      <div class="case-copy">
        <div class="case-title"><h2>${esc(room.title)}</h2>
          ${btn('dossier',icon('book')+'看卷宗','small yellow')}</div>
        <p class="surface">${paperText(room.surface)}</p>
        <div id="act"><span id="evidence"></span>
          ${host?btn('manual','主持手册','small light'):''}<span id="truth"></span></div>
      </div>
    </section>
    <section class="chat panel">
      <div class="chat-head"><h2>${emblem(room) || icon('chat')}推理现场</h2><small id="stats"></small>
        ${btn('roster',icon('people')+'<span id="count"></span>','plain small','aria-label="本局侦探"')}</div>
      ${host?'':`<div id="reel" hidden>
        <div id="frame" aria-hidden="true"></div>
        ${btn('catchUp',icon('arrow')+'追上进度 <b id="reelCount"></b>','small')}
      </div>`}
      <div id="log" role="log" aria-live="polite"></div>
      <div id="bottom"></div>
    </section>
    <aside class="side panel"><div class="tabs">${btn('hints',icon('bulb')+'线索 <b id="num"></b>','plain','id="hints"')}${btn('notes',icon('book')+'笔记本','plain','id="notes"')}</div>
      <div id="clues"></div>
      <div id="pad" hidden><label>私人笔记 · 仅保存在此设备<textarea id="note" placeholder="记录推理，或点问题旁的星号摘录问答…" maxlength="12000"></textarea></label>
        <div id="saved"></div></div>
    </aside></main>`;
  fitSurface.disconnect();
  fitSurface.observe(document.querySelector('.case-copy'));
  bindNotebook();
  update();
}

export function update(old) {
  const qs = room.questions, pending = qs.filter(q => !q.answer);
  const ended = room.revealed;
  const revealing = ended && old && !old.revealed;
  if (old && !revealing) updateScore(room);
  if (room.pages && (!old || old.pages.length !== room.pages.length)) {
    const c = room.pages.at(-1);
    document.querySelector('.case-art .art').dataset.chapter = chapter(room);
    $('evidence').innerHTML = btn('evidence',emblem(room)+'<span>第 '+room.pages.length+' 幕 · '+esc(c.title)+'</span>'+icon('arrow'),'small');
    if (old && !ended) {
      if (host) toast('新材料已公开 · '+c.title+'，点「看卷宗」阅读');
      else if (canAnimate()) newChapter(room);
      else toast('新材料已公开 · '+c.title);
    }
  }
  if (old && old.players.length!==room.players.length && canAnimate()) {
    $('count').parentElement.animate([{transform:'rotate(-8deg) scale(1.2)',background:'#ffcb26'}, {transform:'none'}],{duration:680});
  }
  $('count').textContent = online(room)+' 人在线';
  $('stats').textContent = (room.phase ? room.phase+'轮 · ' : '')+qs.length+' 问 · '+(ended ? resultLabel() : pending.length+' 待答');
  if (!old || ended !== old.revealed) {
    $('truth').innerHTML = host ? btn('truth','看汤底','small light secret') : '';
    if (host) $('bottom').innerHTML = ended ? btn('next','选下一碗汤'+icon('arrow'),'yellow') :
      `<small>回答后，可在右侧发放线索</small>${btn('reveal','揭晓汤底','dark small')}`;
    else $('bottom').innerHTML = questionForm(ended);
  }
  if (!host && !ended) updateQuestion(pending);
  const newHints = updateLog(old);
  playUpdates(room,old,host);
  if (revealing) {
    showTruth(true);
    beginEnding();
    if (!scene(room,'ending')) sealEnding();
  }
  if (!old || old.pages?.length !== room.pages?.length || old.cleared?.length !== room.cleared?.length ||
      old.sent.length !== room.sent.length || old.questions.length !== qs.length ||
      old.revealed !== ended || old.questions.some((q,i)=>q.answer!==qs[i].answer)) updateHints(!old);
  if (old && old.sent.length < room.sent.length) {
    const last = room.sent.at(-1);
    if (!host && newHints.length) collect($('q'+last.qid).querySelector('.hint:last-child svg'),'hints');
    if (!newHints.length) toast('新线索！关联问题 #'+last.qid);
  }
}

const answerHelp = ['符合事实','与事实不符','不影响推理'];
function updateLog(old) {
  const qs = room.questions, ended = room.revealed;
  const log = $('log');
  const nearEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 85;
  const fresh = old && !ended && canAnimate();
  const newHints = fresh ? room.sent.slice(old.sent.length) : [];
  if (!qs.length && (!old || old.revealed !== ended)) {
    const help = host ? btn('invite','邀请朋友加入','light small') :
      '<small>主持人会回答「是」「否」或「无关」。<br>「无关」表示这条信息不影响推理。</small>';
    log.innerHTML = `<div class="empty"><div class="detective">${crest}</div>
      <b>${ended?'本局已揭晓':host?'等候侦探们提问…':'从第一个问题开始吧！'}</b>${ended?'':help}</div>`;
  }
  if (qs.length) {
    log.querySelector('.empty')?.remove();
    for (const q of qs) {
      const sent = room.sent.filter(c=>c.qid===q.qid);
      let el = $('q'+q.qid);
      const key = [q.answer,sent.length,ended,q.departed].join('-');
      if (el?.dataset.key === key) continue;
      if (!el) {
        el = document.createElement('article');
        el.id = 'q'+q.qid;
        if (fresh) {
          el.className = room.me===q.pc ? 'mine' : 'incoming';
          el.style.animationDelay = Math.min(6,q.qid-old.questions.length-1)*65+'ms';
        }
        log.append(el);
      }
      el.dataset.key = key;
      const reaction = fresh && q.answer && !old.questions[q.qid-1]?.answer;
      const type = answers.indexOf(q.answer);
      const attr = `data-q="${q.qid}"`;
      el.innerHTML = `<div class="who">#${q.qid}　${esc(q.pc)}${q.order?' · 第 '+q.order+' 答':''}${q.departed?' · 已离席':q.pc===room.me?' · 我':''}
        ${btn('mark',icon('star'),'plain mark',attr+' aria-label="摘录到笔记本"')}</div>
        <div class="bubble">${esc(q.text)}</div>
        ${q.answer ? `<div class="response r${type}${reaction?' react':''}">${host&&!ended?btn('forQ','关联线索','plain small',attr):''}
          <strong class="ans a${type}"><span class="medal">${answerMark(type)}</span>${q.answer}</strong>${reaction?emblem(room):''}</div>` :
          host&&!ended ? `<div class="reply">${answers.map((a,i)=>btn('answer',a+'<small>'+answerHelp[i]+'</small>','a'+i,attr+` data-index="${i}"`)).join('')}</div>` :
          ended ? '<small>未回答</small>' : '<small class="pending">等待回答<i></i><i></i><i></i></small>'}
        ${sent.map(c=>`<div class="hint${c.important?' important':''}${newHints.includes(c)?' found':''}">${c.important?'<b>'+icon('bolt')+'关键线索</b>':icon('bulb')} ${esc(c.text)}${newHints.includes(c)?emblem(room):''}</div>`).join('')}`;
    }
    if (nearEnd || !old || (qs.length > old.questions.length && qs.at(-1).pc === room.me)) log.scrollTop = log.scrollHeight;
  }
  return newHints;
}

function updateHints(reset) {
  $('num').textContent = room.sent.length;
  if (host && !room.revealed) return hostHints(reset);
  $('clues').innerHTML = room.sent.map(c=>`<section class="clue match${c.important?' important':''}"><b>${c.important?icon('bolt')+'关键线索 · ':''}问题 #${c.qid}</b><p>${esc(room.questions.find(q=>q.qid===c.qid).text)}</p><strong>${esc(c.text)}</strong></section>`).join('') ||
      `<div class="empty">${icon('bulb')}主持人发出的线索会出现在这里</div>`;
}
