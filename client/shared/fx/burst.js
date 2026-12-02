// 点击特效：🎉、+1、彩带、烟花、花瓣、落叶。一块铺满屏幕、不挡点击的画布，所有粒子画在上面。
// 只是表演，不认识任何游戏规则；谁触发、触发哪种，由调用的地方决定。

const MAX = 420; // 同时最多这么多粒子，狂点时多出来的直接不画
let cvs = null, g = null, parts = [], running = false, dpr = 1;

function ensure() {
  if (cvs) return;
  cvs = document.createElement('canvas');
  cvs.id = 'fxCanvas';
  document.body.append(cvs);
  g = cvs.getContext('2d');
  const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); cvs.width = innerWidth * dpr; cvs.height = innerHeight * dpr; };
  fit();
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 120));
}

const rnd = (a, b) => a + Math.random() * (b - a);
const add = p => { if (parts.length < MAX) parts.push(p); };

// +1 / 🎉：一个果冻似的字或图标往上飘（用 DOM，清晰醒目）
export function plusOne(x, y, color, text = '+1') {
  const el = document.createElement('div');
  el.className = 'fx-plus';
  el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.style.setProperty('--c', color);
  el.style.setProperty('--dx', rnd(-26, 26).toFixed(0) + 'px');
  document.body.append(el);
  setTimeout(() => el.remove(), 1100);
}

// 🎉：礼炮图标弹出 + 一小捧彩色碎纸
export function party(x, y, color) {
  plusOne(x, y, color, '🎉');
  confetti(x, y, 12);
}

// 花瓣：慢慢打着旋飘落
export function petals(x, y, n = 10) {
  ensure();
  const hues = [340, 350, 0, 330, 20];
  for (let i = 0; i < n; i++) add({ k: 'petal', x, y, vx: rnd(-1.8, 1.8), vy: rnd(-3.6, -1.2), g: 0.045, life: rnd(90, 140), age: 0,
    r: rnd(5.5, 8.5), rot: rnd(0, 6.3), vr: rnd(-0.12, 0.12), sway: rnd(0, 6.3), color: `hsl(${hues[i % hues.length]} 85% ${rnd(76, 88).toFixed(0)}%)` });
  kick();
}

// 落叶：秋色叶片左右摇曳翻滚飘落
export function leaves(x, y, n = 9) {
  ensure();
  const cols = ['#d97b29', '#c94c24', '#e0a938', '#9e5a28', '#7e8c32'];
  for (let i = 0; i < n; i++) add({ k: 'leaf', x, y, vx: rnd(-1.7, 1.7), vy: rnd(-3.2, -0.9), g: 0.04, life: rnd(100, 150), age: 0,
    r: rnd(7, 11), rot: rnd(0, 6.3), vr: rnd(-0.09, 0.09), sway: rnd(0, 6.3), color: cols[i % cols.length] });
  kick();
}

// 彩带 / 礼花：彩色纸片往上一喷，翻着落下
export function confetti(x, y, n = 22) {
  ensure();
  for (let i = 0; i < n; i++) { const a = rnd(-Math.PI * 0.85, -Math.PI * 0.15), v = rnd(4, 9);
    add({ k: 'paper', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.2, drag: 0.975, life: rnd(70, 110), age: 0,
      w: rnd(5, 10), h: rnd(3, 5.5), rot: rnd(0, 6.3), vr: rnd(-0.3, 0.3), color: `hsl(${rnd(0, 360).toFixed(0)} 90% 60%)` }); }
  kick();
}

// 烟花：先一颗光点往上窜，到顶了炸开一圈带拖尾的火星
export function firework(x, y) {
  ensure();
  add({ k: 'rocket', x, y, vx: rnd(-0.8, 0.8), vy: -rnd(7, 9.5), g: 0.16, life: 999, age: 0, hue: rnd(0, 360) });
  kick();
}

function burstAt(x, y, hue) {
  const n = 38;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd(-0.08, 0.08), v = rnd(2.4, 5.2);
    add({ k: 'spark', x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.06, drag: 0.965, life: rnd(55, 85), age: 0, hue: hue + rnd(-25, 25) }); }
}

function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

function frame() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);
  const next = [];
  for (const p of parts) {
    p.age++;
    if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; }
    p.vy += p.g;
    if (p.k === 'spark') { p.px = p.x; p.py = p.y; }
    p.x += p.vx + (p.k === 'petal' ? Math.sin(p.age / 14 + p.sway) * 0.9 : p.k === 'leaf' ? Math.sin(p.age / 16 + p.sway) * 1.4 : 0);
    p.y += p.vy;
    if (p.vr) p.rot += p.vr;
    if (p.k === 'rocket' && p.vy >= -0.6) { burstAt(p.x, p.y, p.hue); continue; }
    const fade = Math.max(0, 1 - p.age / p.life);
    if (fade <= 0) continue;
    draw(p, fade);
    next.push(p);
  }
  parts = next;
  if (parts.length) requestAnimationFrame(frame);
  else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
}

function draw(p, a) {
  g.globalAlpha = a;
  if (p.k === 'petal') {
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color;
    g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore();
  } else if (p.k === 'leaf') {
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, 0.55 + 0.45 * Math.cos(p.age / 9 + p.sway));
    g.fillStyle = p.color;
    g.beginPath();
    g.moveTo(-p.r, 0);
    g.quadraticCurveTo(0, -p.r * 0.65, p.r, 0);
    g.quadraticCurveTo(0, p.r * 0.65, -p.r, 0);
    g.fill();
    g.strokeStyle = 'rgba(255,245,220,.45)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-p.r * 0.75, 0); g.lineTo(p.r * 0.75, 0); g.stroke();
    g.restore();
  } else if (p.k === 'paper') {
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.age / 5)); g.fillStyle = p.color;
    g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
  } else if (p.k === 'rocket') {
    g.fillStyle = `hsl(${p.hue} 100% 80%)`; g.beginPath(); g.arc(p.x, p.y, 2.6, 0, Math.PI * 2); g.fill();
  } else if (p.k === 'spark') {
    g.strokeStyle = `hsl(${p.hue} 100% ${60 + a * 25}%)`; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(p.px - p.vx * 2, p.py - p.vy * 2); g.lineTo(p.x, p.y); g.stroke();
  }
  g.globalAlpha = 1;
}
