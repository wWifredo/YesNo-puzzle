// 组合关（卡牌）：状态条、两个卡组、展开的卡、两个卡槽、表决横栏、密码盘、笔记。
// 样子和动画照原型第一章搬；规则全在服务器：这里只把两张卡交上去，结果等服务器的节拍。

import { $, $$, h, tap, replay, wait } from '../dom.js';

let root, ctx, V = null;
let slots = [null, null], remoteSlots = [null, null], showSlots = null, showcasing = false, lastPropId = null;
let openDeck = null, seenIds = new Set(), fresh = new Set(), pad = null, voteTimer = null, primed = false, hadProposal = false;
const PAGE = 5;

export default {
  mount(el, c) {
    ctx = c; slots = [null, null]; remoteSlots = [null, null]; showSlots = null; showcasing = false; lastPropId = null;
    openDeck = null; seenIds = new Set(); fresh = new Set(); pad = null; primed = false; hadProposal = false;
    root = h('div', { class: 'wrap', id: 'gameMain' },
      h('div', { id: 'specBar', style: { display: 'none' } }),
      h('header', {}, h('h1', { id: 'headT' }), h('div', { class: 'sub', id: 'headSub' }),
        h('div', { class: 'statusbar' }, h('div', { class: 'hp-group', id: 'hpGroup' }),
          h('div', { class: 'letters', id: 'lettersBar', style: { display: 'none' } }, h('div', { class: 'ltiles', id: 'ltiles' })))),
      h('div', { class: 'decks' },
        deck('char', '角色'),
        deck('item', '道具')),
      h('div', { id: 'fanBackdrop' }),
      h('div', { id: 'fanOverlay' },
        tap(h('button', { class: 'fan-nav prev', id: 'fanPrev' }, '‹'), () => page(-1)),
        tap(h('button', { class: 'fan-nav next', id: 'fanNext' }, '›'), () => page(1)),
        h('div', { id: 'fanPanel' },
          h('div', { class: 'fan-head' }, h('span', { class: 'ft', id: 'fanTitle' }), tap(h('button', { id: 'fanClose', 'aria-label': '收起' }, '✕'), () => setDeck(null))),
          h('div', { id: 'fanTrack' }), h('div', { id: 'fanDots' }))),
      h('div', { class: 'slotzone' },
        h('div', { class: 'slots' }, slotEl(0), h('div', { class: 'plus' }, '＋'), slotEl(1)),
        ctx.host ? '' : tap(h('button', { class: 'combo-btn', id: 'comboBtn' }, '组 合'), propose)),
      h('div', { id: 'logWrap' }, h('div', { id: 'log' })),
    );
    el.append(root,
      h('div', { id: 'voteBar' }, h('div', { class: 'vb-top' }, h('span', { id: 'voteCd' }), h('div', { class: 'vb-track' }, h('div', { id: 'voteBarFill' }))),
        h('div', { class: 'vb-main' }, h('div', { class: 'vb-info' }, h('span', { class: 'v-title', id: 'voteTitle' }), h('span', { class: 'v-combo', id: 'voteCombo' })), h('div', { id: 'voteRows' }))),
      h('div', { class: 'modal', id: 'modal' }, h('div', { class: 'pad', id: 'pad' })),
    );
    $('#fanBackdrop').addEventListener('pointerup', () => setDeck(null));
    $('#fanTrack').addEventListener('scroll', dots, { passive: true });
    $('#modal').addEventListener('pointerup', e => { if (e.target.id === 'modal') closePad(); });
    document.addEventListener('keydown', keys);
    requestAnimationFrame(() => { root.classList.add('reveal'); setTimeout(() => root.classList.remove('reveal'), 2400); });
  },
  unmount() { document.removeEventListener('keydown', keys); clearInterval(voteTimer); },
  update(v, beats = []) {
    V = v;
    $('#headT').textContent = v.head?.t || v.title;
    $('#headSub').textContent = v.head?.sub || '';
    spec(v);
    hp(v);
    letters(v);
    decks(v);
    if (openDeck) fan(false);
    // 有组合结算要播：先锁住卡槽展示，交给 beat() 从左到右依次飞入卡槽演完
    if (beats.some(b => b.kind === 'combo.result')) showcasing = true;
    // 提议结束（拒绝、超时）且不在播结算动画：清空卡槽
    if (hadProposal && !v.proposal && !showcasing) { slots = [null, null]; remoteSlots = [null, null]; lastPropId = null; }
    hadProposal = !!v.proposal;
    if (v.proposal && v.proposal.id !== lastPropId) {
      const prevIds = displayedIds();
      lastPropId = v.proposal.id;
      remoteSlots = [null, null];
      if (!showcasing) animateProposal(v.proposal, prevIds);
    }
    if (!showcasing) renderSlots();
    vote(v);
  },
  // 别人实时放卡/取卡的预览（尤其是只有一人自由行动时，其余人立刻看到他选了哪张并从卡组跳进卡槽）
  fx(m) {
    if (m.t !== 'slot' || V?.proposal || showcasing) return;
    if (m.clear) { remoteSlots = [null, null]; renderSlots(); return; }
    if (m.i !== 0 && m.i !== 1) return;
    if (!m.card) { remoteSlots[m.i] = null; renderSlots(); return; }
    const c = allCards().find(x => x.id === m.card);
    if (!c) return;
    const prev = remoteSlots[m.i]?.id;
    remoteSlots[m.i] = { id: c.id, by: m.name || '' };
    if (!slots[m.i] && prev !== c.id) {
      flyCard(c, m.i).then(() => {
        if (showcasing || V?.proposal || slots[m.i]) return;
        renderSlots();
        replay($$('.slot')[m.i], 'landed');
      });
    } else if (!slots[m.i]) {
      renderSlots();
    }
  },
  // 大家同意并结算组合时：先关掉展开的卡组，从左到右依次把两张卡从对应卡组跳入卡槽，让所有人都看清选了哪两个
  async beat(b) {
    if (b.kind !== 'combo.result' || !b.cards?.length) return;
    showcasing = true;
    setDeck(null);
    showSlots = [null, null];
    renderSlots();
    await wait(80);
    for (let i = 0; i < 2; i++) {
      const c = b.cards[i];
      if (!c) continue;
      await flyCard(c, i);
      showSlots[i] = c;
      renderSlots();
      replay($$('.slot')[i], 'landed');
      if (i === 0) await wait(180);
    }
    $$('.slot').forEach(s => s.classList.add('combo-show'));
    await wait(520);
  },
  // 节拍播完后的收尾：提议或展示结束就清空卡槽；密码盘的开和关
  afterBeat(b) {
    const k = b.kind;
    if (k === 'combo.result' || k === 'combo.cancelled' || k === 'combo.refused') {
      if (k === 'combo.refused') $$('.slot.filled').forEach(s => replay(s, 'shake'));
      showcasing = false; showSlots = null; slots = [null, null]; remoteSlots = [null, null]; lastPropId = null;
      $$('.slot').forEach(s => s.classList.remove('combo-show'));
      renderSlots();
    }
    if (k === 'lock.prompt') openPad(b.data.lock);
    if (k === 'lock.fail' && pad) { replay($('#pad'), 'shake'); pad.val = ''; drawPad(); }
    if (k === 'lock.opened') closePad();
    if (k === 'combo.result' && b.data.changes?.some(c => c.type === 'gain')) fan(false);
  },
};

