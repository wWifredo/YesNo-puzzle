// 独立版运行时：用本地服务器实现页面需要的 window.claude.use(...) 能力
(() => {
  const B = window.__JBS_BOOT__ || {};
  const err = (code, message) => Object.assign(new Error(message || code), { code });
  const JBS = window.JBS = {
    standalone:true, host:!!B.host, hasKey:!!B.hasKey, baseURL:B.baseURL || "", lan:B.lan || null,
    async setKey(apiKey, baseURL){
      try { const r = await fetch("api/config", { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify({ apiKey, baseURL }) });
        if (r.ok) { JBS.hasKey = true; JBS.baseURL = baseURL || ""; } return r.ok; } catch { return false; }
    }
  };

  // 剧本也备份到主持人电脑的数据文件夹：浏览器清空缓存或换了端口都能找回
  const KEY = "jbs-workshop-v3";
  if (JBS.host && B.state) { try { if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, B.state); } catch {} }
  let saveT = 0;
  JBS.save = st => { if (!JBS.host) return; clearTimeout(saveT); saveT = setTimeout(() => fetch("api/state", { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify(st) }).catch(() => {}), 800); };

  /* ---------- sample：调用 Claude（经由本机服务器） ---------- */
  const toB64 = f => new Promise((ok, bad) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1]); fr.onerror = bad; fr.readAsDataURL(f); });
  async function prepImage(f){
    try { const bmp = await createImageBitmap(f), s = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
      cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
      return { media_type:"image/jpeg", data:cv.toDataURL("image/jpeg", .85).split(",")[1] }; }
    catch { if (f.size > 4.5e6 || !/^image\/(jpeg|png|gif|webp)$/.test(f.type)) throw err("image_rejected"); return { media_type:f.type, data:await toB64(f) }; }
  }
  async function call(prompt, o = {}, asJson){
    if (!JBS.host) throw err("not_granted");
    if (!JBS.hasKey) throw err("no_key");
    const images = o.images ? await Promise.all([...o.images].map(prepImage)) : [];
    const effort = o.effort || (o.modelTier === "default" ? "low" : asJson ? "high" : "medium");
    let r;
    try { r = await fetch("api/sample", { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify({ prompt, images, effort, json:!!asJson }), signal:o.signal }); }
    catch { throw err(o.signal?.aborted ? "cancelled" : "network"); }
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} throw err(j.code || "server", j.message); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "", text = "", done = null;
    try {
      for (;;) { const { value, done:end } = await rd.read(); if (end) break; buf += dec.decode(value, { stream:true });
        let i; while ((i = buf.indexOf("\n\n")) >= 0) { const chunk = buf.slice(0, i); buf = buf.slice(i + 2); if (!chunk.startsWith("data: ")) continue;
          const ev = JSON.parse(chunk.slice(6));
          if (ev.type === "text") { text += ev.text; o.onText?.({ text }); }
          else if (ev.type === "done") done = ev;
          else if (ev.type === "error") throw err(ev.code, ev.message); } }
    } catch (e) { if (o.signal?.aborted) throw err("cancelled"); throw e.code ? e : err("network"); }
    if (!done) throw err("network");
    if (done.stop_reason === "refusal") throw err("refused");
    return { text, truncated:done.stop_reason === "max_tokens" };
  }
  function parse(t){
    const s = t.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    try { return JSON.parse(s); } catch {}
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch {} }
    throw err("invalid_json");
  }
  const sample = (p, o) => call(p, o, false);
  sample.json = async (p, o) => { const r = await call(p, o, true); if (!r.text.trim()) throw err("empty_completion"); if (r.truncated) throw err("invalid_json"); return parse(r.text); };
  sample.limits = async () => ({ images:{ maxCount:40 } });

  /* ---------- db：牌桌数据，服务器推送实时更新 ---------- */
  const docs = new Map(), docSubs = new Map(), colSubs = new Map(); let ready = false, es = null;
  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const snap = p => ({ exists:docs.has(p), id:p.split("/")[1], data:() => clone(docs.get(p)), metadata:{ fromCache:!ready } });
  const colSnap = n => ({ docs:[...docs.keys()].filter(k => k.split("/")[0] === n).map(k => ({ id:k.split("/")[1], data:() => clone(docs.get(k)) })) });
  const emitDoc = p => (docSubs.get(p) || []).forEach(f => f(snap(p)));
  const emitCol = n => (colSubs.get(n) || []).forEach(f => f(colSnap(n)));
  function connect(){
    if (es) return; es = new EventSource("api/db/events");
    es.onmessage = e => { const m = JSON.parse(e.data);
      if (m.type === "all") { docs.clear(); Object.entries(m.docs || {}).forEach(([k, v]) => docs.set(k, v)); ready = true; [...docSubs.keys()].forEach(emitDoc); [...colSubs.keys()].forEach(emitCol); return; }
      if (m.type === "set") docs.set(m.path, m.data); else if (m.type === "del") docs.delete(m.path); else return;
      emitDoc(m.path); emitCol(m.path.split("/")[0]); };
  }
  const sub = (map, key, f, now) => { connect(); (map.get(key) || map.set(key, []).get(key)).push(f); if (ready) now(); return () => { const a = map.get(key); a.splice(a.indexOf(f), 1); }; };
  const api = async (method, p, body) => { const r = await fetch("api/db?path=" + encodeURIComponent(p), { method, headers:{ "content-type":"application/json" }, body:body === undefined ? undefined : JSON.stringify(body) }); if (!r.ok) throw err("db"); return r.json(); };
  const db = {
    doc:p => ({
      set:d => api("PUT", p, d), delete:() => api("DELETE", p),
      get:async () => { const r = await api("GET", p); return { exists:r.exists, id:p.split("/")[1], data:() => r.data, metadata:{ fromCache:false } }; },
      onSnapshot:(f, _e) => sub(docSubs, p, f, () => f(snap(p)))
    }),
    collection:n => ({
      get:async () => { const r = await (await fetch("api/db/col?name=" + encodeURIComponent(n))).json(); return { docs:r.docs.map(d => ({ id:d.id, data:() => d.data })) }; },
      onSnapshot:(f, _e) => sub(colSubs, n, f, () => f(colSnap(n)))
    })
  };

  const user = { canEdit:async () => JBS.host };
  const assets = { upload:async f => { const r = await fetch("api/assets", { method:"POST", headers:{ "content-type":f.type || "application/octet-stream" }, body:f }); if (!r.ok) throw err("assets"); return r.json(); } };
  const downloads = { save:async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data], { type:"text/markdown;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };

  const caps = { sample, db, user, assets, downloads };
  window.claude = { use:async n => caps[n] || null };
})();
