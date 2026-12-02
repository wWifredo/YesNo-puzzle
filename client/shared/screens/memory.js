// 问答关（海龟汤）：自己的那份记忆、提问记录、隐藏任务的答题框、揭晓区；主持人另有面板。
// 样子照原型第二章：血流字、渗出的血滴、逐行浮现、答错抖动。

import { $, h, tap, replay } from '../dom.js';

let root, ctx, V = null, faceSig = '', dripT = null;
const drafts = {};

export default {
  mount(el, c) {
    ctx = c; faceSig = '';
    root = h('div', { id: 'memoryMain' },
      h('div', { id: 'bgFog' }, h('div', { class: 'fog' }), h('div', { class: 'fog f2' }), h('div', { class: 'vig' })),
      h('header', { class: 'ch' }, h('div', { class: 't serif blood-flow drip-host', id: 'mHead' }), h('div', { class: 'sub', id: 'mSub' })),
      h('div', { id: 'specBar' }),
      h('div', { id: 'faces' }),
      h('div', { id: 'soupZone', class: 'face-wrap' }),
      h('div', { id: 'taskZone' }),
      h('div', { id: 'revealZone' }),
      ctx.host ? h('div', { id: 'hostPanel' }) : '',
      h('div', { id: 'logWrap' }, h('div', { id: 'log' })));
    el.append(root);
    root.classList.add('reveal');
    setTimeout(() => root.classList.remove('reveal'), 4600);
    dripT = setInterval(drip, 1400);
  },
  unmount() { clearInterval(dripT); },
  update(v) {
    V = v;
    const head = $('#mHead');
    if (head.firstChild?.nodeValue !== v.head?.t) head.replaceChildren(v.head?.t || '', h('span', { class: 'drips' }));
    $('#mSub').textContent = v.head?.sub || '';
    spec(v); faces(v); soup(v); tasks(v); reveal(v);
    if (ctx.host) panel(v);
  },
  afterBeat(b) {
    // 答错：自己那一行抖一下
    if (b.kind === 'task.judged' && !b.data.right) replay($(`#row-${cssId(b.data.task)}-${cssId(b.data.pc)}`), 'shake');
  },
};

const cssId = s => String(s).replace(/[^a-z0-9]/gi, '_');
const nameOf = (v, pc) => v.seats.find(s => s.pc === pc)?.name || '';

// 血滴：标题下沿时不时渗出一滴
function drip() {
  const host = $('#mHead .drips');
  if (!host || document.hidden) return;
  const d = h('i', { class: 'drip', style: { left: 8 + Math.random() * 84 + '%', animationDuration: 2.4 + Math.random() * 1.8 + 's' } });
  host.append(d);
  setTimeout(() => d.remove(), 4400);
}

function spec(v) {
  const bar = $('#specBar');
  bar.classList.toggle('show', v.me.role === 'spectator');
  if (v.me.role !== 'spectator') return;
  bar.replaceChildren(h('span', {}, '旁观中 · 正在看 ', h('b', {}, nameOf(v, v.me.pc))),
    ...v.seats.map(s => tap(h('button', { class: 'sv-btn' + (s.pc === v.me.pc ? ' on' : '') }, s.name), () => ctx.follow(s.pc))));
}

// 记忆：一行一行浮现；只在内容变了的时候重画，免得每次刷新都重放动画
function faces(v) {
  const list = Object.entries(v.faces || {});
  const sig = JSON.stringify(list);
  if (sig === faceSig) return;
  faceSig = sig;
  let delay = 0.6;
  $('#faces').replaceChildren(...list.map(([pc, text]) => {
    const lines = text.split('\n');
    const step = lines.length > 6 ? 0.38 : 0.55;
    return h('div', { class: 'face-wrap face-block', style: { animationDelay: delay + 's' } },
      list.length > 1 && pc !== 'all' ? h('div', { class: 'face-name' }, nameOf(v, pc)) : '',
      h('div', { class: 'face-card' }, h('div', { class: 'face-text' }, lines.map(line => h('div', { class: 'sline', style: { animationDelay: (delay += step) + 's' } }, line)))));
  }));
}

function soup(v) {
  const z = $('#soupZone');
  if (!v.soup) { z.replaceChildren(); return; }
  const me = v.me.role === 'player' ? v.me.pc : null;
  const waiting = me && v.soup.log.some(q => q.pc === me && q.answer == null);
  const label = a => v.soup.answers.find(x => x.id === a)?.label || '';
  let ask = '';
  if (me) {
    const input = h('input', { class: 'ans-input', maxlength: 120, placeholder: waiting ? '等回答' : '问一个只能答“是 / 不是”的问题', value: drafts.soup || '', disabled: waiting });
    input.addEventListener('input', () => { drafts.soup = input.value; });
    const go = () => { const t = input.value.trim(); if (!t) return ctx.toast('还没填'); ctx.send('soup.ask', { text: t }).then(r => { if (!r?.error) { drafts.soup = ''; input.value = ''; } }); };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    ask = h('div', { class: 'soup-ask' }, input, tap(h('button', { class: 'ans-btn press', disabled: waiting }, '问'), go));
  }
  const keep = document.activeElement?.classList.contains('ans-input') && z.contains(document.activeElement);
  if (keep) { // 正在打字：只更新记录，不动输入框
    $('.soup-log', z)?.replaceChildren(...logRows(v, label));
    return;
  }
  z.replaceChildren(h('div', { class: 'soup-block' }, ask, h('div', { class: 'soup-log' }, ...logRows(v, label))));
}