// ---------- 卡组 ----------
function deck(kind, label) {
  const k = kind[0].toUpperCase() + kind.slice(1);
  return tap(h('div', { class: `deck ${kind}`, id: 'deck' + k, role: 'button', tabindex: 0 },
    h('span', { class: 'lid' }), h('span', { class: 'new-badge', id: 'new' + k }, '新'), h('span', { class: 'cnt', id: 'cnt' + k }), h('div', { class: 't' }, label)),
  () => setDeck(openDeck === kind ? null : kind));
}

function listOf(kind) {
  if (!V?.cards) return [];
  return kind === 'char' ? V.cards.pcs : V.cards.items;
}

function decks(v) {
  for (const kind of ['char', 'item']) {
    const list = listOf(kind), k = kind[0].toUpperCase() + kind.slice(1);
    // 第一次看到的角色不算“新”；道具从开局起就算新的，提醒去翻一翻
    for (const c of list) if (!seenIds.has(c.id)) { if (primed || kind === 'item') fresh.add(c.id); seenIds.add(c.id); }
    $('#cnt' + k).textContent = list.length ? String(list.length) : '';
    $('#new' + k).classList.toggle('show', list.some(c => fresh.has(c.id)) && openDeck !== kind);
  }
  primed = true;
}

function setDeck(kind) {
  openDeck = kind;
  fan(!!kind);
}

