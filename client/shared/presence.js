// 在场感（全局，所有画面通用）：
// - 把自己的鼠标位置和点击发出去（位置按整个窗口的比例算，PC 和 iPad 都对得上大概的地方）；
// - 画出同桌其他人的鼠标（彩色箭头 + 名字），一会儿不动就淡掉；
// - 每次点击在 🎉、+1、彩带、烟花、花瓣、落叶之间随机切换，同桌其他玩家同步看到同款特效。
// 谁能看到谁、什么时候关掉，由服务器决定（server/presence.js）；这里只负责发和画，不判断游戏规则。

import { h } from './dom.js';
import { plusOne, party, petals, leaves, confetti, firework, fish } from './fx/burst.js';

const COLORS = ['#e0574f', '#3f8fd2', '#3ea562', '#d99a1e', '#9b59b6', '#1fa5a0', '#e26aa8', '#7a6cf0'];
const EFFECTS = ['party', 'plus', 'confetti', 'firework', 'petals', 'leaves'];
const SELF = '#f0b429';
const PREF = 'game.presence';

let enabled = true;
try { enabled = localStorage.getItem(PREF) !== 'off'; } catch {}

export function setupPresence(net, isSpectator = () => false) {
  const layer = h('div', { id: 'cursors' });
  document.body.append(layer);
  const cursors = new Map();
  let lastEf = null;

  const pickEffect = () => {
    const pool = EFFECTS.filter(x => x !== lastEf);
    lastEf = pool[Math.floor(Math.random() * pool.length)];
    return lastEf;
  };

  // —— 发 ——
  let queued = null, timer = null;
  const frac = e => ({ x: e.clientX / Math.max(1, innerWidth), y: e.clientY / Math.max(1, innerHeight) });
  const flush = () => { timer = null; if (queued && enabled) net.fx({ t: 'move', ...queued }); queued = null; };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !enabled) return;
    queued = frac(e);
    timer ||= setTimeout(flush, 70);
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (!enabled) return;
    const ef = isSpectator() ? 'fish' : pickEffect();
    net.fx({ t: 'tap', ...frac(e), ef });
    playEffect(ef, e.clientX, e.clientY, SELF);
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
    c.el.classList.add('in');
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
        playEffect(m.ef || (m.seat ? pickEffect() : 'fish'), m.x * innerWidth, m.y * innerHeight, c.color);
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

  function playEffect(ef, x, y, color) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      plusOne(x, y, color, ef === 'fish' ? '🐟' : ef === 'party' ? '🎉' : '+1');
      return;
    }
    switch (ef) {
      case 'fish': fish(x, y); break;
      case 'party': party(x, y, color); break;
      case 'confetti': confetti(x, y, 22); break;
      case 'firework': firework(x, y); break;
      case 'petals': petals(x, y, 10); break;
      case 'leaves': leaves(x, y, 9); break;
      default: plusOne(x, y, color, '+1'); break;
    }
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
