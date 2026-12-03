// 全黑转场：大字一行一行浮上来，主持人按“继续”才往下走；玩家这边只有等待的小点。
// 也用在结局（over）：若带有 ending 配置，则走「图上文下 · 可滚动」演出，主持人那边换成“重新开始”。

import { h, tap } from '../dom.js';

export function gateScreen({ over = false } = {}) {
  let root, ctx, shown = '', armed = 0, timers = [];
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const after = (ms, fn) => { timers.push(setTimeout(fn, ms)); };

  return {
    mount(el, c) {
      ctx = c; shown = ''; armed = 0; clearTimers();
      root = h('div', { id: 'screenScene' });
      el.append(root);
      document.addEventListener('keydown', key);
    },
    unmount() { clearTimers(); document.removeEventListener('keydown', key); },
    update(v) {
      const g = v.gate;
      const id = (g?.stage || '') + (over ? ':over' : '');
      if (!g || id === shown) return;
      shown = id;
      clearTimers();
      if (g.ending) { renderEnding(g); return; }
      root.id = 'screenScene';
      root.className = '';
      root.removeAttribute('style');
      root.style.opacity = '0';
      root.style.display = 'flex';
      const lines = g.lines.filter(l => !l.gap).map((l, i) => h('div', { class: 'sl' + (l.small ? ' small' : '') + (!l.small && document.body.dataset.theme === 'blood' ? ' wobbled' : ''), style: { animationDelay: (g.title ? 0.9 : 0) + i * 0.85 + 's' } }, wobble(l)));
      const delay = (g.title ? 0.9 : 0) + lines.length * 0.85 + 0.5 + 's';
      let foot;
      if (ctx.host) foot = tap(h('button', { id: 'sceneBtn', class: 'blood-btn press', style: { animationDelay: delay } }, over ? '重 新 开 始' : g.btn), go);
      else foot = h('div', { class: 'scene-wait', style: { animationDelay: delay } }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')));
      root.replaceChildren(
        g.bg ? h('img', { id: 'sceneBg', src: ctx.asset(g.bg), alt: '' }) : '',
        h('div', { class: 'scene-text', id: 'sceneText' }, g.title ? h('div', { class: 'scene-title sl' }, g.title) : '', lines),
        foot,
        ctx.host && g.hostNote ? h('div', { class: 'host-note' }, g.hostNote) : '',
      );
      requestAnimationFrame(() => requestAnimationFrame(() => { if (root?.isConnected) root.style.opacity = ''; }));
    },
  };

  function renderEnding(g) {
    const E = g.ending;
    root.id = 'endingScr';
    root.className = 'on';
    root.removeAttribute('style');
    if (E.bg) root.style.setProperty('--end-bg', E.bg);
    if (E.ink) root.style.setProperty('--end-ink', E.ink);
    if (E.accent) root.style.setProperty('--end-accent', E.accent);
    const linesBox = h('div', { class: 'end-lines' });
    const resetBtn = ctx.host ? tap(h('button', { class: 'btn big press', id: 'endResetBtn' }, '重 新 开 始'), go)
      : h('div', { class: 'end-wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')));
    const fin = h('div', { class: 'end-final' },
      h('div', { class: 'end-title' }, E.title || ''),
      h('div', { class: 'end-sub' }, E.sub || ''),
      resetBtn,
    );
    const wrap = h('div', { class: 'end-wrap' },
      E.art ? h('img', { class: 'end-art', src: ctx.asset(E.art), alt: '' }) : '',
      linesBox,
      fin,
    );
    root.replaceChildren(wrap);
    root.scrollTop = 0;
    let follow = true;
    root.onscroll = () => { follow = (root.scrollHeight - root.scrollTop - root.clientHeight) < 360; };
    const snap = el => { if (follow && el?.isConnected) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    let delay = 1200;
    for (const item of g.lines || []) {
      if (item.gap) {
        linesBox.append(h('div', { class: 'end-line gap' }));
        delay += 1300;
        continue;
      }
      if (item.art) {
        const pic = h('img', { class: 'end-pic', src: ctx.asset(item.art), alt: '' });
        linesBox.append(pic);
        after(delay, () => { pic.classList.add('drop'); snap(pic); });
        delay += 900;
      }
      const p = h('div', { class: 'end-line' + (item.head ? ' head' : '') }, item.t);
      linesBox.append(p);
      after(delay, () => { p.classList.add('drop'); snap(p); });
      delay += 680;
    }
    after(delay + 700, () => { fin.classList.add('show'); snap(fin); });
  }

  function go(e) {
    // 重开要按两次，免得手滑
    if (over) {
      const b = e?.currentTarget || document.getElementById('endResetBtn') || document.getElementById('sceneBtn');
      if (Date.now() - armed < 3000) { ctx.reset(); return; }
      armed = Date.now();
      if (b) { b.textContent = '再按一次重开'; setTimeout(() => { if (b.isConnected) b.textContent = '重 新 开 始'; }, 3000); }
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
