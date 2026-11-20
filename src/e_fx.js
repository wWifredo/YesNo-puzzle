/* =========================================================
   界面风格（每本剧本一套）与动效
   ========================================================= */
const SKINS = {
  apothecary:{label:"百子柜", fit:"古风、民国、宅门、医药与毒杀", clue:"drawer"},
  envelope:{label:"搜证信封", fit:"现代推理、通用本格", clue:"envelope"},
  playbill:{label:"场刊提词本", fit:"情感本、多幕剧、话剧感", clue:"flip"},
  dossier:{label:"牛皮纸案卷", fit:"刑侦、谍战、警署", clue:"stamp"},
  shadow:{label:"皮影戏台", fit:"民俗、志怪、古代传说", clue:"backlight"},
  poster:{label:"月份牌", fit:"老上海、民国摩登、歌舞厅", clue:"develop"},
  flapboard:{label:"车站翻牌", fit:"现代都市、旅途、欢乐机制", clue:"flap"},
  noir:{label:"常规悬疑", fit:"任何题材的稳妥选择", clue:"develop"},
  spectral:{label:"光谱", fit:"科幻、赛博、未来", clue:"scramble"}
};
function pickSkin(s, m){ if (Object.prototype.hasOwnProperty.call(SKINS, s)) return s; return ({ ink:"shadow", noir:"noir", gothic:"noir", horror:"noir", cyber:"spectral", romance:"playbill", wuxia:"shadow", playful:"flapboard" })[m?.theme] || "noir"; }
const MOTION = {
  theme:{ink:"水墨古风",noir:"民国黑色",gothic:"哥特古堡",horror:"恐怖惊悚",cyber:"赛博科幻",romance:"情感唯美",wuxia:"武侠江湖",playful:"欢乐机制"},
  titleEffect:{inkBleed:"墨晕显字",typewriter:"打字机",scramble:"乱码解密",flicker:"烛火闪烁",rise:"浮升",shatter:"碎片聚合",flap:"翻牌"},
  transition:{inkSpread:"墨染转场",curtain:"幕布开合",shutter:"百叶窗",glitch:"信号故障",fade:"雾化",slash:"剑痕劈开"},
  clueReveal:{drawer:"抽屉拉开",envelope:"信封掀开",flap:"翻牌",backlight:"背光亮起",flip:"卡片翻面",scramble:"解密",burn:"灼烧显现",develop:"照片显影",stamp:"盖章"},
  twistEffect:{quake:"震屏",flash:"闪白",blackout:"熄灯聚光",glitch:"故障"},
  endingEffect:{inkSpread:"墨染",petals:"落花",embers:"余烬",snow:"飞雪",confetti:"彩纸",lightRays:"光束",shatter:"碎裂"}
};
const THEMES = {
  ink:{titleEffect:"inkBleed",transition:"inkSpread",clueReveal:"develop",twistEffect:"blackout",endingEffect:"inkSpread",glyphs:"山水风云墨影雨雪梅竹"},
  noir:{titleEffect:"typewriter",transition:"shutter",clueReveal:"develop",twistEffect:"flash",endingEffect:"lightRays",glyphs:"壹贰叁肆伍陆柒捌玖拾"},
  gothic:{titleEffect:"flicker",transition:"curtain",clueReveal:"burn",twistEffect:"quake",endingEffect:"embers",glyphs:"†‡§¶◈"},
  horror:{titleEffect:"flicker",transition:"glitch",clueReveal:"burn",twistEffect:"glitch",endingEffect:"shatter",glyphs:"魑魅魍魉鬼哭"},
  cyber:{titleEffect:"scramble",transition:"glitch",clueReveal:"scramble",twistEffect:"glitch",endingEffect:"lightRays",glyphs:"01<>/▮▯"},
  romance:{titleEffect:"rise",transition:"fade",clueReveal:"flip",twistEffect:"flash",endingEffect:"petals",glyphs:"♡◇"},
  wuxia:{titleEffect:"shatter",transition:"slash",clueReveal:"stamp",twistEffect:"quake",endingEffect:"snow",glyphs:"刀剑江湖侠客风雪"},
  playful:{titleEffect:"rise",transition:"curtain",clueReveal:"flip",twistEffect:"quake",endingEffect:"confetti",glyphs:"★☆♪◎"}
};
function sanitizeMotion(m){ m = m || {}; const theme = pick(m.theme, MOTION.theme, "noir"), T = THEMES[theme];
  return { theme, intensity:clamp(Number(m.intensity) || 0.7, 0.3, 1), titleEffect:pick(m.titleEffect, MOTION.titleEffect, T.titleEffect), transition:pick(m.transition, MOTION.transition, T.transition), clueReveal:pick(m.clueReveal, MOTION.clueReveal, T.clueReveal), twistEffect:pick(m.twistEffect, MOTION.twistEffect, T.twistEffect), endingEffect:pick(m.endingEffect, MOTION.endingEffect, T.endingEffect) }; }

