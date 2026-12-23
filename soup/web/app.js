import { $, app, modal, resetDialog, seats, online, toast } from './ui.js';
import { connect, host, room, task } from './connection.js';
import { hostClick, importFile, library, saveSettings } from './host.js';
import { joinPage, waitingPage, playerClick, playerSubmit } from './player.js';
import { dossier, roster, roomPage, showTruth, update } from './room.js';
import { mark, toggleTab } from './notes.js';
import { scene, catchUp } from './motion.js';
import { chime } from './audio.js';

function render(old) {
  if (!room) return library();
  if (room.waiting) {
    if (old?.id !== room.id) {
      catchUp();
      resetDialog();
      return host ? library() : waitingPage();
    }
    // 只更新名单，保留主持人正在搜索的题目、手册和邀请弹窗。
    if (room.players.some(name=>!old.players.includes(name))) chime('guest');
  } else if (old?.id !== room.id) {
    const entering = $('join') || old;
    resetDialog();
    roomPage();
    if (!host && entering && !room.bookId && !scene(room,'opening')) chime('join');
  } else if ($('log')) update(old);
  if (old?.id === room.id && (room.waiting || $('seats'))) {
    if ($('seats')) $('seats').innerHTML = seats(room,old.players);
    document.querySelectorAll('[data-joined]').forEach(el=>el.textContent=room.players.length);
    document.querySelectorAll('[data-online]').forEach(el=>el.textContent=online(room));
  }
}

document.addEventListener('click',event=>{
  if (event.target.matches('.side')) event.target.classList.remove('expanded');
  const button = event.target.closest('button[data-act]');
  if (!button) return;
  const {act,index,q} = button.dataset;
  if (act==='catchUp') {
    catchUp();
    const log = $('log');
    log.scrollTop = log.scrollHeight;
    return;
  }
  task(()=>{
    switch (act) {
      case 'dismiss': return modal.close();
      case 'dossier': return dossier();
      case 'evidence': return dossier(true);
      case 'roster': return roster();
      case 'truth': return showTruth();
      case 'back': return room?.waiting ? hostClick('resume') : roomPage();
      case 'notes': case 'hints': return toggleTab(button, act);
      case 'mark': return mark(button, Number(q));
      default: return host ? hostClick(act, Number(index), Number(q), button.dataset.seat) : playerClick(act);
    }
  });
});

document.addEventListener('paste',event=>{
  if (!host || !event.target.matches('input[name="address"]')) return;
  const text = event.clipboardData?.getData('text/plain').trim();
  if (!text) return;
  event.preventDefault();
  // 粘贴替换上次的完整地址，手动输入仍用回车或按钮提交。
  if (text.length>255 || /[\r\n]/.test(text)) return toast('请只粘贴一条穿透地址');
  event.target.value = text;
  event.target.form.requestSubmit();
});

document.addEventListener('submit',event=>{
  event.preventDefault();
  task(() => {
    if (!host) return playerSubmit(event.target);
    if (event.target.matches('#settings,#quickInvite')) return saveSettings(event.target);
  });
});

$('file').onchange = () => task(importFile);
connect(render, joinPage).catch(e=>{ app.textContent = e.message; });
