// 对手战（第四章起）：挑洞 / 默契问答 / 押骰三种玩法共用一个画面。样子照三个 BOSS 原型。
// 能不能点、点了算什么全由服务器说了算；这里只做两件事：
//   1. 把服务器给的记录（这一幕发生了什么）按顺序播出来：配图、叙述、横幅、扣血、掷骰……
//   2. 摆出自己能按的按钮（服务器给 mine 才能按）。记录没播完之前，按钮区先压着不让点。
// 播放时，画面上的生命、排掉的洞、亮出来的答案、骰子点数都跟着记录走，不提前剧透。

import { $, h, tap, replay, wait } from '../dom.js';
import { cast } from '../beats.js';
import { hurt } from '../fx/hurt.js';
import { volume } from '../settings.js';
import { makeDie, rollDie } from '../fx/dice3d.js';

let root, ctx, V = null, C = null;
let stageKey = '', seen = 0, scene = -1, primed = false;
let queue = [], playing = false, waiters = [];
let showHp = {}, showFoe = null, showGoal = null;
let ctlSig = '', zoneKey = '', bet = { choice: null, stake: null, round: -1 };

export default {
  ownsHurt: true, // 扣血的红闪跟着记录一条条来，不用全局那一下
  mount(el, c) {
    ctx = c; stageKey = ''; V = C = null;
    seen = 0; scene = -1; primed = false;
    queue = []; playing = false; waiters = [];
    showHp = {}; showFoe = null; showGoal = null;
    ctlSig = ''; zoneKey = ''; itemSig = ''; skillSig = ''; hostSig = ''; propSig = ''; propToolSeen = '';
    bet = { choice: null, stake: null, round: -1 };
    root = h('div', { id: 'combatMain' },
      h('div', { class: 'cb-bg', id: 'cbBg' }),
      h('header', { class: 'cb-head' }, h('div', { class: 'cb-t', id: 'cbT' }), h('div', { class: 'cb-s', id: 'cbS' }), ctx.host ? h('span', { id: 'hostBadge' }, '主持人版') : ''),
      h('div', { class: 'cb-status', id: 'cbStatus' }),
      h('div', { id: 'cbProp' }),
      h('div', { id: 'cbFoe' }),
      h('div', { id: 'cbRound' }),
      h('div', { class: 'cb-log', id: 'cbLog' }),
      h('div', { class: 'cb-zone', id: 'cbZone' }),
      h('div', { class: 'cb-next', id: 'cbNext' }),
      h('div', { class: 'cb-items', id: 'cbItems' }),
      h('div', { class: 'cb-skills', id: 'cbSkills' }),
      ctx.host ? h('div', { id: 'cbHost' }) : '');
    el.append(root,
      h('div', { id: 'cbBanner' }, h('div', { class: 'sb-kind' }), h('div', { class: 'sb-name' }), h('div', { class: 'sb-note' })),
      h('div', { id: 'cbDiceTray' }),
      h('div', { id: 'cbModal' }, h('div', { class: 'cm-card', id: 'cmCard' })));
    tap($('#cbModal'), e => { if (e.target.id === 'cbModal' && !$('#cbModal').classList.contains('lock')) closeModal(); });
    document.addEventListener('keydown', key);
  },
  unmount() { document.removeEventListener('keydown', key); queue = []; flush(); },
  // 换画面之前等记录播完
  settled() { return playing ? new Promise(r => waiters.push(r)) : Promise.resolve(); },
  update(v) {
    V = v; C = v.combat;
    if (!C) return;
    const k = v.stage?.id || '';
    const maxN = C.log.reduce((m, e) => Math.max(m, e.n), 0);
    // 跳章 / 读档把战斗状态整份换掉时，记录序号反而会变小：同样当作刚进场重新摆台面，
    // 不然旧的已播序号会把换回来的新记录全挡在外面，画面卡在旧演出上
    if (k !== stageKey || (primed && (C.scene < scene || maxN < seen))) { stageKey = k; seen = 0; scene = -1; primed = false; queue = []; ctlSig = ''; zoneKey = ''; itemSig = ''; skillSig = ''; hostSig = ''; propSig = ''; propToolSeen = ''; showGoal = null; bet = { choice: null, stake: null, round: -1 }; }
    head();
    if (!primed) {
      // 刚进来（或重连、读档）：直接摆好这一幕，不重放；若有开局行动前结算 FX 则在首次进场时播放
      scene = C.scene;
      showHp = Object.fromEntries(C.people.map(p => [p.pc, p.hp]));
      showFoe = C.foe?.hp ?? null;
      const preFx = C.scene === 0 && !C.out && (C.wager?.round || 1) === 1 && !C.wager?.seats?.some(s => s.voted)
        ? C.log.find(e => e.kind === 'banner' && e.fx?.target === 'goal') : null;
      if (preFx) {
        showGoal = preFx.fx.from;
        const preSys = C.log.filter(e => e.n > preFx.n && e.kind === 'sys' && e.n <= preFx.n + 2);
        const skip = new Set([preFx.n, ...preSys.map(x => x.n)]);
        $('#cbLog').replaceChildren(...C.log.filter(e => !skip.has(e.n) && ['art', 'say', 'sys'].includes(e.kind)).map(e => logEl(e, true)));
        queue.push(preFx, ...preSys);
      } else {
        showGoal = C.goal ?? null;
        $('#cbLog').replaceChildren(...C.log.filter(e => ['art', 'say', 'sys'].includes(e.kind)).map(e => logEl(e, true)));
      }
      seen = C.log.reduce((m, e) => Math.max(m, e.n), 0);
      primed = true;
    } else {
      if (C.scene !== scene) { queue.push({ kind: 'clear' }); scene = C.scene; }
      for (const e of C.log) if (e.n > seen) queue.push(e);
      seen = C.log.reduce((m, e) => Math.max(m, e.n), seen);
    }
    syncHp();
    render();
    pump();
  },
};

