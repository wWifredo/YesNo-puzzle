/* 结局流程图：主持人和玩家共用。
   map = { cols: ["开局", …], nodes: [{ id, col, label, sub, desc, hint, end, state }], edges: [[from, to], …] }
   state："on" 走过 · "pick" 玩家选的（黄色，算走过） · "open" 还有可能 · "off" 已错过 · "" 没走到
   FlowMap.render(容器, map, { animate, onPick }) */
(() => {
  const CSS = `
.fm { position: relative; overflow: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; border-radius: 18px; background: #fff; }
.fm__in { position: relative; margin: 0 auto; }
.fm__svg { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
.fm__e { fill: none; stroke: rgba(19,32,26,.14); stroke-width: 2; }
.fm__e.is-on { stroke: url(#fmg); stroke-width: 4; stroke-linecap: round; }
.fm__e.is-open { stroke: rgba(123,91,214,.4); stroke-dasharray: 5 6; }
.fm__c { position: absolute; top: 10px; font: 800 11px/1 "Noto Sans SC", sans-serif; letter-spacing: .12em; color: rgba(19,32,26,.42); text-align: center; white-space: nowrap; }
.fm__n { position: absolute; display: grid; align-content: center; gap: 2px; padding: 6px 12px; border: 0; border-radius: 14px; text-align: left; font: 800 13px/1.25 "Noto Sans SC", sans-serif; color: rgba(19,32,26,.55);
  background: #f3f5f8; box-shadow: inset 0 0 0 1px rgba(19,32,26,.06); cursor: pointer; transition: transform .25s cubic-bezier(.3,1.7,.5,1), box-shadow .25s; }
.fm__n span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm__n small { font-weight: 600; font-size: 11px; opacity: .8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm__n:hover { transform: translateY(-2px) scale(1.04); box-shadow: 0 10px 22px -12px rgba(40,60,120,.5), inset 0 0 0 1px rgba(19,32,26,.1); }
.fm__n.is-end { border-radius: 18px; padding: 8px 14px; font-size: 14px; }
.fm__n.is-end::before { content: "★"; position: absolute; right: 10px; top: 6px; font-size: 11px; opacity: .5; }
.fm__n.is-on { color: #fff; background: linear-gradient(135deg, #6a48c9, #3c8fd6); box-shadow: 0 12px 26px -14px rgba(74,72,201,.9); }
.fm__n.is-on.is-end { background: linear-gradient(135deg, #c9487f, #6a48c9 55%, #3c8fd6); }
.fm__n.is-pick { color: #3b2a00; background: linear-gradient(135deg, #ffe066, #f2b705); box-shadow: 0 12px 26px -14px rgba(178,132,0,.9); }
.fm__n.is-open { color: #5b3fb8; background: #fff; box-shadow: inset 0 0 0 2px rgba(123,91,214,.55); }
.fm__n.is-off { opacity: .42; text-decoration: line-through; text-decoration-color: rgba(19,32,26,.35); }
.fm__n.is-sel { outline: 3px solid rgba(60,143,214,.45); outline-offset: 2px; }
.fm__pop { position: sticky; left: 0; bottom: 0; margin: 0; padding: 12px 14px; border-top: 1px solid rgba(19,32,26,.06); background: rgba(255,255,255,.96); font: 500 14px/1.7 "Noto Sans SC", sans-serif; white-space: pre-wrap; }
.fm__pop b { display: block; font-size: 15px; }
.fm__pop i { display: block; font-style: normal; color: #6a48c9; font-size: 13px; }
`;
  const css = () => { if (document.getElementById('fm-css')) return; const s = document.createElement('style'); s.id = 'fm-css'; s.textContent = CSS; document.head.append(s); };
  const mk = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  function layout(map) {
    const nodes = (map.nodes || []).filter(n => n && n.id), by = new Map(nodes.map(n => [n.id, n])), C = Math.max(1, ...nodes.map(n => (+n.col || 0) + 1), (map.cols || []).length);
    const edges = (map.edges || []).filter(e => by.has(e[0]) && by.has(e[1])), parents = new Map(nodes.map(n => [n.id, []]));
    edges.forEach(([a, b]) => parents.get(b).push(a));
    const cols = Array.from({ length: C }, () => []); nodes.forEach(n => cols[+n.col || 0].push(n));
    const idx = new Map();  // 按上一列父节点的平均位置排，减少交叉
    cols.forEach((list, c) => { if (c) list.sort((x, y) => avg(x) - avg(y)); list.forEach((n, i) => idx.set(n.id, i)); });
    function avg(n) { const ps = parents.get(n.id).filter(p => idx.has(p)); return ps.length ? ps.reduce((a, p) => a + idx.get(p), 0) / ps.length : 99; }
    return { nodes, by, C, cols, edges };
  }
  function render(box, map, opt = {}) {
    css(); map = { ...map, nodes: (map.nodes || []).map(n => ({ ...n, state: n.state != null ? n.state : (n.on ? 'on' : '') })) }; const L = layout(map), W = opt.colW || 176, NW = W - 34, H = 50, HE = 60, G = 14, TOP = 38, PADX = 18;
    const rowsH = L.cols.map(list => list.reduce((a, n) => a + (n.end ? HE : H) + G, -G)), maxH = Math.max(...rowsH, H), width = L.C * W + PADX * 2 - (W - NW), height = TOP + maxH + 24;
    const wrap = mk('div', 'fm'), inn = mk('div', 'fm__in'); inn.style.width = width + 'px'; inn.style.height = height + 'px';
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'fm__svg'); svg.setAttribute('width', width); svg.setAttribute('height', height);
    svg.innerHTML = '<defs><linearGradient id="fmg" x1="0" x2="1"><stop offset="0" stop-color="#6a48c9"/><stop offset="1" stop-color="#3c8fd6"/></linearGradient></defs>';
    inn.append(svg);
    (map.cols || []).forEach((t, c) => { const h = mk('div', 'fm__c', t); h.style.left = PADX + c * W + 'px'; h.style.width = NW + 'px'; inn.append(h); });
    const pos = new Map(), els = new Map(), pop = mk('p', 'fm__pop'); pop.hidden = true;
    L.cols.forEach((list, c) => { let y = TOP + (maxH - rowsH[c]) / 2;
      list.forEach(n => { const h = n.end ? HE : H, b = mk('button', 'fm__n' + (n.end ? ' is-end' : '') + (n.state ? ' is-' + n.state : '')); b.type = 'button';
        b.style.left = PADX + c * W + 'px'; b.style.top = y + 'px'; b.style.width = NW + 'px'; b.style.height = h + 'px';
        b.append(mk('span', '', n.label || '')); if (n.sub) b.append(mk('small', '', n.sub));
        b.addEventListener('click', () => { const same = !pop.hidden && pop.dataset.id === n.id; els.forEach(x => x.classList.remove('is-sel'));
          if (same) { pop.hidden = true; return; } b.classList.add('is-sel'); pop.dataset.id = n.id; pop.replaceChildren(mk('b', '', n.label + (n.sub ? ' · ' + n.sub : '')));
          if (n.desc) pop.append(document.createTextNode(n.desc)); if (n.hint) pop.append(mk('i', '', n.hint)); pop.hidden = false; opt.onPick?.(n); });
        pos.set(n.id, { x: PADX + c * W, y, h }); els.set(n.id, b); inn.append(b); y += h + G; }); });
    const paths = L.edges.map(([a, b]) => { const p = pos.get(a), q = pos.get(b), x1 = p.x + NW, y1 = p.y + p.h / 2, x2 = q.x, y2 = q.y + q.h / 2, dx = Math.max(30, (x2 - x1) / 2);
      const na = L.by.get(a), nb = L.by.get(b), lit = x => x === 'on' || x === 'pick', st = lit(na.state) && lit(nb.state) ? 'on' : (lit(na.state) || na.state === 'open') && nb.state === 'open' ? 'open' : '';
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`); path.setAttribute('class', 'fm__e' + (st ? ' is-' + st : '')); path.dataset.col = L.by.get(a).col || 0;
      if (st === 'on') svg.append(path); else svg.insertBefore(path, svg.children[1] || null); return path; });
    wrap.append(inn, pop); box.replaceChildren(wrap);
    if (opt.animate !== false && window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      L.cols.forEach((list, c) => gsap.fromTo(list.map(n => els.get(n.id)), { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .6, ease: 'back.out(2)', stagger: .05, delay: .1 + c * .22, clearProps: 'transform,opacity' }));
      paths.filter(p => p.classList.contains('is-on')).forEach(p => { const len = p.getTotalLength(); gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: .5, ease: 'power2.inOut', delay: .3 + (+p.dataset.col) * .22, clearProps: 'strokeDasharray,strokeDashoffset' }); });
    }
    const first = [...els.values()].find(e => e.classList.contains('is-on') && e.classList.contains('is-end')); if (first) setTimeout(() => { wrap.scrollLeft = wrap.scrollWidth; }, 50);
    return wrap;
  }
  window.FlowMap = { render };
})();
