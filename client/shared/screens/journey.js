// 个人线（第三章起）：选先走谁 → 选路线 → 一节一节读、做选择、得技能和道具；其余的人旁观。
// 样子照原型第三章（宣纸江湖）。能不能点、得到什么全由服务器说了算：
//   - 服务器给的每个 mine 才能点；别人的按钮照样看得到，只是点不了
//   - 「可获得」和技能图鉴只有主持人的视图里有，这里有就画，没有就不画
// 叙述一句一句浮现，技能卡、道具卡果冻弹出；右上角的系统播报等这一段字出完再出。

import { $, h, tap, replay, wait } from '../dom.js';

let root, ctx, V = null;
let logKey = '', shown = 0, primed = false, animEnd = 0, optSig = '', hpSeen = {};

export default {
  mount(el, c) {
    ctx = c; logKey = ''; shown = 0; primed = false; animEnd = 0; optSig = ''; hpSeen = {};
    zoneSig = ''; nextSig = ''; itemSig = ''; skillSig = ''; atlasSig = ''; itemSeen = new Set(); lastDelay = 0;
    root = h('div', { id: 'journeyMain' },
      h('header', { class: 'ch' }, h('div', { class: 'ch-t serif', id: 'jHead' }), ctx.host ? h('span', { id: 'hostBadge' }, '主持人版') : ''),
      h('div', { id: 'statusBar' }),
      h('div', { class: 'who-head', id: 'whoHead' }, h('div', { class: 'who-name serif blood-flow', id: 'whoName' }), h('div', { class: 'who-sub', id: 'whoSub' })),
      h('div', { id: 'routeZone' }),
      h('div', { class: 'story-log', id: 'storyLog' }),
      h('div', { class: 'opts', id: 'optsZone' }),
      h('div', { class: 'next-row', id: 'nextRow' }),
      h('div', { id: 'itemBar' }, h('div', { class: 'ib-title' }, '道 具 栏'), h('div', { id: 'itemCards' })),
      h('div', { class: 'skills-panel', id: 'skillsPanel' }, h('div', { class: 'sp-title' }, '技 能 栏'), h('div', { id: 'skillsRows' })),
      ctx.host ? h('div', { id: 'jHostPanel' }) : '');
    el.append(root, h('div', { id: 'jModal' }, h('div', { class: 'am-card', id: 'amCard' })));
    tap($('#jModal'), e => { if (e.target.id === 'jModal' || e.target.closest('.am-close')) closeModal(); });
    document.addEventListener('keydown', key);
  },
  unmount() { document.removeEventListener('keydown', key); $$tips().forEach(t => t.remove()); },
  update(v) {
    V = v;
    const J = v.journey;
    $('#jHead').textContent = v.head?.t || v.title || '';
    if (!J) return;
    status(v, J);
    whoHead(J);
    zone(v, J);
    story(J);
    options(J);
    next(J);
    items(v, J);
    skills(v);
    if (ctx.host) panel(v, J);
    primed = true;
  },
  // 系统播报等这一段叙述浮现完再出（先叙述、后播报）
  async beat(b) {
    if (/^journey\.|^kit\./.test(b.kind)) { const ms = animEnd - Date.now(); if (ms > 0) await wait(ms); }
  },
};

const $$tips = () => [...document.querySelectorAll('.float-tip')];
const img = (src, cls) => (src ? h('img', { class: cls, src: ctx.asset(src), alt: '' }) : '');
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

function key(e) {
  if (e.key === 'Escape') closeModal();
  // 回车 = 继续（只在自己能按的时候）
  if (e.key === 'Enter' && !$('#jModal')?.classList.contains('show')) $('#nextRow .btn')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
}

