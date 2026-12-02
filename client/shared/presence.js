// 在场感（全局，所有画面通用）：
// - 把自己的鼠标位置和点击发出去（位置按整个窗口的比例算，PC 和 iPad 都对得上大概的地方）；
// - 画出同桌其他人的鼠标（彩色箭头 + 名字），一会儿不动就淡掉；
// - 点一下冒“+1”，越点越快就升级：花瓣 → 礼花 → 烟花。自己点的自己也看得到。
// 谁能看到谁、什么时候关掉，由服务器决定（server/presence.js）；这里只负责发和画，不判断游戏规则。

import { h } from './dom.js';
import { plusOne, petals, confetti, firework } from './fx/burst.js';

const COLORS = ['#e0574f', '#3f8fd2', '#3ea562', '#d99a1e', '#9b59b6', '#1fa5a0', '#e26aa8', '#7a6cf0'];
const SELF = '#f0b429';
const PREF = 'game.presence';
const WINDOW = 1500; // 这么长时间里点了几下，决定特效升到哪一级

let enabled = true;
try { enabled = localStorage.getItem(PREF) !== 'off'; } catch {}

export function setupPresence(net) {
  const layer = h('div', { id: 'cursors' });
  document.body.append(layer);
  const cursors = new Map();
  const combos = new Map();

  // —— 发 ——
  let queued = null, timer = null;
  const frac = e => ({ x: e.clientX / innerWidth, y: e.clientY / innerHeight });
  const flush = () => { timer = null; if (queued && enabled) net.fx({ t: 'move', ...queued }); queued = null; };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !enabled) return;
    queued = frac(e);
    timer ||= setTimeout(flush, 70);
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (!enabled) return;
    net.fx({ t: 'tap', ...frac(e) });
    celebrate('self', e.clientX, e.clientY, SELF);
  }, { passive: true, capture: true });
  document.documentElement.addEventListener('mouseleave', () => { if (enabled) net.fx({ t: 'out' }); });

  // —— 收 ——
  function cursorOf(m) {
    let c = cursors.get(m.id);
    if (!c) {
      const color = COLORS[m.id % COLORS.length];
      const el = h('div', { class: 'rcur' + (m.seat ? '' : ' watcher') },
        svgArrow(color), h('span', { class: 'rcur-name', style: { background: color } }, m.name));
      layer.append(el);
      c = { el, color, idle: null };
      cursors.set(m.id, c);
      requestAnimationFrame(() => el.classList.add('in'));
    }
    c.el.querySelector('.rcur-name').textContent = m.name;
    return c;
  }
  function moveTo(c, m) {
    c.el.style.transform = `translate(${(m.x * innerWidth).toFixed(1)}px, ${(m.y * innerHeight).toFixed(1)}px)`;
    c.el.classList.remove('idle');
    clearTimeout(c.idle);
    c.idle = setTimeout(() => c.el.classList.add('idle'), 3500);
  }

  return {
    receive(m) {
      if (!enabled) return;
      if (m.t === 'clear') { for (const c of cursors.values()) c.el.remove(); cursors.clear(); return; }
      if (m.t === 'gone') { const c = cursors.get(m.id); if (c) { c.el.remove(); cursors.delete(m.id); } return; }
      const c = cursorOf(m);
      moveTo(c, m);
      if (m.t === 'tap') {
        c.el.classList.remove('tap'); void c.el.offsetWidth; c.el.classList.add('tap');
        celebrate(m.id, m.x * innerWidth, m.y * innerHeight, c.color);
      }
    },
    // 设置里的开关：关掉以后不看别人，也不把自己发出去
    toggle() {
      const box = h('input', { type: 'checkbox', 'aria-label': '别人的鼠标和点击特效' });
      box.checked = enabled;
      box.addEventListener('change', () => {
        enabled = box.checked;
        try { localStorage.setItem(PREF, enabled ? 'on' : 'off'); } catch {}
        if (!enabled) { net.fx({ t: 'out' }); for (const c of cursors.values()) c.el.remove(); cursors.clear(); }
      });
      return h('label', { class: 'row switch' }, h('span', {}, '✦'), h('span', { class: 'switch-text' }, '别人的鼠标和点击特效'), box, h('i', {}));
    },
  };

  // 越点越快，特效越大
  function celebrate(who, x, y, color) {
    const now = performance.now();
    const list = (combos.get(who) || []).filter(t => now - t < WINDOW);
    list.push(now); combos.set(who, list);
    const n = list.length;
    plusOne(x, y, color);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // 系统里关了动效：只留 +1
    if (n >= 20) { if (n % 3 === 0) firework(x, y); else confetti(x, y, 10); }
    else if (n >= 10) confetti(x, y, 16);
    else if (n >= 5) petals(x, y, 6);
  }
}

function svgArrow(color) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 24'); svg.setAttribute('class', 'rcur-arrow');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M2 2 L2 19 L7 14.5 L10.5 22 L13.5 20.6 L10 13.4 L17 13.4 Z');
  p.setAttribute('fill', color); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', '1.6'); p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}