function fan(animate) {
  const ov = $('#fanOverlay'), bd = $('#fanBackdrop'), track = $('#fanTrack');
  $$('.deck').forEach(d => d.classList.remove('open'));
  root.querySelector('.slotzone')?.classList.toggle('away', !!openDeck);
  document.body.classList.toggle('fan-open', !!openDeck);
  if (!openDeck) { ov.classList.remove('show'); bd.classList.remove('show'); return; }
  const k = openDeck[0].toUpperCase() + openDeck.slice(1);
  $('#deck' + k).classList.add('open');
  $('#fanTitle').textContent = openDeck === 'char' ? '角 色' : '道 具';
  const list = listOf(openDeck);
  const keep = track.scrollLeft;
  const pages = [];
  for (let i = 0; i < list.length; i += PAGE) pages.push(list.slice(i, i + PAGE));
  track.replaceChildren(...(pages.length ? pages.map((p, pi) => h('div', { class: 'fanPage' }, p.map((c, i) => card(c, animate ? (pi * PAGE + i) * 45 : 0)))) : [h('div', { class: 'fanPage' }, h('div', { class: 'empty' }, '这里还什么都没有'))]));
  track.scrollLeft = keep;
  ov.classList.toggle('multi', pages.length > 1);
  ov.classList.add('show'); bd.classList.add('show');
  if (animate) { replay($('#deck' + k), 'opening'); }
  list.forEach(c => fresh.delete(c.id));
  decks(V);
  dots();
}

function page(d) { const t = $('#fanTrack'); t.scrollBy({ left: d * t.clientWidth, behavior: 'smooth' }); }
function dots() {
  const t = $('#fanTrack'), n = t.children.length, i = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
  $('#fanDots').replaceChildren(...(n > 1 ? [...Array(n)].map((_, j) => tap(h('span', { class: j === i ? 'on' : '' }), () => t.scrollTo({ left: j * t.clientWidth, behavior: 'smooth' }))) : []));
  $('#fanPrev').classList.toggle('off', i <= 0);
  $('#fanNext').classList.toggle('off', i >= n - 1);
}

