import { theme, chapter } from './themes.js';
const $ = id => document.getElementById(id);
const app = $('app'), modal = $('dialog');
const esc = value => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export const paperText = value => esc(value).replace(/^【红】.*$/gm,line=>'<strong class="red-rule">'+line+'</strong>');
const paths = {
  volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  check:'M4 13l5 5L21 5',aside:'M3 7h8q4 0 4 4v5h6m-4-4 4 4-4 4',
  plus:'M12 4v16M4 12h16', x:'M5 5l14 14M19 5L5 19', max:'M4 4h16v16H4z',
  dice:'M5 3h14l2 2v14l-2 2H5l-2-2V5z M8 8h.2M16 16h.2M12 12h.2M8 16h.2M16 8h.2',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
  book:'M4 4h14a2 2 0 0 1 2 2v15H5a2 2 0 0 1-2-2V5zM3 17h17M8 4v13M12 9h4',
  stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  link:'M9 15l6-6M9 6l2-2a6 6 0 0 1 8 8l-2 2M15 18l-2 2a6 6 0 0 1-8-8l2-2',
  arrow:'M3 12h17m-7-7 7 7-7 7',send:'M3 3l19 9L3 21l3-9zM6 12h15',
  people:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 21v-2a7 6 0 0 1 14 0v2M17 5a4 4 0 0 1 0 7M19 15q3 1 3 6',
  bulb:'M9 18c0-4-5-5-4-10a7 7 0 0 1 14 0c1 5-4 6-4 10zM10 22h4M12 17v-5l3-3m-3 3L9 9',
  star:'M12 2l3 7 7 .5-5.5 5L18 22l-6-4-6 4 1.5-7.5-5.5-5L9 9z',
  chat:'M4 3h16q2 0 2 3v10q0 2-2 2H9l-6 4V6q0-3 1-3zM8 10h.1M12 10h.1M16 10h.1',
  copy:'M9 9h12v12H9zM4 15H3V3h12v1', back:'M20 12H4l7 7m-7-7 7-7',
  bolt:'M14 2L4 14h7l-1 8 10-13h-7z', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2'
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
export const answers = ['是','否','无关'];
export function answerMark(type) {
  const strokes = [
    '<path pathLength="1" d="M3 13l6 6L22 4"/>',
    '<path pathLength="1" d="M4 4l16 16"/><path pathLength="1" d="M20 4L4 20"/>',
    '<path class="drift" d="M6 7C6 0 18 0 18 7c0 5-6 4-6 9m0 5h.01"/><circle cx="4" cy="14" r="2.3"/><circle cx="12" cy="14" r="2.3"/><circle cx="20" cy="14" r="2.3"/>'
  ];
  return `<svg class="answer-mark" viewBox="0 0 24 24" aria-hidden="true">${strokes[type]}</svg>`;
}
const btn = (action,label,cls='',attrs='') => `<button type="button" class="${cls}" data-act="${action}" ${attrs}>${label}</button>`;
const crest = `<svg class="crest" viewBox="0 0 60 60" aria-hidden="true">
  <path stroke-width="12" d="M36 36L52 52"/><path d="M38 38L52 52" stroke="#ffcb26" stroke-width="5"/>
  <circle cx="24" cy="24" r="21" fill="#ffcb26" stroke-width="3"/>
  <circle cx="24" cy="24" r="16" fill="#132442"/>
  <g fill="#fff8df" stroke="none"><circle cx="24" cy="14" r="4.6"/><circle cx="14" cy="24" r="4.6"/>
  <circle cx="34" cy="24" r="4.6"/><circle cx="24" cy="34" r="4.6"/></g>
  <path fill="#ffcb26" stroke="none" d="m24 18 1 5 5 1-5 1-1 5-1-5-5-1 5-1z"/>
  <path fill="#fff" stroke-width="1.4" d="M44 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"/></svg>`;
export const volumeButton = `<button type="button" class="volume plain" aria-label="音量" aria-expanded="false" aria-controls="mixer">${icon('volume')}</button>`;
const art = p => `<div class="art cover${p.cover}" data-theme="${theme(p)}" data-chapter="${chapter(p)}" aria-hidden="true"><i></i><i></i></div>`;
const brand = `<div class="brand">${crest}<div>疑案放映社<small>YES / NO PUZZLE</small></div></div>`;

export const online = room => room.presence.filter(s=>s==='在线').length;

export function seats({players,me,presence,seatIds}, previous=[]) {
  return players.map((name,i)=>`<span class="seat${name===me?' mine':''}${previous.includes(name)?'':' new'}">
    <b>${esc(name)}${name===me?' · 我':''}</b><small data-status="${presence[i]}">${presence[i]}</small>
    ${seatIds?btn('kick','移出','plain danger small',`data-seat="${seatIds[i]}" aria-label="移出 ${esc(name)}"`):''}</span>`).join('')
    || '<small>还没有玩家入席，把邀请发给朋友吧。</small>';
}

let toastTimer;
function toast(text) {
  if (modal.open) modal.append($('toast'));
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').textContent = '',3000);
}
let releaseDialog;
export function resetDialog() {
  modal.close();
  document.body.append($('toast'));
  modal.replaceChildren();
}

function dialog(title,body,cleanup) {
  releaseDialog?.();
  releaseDialog = cleanup;
  $('scene')?.remove();
  document.body.append($('toast'));
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${btn('dismiss',icon('x'),'plain','aria-label="关闭"')}${volumeButton}</div><div class="dialog-body">${body}</div>`;
  if (!modal.open) modal.showModal();
  modal.setAttribute('aria-labelledby','dialog-title');
  modal.querySelector('.dialog-head button').focus({preventScroll:true});
}
modal.addEventListener('close',()=>{
  if (modal.open) return;
  releaseDialog?.();
  releaseDialog = null;
  document.body.append($('toast'));
});

document.addEventListener('invalid', event => {
  event.preventDefault();
  const input = event.target;
  if (input.form?.querySelector(':invalid') !== input) return;
  input.focus();
  toast(input.placeholder || '请补全内容');
}, true);

function header(host, actions='') {
  return `<header><div class="wrap bar">${brand}${volumeButton}${actions}
    ${host ? `<span class="role">主持人</span>${window.chrome?.webview ? btn('max',icon('max'),'plain win','aria-label="最大化或还原"')+btn('quit',icon('x'),'plain win','aria-label="退出客户端"'):''}` : ''}
    </div></header>`;
}

function confirmAction(cmd,title,text,extra='') {
  dialog(title,`<div class="copy"><p>${text}</p>${extra}<div class="actions">${btn('dismiss','取消','light')}${btn(cmd,'确认','yellow')}</div></div>`);
}

export { $, app, modal, esc, icon, btn, crest, art, brand, toast, dialog, header, confirmAction };
