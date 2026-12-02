// 主持人宣读稿：左边一个书签，点开是这一幕要读的几段（手册原文）。
// 转场屏（进关前）有新稿子时自动展开，读完再点继续；进了玩法画面就收成书签，免得挡住，要看再点开。
// 只有主持人页有；稿子只在主持人的视图里（服务器只发给主持人）。

import { h, tap } from './dom.js';

let box = null, sig = '';

export function hostRead(v) {
  const list = v.host?.read || [];
  if (!box) {
    box = h('aside', { id: 'hostRead' },
      tap(h('button', { class: 'hr-tab press', 'aria-label': '宣读稿' }, '宣读稿'), () => box.classList.toggle('open')),
      h('div', { class: 'hr-body' }));
    document.body.append(box);
  }
  box.classList.toggle('has', list.length > 0);
  const s = JSON.stringify([list, v.stage?.type]);
  if (s === sig) return;
  sig = s;
  box.classList.toggle('open', list.length > 0 && v.stage?.type === 'gate');
  box.lastChild.replaceChildren(h('div', { class: 'hr-title' }, '主持人宣读稿（手册原文，照着读）'),
    ...list.map(x => h('div', { class: 'hr-sec' }, h('div', { class: 'hr-t' }, x.t), h('div', { class: 'hr-p' }, x.p), x.note ? h('div', { class: 'hr-note' }, x.note) : '')));
  if (list.length) box.classList.add('fresh');
  setTimeout(() => box.classList.remove('fresh'), 900);
}
