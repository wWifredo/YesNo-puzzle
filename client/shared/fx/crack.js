// 屏幕被砸：整屏一震，从落点炸开一圈玻璃裂纹，红光一闪，裂纹慢慢褪掉。
// 纯表演：谁被砸中由服务器说了算，调用的地方只管“要不要在这块屏幕上演”。

const NS = 'http://www.w3.org/2000/svg';

export function screenHit({ x = innerWidth / 2, y = innerHeight * 0.42 } = {}) {
  const layer = document.createElement('div');
  layer.className = 'fx-hit';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const reach = Math.hypot(innerWidth, innerHeight) * 0.55;
  const rays = 9 + Math.floor(Math.random() * 4);
  const ends = [];

  // 主裂纹：从落点往外，一段一段拐着走
  for (let i = 0; i < rays; i++) {
    const a0 = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    let px = x, py = y, a = a0;
    const pts = [[px, py]], len = reach * (0.45 + Math.random() * 0.55), seg = 5 + Math.floor(Math.random() * 4);
    for (let s = 1; s <= seg; s++) {
      a += (Math.random() - 0.5) * 0.5;
      const d = (len / seg) * (0.6 + Math.random() * 0.8);
      px += Math.cos(a) * d; py += Math.sin(a) * d;
      pts.push([px, py]);
    }
    ends.push(pts);
    line(svg, pts, 'fx-crack', i * 18);
  }
  // 环状裂纹：把相邻两条主裂纹在差不多的距离上连起来
  for (const ring of [1, 2, 3]) {
    for (let i = 0; i < ends.length; i++) {
      if (Math.random() < 0.3) continue;
      const p = ends[i][ring], q = ends[(i + 1) % ends.length][ring];
      if (!p || !q) continue;
      const m = [(p[0] + q[0]) / 2 + (Math.random() - 0.5) * 14, (p[1] + q[1]) / 2 + (Math.random() - 0.5) * 14];
      line(svg, [p, m, q], 'fx-crack thin', 160 + ring * 60);
    }
  }
  // 落点：一团碎白
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.setAttribute('r', 10);
  dot.setAttribute('class', 'fx-impact');
  svg.append(dot);

  layer.append(svg);
  document.body.append(layer);
  const app = document.getElementById('app');
  app?.classList.remove('fx-jolt'); void app?.offsetWidth; app?.classList.add('fx-jolt');
  setTimeout(() => layer.classList.add('fade'), 1900);
  setTimeout(() => { layer.remove(); app?.classList.remove('fx-jolt'); }, 3200);
}

function line(svg, pts, cls, delay) {
  const p = document.createElementNS(NS, 'polyline');
  p.setAttribute('points', pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' '));
  p.setAttribute('class', cls);
  p.setAttribute('pathLength', '1');
  p.style.animationDelay = delay + 'ms';
  svg.append(p);
}
