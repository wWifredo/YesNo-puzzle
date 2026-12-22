import { $, app, modal, resetDialog } from './ui.js';
import { connect, host, room, task } from './connection.js';
import { hostClick, importFile, library, saveSettings } from './host.js';
import { joinPage, playerClick, playerSubmit } from './player.js';
import { dossier, roster, roomPage, showTruth, update } from './room.js';
import { mark, toggleTab } from './notes.js';
import { scene, catchUp } from './motion.js';
import { chime } from './audio.js';

function render(old) {
  if (!room) return library();
  if (old?.id !== room.id) {
    const entering = $('join') || old;
    resetDialog();
    roomPage();
    if (!host && entering && !scene(room,'opening')) chime('join');
  } else if ($('log')) update(old);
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
      case 'back': return roomPage();
      case 'notes': case 'hints': return toggleTab(button, act);
      case 'mark': return mark(button, Number(q));
      default: return host ? hostClick(act, Number(index), Number(q)) : playerClick(act);
    }
  });
});

document.addEventListener('submit',event=>{
  event.preventDefault();
  task(() => {
    if (!host) return playerSubmit(event.target);
    if (event.target.id === 'settings') return saveSettings();
  });
});

$('file').onchange = () => task(importFile);
connect(render, joinPage).catch(e=>{ app.textContent = e.message; });
