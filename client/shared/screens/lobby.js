// 选角大厅：选座位、起名、确认。主持人只看，全部确认后才能开局。

import { h, tap, replay } from '../dom.js';

let root, ctx, sig = '';
const drafts = {};

export default {
  mount(el, c) {
    ctx = c; sig = '';
    root = h('div', { id: 'screenPick' },
      h('img', { class: 'bg', alt: '' }),
      h('div', { id: 'pickStatus' }),
      h('div', { class: 'pick-row', id: 'pickRow' }),
      h('div', { id: 'pickReady', class: 'hidden' },
        h('div', { class: 'ready-line' }, '全部就位'),
        ctx.host ? h('div', { id: 'pickStartWrap', style: { display: 'block' } }, tap(h('button', { id: 'pickStart', class: 'press' }, '开 始 游 戏'), () => ctx.send('game.start')))
          : h('div', { class: 'ready-wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')))),
    );
    if (ctx.host) root.append(linksBox());
    el.append(root);
  },
  update(v) {
    const img = root.querySelector('img.bg');
    if (v.scene && !img.src) img.src = ctx.asset(v.scene);
    const s = JSON.stringify(v.seats);
    if (s === sig) return;
    sig = s;
    const done = v.seats.filter(x => x.confirmed).length;
    root.querySelector('#pickStatus').textContent = done < v.seats.length ? `已确认 ${done} / ${v.seats.length}` : '';
    root.querySelector('#pickReady').classList.toggle('hidden', done < v.seats.length);
    const row = root.querySelector('#pickRow');
    row.replaceChildren(...v.seats.map((seat, i) => card(seat, i, v)));
  },
};

function card(seat, i, v) {
  const mineAny = v.seats.some(x => x.mine);
  const medal = h('div', { class: 'medal' }, seat.label.slice(-1));
  const pn = h('div', { class: 'pn' }, seat.name || seat.label);
  const hp = h('div', { class: 'php' }, `♥ ${seat.hp}`);
  const el = h('div', { class: 'pick-card', style: { animationDelay: i * 90 + 'ms' } }, medal, pn, hp);
  if (ctx.host) {
    if (seat.confirmed) { el.classList.add('taken'); el.append(h('div', { class: 'taken-tag' }, '已就位')); }
    else if (seat.taken) { el.classList.add('pending'); el.append(h('div', { class: 'pend-tag' }, '正在确认')); }
    return el;
  }
  if (seat.mine && seat.confirmed) {
    el.classList.add('taken', 'chosen');
    el.append(h('div', { class: 'pbtns' }, tap(h('button', { class: 'pbtn undo press' }, '取消确认'), () => ctx.send('seat.release'))));
  } else if (seat.mine) {
    el.classList.add('pending', 'chosen');
    el.append(h('div', { class: 'pend-tag' }, '确认用这个名字？'), h('div', { class: 'pbtns' },
      tap(h('button', { class: 'pbtn ok press' }, '确认选择'), () => ctx.send('seat.confirm')),
      tap(h('button', { class: 'pbtn no press' }, '取消'), () => ctx.send('seat.release'))));
  } else if (seat.confirmed) {
    el.classList.add('taken');
    el.append(h('div', { class: 'taken-tag' }, `已被 ${seat.name} 选择`));
  } else if (seat.taken) {
    el.classList.add('pending');
    el.append(h('div', { class: 'pend-tag' }, `${seat.name} 正在确认`));
  } else {
    if (mineAny) el.classList.add('dimmed');
    const input = h('input', { class: 'rename', placeholder: '起个名字', maxlength: 8, value: drafts[seat.pc] || '' });
    input.addEventListener('input', () => { drafts[seat.pc] = input.value; });
    input.addEventListener('pointerup', e => e.stopPropagation());
    const claim = () => {
      const name = input.value.trim();
      if (!name) { replay(input, 'shake'); input.focus(); return ctx.toast('先起个名字'); }
      ctx.send('seat.claim', { pc: seat.pc, name });
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') claim(); });
    el.append(input, h('div', { class: 'pbtns' }, tap(h('button', { class: 'pbtn ok press' }, '选这个'), claim)));
  }
  return el;
}

// 主持人：把加入地址给玩家（局域网 / 外网穿透）
function linksBox() {
  const box = h('div', { class: 'links' });
  fetch('/game/api/links').then(r => r.json()).then(l => {
    const list = [...(l.lan || []), ...(l.wan ? [l.wan] : [])];
    box.replaceChildren(...list.map(u => tap(h('button', { class: 'link press', title: '复制' }, u), () => navigator.clipboard?.writeText(u).then(() => ctx.toast('已复制')))));
  }).catch(() => {});
  return box;
}
