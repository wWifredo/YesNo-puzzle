// 全黑转场：大字一行一行浮上来，主持人按“继续”才往下走；玩家这边只有等待的小点。
// 也用在结局（over）：主持人那边换成“重新开始”。

import { h, tap } from '../dom.js';

export function gateScreen({ over = false } = {}) {
  let root, ctx, shown = '', armed = 0;
  return {
    mount(el, c) {
      ctx = c; shown = ''; armed = 0;
      root = h('div', { id: 'screenScene', style: { display: 'flex' } });
      el.append(root);
      document.addEventListener('keydown', key);
    },
    unmount() { document.removeEventListener('keydown', key); },
    update(v) {
      const g = v.gate;
      const id = (g?.stage || '') + (over ? ':over' : '');
      if (!g || id === shown) return;
      shown = id;
      root.classList.remove('leaving');
      const lines = g.lines.map((l, i) => h('div', { class: 'sl' + (l.small ? ' small' : '') + (!l.small && document.body.dataset.theme === 'blood' ? ' wobbled' : ''), style: { animationDelay: (g.title ? 0.9 : 0) + i * 0.85 + 's' } }, wobble(l)));
      const delay = (g.title ? 0.9 : 0) + g.lines.length * 0.85 + 0.5 + 's';
      let foot;
      if (ctx.host) foot = tap(h('button', { id: 'sceneBtn', class: 'blood-btn press', style: { animationDelay: delay } }, over ? '重 新 开 始' : g.btn), go);
      else foot = h('div', { class: 'scene-wait', style: { animationDelay: delay } }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')));
      root.replaceChildren(
        g.bg ? h('img', { id: 'sceneBg', src: ctx.asset(g.bg), alt: '' }) : '',
        h('div', { class: 'scene-text', id: 'sceneText' }, g.title ? h('div', { class: 'scene-title sl' }, g.title) : '', lines),
        foot,
        ctx.host && g.hostNote ? h('div', { class: 'host-note' }, g.hostNote) : '',
      );
    },
  };
  function go(e) {
    // 重开要按两次，免得手滑
    if (over) {
      const b = e?.currentTarget || document.getElementById('sceneBtn');
      if (Date.now() - armed < 3000) { ctx.reset(); return; }
      armed = Date.now();
      if (b) { b.textContent = '再按一次重开'; setTimeout(() => { b.textContent = '重 新 开 始'; }, 3000); }
      return;
    }
    if (root.classList.contains('leaving')) return;
    root.classList.add('leaving');
    ctx.send('stage.next').then(r => { if (r?.error) root.classList.remove('leaving'); });
  }
  function key(e) { if (e.key === 'Enter' && ctx.host && !over) go(); }
}

// 暗红风格下的大字：每个字高低、角度、大小都不一样（原型第二章的歪斜字）
function wobble(l) {
  if (l.small || document.body.dataset.theme !== 'blood') return l.t;
  return [...l.t].map(ch => /[，。、：“”——…！？\s]/.test(ch) ? h('span', { class: 'wob p' }, ch)
    : h('span', { class: 'wob', style: { transform: `translateY(${(Math.random() * 8 - 4).toFixed(1)}px) rotate(${(Math.random() * 10 - 5).toFixed(1)}deg)`, fontSize: (0.9 + Math.random() * 0.25).toFixed(2) + 'em' } }, ch));
}

export default gateScreen();
