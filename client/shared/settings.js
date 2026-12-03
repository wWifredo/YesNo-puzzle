// 设置：右下角一个只有图标的按钮，里面是键位表。
// 背景音乐：默认就放；旁边一个音乐按钮（跳动的音柱），点开就是音量。
// 复用同一个 Audio 元素并监听 click / touchend / pointerdown / keydown，确保 iOS / iPadOS Safari 与移动端浏览器首次轻触即可解锁且跨章续播。

import { h, tap } from './dom.js';

const player = new Audio();
player.loop = true;
player.preload = 'auto';

let want = null, curSrc = null, vol = 0.5, blocked = false, last = 0.5, fadeId = 0, onState = () => {};
try { vol = Number(localStorage.getItem('game.vol') ?? 0.5); last = vol || 0.5; } catch {}
player.muted = vol === 0;
try { player.volume = vol; } catch {}

function normSrc(s) {
  if (!s) return null;
  try { return encodeURI(decodeURI(s)); } catch { return encodeURI(s); }
}

// 音效跟背景音乐用同一个音量
export const volume = () => vol;

export function setBgm(src) {
  const next = normSrc(src);
  want = next;
  if (!next) {
    curSrc = null;
    if (!player.paused) fade(0, 500, () => { if (!want) player.pause(); onState(); });
    else onState();
    return;
  }
  if (curSrc === next) {
    if (player.paused && vol > 0) tryPlay();
    return;
  }
  const startNext = () => {
    if (want !== next) return;
    curSrc = next;
    player.src = next;
    player.muted = vol === 0;
    try { player.volume = 0; } catch {}
    if (vol > 0) tryPlay();
    else onState();
  };
  if (curSrc && !player.paused) fade(0, 350, startNext);
  else startNext();
}

function tryPlay() {
  if (!want || !curSrc) return;
  player.muted = vol === 0;
  const p = player.play();
  if (!p || typeof p.then !== 'function') { blocked = false; fade(vol, 900); onState(); return; }
  p.then(() => {
    blocked = false;
    fade(vol, 900);
    onState();
  }).catch(() => {
    blocked = true;
    onState();
  });
}

function fade(to, ms = 900, done) {
  const id = ++fadeId;
  let from = vol;
  try { from = player.volume; } catch { done?.(); return; }
  if (ms <= 0 || Math.abs(from - to) < 0.005) {
    try { player.volume = Math.min(1, Math.max(0, to)); } catch {}
    done?.();
    return;
  }
  const t0 = performance.now();
  const step = now => {
    if (id !== fadeId) return;
    const k = Math.min(1, (now - t0) / ms);
    try { player.volume = Math.min(1, Math.max(0, from + (to - from) * k)); } catch {}
    if (k < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

function setVol(v) {
  vol = Math.max(0, Math.min(1, v));
  if (vol > 0) last = vol;
  ++fadeId;
  player.muted = vol === 0;
  try { player.volume = vol; } catch {}
  if (vol > 0 && want && player.paused) tryPlay();
  try { localStorage.setItem('game.vol', String(vol)); } catch {}
  onState();
}

// 音乐按钮：音柱跟着音乐跳；静音时音柱趴下；点开是音量条，左边的小喇叭一点就静音 / 恢复
function setupMusic() {
  const bars = h('span', { class: 'eq' }, h('i'), h('i'), h('i'), h('i'));
  const btn = h('button', { id: 'musicBtn', 'aria-label': '音乐' }, bars);
  const range = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: vol, 'aria-label': '音量' });
  const mute = h('button', { class: 'mute', 'aria-label': '静音' });
  const panel = h('div', { id: 'musicPanel' }, mute, range, h('b', { class: 'vol-n' }));
  range.addEventListener('input', () => setVol(Number(range.value)));
  tap(mute, () => { setVol(vol > 0 ? 0 : last); range.value = vol; });
  tap(btn, () => { panel.classList.toggle('show'); });
  // 移动端 Safari 只认 click / touchend 作为受信任的音频解锁手势
  btn.addEventListener('click', () => { if (want && (blocked || player.paused) && vol > 0) tryPlay(); });
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && !btn.contains(e.target)) panel.classList.remove('show'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.classList.remove('show'); });
  onState = () => {
    const playing = !!want && !player.paused && !blocked;
    btn.classList.toggle('on', playing && vol > 0);
    btn.classList.toggle('wait', blocked && !!want);
    btn.classList.toggle('muted', vol === 0);
    mute.textContent = vol === 0 ? '🔇' : vol < 0.4 ? '🔈' : '🔊';
    panel.querySelector('.vol-n').textContent = Math.round(vol * 100);
  };
  onState();
  document.body.append(btn, panel);
}