// ---------- 状态条：名字（物种）、称号、生命、技能数、行动中 / 旁观 ----------
function status(v, J) {
  $('#statusBar').replaceChildren(...J.people.map(p => {
    const hp = h('span', { class: 'hp' }, '♥ ' + p.hp);
    if (hpSeen[p.pc] != null && hpSeen[p.pc] !== p.hp) requestAnimationFrame(() => replay(hp, p.hp > hpSeen[p.pc] ? 'bump' : 'drop'));
    hpSeen[p.pc] = p.hp;
    return h('div', { class: 'st' + (p.role === 'doing' ? ' on' : '') },
      h('span', { class: 'nm' }, p.name), p.title ? h('span', { class: 'ttl' }, p.title) : '', hp,
      h('span', { class: 'sk' }, p.skills || !p.items ? '技能 ×' + p.skills + (p.items ? ' · 道具 ×' + p.items : '') : '道具 ×' + p.items),
      p.role ? h('span', { class: 'role' + (p.role === 'doing' ? ' act' : '') }, J.lines[p.role] || '') : '');
  }));
}

function whoHead(J) {
  const box = $('#whoHead');
  box.classList.toggle('show', !!J.cur);
  if (!J.cur) return;
  const name = fill(J.lines.who, { name: J.cur.name });
  if ($('#whoName').textContent !== name) { $('#whoName').textContent = name; replay(box, 'pop'); }
  $('#whoSub').textContent = J.route ? J.route.label : J.lines.pickRoute || '';
}

// ---------- 选人屏、路线屏 ----------
let zoneSig = '';
function zone(v, J) {
  const z = $('#routeZone');
  const sig = JSON.stringify([J.phase, J.cur?.pc, J.people.map(p => [p.done, p.mine, p.img, p.title, p.hp, p.votes, p.votedByMe]), J.vote, J.routes?.map(r => r.id), J.cur?.mine]);
  if (sig === zoneSig) return;
  zoneSig = sig;
  z.classList.remove('busy');
  if (J.phase === 'select') {
    const cards = J.people.map((p, i) => {
      const c = h('div', { class: 'sel-card' + (p.done ? ' done' : p.mine ? '' : ' locked') + (p.votedByMe ? ' voted' : ''), style: { animationDelay: 0.22 * (i + 1) + 's' } },
        p.votes > 0 ? h('span', { class: 'vote-badge' }, `${p.votes} 票`) : '',
        p.img ? img(p.img, 'sel-pic') : h('div', { class: 'sel-miss serif' }, [...p.name][0] || ''),
        h('div', { class: 'sel-name' }, p.name, p.done && p.title ? h('span', { class: 'sel-title' }, p.title) : ''),
        h('div', { class: 'sel-hp' }, '♥ ' + p.hp),
        h('div', { class: 'sel-stat' }, p.done ? J.lines.done : J.lines.notYet));
      if (p.mine) pick(z, c, fill(J.lines.confirmPick, { name: p.name }), () => ctx.send('journey.begin', { pc: p.pc }));
      return c;
    });
    let vstat = '';
    if (J.vote?.need) {
      if (J.vote.tie && J.vote.cast === 0) vstat = h('div', { class: 'vote-stat tie' }, '平票，请重新投票');
      else if (J.vote.mine) vstat = h('div', { class: 'vote-stat' }, `已投票 ${J.vote.cast} / ${J.vote.total} `, h('span', { class: 'dots' }, h('i'), h('i'), h('i')));
      else vstat = h('div', { class: 'vote-stat' }, `投票 ${J.vote.cast} / ${J.vote.total}`);
    }
    z.replaceChildren(h('div', { class: 'sel-head serif' }, J.lines.pick || ''), vstat, h('div', { class: 'sel-wrap' }, cards), confirmRow());
    return;
  }
  if (J.phase === 'route') {
    z.replaceChildren(h('div', { class: 'route-wrap' }, (J.routes || []).map((r, i) => {
      const c = h('div', { class: 'route-card' + (J.cur.mine ? '' : ' locked'), style: { animationDelay: 0.22 * i + 's' } },
        h('div', { class: 'r-label serif' }, r.label), r.sub ? h('div', { class: 'r-sub' }, r.sub) : '');
      if (J.cur.mine) pick(z, c, fill(J.lines.confirmRoute, { label: r.label }), () => ctx.send('journey.route', { route: r.id }));
      return c;
    })), confirmRow());
    return;
  }
  z.replaceChildren();
}

