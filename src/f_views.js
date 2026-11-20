
/* =========================================================
   状态
   ========================================================= */
const KEY = "jbs-workshop-v3";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let state = load() || {};
state.cases = arr(state.cases); state.games = state.games || {}; state.currentId = state.currentId || "sample"; state.seat = state.seat || {}; state.tableOpen = state.tableOpen || null; state.wall = state.wall || {}; state.noticed = state.noticed || {};
const persist = () => { window.JBS?.save?.(state); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { FX.toast("本地空间不足，内容可能没有保存。可以删除旧剧本后再试。"); } };
const ui = { truth:false, ptab:"mine", cardOpen:false, seatPick:null, delArm:null, resetArm:false, busy:false, steps:null, importMsg:null, syncMsg:"", mode:"host", stage:false, linkMode:false, linkFrom:null, torch:false };
const allCases = () => [SAMPLE, ...state.cases];
const cur = () => allCases().find(c => c.id === state.currentId) || SAMPLE;
const newGame = c => ({ step:0, released:[], votes:{}, ending:-1, endingShown:false, endingAt:0, announcement:"", scene:c?.flow?.[0]?.scene || 0, twist:null });
const game = () => (state.games[cur().id] ||= newGame(cur()));
const imgSrc = im => im?.assetId ? "/_blob/" + im.assetId : (im?.dataUrl || "");
const GAN = "甲乙丙丁戊己庚辛壬癸", NUM = "一二三四五六";
const address = i => GAN[Math.floor(i / 6) % 10] + NUM[i % 6];
const addr = (c, id) => { const i = arr(c.clues).findIndex(x => x.id === id); return i < 0 ? String(id) : address(i); };
const skinOf = c => pickSkin(c?.skin, c?.motion);
const IC = {
  x:`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path></svg>`,
  chev:`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  arrow:`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5L15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  sound:`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6h2.5L8.5 3v10L5 10H2.5z" fill="currentColor"></path><path d="M11 5.5q1.6 2.5 0 5M12.8 3.8q3 4.2 0 8.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"></path></svg>`,
  full:`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>`
};
const SA = window.JBS || null;
const use = n => (window.claude && window.claude.use) ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const caps = { sample:use("sample"), db:use("db"), user:use("user"), assets:use("assets"), downloads:use("downloads") };
const remote = { pub:null, live:null, cards:[], status:"idle", subs:false };
let DB = null, EDITOR = true;

/* =========================================================
   路由与渲染
   ========================================================= */
const ROUTES = ["home","role","host","console","studio","play"];
function route(){ let v = location.hash.slice(1); if (!ROUTES.includes(v)) v = "home"; if (!EDITOR && ["host","console","studio"].includes(v)) v = "play"; return v; }
const HOSTNAV = [["host","主持人手册"],["console","开局控制台"],["studio","场景与动效"],["role","换身份"]];
let vctx = null, bgStage = null, seenClues = null, lastKey = "", draggables = [];
const immersive = v => ["role","play"].includes(v);
function currentSkin(v){ if (v === "home") return ""; if (v === "play" && ui.mode === "player") return remote.pub ? pickSkin(remote.pub.skin, remote.pub.motion) : "apothecary"; return skinOf(cur()); }
function currentMotion(v){ if (v === "home") return { theme:"ink" }; if (v === "play" && ui.mode === "player") return remote.pub?.motion || {}; return cur().motion; }
function renderKey(){ const v = route(), t = v === "play" ? table() : null; return [v, cur().id, ui.mode, ui.stage, ui.ptab, ui.cardOpen, ui.seatPick, t ? (t.live?.step ?? 0) : "", t ? state.seat[t.pub.tableId] : "", v === "console" ? game().step : "", ui.truth, skinOf(cur())].join("|"); }
function render(force){
  const v = route(), key = renderKey(), quiet = !force && key === lastKey; lastKey = key;
  FX.use(currentMotion(v));
  document.body.dataset.skin = currentSkin(v);
  document.body.classList.toggle("immersive", immersive(v));
  document.body.classList.toggle("stage", v === "play" && ui.stage);
  const host = ["host","console","studio"].includes(v);
  document.body.classList.toggle("dim", host);
  $("#tabs").innerHTML = host ? HOSTNAV.map(([h, n]) => `<a href="#${h}" ${h === v ? 'aria-current="page"' : ""}>${n}</a>`).join("")
    : v === "play" ? (EDITOR ? `<a href="#role">换身份</a><a href="#home">剧本库</a>` : "")
    : v === "role" ? `<a href="#home">剧本库</a>` : "";
  const t = v === "play" ? table() : null;
  $("#now").textContent = host ? `《${cur().title}》 · 主持人` : t ? `《${t.pub.title}》 · ${ui.stage ? "大屏舞台" : "玩家"}` : "";
  draggables.forEach(d => d.kill()); draggables = [];
  vctx?.revert();
  const el = $("#view"), sy = scrollY;
  el.innerHTML = v === "home" ? viewHome() : v === "role" ? viewRole() : v === "host" ? viewManual() : v === "console" ? viewConsole() : v === "studio" ? viewStudio() : viewPlay();
  if (quiet) scrollTo(0, sy);
  const run = () => { mountStages(v); if (!quiet) FX.enter(el); afterMount(v); };
  if (FX.ok) vctx = FX.G.context(run, el); else run();
}
function afterMount(v){
  if (v === "console") requestAnimationFrame(() => FX.rail($(".rail"), game().step));
  if (v === "play") { mountWall(); revealNewClues(); if (FX.has("Observer") && matchMedia("(pointer: coarse)").matches) Observer.create({ target:"#pvbody", type:"touch", tolerance:70, onLeft:s => swipeTab(1, s), onRight:s => swipeTab(-1, s) }); }
  if (v === "home" && ui.busy) startReading();
  if (v === "host" && FX.has("ScrollTrigger")) $$(".manual [data-sec]").forEach(sec => ScrollTrigger.create({ trigger:sec, start:"top 40%", end:"bottom 40%", onToggle:s => { if (s.isActive) $$(".toc a").forEach(a => a.setAttribute("aria-current", String(a.dataset.to === sec.id))); } }));
}
function revealNewClues(){
  const els = $$(".clue[data-id]"); if (!seenClues) { seenClues = new Set(els.map(e => e.dataset.id)); return; }
  els.forEach(e => { if (!seenClues.has(e.dataset.id)) { seenClues.add(e.dataset.id); FX.clue(e); } });
}
function mountStages(v){
  const c = cur();
  $$("canvas[data-scene]").forEach(cv => { const i = Number(cv.dataset.scene); const sc = c.scenes[i]; if (!sc) return; const st = cv._stage || (cv._stage = new Stage(cv)); st.setArt(sc.art, c.id + i); });
  $$("canvas[data-poster]").forEach(cv => { const pc = allCases().find(x => x.id === cv.dataset.poster); if (!pc) return; const st = cv._stage || (cv._stage = new Stage(cv)); st.still = true; st.setArt(sanitizeArt(pc.scenes?.[0]?.art), pc.id + "0"); });
  bgStage ||= new Stage($("#bg"));
  let art = sanitizeArt(c.scenes[0]?.art), seed = c.id + "0", mus = null;
  if (v === "home") { art = HOME_ART; seed = "home"; }
  if (["host","console","studio"].includes(v)) { const sc = c.scenes[game().scene] || c.scenes[0]; art = sanitizeArt(sc?.art); seed = c.id + (game().scene || 0); }
  if (v === "play") { const t = table(); const si = t?.live?.scene ?? 0; const sc = t?.pub?.scenes?.[si] || t?.pub?.scenes?.[0]; if (sc) { art = sanitizeArt(sc.art); seed = t.pub.tableId + si; mus = sanitizeMusic(sc.music); } }
  const k = JSON.stringify(art) + seed;
  if (bgStage.key && bgStage.key !== k && FX.ok && !FX.reduced) FX.G.to("#bg", { autoAlpha:0, duration:.45, overwrite:true, onComplete:() => { bgStage.setArt(art, seed); FX.G.to("#bg", { autoAlpha:1, duration:.9 }); } });
  else { bgStage.setArt(art, seed); bgStage.loop(); }
  if (music.on && mus) music.play(mus);
}
let lastRoute = "";
window.addEventListener("hashchange", () => {
  const to = route(), from = lastRoute; lastRoute = to;
  const big = (from === "home" && to === "role") || (from === "role" && (to === "play" || to === "host"));
  FX.transition(big ? FX.M.transition : "fade", () => { render(true); scrollTo(0, 0); });
});

