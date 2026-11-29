/* 掷骰动画（主持人页和玩家页共用）：骰子从下面飞进来、翻滚、落地弹一下，翻出点数，再显示合计和成功等级。
   DiceFX.throw(entry, { small }) —— entry 是服务器回来的掷骰记录：{ expr, rolls, total, level, who, label, bp } */
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const css = `
.dthrow { position: fixed; inset: 0; z-index: 400; display: grid; place-items: center; align-content: center; gap: 14px; pointer-events: auto; cursor: pointer;
  background: radial-gradient(60% 50% at 50% 50%, rgba(255,255,255,.55), rgba(232,238,250,.35) 60%, rgba(19,32,26,.12)); backdrop-filter: blur(2px); }
.dthrow.is-small { background: none; backdrop-filter: none; pointer-events: none; align-content: end; padding-bottom: 14vh; }
.dthrow__who { font: 800 14px "Noto Sans SC", sans-serif; color: #3d4a6b; letter-spacing: .04em; }
.dthrow__row { position: relative; display: flex; gap: 18px; flex-wrap: wrap; justify-content: center; max-width: min(92vw, 640px); }
.dcube { position: relative; width: 92px; height: 92px; border-radius: 26px; display: grid; place-items: center;
  background: linear-gradient(150deg, #ffffff 0%, #f4f1ff 55%, #e9f7ff 100%);
  box-shadow: 0 26px 40px -20px rgba(60,70,140,.6), inset 0 -7px 0 rgba(60,70,140,.08), inset 0 0 0 2px rgba(255,255,255,.95); }
.dcube::before { content: ""; position: absolute; inset: -2px; border-radius: inherit; padding: 2px; background: conic-gradient(from 30deg, #7fd8ff, #b08cff, #ff97cf, #ffe27a, #7fe8b4, #7fd8ff);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; opacity: .9; }
.dcube b { font: 900 38px "DM Mono", ui-monospace, Consolas, monospace; color: #13201a; letter-spacing: -.02em; }
.dcube em { position: absolute; bottom: 7px; font: 700 10px "Noto Sans SC", sans-serif; font-style: normal; color: rgba(19,32,26,.4); }
.dcube .pips { width: 64px; height: 64px; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); place-items: center; }
.dcube .pips i { width: 13px; height: 13px; border-radius: 50%; }
.dcube .pips i.on { background: #13201a; box-shadow: inset 0 -2px 0 rgba(255,255,255,.25); }
.dcube.is-lose { opacity: .35; transform: scale(.82); }
.dshadow { position: absolute; left: 50%; bottom: -16px; width: 70px; height: 12px; margin-left: -35px; border-radius: 50%; background: rgba(40,50,110,.22); filter: blur(4px); }
.dthrow__sum { display: flex; align-items: baseline; gap: 12px; font: 900 20px "Noto Sans SC", sans-serif; color: #13201a; }
.dthrow__sum b { font: 900 44px "DM Mono", ui-monospace, monospace; }
.dthrow__lv { padding: 4px 14px; border-radius: 999px; font: 900 16px "Noto Sans SC", sans-serif; background: #eef2fb; color: #3d4a6b; }
.dthrow__lv.lv-good { background: linear-gradient(120deg, #e3f7ea, #e6f2ff); color: #1f7a4d; }
.dthrow__lv.lv-crit { background: linear-gradient(120deg, #ffe29a, #ffb3d9); color: #8a3b00; }
.dthrow__lv.lv-bad { background: #fde8ee; color: #b2384c; }
.dthrow__lv.lv-fumble { background: #2b1a22; color: #ffb3c6; }
.dthrow.is-small .dcube { width: 64px; height: 64px; border-radius: 18px; } .dthrow.is-small .dcube b { font-size: 26px; } .dthrow.is-small .dcube .pips { width: 44px; height: 44px; } .dthrow.is-small .dcube .pips i { width: 9px; height: 9px; }
.dthrow.is-small .dthrow__sum b { font-size: 30px; } .dthrow.is-small .dthrow__sum { font-size: 15px; }
`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const facesOf = expr => { const out = []; String(expr || '').toLowerCase().split('+').forEach(t => { const m = /^(\d*)d(\d+)$/.exec(t.trim()); if (m) for (let i = 0; i < (+m[1] || 1); i++) out.push(+m[2]); }); return out; };
  const paint = (cube, f, v) => { cube.replaceChildren(); if (f === 6) { const g = el('div', 'pips'); for (let k = 0; k < 9; k++) g.append(el('i', PIPS[v]?.includes(k) ? 'on' : '')); cube.append(g); } else { cube.append(el('b', '', String(v))); cube.append(el('em', '', f + '面')); } };
  const lvClass = lv => lv === '大成功' ? 'lv-crit' : lv === '大失败' ? 'lv-fumble' : /成功/.test(lv || '') ? 'lv-good' : 'lv-bad';
  const words = e => { const fs = facesOf(e.expr); if (!fs.length) return ''; const f = fs[0]; return `${f}面骰子投${fs.length}次`; };
  let q = [], busy = false;
  function run(e, o) {
    busy = true; const small = !!o.small, w = el('div', 'dthrow' + (small ? ' is-small' : '')), row = el('div', 'dthrow__row');
    const bpMode = e.bp && e.rolls?.length > 1; let faces = bpMode ? e.rolls.map(() => 100) : facesOf(e.expr); let vals = bpMode ? e.rolls : (e.rolls || []).slice();
    if (!faces.length) { faces = [100]; vals = [e.total]; }
    if (faces.length > 8) { faces = faces.slice(0, 8); vals = vals.slice(0, 8); }
    const cubes = faces.map((f, i) => { const wrap = el('div'); wrap.style.position = 'relative'; const c = el('div', 'dcube'); paint(c, f, 1 + Math.floor(Math.random() * f)); wrap.append(el('div', 'dshadow'), c); row.append(wrap); return { wrap, c, f, v: vals[i] }; });
    const who = el('div', 'dthrow__who', [e.who, e.label, words(e) + (e.bp ? (e.bp > 0 ? `（${e.bp} 个奖励骰）` : `（${-e.bp} 个惩罚骰）`) : '')].filter(Boolean).join(' · '));
    const sum = el('div', 'dthrow__sum'); sum.style.opacity = '0';
    if (cubes.length > 1 && !bpMode) sum.append(el('span', '', '合计'), el('b', '', String(e.total))); else if (bpMode) sum.append(el('span', '', '取'), el('b', '', String(e.total)));
    if (e.level) sum.append(el('span', 'dthrow__lv ' + lvClass(e.level), e.level));
    w.append(who, row, sum); document.body.append(w);
    const done = () => { if (!w.isConnected) return; w.remove(); busy = false; o.onDone?.(); const n = q.shift(); if (n) run(n.e, n.o); };
    if (!small) w.addEventListener('click', () => { gsap.killTweensOf(w); gsap.to(w, { opacity: 0, duration: .2, onComplete: done }); });
    if (RM || !window.gsap) { cubes.forEach(x => paint(x.c, x.f, x.v)); sum.style.opacity = '1'; setTimeout(done, small ? 1600 : 2200); return; }
    const T = small ? .7 : 1.05, tl = gsap.timeline();
    tl.fromTo(w, { opacity: 0 }, { opacity: 1, duration: .18 });
    cubes.forEach((x, i) => {
      const dx = (Math.random() - .5) * 160, rot = (Math.random() < .5 ? -1 : 1) * (360 + Math.random() * 360), sh = x.wrap.querySelector('.dshadow');
      let tick = 0; const flick = setInterval(() => { paint(x.c, x.f, 1 + Math.floor(Math.random() * x.f)); if (++tick > 40) clearInterval(flick); }, 55);
      tl.fromTo(x.c, { x: dx, y: innerHeight * .55, rotation: rot, scale: .55 }, { x: 0, y: 0, rotation: 0, scale: 1, duration: T, ease: 'power3.out' }, .05 + i * .07)
        .fromTo(sh, { scale: .3, opacity: 0 }, { scale: 1, opacity: 1, duration: T, ease: 'power3.out' }, .05 + i * .07)
        .to(x.c, { y: -26, duration: .16, ease: 'power2.out' }, `>-0.02`)
        .to(x.c, { y: 0, duration: .34, ease: 'bounce.out', onStart: () => { clearInterval(flick); paint(x.c, x.f, x.v); } });
    });
    if (bpMode) tl.add(() => cubes.forEach(x => { if (x.v !== e.total) x.c.classList.add('is-lose'); }));
    tl.fromTo(sum, { y: 16, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .45, ease: 'back.out(2.2)' }, '-=0.05')
      .to(w, { opacity: 0, duration: .35, ease: 'power2.in', onComplete: done }, `+=${small ? .9 : 1.6}`);
  }
  window.DiceFX = { throw(e, o = {}) { if (!e) return; if (busy) { if (q.length < 3) q.push({ e, o }); return; } run(e, o); }, words };
})();
