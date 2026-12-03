// 藏匿关：八个地方，玩家各自选一处、锁定；主持人砸一处。
// 砸的那一下照原型：目光在各处跳来跳去、越跳越慢，停在目标上，锤子落下，被砸中的人身上再挨一下。
// 动画只是表演：结果早就由服务器算好了，这里等动画演完才把新状态画上去。

import { $, $$, h, tap, replay, wait } from '../dom.js';
import { screenHit } from '../fx/crack.js';

let root, ctx, shown = null, pending = null, advancing = false;
const cssId = s => String(s).replace(/[^a-z0-9]/gi, '_');

export default {
  mount(el, c) {
    ctx = c; shown = null; pending = null; advancing = false;
    root = h('div', { id: 'screenHide', style: { display: 'flex' } },
      h('div', { class: 'hide-turn', id: 'hideTurn' }),
      h('div', { class: 'hide-grid', id: 'hideGrid' }),
      h('div', { class: 'hide-status', id: 'hideStatus' }),
      h('div', { id: 'hideNext' }),
      h('img', { id: 'hammerImg', alt: '' }),
      h('div', { id: 'hidePop' }, h('div', { id: 'hidePopText' })));
    el.append(root);
    document.addEventListener('keydown', onKey);
  },
  unmount() { document.removeEventListener('keydown', onKey); },
  update(v, beats = []) {
    // 有砸的动画要演：先别把结果画出来
    if (beats.some(b => b.kind === 'hide.smash') && shown) { pending = v; return; }
    draw(v);
  },
  async beat(b) {
    if (b.kind !== 'hide.smash') return;
    await smash(b);
    if (pending) { draw(pending); pending = null; }
    popUp(b.pop);
  },
};

function onKey(e) {
  if (e.key === 'Enter' && ctx.host && shown?.hide?.phase === 'done') advance($('#hideBtn'));
}

function advance(btn) {
  if (advancing) return;
  advancing = true;
  if (btn) btn.disabled = true;
  ctx.send('stage.next').then(r => { if (r?.error) { advancing = false; if (btn) btn.disabled = false; } });
}

