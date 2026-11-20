
/* =========================================================
   事件
   ========================================================= */
document.addEventListener("click", e => {
  if (e.target.closest("#goimp")) { runImport(); return; }
  if (e.target.closest("#stopimp")) { importCtl?.abort(); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act, c = cur(), g = game();
  if (act !== "del") ui.delArm = null; if (act !== "reset") ui.resetArm = false;
  switch (act) {
    case "enter": state.currentId = b.dataset.id; ui.truth = false; ui.syncMsg = ""; seenClues = null; persist(); FX.use(cur().motion); if (location.hash === "#role") render(true); else location.hash = "#role"; break;
    case "del": if (ui.delArm !== b.dataset.id) { ui.delArm = b.dataset.id; render(true); break; } state.cases = state.cases.filter(x => x.id !== b.dataset.id); delete state.games[b.dataset.id]; if (state.currentId === b.dataset.id) state.currentId = "sample"; persist(); location.hash = "#home"; break;
    case "export": exportCase(b.dataset.id, b); break;
    case "rmimg": { draft = $("#src")?.value ?? draft; const p = pending.splice(Number(b.dataset.i), 1)[0]; if (p) URL.revokeObjectURL(p.url); render(true); break; }
    case "jump": e.preventDefault(); document.getElementById(b.dataset.to)?.scrollIntoView({ behavior:FX.reduced ? "auto" : "smooth" }); break;
    case "role": { const r = b.dataset.r; if (r === "host" && !EDITOR) break; ui.mode = EDITOR ? "host" : "player"; ui.stage = r === "stage"; ui.ptab = ui.stage ? "wall" : "mine"; ui.cardOpen = false; seenClues = null;
      const go = () => { location.hash = r === "host" ? "#host" : "#play"; };
      if (FX.ok && FX.has("Flip") && !FX.reduced) { const st = Flip.getState(b); b.classList.add("chosen"); Flip.from(st, { duration:.6, ease:"power3.inOut", absolute:true, onComplete:go }); } else go(); break; }
    case "localplay": ui.stage = false; ui.ptab = "mine"; break;
    case "savekey": { const v = $("#apikey")?.value.trim(), base = $("#apibase")?.value.trim() || ""; if (!v) { $("#apikey")?.focus(); break; } if (base && !/^https?:\/\/\S+$/i.test(base)) { FX.toast("API 地址要以 http:// 或 https:// 开头"); break; } SA.setKey(v, base).then(okk => { FX.toast(okk ? "API Key 已保存" : "保存失败，请重试"); render(true); }); break; }
    case "changekey": SA.hasKey = false; render(true); break;
    case "truth": ui.truth = !ui.truth; render(true); break;
    case "retrycards": retryCards(); break;
    case "q": $("#ask-q").value = b.dataset.q; $("#ask-q").focus(); break;
    case "ask": ask(); break;
    case "previewtwist": FX.twist(c.twists[Number(b.dataset.i)]); break;
    case "previewend": { const en = c.endings[Number(b.dataset.i)]; FX.ending({ ...en, effect:en.effect || sanitizeMotion(c.motion).endingEffect }, c.truth.culprit); break; }
    case "fxclose": FX.close(); break;
    case "demo": demo(b.dataset.k); break;
    case "listen": { const i = Number(b.dataset.i); if (music.on && music.lastScene === i) music.stop(); else playScene(i); render(true); break; }
    case "bgm": if (music.on) music.stop(); else playScene(g.scene); render(true); break;
    case "step": goStep(Number(b.dataset.i)); break;
    case "prev": goStep(g.step - 1); break;
    case "next": goStep(g.step + 1); break;
    case "rel": { const id = b.dataset.id, on = !g.released.includes(id); g.released = on ? [...g.released, id] : g.released.filter(x => x !== id); persist(); pushLive(); render();
      if (on) { const btn = $(`.clue [data-act="rel"][data-id="${CSS.escape(id)}"]`); if (btn) FX.clue(btn.closest(".clue")); FX.toast(`已公开线索 <b>${esc(addr(c, id))} ${esc(c.clues.find(x => x.id === id)?.title || "")}</b>`); } break; }
    case "relall": { const add = c.flow[g.step].clues.filter(id => !g.released.includes(id)); g.released.push(...add); persist(); pushLive(); render();
      add.forEach((id, i) => { const btn = $(`.clue [data-act="rel"][data-id="${CSS.escape(id)}"]`); if (btn) setTimeout(() => FX.clue(btn.closest(".clue")), i * 140); }); break; }
    case "firetwist": { const t = c.twists[Number(b.dataset.i)]; if (!t) break; g.twist = { title:t.title, content:t.content, effect:sanitizeMotion(c.motion).twistEffect, at:Date.now() }; g.announcement = `【${t.title}】${t.content}`; persist(); pushLive(); render(); FX.twist(t); break; }
    case "ann": g.announcement = $("#ann").value.trim(); persist(); pushLive(); render(); FX.toast("公告已发布"); break;
    case "annclear": g.announcement = ""; persist(); pushLive(); render(); break;
    case "showend": { g.endingShown = true; g.endingAt = Date.now(); persist(); pushLive(); render(); const en = c.endings[g.ending]; if (en) FX.ending({ ...en, effect:en.effect || sanitizeMotion(c.motion).endingEffect }, c.truth.culprit); break; }
    case "hideend": g.endingShown = false; persist(); pushLive(); render(); break;
    case "replayend": { const t = table(); if (t?.live?.ending) FX.ending(t.live.ending, t.live.ending.culprit); break; }
    case "reset": if (!ui.resetArm) { ui.resetArm = true; render(); break; } state.games[c.id] = newGame(c); ui.resetArm = false; seenClues = null; persist(); pushLive(); render(true); break;
    case "opentable": openTable(); break;
    case "closetable": closeTable(); break;
    case "ptab": { const inStage = !!b.closest(".stage-panel"); ui.ptab = b.dataset.k; ui.cardOpen = false; render(); if (inStage) $("#pvbody")?.scrollIntoView({ behavior:FX.reduced ? "auto" : "smooth" }); break; }
    case "seat": { const name = b.dataset.name; FX.flip("[data-flip-id]", () => { ui.seatPick = name; render(); }); break; }
    case "seatno": FX.flip("[data-flip-id]", () => { ui.seatPick = null; render(); }); break;
    case "seatok": { const t = table(); state.seat[t.pub.tableId] = ui.seatPick; ui.seatPick = null; ui.cardOpen = true; ui.ptab = "mine"; persist(); render(); $("#pvbody")?.scrollIntoView({ behavior:FX.reduced ? "auto" : "smooth" }); break; }
    case "opencard": ui.cardOpen = true; render(); break;
    case "closecard": ui.cardOpen = false; render(); window.scrollTo(0, 0); break;
    case "unseat": { const t = table(); delete state.seat[t.pub.tableId]; ui.cardOpen = false; persist(); render(); break; }
    case "notice": { const t = table(); const list = state.noticed[t.pub.tableId] ||= []; if (!list.includes(b.dataset.id)) { list.push(b.dataset.id); persist(); render(); } break; }
    case "skipstory": $$("[data-fx=story]").forEach(x => x._tl?.progress(1)); break;
    case "psound": { const t = table(); const sc = t?.pub?.scenes?.[t.live?.scene ?? 0]; if (music.on) music.stop(); else if (sc) music.play(sanitizeMusic(sc.music)); render(true); break; }
    case "fullscreen": document.documentElement.requestFullscreen?.().catch(() => FX.toast("这个窗口不支持全屏，请用浏览器自带的全屏功能。")); break;
    case "linkmode": ui.linkMode = !ui.linkMode; ui.linkFrom = null; render(true); break;
    case "clearlinks": { const t = table(); if (state.wall[t.pub.tableId]) state.wall[t.pub.tableId].links = []; persist(); render(true); break; }
    case "torch": ui.torch = !ui.torch; render(true); break;
    case "tidy": { const t = table(); if (state.wall[t.pub.tableId]) state.wall[t.pub.tableId].pos = {}; persist(); render(true); break; }
  }
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.('.clue[data-act="notice"]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener("change", e => {
  const el = e.target;
  if (el.id === "files") { addFiles([...el.files]); el.value = ""; return; }
  if (el.id === "fast") { fast = el.checked; return; }
  if (el.id === "scene-pick") { const g = game(); g.scene = Number(el.value); if (music.on) playScene(g.scene); persist(); pushLive(); render(true); return; }
  if (el.name === "ending") { const g = game(); g.ending = Number(el.value); persist(); render(); return; }
  if (el.matches("select[data-voter]")) { const g = game(); if (el.value) g.votes[el.dataset.voter] = el.value; else delete g.votes[el.dataset.voter]; persist(); render(); return; }
  if (/^(sc-|mo-|end-)/.test(el.id || "") && el.type !== "range" && el.type !== "color" && el.type !== "text") onStudioInput(el);
});
document.addEventListener("input", e => {
  const el = e.target;
  if (el.id === "src") { draft = el.value; try { localStorage.setItem(KEY + "-draft", draft.slice(0, 200000)); } catch {} }
  if (el.id === "vol") music.setVolume(Number(el.value) / 100);
  if (/^(sc-|mo-)/.test(el.id || "") && (el.type === "range" || el.type === "color" || el.type === "text")) onStudioInput(el);
});
document.addEventListener("paste", e => { if (route() !== "home") return; const files = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type)); if (files.length) { e.preventDefault(); addFiles(files); } });
document.addEventListener("dragover", e => { const d = e.target.closest?.("#drop"); if (d) { e.preventDefault(); d.classList.add("over"); } });
document.addEventListener("dragleave", e => { e.target.closest?.("#drop")?.classList.remove("over"); });
document.addEventListener("drop", e => { const d = e.target.closest?.("#drop"); if (!d) return; e.preventDefault(); d.classList.remove("over"); addFiles([...e.dataTransfer.files]); });
document.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const t = e.target.closest?.(".tilt"); if (t) FX.tilt(t, e); const m = e.target.closest?.(".magnet"); if (m) FX.magnet(m, e); });
document.addEventListener("pointerover", e => { const p = e.target.closest?.(".poster"); const cv = p && !p.contains(e.relatedTarget) && $("canvas", p); if (cv?._stage) { cv._stage.still = false; cv._stage.loop(); } });
document.addEventListener("pointerout", e => { const t = e.target.closest?.(".tilt"); if (t && !t.contains(e.relatedTarget)) FX.untilt(t); const m = e.target.closest?.(".magnet"); if (m && !m.contains(e.relatedTarget)) FX.unmagnet(m); const p = e.target.closest?.(".poster"); const cv = p && !p.contains(e.relatedTarget) && $("canvas", p); if (cv?._stage) cv._stage.still = true; });
document.addEventListener("pointerdown", e => { const b = e.target.closest?.(".btn,.chip,.tile,.poster,.ptabs button,.chipd"); if (b && !b.disabled) FX.press(b); });

/* =========================================================
   启动
   ========================================================= */
(function boot(){
  FX.cursor();
  lastRoute = route(); render(true);
  Promise.all([caps.db, caps.user]).then(async ([db, user]) => {
    DB = db;
    if (user) { try { EDITOR = await user.canEdit(); } catch { EDITOR = true; } }
    ui.mode = EDITOR ? "host" : "player";
    if (!EDITOR) subscribeRemote();
    lastRoute = route(); render(true);
  });
})();
</script>