function card(c, delay) {
  const cls = c.kind === 'pc' ? 'char' : c.kind === 'clue' ? 'clue' : 'item';
  const art = c.img ? h('div', { class: 'art' }, h('img', { src: ctx.asset(c.img), alt: '', draggable: 'false' }))
    : h('div', { class: 'art medallion' }, h('span', {}, (c.name || '?').slice(0, 1)));
  const lock = V.locks?.find(l => l.card === c.id);
  const player = !ctx.host && V.me.role === 'player';
  const meTrapped = player && V.seats.find(s => s.pc === V.me.pc)?.free === false;
  // 和原型一样：被困的人点什么都不行；别人的角色卡不能拿（被困的那张直接灰掉）
  const block = !player ? null : meTrapped ? '被困中，无法行动' : c.kind === 'pc' && c.id !== V.me.pc ? (c.trapped ? '现在还不行：被困中' : '请选择自己的角色') : null;
  const el = h('div', { class: `gcard ${cls}` + (c.trapped ? ' locked' : ''), 'data-id': c.id, style: { animationDelay: delay + 'ms' } },
    c.trapped ? h('span', { class: 'badge lock' }, '被困中') : fresh.has(c.id) ? h('span', { class: 'badge new' }, '新') : '',
    art, h('div', { class: 'nm' }, c.name), h('div', { class: 'ds' }, c.desc || ''),
    lock && player ? tap(h('button', { class: 'lockbtn press' }, lock.charset === 'digits' ? '开锁' : '输密码'), e => {
      e.stopPropagation();
      if (meTrapped) return ctx.toast('被困中，无法行动');
      openPad(lock.lock);
    }) : '');
  if (block) tap(el, () => { ctx.toast(block); replay(el, 'shake'); });
  else if (player) drag(el, c.id);
  return el;
}

// ---------- 拖进卡槽 / 点一下进卡槽 ----------
function drag(el, id) {
  el.addEventListener('pointerdown', e => {
    if (e.target.classList.contains('lockbtn') || e.button > 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let ghost = null;
    const mv = ev => {
      if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) {
        ghost = el.cloneNode(true); ghost.classList.add('drag-ghost'); document.body.append(ghost);
        el.classList.add('drag-src'); document.body.classList.add('dragging-card');
      }
      if (!ghost) return;
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      $$('.slot').forEach(s => s.classList.toggle('over', over(s, ev)));
    };
    const up = ev => {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
      document.body.classList.remove('dragging-card'); el.classList.remove('drag-src');
      $$('.slot').forEach(s => s.classList.remove('over'));
      if (!ghost) return place(id, null, el);
      const i = $$('.slot').findIndex(s => over(s, ev));
      ghost.remove();
      if (i >= 0) place(id, i, null);
    };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });
}
const over = (s, ev) => { const r = s.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };

function allCards() {
  return [...(V?.cards?.pcs || []), ...(V?.cards?.items || [])];
}
function deckOf(c) {
  return c?.kind === 'pc' ? $('#deckChar') : $('#deckItem');
}
function displayedIds() {
  return [0, 1].map(i => slots[i] || remoteSlots[i]?.id || null);
}

function place(id, i, fromEl) {
  if (V.proposal || showcasing) return ctx.toast('还有一个提议没表决完');
  if (slots.includes(id)) return ctx.toast('这张卡已经在卡槽里了');
  if (i == null) i = slots.indexOf(null);
  if (i < 0) return ctx.toast('两个卡槽都满了');
  slots[i] = id;
  remoteSlots[i] = null;
  ctx.fx?.({ t: 'slot', i, card: id });
  if (fromEl) fly(fromEl, i);
  if (slots.every(Boolean)) setDeck(null);
  renderSlots();
  const s = $$('.slot')[i]; replay(s, 'landed');
}

// 卡片飞进卡槽的那一下（自己点卡时的动画）
function fly(el, i) {
  const r = el.getBoundingClientRect(), t = $$('.slot')[i]?.getBoundingClientRect();
  if (!t) return;
  const f = el.cloneNode(true); f.classList.add('fly-card');
  Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', transition: 'transform .55s cubic-bezier(.34,1.56,.64,1), opacity .15s ease .45s' });
  document.body.append(f);
  requestAnimationFrame(() => { f.style.transform = `translate(${t.left + t.width / 2 - r.left - r.width / 2}px, ${t.top + t.height / 2 - r.top - r.height / 2}px) scale(.8)`; f.style.opacity = '0'; });
  setTimeout(() => f.remove(), 650);
}