// ---------- 走过的路：只把新的几条接在后面，一条一条浮现 ----------
function story(J) {
  const log = $('#storyLog');
  const k = J.cur ? J.cur.pc + '|' + (J.route?.id || '') : '';
  if (k !== logKey || (J.log?.length || 0) < shown) { logKey = k; shown = 0; log.replaceChildren(); }
  const list = J.log || [];
  if (list.length === shown) { lastDelay = Math.max(0, (animEnd - Date.now()) / 1000); return; }
  const instant = !primed; // 刚进来（重连、读档）：直接摆好，不重放动画
  let d = 0.2;
  for (const e of list.slice(shown)) {
    const el = entry(e);
    if (!el) continue;
    if (instant) el.classList.add('instant');
    else {
      el.style.animationDelay = d + 's';
      d += e.kind === 'say' || e.kind === 'pick' ? 0.55 : e.kind === 'art' ? 0.5 : 0.45;
    }
    log.append(el);
  }
  shown = list.length;
  // 重连、读档：直接翻到正在走的地方
  if (instant) requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight }));
  else {
    animEnd = Date.now() + d * 1000;
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 300);
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), (d + 0.4) * 1000);
  }
  lastDelay = instant ? 0 : d;
}
let lastDelay = 0;

function entry(e) {
  if (e.kind === 'art') return h('div', { class: 'log-art' }, img(e.src));
  if (e.kind === 'say') return e.text ? h('div', { class: 'say-line' }, e.text) : null;
  if (e.kind === 'pick') return h('div', { class: 'pick-line' }, e.text);
  if (e.kind === 'skill') return skillCard(e.card, { syn: e.syn });
  if (e.kind === 'item') return itemCard(e.card);
  return null;
}

function skillCard(c, { syn = false, big = false } = {}) {
  return h('div', { class: 'skill-card' + (c.art ? ' item-big' : '') + (syn ? ' syn' : '') + (big ? ' big' : '') },
    c.art ? img(c.art, 'ib-img') : '',
    h('div', {}, h('span', { class: 'sk-grade' }, c.badge || c.grade), h('span', { class: 'sk-name serif' }, c.name), syn ? h('span', { class: 'sk-syn' }, '合成') : '',
      h('div', { class: 'sk-eff' }, c.effect)));
}
function itemCard(c) {
  return h('div', { class: 'skill-card item-card-big' + (c.art ? ' item-big' : '') },
    c.art ? img(c.art, 'ib-img') : '',
    h('div', {}, h('span', { class: 'sk-grade item' }, c.grade), h('span', { class: 'sk-name serif' }, c.name), h('div', { class: 'sk-eff' }, c.desc)));
}

// ---------- 选项：叙述出完再出；主持人每个选项下面多一行「可获得」 ----------
function options(J) {
  const z = $('#optsZone');
  const sig = JSON.stringify([logKey, J.phase, J.options?.map(o => o.id), J.cur?.mine]);
  if (sig === optSig) return;
  optSig = sig;
  if (!J.options) { z.replaceChildren(); return; }
  const base = primed ? lastDelay : 0;
  z.classList.remove('busy');
  z.replaceChildren(...J.options.flatMap((o, i) => {
    const b = h('button', { class: 'opt-btn' + (J.cur.mine ? ' press' : ' watch'), style: { animationDelay: base + i * 0.25 + 's' }, disabled: !J.cur.mine },
      h('span', {}, o.label + (o.need ? '（需要：' + o.need + '）' : '')));
    if (J.cur.mine) pick(z, b, fill(J.lines.confirmOpt, { t: o.t }), () => ctx.send('journey.choose', { choice: o.id }));
    return [b, o.rewards ? reward(o.rewards, base + i * 0.25) : ''];
  }), J.cur.mine ? confirmRow() : '');
}