function logRows(v, label) {
  return [...v.soup.log].reverse().map(q => h('div', { class: 'soup-q' },
    h('span', { class: 'who' }, nameOf(v, q.pc)), h('span', {}, q.text),
    q.answer != null ? h('span', { class: 'a' }, label(q.answer))
      : ctx.host ? h('span', { class: 'abtns' }, v.soup.answers.map(a => tap(h('button', { class: 'jbtn press' }, a.label), () => ctx.send('soup.answer', { qid: q.qid, answer: a.id }))))
      : h('span', { class: 'a wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')))));
}

function tasks(v) {
  const z = $('#taskZone');
  const me = v.me.role === 'player' ? v.me.pc : null;
  if (z.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  z.replaceChildren(...(v.tasks?.list || []).filter(t => !t.done).map(t => h('div', { class: 'task-block' },
    h('div', { class: 'task-title' }, t.title),
    ...v.seats.map(s => {
      const sub = t.subs[s.pc];
      const row = h('div', { class: 'ans-row2' + (sub?.verdict === 'wrong' && s.pc === me ? ' shake' : ''), id: `row-${cssId(t.id)}-${cssId(s.pc)}` }, h('span', { class: 'who2' }, s.name));
      if (s.pc === me && (!sub || sub.verdict === 'wrong')) {
        const key = t.id;
        const input = h('input', { class: 'ans-input', maxlength: 40, value: drafts[key] || '' });
        input.addEventListener('input', () => { drafts[key] = input.value; });
        const go = () => { const text = input.value.trim(); if (!text) return ctx.toast('还没填'); ctx.send('task.submit', { task: t.id, text }); };
        input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        row.append(input, tap(h('button', { class: 'ans-btn press' }, '提 交'), go));
        if (sub?.verdict === 'wrong') row.append(h('span', { class: 'wrong-tag' }, '答案错误'));
      } else if (sub) {
        row.append(h('span', { class: 'locked-txt' }, sub.text ?? '已填'),
          ctx.host && sub.verdict === 'wait' ? h('span', { class: 'verdict' }, tap(h('button', { class: 'jbtn right press' }, '对'), () => ctx.send('task.judge', { task: t.id, pc: s.pc, right: true })), ' ', tap(h('button', { class: 'jbtn wrong press' }, '不对'), () => ctx.send('task.judge', { task: t.id, pc: s.pc, right: false })))
            : h('span', { class: 'verdict ' + sub.verdict }, sub.verdict === 'right' ? '对' : sub.verdict === 'wrong' ? '答案错误' : h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
      } else row.append(h('span', { class: 'verdict wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
      return row;
    }))));
}

function reveal(v) {
  const z = $('#revealZone');
  const blocks = [...(v.tasks?.reveal || []).map(r => [r.task, r.title, r.rows.map(x => `${x.name} · ${x.text}`).join('\n')]), ...(v.tasks?.truth ? [['truth', v.tasks.truth.title, v.tasks.truth.text]] : [])];
  const have = new Set([...z.children].map(e => e.dataset.k));
  for (const [k, title, text] of blocks) if (!have.has(k)) z.append(h('div', { class: 'rev-block', 'data-k': k }, h('div', { class: 'rt blood-flow' }, title), h('div', { class: 'rl' }, text)));
}

// 主持人面板：发布任务、宣读汤底、进入下一段、速查表
function panel(v) {
  const p = $('#hostPanel');
  const T = v.tasks || {}, H = v.host || {};
  const allDone = (T.all || []).every(t => t.done);
  p.replaceChildren(
    h('h3', {}, '主持人面板'),
    h('div', { class: 'row' }, ...(T.all || []).map(t => tap(h('button', { class: 'hbtn press' + (t.done ? ' done' : ''), disabled: t.published }, t.title), () => ctx.send('task.publish', { task: t.id })))),
    h('div', { class: 'row' },
      tap(h('button', { class: 'hbtn press', disabled: !allDone || !!T.truth }, '宣读汤底'), () => ctx.send('truth.reveal')),
      tap(h('button', { class: 'hbtn press', disabled: !T.truth }, '进入下一段'), () => ctx.send('stage.next'))),
    H.sheet ? h('div', { id: 'truthTable' },
      H.sheet.rules + '\n\n' + H.sheet.common + '\n' +
      Object.entries(H.sheet.byPc).map(([pc, x]) => `${nameOf(v, pc)}：${x}`).join('\n') + '\n\n' +
      Object.values(H.sealed?.tasks || {}).map(t => `${t.title}：` + Object.entries(t.rows).map(([pc, x]) => `${nameOf(v, pc)} ${x}`).join('；')).join('\n') + '\n\n' +
      (H.sealed?.truth || '') + '\n\n' + (H.sheet.callbacks || '')) : '');
}
