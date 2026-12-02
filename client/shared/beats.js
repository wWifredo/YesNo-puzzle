// 播节拍：叙述先出在屏幕中上（墨水洇开），系统播报最后出在右上角（果冻回弹滑入），大字卡盖在最上面。
// 顺序由服务器排好，这里只排队播放，不改字、不加前缀。

import { $, h, wait } from './dom.js';

const queue = [];
let busy = false;
let idleWaiters = [];

// 等手上的节拍全部播完（换场景前用：先让玩家看完这一幕，再切下一幕）
export function idle() {
  return busy ? new Promise(r => idleWaiters.push(r)) : Promise.resolve();
}

export function play(beats, hooks = {}) {
  for (const b of beats) queue.push([b, hooks]);
  if (!busy) run();
}

async function run() {
  busy = true;
  while (queue.length) {
    const [b, hooks] = queue.shift();
    try {
      // 先让画面上的动画走完（例如藏匿时的转盘和锤子）
      if (hooks.before) await hooks.before(b);
      if (b.narr) await narrate(b.narr);
      if (b.cast?.length) await castAll(b.cast);
      if (b.big) await bigCard(b.big);
      hooks.after?.(b);
    } catch (e) { console.error(e); }
  }
  busy = false;
  const w = idleWaiters; idleWaiters = [];
  w.forEach(r => r());
}

// 叙述：中上方，一句一句洇开；也记进笔记里
export async function narrate(text) {
  const box = $('#narr');
  if (!box) return;
  const el = h('div', { class: 'narr-line' }, text);
  box.append(el);
  log(text);
  const live = [...box.children].filter(x => !x.classList.contains('out'));
  for (const old of live.slice(0, -3)) { old.classList.add('out'); setTimeout(() => old.remove(), 900); }
  requestAnimationFrame(() => el.classList.add('in'));
  const stay = Math.min(9000, 2600 + text.length * 90);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 900); }, stay);
  await wait(Math.min(1400, 500 + text.length * 25));
}

// 系统播报：右上角，一条一条弹进来
export async function castAll(list) {
  for (const t of list) { cast(t); await wait(320); }
}
export function cast(text) {
  const box = $('#cast');
  if (!box || !text) return;
  const el = h('div', { class: 'cast-item' }, text);
  box.prepend(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4200);
}

// 大字卡：点一下收起（一秒内不响应，防误触）
export function bigCard(big) {
  return new Promise(done => {
    const root = $('#bigClue');
    if (!root) return done();
    $('#bcTitle').textContent = big.title || '';
    $('#bcSub').textContent = big.sub || '';
    root.classList.add('show');
    const t0 = Date.now();
    let closed = false;
    const close = () => {
      if (closed || Date.now() - t0 < 1000) return;
      closed = true;
      root.removeEventListener('pointerup', close);
      document.removeEventListener('keydown', key);
      root.classList.remove('show');
      setTimeout(done, 200);
    };
    const key = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') close(); };
    root.addEventListener('pointerup', close);
    document.addEventListener('keydown', key);
    // 主持人那边不挡着：几秒后自己收起；玩家那边久了没点也收起，免得后面的节拍一直排队
    setTimeout(close, document.body.classList.contains('host-on') ? 2600 : 12000);
  });
}

// 笔记：叙述留个底，随时回看
export function log(text) {
  const box = $('#log');
  if (!box) return;
  box.prepend(h('div', { class: 'log-line' }, text));
}

let toastT = null;
export function toast(text) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2400);
}
