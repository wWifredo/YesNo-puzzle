import { $, app, esc, icon, btn, brand, confirmAction, volumeButton } from './ui.js';
import { soundtrack, chime } from './audio.js';
import { api, action, invite, join, leave, room } from './connection.js';
import { animateQuestion } from './motion.js';

export function joinPage() {
  soundtrack();
  app.innerHTML = `<main class="join wrap">
    <section class="join-art">${brand}${volumeButton}<div class="flash"></div></section>
    <form id="join" class="fields">
      <div class="kicker">PLAYER PASS &nbsp; / &nbsp; 玩家通行证</div>
      <h1>加入推理局<span>！</span></h1>
      <label>你的昵称<input id="name" autocomplete="nickname" required maxlength="16" placeholder="取一个侦探代号" value="${esc(localStorage.getItem('name') || '')}"></label>
      <label>邀请码<input id="code" required autocomplete="off" autocapitalize="characters" maxlength="10" placeholder="输入 10 位邀请码" value="${esc(invite)}"></label>
      <button class="yellow wide">进入房间 ${icon('arrow')}</button>
      <small>请向主持人索取本局邀请链接或邀请码</small>
    </form></main>`;
}

export function questionForm(ended) {
  return ended ? btn('truth','查看汤底','yellow wide') :
      `<form id="ask"><input id="question" maxlength="120" autocomplete="off" required aria-label="提出问题" placeholder="问一个能用是或否回答的问题…"><button class="yellow" aria-label="发送问题">${icon('send')}</button></form>`;
}

export function updateQuestion(pending) {
  const waiting = pending.some(q => q.pc === room.me);
  $('question').disabled = waiting;
  $('question').placeholder = waiting?'等待主持人回答…':'问一个能用是或否回答的问题…';
  $('ask').querySelector('button').disabled = waiting;
}

export async function playerClick(act) {
  switch (act) {
    case 'leave': return confirmAction('leaveNow','离开房间？','本机笔记保留，重新加入时需要邀请信息。');
    case 'leaveNow':
      await api('leave');
      chime('leave','ui');
      return leave();
  }
}

export async function playerSubmit(form) {
  if (form.id === 'join') {
    return join($('code').value.trim().toUpperCase(), $('name').value.trim());
  }
  if (form.id === 'ask') {
    const input = $('question');
    animateQuestion(form);
    await action('ask',{text:input.value});
    input.value = '';
  }
}
