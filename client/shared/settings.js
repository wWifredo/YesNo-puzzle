// 设置：右下角一个只有图标的按钮，里面是音量和键位表。背景音乐也在这里管。
// 浏览器要求先有一次点按才能放声音，所以第一次点按后才开始播。

import { $, h, tap } from './dom.js';

let audio = null, want = null, vol = 0.5, unlocked = false;
try { vol = Number(localStorage.getItem('game.vol') ?? 0.5); } catch {}

// 音效跟背景音乐用同一个音量滑块
export const volume = () => vol;

export function setBgm(src) {
  want = src;
  if (!unlocked) return;
  if (!src) { audio?.pause(); return; }
  if (audio && audio.dataset.src === src) return;
  const next = new Audio(src);
  next.loop = true; next.dataset.src = src; next.volume = 0;
  next.play().catch(() => {});
  fade(next, vol);
  if (audio) { const old = audio; fade(old, 0, () => old.pause()); }
  audio = next;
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

export function setupSettings(ctx, extra = []) {
  const unlock = () => { if (unlocked) return; unlocked = true; setBgm(want); };
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  const range = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: vol, 'aria-label': '音量' });
  range.addEventListener('input', () => {
    vol = Number(range.value);
    if (audio) audio.volume = vol;
    try { localStorage.setItem('game.vol', String(vol)); } catch {}
  });
  const keys = ctx.host
    ? [['Enter', '继续 / 确认'], ['Esc', '关上弹出的东西']]
    : [['Enter', '组合 / 确认'], ['Y / N', '同意 / 拒绝'], ['1 / 2', '翻开卡组'], ['Esc', '关上弹出的东西']];
  const panel = h('div', { id: 'settings' },
    h('div', { class: 'row' }, h('span', {}, '♪'), range),
    ...extra,
    h('div', { class: 'keys' }, keys.map(([k, d]) => h('div', {}, h('b', {}, k), d))),
  );
  const btn = h('button', { id: 'settingsBtn', 'aria-label': '设置' }, '⚙');
  tap(btn, () => panel.classList.toggle('show'));
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('show'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.classList.remove('show'); });
  document.body.append(btn, panel);
}