// 先点选、再点「确定」才算数（原型：第一章以外的选项都这样）
function confirmRow() {
  return h('div', { class: 'confirm-row' }, h('button', { class: 'btn big press' }));
}
function pick(zone, el, label, send) {
  tap(el, () => {
    if (zone.classList.contains('busy')) return;
    zone.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
    el.classList.add('sel');
    const row = zone.querySelector('.confirm-row'), b = row.firstChild;
    b.textContent = label;
    b.onpointerup = e => {
      if (e.button > 0 || zone.classList.contains('busy')) return;
      zone.classList.add('busy');
      send().finally(() => zone.classList.remove('busy'));
    };
    if (!row.classList.contains('show')) { row.classList.add('show'); setTimeout(() => row.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60); }
    else replay(b, 'pop');
  });
}

function reward(parts, delay) {
  const d = h('div', { class: 'host-reward', style: { animationDelay: delay + 's' } });
  if (!parts.length) { d.append(h('span', { class: 'rw-none' }, '可获得：无')); return d; }
  for (const p of parts) {
    if (p.kind === 'hp') d.append(h('span', { class: 'rw-part' }, h('span', { class: 'rw-hp' }, '♥'), h('span', {}, '生命 ' + (p.n > 0 ? '+' : '') + p.n)));
    else d.append(h('span', { class: 'rw-part' }, img(p.card.art, 'rw-img'),
      h('span', {}, (p.kind === 'skill' ? '技能「' : '道具「') + p.card.name + '」（' + p.card.grade + (p.syn ? '·合成' : '') + '）')));
  }
  d.append(h('span', { class: 'rw-open' }, '点开看详情'));
  tap(d, () => openModal(parts.map(p => p.kind === 'skill' ? skillCard(p.card, { syn: p.syn }) : p.kind === 'item' ? itemCard(p.card)
    : h('div', { class: 'skill-card' }, h('span', { class: 'sk-grade' }, '生命'), h('span', { class: 'sk-name serif' }, (p.n > 0 ? '+' : '') + p.n)))));
  return d;
}

// ---------- 继续 / 回到选择 / 两年后 · 重聚 ----------
let nextSig = '';
function next(J) {
  const z = $('#nextRow');
  const advance = ctx.host && J.allDone && J.phase === 'select';
  const sig = JSON.stringify([logKey, J.phase, shown, J.next, J.cur?.mine, advance]);
  if (sig === nextSig) return;
  nextSig = sig;
  const delay = (primed ? lastDelay : 0) + 's';
  if (advance) {
    z.replaceChildren(tap(h('button', { class: 'btn big press', style: { animationDelay: '.6s' } }, J.lines.advance || ''), e => { e.currentTarget.disabled = true; ctx.send('stage.next'); }));
    return;
  }
  if (!J.next) { z.replaceChildren(); return; }
  if (!J.cur?.mine) { z.replaceChildren(h('div', { class: 'next-wait', style: { animationDelay: delay } }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')))); return; }
  const b = h('button', { class: 'btn big press', style: { animationDelay: delay } }, J.next);
  tap(b, () => { if (b.disabled) return; b.disabled = true; ctx.send('journey.next').then(r => { if (r?.error) b.disabled = false; }); });
  z.replaceChildren(b);
}

// ---------- 道具栏：当前这条线的人的行囊 ----------
let itemSig = '', itemSeen = new Set();
function items(v, J) {
  const bar = $('#itemBar');
  const pc = J.cur?.pc;
  const list = (pc && J.phase !== 'linedone' && v.kit?.[pc]?.items) || [];
  bar.classList.toggle('show', list.length > 0);
  const sig = JSON.stringify([pc, list.map(i => i.id), J.pendingItem, J.cur?.mine]);
  if (sig === itemSig) return;
  itemSig = sig;
  const mineToUse = v.me.role === 'player' && v.me.pc === pc;
  $('#itemCards').replaceChildren(...list.map(it => {
    const fresh = primed && !itemSeen.has(pc + it.id);
    const c = h('div', { class: 'item-card press' + (J.pendingItem === it.id ? ' pulse' : '') + (fresh ? ' fresh' : '') }, img(it.art), h('span', {}, it.name));
    tap(c, e => {
      if (J.pendingItem === it.id && J.cur?.mine) return ctx.send('journey.give', { item: it.id });
      if (it.usable && mineToUse) return ctx.send('kit.use', { item: it.id });
      floatTip(e.clientX, e.clientY, it.desc);
    });
    return c;
  }));
  list.forEach(it => itemSeen.add(pc + it.id));
}

function floatTip(x, y, text) {
  const n = $$tips().length;
  const t = h('div', { class: 'float-tip', style: { left: x + 'px', top: y - n * 34 + 'px' } }, text);
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 350); }, 2000);
}