function draw(v) {
  shown = v;
  const H = v.hide;
  if (!H) return;
  const name = id => v.seats.find(s => s.pc === id)?.name || '';
  const me = v.me.role === 'player' ? v.me.pc : null;
  if (H.hammer) $('#hammerImg').src = ctx.asset(H.hammer);
  let turn = '';
  if (H.phase === 'pick') turn = ctx.host ? '大家正在藏' : me && H.locked[me] ? '等其他人藏好' : '选一个地方，藏好了就锁定';
  else if (H.phase === 'smash') turn = ctx.host ? '选一个地方砸下去' : '';
  $('#hideTurn').textContent = turn;
  $('#hideGrid').replaceChildren(...H.spots.map(sp => {
    const dead = H.destroyed.includes(sp.id);
    const who = Object.keys(H.spot).filter(pc => H.spot[pc] === sp.id);
    const el = h('div', { class: 'spot' + (dead ? ' destroyed' : '') + (!ctx.host && who.includes(me) && H.phase === 'pick' ? ' chosen' : ''), id: 'spot-' + cssId(sp.id), 'data-id': sp.id },
      h('img', { src: ctx.asset(dead ? sp.smashed : sp.img), alt: '', draggable: 'false' }),
      h('div', { class: 'sn' }, sp.name),
      h('div', { class: 'who' }, who.map(name).join('、')));
    if (!dead) tap(el, () => pick(sp.id));
    return el;
  }));
  $('#hideStatus').replaceChildren(...v.seats.map(s => {
    const where = H.spot[s.pc] ? H.spots.find(x => x.id === H.spot[s.pc])?.name : null;
    const state = ctx.host ? (H.locked[s.pc] ? '已锁定' : '还在找地方') : (where || '未藏') + (H.locked[s.pc] ? ' · 已锁定' : '');
    return h('div', { class: 'hs' + (H.locked[s.pc] ? ' locked' : '') + (s.pc === me ? ' active' : ''), id: 'hs-' + cssId(s.pc) },
      `${s.name}：${state}`,
      H.hits[s.pc] ? h('span', {}, ' · 被砸中 ', h('b', {}, '×' + H.hits[s.pc])) : '',
      ` · ♥ ${s.hp}`,
      s.pc === me && H.phase === 'pick' ? tap(h('button', { class: 'lockbtn press' }, H.locked[s.pc] ? '取消锁定' : '锁定'), () => ctx.send('hide.lock', { on: !H.locked[s.pc] })) : '');
  }));
  const next = $('#hideNext');
  if (H.phase === 'done') {
    next.replaceChildren(ctx.host
      ? tap(h('button', { id: 'hideBtn', class: 'press' }, '继 续'), e => advance(e.currentTarget))
      : h('div', { class: 'ready-wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
  } else {
    next.replaceChildren();
  }
}

function pick(spot) {
  const H = shown?.hide;
  if (!H) return;
  if (ctx.host) { if (H.phase === 'smash') ctx.send('hide.smash', { spot }); return; }
  if (H.phase === 'pick') ctx.send('hide.pick', { spot });
}

// 转盘：在还没砸的地方之间跳，越来越慢，最后停在目标上
async function smash(b) {
  const target = b.data.spot;
  const avail = $$('.spot:not(.destroyed)').map(e => e.dataset.id);
  const steps = [];
  for (let i = 0, prev = null; i < 15; i++) {
    let c = avail[Math.floor(Math.random() * avail.length)];
    if (avail.length > 1 && c === prev) c = avail[(avail.indexOf(c) + 1) % avail.length];
    steps.push(c); prev = c;
  }
  steps.push(target);
  let delays = steps.map((_, i) => 55 + Math.pow(i / (steps.length - 1), 2.1) * 620);
  const sum = delays.reduce((a, x) => a + x, 0);
  delays = delays.map(d => (d * 3600) / sum);
  for (let i = 0; i < steps.length; i++) {
    $$('.spot.flash').forEach(e => e.classList.remove('flash'));
    $('#spot-' + cssId(steps[i]))?.classList.add('flash');
    await wait(i === steps.length - 1 ? 430 : delays[i]);
  }
  const el = $('#spot-' + cssId(target));
  el?.classList.remove('flash'); el?.classList.add('final');
  await hammer(el);
  for (const pc of b.data.victims) {
    const chip = $('#hs-' + cssId(pc));
    await hammer(chip);
    if (chip) { chip.append(h('span', { class: 'minus' }, '−1')); replay(chip, 'shake'); }
    // 只在被砸中的人自己的屏幕上：整屏一震、裂开（旁观者和主持人不演）
    if (shown?.me.role === 'player' && shown.me.pc === pc) { const r = el?.getBoundingClientRect(); screenHit(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : {}); }
    await wait(500);
  }
}

async function hammer(el) {
  const hm = $('#hammerImg');
  if (!el || !hm.getAttribute('src')) return wait(380);
  const r = el.getBoundingClientRect();
  // 锤头在贴图里的位置约在宽 48%、高 34% 处：让锤头对准目标的正中心（砸地点、砸人都一样），
  // 再按砸下动画结束时的旋转量补一点偏移
  const w = hm.offsetWidth || 118;
  hm.style.left = r.left + r.width / 2 - (w * 0.48 + 11) + 'px';
  hm.style.top = r.top + r.height / 2 - (w * 0.34 - 3) + 'px';
  hm.style.display = 'block';
  replay(hm, 'smash');
  el.classList.add('shakeit');
  await wait(580);
  hm.style.display = 'none';
  el.classList.remove('shakeit');
}

function popUp(text) {
  if (!text) return;
  $('#hidePopText').textContent = text;
  const p = $('#hidePop');
  p.classList.add('show');
  setTimeout(() => p.classList.remove('show'), 1800);
}
