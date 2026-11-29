/* 自由调查地图：鼠标拖动 / 滚轮缩放 / 手机双指缩放，地点按坐标放，谁在哪儿一目了然。主持人页和玩家页共用。
   sbMap(box, { key, img, aspect, locs: [{ id, name, x, y, here, ppl: [{ name, me, tag }], alert, dim, sub }] }, { onPick(id), sel }) */
(function () {
  const ST = {}; // 每张地图的视角（换页面重画也不丢）
  const css = `
.sbmap3 { position: relative; overflow: hidden; border-radius: 18px; background: #eef3f6; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; }
.sbmap3.is-drag { cursor: grabbing; }
.sbmap3__plane { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.sbmap3__plane > img { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; opacity: .92; }
.sbmap3__grid { position: absolute; inset: 0; background: radial-gradient(circle at 30% 20%, #eef7f1, #f3f6ff 70%); }
.sbmap3__n { position: absolute; transform: translate(-50%, -50%) scale(var(--inv, 1)); transform-origin: 50% 50%; display: grid; justify-items: center; gap: 3px; cursor: pointer; }
.sbmap3__dot { width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px rgba(69,97,216,.55), 0 6px 14px -6px rgba(0,0,0,.5); }
.sbmap3__n.is-here .sbmap3__dot { background: #4561d8; box-shadow: 0 0 0 4px rgba(69,97,216,.3), 0 0 0 9px rgba(69,97,216,.14); }
.sbmap3__n.is-dim .sbmap3__dot { background: #d9dde3; box-shadow: 0 0 0 3px rgba(19,32,26,.18); }
.sbmap3__n.is-sel .sbmap3__lab { background: #13201a; color: #fff; }
.sbmap3__n.is-alert .sbmap3__dot { background: #e0556b; box-shadow: 0 0 0 4px rgba(224,85,107,.35); animation: sbmapPulse 1.2s ease-in-out infinite; }
@keyframes sbmapPulse { 50% { box-shadow: 0 0 0 12px rgba(224,85,107,.05); } }
.sbmap3__lab { padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,.94); box-shadow: 0 4px 12px -6px rgba(0,0,0,.45); font: 700 12px/1.3 "Noto Sans SC", sans-serif; color: #13201a; white-space: nowrap; }
.sbmap3__sub { font: 600 10.5px/1.2 "Noto Sans SC", sans-serif; color: #b5532a; background: rgba(255,255,255,.9); padding: 1px 6px; border-radius: 999px; white-space: nowrap; }
.sbmap3__ppl { display: flex; gap: 3px; flex-wrap: wrap; justify-content: center; max-width: 160px; }
.sbmap3__p { padding: 2px 7px; border-radius: 999px; background: #fff4d6; box-shadow: inset 0 0 0 1px #e8c46a; font: 700 11px/1.3 "Noto Sans SC", sans-serif; color: #6b4b00; white-space: nowrap; }
.sbmap3__p.is-me { background: #4561d8; color: #fff; box-shadow: none; }
.sbmap3__tools { position: absolute; right: 8px; bottom: 8px; display: grid; gap: 6px; z-index: 2; }
.sbmap3__tools button { width: 34px; height: 34px; border: 0; border-radius: 10px; background: rgba(255,255,255,.95); box-shadow: 0 4px 12px -6px rgba(0,0,0,.4); font: 800 17px/1 sans-serif; color: #13201a; cursor: pointer; }
.sbmap3__hint { position: absolute; left: 10px; bottom: 8px; z-index: 2; font: 600 11px/1.4 "Noto Sans SC", sans-serif; color: rgba(19,32,26,.55); pointer-events: none; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const mk = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  window.sbMap = function (box, d, o = {}) {
    const W = 1000, H = Math.round(W * (d.aspect || 0.7)), key = d.key || 'map';
    const wrap = mk('div', 'sbmap3'), plane = mk('div', 'sbmap3__plane'); plane.style.width = W + 'px'; plane.style.height = H + 'px';
    if (d.img) { const im = mk('img'); im.src = d.img; im.alt = ''; im.draggable = false; plane.append(im); } else plane.append(mk('div', 'sbmap3__grid'));
    for (const l of d.locs) {
      const n = mk('div', 'sbmap3__n' + (l.here ? ' is-here' : '') + (l.dim ? ' is-dim' : '') + (l.alert ? ' is-alert' : '') + (o.sel === l.id ? ' is-sel' : ''));
      n.style.left = l.x / 100 * W + 'px'; n.style.top = l.y / 100 * H + 'px'; n.dataset.id = l.id;
      n.append(mk('span', 'sbmap3__dot'), mk('span', 'sbmap3__lab', l.name));
      if (l.sub) n.append(mk('span', 'sbmap3__sub', l.sub));
      if (l.ppl?.length) { const pp = mk('div', 'sbmap3__ppl'); l.ppl.forEach(p => pp.append(mk('span', 'sbmap3__p' + (p.me ? ' is-me' : ''), p.name))); n.append(pp); }
      plane.append(n);
    }
    const tools = mk('div', 'sbmap3__tools'), zin = mk('button', '', '+'), zout = mk('button', '', '−'), home = mk('button', '', '⌂');
    zin.type = zout.type = home.type = 'button'; zin.title = '放大'; zout.title = '缩小'; home.title = '回到我在的地方';
    tools.append(zin, zout, home); wrap.append(plane, tools, mk('span', 'sbmap3__hint', '拖动看地图 · 滚轮或双指缩放'));
    box.replaceChildren(wrap);
    let v = ST[key];
    const fit = () => { const bw = wrap.clientWidth || 360, bh = wrap.clientHeight || 360, s = Math.max(bw / W, bh / H) * (d.img ? 1.35 : 1), me = d.locs.find(l => l.here) || d.locs[0];
      const cx = me ? me.x / 100 * W : W / 2, cy = me ? me.y / 100 * H : H / 2; return { s, x: bw / 2 - cx * s, y: bh / 2 - cy * s }; };
    const clamp = () => { const bw = wrap.clientWidth, bh = wrap.clientHeight, min = Math.min(bw / W, bh / H) * .9; v.s = Math.min(4, Math.max(min, v.s));
      const pw = W * v.s, ph = H * v.s; v.x = pw < bw ? (bw - pw) / 2 : Math.min(0, Math.max(bw - pw, v.x)); v.y = ph < bh ? (bh - ph) / 2 : Math.min(0, Math.max(bh - ph, v.y)); };
    const draw = () => { clamp(); plane.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`; plane.style.setProperty('--inv', Math.min(2.4, Math.max(.7, 1 / v.s)).toFixed(3)); ST[key] = v; };
    const zoomAt = (f, px, py) => { const s0 = v.s; v.s = Math.min(4, Math.max(.2, v.s * f)); const k = v.s / s0; v.x = px - (px - v.x) * k; v.y = py - (py - v.y) * k; draw(); };
    requestAnimationFrame(() => { if (!v) v = fit(); draw(); });
    zin.onclick = e => { e.stopPropagation(); zoomAt(1.3, wrap.clientWidth / 2, wrap.clientHeight / 2); };
    zout.onclick = e => { e.stopPropagation(); zoomAt(1 / 1.3, wrap.clientWidth / 2, wrap.clientHeight / 2); };
    home.onclick = e => { e.stopPropagation(); v = fit(); draw(); };
    wrap.addEventListener('wheel', e => { e.preventDefault(); const r = wrap.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const pts = new Map(); let moved = 0, pinch = 0;
    wrap.addEventListener('pointerdown', e => { if (e.target.closest('.sbmap3__tools')) return; wrap.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; wrap.classList.add('is-drag');
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
    wrap.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()], dd = Math.hypot(a.x - b.x, a.y - b.y), r = wrap.getBoundingClientRect(); if (pinch) zoomAt(dd / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); pinch = dd; moved += 10; return; }
      v.x += dx; v.y += dy; moved += Math.abs(dx) + Math.abs(dy); draw(); });
    const up = e => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) wrap.classList.remove('is-drag');
      if (was && moved < 6 && e.type === 'pointerup') { const n = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList?.contains('sbmap3__n')); if (n && o.onPick) o.onPick(n.dataset.id); } };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    return wrap;
  };
})();
