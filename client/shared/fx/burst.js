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

// 大肥鱼（旁观者专属）：圆滚滚大肥鱼甩尾跃起 + 一串透明水泡泡往上飘
export function fish(x, y) {
  ensure();
  const cols = ['#ff944d', '#f5b841', '#ff7a70', '#56b4e9', '#f285a2', '#52c4b8'];
  const dir = Math.random() < 0.5 ? 1 : -1;
  const col = cols[Math.floor(Math.random() * cols.length)];
  add({ k: 'fish', x, y, vx: dir * rnd(1.5, 2.7), vy: rnd(-5.6, -4.0), g: 0.13, life: rnd(72, 96), age: 0,
    r: rnd(22, 28), dir, wag: rnd(0, 6.3), color: col });
  if (Math.random() < 0.6) {
    const col2 = cols[Math.floor(Math.random() * cols.length)];
    add({ k: 'fish', x: x + rnd(-10, 10), y: y + rnd(-6, 6), vx: -dir * rnd(1.0, 2.2), vy: rnd(-4.4, -3.0), g: 0.12, life: rnd(60, 82), age: 0,
      r: rnd(12, 16), dir: -dir, wag: rnd(0, 6.3), color: col2 });
  }
  for (let i = 0; i < 10; i++) {
    add({ k: 'bubble', x: x + rnd(-22, 22), y: y + rnd(-14, 14), vx: rnd(-0.5, 0.5), vy: rnd(-2.5, -1.1), g: -0.015,
      life: rnd(55, 95), age: 0, r: rnd(3.2, 7.5), sway: rnd(0, 6.3) });
  }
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
    p.x += p.vx + (p.k === 'petal' ? Math.sin(p.age / 14 + p.sway) * 0.9 : p.k === 'leaf' ? Math.sin(p.age / 16 + p.sway) * 1.4 : p.k === 'bubble' ? Math.sin(p.age / 12 + p.sway) * 0.65 : 0);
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
  } else if (p.k === 'fish') {
    const r = p.r, tilt = Math.max(-0.55, Math.min(0.65, Math.atan2(p.vy, Math.abs(p.vx) + 1.2)));
    const wag = Math.sin(p.age * 0.45 + p.wag) * 0.24;
    g.save(); g.translate(p.x, p.y); g.scale(p.dir, 1); g.rotate(tilt);
    // 摇摆的大尾鳍
    g.save(); g.translate(-r * 0.85, 0); g.rotate(wag);
    g.fillStyle = p.color;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-r * 0.55, -r * 0.65, -r * 0.72, -r * 0.5);
    g.quadraticCurveTo(-r * 0.35, 0, -r * 0.72, r * 0.5); g.quadraticCurveTo(-r * 0.55, r * 0.65, 0, 0); g.fill();
    g.restore();
    // 背鳍
    g.fillStyle = p.color;
    g.beginPath(); g.moveTo(-r * 0.25, -r * 0.62); g.quadraticCurveTo(r * 0.05, -r * 1.08, r * 0.32, -r * 0.58); g.closePath(); g.fill();
    // 圆滚滚胖身子
    g.beginPath(); g.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); g.fill();
    // 奶白色圆肚皮
    g.fillStyle = 'rgba(255,250,235,0.52)';
    g.beginPath(); g.ellipse(r * 0.08, r * 0.26, r * 0.66, r * 0.34, 0, 0, Math.PI * 2); g.fill();
    // 侧鳍
    g.fillStyle = 'rgba(255,255,255,0.42)';
    g.beginPath(); g.ellipse(-r * 0.05, r * 0.12, r * 0.28, r * 0.16, 0.35, 0, Math.PI * 2); g.fill();
    // 大眼睛 + 高光
    g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.45, -r * 0.16, r * 0.21, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1f2329'; g.beginPath(); g.arc(r * 0.5, -r * 0.16, r * 0.11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.53, -r * 0.2, r * 0.04, 0, Math.PI * 2); g.fill();
    // 腮红 + 微笑小嘴
    g.fillStyle = 'rgba(255,110,130,0.55)'; g.beginPath(); g.ellipse(r * 0.36, r * 0.14, r * 0.14, r * 0.09, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(90,40,20,0.65)'; g.lineWidth = Math.max(1.2, r * 0.07); g.lineCap = 'round';
    g.beginPath(); g.arc(r * 0.78, r * 0.06, r * 0.14, 0.2, 1.3); g.stroke();
    g.restore();
  } else if (p.k === 'bubble') {
    g.save(); g.translate(p.x, p.y);
    g.fillStyle = 'rgba(180,235,255,0.22)'; g.strokeStyle = 'rgba(215,245,255,0.85)'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(-p.r * 0.32, -p.r * 0.32, p.r * 0.24, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
}