const img = (src, cls) => (src ? h('img', { class: cls || '', src: ctx.asset(src), alt: '' }) : '');
const fill = (s, o = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const L = () => C?.labels || {};
const nameOf = pc => C?.people.find(p => p.pc === pc)?.name || '';
const me = () => V?.me?.pc;
const press = e => e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));

function key(e) {
  if (e.key === 'Escape' && !$('#cbModal')?.classList.contains('lock')) closeModal();
  if (e.key === 'Enter' && !playing) { const b = $('#cbZone .confirm-row.show .btn') || $('#cbNext .btn'); if (b) press(b); }
}

// ---------- 抬头、状态条、对手栏 ----------
function head() {
  $('#cbT').textContent = C.head?.t || '';
  $('#cbS').textContent = C.head?.sub || '';
  const bg = $('#cbBg');
  if (bg.dataset.src !== (C.bg || '')) { bg.dataset.src = C.bg || ''; bg.style.backgroundImage = C.bg ? `url("${ctx.asset(C.bg)}")` : 'none'; }
}

// 画面上的生命跟着记录走：还没播到的那几笔先不算
function syncHp() {
  const due = {}; let foeDue = 0;
  for (const e of queue) { if (e.kind === 'hp') due[e.pc] = (due[e.pc] || 0) + e.d; if (e.kind === 'foe') foeDue += e.d; }
  for (const p of C.people) {
    const want = p.hp - (due[p.pc] || 0);
    if (showHp[p.pc] !== want) { const up = want > (showHp[p.pc] ?? want); showHp[p.pc] = want; bumpHp(p.pc, up); }
  }
  if (C.foe) { const want = C.foe.hp - foeDue; if (showFoe !== want) { showFoe = want; } }
}
function bumpHp(pc, up) {
  requestAnimationFrame(() => document.querySelectorAll(`[data-hp="${pc}"]`).forEach(el => { el.textContent = Math.max(0, showHp[pc]); replay(el, up ? 'bump' : 'drop'); }));
}

function status() {
  const tags = C.slots?.tags || {};
  const q = C.quiz?.cols ? Object.fromEntries(C.quiz.cols.map(c => [c.pc, c.state])) : {};
  $('#cbStatus').replaceChildren(...C.people.map(p => {
    const down = p.down || q[p.pc] === 'down';
    const tag = tags[p.pc] || (down ? L().down : null);
    return h('div', { class: 'st' + (down ? ' dead' : '') + (C.slots?.fighter === p.pc || C.wager?.cur === p.pc ? ' on' : '') },
      h('span', { class: 'nm' }, p.name), h('span', { class: 'hp' }, '♥ ', h('b', { 'data-hp': p.pc }, Math.max(0, showHp[p.pc] ?? p.hp))),
      tag ? h('span', { class: 'tag' + (C.slots?.fighter === p.pc && !down ? '' : ' dim') }, tag) : '');
  }));
}

function foeBar() {
  const box = $('#cbFoe');
  if (C.mode === 'wager') {
    const W = C.wager;
    const sig = 'w' + W.round + '|' + W.total + '|' + (showGoal ?? C.goal);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    if (!box.classList.contains('cb-stage')) box.className = 'cb-stage fresh';
    box.replaceChildren(h('div', { class: 'shade' }), h('div', { class: 'boss-meta' },
      h('div', { class: 'boss-name' }, C.head?.t || ''),
      h('div', { class: 'boss-nums' },
        h('span', {}, (L().round || '') + ' ', h('b', {}, W.round)),
        h('span', {}, (L().total || '') + ' ', h('b', { id: 'cbTotal' }, total())),
        h('span', { id: 'cbGoalChip' }, (L().goal || '') + ' ', h('b', { id: 'cbGoalNum' }, showGoal ?? C.goal)))));
    return;
  }
  if (!C.foe) { box.replaceChildren(); box.className = ''; return; }
  if (!box.classList.contains('cb-foe')) { box.replaceChildren(); box.className = 'cb-foe fresh'; }
  if (!box.firstChild) {
    box.append(img(C.foe.art, 'f-art'), h('div', { class: 'f-mid' }, h('div', { class: 'f-name' }, C.foe.name), h('div', { class: 'f-sub' }, C.foe.sub || ''),
      h('div', { class: 'f-bar' }, h('i', { id: 'cbFoeFill' }))), h('div', { class: 'f-hp' }, '♥ ', h('b', { id: 'cbFoeHp' }), ' / ' + C.foe.max));
  }
  foeShow(false);
}
function foeShow(hit) {
  if (!C.foe) return;
  const n = Math.max(0, showFoe ?? C.foe.hp);
  const b = $('#cbFoeHp'); if (!b) return;
  b.textContent = n;
  $('#cbFoeFill').style.width = Math.max(0, Math.min(100, (n / C.foe.max) * 100)) + '%';
  $('#cbFoe').classList.toggle('dead', n <= 0);
  if (hit) { $('#cbFoe').classList.remove('fresh'); replay($('#cbFoe'), 'shake'); replay(b, 'drop'); }
}
const total = () => C.people.reduce((s, p) => s + Math.max(0, showHp[p.pc] ?? p.hp), 0);

// ---------- 记录：配图、叙述、系统行 ----------
function logEl(e, instant) {
  let el = null;
  if (e.kind === 'art') el = h('div', { class: 'log-art' }, img(e.src));
  if (e.kind === 'say') el = h('div', { class: 'say-line' }, e.text);
  if (e.kind === 'sys') el = h('div', { class: 'sys-line' }, e.text);
  if (el && instant) el.classList.add('instant');
  return el;
}

async function pump() {
  if (playing) return;
  playing = true;
  $('#cbZone')?.classList.add('busy');
  while (queue.length) {
    const e = queue.shift();
    try { await step(e); } catch (err) { console.error(err); }
  }
  playing = false;
  if (!root?.isConnected) return flush();
  $('#cbZone').classList.remove('busy');
  ctlSig = '';
  render();
  flush();
}
function flush() { const w = waiters; waiters = []; w.forEach(r => r()); }