/* ---------------- 剧本柜（首页） ---------------- */
let draft = ""; try { draft = localStorage.getItem(KEY + "-draft") || ""; } catch {}
let pending = [], fast = false, importCtl = null, stopReading = null;
const PIPE = [["read","通读全本","把所有文字和图片从头到尾读完，判断游玩顺序"],["main","整理手册与流程","剧情、规则、线索、真相、结局、转折、场景与配乐"],["cards","整理身份卡","逐个角色整理，按幕划分"],["check","交叉校验","对照原文检查顺序、线索归属与分幕"],["img","保存图片","地图与封面"]];
function poster(c){
  return `<button class="poster tilt" data-act="enter" data-id="${esc(c.id)}" data-skin="${skinOf(c)}" aria-label="打开《${esc(c.title)}》"><canvas data-poster="${esc(c.id)}" aria-hidden="true"></canvas><span class="badge">${esc(c.isSample ? "示例" : c.genre || "剧本")}</span><span class="pmeta"><b>${esc(c.title)}</b><small>${[c.characters.length + " 人", c.duration].filter(Boolean).map(esc).join(" · ")}</small>${c.tagline ? `<em>${esc(c.tagline)}</em>` : ""}</span><i class="glare"></i></button>`;
}
function keyRow(){
  if (!SA) return "";
  if (SA.hasKey) return `<div class="keyrow"><span class="muted small">已设置 Anthropic API Key${SA.baseURL ? `（经由 ${esc(SA.baseURL)}）` : ""}，只保存在这台电脑上。</span><button class="btn sm" data-act="changekey">更换</button></div>`;
  return `<div class="stack" style="gap:8px"><label class="label" for="apikey">Anthropic API Key</label><div class="keyrow"><input type="password" id="apikey" autocomplete="off" spellcheck="false" placeholder="sk-ant-…"></div>
    <label class="label" for="apibase">API 地址（可选，用中转服务时填写）</label><div class="keyrow"><input type="text" id="apibase" autocomplete="off" spellcheck="false" placeholder="https://api.anthropic.com" value="${esc(SA.baseURL || "")}"><button class="btn primary" data-act="savekey">保存</button></div>
    <span class="muted small">整理剧本和主持助手要用。只保存在运行本程序的这台电脑上，不会发给玩家。</span></div>`;
}
function viewHome(){
  const tableOpen = !EDITOR && remote.pub && !remote.pub.closed, st = ui.steps;
  const lead = EDITOR ? "把整本剧本交给 Claude 从头读到尾。它排出游玩顺序，整理主持人手册和分幕身份卡，再为这本剧本配上场景、配乐和动效。"
    : tableOpen ? "主持人已经开桌。点下面加入，用这台设备看你的身份卡和线索。" : "主持人开桌后，这里会出现加入入口。";
  return `
  <section class="hero" data-fx="hero">
    <div class="hero-in">
      <h1 class="hero-title">剧本杀工坊</h1>
      <p class="hero-lead">${esc(lead)}</p>
      <div class="row">${tableOpen ? `<a class="btn primary lg magnet" href="#play">加入《${esc(remote.pub.title)}》${IC.arrow}</a>` : EDITOR ? `<button class="btn primary lg magnet" data-act="jump" data-to="import">导入剧本${IC.arrow}</button><button class="btn lg magnet" data-act="jump" data-to="lib">打开剧本库</button>` : ""}</div>
    </div>
    ${EDITOR ? `<div class="scrollcue" aria-hidden="true"><i></i></div>` : ""}
  </section>
  ${EDITOR ? `<section class="library" id="lib" data-fx="lib">
    <div class="lib-head"><h2 class="sec-title">剧本库</h2><p class="sec-lead">点开一本，再选主持人、玩家或大屏。</p></div>
    <div class="lib-viewport"><div class="lib-track">
      <button class="poster new" data-act="jump" data-to="import" aria-label="导入新剧本"><span class="plus"><svg viewBox="0 0 64 64" aria-hidden="true"><circle data-fx="draw" cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="1.5"></circle><path data-fx="draw" d="M32 20v24M20 32h24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg><b>导入新剧本</b><span class="muted small">文字、截图、照片都可以</span></span></button>
      ${allCases().map(poster).join("")}
    </div></div>
  </section>
  <section class="panel" id="import">
    <div class="head"><h2>导入剧本</h2><span class="muted small">给得越全越准确</span></div>
    <div class="stack">
      <p class="muted" style="font-size:15px;max-width:46em">剧情介绍、目标、地图、主持人手册（身份卡、线索、规则、真相、结局分支、支持要点、建议、重要转折、主持人要求）。Claude 会先完整读完，再判断先讲剧情还是先选角、分几幕，最后对照原文校验一遍。长剧本可能需要十几分钟。</p>
      ${keyRow()}
      <div class="drop" id="drop"><label class="btn" for="files">添加图片</label><input type="file" id="files" accept="image/*" multiple hidden><span class="muted small">也可以把图片拖到这里，或直接粘贴截图。</span></div>
      ${pending.length ? `<div class="thumbs">${pending.map((p, i) => `<div class="thumb"><img src="${p.url}" alt="第${i + 1}张图片"><b>${i + 1}</b><button data-act="rmimg" data-i="${i}" aria-label="移除第${i + 1}张">${IC.x}</button></div>`).join("")}</div>` : ""}
      <label class="label" for="src">剧本文字</label>
      <textarea id="src" rows="9" placeholder="在这里粘贴剧本文字，例如：&#10;【剧情介绍】……&#10;【主持人手册】……&#10;【身份卡 · 某某】第一幕……第二幕……">${esc(draft)}</textarea>
      <div class="row"><label class="check"><input type="checkbox" id="fast" ${fast ? "checked" : ""}> 快速模式（更快，准确度较低）</label><span style="flex:1"></span>
        <button class="btn" id="stopimp" ${ui.busy ? "" : "hidden"}>停止</button><button class="btn primary magnet" id="goimp" ${ui.busy ? "disabled" : ""}>开始通读并整理</button></div>
      ${ui.importMsg ? `<div class="notice ${ui.importMsg.err ? "err" : ""}">${esc(ui.importMsg.text)}</div>` : ""}
      ${st ? `<div class="pipe" id="pipe">
        <div class="pipe-track"><svg viewBox="0 0 1000 28" preserveAspectRatio="none"><path class="t" d="M10,14 L990,14"></path><path class="f" id="pipefill" d="M10,14 L990,14"></path></svg></div>
        <ol class="pipe-steps">${PIPE.map(([k, n, d]) => { const x = st[k] || {}; return `<li class="${x.st || "wait"}" data-k="${k}"><b><i class="mk"></i>${n}</b><small>${esc(x.note || d)}</small></li>`; }).join("")}</ol>
        <div class="reading" ${ui.busy ? "" : "hidden"}><span class="label">正在阅读</span><p id="readline">…</p></div>
      </div>` : ""}
    </div>
  </section>` : ""}`;
}
function setStep(k, st, note){
  ui.steps ||= {}; ui.steps[k] = { ...(ui.steps[k] || {}), ...(st ? { st } : {}), ...(note !== undefined && note !== null ? { note } : {}) };
  const li = $(`.pipe-steps li[data-k="${k}"]`); if (li) { li.className = ui.steps[k].st || "wait"; $("small", li).textContent = ui.steps[k].note || ""; if (st === "done" && FX.ok && !FX.reduced) FX.G.fromTo($(".mk", li), { scale:2 }, { scale:1, duration:.6, ease:"back.out(3)" }); }
  const done = PIPE.filter(([key]) => ui.steps[key]?.st === "done").length, runI = PIPE.findIndex(([key]) => ui.steps[key]?.st === "run");
  const frac = (done + (runI >= 0 ? .5 : 0)) / PIPE.length, f = $("#pipefill");
  if (f && FX.ok && FX.has("DrawSVGPlugin")) FX.G.to(f, { drawSVG:`0% ${(frac * 100).toFixed(1)}%`, duration:.8 });
}
function startReading(){
  const el = $("#readline"); if (!el) return; stopReading?.();
  const text = draft.replace(/\s+/g, " ").trim(), chunks = [];
  for (let i = 0; i < text.length && chunks.length < 60; i += Math.max(36, Math.floor(text.length / 60))) chunks.push(text.slice(i, i + 46));
  pending.forEach((_, i) => chunks.push(`第 ${i + 1} 张图片`));
  stopReading = FX.reading(el, chunks.length ? chunks : ["……"]);
}
function addFiles(list){ draft = $("#src")?.value ?? draft; for (const f of list) if (f && /^image\//.test(f.type)) pending.push({ file:f, url:URL.createObjectURL(f) }); if (route() === "home") render(true); }

/* ---------------- 剧本页：选择身份 ---------------- */
const KIND = {story:"剧情",select:"选角",read:"读本",intro:"自我介绍",search:"搜证",discuss:"讨论",twist:"转折",vote:"投票",reveal:"复盘",other:"环节"};
function viewRole(){
  const c = cur();
  return `
  <section class="script-head">
    <h1 data-fx="title">《${esc(c.title)}》</h1>
    <p class="tag">${esc(c.tagline)}</p>
    <p class="facts">${[c.genre, c.characters.length + " 人", c.duration].filter(Boolean).map(esc).join(" · ")}</p>
    <ol class="flowline" aria-label="游戏流程">${c.flow.map(s => `<li><i class="mk"></i>${esc(s.title)}</li>`).join("")}</ol>
  </section>
  <section class="roles" data-fx="roles">
    <button class="role tilt" data-act="role" data-r="host" ${EDITOR ? "" : "disabled"}><i class="glare"></i>
      <svg class="ic" viewBox="0 0 100 100" aria-hidden="true"><path data-fx="draw" d="M14,26 Q50,14 50,26 Q50,14 86,26 L86,80 Q50,68 50,80 Q50,68 14,80 Z M50,26 L50,80"></path><path data-fx="draw" d="M66,8 L66,18 M60,12 L72,12"></path></svg>
      <h2>主持人</h2><span class="sub">知道全部真相</span>
      <p>${EDITOR ? "查看完整手册与真相，推进流程、发放线索、触发转折、录入投票、揭晓结局，控制场景与配乐。" : "只有剧本的拥有者可以主持。"}</p>${EDITOR ? `<span class="go">进入主持人视角${IC.arrow}</span>` : ""}
    </button>
    <button class="role tilt" data-act="role" data-r="play"><i class="glare"></i>
      <svg class="ic" viewBox="0 0 100 100" aria-hidden="true"><path data-fx="draw" d="M18,30 Q50,18 82,30 Q84,62 50,84 Q16,62 18,30 Z"></path><path data-fx="draw" d="M32,44 Q38,38 44,44 M56,44 Q62,38 68,44 M40,62 Q50,68 60,62"></path></svg>
      <h2>玩家</h2><span class="sub">只知道自己的秘密</span>
      <p>${esc(c.analysis?.roleSelection || "按剧本流程进入，到选角环节时选择角色。")}</p><span class="go">进入玩家视角${IC.arrow}</span>
    </button>
    <button class="role tilt" data-act="role" data-r="stage"><i class="glare"></i>
      <svg class="ic" viewBox="0 0 100 100" aria-hidden="true"><path data-fx="draw" d="M10,22 H90 V72 H10 Z"></path><path data-fx="draw" d="M38,86 H62 M50,72 V86"></path><path data-fx="draw" d="M22,62 Q36,40 50,52 Q64,36 78,62"></path></svg>
      <h2>大屏舞台</h2><span class="sub">投到电视或投影</span>
      <p>全屏显示场景画面、当前环节、公开线索、转折和结局，不显示任何人的秘密。</p><span class="go">打开大屏${IC.arrow}</span>
    </button>
  </section>
  ${EDITOR ? `<div class="row"><button class="btn sm" data-act="export" data-id="${esc(c.id)}">导出剧本</button>${c.isSample ? "" : `<button class="btn sm" data-act="del" data-id="${esc(c.id)}">${ui.delArm === c.id ? "确认删除这本剧本" : "删除剧本"}</button>`}</div>` : ""}`;
}

/* ---------------- 主持人手册 ---------------- */
const tl = (list, key) => `<ol class="timeline">${arr(list).map(t => `<li><time>${esc(t.time)}</time><span>${esc(t[key])}</span></li>`).join("")}</ol>`;
const ul = (a, none = "原文未提供。") => arr(a).length ? `<ul class="plain">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="empty">${none}</p>`;
function clueCard(x, o = {}){
  const on = o.released?.includes(x.id);
  return `<article class="clue ${o.toggle && on ? "on" : ""} ${o.unseen ? "unseen" : ""}" ${o.track ? `data-id="${esc(x.id)}"` : ""} ${o.notice ? `data-act="notice" data-id="${esc(x.id)}" tabindex="0"` : ""}>${o.unseen ? `<span class="newmark">新</span>` : ""}<div class="ch"><span class="addr">${esc(o.addr || x.addr || x.id)}</span><span class="loc">${esc(x.location)}</span></div><h4>${esc(x.title)}</h4><p>${esc(x.content)}</p>${o.host && x.pointsTo ? `<div class="pt">指向：${esc(x.pointsTo)}</div>` : ""}${o.toggle ? `<div><button class="btn sm ${on ? "" : "primary"}" data-act="rel" data-id="${esc(x.id)}">${on ? "收回" : "公开给全场"}</button></div>` : ""}</article>`;
}
const stepTitle = (c, id) => c.flow.find(s => s.id === id)?.title || "未指定环节";
function cardBody(ch, c){
  const k = ch.card;
  return `<div class="grid2"><div class="bsec"><h3>角色故事（选角后可读）</h3><div class="read">${paras(k.background) || "—"}</div></div>
    <div class="stack"><div class="bsec hide"><h3>秘密</h3><div class="read">${paras(k.secret) || "—"}</div></div><div class="bsec"><h3>行动时间线</h3>${tl(k.timeline, "action")}</div></div></div>
    <div class="grid2"><div class="bsec"><h3>掌握的信息</h3>${ul(k.knows)}</div><div class="bsec"><h3>目标</h3>${ul(k.goals)}</div></div>
    ${k.chapters.map(chp => `<div class="bsec"><h3>${esc(chp.title)} <span class="muted small">在「${esc(stepTitle(c, chp.step))}」解锁</span></h3><div class="read">${paras(chp.text)}</div></div>`).join("")}
    ${k.tips ? `<div class="bsec"><h3>扮演提示</h3><div class="read">${paras(k.tips)}</div></div>` : ""}`;
}
const TOC = [["report","通读报告"],["flow","游戏流程"],["intro","剧情介绍"],["rules","规则与目标"],["map","地图"],["truth","故事真相"],["cards","身份卡"],["clues","线索"],["twists","重要转折"],["endings","结局分支"],["points","支持要点"],["req","主持人要求与建议"],["ask","主持助手"]];
function viewManual(){
  const c = cur(), a = c.analysis || {}, mo = sanitizeMotion(c.motion);
  const sec = (id, title, body, hint = "") => `<section class="panel" id="m-${id}" data-sec><div class="head"><h2>${title}</h2>${hint ? `<span class="muted small">${hint}</span>` : ""}</div>${body}</section>`;
  const stepOf = id => c.flow.find(s => s.clues.includes(id))?.title || "未分配环节";
  const groups = {}; c.clues.forEach(x => (groups[stepOf(x.id)] ||= []).push(x));
  return `
  <div class="manual">
    <nav class="toc" aria-label="手册目录">${TOC.map(([x, y], i) => `<a href="#host" data-act="jump" data-to="m-${x}" aria-current="${i === 0}">${y}</a>`).join("")}</nav>
    <div class="stack" style="gap:22px">
      <section class="panel cover stack">
        ${c.cover ? `<img src="${esc(imgSrc(c.cover))}" alt="封面" style="max-height:280px;width:auto;max-width:100%;border-radius:var(--r)">` : ""}
        <h1 data-fx="title">《${esc(c.title)}》</h1><p class="tag">${esc(c.tagline)}</p>
        <div class="meta">${[c.genre, c.characters.length + "人", c.duration].filter(Boolean).map(t => `<span class="pill">${esc(t)}</span>`).join("")}</div>
        <div class="row"><a class="btn primary magnet" href="#console">去开局控制台</a><a class="btn" href="#studio">调整场景与动效</a></div>
      </section>
      ${c.cardsMissing?.length ? `<div class="notice err">这些角色的身份卡没有整理成功：${c.cardsMissing.map(esc).join("、")}。<button class="btn sm" id="retrycards" data-act="retrycards">重新整理</button> ${esc(ui.syncMsg)}</div>` : ""}
      ${sec("report", "通读报告", `<div class="grid2"><div class="stack"><div class="bsec"><h3>剧情梗概</h3><div class="read">${paras(a.summary) || "—"}</div></div><div class="bsec"><h3>基调</h3><div class="read">${paras(a.tone) || "—"}</div></div></div>
        <div class="stack"><div class="bsec"><h3>游玩顺序</h3><div class="read">${paras(a.structure) || "—"}</div></div><div class="bsec"><h3>选角时机</h3><div class="read">${paras(a.roleSelection) || "—"}</div></div></div></div>
        ${arr(a.gaps).length ? `<div class="bsec" style="margin-top:16px"><h3>原文缺失或矛盾之处</h3>${ul(a.gaps)}</div>` : ""}
        ${arr(a.issues).length ? `<div class="bsec" style="margin-top:16px"><h3>交叉校验结果</h3>${ul(a.issues)}</div>` : ""}
        ${c.filled?.length ? `<div class="bsec" style="margin-top:16px"><h3>由 Claude 补全的部分</h3>${ul(c.filled)}</div>` : ""}`, "Claude 读完全本后的判断")}
      ${sec("flow", "游戏流程", `<div class="scroll-x"><table><thead><tr><th>#</th><th>环节</th><th>场景</th><th>主持词</th><th>线索与解锁</th></tr></thead><tbody>${c.flow.map((s, i) => { const unlock = c.characters.flatMap(ch => ch.card.chapters.filter(x => x.step === s.id).map(x => `${ch.name}·${x.title}`)); return `<tr><td class="tnum">${i + 1}</td><td class="name">${esc(s.title)}<div class="muted small">${KIND[s.kind]}</div></td><td>${esc(c.scenes[s.scene]?.name)}</td><td>${paras(s.hostScript)}${s.publicText ? `<div class="muted small">公开朗读：${esc(s.publicText.slice(0, 60))}${s.publicText.length > 60 ? "…" : ""}</div>` : ""}</td><td>${esc(s.clues.map(id => addr(c, id)).join("、"))}${s.twist >= 0 ? `<div class="muted small">转折：${esc(c.twists[s.twist]?.title)}</div>` : ""}${unlock.length ? `<div class="muted small">解锁：${esc(unlock.join("、"))}</div>` : ""}</td></tr>`; }).join("")}</tbody></table></div>`, "按原文顺序")}
      ${sec("intro", "剧情介绍", `<div class="read">${paras(c.intro) || "原文未提供。"}</div>`)}
      ${sec("rules", "规则与目标", `<div class="grid2"><div class="bsec"><h3>游戏规则</h3>${ul(c.rules)}</div><div class="bsec"><h3>玩家共同目标</h3>${ul(c.publicGoals)}</div></div>`)}
      ${sec("map", "地图", `${c.map.description ? `<div class="read" style="margin-bottom:12px">${paras(c.map.description)}</div>` : ""}${c.map.images.length ? `<div class="mapimgs">${c.map.images.map(im => `<img src="${esc(imgSrc(im))}" alt="${esc(im.caption || "地图")}">`).join("")}</div>` : ""}${c.map.locations.length ? `<div class="loc-list" style="margin-top:12px">${c.map.locations.map(l => `<div><b>${esc(l.name)}</b>${esc(l.desc)}</div>`).join("")}</div>` : ""}`, "玩家可见")}
      <section class="panel secret" id="m-truth" data-sec>
        ${ui.truth ? "" : `<div class="veil"><button class="btn primary" data-act="truth">只有主持人可看：显示真相</button></div>`}
        <div class="head"><h2>故事真相</h2>${ui.truth ? `<button class="btn sm" data-act="truth">遮住</button>` : ""}</div>
        <div class="grid2"><div class="stack"><dl class="kv"><dt>凶手</dt><dd><b style="color:var(--danger)">${esc(c.truth.culprit)}</b></dd><dt>动机</dt><dd>${esc(c.truth.motive)}</dd><dt>手法</dt><dd>${esc(c.truth.method)}</dd></dl><div class="read">${paras(c.truth.story)}</div></div>
        <div><h3 style="margin-bottom:6px">真实时间线</h3>${c.timeline.length ? tl(c.timeline, "event") : `<p class="empty">原文未提供。</p>`}</div></div>
      </section>
      ${sec("cards", "角色与身份卡", `<div class="stack">${c.characters.map(ch => `<details class="card"><summary>${IC.chev}<span class="nm">${esc(ch.name)}</span><span class="muted small">${esc([ch.identity, ch.gender, ch.age].filter(Boolean).join(" · "))}</span>${ch.isCulprit ? `<span class="pill hot">凶手</span>` : ""}${ch.card.chapters.length ? `<span class="pill">${ch.card.chapters.length + 1} 幕</span>` : ""}<span class="muted small" style="flex-basis:100%">${esc(ch.publicIntro)}</span></summary><div class="body">${cardBody(ch, c)}</div></details>`).join("")}</div>`, "点开查看")}
      ${sec("clues", "线索", Object.entries(groups).map(([g, list]) => `<div class="stack" style="margin-bottom:18px"><h3>${esc(g)}</h3><div class="clues">${list.map(x => clueCard(x, { host:true, addr:addr(c, x.id) })).join("")}</div></div>`).join("") || `<p class="empty">原文未提供线索。</p>`, `${c.clues.length} 条 · “指向”只给主持人看`)}
      ${sec("twists", "重要转折", c.twists.length ? `<div class="stack">${c.twists.map((t, i) => `<div class="twist"><h3>${esc(t.title)}</h3><div class="muted small">触发：${esc(t.when)}</div><div class="read">${paras(t.content)}</div>${t.hostAction ? `<div class="muted small">主持人操作：${esc(t.hostAction)}</div>` : ""}<div><button class="btn sm" data-act="previewtwist" data-i="${i}">预览转折动效</button></div></div>`).join("")}</div>` : `<p class="empty">原文未提供。</p>`)}
      ${sec("endings", "结局分支", c.endings.length ? `<div class="stack">${c.endings.map((e, i) => `<div class="ending"><h3>${esc(e.name)} <span class="muted small">${esc(MOTION.endingEffect[e.effect || mo.endingEffect])}</span></h3><div class="muted small">触发条件：${esc(e.condition)}</div><div class="read">${paras(e.text)}</div><div><button class="btn sm" data-act="previewend" data-i="${i}">预览结局动效</button></div></div>`).join("")}</div>` : `<p class="empty">原文未提供。</p>`)}
      ${sec("points", "支持要点", ul(c.keyPoints), "推理的关键证据链")}
      ${sec("req", "主持人要求与建议", `<div class="grid2"><div class="bsec"><h3>主持人要求</h3>${ul(c.hostRequirements)}</div><div class="bsec"><h3>建议</h3>${ul(c.suggestions)}</div></div>`)}
      <section class="panel stack" id="m-ask" data-sec><div class="head" style="margin:0"><h2>主持助手</h2><span class="muted small">场上遇到问题，问 Claude。它会先读这本剧本。</span></div>
        <div class="chips">${["玩家卡住了，给一个不剧透的提示","凶手玩家被质问时怎么应对","有玩家问到剧本没写的细节，怎么圆","帮我写一段更有氛围的开场旁白"].map(q => `<button class="chip" data-act="q" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
        <textarea id="ask-q" rows="2" placeholder="例如：玩家问“那天晚上下雨是几点开始的”，剧本没写，怎么答？"></textarea>
        <div class="row"><button class="btn primary" data-act="ask">提问</button><span class="muted small" id="ask-note"></span></div>
        <div class="answer" id="ask-a" hidden></div></section>
    </div>
  </div>`;
}
let askCtl = null;
async function ask(){
  const q = $("#ask-q").value.trim(); if (!q) { $("#ask-q").focus(); return; }
  const out = $("#ask-a"), note = $("#ask-note"), sample = await caps.sample; out.hidden = false;
  if (!sample) { out.textContent = SA ? "请先在首页导入区填入 Anthropic API Key。" : "需要在 Claude 中打开本页才能使用主持助手。"; return; }
  askCtl?.abort(); askCtl = new AbortController(); out.textContent = "思考中…"; note.textContent = "";
  const c = cur(), g = game();
  const brief = JSON.stringify({ title:c.title, analysis:c.analysis, intro:c.intro, rules:c.rules, truth:c.truth, timeline:c.timeline, characters:c.characters, clues:c.clues, flow:c.flow.map(s => s.title), twists:c.twists, endings:c.endings, keyPoints:c.keyPoints, hostRequirements:c.hostRequirements }).slice(0, 180000);
  try {
    const { truncated } = await sample(`你是经验丰富的剧本杀主持人助手。下面是本场剧本的完整资料（JSON）与当前进度，请回答主持人的问题。\n要求：简洁可执行；需要对玩家说的话给出可直接念的台词；补充剧本没写的细节时必须与真相和时间线一致；除非主持人明确要求，不要给出会直接揭穿凶手的提示。\n\n当前环节：${c.flow[g.step]?.title || ""}\n已公开线索：${g.released.join("、") || "无"}\n\n剧本资料：\n${brief}\n\n主持人的问题：${q}`, { signal:askCtl.signal, onText:({text}) => { out.textContent = text; } });
    if (truncated) note.textContent = "回答被截断了，可以把问题问得更具体。";
  } catch (e) { out.textContent = e?.text || ""; if (e?.code !== "cancelled") note.textContent = ERR[e?.code] || "回答中断了，请重试。"; if (!out.textContent) out.hidden = true; }
}

/* ---------------- 风格与场景 ---------------- */
const sel = (id, obj, val) => `<select id="${id}">${Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}" ${k === String(val) ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
function viewStudio(){
  const c = cur(), m = sanitizeMotion(c.motion);
  return `
  <section class="panel"><div class="head"><h2>动效</h2><span class="muted small">由 Claude 根据剧情选定，可以微调</span></div>
    <div class="scene-ed">
      <div class="fxlab"><div class="demo-title" id="demo-title">《${esc(c.title)}》</div>
        <div class="clues"><article class="clue" id="demo-clue"><div class="ch"><span class="addr">${address(0)}</span><span class="loc">${esc(c.clues[0]?.location || "示例地点")}</span></div><h4>${esc(c.clues[0]?.title || "一条线索")}</h4><p>${esc((c.clues[0]?.content || "线索内容会以这种方式出现在玩家面前。").slice(0, 60))}</p></article></div>
        <div class="row"><button class="btn sm" data-act="demo" data-k="title">预览标题</button><button class="btn sm" data-act="demo" data-k="transition">转场</button><button class="btn sm" data-act="demo" data-k="clue">线索出现</button><button class="btn sm" data-act="demo" data-k="twist">转折</button><button class="btn sm" data-act="demo" data-k="ending">结局</button></div></div>
      <div class="ctrls">
        <div class="ctrl"><label for="mo-theme">动效主题</label>${sel("mo-theme", MOTION.theme, m.theme)}</div>
        <div class="ctrl"><label for="mo-titleEffect">标题</label>${sel("mo-titleEffect", MOTION.titleEffect, m.titleEffect)}</div>
        <div class="ctrl"><label for="mo-transition">环节转场</label>${sel("mo-transition", MOTION.transition, m.transition)}</div>
        <div class="ctrl"><label for="mo-clueReveal">线索出现</label>${sel("mo-clueReveal", MOTION.clueReveal, m.clueReveal)}</div>
        <div class="ctrl"><label for="mo-twistEffect">剧情转折</label>${sel("mo-twistEffect", MOTION.twistEffect, m.twistEffect)}</div>
        <div class="ctrl"><label for="mo-endingEffect">默认结局</label>${sel("mo-endingEffect", MOTION.endingEffect, m.endingEffect)}</div>
        <div class="ctrl"><label for="mo-intensity">强度</label><input type="range" id="mo-intensity" min="30" max="100" value="${Math.round(m.intensity * 100)}"></div>
        ${c.endings.map((e, i) => `<div class="ctrl"><label for="end-${i}">结局：${esc(e.name)}</label>${sel(`end-${i}`, MOTION.endingEffect, e.effect || m.endingEffect)}</div>`).join("")}
      </div></div></section>
  <section class="panel"><div class="head" style="margin:0"><h2>场景与配乐</h2><span class="muted small">背景实时绘制，配乐由浏览器实时合成</span></div></section>
  ${c.scenes.map((s, i) => `<section class="panel scene-ed">
    <div class="stack" style="min-width:0"><div class="stagebox"><canvas data-scene="${i}"></canvas><div class="cap">${esc(s.name)}</div></div>
      <div class="row"><button class="btn ${music.on && music.lastScene === i ? "" : "primary"}" data-act="listen" data-i="${i}">${music.on && music.lastScene === i ? "停止试听" : "试听配乐"}</button><span class="muted small">${esc(s.description)}</span></div>
      <div class="muted small">用于：${esc(c.flow.filter(p => p.scene === i).map(p => p.title).join("、") || "暂无环节")}</div></div>
    <div class="stack" style="min-width:0">
      <div class="ctrl"><label for="sc-${i}-name">场景名</label><input type="text" id="sc-${i}-name" value="${esc(s.name)}"></div>
      <div class="ctrls">
        <div class="ctrl"><label for="sc-${i}-setting">地点</label>${sel(`sc-${i}-setting`, ART.setting, s.art.setting)}</div>
        <div class="ctrl"><label for="sc-${i}-time">时间</label>${sel(`sc-${i}-time`, ART.time, s.art.time)}</div>
        <div class="ctrl"><label for="sc-${i}-particles">天气与氛围</label>${sel(`sc-${i}-particles`, ART.particles, s.art.particles)}</div>
        <div class="ctrl"><label for="sc-${i}-light">灯光</label>${sel(`sc-${i}-light`, ART.light, s.art.light)}</div></div>
      <div class="swatches">${["天空","地平线","剪影","灯光"].map((n, k) => `<div class="ctrl"><label for="sc-${i}-pal${k}">${n}</label><input type="color" id="sc-${i}-pal${k}" value="${esc(s.art.palette[k])}"></div>`).join("")}</div>
      <label class="check"><input type="checkbox" id="sc-${i}-moon" ${s.art.moon ? "checked" : ""}> 夜空中显示月亮</label>
      <div class="ctrls">
        <div class="ctrl"><label for="sc-${i}-mood">情绪</label>${sel(`sc-${i}-mood`, MUSIC.mood, s.music.mood)}</div>
        <div class="ctrl"><label for="sc-${i}-instrument">主奏乐器</label>${sel(`sc-${i}-instrument`, MUSIC.instrument, s.music.instrument)}</div>
        <div class="ctrl"><label for="sc-${i}-scale">调式</label>${sel(`sc-${i}-scale`, MUSIC.scale, s.music.scale)}</div>
        <div class="ctrl"><label for="sc-${i}-root">主音</label>${sel(`sc-${i}-root`, MUSIC.root, s.music.root)}</div>
        <div class="ctrl"><label for="sc-${i}-ambience">环境音</label>${sel(`sc-${i}-ambience`, MUSIC.ambience, s.music.ambience)}</div>
        <div class="ctrl"><label for="sc-${i}-tempo">速度 ${s.music.tempo} BPM</label><input type="range" id="sc-${i}-tempo" min="50" max="130" value="${s.music.tempo}"></div>
        <div class="ctrl"><label for="sc-${i}-density">旋律疏密</label><input type="range" id="sc-${i}-density" min="15" max="100" value="${Math.round(s.music.density * 100)}"></div></div>
    </div></section>`).join("")}`;
}
let pubTimer = 0;
function onStudioInput(el){
  const c = cur(); let changed = false;
  let m = /^mo-(\w+)$/.exec(el.id);
  if (m) { const mo = sanitizeMotion(c.motion), k = m[1];
    if (k === "theme") { const T = THEMES[el.value]; c.motion = sanitizeMotion({ theme:el.value, intensity:mo.intensity, titleEffect:T.titleEffect, transition:T.transition, clueReveal:mo.clueReveal, twistEffect:T.twistEffect, endingEffect:T.endingEffect }); saveCase(c); render(true); schedulePub(c); return; }
    if (k === "intensity") mo.intensity = Number(el.value) / 100; else mo[k] = el.value;
    c.motion = mo; FX.use(mo); changed = true; }
  m = /^end-(\d+)$/.exec(el.id); if (m && c.endings[Number(m[1])]) { c.endings[Number(m[1])].effect = el.value; changed = true; }
  m = /^sc-(\d+)-(\w+)$/.exec(el.id);
  if (m) { const s = c.scenes[Number(m[1])], k = m[2]; if (!s) return;
    if (k === "name") s.name = el.value; else if (k === "moon") s.art.moon = el.checked; else if (k.startsWith("pal")) s.art.palette[Number(k.slice(3))] = el.value;
    else if (k in ART) s.art[k] = el.value; else if (k === "tempo") { s.music.tempo = Number(el.value); el.previousElementSibling.textContent = `速度 ${el.value} BPM`; } else if (k === "density") s.music.density = Number(el.value) / 100; else if (k in MUSIC) s.music[k] = el.value;
    const cv = $(`canvas[data-scene="${m[1]}"]`); if (cv?._stage) cv._stage.setArt(s.art, c.id + m[1]); if (k === "name" && cv) cv.nextElementSibling.textContent = s.name;
    if (["mood","instrument","scale","root","ambience","tempo","density"].includes(k) && music.on && music.lastScene === Number(m[1])) music.play(s.music); changed = true; }
  if (changed) { saveCase(c); schedulePub(c); }
}
function schedulePub(c){ clearTimeout(pubTimer); pubTimer = setTimeout(() => { if (state.tableOpen === c.id) pushPublic(); }, 900); }
function saveCase(c){ if (!c.isSample) persist(); }
function demo(k){
  const c = cur(), m = sanitizeMotion(c.motion);
  if (k === "title") { const el = $("#demo-title"); el.textContent = `《${c.title}》`; FX.title(el, m.titleEffect); }
  if (k === "transition") FX.transition(m.transition, () => {});
  if (k === "clue") FX.clue($("#demo-clue"), m.clueReveal);
  if (k === "twist") FX.twist(c.twists[0] || { title:"转折", content:"真相比你想的更近。" }, m.twistEffect);
  if (k === "ending") { const e = c.endings[0] || { name:"结局", text:"故事结束了。" }; FX.ending({ ...e, effect:e.effect || m.endingEffect }, c.truth.culprit); }
}

/* ---------------- 开局控制台 ---------------- */
function tally(c, g){ const t = {}; c.characters.forEach(ch => t[ch.name] = 0); Object.values(g.votes).forEach(v => { if (v in t) t[v]++; }); return t; }
function viewConsole(){
  const c = cur(), g = game(); if (g.step >= c.flow.length) g.step = 0;
  const s = c.flow[g.step], sc = c.scenes[g.scene] || c.scenes[0], open = state.tableOpen === c.id, released = g.released;
  const stepClues = c.clues.filter(x => s.clues.includes(x.id)), otherClues = c.clues.filter(x => !s.clues.includes(x.id)), mo = sanitizeMotion(c.motion);
  const cc = x => clueCard(x, { toggle:true, host:true, released, addr:addr(c, x.id) });
  let body = "";
  if (s.publicText) body += `<div class="bsec"><h3>向全场朗读</h3><div class="read">${paras(s.publicText)}</div></div>`;
  if (s.kind === "story" && !s.publicText && g.step === 0) body += `<div class="bsec"><h3>剧情介绍</h3><div class="read">${paras(c.intro)}</div></div>`;
  if (s.kind === "select") body += `<div class="notice">玩家在自己的设备上选择角色，或在本机玩家视角里轮流选择。可选角色：${c.characters.map(ch => esc(ch.name)).join("、")}</div>`;
  if (s.kind === "read") { const un = c.characters.flatMap(ch => ch.card.chapters.filter(x => x.step === s.id).map(x => `${ch.name}·${x.title}`)); body += `<div class="notice">${un.length ? `本环节为玩家解锁：${esc(un.join("、"))}` : "玩家阅读已解锁的身份卡内容。"}</div>`; }
  if (s.kind === "intro") body += `<div class="scroll-x"><table><tbody>${c.characters.map(ch => `<tr><td class="name">${esc(ch.name)}</td><td>${esc(ch.publicIntro)}</td></tr>`).join("")}</tbody></table></div>`;
  if (stepClues.length) body += `<div class="stack"><div class="row"><h3>本环节线索</h3><button class="btn sm" data-act="relall">全部公开</button></div><div class="clues">${stepClues.map(cc).join("")}</div></div>`;
  const tw = s.twist >= 0 ? c.twists[s.twist] : null;
  if (tw) body += `<div class="twist"><h3>重要转折 · ${esc(tw.title)}</h3><div class="muted small">触发：${esc(tw.when)}</div><div class="read">${paras(tw.content)}</div>${tw.hostAction ? `<div class="muted small">主持人操作：${esc(tw.hostAction)}</div>` : ""}<div class="row"><button class="btn sm primary" data-act="firetwist" data-i="${s.twist}">向全场触发转折（${esc(MOTION.twistEffect[mo.twistEffect])}）</button></div></div>`;
  if (s.kind === "vote") { const t = tally(c, g), max = Math.max(0, ...Object.values(t)), cast = Object.keys(g.votes).length;
    body += `<div class="grid2"><div class="votes"><h3>录入每位玩家的投票</h3>${c.characters.map((ch, i) => `<div class="vote-row"><label for="vote-${i}">${esc(ch.name)}</label><select id="vote-${i}" data-voter="${esc(ch.name)}"><option value="">未投票</option>${c.characters.map(o => `<option value="${esc(o.name)}" ${g.votes[ch.name] === o.name ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</select></div>`).join("")}</div>
      <div class="tally"><h3>票数 <span class="muted small tnum">已投 ${cast} / ${c.characters.length}</span></h3>${Object.entries(t).sort((a, b) => b[1] - a[1]).map(([n, v]) => `<div class="tbar ${v && v === max ? "top" : ""}"><span>${esc(n)}</span><span class="track"><i data-fx="bars" style="transform:scaleX(${v / c.characters.length})"></i></span><b>${v}</b></div>`).join("")}</div></div>`; }
  if (s.kind === "reveal") { const t = tally(c, g), max = Math.max(0, ...Object.values(t)), lead = Object.keys(t).filter(n => max && t[n] === max);
    body += `<div class="notice">${lead.length === 1 ? `全场指认：<b>${esc(lead[0])}</b>（${max}票）· 真凶：<b>${esc(c.truth.culprit)}</b>` : max ? `平票：${lead.map(esc).join("、")}` : "还没有录入投票"}。请根据触发条件选择结局。</div>
      <div class="endpick">${c.endings.map((e, i) => `<label class="${g.ending === i ? "sel" : ""}"><input type="radio" name="ending" value="${i}" ${g.ending === i ? "checked" : ""}><span class="stack" style="gap:4px"><b>${esc(e.name)}</b><span class="muted small">${esc(e.condition)} · ${esc(MOTION.endingEffect[e.effect || mo.endingEffect])}</span><span class="read" style="font-size:15px">${paras(e.text)}</span></span></label>`).join("") || `<p class="empty">原文没有结局分支。</p>`}</div>
      <div class="row"><button class="btn primary" data-act="showend" ${g.ending < 0 ? "disabled" : ""}>${g.endingShown ? "再次向全场揭晓" : "向全场揭晓这个结局"}</button>${g.endingShown ? `<button class="btn" data-act="hideend">撤回结局</button>` : ""}</div>
      <div class="bsec"><h3>真相复盘</h3><div class="read">${paras(c.truth.story)}</div></div>`; }
  return `
  <section class="panel sync">
    <div class="st ${open ? "on" : ""}"><i class="mk"></i>${open ? (SA ? "牌桌已开放：玩家用手机扫码或打开下面的地址即可加入，流程实时同步。" : "牌桌已开放：玩家打开本页链接、选择“玩家”即可加入，流程实时同步。") : DB ? "牌桌未开放：玩家目前只能在这台设备上轮流查看。" : "单机模式：玩家在这台设备上轮流查看。要让玩家用自己的手机同步，需要在 Claude 中登录后打开本页。"}</div>
    <div class="row">${DB ? (open ? `<button class="btn sm" data-act="opentable">重新同步</button><button class="btn sm" data-act="closetable">关闭牌桌</button>` : `<button class="btn sm primary" data-act="opentable">开桌：同步到玩家设备</button>`) : ""}<a class="btn sm" href="#play" data-act="localplay">本机玩家视角</a></div>
    ${ui.syncMsg ? `<div class="muted small" style="flex-basis:100%">${esc(ui.syncMsg)}</div>` : ""}
    ${open && SA?.lan?.urls?.length ? `<div class="lan">${SA.lan.qr ? `<img src="${esc(SA.lan.qr)}" alt="加入牌桌的二维码">` : ""}<div class="stack" style="gap:4px"><span class="label">同一 Wi-Fi 下，玩家手机打开</span>${SA.lan.urls.map(u => `<code>${esc(u)}</code>`).join("")}</div></div>` : ""}
  </section>
  <div class="console">
    <aside class="panel" style="padding:16px">
      <h2 style="font-size:20px;margin-bottom:10px">流程</h2>
      <div class="rail"><svg aria-hidden="true"><path class="rt"></path><path class="rf"></path><circle class="rmk" r="6"></circle></svg>
        <ol class="steps">${c.flow.map((x, i) => `<li class="${i < g.step ? "done" : i === g.step ? "cur" : ""}"><button data-act="step" data-i="${i}"><i class="mk"></i>${esc(x.title)}<small>${KIND[x.kind]}</small></button></li>`).join("")}</ol></div>
      <div class="stack" style="padding-top:12px;gap:8px"><span class="muted small tnum">已公开线索 ${released.length} / ${c.clues.length}</span><button class="btn sm" data-act="reset">${ui.resetArm ? "确认重开本局" : "重开本局"}</button></div>
    </aside>
    <div class="stagecol">
      <section class="panel stack">
        <div class="stagebox"><canvas data-scene="${g.scene}"></canvas><div class="cap">${esc(sc.name)}</div></div>
        <div class="bgm"><button class="btn ${music.on ? "" : "primary"}" data-act="bgm">${IC.sound}${music.on ? "暂停 BGM" : "播放 BGM"}</button>
          <label class="muted small" for="vol">音量</label><input type="range" id="vol" min="0" max="100" value="${Math.round(music.vol * 100)}">
          <label class="muted small" for="scene-pick">场景</label><select id="scene-pick">${c.scenes.map((x, i) => `<option value="${i}" ${i === g.scene ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
      </section>
      <section class="panel stack" style="gap:18px">
        <div><h2 style="font-size:clamp(26px,3vw,34px)" data-fx="title">${esc(s.title)}</h2><p class="muted small tnum">第 ${g.step + 1} / ${c.flow.length} 环节 · ${KIND[s.kind]}</p></div>
        ${s.hostScript ? `<div class="script">${paras(s.hostScript)}</div>` : ""}
        ${body}
        <div class="stack" style="gap:8px"><label class="label" for="ann">给玩家的公告</label><textarea id="ann" rows="2" placeholder="例如：第一轮搜证开始，每人选择两处地点。">${esc(g.announcement)}</textarea>
          <div class="row"><button class="btn sm" data-act="ann">发布公告</button>${g.announcement ? `<button class="btn sm" data-act="annclear">清除公告</button>` : ""}</div></div>
        ${otherClues.length ? `<details class="card"><summary>${IC.chev}<span>其他线索（${otherClues.length}），可随时公开</span></summary><div class="body"><div class="clues">${otherClues.map(cc).join("")}</div></div></details>` : ""}
        <div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:16px">
          <button class="btn" data-act="prev" ${g.step === 0 ? "disabled" : ""}>上一环节</button>
          <button class="btn primary magnet" data-act="next" ${g.step === c.flow.length - 1 ? "disabled" : ""}>下一环节${c.flow[g.step + 1] ? "：" + esc(c.flow[g.step + 1].title) : ""}${IC.arrow}</button></div>
      </section>
    </div>
  </div>`;
}
function goStep(i){
  const c = cur(), g = game(), to = clamp(i, 0, c.flow.length - 1); if (to === g.step) return;
  FX.transition(sanitizeMotion(c.motion).transition, () => {
    g.step = to; const ns = c.flow[to].scene; if (ns !== g.scene) { g.scene = ns; if (music.on) playScene(ns); }
    persist(); pushLive(); render(); scrollTo(0, 0);
  });
}
function playScene(i){ const s = cur().scenes[i]; if (!s) return; music.lastScene = i; music.play(s.music); }

/* ---------------- 玩家视角 / 大屏舞台 ---------------- */
function viewPlay(){
  const t = table();
  if (!t) { const msg = remote.status === "error" ? "连接牌桌时出错，请稍后重新打开本页。" : remote.status === "slow" ? "暂时连不上牌桌数据，网络可能较慢。" : !DB ? (SA ? "连不上主持人的电脑，请确认和主持人在同一个 Wi-Fi 下。" : "需要在 Claude 中登录后打开本页，才能加入主持人的牌桌。") : "主持人还没有开桌。开桌后，这里会自动出现剧本内容。";
    return `<div class="waiting"><h2 data-fx="title">等待主持人开桌</h2><p>${esc(msg)}</p></div>`; }
  const { pub, live, cards } = t, flow = arr(pub.flow), si = clamp(live?.step ?? 0, 0, Math.max(0, flow.length - 1)), step = flow[si] || { title:"准备中", kind:"other" };
  const selIdx = flow.findIndex(s => s.kind === "select"), canSelect = selIdx < 0 || si >= selIdx, stage = ui.stage;
  const seat = stage ? null : state.seat[pub.tableId], mine = cards.find(k => k.name === seat), rel = arr(live?.released), scene = pub.scenes?.[live?.scene ?? 0];
  const noticed = new Set(arr(state.noticed[pub.tableId])), unseen = rel.filter(x => !noticed.has(x.id)).length;
  const ak = `${pub.tableId}:${si}`;
  const pt = step.publicText ? `<div class="read" data-fx="story" data-ak="story:${esc(ak)}">${paras(step.publicText)}</div>` : "";
  let panel = "";
  if (!stage && step.kind === "select" && (!seat || !mine)) panel = ui.seatPick ? gate(ui.seatPick, true) : `<section class="panel stage-panel stack"><h2 data-fx="title" data-ak="st:${esc(ak)}">${esc(step.title)}</h2>${pt}<p class="muted">选择你要扮演的角色。多人共用一台设备时，读完请合上再交给下一位。</p></section>${tiles(pub)}`;
  else {
    let extra = "";
    if (!stage && step.kind === "select") extra = `<p class="read">你已入座：<b>${esc(seat)}</b>。</p><div><button class="btn primary" data-act="ptab" data-k="mine">打开我的身份卡</button></div>`;
    if (!stage && step.kind === "read") { const un = arr(mine?.chapters).filter(x => x.step === step.id); extra = `<p class="read">${mine ? (un.length ? `你的剧本新解锁：${esc(un.map(x => x.title).join("、"))}。请独自阅读。` : "请独自阅读你的身份卡。") : "你还没有选择角色。"}</p>${mine ? `<div><button class="btn primary" data-act="ptab" data-k="mine">阅读我的剧本</button></div>` : ""}`; }
    if (step.kind === "search") extra = `<p class="read">搜证进行中，已公开 ${rel.length} 条线索。</p>${stage ? "" : `<div><button class="btn" data-act="ptab" data-k="wall">打开线索墙</button></div>`}`;
    if (step.kind === "discuss") extra = stage ? "" : `<p class="read">自由讨论。可以在线索墙上拖动线索、拉红线整理思路。</p><div><button class="btn" data-act="ptab" data-k="wall">打开线索墙</button></div>`;
    if (step.kind === "twist") extra = live?.twist ? `<div class="twist"><h3>${esc(live.twist.title)}</h3><div class="read">${paras(live.twist.content)}</div></div>` : `<p class="read">等待主持人揭示转折……</p>`;
    if (step.kind === "vote") extra = `<p class="read">请向主持人说出你指认的凶手。</p>`;
    if (step.kind === "reveal") extra = live?.ending ? `<div class="bsec"><h3>${esc(live.ending.name)}</h3><p class="read">真凶：${esc(live.ending.culprit)}</p><div class="read">${paras(live.ending.text)}</div><div><button class="btn sm" data-act="replayend">重播结局</button></div></div>` : `<p class="read">等待主持人揭晓结局……</p>`;
    panel = `<section class="panel stage-panel stack" style="gap:14px"><h2 data-fx="title" data-ak="st:${esc(ak)}">${esc(step.title)}</h2><p class="muted small tnum">第 ${si + 1} / ${flow.length} 环节 · ${KIND[step.kind] || "环节"}</p>${pt}${step.publicText && FX.ok ? `<div><button class="btn sm" data-act="skipstory">跳过动画</button></div>` : ""}${extra}</section>`;
  }
  const tabs = stage ? [["wall", `线索 ${rel.length}`],["story","剧情"],["map","地图"],["cast","人物"]] : [["mine","我的剧本"],["wall",`线索墙 ${rel.length}${unseen ? ` · 新 ${unseen}` : ""}`],["story","剧情"],["map","地图"],["rules","规则"],["cast","人物"]];
  if (stage && ui.ptab === "mine") ui.ptab = "wall";
  let body = "";
  if (ui.ptab === "mine") {
    if (!canSelect) body = `<section class="panel"><p class="read">主持人开放选角后，你可以在这里选择角色。</p></section>`;
    else if (!seat || !mine) body = step.kind === "select" ? `<section class="panel"><p class="muted">请在上方选择角色。</p></section>` : (ui.seatPick ? gate(ui.seatPick, true) : tiles(pub));
    else if (!ui.cardOpen) body = gate(seat, false);
    else body = booklet(mine, flow, si);
  }
  if (ui.ptab === "story") { const told = flow.slice(0, si + 1).filter(s => s.publicText); body = `<section class="panel stack"><h2>剧情</h2><div class="read">${paras(pub.intro)}</div>${told.map(s => `<div class="bsec"><h3>${esc(s.title)}</h3><div class="read">${paras(s.publicText)}</div></div>`).join("")}${arr(pub.publicGoals).length ? `<div class="bsec"><h3>共同目标</h3>${ul(pub.publicGoals, "无")}</div>` : ""}</section>`; }
  if (ui.ptab === "wall") body = stage ? (rel.length ? `<section class="panel stack"><h2>已公开线索</h2><div class="clues">${rel.map(x => clueCard(x, { track:true })).join("")}</div></section>` : `<section class="panel"><p class="empty">还没有公开的线索。</p></section>`) : wallView(rel, noticed);
  if (ui.ptab === "map") body = `<section class="panel stack"><h2>地图</h2>${pub.map?.description ? `<div class="read">${paras(pub.map.description)}</div>` : ""}${arr(pub.map?.images).length ? `<div class="mapimgs">${pub.map.images.map(im => `<img src="${esc(imgSrc(im))}" alt="地图">`).join("")}</div>` : ""}${arr(pub.map?.locations).length ? `<div class="loc-list">${pub.map.locations.map(l => `<div><b>${esc(l.name)}</b>${esc(l.desc)}</div>`).join("")}</div>` : `<p class="empty">没有地图信息。</p>`}</section>`;
  if (ui.ptab === "rules") body = `<section class="panel stack"><h2>游戏规则</h2>${ul(pub.rules, "主持人没有提供规则。")}</section>`;
  if (ui.ptab === "cast") body = `<section class="panel stack"><h2>人物</h2><div class="scroll-x"><table><tbody>${arr(pub.characters).map(ch => `<tr><td class="name">${esc(ch.name)}</td><td>${esc(ch.identity)}</td><td>${esc(ch.publicIntro)}</td></tr>`).join("")}</tbody></table></div></section>`;
  return `
  <div class="pv-head">
    <div class="sub"><span class="chipd hot">${esc(step.title)}</span>${scene ? `<span class="chipd">${esc(scene.name)}</span>` : ""}<button class="chipd" data-act="psound">${music.on ? "关闭配乐" : "开启配乐"}</button>${stage ? `<button class="chipd" data-act="fullscreen">全屏</button>` : seat ? `<span class="chipd">我是 ${esc(seat)}</span>` : ""}</div>
    <h1 data-fx="title" data-ak="pvh:${esc(pub.tableId)}">《${esc(pub.title)}》</h1>
  </div>
  ${live?.announcement ? `<section class="panel announce stack"><h3>主持人公告</h3><div class="read">${paras(live.announcement)}</div></section>` : ""}
  ${panel}
  <div class="ptabs" role="group" aria-label="${stage ? "大屏内容" : "玩家资料"}">${tabs.map(([k, n]) => `<button data-act="ptab" data-k="${k}" aria-pressed="${ui.ptab === k}">${esc(n)}</button>`).join("")}</div>
  <div id="pvbody" class="stack" style="gap:22px">${body}</div>`;
}
function tiles(pub){ return `<section class="panel"><div class="cast-tiles">${arr(pub.characters).map(ch => `<button class="tile tilt" data-act="seat" data-name="${esc(ch.name)}" data-flip-id="seat-${esc(ch.name)}" data-fx="moment" data-ak="tiles:${esc(pub.tableId)}"><span class="nm">${esc(ch.name)}</span><span class="id">${esc([ch.identity, ch.gender, ch.age].filter(Boolean).join(" · "))}</span><span class="go">选择这个角色</span></button>`).join("")}</div></section>`; }
function gate(name, picking){
  return `<section class="panel gate" data-flip-id="seat-${esc(name)}"><div class="big">${esc(name)}</div><p class="muted">请确认屏幕前只有这位玩家。接下来是这个角色的身份卡，包含秘密，其他玩家请回避。</p>
    <div class="row" style="justify-content:center"><button class="btn primary" data-act="${picking ? "seatok" : "opencard"}">我是${esc(name)}，打开身份卡</button><button class="btn" data-act="${picking ? "seatno" : "unseat"}">${picking ? "返回" : "换一个角色"}</button></div></section>`;
}
function booklet(k, flow, si){
  const idx = id => flow.findIndex(f => f.id === id), ak = `bk:${k.name}:${si}`;
  return `<article class="panel booklet">
    <div class="bh"><div><h2 data-fx="title" data-ak="${esc(ak)}">${esc(k.name)}</h2><p class="muted">${esc([k.identity, k.gender, k.age && String(k.age).replace(/岁$/, "") + "岁"].filter(Boolean).join(" · "))} · 仅限本人阅读</p></div>${k.isCulprit ? `<span class="stamp">你是凶手</span>` : ""}</div>
    ${k.publicIntro ? `<div class="bsec"><h3>别人眼中的你</h3><div class="read">${paras(k.publicIntro)}</div></div>` : ""}
    <div class="bsec"><h3>你的故事</h3><div class="read">${paras(k.background) || "主持人还没有提供这部分内容。"}</div></div>
    ${k.secret ? `<div class="bsec hide"><h3>你的秘密</h3><div class="read">${paras(k.secret)}</div></div>` : ""}
    <div class="grid2"><div class="bsec"><h3>你的行动时间线</h3>${arr(k.timeline).length ? tl(k.timeline, "action") : `<p class="empty">无</p>`}</div>
      <div class="stack" style="gap:20px"><div class="bsec"><h3>你知道的事</h3>${ul(k.knows, "无")}</div><div class="bsec"><h3>你的目标</h3>${ul(k.goals, "无")}</div></div></div>
    ${arr(k.chapters).map(ch => idx(ch.step) <= si ? `<div class="bsec" data-fx="moment" data-ak="${esc(ak)}:${esc(ch.title)}"><h3>${esc(ch.title)}</h3><div class="read">${paras(ch.text)}</div></div>` : `<div class="bsec locked"><h3>${esc(ch.title)}</h3><p>到「${esc(flow[idx(ch.step)]?.title || "后续环节")}」时解锁。</p></div>`).join("")}
    ${k.tips ? `<div class="bsec"><h3>扮演提示</h3><div class="read">${paras(k.tips)}</div></div>` : ""}
    <div class="row"><button class="btn primary" data-act="closecard">读完了，合上身份卡</button></div></article>`;
}
function swipeTab(dir, s){ if (s.event?.target?.closest?.(".wall")) return; const keys = $$(".ptabs button").map(b => b.dataset.k), i = keys.indexOf(ui.ptab), n = keys[clamp(i + dir, 0, keys.length - 1)]; if (n && n !== ui.ptab) { ui.ptab = n; ui.cardOpen = false; render(); } }

/* ---------------- 线索墙（Draggable + Inertia + DrawSVG） ---------------- */
function wallView(rel, noticed){
  if (!rel.length) return `<section class="panel stack"><h2>线索墙</h2><p class="empty">还没有公开的线索。主持人公开后会钉到这里。</p></section>`;
  const dragOk = FX.ok && FX.has("Draggable");
  return `<section class="panel stack"><div class="head" style="margin:0"><h2>线索墙</h2><div class="row">
      ${dragOk ? `<button class="btn sm" data-act="linkmode" aria-pressed="${ui.linkMode}">${ui.linkMode ? "连线中：依次点两张线索" : "拉红线"}</button><button class="btn sm" data-act="clearlinks">清除红线</button><button class="btn sm" data-act="torch" aria-pressed="${ui.torch}">手电筒</button><button class="btn sm" data-act="tidy">重新排列</button>` : ""}</div></div>
    ${dragOk ? `<div class="wall ${ui.torch ? "torch" : ""}" id="wall"><svg class="strings" id="strings"></svg>${rel.map(x => `<div class="wcard" data-id="${esc(x.id)}"><small>${esc(x.addr || x.id)} · ${esc(x.location)}</small><b>${esc(x.title)}</b><p>${esc(x.content)}</p></div>`).join("")}<div class="torchlay"></div></div><p class="muted small">拖动线索整理思路；位置和红线只保存在你自己的设备上。新线索会一直亮着，点开看过之后才熄灭。</p>` : ""}
    <div class="clues">${rel.map(x => clueCard(x, { track:true, notice:!noticed.has(x.id), unseen:!noticed.has(x.id) })).join("")}</div></section>`;
}
function mountWall(){
  const wall = $("#wall"); if (!wall) return; const t = table(); if (!t) return;
  const W = state.wall[t.pub.tableId] ||= { pos:{}, links:[] }, G = FX.G;
  const cards = $$(".wcard", wall), ww = wall.clientWidth, cw = Math.min(180, Math.max(130, (ww - 40) / 2 - 10)); wall.style.setProperty("--cw", cw + "px");
  const cols = Math.max(2, Math.floor((ww - 20) / (cw + 14))), rows = Math.ceil(cards.length / cols); wall.style.height = Math.max(420, rows * 176 + 40) + "px";
  cards.forEach((el, i) => { const p = W.pos[el.dataset.id]; const x = p ? p[0] * ww : 14 + (i % cols) * (cw + 14), y = p ? p[1] : 20 + Math.floor(i / cols) * 176; G.set(el, { x:clamp(x, 0, Math.max(0, ww - cw)), y, rotation:(i % 3 - 1) * 1.6 }); });
  const save = function(){ W.pos[this.target.dataset.id] = [this.x / ww, this.y]; persist(); };
  draggables = Draggable.create(cards, { type:"x,y", bounds:wall, inertia:FX.has("InertiaPlugin"), zIndexBoost:true, edgeResistance:.6,
    onPress(){ G.to(this.target, { scale:1.05, rotation:0, boxShadow:"0 16px 30px rgba(0,0,0,.45)", duration:.2 }); },
    onRelease(){ G.to(this.target, { scale:1, boxShadow:"0 8px 16px rgba(0,0,0,.35)", duration:.3 }); },
    onDrag:() => drawStrings(), onThrowUpdate:() => drawStrings(), onDragEnd:save, onThrowComplete:save,
    onClick(){ if (!ui.linkMode) return; const id = this.target.dataset.id; if (!ui.linkFrom) { ui.linkFrom = id; this.target.classList.add("sel"); return; }
      if (ui.linkFrom !== id && !W.links.some(([a, b]) => (a === ui.linkFrom && b === id) || (a === id && b === ui.linkFrom))) { W.links.push([ui.linkFrom, id]); persist(); drawStrings(true); }
      $$(".wcard.sel", wall).forEach(e => e.classList.remove("sel")); ui.linkFrom = null; } });
  drawStrings();
  if (ui.torch) { const p = { x:ww / 2, y:200 }, apply = () => { wall.style.setProperty("--mx", p.x + "px"); wall.style.setProperty("--my", p.y + "px"); };
    const qx = G.quickTo(p, "x", { duration:.45, ease:"power3", onUpdate:apply }), qy = G.quickTo(p, "y", { duration:.45, ease:"power3", onUpdate:apply }); apply();
    wall.addEventListener("pointermove", e => { const r = wall.getBoundingClientRect(); qx(e.clientX - r.left); qy(e.clientY - r.top); }); }
}
function drawStrings(animateNew){
  const wall = $("#wall"), svg = $("#strings"); if (!wall || !svg) return; const t = table(); const W = state.wall[t.pub.tableId]; if (!W) return; const G = FX.G;
  const center = id => { const el = $(`.wcard[data-id="${CSS.escape(id)}"]`, wall); if (!el) return null; return [G.getProperty(el, "x") + el.offsetWidth / 2, G.getProperty(el, "y") + 4]; };
  const have = svg.children.length;
  W.links = W.links.filter(([a, b]) => center(a) && center(b));
  W.links.forEach(([a, b], i) => { const p1 = center(a), p2 = center(b), sag = Math.min(80, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * .18);
    let path = svg.children[i]; if (!path) { path = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.appendChild(path); }
    path.setAttribute("d", `M${p1[0]},${p1[1]} Q${(p1[0] + p2[0]) / 2},${(p1[1] + p2[1]) / 2 + sag} ${p2[0]},${p2[1]}`);
    if (animateNew === true && i >= have && FX.has("DrawSVGPlugin") && !FX.reduced) G.fromTo(path, { drawSVG:"0%" }, { drawSVG:"100%", duration:.6, ease:"power2.out" }); });
  while (svg.children.length > W.links.length) svg.lastChild.remove();
}