// ---------- 技能栏：三个人各自领悟的技能与持有的道具（道具用不同底色区分），点开看详情 ----------
let skillSig = '';
function skills(v) {
  const K = v.kit || {};
  const any = Object.values(K).some(x => x.skills.length || x.items.length);
  $('#skillsPanel').classList.toggle('show', any);
  const sig = JSON.stringify(Object.entries(K).map(([pc, x]) => [pc, x.skills.map(s => s.id + s.art), x.items.map(i => i.id + i.art)]));
  if (sig === skillSig) return;
  skillSig = sig;
  const name = pc => V.journey?.people.find(p => p.pc === pc)?.name || '';
  $('#skillsRows').replaceChildren(...Object.entries(K).map(([pc, x]) => {
    const chips = [
      ...x.skills.map(s => tap(h('span', { class: 'sp-skill press' }, img(s.art), s.name + '（' + s.grade + '）'),
        () => openModal([skillCard(s), h('div', { class: 'am-from' }, name(pc) + ' 已获得')]))),
      ...x.items.map(it => tap(h('span', { class: 'sp-skill is-item press' }, img(it.art), it.name + '（' + it.grade + '）'),
        () => openModal([itemCard(it), h('div', { class: 'am-from' }, name(pc) + ' 已获得')]))),
    ];
    return h('div', { class: 'sp-row' },
      h('span', { class: 'sp-who' }, name(pc)),
      h('span', { class: 'sp-list' }, chips.length ? chips : '暂无'));
  }));
}

// ---------- 主持人面板：进度、进入重聚、全部技能图鉴 ----------
let atlasSig = '';
function panel(v, J) {
  const p = $('#jHostPanel');
  if (!p.firstChild) p.append(h('div', { class: 'hp-title' }, '主持人面板'), h('div', { class: 'hp-row', id: 'jProgress' }), h('div', { id: 'jAtlas' }));
  const done = J.people.filter(x => x.done).length;
  let now = '';
  if (J.cur) now = ' · 当前：' + J.cur.name + (J.phase === 'route' ? '（选路线）' : J.route ? ' · ' + J.route.label + '（第 ' + J.stepNo + ' 节）' : '');
  $('#jProgress').textContent = '进度：已完成个人线 ' + done + ' / ' + J.people.length + now;
  const A = v.host?.atlas;
  const sig = JSON.stringify(A?.map(x => x.pc));
  if (!A || sig === atlasSig) return;
  atlasSig = sig;
  $('#jAtlas').replaceChildren(h('div', { class: 'hp-title' }, '本章技能图鉴 · 全部可获得技能（点卡查看）'),
    ...A.flatMap(who => who.routes.flatMap(r => [
      h('div', { class: 'atlas-head' }, img(r.portrait, 'atlas-pic'), h('span', {}, who.name + ' · ' + r.label + ' → 「' + r.title + '」')),
      h('div', { class: 'atlas-grid' }, r.skills.map(s => tap(h('div', { class: 'atlas-card press' }, h('span', { class: 'sk-grade' }, s.badge || s.grade), h('span', { class: 'atlas-name serif' }, s.name)),
        () => openModal([img(r.portrait, 'am-img'), skillCard({ ...s, art: null }), h('div', { class: 'am-from' }, who.name + ' · ' + r.label + '（' + r.title + '）')])))),
    ])));
}

// ---------- 详情卡 ----------
function openModal(kids) {
  $('#amCard').replaceChildren(...kids, h('button', { class: 'am-close press', 'aria-label': '关闭' }, '✕'));
  const m = $('#jModal');
  m.classList.add('show');
  replay($('#amCard'), 'in');
}
function closeModal() { $('#jModal')?.classList.remove('show'); }
