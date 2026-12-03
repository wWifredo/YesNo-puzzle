// 选角大厅：选座位、起名、确认。主持人只看，全部确认后才能开局。

import { h, tap, replay } from '../dom.js';

let root, ctx, sig = '';
const drafts = {};

export default {
  mount(el, c) {
    ctx = c; sig = '';
    const inv = ctx.host ? h('div', { id: 'invitePanel', class: 'hidden' }, linksBox()) : '';
    const bar = ctx.host
      ? h('div', { id: 'pickBar' },
        tap(h('button', { class: 'bigbtn press', id: 'inviteBtn' }, '邀 请 玩 家'), () => inv.classList.toggle('hidden')),
        tap(h('button', { class: 'bigbtn press', id: 'pickStart', disabled: true }, '开始游戏（0/3）'), () => ctx.send('game.start')))
      : h('div', { id: 'pickWait' }, '等待主持人开始游戏');
    root = h('div', { id: 'screenPick' },
      h('img', { class: 'bg', alt: '' }),
      h('div', { id: 'pickStatus' }),
      h('div', { class: 'pick-row', id: 'pickRow' }),
      bar,
      inv,
    );
    el.append(root);
  },
  update(v) {
    const img = root.querySelector('img.bg');
    if (v.scene && !img.src) img.src = ctx.asset(v.scene);
    if (v.lobbyArt && !root.style.getPropertyValue('--willowimg')) {
      root.style.setProperty('--willowimg', `url("${ctx.asset(v.lobbyArt)}")`);
    }
    const s = JSON.stringify([v.seats, v.spectators || 0, !!v.me?.watching, v.me?.watchName || '']);
    if (s === sig) return;
    sig = s;
    const done = v.seats.filter(x => x.confirmed).length, total = v.seats.length;
    root.querySelector('#pickStatus').textContent = done < total ? `已确认 ${done} / ${total}` : '全部就位';
    const startBtn = root.querySelector('#pickStart');
    if (startBtn) {
      startBtn.textContent = `开始游戏（${done}/${total}）`;
      startBtn.disabled = done < total;
      startBtn.classList.toggle('ready', done === total);
    }
    const row = root.querySelector('#pickRow');
    row.replaceChildren(...v.seats.map((seat, i) => card(seat, i, v)), specCard(v));
  },
};

function card(seat, i, v) {
  const mineAny = v.seats.some(x => x.mine) || !!v.me?.watching;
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

function specCard(v) {
  const n = v.spectators || 0;
  const watching = !!v.me?.watching;
  const mineSeat = v.seats.some(x => x.mine);
  const el = h('div', { class: 'pick-card spec', style: { animationDelay: v.seats.length * 90 + 'ms' } },
    h('div', { class: 'medal' }, '观'),
    h('div', { class: 'pn' }, '旁观者'),
  );
  if (ctx.host) {
    el.append(n > 0 ? h('div', { class: 'taken-tag' }, `${n} 人旁观`) : h('div', { class: 'spec-sub' }, '不占名额'));
    return el;
  }
  if (watching) {
    el.classList.add('taken', 'chosen');
    el.append(
      h('div', { class: 'taken-tag' }, v.me?.watchName || '已选择旁观'),
      h('div', { class: 'pbtns' }, tap(h('button', { class: 'pbtn undo press' }, '取消旁观'), () => ctx.watch(false))),
    );
    return el;
  }
  if (mineSeat) el.classList.add('dimmed');
  el.append(
    h('div', { class: 'spec-sub' }, n > 0 ? `${n} 人旁观` : '只看不参与'),
    h('div', { class: 'pbtns' }, tap(h('button', { class: 'pbtn ok spec-btn press' }, '旁观'), async () => {
      if (mineSeat) await ctx.send('seat.release');
      ctx.watch(true);
    })),
  );
  return el;
}

// 主持人：把加入地址给玩家（局域网 / 外网穿透）；内网穿透给的外网地址在这里填一次，记在主持人这边
function linksBox() {
  const box = h('div', { class: 'links' }), list = h('div', { class: 'link-list' });
  const draw = l => list.replaceChildren(...[...(l.lan || []), ...(l.wan ? [l.wan] : [])].map(u => tap(h('button', { class: 'link press', title: '复制' }, u), () => navigator.clipboard?.writeText(u).then(() => ctx.toast('已复制')))));
  const input = h('input', { class: 'wan-in', type: 'text', inputmode: 'url', placeholder: '外网地址', 'aria-label': '外网地址', spellcheck: 'false' });
  const save = tap(h('button', { class: 'link press wan-save', 'aria-label': '保存' }, '✓'), async () => {
    const r = await fetch('/game/api/wan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ addr: input.value }) }).catch(() => null);
    if (!r?.ok) return ctx.toast('地址不对');
    draw(await r.json()); ctx.toast(input.value.trim() ? '外网地址已保存' : '已清除');
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') save.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
  box.append(list, h('div', { class: 'wan-row' }, input, save));
  fetch('/game/api/links').then(r => r.json()).then(l => { draw(l); input.value = l.wan ? l.wan.replace(/\/game$/, '') : ''; }).catch(() => {});
  return box;
}