async function step(e) {
  const log = $('#cbLog');
  switch (e.kind) {
    case 'clear':
      [...log.children].forEach(x => x.classList.add('gone'));
      await wait(260); log.replaceChildren(); return;
    case 'art': log.append(logEl(e)); scrollEnd(); return wait(450);
    case 'say': log.append(logEl(e)); scrollEnd(); return wait(Math.min(1300, 380 + e.text.length * 24));
    case 'sys': log.append(logEl(e)); scrollEnd(); return wait(420);
    case 'cast': cast(e.text); return wait(320);
    case 'hp': {
      const seatEl = C?.mode === 'wager' ? $(`#cbZone .seat[data-pc="${e.pc}"]`) : null;
      if (seatEl) seatEl.classList.add('settling');
      showHp[e.pc] = (showHp[e.pc] ?? 0) + e.d;
      bumpHp(e.pc, e.d > 0);
      if (seatEl && e.d !== 0) {
        const fl = h('div', { class: 'hp-float ' + (e.d > 0 ? 'pos' : 'neg') }, (e.d > 0 ? '+' : '−') + Math.abs(e.d));
        seatEl.append(fl);
        setTimeout(() => fl.remove(), 1150);
      }
      if (C?.mode === 'wager') { const t = $('#cbTotal'); if (t) { t.textContent = total(); replay(t, e.d > 0 ? 'bump' : 'drop'); } }
      if (e.d < 0) { const s = V?.sfx?.hurt; hurt(-e.d, { sound: s && { ...s, src: ctx.asset(s.src) }, volume: volume() }); }
      await wait(C?.mode === 'wager' ? 880 : (e.d < 0 ? 420 : 300));
      if (seatEl) seatEl.classList.remove('settling');
      return;
    }
    case 'foe': showFoe = (showFoe ?? 0) + e.d; foeShow(true); return wait(520);
    case 'banner': return banner(e);
    case 'roll': return roll(e.pc, e.v);
    case 'die': return roll(e.pc, e.v, true);
  }
}
function scrollEnd() { setTimeout(() => $('#cbLog')?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60); }

// 横幅：屏幕中间弹出“技能/判定 · 名字 · 效果”，随后缩小飞入历史记录；若带 fx（如行动前达标线变更）走标准生效演出
async function flyBannerToLog(B) {
  const log = $('#cbLog');
  const r1 = B.getBoundingClientRect();
  const r2 = log?.getBoundingClientRect();
  if (r2 && r1.width) {
    const dx = (r2.left + r2.width / 2) - (r1.left + r1.width / 2);
    const dy = (r2.top + 26) - (r1.top + r1.height / 2);
    B.style.transition = 'transform .55s ease, opacity .55s ease';
    B.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.22)`;
    B.style.opacity = '0.12';
  }
  await wait(580);
  B.classList.remove('show');
  B.style.transition = '';
  B.style.transform = '';
  B.style.opacity = '';
}

async function banner(e) {
  const B = $('#cbBanner'), b = e.banner;
  const nameEl = B.querySelector('.sb-name');
  B.querySelector('.sb-kind').textContent = b.kind || '';
  nameEl.textContent = b.swap ? (b.note || '') : (b.name || '');
  B.querySelector('.sb-note').textContent = b.swap ? (b.name || '') : (b.note || '');
  // 亮答案横幅分两段出：先只出种类和下面的角色名，选项大字藏着，停一拍才渐入
  nameEl.classList.toggle('pre', !!b.swap);
  B.classList.remove('show'); void B.offsetWidth; B.classList.add('show');
  if (e.fx?.target === 'goal') {
    await wait(1150);
    const chip = $('#cbGoalChip');
    if (chip) chip.classList.add('cb-fx-hit');
    if (root) root.classList.add('fxshake');
    const from = e.fx.from, to = e.fx.to, steps = 10;
    for (let i = 1; i <= steps; i++) {
      showGoal = Math.round(from + (to - from) * (i / steps));
      const num = $('#cbGoalNum');
      if (num) num.textContent = showGoal;
      await wait(55);
    }
    showGoal = to;
    await wait(300);
    if (chip) chip.classList.remove('cb-fx-hit');
    if (root) root.classList.remove('fxshake');
    await flyBannerToLog(B);
    await wait(120);
    return;
  }
  if (b.swap) {
    await wait(1500);
    nameEl.classList.remove('pre');
    await wait(1400); // 选项渐入 .5s，再停 .9s 才收
  } else await wait(1250);
  await flyBannerToLog(B);
  await wait(120);
  for (const i of e.slots || []) {
    const el = $(`#cbZone .hole[data-i="${i}"]`);
    if (el) { el.classList.add('excluded'); replay(el, 'just-ex'); }
    const hl = $(`#cbZone .h-host[data-i="${i}"]`);
    if (hl) hl.classList.add('out');
    await wait(520);
  }
  if (C?.mode === 'quiz' && e.pc) {
    const col = $(`#cbZone .ans-col[data-pc="${e.pc}"]`);
    if (col) { col.querySelector('.col-body')?.replaceChildren(h('div', { class: 'ans-chip flip' }, b.note)); }
    await wait(300);
  }
}

// 掷骰：押骰时在各自的座位上掷；别处（例如见底时赌一把）在屏幕中间掷
async function roll(pc, vals, tray = false) {
  let row = !tray && $(`#cbZone .seat[data-pc="${pc}"] .dice-row`);
  let box = null;
  if (!row) {
    box = $('#cbDiceTray');
    row = h('div', { class: 'dice-row' });
    box.replaceChildren(h('div', { class: 'tray-name' }, nameOf(pc)), row);
    box.classList.add('show');
  }
  while (row.children.length < vals.length) row.append(makeDie());
  while (row.children.length > vals.length) row.lastChild.remove();
  await Promise.all(vals.map((v, i) => rollDie(row.children[i], v)));
  await wait(box ? 700 : 250);
  if (box) { box.classList.remove('show'); await wait(250); }
}

