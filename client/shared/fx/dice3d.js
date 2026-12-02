// 立体骰子（照原型 BOSS3 的骰子）：六个面拼成方块，掷的时候翻滚着弹三下落地，落定后右上角亮出点数。
// 纯表演：点数由服务器掷好，这里只负责把它“掷”出来。

import { h } from '../dom.js';

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const FACES = [[1, 'rotateY(0deg)'], [6, 'rotateY(180deg)'], [3, 'rotateY(90deg)'], [4, 'rotateY(-90deg)'], [2, 'rotateX(90deg)'], [5, 'rotateX(-90deg)']];
const LAND = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
const turn = (v, sx = 0, sy = 0, sz = 0) => `rotateY(${LAND[v][1] + sy}deg) rotateX(${LAND[v][0] + sx}deg) rotateZ(${sz}deg)`;
export const ROLL_MS = 2100;

export function makeDie(v = null) {
  const cube = h('div', { class: 'cube' }, FACES.map(([n, t]) => h('div', { class: 'face', style: { transform: t + ' translateZ(35px)' } },
    Array.from({ length: 9 }, (_, i) => h('i', { class: 'pip' + (PIPS[n].includes(i) ? ' on' : '') })))));
  const wrap = h('div', { class: 'die-wrap' }, h('div', { class: 'die-shadow' }), h('div', { class: 'die-num' }), h('div', { class: 'die-tilt' }, cube));
  wrap._cube = cube;
  if (v) setDie(wrap, v); else cube.style.transform = turn(6);
  return wrap;
}

// 直接摆好（重连、读档、已经掷过的）
export function setDie(wrap, v) {
  wrap._cube.style.transform = turn(v);
  wrap.querySelector('.die-num').textContent = v;
  wrap.classList.add('locked');
}

export function rollDie(wrap, v) {
  return new Promise(done => {
    const cube = wrap._cube;
    wrap.classList.remove('locked');
    const spin = cube.animate([{ transform: 'rotateY(0deg) rotateX(0deg) rotateZ(0deg)' }, { transform: turn(v, 720, 1080, 360) }],
      { duration: ROLL_MS, easing: 'cubic-bezier(.08,.75,.18,1)', fill: 'forwards' });
    // 弹三下，越弹越低；影子跟着缩放
    const hop = [0, -32, 0, -19, 0, -9, 0, -3, 0], at = [0, .16, .34, .52, .68, .82, .93, .97, 1];
    wrap.animate(hop.map((y, i) => ({ transform: `translateY(${y}px)`, offset: at[i] })), { duration: ROLL_MS, easing: 'ease-out' });
    const sx = [1, .6, 1, .74, 1, .86, 1, .95, 1];
    wrap.querySelector('.die-shadow')?.animate(sx.map((s, i) => ({ transform: `scaleX(${s})`, opacity: .4 + s * .45, offset: at[i] })), { duration: ROLL_MS, easing: 'ease-out' });
    spin.onfinish = () => { spin.cancel(); setDie(wrap, v); done(); };
  });
}
