// 设置：右下角一个只有图标的按钮，里面是键位表。
// 背景音乐：默认就放；旁边一个音乐按钮（跳动的音柱），点开就是音量。
// 浏览器不让没点过页面就出声时，音乐按钮轻轻呼吸，第一次点按页面任何地方就开始放。

import { h, tap } from './dom.js';

let audio = null, want = null, vol = 0.5, blocked = false, last = 0.5, onState = () => {};
try { vol = Number(localStorage.getItem('game.vol') ?? 0.5); last = vol || 0.5; } catch {}

// 音效跟背景音乐用同一个音量
export const volume = () => vol;

export function setBgm(src) {
  want = src;
  if (!src) { if (audio) { const old = audio; fade(old, 0, () => old.pause()); audio = null; } onState(); return; }
  if (audio && audio.dataset.src === src) { if (audio.paused) tryPlay(audio); return; }
  const next = new Audio(src);
  next.loop = true; next.dataset.src = src; next.volume = 0;
  if (audio) { const old = audio; fade(old, 0, () => old.pause()); }
  audio = next;
  tryPlay(next);
}

function tryPlay(a) {
  a.play().then(() => { blocked = false; if (a === audio) fade(a, vol); onState(); })
    .catch(() => { blocked = true; onState(); });
}

function fade(a, to, done) {
  const from = a.volume, t0 = performance.now(), ms = 1200;
  const step = now => {
    const k = Math.min(1, (now - t0) / ms);
    a.volume = Math.min(1, Math.max(0, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step); else done?.();
  };
  requestAnimationFrame(step);
}

function setVol(v) {
  vol = Math.max(0, Math.min(1, v));
  if (vol > 0) last = vol;
  if (audio) audio.volume = vol;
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
  tap(btn, () => { panel.classList.toggle('show'); if (blocked && audio) tryPlay(audio); });
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && !btn.contains(e.target)) panel.classList.remove('show'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.classList.remove('show'); });
  onState = () => {
    const playing = !!audio && !audio.paused && !blocked;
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
  // 浏览器拦着不让自动出声：第一次点按（或按键）就补上
  const unlock = () => { if (blocked && audio) tryPlay(audio); };
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('keydown', unlock);
  setupMusic();

  const keys = ctx.host
    ? [['Enter', '继续 / 确认'], ['Esc', '关上弹出的东西']]
    : [['Enter', '组合 / 确认'], ['Y / N', '同意 / 拒绝'], ['1 / 2', '翻开卡组'], ['Esc', '关上弹出的东西']];
  const panel = h('div', { id: 'settings' },
    ...extra,
    h('div', { class: 'keys' }, keys.map(([k, d]) => h('div', {}, h('b', {}, k), d))),
  );
  const btn = h('button', { id: 'settingsBtn', 'aria-label': '设置' }, '⚙');
  tap(btn, () => panel.classList.toggle('show'));
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('show'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.classList.remove('show'); });
  document.body.append(btn, panel);
}