// ---------- 按钮区：玩法各自的 ----------
// 还没播到的东西（排掉的洞、亮的答案、骰子）先不画出来
function masks() {
  const ex = new Set(), shown = new Set(), rolls = new Set();
  for (const e of queue) {
    if (e.kind === 'banner') { (e.slots || []).forEach(i => ex.add(i)); if (e.pc) shown.add(e.pc); }
    if (e.kind === 'roll') rolls.add(e.pc);
  }
  return { ex, shown, rolls };
}

function render() {
  if (!C || !root) return;
  status();
  foeBar();
  const M = masks();
  const sig = JSON.stringify([C.mode, C.slots, C.quiz, C.wager, C.out, C.prompt && !playing, C.prop, C.actives?.map(a => [a.id, a.mine]), C.tools?.map(t => [t.id, t.live]), ctx.host ? C.host?.map : null, playing ? 'p' : '', [...M.ex], [...M.shown], [...M.rolls]]);
  if (sig !== ctlSig) {
    ctlSig = sig;
    const z = $('#cbZone');
    // 换了一步（换人、换题、换回合）才让按钮重新弹进来；同一步里刷新不重放
    const zk = [C.mode, C.slots?.phase, C.slots?.round, C.slots?.fighter, C.quiz?.phase, C.quiz?.round, C.wager?.round, C.wager?.phase, C.wager?.cur].join('|');
    const stepChanged = zk !== zoneKey;
    z.classList.toggle('enter', stepChanged);
    zoneKey = zk;
    if (C.out && !playing) z.replaceChildren(); // 打完了：只留记录，等主持人往下走
    else if (C.mode === 'slots') slots(z, M);
    else if (C.mode === 'quiz') quiz(z, M);
    else if (C.mode === 'wager') wager(z, M);
    roundHead();
    nextRow();
    prompt();
    propBar();
    if (stepChanged && !playing && !C.out) {
      if (C.mode === 'slots') setTimeout(() => $('#cbZone')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      else if (C.mode === 'quiz' && C.quiz?.q) setTimeout(() => $('.q-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
      else if (C.mode === 'wager' && C.wager?.phase === 'vote') setTimeout(() => $('#cbRound')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    }
  }
  items();
  skills();
  if (ctx.host) hostPanel();
}

// 先点选、再点「确定」才算数
function confirmRow() { return h('div', { class: 'confirm-row' }, h('button', { class: 'btn big press' })); }
function pick(zone, el, label, send) {
  tap(el, () => {
    if (zone.classList.contains('busy') || zone.classList.contains('sending')) return;
    zone.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
    el.classList.add('sel');
    const row = zone.querySelector('.confirm-row'), b = row.firstChild;
    b.textContent = label;
    b.onpointerup = ev => {
      if (ev.button > 0 || zone.classList.contains('busy') || zone.classList.contains('sending')) return;
      zone.classList.add('sending');
      send().finally(() => zone.classList.remove('sending'));
    };
    if (!row.classList.contains('show')) row.classList.add('show'); else replay(b, 'pop');
  });
}

// 挑洞：先选出战的人，再挑洞
function slots(z, M) {
  const S = C.slots;
  if (S.phase === 'choose' && S.choose) {
    const cards = S.choose.map((p, i) => {
      const can = S.canChoose && p.state === 'ok';
      const c = h('div', { class: 'pick-card' + (p.state !== 'ok' ? ' off ' + p.state : '') + (p.votedByMe ? ' voted' : '') + (can ? ' press' : ' locked'), style: { animationDelay: i * 0.12 + 's' } },
        p.votes > 0 ? h('span', { class: 'vote-badge' }, `${p.votes} 票`) : '',
        h('div', { class: 'p-name' }, p.name), h('div', { class: 'p-hp' }, '♥ ' + p.hp),
        p.state === 'benched' ? h('div', { class: 'p-tag' }, L().benched) : p.state === 'down' ? h('div', { class: 'p-tag' }, L().down) : '');
      if (can) pick(z, c, fill(L().confirmFighter, { pc: p.name }), () => ctx.send('slots.fighter', { pc: p.pc }));
      return c;
    });
    const vt = S.vote;
    const stat = vt?.need ? h('div', { class: 'vote-stat' + (vt.tie ? ' tie' : '') },
      vt.tie && vt.cast === 0 ? '平票，请重新投票'
        : vt.mine ? [h('span', {}, `已投票 ${vt.cast} / ${vt.total} `), h('span', { class: 'dots' }, h('i'), h('i'), h('i'))]
          : `投票 ${vt.cast} / ${vt.total}`) : '';
    z.replaceChildren(h('div', { class: 'zone-head' }, L().pickFighter || ''), stat, h('div', { class: 'pick-grid' }, cards), confirmRow());
    return;
  }
  const ex = new Set(S.excluded.filter(i => !M.ex.has(i))), picked = new Set(S.picked);
  const hostMap = ctx.host ? C.host?.map : null;
  const holes = Array.from({ length: S.count }, (_, i) => {
    const out = ex.has(i);
    const lock = S.same != null ? i !== S.same : picked.has(i);
    const can = S.mine && !out && !lock;
    // 配图是一排洞的全景：每一格只露出它自己那一段
    const art = S.slotArt ? h('div', { class: 'h-art', style: { backgroundImage: `url("${ctx.asset(S.slotArt)}")`, backgroundPosition: `${S.count > 1 ? (i / (S.count - 1)) * 92 + 4 : 50}% 58%` } }) : '';
    const el = h('div', { class: 'hole' + (out ? ' excluded' : '') + (picked.has(i) ? ' picked' : '') + (can ? ' press' : ' locked'), 'data-i': i, style: { animationDelay: i * 0.08 + 's' } },
      art, h('div', { class: 'h-no' }, fill(L().slot, { n: i + 1 })));
    if (can) pick(z, el, fill(L().confirmSlot, { n: i + 1 }), () => ctx.send('slots.hit', { slot: i }));
    const hm = hostMap?.[i];
    if (!hm) return el;
    const info = h('div', {
      class: 'h-host' + (out ? ' out' : '') + (picked.has(i) ? ' picked' : ''),
      'data-i': i,
      style: { animationDelay: i * 0.08 + 's' },
    }, `${hm.name}${out ? C.host.ex : ''}${picked.has(i) ? C.host.pk : ''}`);
    return h('div', { class: 'hole-col' }, el, info);
  });
  z.replaceChildren(S.hud ? h('div', { class: 'fight-hud' }, S.hud, S.picksLeft > 1 ? h('span', { class: 'hud-n' }, ' ×' + S.picksLeft) : '') : '',
    h('div', { class: 'holes' }, holes), S.mine ? confirmRow() : '');
}

// 默契问答：一题一张卡，三个人各一栏作答；亮答案时一栏栏翻开
function quiz(z, M) {
  const Q = C.quiz;
  const kids = [];
  const revealed = Q.phase === 'shown' || Q.phase === 'baike'; // 百科卡阶段：答案已亮完
  if (Q.q) kids.push(h('div', { class: 'q-card' }, h('div', { class: 'q-no' }, Q.q.no), h('div', { class: 'q-text' }, Q.q.text)));
  // 主持人先看：小知识题的正确答案与百科，只在主持人这份视图里有
  if (Q.hostKnow) kids.push(h('div', { class: 'host-know' },
    h('span', { class: 'hk-tag' }, L().peek), h('b', {}, `${L().answer} ${Q.hostKnow.key} · ${Q.hostKnow.text}`),
    h('span', { class: 'hk-body' }, Q.hostKnow.body), h('span', { class: 'hk-src' }, Q.hostKnow.src)));
  if (Q.q) {
    kids.push(h('div', { class: 'ans-board' }, Q.cols.map(col => {
      const body = h('div', { class: 'col-body' });
      const hide = M.shown.has(col.pc);
      if (col.state === 'down') body.append(h('div', { class: 'col-off' }, L().down));
      else if (col.answer != null && !(hide && revealed)) {
        const o = Q.q.opts[col.answer];
        if (ctx.host && !revealed) body.append(h('div', { class: 'col-done host-see' }, `${L().answered} · ${o.key} ${o.text}`));
        else body.append(h('div', { class: 'ans-chip' + (revealed ? '' : ' mine') }, o.key + ' · ' + o.text));
      } else if (col.mine) {
        const opts = Q.q.opts.map(o => {
          const b = h('button', { class: 'opt-btn press' }, h('b', {}, o.key), ' ', o.text);
          pick(body, b, fill(L().confirmOpt, { key: o.key }), () => ctx.send('quiz.answer', { opt: o.i }));
          return b;
        });
        body.append(...opts, confirmRow());
      } else if (col.state === 'done') body.append(h('div', { class: 'col-done' }, L().answered));
      else body.append(h('div', { class: 'col-wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
      return h('div', { class: 'ans-col' + (col.mine ? ' mine' : '') + (col.state !== 'answer' ? ' ' + col.state : ''), 'data-pc': col.pc },
        h('div', { class: 'col-name' }, col.name), body);
    })));
  }
  // 百科卡：小知识题结算后浮现，停留到主持人点下一题
  if (Q.baike) kids.push(h('div', { class: 'baike-card' },
    h('div', { class: 'baike-head' }, h('span', { class: 'baike-ans' }, `${L().answer} ${Q.baike.key} · ${Q.baike.text}`), h('span', { class: 'baike-src' }, Q.baike.src)),
    h('div', { class: 'baike-body' }, Q.baike.body)));
  const row = h('div', { class: 'q-ctl' });
  if (Q.next) row.append(tap(h('button', { class: 'btn big press' }, Q.next), ev => { const b = ev.currentTarget; if (playing || b.disabled) return; b.disabled = true; ctx.send('quiz.next').then(r => { if (r?.error) b.disabled = false; }); }));
  kids.push(row);
  const nr = Q.nextReady;
  if (nr?.mine) kids.push(h('div', { class: 'vote-stat' }, h('span', {}, `已确认 ${nr.cast} / ${nr.total} `), h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
  else if (nr && nr.cast > 0) kids.push(h('div', { class: 'vote-stat' }, `已确认 ${nr.cast} / ${nr.total}`));
  z.replaceChildren(...kids);
}

// 押骰：回合头三行；每人一个座位（骰子、押什么、押多少）；轮到谁谁掷
function roundHead() {
  const box = $('#cbRound');
  if (C.mode !== 'wager') { box.replaceChildren(); return; }
  const W = C.wager;
  const kids = W.head.map((t, i) => h('div', { class: 'rh-line', style: { animationDelay: i * 0.12 + 's' } }, t));
  if (W.bet?.total > 0) kids.push(h('div', { class: 'rh-bet' }, (L().bet || '赌注') + ' ', h('b', {}, W.bet.total)));
  box.replaceChildren(...kids);
}

function wager(z, M) {
  const W = C.wager;
  if (bet.round !== W.round) bet = { choice: null, stake: null, round: W.round };
  const seats = W.seats.map(s => {
    const dice = h('div', { class: 'dice-row' });
    if (!s.down) for (let i = 0; i < W.dice; i++) dice.append(s.dice && !M.rolls.has(s.pc) && s.dice[i] ? makeDie(s.dice[i]) : makeDie());
    const ctl = h('div', { class: 'seat-ctl' });
    if (s.mineVote) seatVote(ctl, W, s);
    let line = '';
    if (s.down) line = L().down;
    else if (s.vote) line = s.vote.ok ? L().okDone : `${W.choices?.find(c => c.v === s.vote.v)?.label || ''} · ${s.vote.stake}`;
    else if (s.voted) line = L().voted;
    else if (W.cur === s.pc && W.phase === 'roll' && !W.mineRoll) line = fill(L().watching, { pc: s.name });
    if (W.cur === s.pc && W.mineRoll) seatRoll(ctl, W);
    return h('div', { class: 'seat' + (s.down ? ' dead' : '') + (W.cur === s.pc ? ' active-turn' : '') + (s.mineVote || (W.cur === s.pc && W.mineRoll) ? ' mine' : ''), 'data-pc': s.pc },
      h('div', { class: 'seat-name' }, s.name), h('div', { class: 'seat-hp' }, '♥ ', h('b', { 'data-hp': s.pc }, Math.max(0, showHp[s.pc] ?? s.hp))),
      dice, ctl, h('div', { class: 'seat-line' }, line));
  });
  const kids = [h('div', { class: 'table-wrap' }, h('div', { class: 'seats' }, seats))];
  // 主持人工具行（复活 / 回溯）：只有主持人视图里有 hostTools，玩家端根本看不到
  const HT = ctx.host && W.hostTools;
  if (HT && (HT.revive.length || HT.canRewind)) {
    const send = (type, args, b) => { if (playing || b.disabled) return; b.disabled = true; ctx.send(type, args).then(r => { if (r?.error) b.disabled = false; }); };
    const row = h('div', { class: 'host-tools' }, h('span', { class: 'ht-title' }, L().hostTools || '主持人工具'));
    for (const r of HT.revive) {
      const b = h('button', { class: 'btn ghost press' }, `${L().revive || '复活'} ${r.name}`);
      row.append(tap(b, () => send('combat.hostRevive', { pc: r.pc }, b)));
    }
    if (HT.canRewind) {
      const b = h('button', { class: 'btn ghost press' }, L().rewind || '回溯本回合');
      row.append(tap(b, () => send('combat.hostRewind', {}, b)));
    }
    kids.push(row);
  }
  z.replaceChildren(...kids);
}

function seatVote(ctl, W, s) {
  const send = (args, b) => { if (playing || b.disabled) return; b.disabled = true; ctx.send('wager.vote', args).then(r => { if (r?.error) b.disabled = false; }); };
  if (!W.choices) {
    const b = h('button', { class: 'btn press' }, L().ok);
    ctl.append(tap(b, () => send({}, b)));
    return;
  }
  const max = s.hp;
  if (bet.stake == null || bet.stake > max) bet.stake = Math.max(1, Math.min(10, max));
  const chips = h('div', { class: 'chips' }, W.choices.map(c => {
    const el = h('button', { class: 'chip press' + (bet.choice === c.v ? ' sel' : '') }, c.label);
    return tap(el, () => { bet.choice = c.v; chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('sel', x === el)); replay(el, 'pop'); go.disabled = false; });
  }));
  const go = h('button', { class: 'btn press', disabled: !bet.choice }, L().vote);
  if (W.allin) { // 强制全押：只选押法，注额就是全部生命
    tap(go, () => bet.choice && send({ choice: bet.choice }, go));
    ctl.append(chips, h('div', { class: 'stake-allin' }, L().allin), go);
    return;
  }
  const num = h('span', { class: 'stake-num' }, bet.stake);
  const set = n => { bet.stake = Math.max(1, Math.min(max, n)); num.textContent = bet.stake; replay(num, 'bump'); };
  const sb = (t, fn, wide) => tap(h('button', { class: 'stake-btn press' + (wide ? ' wide' : '') }, t), fn);
  tap(go, () => bet.choice && send({ choice: bet.choice, stake: bet.stake }, go));
  ctl.append(chips,
    W.min > 0 ? h('div', { class: 'stake-min' }, fill(L().minBet, { n: W.min })) : '',
    h('div', { class: 'stake-row' }, sb('−10', () => set(bet.stake - 10)), sb('−1', () => set(bet.stake - 1)), num, sb('+1', () => set(bet.stake + 1)), sb('+10', () => set(bet.stake + 10)), sb(L().all, () => set(max), true)), go);
}

function seatRoll(ctl, W) {
  const send = (args, b) => { if (playing || b.disabled) return; b.disabled = true; ctx.send('wager.roll', args).then(r => { if (r?.error) b.disabled = false; }); };
  if (!W.fix) { const b = h('button', { class: 'btn big press roll' }, L().roll); ctl.append(tap(b, () => send({}, b))); return; }
  let face = null;
  const go = h('button', { class: 'btn press', disabled: true }, L().fix);
  const chips = h('div', { class: 'chips' }, [1, 2, 3, 4, 5, 6].map(n => {
    const el = h('button', { class: 'chip face-chip press' }, String(n));
    return tap(el, () => { face = n; chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('sel', x === el)); replay(el, 'pop'); go.disabled = false; });
  }));
  tap(go, () => face && send({ face }, go));
  ctl.append(chips, go);
}

// ---------- 下一步：下一回合 / 打完了主持人按继续 ----------
function nextRow() {
  const z = $('#cbNext');
  if (playing) { z.replaceChildren(); return; }
  if (C.out) {
    z.replaceChildren(ctx.host
      ? tap(h('button', { class: 'btn big press' }, '继 续'), ev => { ev.currentTarget.disabled = true; ctx.send('stage.next'); })
      : h('div', { class: 'cb-wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
    return;
  }
  if (C.mode === 'wager' && (C.wager.next || C.wager.nextReady?.mine)) {
    const nr = C.wager.nextReady;
    const kids = [];
    if (C.wager.next) {
      const b = h('button', { class: 'btn big press' }, L().next);
      kids.push(tap(b, () => { if (playing || b.disabled) return; b.disabled = true; ctx.send('wager.next').then(r => { if (r?.error) b.disabled = false; }); }));
      if (nr && nr.cast > 0) kids.push(h('div', { class: 'vote-stat' }, `已确认 ${nr.cast} / ${nr.total}`));
    } else if (nr?.mine) {
      kids.push(h('div', { class: 'vote-stat' }, h('span', {}, `已确认 ${nr.cast} / ${nr.total} `), h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
    }
    z.replaceChildren(...kids);
    return;
  }
  z.replaceChildren();
}

// ---------- 等人拍板：技能卡 + 一句话 + 用 / 不用 ----------
function prompt() {
  const P = C.prompt, m = $('#cbModal');
  if (!P || playing || C.out) { if (m.classList.contains('lock')) { m.classList.remove('lock'); closeModal(); } return; }
  const kids = [P.card ? cardEl(P.card) : '', h('div', { class: 'pm-line' }, P.line || '')];
  if (P.mine) {
    const yes = h('button', { class: 'btn big press' }, P.yes), no = h('button', { class: 'btn ghost press' }, P.no);
    const ans = (v, b) => { if (b.disabled) return; yes.disabled = no.disabled = true; ctx.send('combat.prompt', { yes: v }).then(r => { if (r?.error) yes.disabled = no.disabled = false; }); };
    kids.push(h('div', { class: 'pm-btns' }, tap(yes, () => ans(true, yes)), tap(no, () => ans(false, no))));
  } else kids.push(h('div', { class: 'pm-wait' }, P.who + ' ', h('span', { class: 'dots' }, h('i'), h('i'), h('i'))));
  openModal(kids, true);
}

// ---------- 提案投票栏：有人想用主动技能 / 道具，全员同意才执行（10 秒，超时作废） ----------
let propSig = '', propTimer = null;
function propBar() {
  const bar = $('#cbProp'), P = C.prop;
  const sig = P ? JSON.stringify([P.id, P.votes, P.canVote]) : '';
  if (sig === propSig) return;
  propSig = sig;
  clearInterval(propTimer); propTimer = null;
  if (!P) { bar.replaceChildren(); bar.classList.remove('show'); return; }
  const rows = Object.entries(P.votes).map(([pc, x]) => {
    const st = x === true ? h('span', { class: 'v-st ok' }, L().agree || '同意')
      : x === false ? h('span', { class: 'v-st no' }, L().reject || '拒绝')
        : h('span', { class: 'v-st' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')));
    return h('div', { class: 'v-row' + (pc === me() ? ' me' : '') }, h('span', { class: 'v-name' }, nameOf(pc)), st);
  });
  const btns = P.canVote ? h('span', { class: 'v-btns' },
    tap(h('button', { class: 'v-agree press' }, L().agree || '同意'), ev => { const b = ev.currentTarget; b.disabled = true; ctx.send('combat.vote', { id: P.id, yes: true }).then(r => { if (r?.error) b.disabled = false; }); }),
    tap(h('button', { class: 'v-reject press' }, L().reject || '拒绝'), ev => { const b = ev.currentTarget; b.disabled = true; ctx.send('combat.vote', { id: P.id, yes: false }).then(r => { if (r?.error) b.disabled = false; }); })) : '';
  bar.replaceChildren(
    h('div', { class: 'cp-top' }, h('span', { class: 'cp-cd', id: 'cbPropCd' }), h('div', { class: 'cp-track' }, h('div', { id: 'cbPropFill' }))),
    h('div', { class: 'cp-main' }, h('div', { class: 'cp-title' }, fill(L().propWant || '{pc} 想要使用 {name}', { pc: P.byName, name: P.name })), h('div', { class: 'cp-rows' }, rows), btns));
  bar.classList.add('show');
  if (P.deadline) {
    const skew = Date.now() - (V?.now || Date.now()), total = 10000;
    const tick = () => {
      const left = Math.max(0, P.deadline + skew - Date.now());
      const cd = $('#cbPropCd'), fl = $('#cbPropFill');
      if (cd) cd.textContent = String(Math.ceil(left / 1000));
      if (fl) fl.style.width = Math.min(100, (left / total) * 100) + '%';
    };
    tick(); propTimer = setInterval(tick, 100);
  }
}

// 点开技能 / 道具的详情卡：是主动项、当前可用、且我有权发起时，卡上有「使用」按钮
function openSkillCard(pc, c, kitId) {
  const kids = [cardEl(c)];
  const a = (C.actives || []).find(x => x.by === kitId && x.pc === pc);
  if (a?.mine) {
    const b = h('button', { class: 'btn big press' }, a.label);
    kids.push(tap(b, () => { b.disabled = true; closeModal(); ctx.send('combat.propose', { kind: a.kind, id: a.id }); }));
  }
  openModal(kids);
}

// ---------- 道具栏：自己的食物（吃了回血）和战斗里能拿出来用的道具 ----------
let itemSig = '', propToolSeen = '';
function items() {
  const bar = $('#cbItems');
  const mine = (me() && V.kit?.[me()]?.items) || [];
  const tools = C.out ? [] : C.tools || [];
  const sig = JSON.stringify([mine.map(i => i.id + i.usable), tools.map(t => [t.id, t.live]), (C.actives || []).map(a => [a.id, a.mine]), !!C.out, (C.people.find(p => p.pc === me()) || {}).down]);
  if (sig === itemSig) return;
  itemSig = sig;
  const down = C.people.find(p => p.pc === me())?.down;
  const list = [
    ...tools.map(t => tap(h('button', { class: 'item-card tool press' + (t.live ? '' : ' off') }, h('span', {}, t.name)), () => t.live && !playing && toolPick(t))),
    ...mine.filter(i => !(C.tools || []).some(t => t.card?.id === i.id)).map(it => tap(h('button', { class: 'item-card press' + (it.usable && !down && !C.out ? ' usable' : '') }, img(it.art), h('span', {}, it.name)), e => {
      // 主动道具（例如放大缩小灯）：点开详情卡，卡上发起提案
      const a = (C.actives || []).find(x => x.by === it.id && x.pc === me());
      if (a) return openSkillCard(me(), { name: it.name, grade: it.grade, text: it.desc, art: it.art }, it.id);
      if (it.usable && !down && !C.out && !playing) return ctx.send('kit.use', { item: it.id });
      floatTip(e.clientX, e.clientY, it.desc);
    })),
  ];
  bar.classList.toggle('show', list.length > 0);
  bar.replaceChildren(...list);
  // 提案刚通过的道具：直接进选目标（关掉弹窗重进、或本人没在场时不打扰）
  const approved = tools.find(t => t.live);
  if (!approved) propToolSeen = '';
  else if (!playing && propToolSeen !== approved.id && !$('#cbModal').classList.contains('show')) { propToolSeen = approved.id; toolPick(approved); }
}
function toolPick(t) {
  openModal([cardEl(t.card), h('div', { class: 'tool-targets' }, t.targets.map(x => tap(h('button', { class: 'btn press' }, x.label), ev => {
    ev.currentTarget.disabled = true; closeModal(); ctx.send('combat.tool', { tool: t.id, target: x.id });
  }))), tap(h('button', { class: 'btn ghost press' }, L().toolCancel || '✕'), closeModal)]);
}

// ---------- 技能栏：三个人各自的技能和道具（道具用不同底色区分），点开看 ----------
let skillSig = '';
function skills() {
  const K = V.kit || {};
  const sig = JSON.stringify(Object.entries(K).map(([pc, x]) => [pc, x.skills.map(s => s.id), x.items.map(i => i.id)]));
  if (sig === skillSig) return;
  skillSig = sig;
  const rows = Object.entries(K).filter(([, x]) => x.skills.length || x.items.length).map(([pc, x]) => h('div', { class: 'sp-row' }, h('span', { class: 'sp-who' }, nameOf(pc)),
    h('span', { class: 'sp-list' }, [
      ...x.skills.map(s => tap(h('button', { class: 'sp-skill press' }, img(s.art), s.name), () => openSkillCard(pc, { name: s.name, grade: s.badge || s.grade, text: s.effect, art: s.art }, s.id))),
      ...x.items.map(it => tap(h('button', { class: 'sp-skill is-item press' }, img(it.art), it.name), () => openSkillCard(pc, { name: it.name, grade: it.grade, text: it.desc, art: it.art }, it.id))),
    ])));
  $('#cbSkills').classList.toggle('show', rows.length > 0);
  $('#cbSkills').replaceChildren(...rows);
}

function cardEl(c) {
  return h('div', { class: 'skill-card' + (c.art ? ' item-big' : '') }, c.art ? img(c.art, 'ib-img') : '',
    h('div', {}, h('span', { class: 'sk-grade' }, c.grade || ''), h('span', { class: 'sk-name' }, c.name), h('div', { class: 'sk-eff' }, c.text || '')));
}

function floatTip(x, y, text) {
  const t = h('div', { class: 'float-tip', style: { left: x + 'px', top: y + 'px' } }, text);
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 350); }, 2000);
}

// ---------- 主持人面板：实况（洞的布局 / 题库进度 / 合计）、备忘 ----------
let hostSig = '';
function hostPanel() {
  const H = V.combat.host;
  if (!H) return;
  const sig = JSON.stringify([
    H,
    C.mode === 'slots' ? [C.slots?.phase, !!C.out] : null,
    C.mode === 'quiz' ? [C.quiz?.cols, C.quiz?.q?.no] : null,
    C.mode === 'wager' ? [C.wager?.seats, C.wager?.choices] : null,
  ]);
  if (sig === hostSig) return;
  hostSig = sig;
  const live = [];
  if (H.map) {
    if (!(C.mode === 'slots' && C.slots?.phase === 'hit' && !C.out)) {
      live.push(h('div', { class: 'hp-map' }, H.map.map(x => h('span', { class: 'hp-hole' + (x.out ? ' out' : '') + (x.picked ? ' picked' : '') }, `${x.i + 1} · ${x.name}${x.out ? H.ex : ''}${x.picked ? H.pk : ''}`))));
    }
  } else if (C.mode === 'slots') live.push(h('div', { class: 'hp-row' }, H.none || ''));
  if (H.deck) live.push(h('div', { class: 'hp-row' }, H.deck));
  if (C.mode === 'quiz') live.push(h('div', { class: 'hp-row' }, C.quiz.cols.map(c => c.name + '：' + (c.answer != null && C.quiz.q ? C.quiz.q.opts[c.answer].key : c.state === 'answer' ? L().wait : c.state === 'done' ? L().live : L().down)).join('　')));
  if (C.mode === 'wager') live.push(h('div', { class: 'hp-row' }, C.wager.seats.map(s => s.name + '：' + (s.vote ? (s.vote.ok ? L().okDone : (C.wager.choices?.find(c => c.v === s.vote.v)?.label || '') + ' · ' + s.vote.stake) : s.down ? L().down : '—')).join('　')));
  $('#cbHost').replaceChildren(live.length ? h('div', { class: 'hp-title' }, H.title || '') : '', ...live,
    H.notes?.length ? h('div', { class: 'hp-title' }, H.judge || '') : '', ...(H.notes || []).map(n => h('div', { class: 'hp-note' }, n)));
}

// ---------- 弹层 ----------
function openModal(kids, lock = false) {
  $('#cmCard').replaceChildren(...kids, lock ? '' : tap(h('button', { class: 'am-close press', 'aria-label': '关闭' }, '✕'), closeModal));
  const m = $('#cbModal');
  m.classList.toggle('lock', lock);
  if (!m.classList.contains('show')) { m.classList.add('show'); replay($('#cmCard'), 'in'); }
}
function closeModal() { $('#cbModal')?.classList.remove('show', 'lock'); }