// 从对应卡组（角色 / 道具）生成一张飞卡跳入第 i 个卡槽（供大家一起看）
function flyCard(c, i, fromEl = null) {
  return new Promise(done => {
    const src = fromEl || deckOf(c);
    const dst = $$('.slot')[i];
    if (!src || !dst) return done();
    if (!fromEl) replay(src, 'opening');
    const r = src.getBoundingClientRect(), t = dst.getBoundingClientRect();
    const cls = c.kind === 'pc' ? 'char' : c.kind === 'clue' ? 'clue' : 'item';
    const art = c.img ? h('div', { class: 'art' }, h('img', { src: ctx.asset(c.img), alt: '' }))
      : h('div', { class: 'art medallion' }, h('span', {}, (c.name || '?').slice(0, 1)));
    const f = h('div', { class: `gcard ${cls} fly-card` }, art, h('div', { class: 'nm' }, c.name || ''));
    const w = Math.min(t.width * 0.9, 148), hh = Math.min(t.height * 0.9, 196);
    const x0 = r.left + r.width / 2 - w / 2, y0 = r.top + r.height / 2 - hh / 2;
    const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
    Object.assign(f.style, {
      left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: hh + 'px',
      transform: 'scale(.72) rotate(-6deg)', opacity: '.96',
      transition: 'transform .48s cubic-bezier(.34,1.56,.64,1), opacity .14s ease .38s',
    });
    document.body.append(f);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        f.style.transform = `translate(${dx}px, ${dy}px) scale(1.02) rotate(0deg)`;
        f.style.opacity = '0';
      });
    });
    setTimeout(() => { f.remove(); done(); }, 500);
  });
}

// 发起投票时，让没看到预览的其他玩家也看到两张卡从左到右跳进卡槽
function animateProposal(P, prevIds) {
  const pair = [P.a, P.b];
  pair.forEach((c, i) => {
    if (!c || prevIds[i] === c.id) return;
    setTimeout(() => {
      if (showcasing || V?.proposal?.id !== P.id) return;
      flyCard(c, i).then(() => {
        const s = $$('.slot')[i];
        if (s && V?.proposal?.id === P.id) replay(s, 'landed');
      });
    }, i * 180);
  });
}

function slotEl(i) {
  return tap(h('div', { class: 'slot', id: 'slot' + i }), () => {
    if (ctx.host || V?.me?.role !== 'player' || V?.proposal || showcasing) return;
    if (slots[i]) {
      slots[i] = null;
      ctx.fx?.({ t: 'slot', i, card: null });
      renderSlots();
    }
  });
}

function renderSlots() {
  const all = allCards();
  // 卡不在手里了（被用掉、扔掉），本地和远端预览槽位也拿掉
  slots = slots.map(id => (id && all.some(c => c.id === id) ? id : null));
  remoteSlots = remoteSlots.map(r => (r && all.some(c => c.id === r.id) ? r : null));
  const P = V?.proposal;
  const minePlayer = !ctx.host && V?.me?.role === 'player';
  $$('.slot').forEach((s, i) => {
    let c = null, mode = 'empty', by = '';
    if (showcasing && showSlots) {
      c = showSlots[i];
      mode = c ? 'show' : 'empty';
    } else if (P) {
      c = i === 0 ? P.a : P.b;
      mode = c ? 'prop' : 'empty';
    } else if (minePlayer && slots[i]) {
      c = all.find(x => x.id === slots[i]) || null;
      mode = c ? 'mine' : 'empty';
    } else if (remoteSlots[i]) {
      c = all.find(x => x.id === remoteSlots[i].id) || null;
      by = remoteSlots[i].by || '';
      mode = c ? 'preview' : 'empty';
    }
    s.classList.toggle('filled', !!c);
    s.classList.toggle('preview', mode === 'preview');
    if (!c) {
      s.replaceChildren(minePlayer ? '放一张卡' : '');
      return;
    }
    const art = c.img ? h('img', { class: 'thumb', src: ctx.asset(c.img), alt: '' })
      : h('div', { class: 'thumb-med' }, (c.name || '?').slice(0, 1));
    s.replaceChildren(h('div', { class: 'in-card' },
      art,
      h('div', { class: 'nm' }, c.name),
      mode === 'mine' ? h('span', { class: 'rm' }, '拿掉') : by ? h('span', { class: 'by' }, by) : ''));
  });
  $('#comboBtn')?.classList.toggle('ready', minePlayer && slots.every(Boolean) && !P && !showcasing);
}