const FX = (() => {
  const G = window.gsap, ok = !!G, has = n => !!window[n];
  let reduced = REDUCED_Q.matches, M = sanitizeMotion({}), busy = null;
  const AK = new Set();
  if (ok) {
    G.registerPlugin(...["CustomEase","CustomWiggle","SplitText","ScrambleTextPlugin","TextPlugin","DrawSVGPlugin","MorphSVGPlugin","Flip","MotionPathPlugin","Physics2DPlugin","Draggable","InertiaPlugin","Observer","ScrollTrigger"].filter(has).map(n => window[n]));
    if (has("CustomEase")) { CustomEase.create("ink", "M0,0 C0.12,0.5 0.3,0.92 0.55,0.98 0.75,1 0.9,1 1,1"); CustomEase.create("slam", "M0,0 C0.4,0 0.55,1.25 0.7,1.08 0.82,0.96 0.92,1.01 1,1"); }
    if (has("CustomWiggle")) { CustomWiggle.create("quake", { wiggles:12, type:"easeOut" }); CustomWiggle.create("jitter", { wiggles:26, type:"random" }); CustomWiggle.create("swing", { wiggles:4, type:"easeOut" }); }
    G.defaults({ duration:0.6, ease:"expo.out" });
    G.matchMedia().add("(prefers-reduced-motion: reduce)", () => { reduced = true; return () => { reduced = false; }; });
  }
  const R = (a, b) => a + Math.random() * (b - a);
  const live = () => ok && !reduced;
  const css = n => getComputedStyle(document.body).getPropertyValue(n).trim() || "#d9b26a";
  const use = m => { M = sanitizeMotion(m); };
  const glyphs = () => THEMES[M.theme].glyphs;
  const fresh = (el, i) => { const k = el.dataset.ak; if (!k) return true; const key = i == null ? k : k + "#" + i; if (AK.has(key)) return false; AK.add(key); return true; };

  function title(el, eff){
    if (!live() || !el || !el.textContent.trim()) return;
    eff = eff || M.titleEffect; const text = el.textContent;
    if (eff === "typewriter" && has("TextPlugin")) { el.textContent = ""; el.classList.add("caret"); return G.to(el, { text:{ value:text }, duration:clamp(text.length * 0.12, .6, 2.6), ease:"none", onComplete:() => el.classList.remove("caret") }); }
    if (eff === "scramble" && has("ScrambleTextPlugin")) return G.to(el, { duration:1.6, scrambleText:{ text, chars:glyphs(), revealDelay:.35, speed:.5 } });
    if (!has("SplitText")) return G.from(el, { autoAlpha:0, y:16 });
    const ch = SplitText.create(el, { type:"chars" }).chars;
    switch (eff) {
      case "inkBleed": return G.from(ch, { autoAlpha:0, scale:1.7, filter:"blur(14px)", duration:1.3, ease:"ink", stagger:{ each:.08 } });
      case "flicker": { const acc = css("--accent"), tl = G.timeline(); tl.from(ch, { autoAlpha:0, duration:.05, stagger:{ each:.07, from:"random" } }).to(ch, { autoAlpha:.15, duration:.07, repeat:3, yoyo:true, ease:"none", stagger:{ each:.05, from:"random" } }, ">-0.15").fromTo(el, { textShadow:`0 2px 0px ${acc}` }, { textShadow:`0 2px 22px ${acc}`, duration:.8, yoyo:true, repeat:1 }, "<"); return tl; }
      case "shatter": return G.from(ch, { x:() => R(-320, 320), y:() => R(-220, 220), rotation:() => R(-200, 200), scale:() => R(.3, 2.2), autoAlpha:0, duration:1.3, ease:"expo.out", stagger:{ each:.035, from:"random" } });
      case "flap": G.set(el, { perspective:600 }); G.set(ch, { display:"inline-block" }); return G.from(ch, { rotationX:-100, transformOrigin:"50% 50% -0.3em", autoAlpha:0, duration:.55, ease:"back.out(1.8)", stagger:.05 });
      default: G.set(ch, { display:"inline-block" }); return G.from(ch, { yPercent:110, rotationX:-70, autoAlpha:0, transformOrigin:"50% 100%", duration:.9, ease:"back.out(1.6)", stagger:.045 });
    }
  }
  function story(box){
    if (!live() || !box) return null;
    const ps = $$("p", box); if (!ps.length) return null; const tl = G.timeline();
    if (M.titleEffect === "typewriter" && has("TextPlugin")) ps.forEach(p => { const t = p.textContent; p.textContent = ""; tl.to(p, { text:{ value:t }, duration:clamp(t.length * 0.045, .4, 4), ease:"none" }, "+=0.15"); });
    else if (M.titleEffect === "scramble" && has("ScrambleTextPlugin")) ps.forEach(p => tl.to(p, { duration:clamp(p.textContent.length * 0.02, .6, 2.2), scrambleText:{ text:p.textContent, chars:glyphs(), revealDelay:.2, speed:.6 } }, "-=0.3"));
    else if (M.theme === "ink" || M.theme === "wuxia") tl.fromTo(ps, { clipPath:"inset(0% 100% 0% 0%)", filter:"blur(6px)" }, { clipPath:"inset(0% 0% 0% 0%)", filter:"blur(0px)", duration:1.2, ease:"ink", stagger:.45, clearProps:"clipPath,filter" });
    else tl.from(ps, { y:22, autoAlpha:0, filter:"blur(4px)", duration:.9, stagger:.35, clearProps:"filter" });
    return tl;
  }
  // 进场：标题、主角元素、首页大标题、海报、身份卡片、面板滚动显现
  function enter(root){
    if (!live() || !root) return;
    $$("[data-fx=hero]", root).forEach(hero);
    $$("[data-fx=lib]", root).forEach(library);
    $$("[data-fx=roles]", root).forEach(roles);
    heads(root); panels(root);
    $$("[data-fx=title]", root).forEach(el => { if (fresh(el)) title(el, el.dataset.eff); });
    const mo = $$("[data-fx=moment]", root).filter((el, i) => fresh(el, i));
    if (mo.length) {
      G.from(mo, { y:24, autoAlpha:0, duration:.8, ease:"expo.out", stagger:{ amount:Math.min(.5, mo.length * .07) } });
    }
    $$("[data-fx=draw]", root).forEach(p => { if (has("DrawSVGPlugin")) G.from(p, { drawSVG:0, duration:1.4, ease:"power2.inOut", delay:.2 }); });
    $$("[data-fx=bars]", root).forEach(b => G.from(b, { scaleX:0, duration:.9, delay:.2 }));
    $$("[data-fx=story]", root).forEach(b => { if (!fresh(b)) return; const tl = story(b); if (tl) b._tl = tl; });
  }
  function hero(el){
    const t = $(".hero-title", el), lead = $(".hero-lead", el), acts = $$(".hero-in .row > *", el), cue = $(".scrollcue", el), tl = G.timeline({ delay:.1 });
    if (t && has("SplitText")) {
      const ch = SplitText.create(t, { type:"chars" }).chars; G.set(t, { perspective:900 });
      tl.from(ch, { yPercent:70, rotationX:-100, z:-160, autoAlpha:0, filter:"blur(12px)", transformOrigin:"50% 100%", duration:1.5, ease:"expo.out", stagger:.1, clearProps:"filter" });
      tl.add(() => ch.forEach((c, i) => G.to(c, { y:i % 2 ? -9 : -4, rotation:i % 2 ? 1.2 : -1.2, duration:2.4 + i * .35, ease:"sine.inOut", yoyo:true, repeat:-1 })));
    }
    if (lead && has("ScrambleTextPlugin")) { const txt = lead.textContent; lead.textContent = ""; tl.to(lead, { duration:2, scrambleText:{ text:txt, chars:"剧本线索真相凶手密室证词时间不在场谜", revealDelay:.15, speed:.9 } }, "-=1.1"); }
    tl.from(acts, { y:26, autoAlpha:0, duration:.9, stagger:.12 }, "-=1.4");
    if (cue) tl.from(cue, { autoAlpha:0, duration:.6 }, "-=.5");
    if (has("ScrollTrigger")) {
      G.to($(".hero-in", el), { yPercent:-22, autoAlpha:0, scale:.94, filter:"blur(14px)", ease:"none", scrollTrigger:{ trigger:el, start:"top top", end:"bottom 30%", scrub:true } });
      G.to($("#bg"), { scale:1.16, yPercent:-3, ease:"none", scrollTrigger:{ trigger:el, start:"top top", end:"bottom top", scrub:true } });
    }
  }
  function library(el){
    const vp = $(".lib-viewport", el), track = $(".lib-track", el), ps = $$(".poster", el); if (!ps.length) return;
    G.from(ps, { rotationY:-45, x:160, z:-240, autoAlpha:0, transformPerspective:1100, transformOrigin:"0% 50%", duration:1.3, ease:"expo.out", stagger:.13, scrollTrigger:has("ScrollTrigger") ? { trigger:el, start:"top 78%" } : undefined });
    if (!has("ScrollTrigger") || !matchMedia("(min-width: 901px)").matches) return;
    const over = () => Math.max(0, track.scrollWidth - vp.clientWidth);
    if (over() > 40) G.to(track, { x:() => -over(), ease:"none", scrollTrigger:{ trigger:el, start:"top 10%", end:() => "+=" + over(), pin:true, scrub:1, invalidateOnRefresh:true } });
  }
  function roles(el){
    const cards = $$(".role", el);
    G.from(cards, { rotationY:68, z:-280, x:90, autoAlpha:0, transformPerspective:1200, transformOrigin:"0% 50%", duration:1.4, ease:"expo.out", stagger:.16, delay:.3 });
    $$("svg.ic", el).forEach((s, i) => G.to(s, { y:-12, rotation:i % 2 ? 5 : -5, duration:2.2 + i * .5, ease:"sine.inOut", yoyo:true, repeat:-1 }));
  }
  function heads(root){
    if (!has("SplitText") || !has("ScrollTrigger")) return;
    $$(".sec-title", root).forEach(h => { const ch = SplitText.create(h, { type:"chars" }).chars; G.set(ch, { display:"inline-block" }); G.from(ch, { yPercent:110, rotation:10, autoAlpha:0, duration:1, ease:"expo.out", stagger:.06, scrollTrigger:{ trigger:h, start:"top 88%" } }); });
  }
  // 面板与卡片随滚动显现；首屏内的立即进场
  function panels(root){
    const top = $$(".panel,.pv-head,.script-head", root).filter(p => !p.parentElement.closest(".panel"));
    const cards = $$(".clue,.tile,details.card,.ending,.twist,.loc-list > div,.endpick label", root).filter(c => !c.closest(".fxlab,[data-fx=moment]"));
    if (!has("ScrollTrigger")) { G.from(top, { y:30, autoAlpha:0, stagger:.08 }); return; }
    const batch = (els, from, to) => { if (!els.length) return; G.set(els, from); const go = b => G.to(b, { ...to, overwrite:true }); ScrollTrigger.batch(els, { start:"top 94%", once:true, onEnter:go, onEnterBack:go }); };
    batch(top, { opacity:0, y:60, scale:.98 }, { opacity:1, y:0, scale:1, duration:1.1, ease:"expo.out", stagger:.12 });
    batch(cards, { opacity:0, y:34, rotationX:-18, transformPerspective:900, transformOrigin:"50% 0%" }, { opacity:1, y:0, rotationX:0, duration:.9, ease:"expo.out", stagger:.06, delay:.15 });
  }
  function cursor(){
    if (!ok || reduced || !matchMedia("(pointer: fine)").matches) return;
    const d = $("#cursor"), r = $("#cursor-ring"), q = (el, p, t) => G.quickTo(el, p, { duration:t, ease:"power3" });
    const dx = q(d, "x", .12), dy = q(d, "y", .12), rx = q(r, "x", .55), ry = q(r, "y", .55); let shown = false;
    addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; if (!shown) { shown = true; G.set([d, r], { x:e.clientX, y:e.clientY }); G.to(d, { autoAlpha:1, duration:.3 }); G.to(r, { autoAlpha:.55, duration:.3 }); } dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive:true });
    document.addEventListener("pointerover", e => { const hot = !!e.target.closest?.("a,button,[data-act],input,select,textarea,label,.wcard"); G.to(r, { scale:hot ? 1.9 : 1, autoAlpha:hot ? .95 : .55, duration:.35, overwrite:"auto" }); G.to(d, { scale:hot ? .4 : 1, duration:.3, overwrite:"auto" }); });
    document.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") G.fromTo(r, { borderWidth:4 }, { borderWidth:1, duration:.5, ease:"power2.out" }); });
    document.documentElement.addEventListener("mouseleave", () => { shown = false; G.to([d, r], { autoAlpha:0, duration:.3 }); });
  }
  function magnet(el, e){ if (!live() || el.disabled) return; if (!el._mx) { el._mx = G.quickTo(el, "x", { duration:.45, ease:"power3" }); el._my = G.quickTo(el, "y", { duration:.45, ease:"power3" }); } const r = el.getBoundingClientRect(); el._mx((e.clientX - r.left - r.width / 2) * .32); el._my((e.clientY - r.top - r.height / 2) * .45); }
  function unmagnet(el){ if (!el?._mx) return; el._mx = el._my = null; G.to(el, { x:0, y:0, duration:1, ease:"elastic.out(1,.35)", overwrite:"auto" }); }
  function press(el){ if (live()) G.fromTo(el, { scale:.95 }, { scale:1, duration:.55, ease:"back.out(3)", overwrite:"auto" }); }
  function blob(cx, cy, r, n, jit){ const f = v => v.toFixed(2), pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (1 + (Math.random() - .5) * jit); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    let d = `M${f(pts[0][0])},${f(pts[0][1])}`; for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]; d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`; } return d + "Z"; }
  function transition(type, swap){
    const run = () => { try { swap(); } catch (e) { console.error(e); } };
    if (busy) { busy.progress(1); busy = null; }
    if (!live() || !type || type === "none") { run(); return Promise.resolve(); }
    const tl = G.timeline(); busy = tl; const app = "#app";
    switch (type) {
      case "inkSpread": { if (!has("MorphSVGPlugin")) { tl.to(app, { autoAlpha:0, duration:.3 }).call(run).to(app, { autoAlpha:1, duration:.5 }); break; }
        const svg = $("#fx-ink"), p = $("path", svg), sx = R(20, 80), sy = R(20, 80), ex = R(20, 80), ey = R(20, 80);
        G.set(p, { attr:{ d:blob(sx, sy, 1.5, 10, .5) } }); G.set(svg, { autoAlpha:1 });
        tl.to(p, { morphSVG:blob(sx, sy, 150, 10, .3), duration:.8, ease:"power2.in" }).call(run).to(p, { morphSVG:blob(ex, ey, 1, 10, .5), duration:.95, ease:"power3.inOut" }, "+=0.08").set(svg, { autoAlpha:0 }); break; }
      case "curtain": { const box = $("#fx-curtain"), l = $(".l", box), r = $(".r", box); G.set(box, { autoAlpha:1 });
        tl.fromTo(l, { xPercent:-100 }, { xPercent:0, duration:.6, ease:"power3.in" }).fromTo(r, { xPercent:100 }, { xPercent:0, duration:.6, ease:"power3.in" }, "<");
        if (has("CustomWiggle")) tl.to([l, r], { skewX:2.5, duration:.5, ease:"quake" });
        tl.call(run).to(l, { xPercent:-100, duration:.85, ease:"power3.inOut" }, "+=0.1").to(r, { xPercent:100, duration:.85, ease:"power3.inOut" }, "<").set(box, { autoAlpha:0 }); break; }
      case "shutter": { const box = $("#fx-shutter"), bars = $$("i", box); G.set(box, { autoAlpha:1 });
        tl.fromTo(bars, { scaleY:0, transformOrigin:"50% 0%" }, { scaleY:1.02, duration:.32, ease:"power2.in", stagger:.035 }).call(run).to(bars, { scaleY:0, transformOrigin:"50% 100%", duration:.4, ease:"power2.out", stagger:.035 }, "+=0.08").set(box, { autoAlpha:0 }); break; }
      case "glitch": { const box = $("#fx-glitch"), st = $$("i", box); G.set(box, { autoAlpha:1 }); G.set(st, { autoAlpha:0 });
        for (let k = 0; k < 9; k++) { tl.to(st, { xPercent:() => R(-40, 40), scaleY:() => R(.2, 1.8), autoAlpha:() => R(.2, 1), duration:.055, ease:"none" }); if (k === 5) tl.call(run); }
        if (has("CustomWiggle")) tl.to(app, { skewX:10, x:14, duration:.45, ease:"jitter" }, 0);
        tl.to(st, { autoAlpha:0, duration:.12 }).set(box, { autoAlpha:0 }).set(app, { clearProps:"transform" }); break; }
      case "slash": { const svg = $("#fx-slash"), a = $(".a", svg), b = $(".b", svg), ln = $("line", svg); G.set(svg, { autoAlpha:1 }); G.set(a, { x:-110, y:-110 }); G.set(b, { x:110, y:110 }); G.set(ln, { autoAlpha:1 });
        if (has("DrawSVGPlugin")) tl.fromTo(ln, { drawSVG:"0% 0%" }, { drawSVG:"0% 100%", duration:.3, ease:"power4.in" });
        tl.to([a, b], { x:0, y:0, duration:.42, ease:"expo.in" }, "<0.08").call(run).to(ln, { autoAlpha:0, duration:.15 }).to(a, { x:-110, y:-110, duration:.75, ease:"expo.out" }, "+=0.06").to(b, { x:110, y:110, duration:.75, ease:"expo.out" }, "<").set(svg, { autoAlpha:0 }); break; }
      default: tl.to(app, { autoAlpha:0, filter:"blur(10px)", y:10, duration:.35, ease:"power2.in" }).call(run).fromTo(app, { autoAlpha:0, filter:"blur(10px)", y:-10 }, { autoAlpha:1, filter:"blur(0px)", y:0, duration:.6, ease:"expo.out", clearProps:"filter,transform" });
    }
    return new Promise(res => tl.eventCallback("onComplete", () => { if (busy === tl) busy = null; res(); }));
  }
  function clue(el, type){
    if (!live() || !el) return; type = type || M.clueReveal;
    switch (type) {
      case "drawer": G.fromTo(el, { yPercent:-14, scaleY:.9, transformOrigin:"50% 0%", autoAlpha:0, boxShadow:"0 0 0 rgba(0,0,0,0)" }, { yPercent:0, scaleY:1, autoAlpha:1, boxShadow:"0 16px 24px -12px rgba(0,0,0,.55)", duration:.75, ease:"back.out(1.5)", clearProps:"boxShadow" }); break;
      case "envelope": { const f = document.createElement("i"); f.className = "flapcover"; el.appendChild(f); const tl = G.timeline({ onComplete:() => f.remove() });
        tl.set(el, { transformPerspective:800 }).from(el, { y:18, autoAlpha:0, duration:.35 }).to(f, { rotationX:180, duration:.6, ease:"power2.inOut" }).from($$(".ch,h4,p", el), { y:14, autoAlpha:0, stagger:.08, duration:.5 }, "-=0.25").set(f, { autoAlpha:0 }); break; }
      case "flap": { const h = $("h4", el); G.from(el, { autoAlpha:0, duration:.15 }); if (h && has("SplitText")) { const ch = SplitText.create(h, { type:"chars" }).chars; G.set(ch, { display:"inline-block" }); G.from(ch, { rotationX:-100, transformOrigin:"50% 50% -0.3em", duration:.45, ease:"back.out(1.8)", stagger:.06 }); } if (has("ScrambleTextPlugin")) { const p = $("p", el); if (p) G.to(p, { duration:1.2, scrambleText:{ text:p.textContent, chars:"0123456789", revealDelay:.3, speed:.8 } }); } break; }
      case "backlight": G.fromTo(el, { filter:"brightness(.12) saturate(.3)" }, { filter:"brightness(1) saturate(1)", duration:1.7, ease:"power2.out", clearProps:"filter" }); break;
      case "flip": { const gl = document.createElement("i"); gl.className = "glint"; el.appendChild(gl);
        G.timeline().fromTo(el, { rotationY:-180, autoAlpha:0, transformPerspective:900 }, { rotationY:0, autoAlpha:1, duration:1, ease:"back.out(1.3)" }).to(gl, { xPercent:240, duration:.8, ease:"power2.inOut", onComplete:() => gl.remove() }, "-=0.35"); break; }
      case "scramble": { const h = $("h4", el), p = $("p", el); G.from(el, { autoAlpha:0, duration:.2 }); if (has("ScrambleTextPlugin")) { if (h) G.to(h, { duration:1, scrambleText:{ text:h.textContent, chars:glyphs(), speed:.6 } }); if (p) G.to(p, { duration:1.6, scrambleText:{ text:p.textContent, chars:glyphs(), revealDelay:.3, speed:.6 } }); } break; }
      case "burn": el.classList.add("burning"); G.fromTo(el, { "--burn":"0%" }, { "--burn":"160%", duration:1.8, ease:"power2.inOut", onComplete:() => el.classList.remove("burning") }); break;
      case "stamp": { const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"); s.setAttribute("viewBox", "0 0 44 44"); s.setAttribute("class", "stampmark"); s.innerHTML = `<rect x="3" y="3" width="38" height="38" rx="4"></rect><text x="22" y="29" text-anchor="middle">证</text>`; el.appendChild(s);
        const tl = G.timeline(); tl.from(el, { scale:1.6, rotation:-8, autoAlpha:0, duration:.45, ease:"slam" }); if (has("DrawSVGPlugin")) tl.from($("rect", s), { drawSVG:0, duration:.5 }, ">-0.1"); tl.from($("text", s), { scale:2.4, autoAlpha:0, transformOrigin:"50% 50%", duration:.3, ease:"back.out(3)" }, "<0.2"); if (has("CustomWiggle")) tl.to(el.parentElement || el, { x:6 * M.intensity, duration:.4, ease:"quake" }, "<"); break; }
      default: G.fromTo(el, { filter:"sepia(1) brightness(2.3) contrast(.6) blur(6px)", autoAlpha:.3 }, { filter:"sepia(0) brightness(1) contrast(1) blur(0px)", autoAlpha:1, duration:2.2, ease:"power1.out", clearProps:"filter" });
    }
  }
  function overlayText(box, ttl, text, eff){
    const t = $(".t", box); t.textContent = ttl; $(".s", box).innerHTML = paras(text);
    if (live()) { G.delayedCall(.05, () => title(t, eff)); G.from($$(".s p", box), { y:18, autoAlpha:0, stagger:.2, duration:.7, delay:.6 }); }
  }
  function twist(t, type){
    type = type || M.twistEffect; const box = $("#fx-twist"), inner = $(".box", box); box.classList.toggle("spot", type === "blackout");
    overlayText(box, t.title || "转折", t.content || "", type === "glitch" ? "scramble" : type === "blackout" ? M.titleEffect : "shatter");
    if (!ok) { box.style.visibility = "visible"; return; }
    G.killTweensOf(box); const tl = G.timeline(); tl.set(box, { autoAlpha:1 });
    if (reduced) return;
    if (type === "quake") { tl.from(box, { autoAlpha:0, duration:.15 }); if (has("CustomWiggle")) tl.to(["#app", inner], { x:22 * M.intensity, y:6 * M.intensity, rotation:.6, duration:1.1, ease:"quake" }, 0); }
    else if (type === "flash") tl.fromTo("#fx-flash", { autoAlpha:1 }, { autoAlpha:0, duration:1.1, ease:"power2.out" }, 0).from(inner, { scale:1.25, filter:"blur(8px)", duration:.9, clearProps:"filter" }, 0);
    else if (type === "blackout") tl.fromTo(box, { "--r":"0%" }, { "--r":"38%", duration:1.6, ease:"power2.inOut" }, 0.2);
    else { const st = $("#fx-glitch"), ss = $$("i", st); tl.set(st, { autoAlpha:1 }, 0); for (let k = 0; k < 7; k++) tl.to(ss, { xPercent:() => R(-50, 50), scaleY:() => R(.1, 1.5), autoAlpha:() => R(0, .9), duration:.06, ease:"none" }); tl.to(ss, { autoAlpha:0, duration:.1 }).set(st, { autoAlpha:0 }); if (has("CustomWiggle")) tl.to(inner, { skewX:14, duration:.5, ease:"jitter" }, 0); }
  }
  function particles(kind, n){
    if (!live() || !has("Physics2DPlugin")) return; const box = $("#fx-particles"), W = innerWidth, H = innerHeight; n = Math.round(n * M.intensity);
    const cols = ["#ffcf4a","#ff6b6b","#4ad1ff","#7cff9b","#c98bff","#ffffff"];
    for (let i = 0; i < n; i++) {
      const d = document.createElement("i"); d.className = "fxp " + kind; box.appendChild(d);
      let x = R(0, W), y = -20, vel = R(40, 120), ang = R(70, 110), grav = R(30, 80), dur = R(4, 7);
      if (kind === "embers") { y = H + 10; ang = R(240, 300); vel = R(60, 180); grav = -R(10, 40); }
      if (kind === "confetti") { x = W / 2 + R(-60, 60); y = H * .75; ang = R(225, 315); vel = R(650, 1050); grav = 900; dur = R(2.4, 3.6); d.style.background = G.utils.random(cols); }
      if (kind === "ink") { x = R(0, W); y = R(0, H); vel = R(20, 60); ang = R(0, 360); grav = 0; dur = R(2, 3); }
      G.set(d, { x, y, rotation:R(0, 360) });
      G.to(d, { duration:dur, physics2D:{ velocity:vel, angle:ang, gravity:grav }, rotation:`+=${R(-540, 540)}`, ease:"none", onComplete:() => d.remove() });
      G.to(d, { autoAlpha:0, duration:.8, delay:dur - .8 });
      if (kind === "ink") G.fromTo(d, { scale:.2 }, { scale:R(3, 8), duration:dur, ease:"power2.out" });
    }
  }
  function ending(e, culprit){
    const type = e.effect || M.endingEffect, box = $("#fx-end"), inner = $(".box", box);
    overlayText(box, e.name || "结局", (culprit ? `真凶：${culprit}\n` : "") + (e.text || ""), type === "shatter" ? "shatter" : M.titleEffect);
    if (!ok) { box.style.visibility = "visible"; return; }
    G.killTweensOf(box); G.fromTo(box, { autoAlpha:0 }, { autoAlpha:1, duration:.8 });
    if (reduced) return;
    if (type === "lightRays") { G.set("#fx-rays", { autoAlpha:0, rotation:0 }); G.to("#fx-rays", { autoAlpha:1, duration:1.6 }); G.to("#fx-rays", { rotation:40, duration:14, ease:"none" }); G.to("#fx-rays", { autoAlpha:0, duration:2, delay:9 }); }
    else if (type === "inkSpread") particles("ink", 36);
    else if (type === "shatter") { if (has("CustomWiggle")) G.to(inner, { x:16, duration:.8, ease:"quake" }); particles("embers", 30); }
    else particles(type, type === "confetti" ? 140 : 90);
  }
  function close(){ if (!ok) { $("#fx-twist").style.visibility = $("#fx-end").style.visibility = "hidden"; return; } G.to(["#fx-twist", "#fx-end", "#fx-rays"], { autoAlpha:0, duration:.5 }); }
  function toast(html){ const t = document.createElement("div"); t.className = "toast"; t.innerHTML = html; $("#toasts").appendChild(t);
    if (!ok) { setTimeout(() => t.remove(), 4200); return; }
    G.timeline({ onComplete:() => t.remove() }).from(t, { x:60, autoAlpha:0, duration:.5, ease:"back.out(1.6)" }).to(t, { x:60, autoAlpha:0, duration:.4, ease:"power2.in" }, "+=3.6"); }
  function tilt(el, e){ if (!live() || !el || el.disabled) return; const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    if (!el._rx) { G.set(el, { transformPerspective:900 }); el._rx = G.quickTo(el, "rotationX", { duration:.5, ease:"power3" }); el._ry = G.quickTo(el, "rotationY", { duration:.5, ease:"power3" }); } el._rx(-py * 8); el._ry(px * 11); el.style.setProperty("--gx", ((px + .5) * 100).toFixed(1) + "%"); el.style.setProperty("--gy", ((py + .5) * 100).toFixed(1) + "%"); }
  function untilt(el){ if (el?._rx) { el._rx(0); el._ry(0); } }
  function rail(root, idx){
    if (!root || !ok) return; const svg = $("svg", root), lis = $$(".steps li", root); if (!svg || !lis.length) return;
    const top = root.getBoundingClientRect().top, ys = lis.map(li => { const b = li.getBoundingClientRect(); return b.top - top + b.height / 2; });
    let d = `M14,${ys[0].toFixed(1)}`; for (let i = 1; i < ys.length; i++) { const my = (ys[i - 1] + ys[i]) / 2; d += ` C${i % 2 ? 22 : 6},${my.toFixed(1)} ${i % 2 ? 22 : 6},${my.toFixed(1)} 14,${ys[i].toFixed(1)}`; }
    svg.setAttribute("viewBox", `0 0 30 ${root.clientHeight}`); svg.style.height = root.clientHeight + "px";
    $(".rt", svg).setAttribute("d", d); const rf = $(".rf", svg); rf.setAttribute("d", d); const mk = $(".rmk", svg);
    if (!has("DrawSVGPlugin") || !has("MotionPathPlugin")) { G.set(mk, { x:14, y:ys[idx] }); return; }
    const total = rf.getTotalLength(), fracAt = i => { let lo = 0, hi = total; for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; if (rf.getPointAtLength(mid).y < ys[i]) lo = mid; else hi = mid; } return lo / total; };
    const f1 = fracAt(idx), f0 = rail.f0 ?? f1; rail.f0 = f1; const dur = reduced ? 0 : .9;
    G.fromTo(rf, { drawSVG:`0% ${(f0 * 100).toFixed(2)}%` }, { drawSVG:`0% ${(f1 * 100).toFixed(2)}%`, duration:dur, ease:"power2.inOut" });
    G.to(mk, { motionPath:{ path:rf, align:rf, alignOrigin:[.5, .5], start:f0, end:f1 }, duration:dur || .001, ease:"power2.inOut" });
  }
  function flip(selector, change){ if (!live() || !has("Flip")) { change(); return; } const st = Flip.getState(selector); change(); Flip.from(st, { targets:selector, duration:.65, ease:"power3.inOut", absolute:true, scale:true, fade:true }); }
  function reading(el, chunks){ let i = 0; const next = () => { if (!el.isConnected) { clearInterval(timer); return; } const t = chunks[i++ % chunks.length]; if (live() && has("ScrambleTextPlugin")) G.to(el, { duration:1.3, scrambleText:{ text:t, chars:glyphs(), speed:.7 } }); else el.textContent = t; };
    const timer = setInterval(next, 2600); next(); return () => clearInterval(timer); }
  return { ok, G, use, get M(){ return M; }, get reduced(){ return reduced; }, title, story, enter, transition, clue, twist, ending, close, particles, toast, tilt, untilt, rail, cursor, magnet, unmagnet, press, flip, reading, has };
})();
