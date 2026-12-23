import { $, toast } from './ui.js';
import { host, room, api } from './connection.js';
import { collect } from './motion.js';
import { chime } from './audio.js';

const noteKey = () => 'note:'+(room.bookId || room.id)+':'+room.me;
let noteTimer;
let tab;

export function bindNotebook() {
  $('note').value = host ? room.note : localStorage.getItem(noteKey()) || '';
  $('note').oninput = saveNote;
  changeTab('hints');
}

function saveNote() {
  if (host) {
    const id = room.id, text = $('note').value, saved = $('saved');
    saved.textContent = '保存中…';
    clearTimeout(noteTimer);
    noteTimer = setTimeout(async()=>{
      try {
        await api('note',{id,text});
        saved.textContent = '已保存到本局存档';
      } catch {
        if (saved.isConnected) chime('error','ui');
        saved.textContent = '未能保存，请复制笔记';
      }
    },250);
    return;
  }
  try {
    localStorage.setItem(noteKey(),$('note').value);
    $('saved').textContent = '已自动保存到本机';
  } catch {
    if ($('saved').textContent!=='无法保存，请先复制笔记') chime('error','ui');
    $('saved').textContent = '无法保存，请先复制笔记';
    return false;
  }
}

export function changeTab(name) {
  tab = name;
  $('pad').hidden = name !== 'notes';
  $('clues').hidden = name !== 'hints';
  for (const id of ['notes','hints']) $(id).setAttribute('aria-pressed',id === name);
}

export function toggleTab(button, name) {
  const side = button.closest('.side');
  side.classList.toggle('expanded',name !== tab || !side.classList.contains('expanded'));
  changeTab(name);
}

export function mark(button, qid) {
  const item = room.questions.find(x=>x.qid===qid);
  const line = `#${qid} ${item.text}　${item.answer || '待回答'}\n`;
  const duplicate = $('note').value.includes(line);
  let saved;
  if (!duplicate) {
    $('note').value += ($('note').value && !$('note').value.endsWith('\n') ? '\n':'') + line;
    saved=saveNote();
  }
  changeTab('notes');
  $('pad').closest('.side').classList.add('expanded');
  collect(button,'notes');
  $('note').scrollTop = $('note').scrollHeight;
  if (saved===false) return toast('已加入笔记，但保存失败，请先复制');
  chime(duplicate?'duplicate':'mark','ui');
  toast(duplicate?'这条问答已在笔记本中':'已摘录至笔记本');
}