export function setupSettings(ctx, extra = []) {
  // 浏览器拦着不让自动出声：同时监听 click / touchend / pointerdown / keydown，首次轻触即可在 iOS/iPadOS 与移动端解锁
  const unlock = () => { if (want && (blocked || player.paused) && vol > 0) tryPlay(); };
  for (const ev of ['click', 'touchend', 'pointerdown', 'keydown']) {
    document.addEventListener(ev, unlock, { capture: true, passive: true });
  }
  setupMusic();

  const keys = ctx.host
    ? [['Enter', '继续 / 确认'], ['Esc', '打开设置 / 关上弹出的东西']]
    : [['Enter', '组合 / 确认'], ['Y / N', '同意 / 拒绝'], ['1 / 2', '翻开卡组'], ['Esc', '关上弹出的东西']];
  // 主持人设置菜单：选择章节（跳回段落存档点重开）+ 回到剧本架（不打断玩家）+ 结束游戏。挂在应用壳层、只注册一次，
  // 与各画面自己的渲染无关——转场、战斗、结局演出期间都在，齿轮按钮和 Esc 都能呼出
  // （别的弹窗开着时 Esc 先归它关窗，见下面的判断）。
  let hostMenu = null;
  if (ctx.host) {
    const list = h('div', { class: 'hm-list' });
    const shelfBtn = h('button', { class: 'hm-btn' }, '回到剧本架');
    const endBtn = h('button', { class: 'hm-btn danger' }, '结束游戏');
    const closeBtn = h('button', { class: 'hm-btn' }, '关闭');
    const overlay = h('div', { id: 'hostMenu' },
      h('div', { class: 'hm-card' },
        h('div', { class: 'hm-title' }, '设置'),
        h('div', { class: 'hm-sec' }, '选择章节 · 从存档点重开这一段'),
        list,
        shelfBtn,
        endBtn,
        closeBtn,
        h('div', { class: 'keys' }, keys.map(([k, d]) => h('div', {}, h('b', {}, k), d))),
      ),
    );
    let endArmed = false, endTimer = 0;
    const resetEndArm = () => {
      endArmed = false;
      clearTimeout(endTimer);
      endBtn.classList.remove('armed');
      endBtn.textContent = '结束游戏';
      endBtn.disabled = false;
    };
    const close = () => { resetEndArm(); overlay.classList.remove('show'); };
    const open = () => { resetEndArm(); renderList(); overlay.classList.add('show'); };
    function renderList() {
      const cps = ctx.view?.checkpoints || [];
      list.replaceChildren(...(cps.length ? cps.map(c => {
        const b = h('button', { class: 'hm-ch' + (c.current ? ' cur' : '') },
          c.label, ...(c.current ? [h('span', { class: 'hm-cur' }, '当前段落')] : []));
        if (c.current) b.disabled = true;
        else tap(b, async () => { close(); await ctx.send('host.gotoChapter', { id: c.id }); });
        return b;
      }) : [h('div', { class: 'hm-empty' }, '还没有存档点')]));
    }
    tap(closeBtn, close);
    // 回到剧本架：只回 /start 首页，不重置对局、不打断正在游玩的玩家
    tap(shelfBtn, () => { close(); location.href = '/start'; });
    // 结束游戏：二次确认后重置整局状态并回到 /start
    tap(endBtn, async () => {
      if (!endArmed) {
        endArmed = true;
        endBtn.classList.add('armed');
        endBtn.textContent = '再按一次确认结束游戏';
        clearTimeout(endTimer);
        endTimer = setTimeout(resetEndArm, 3000);
        return;
      }
      endBtn.disabled = true;
      await ctx.reset();
      close();
      location.href = '/start';
    });
    overlay.addEventListener('pointerdown', e => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (overlay.classList.contains('show')) { close(); return; }
      if (e.target?.closest?.('input, textarea')) return;
      if (document.querySelector('#cbModal.show')) return; // 战斗的技能 / 道具窗开着时，Esc 先归它关窗
      open();
    });
    document.body.append(overlay);
    hostMenu = { open };
  }
  const panel = h('div', { id: 'settings' },
    ...extra,
    h('div', { class: 'keys' }, keys.map(([k, d]) => h('div', {}, h('b', {}, k), d))),
  );
  const btn = h('button', { id: 'settingsBtn', 'aria-label': '设置' }, '⚙');
  tap(btn, () => { if (hostMenu) hostMenu.open(); else panel.classList.toggle('show'); });
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('show'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.classList.remove('show'); });
  document.body.append(btn, panel);
}