function propose() {
  if (ctx.host || V?.me?.role !== 'player') return;
  if (!slots.every(Boolean)) return ctx.toast('先放两张卡');
  if (V.proposal || showcasing) return;
  ctx.send('combo.propose', { a: slots[0], b: slots[1] }).then(r => { if (r?.error) { slots = [null, null]; ctx.fx?.({ t: 'slot', clear: true }); renderSlots(); } });
}

// ---------- 表决横栏 ----------
function vote(v) {
  const bar = $('#voteBar'), P = v.proposal;
  clearInterval(voteTimer);
  if (!P) { bar.classList.remove('show'); return; }
  const name = id => v.seats.find(s => s.pc === id)?.name || '';
  $('#voteTitle').textContent = `${name(P.by)} 想使用`;
  $('#voteCombo').textContent = `${P.a.name} ＋ ${P.b.name}`;
  $('#voteRows').replaceChildren(...Object.entries(P.votes).map(([pc, x]) => {
    const mine = pc === v.me.pc && v.me.role === 'player';
    const st = x === true ? h('span', { class: 'v-st ok' }, '同意') : x === false ? h('span', { class: 'v-st no' }, '拒绝') : mine ? '' : h('span', { class: 'v-st' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')));
    return h('div', { class: 'v-row' + (mine ? ' me' : '') }, h('span', { class: 'v-name' }, name(pc)), st,
      mine && x === null ? h('span', { class: 'v-btns' },
        tap(h('button', { class: 'v-agree press' }, '同意'), () => ctx.send('combo.vote', { id: P.id, yes: true })),
        tap(h('button', { class: 'v-reject press' }, '拒绝'), () => ctx.send('combo.vote', { id: P.id, yes: false }))) : '');
  }));
  bar.classList.add('show');
  if (P.deadline) {
    const skew = Date.now() - v.now, total = 10000;
    const tick = () => {
      const left = Math.max(0, P.deadline + skew - Date.now());
      $('#voteCd').textContent = String(Math.ceil(left / 1000));
      $('#voteBarFill').style.width = Math.min(100, (left / total) * 100) + '%';
    };
    tick(); voteTimer = setInterval(tick, 100);
  }
}

// ---------- 状态条 ----------
function hp(v) {
  const g = $('#hpGroup');
  const old = Object.fromEntries($$('.hp-chip', g).map(e => [e.dataset.pc, e.dataset.hp]));
  g.replaceChildren(...v.seats.map(s => {
    const chip = h('div', { class: 'hp-chip' + (v.me.pc === s.pc && v.me.role === 'spectator' ? ' viewing' : ''), 'data-pc': s.pc, 'data-hp': s.hp },
      h('div', { class: 'nm' }, s.name, h('span', { class: 'st' + (s.free ? ' free' : '') }, s.free ? '自由' : '被困')),
      h('div', { class: 'hp' }, '♥ ', h('b', {}, String(s.hp))));
    if (old[s.pc] != null && old[s.pc] !== String(s.hp)) requestAnimationFrame(() => replay(chip, 'bump'));
    return chip;
  }));
}

function letters(v) {
  const bar = $('#lettersBar'), T = v.cards?.tokens?.[0];
  const show = T && (T.got.length || v.locks?.some(l => l.lock === T.lock));
  bar.style.display = show ? 'flex' : 'none';
  if (!show) return;
  const box = $('#ltiles'), before = $$('.ltile.got', box).map(e => e.dataset.l);
  box.replaceChildren(...[...Array(T.size)].map((_, i) => {
    const L = T.got[i];
    if (!L) return h('div', { class: 'ltile' }, '？');
    const t = h('div', { class: 'ltile got' + (before.includes(L) ? '' : ' wiggle'), 'data-l': L }, L);
    if (!ctx.host && v.me.role === 'player') tileDrag(t, T);
    return t;
  }));
}

// 拖动字母换顺序：换好了告诉服务器
function tileDrag(t, T) {
  t.addEventListener('pointerdown', e => {
    e.preventDefault();
    const x0 = e.clientX, step = 48; let n = 0;
    t.classList.add('dragging');
    const mv = ev => { const dx = ev.clientX - x0; n = Math.round(dx / step); t.style.transform = `translateX(${dx}px)`; };
    const up = () => {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
      t.classList.remove('dragging'); t.style.transform = '';
      const order = [...T.got], from = order.indexOf(t.dataset.l), to = Math.max(0, Math.min(order.length - 1, from + n));
      if (to === from) return;
      order.splice(from, 1); order.splice(to, 0, t.dataset.l);
      ctx.send('token.order', { order });
    };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });
}

function spec(v) {
  const bar = $('#specBar');
  if (v.me.role !== 'spectator') { bar.style.display = 'none'; document.body.classList.remove('spectating'); return; }
  document.body.classList.add('spectating');
  bar.style.display = 'flex';
  const name = v.seats.find(s => s.pc === v.me.pc)?.name || '';
  bar.replaceChildren(h('span', {}, `${v.me.watchName || '旁观'} · `, h('b', {}, name), ' 的视角'),
    h('span', {}, v.seats.map(s => tap(h('button', { class: 'sv-btn' + (s.pc === v.me.pc ? ' on' : '') }, s.name), () => ctx.follow(s.pc)))));
}

// ---------- 密码盘 ----------
function openPad(lockId) {
  const L = V?.locks?.find(l => l.lock === lockId);
  if (!L) return;
  pad = { ...L, val: '' };
  const keys = L.charset === 'digits' ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'] : [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '⌫'];
  $('#pad').replaceChildren(
    h('h3', {}, L.title), h('div', { class: 'hint' }, L.hint || ''),
    h('div', { class: 'disp' }, [...Array(L.length)].map(() => h('span'))),
    h('div', { class: 'keys' + (L.charset === 'digits' ? '' : ' letters') }, keys.map(k => k ? tap(h('button', { class: 'press' }, k), () => key(k)) : h('span')),
      tap(h('button', { class: 'wide press' }, '关上'), closePad)));
  drawPad();
  $('#modal').classList.add('show');
}
function key(k) {
  if (!pad) return;
  if (k === '⌫') pad.val = pad.val.slice(0, -1);
  else if (pad.val.length < pad.length) pad.val += k;
  drawPad();
  if (pad.val.length === pad.length) { const lock = pad.lock, code = pad.val; setTimeout(() => ctx.send('lock.try', { lock, code }), 220); }
}
function drawPad() { $$('#pad .disp span').forEach((s, i) => { s.textContent = pad.val[i] || ''; }); }
function closePad() { pad = null; $('#modal').classList.remove('show'); }

function keys(e) {
  if (e.target.tagName === 'INPUT') return;
  if (pad) {
    if (e.key === 'Escape') return closePad();
    if (e.key === 'Backspace') return key('⌫');
    const k = e.key.toUpperCase();
    if ((pad.charset === 'digits' ? /^[0-9]$/ : /^[A-Z]$/).test(k)) key(k);
    return;
  }
  if (e.key === 'Escape') setDeck(null);
  if (e.key === '1') setDeck(openDeck === 'char' ? null : 'char');
  if (e.key === '2') setDeck(openDeck === 'item' ? null : 'item');
  if (e.key === 'Enter') propose();
  const P = V?.proposal;
  if (P && P.votes[V.me.pc] === null && V.me.role === 'player') {
    if (e.key === 'y' || e.key === 'Y') ctx.send('combo.vote', { id: P.id, yes: true });
    if (e.key === 'n' || e.key === 'N') ctx.send('combo.vote', { id: P.id, yes: false });
  }
}
