/* =========================================================
   导入：四遍处理（通读 → 整理 → 身份卡 → 校验）
   ========================================================= */
const ENUM_TEXT = `scenes[].art.setting: ${Object.keys(ART.setting).join("|")}
scenes[].art.time: ${Object.keys(ART.time).join("|")}
scenes[].art.particles: ${Object.keys(ART.particles).join("|")}
scenes[].art.light: ${Object.keys(ART.light).join("|")}
scenes[].art.moon: true|false
scenes[].art.palette: 4个十六进制颜色 [天空顶部, 天空底部/地平线, 建筑与地面剪影(很暗), 灯光点缀色]
scenes[].music.mood: ${Object.keys(MUSIC.mood).join("|")}
scenes[].music.instrument: ${Object.keys(MUSIC.instrument).join("|")}
scenes[].music.scale: ${Object.keys(MUSIC.scale).join("|")}
scenes[].music.root: C|C#|D|D#|E|F|F#|G|G#|A|A#|B
scenes[].music.tempo: 50-130 的整数
scenes[].music.ambience: ${Object.keys(MUSIC.ambience).join("|")}
scenes[].music.density: 0.15-1（旋律疏密）
motion.theme（整本剧本的动效语言）: ink=水墨古风 noir=民国/黑色电影 gothic=欧式哥特 horror=恐怖惊悚 cyber=赛博科幻 romance=情感唯美 wuxia=武侠江湖 playful=欢乐机制
motion.titleEffect: inkBleed=墨晕显字 typewriter=打字机 scramble=乱码解密 flicker=烛火闪烁 rise=浮升 shatter=碎片聚合 flap=翻牌
motion.transition（环节之间的转场）: inkSpread=墨染 curtain=幕布开合 shutter=百叶窗 glitch=信号故障 fade=雾化 slash=剑痕劈开
motion.clueReveal（新线索出现，通常与 skin 的标志动作一致）: drawer=抽屉拉开 envelope=信封掀开 flap=车站翻牌 backlight=背光亮起 flip=卡片翻面 scramble=解密 burn=灼烧显现 develop=旧照片显影 stamp=盖章
motion.twistEffect（重要转折）: quake=震屏 flash=闪白 blackout=熄灯聚光 glitch=故障
motion.endingEffect 与 endings[].effect（结局）: inkSpread=墨染 petals=落花 embers=余烬 snow=飞雪 confetti=彩纸 lightRays=光束 shatter=碎裂
motion.intensity: 0.3-1
skin（整套界面风格，按剧本的时代与题材选一个）: ${Object.entries(SKINS).map(([k, s]) => `${k}=${s.label}（适合${s.fit}）`).join(" ")}`;
const KINDS = ["story","select","read","intro","search","discuss","twist","vote","reveal","other"];
const matBlock = (text, nImg) => `${nImg ? `\n（资料含 ${nImg} 张图片，按上传顺序编号 0 到 ${nImg - 1}，请逐张完整阅读。）` : ""}${text ? `\n\n=== 用户提供的文字资料（完整） ===\n${text}\n=== 文字资料结束 ===` : ""}`;
function prompt1(text, nImg){
  return `你是资深的剧本杀主持人和剧本编辑。下面是一个剧本杀剧本的全部资料。

请完整通读全部内容：每一张图片、每一段文字都要读到最后。在读完全部剧情之前不要下任何结论。读完后写一份“通读报告”，作为后续整理的依据。

请重点判断：
1. 游玩顺序。这本剧本是先讲剧情（序幕、开场故事）再选角色，还是一开场就选角色？分几幕？每一幕玩家各自读什么、主持人公共朗读什么？什么时候搜证、讨论、出现转折、投票、复盘？顺序必须以原文为依据；原文没写明时，按剧本内容合理推断，并在 basis 里写明理由。
2. 全部角色的准确姓名与身份，谁是凶手（或关键真相人物）。
3. 角色剧本是否分幕（如“第一幕”“第二幕”），每幕的标题。
4. 资料各部分分别在哪里（哪张图是地图、哪段是主持人手册等）。
5. 原文缺失、前后矛盾或看不清的地方。

只输出一个 JSON 对象，不要 Markdown 代码块，不要其他文字：
{"title":"","summary":"给主持人的剧情梗概，300-600字","tone":"整体基调与氛围","structure":"完整游玩顺序的说明","roleSelection":"选角时机的说明","characters":[{"name":"","identity":"","isCulprit":false}],"flowOutline":[{"title":"环节名","kind":"${KINDS.join("|")}","basis":"依据原文哪里"}],"chapterTitles":["角色剧本的分幕标题，没有分幕则为空数组"],"culprit":"","materialMap":["资料位置说明"],"gaps":["缺失或矛盾之处"]}
${matBlock(text, nImg)}`;
}
const SCHEMA_A = `{
 "title":"", "tagline":"一句话简介", "genre":"题材与类型", "playerCount":0, "duration":"",
 "intro":"剧情介绍：向全体玩家公开的背景（保留原文）",
 "publicGoals":["全体玩家共同目标"], "rules":["游戏规则，每条一句"],
 "map":{"description":"","locations":[{"name":"","desc":""}]},
 "characters":[{"name":"","gender":"","age":"","identity":"","publicIntro":"可公开的人物介绍","isCulprit":false}],
 "flow":[{"id":"s1","title":"环节名","kind":"${KINDS.join("|")}","publicText":"本环节向全体玩家公开朗读或展示的原文，没有则为空","hostScript":"主持人在本环节要说的话与要做的事","scene":0,"clues":["本环节发放的线索id"],"twist":-1}],
 "clues":[{"id":"c1","title":"","location":"","content":"线索卡原文","pointsTo":"线索指向（只给主持人）"}],
 "truth":{"culprit":"","motive":"","method":"手法与破绽","story":"完整故事真相"},
 "timeline":[{"time":"","event":""}],
 "endings":[{"name":"","condition":"触发条件","text":"结局朗读文本（保留原文）","effect":"结局动效"}],
 "keyPoints":["支持要点：推理所需的关键证据链"], "suggestions":["给主持人的建议"],
 "twists":[{"title":"","when":"触发时机","content":"向玩家公布的内容","hostAction":"主持人的操作"}],
 "hostRequirements":["主持人要求"],
 "scenes":[{"name":"","description":"画面描述","art":{"setting":"","time":"","particles":"","light":"","moon":false,"palette":["#","#","#","#"]},"music":{"mood":"","instrument":"","scale":"","root":"","tempo":70,"ambience":"","density":0.45}}],
 "skin":"界面风格",
 "motion":{"theme":"","intensity":0.7,"titleEffect":"","transition":"","clueReveal":"","twistEffect":"","endingEffect":""},
 "images":[{"index":0,"kind":"map|cover|character|clue|manual|other","caption":""}],
 "filled":["原文没有、由你补全的内容"]
}`;
function prompt2(text, nImg, report){
  return `你是资深的剧本杀主持人和剧本编辑。你已经完整通读过下面这本剧本，通读报告如下：
${JSON.stringify(report)}

现在请依据原文，把它整理成可以直接开局的结构化数据。

整理原则：
1. 忠实原文。剧情、人物、线索、真相、结局分支、转折以原文为准，尽量保留原文措辞，不要改写或新增剧情。
2. flow 是完整的游玩顺序，必须与通读报告判断的顺序一致：先讲剧情再选角的剧本，story 环节放在 select 之前；一开场就选角的剧本，select 放在最前。每幕读本是一个 read 环节；搜证 search、讨论 discuss、转折 twist、投票 vote、复盘 reveal 各自成环节。id 用 s1、s2…连续编号。
3. flow 里 publicText 只放该环节需要对全体玩家公开朗读的原文（如序幕、幕间剧情），clues 引用该环节发放的线索 id，twist 引用 twists 的序号（没有填 -1），scene 填场景序号。
4. 原文中的地图、线索卡、身份卡图片里的文字都要识别并整理进对应字段；在 images 里说明每张图是什么。
5. 开局必需但原文缺失的部分（流程、主持词、场景、规则）可依据剧情补全，并在 filled 里逐条写明。原文已有的内容不要写进 filled。
6. characters 只写公开信息，身份卡正文之后单独整理。
7. 为故事的主要场景设计 3 到 6 个 scenes；按剧情的时代、题材与情绪，为整本剧本选择一套界面风格 skin 和一套 motion 动效，并为每个结局选 effect（例如圆满结局用 lightRays 或 petals，悲剧用 snow 或 inkSpread，恐怖结局用 shatter）。只能使用以下取值：
${ENUM_TEXT}
8. 全部使用简体中文。

只输出一个 JSON 对象，不要 Markdown 代码块，不要其他文字：
${SCHEMA_A}
${matBlock(text, nImg)}`;
}
function prompt3(text, nImg, c, names){
  return `你是资深的剧本杀剧本编辑。下面是剧本《${c.title}》的全部资料。
角色：${c.characters.map(x => `${x.name}（${x.identity}）`).join("、")}。真凶：${c.truth.culprit}。
游戏流程（环节 id 与名称）：${c.flow.map(s => `${s.id}=${s.title}[${s.kind}]`).join("，")}。
通读报告中的分幕标题：${JSON.stringify(c.analysis?.chapterTitles || [])}。

现在只整理以下角色的身份卡：${names.join("、")}。
要求：
1. 原文中有该角色的身份卡或角色剧本时，完整保留原文，不要缩写、不要改写。
2. background / secret / timeline / goals / knows / tips 是玩家选定角色后立即可读的内容（第一幕，或不分幕时的全部内容）。
3. 如果角色剧本分幕，第二幕起的内容放进 chapters，每一幕一项，step 填该幕在流程中开始阅读的环节 id（只能用上面列出的 id）。不分幕则 chapters 为空数组。
4. 原文没有该角色身份卡时，根据主持人手册与真相整理一份，并在 tips 开头写“（根据主持人手册整理）”。
5. background 用第二人称；secret 写只有本人知道的秘密；timeline 是本人当天的行动；knows 是本人掌握的关于他人或案件的信息；goals 是本人的任务目标。
6. 简体中文。

只输出一个 JSON 对象，不要其他文字：
{"cards":[{"name":"","background":"","secret":"","timeline":[{"time":"","action":""}],"goals":[""],"knows":[""],"tips":"","chapters":[{"title":"第二幕","step":"s8","text":"该幕剧本原文"}]}]}
${matBlock(text, nImg)}`;
}
function prompt4(text, nImg, c){
  const compact = { flow:c.flow.map(s => ({ id:s.id, title:s.title, kind:s.kind, clues:s.clues, twist:s.twist })), characters:c.characters.map(ch => ({ name:ch.name, isCulprit:ch.isCulprit, chapters:ch.card.chapters.map(x => ({ title:x.title, step:x.step })) })), culprit:c.truth.culprit, clues:c.clues.map(x => ({ id:x.id, title:x.title })), twists:c.twists.map(t => t.title), endings:c.endings.map(e => ({ name:e.name, condition:e.condition })) };
  return `你是剧本杀剧本的校对。下面是根据原文整理出的开局数据摘要，以及剧本的全部原始资料。请对照原文逐项检查：
1. flow 的环节顺序是否与原文一致（特别是“先讲剧情还是先选角”、各幕读本的位置、搜证与转折的先后）；
2. 每条线索是否放在了正确的环节；
3. 每个角色的分幕剧本是否在正确的环节解锁；
4. 凶手是否正确。

整理结果摘要：
${JSON.stringify(compact)}

只输出一个 JSON 对象，不要其他文字。没有问题的项留空：
{"issues":["发现的问题与已作的修正，逐条说明；全部正确则写一条“已对照原文校验，未发现问题”"],"flowOrder":["需要调整顺序时，给出全部环节 id 的正确顺序，否则为空数组"],"clueSteps":{"线索id":"正确的环节id"},"chapterSteps":[{"name":"角色名","title":"幕标题","step":"正确的环节id"}],"culprit":"仅当凶手判断错误时填写正确姓名"}
${matBlock(text, nImg)}`;
}
const normCard = k => ({ background:str(k?.background), secret:str(k?.secret), timeline:arr(k?.timeline).map(t => ({time:str(t?.time), action:str(t?.action)})), goals:arr(k?.goals).map(str), knows:arr(k?.knows).map(str), tips:str(k?.tips), chapters:arr(k?.chapters).map(x => ({ title:str(x?.title) || "后续剧本", step:str(x?.step).trim(), text:str(x?.text) })).filter(x => x.text) });
function normalizeCase(d, report){
  if (!d || typeof d !== "object" || Array.isArray(d)) throw { code:"bad_shape" };
  const characters = arr(d.characters).map(ch => ({ name:str(ch?.name).trim(), gender:str(ch?.gender), age:str(ch?.age), identity:str(ch?.identity), publicIntro:str(ch?.publicIntro), isCulprit:!!ch?.isCulprit, card:normCard(ch?.card) })).filter(c => c.name);
  if (!characters.length) throw { code:"bad_shape" };
  const truth = { culprit:str(d.truth?.culprit) || str(report?.culprit), motive:str(d.truth?.motive), method:str(d.truth?.method), story:str(d.truth?.story) };
  if (!characters.some(c => c.isCulprit) && truth.culprit) characters.forEach(c => { if (truth.culprit.includes(c.name)) c.isCulprit = true; });
  const seen = new Set();
  const clues = arr(d.clues).map((x, i) => { let id = str(x?.id).trim() || "c" + (i + 1); if (seen.has(id)) id += "_" + i; seen.add(id); return { id, title:str(x?.title), location:str(x?.location), content:str(x?.content), pointsTo:str(x?.pointsTo) }; });
  const scenes = arr(d.scenes).map((s, i) => ({ name:str(s?.name) || `场景${i + 1}`, description:str(s?.description), art:sanitizeArt(s?.art), music:sanitizeMusic(s?.music) }));
  if (!scenes.length) scenes.push({ name:"开场", description:"", art:sanitizeArt({}), music:sanitizeMusic({}) });
  const twists = arr(d.twists).map(t => ({ title:str(t?.title), when:str(t?.when), content:str(t?.content), hostAction:str(t?.hostAction) }));
  const ids = new Set();
  let flow = arr(d.flow).map((p, i) => { let id = str(p?.id).trim() || "s" + (i + 1); if (ids.has(id)) id += "_" + i; ids.add(id); const tw = Math.round(Number(p?.twist));
    return { id, title:str(p?.title) || "环节", kind:KINDS.includes(p?.kind) ? p.kind : "other", publicText:str(p?.publicText), hostScript:str(p?.hostScript), scene:clamp(Math.round(Number(p?.scene)) || 0, 0, scenes.length - 1), clues:arr(p?.clues).map(x => str(x).trim()).filter(id => seen.has(id)), twist:Number.isFinite(tw) && tw >= 0 && tw < twists.length ? tw : -1 }; });
  flow = fixFlow(flow, clues, scenes);
  return {
    title:str(d.title) || str(report?.title) || "未命名剧本", tagline:str(d.tagline), genre:str(d.genre), playerCount:characters.length, duration:str(d.duration),
    analysis:{ summary:str(report?.summary), tone:str(report?.tone), structure:str(report?.structure), roleSelection:str(report?.roleSelection), chapterTitles:arr(report?.chapterTitles).map(str), gaps:arr(report?.gaps).map(str), issues:[] },
    intro:str(d.intro), publicGoals:arr(d.publicGoals).map(str), rules:arr(d.rules).map(str),
    map:{ description:str(d.map?.description), locations:arr(d.map?.locations).map(l => ({name:str(l?.name), desc:str(l?.desc)})), images:[] },
    characters, clues, scenes, twists, flow, truth, timeline:arr(d.timeline).map(t => ({time:str(t?.time), event:str(t?.event)})),
    endings:arr(d.endings).map(e => ({ name:str(e?.name), condition:str(e?.condition), text:str(e?.text), effect:pick(e?.effect, MOTION.endingEffect, "") })),
    keyPoints:arr(d.keyPoints).map(str), suggestions:arr(d.suggestions).map(str), hostRequirements:arr(d.hostRequirements).map(str),
    motion:sanitizeMotion(d.motion), skin:pickSkin(d.skin, d.motion), filled:arr(d.filled).map(str), images:arr(d.images).map(im => ({index:Number(im?.index), kind:str(im?.kind), caption:str(im?.caption)}))
  };
}
function fixFlow(flow, clues, scenes){
  const last = scenes.length - 1;
  if (!flow.length) flow = [{ id:"s1", title:"开场与读本", kind:"story", publicText:"", hostScript:"朗读剧情介绍。", scene:0, clues:[], twist:-1 }, { id:"s3", title:"搜证", kind:"search", publicText:"", hostScript:"玩家搜证。", scene:0, clues:clues.map(c => c.id), twist:-1 }, { id:"s4", title:"讨论", kind:"discuss", publicText:"", hostScript:"自由讨论。", scene:0, clues:[], twist:-1 }];
  if (!flow.some(s => s.kind === "select")) { let at = 0; while (at < flow.length && flow[at].kind === "story") at++; flow.splice(at, 0, { id:"s_select", title:"选择角色", kind:"select", publicText:"", hostScript:"请每位玩家选择自己的角色。", scene:flow[Math.max(0, at - 1)]?.scene || 0, clues:[], twist:-1 }); }
  if (!flow.some(s => s.kind === "vote")) flow.push({ id:"s_vote", title:"投票指认", kind:"vote", publicText:"", hostScript:"每位玩家做最终陈述，然后投票。", scene:last, clues:[], twist:-1 });
  if (!flow.some(s => s.kind === "reveal")) flow.push({ id:"s_reveal", title:"真相与结局", kind:"reveal", publicText:"", hostScript:"揭晓真相，朗读结局。", scene:last, clues:[], twist:-1 });
  return flow;
}
function fixChapters(c){
  const fid = new Set(c.flow.map(s => s.id)), reads = c.flow.filter(s => s.kind === "read");
  c.characters.forEach(ch => ch.card.chapters.forEach((x, i) => { if (fid.has(x.step)) return; const key = x.title.replace(/剧本|阅读|\s/g, ""); const byTitle = key && c.flow.find(s => s.title.includes(key)); x.step = byTitle?.id || reads[i + 1]?.id || reads[reads.length - 1]?.id || c.flow[0].id; }));
}
function applyCheck(c, r){
  if (!r || typeof r !== "object") return;
  c.analysis.issues = arr(r.issues).map(str).filter(Boolean);
  const order = arr(r.flowOrder).map(str), ids = c.flow.map(s => s.id);
  if (order.length === ids.length && ids.every(id => order.includes(id))) c.flow = order.map(id => c.flow.find(s => s.id === id));
  const cs = r.clueSteps && typeof r.clueSteps === "object" && !Array.isArray(r.clueSteps) ? r.clueSteps : {};
  for (const [cid, sid] of Object.entries(cs)) { const st = c.flow.find(s => s.id === str(sid)); if (!st || !c.clues.some(x => x.id === cid)) continue; c.flow.forEach(s => s.clues = s.clues.filter(x => x !== cid)); st.clues.push(cid); }
  arr(r.chapterSteps).forEach(x => { const ch = c.characters.find(k => k.name === str(x?.name)), st = c.flow.find(s => s.id === str(x?.step)); if (!ch || !st) return; const chp = ch.card.chapters.find(k => k.title === str(x?.title)); if (chp) chp.step = st.id; });
  const cul = str(r.culprit).trim(); if (cul && c.characters.some(k => cul.includes(k.name))) { c.truth.culprit = cul; c.characters.forEach(k => k.isCulprit = cul.includes(k.name)); }
}
const ERR = {
  not_granted:"没有获得使用 Claude 的许可，暂时无法整理剧本。示例剧本可以直接游玩。", sampling_disabled:"这个账号暂时不能调用 Claude。", rate_limited:"请求太频繁，或已达到用量上限。请稍后再试。",
  session_expired:"登录已过期，请重新登录 claude.ai。", refused:"Claude 没有接受这份材料。请检查内容后再试。", invalid_json:"整理结果没有完整写完，材料可能太长。可以分两次导入，或只粘贴主持人手册。",
  prompt_too_large:"材料太长了。请删减一些，或减少图片数量。", images_unavailable:"这里不能把图片发给 Claude，请改用粘贴文字。", image_rejected:"有图片无法读取（格式不支持或太大），请换一张。",
  empty_completion:"这次没有得到结果，请重试。", bad_shape:"整理结果缺少角色信息，请检查材料后重试。", cancelled:"已停止整理。",
  no_key:"请先在导入区填入 Anthropic API Key。", auth:"API Key 无效或已失效，请点“更换”重新填写。", network:"连不上 Claude 服务。请检查网络；如果在国内使用，可以在 API 地址里填中转服务的地址。",
  overloaded:"Claude 服务暂时繁忙，请稍后再试。"
};
async function shrink(file, max, q){ const bmp = await createImageBitmap(file); const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", q); }
async function storeImage(file){ const assets = await caps.assets; if (assets) { try { const r = await assets.upload(file); return { assetId:r.id }; } catch {} } try { return { dataUrl:await shrink(file, 900, 0.62) }; } catch { return null; } }
async function runImport(){
  const sample = await caps.sample;
  draft = $("#src")?.value ?? draft; fast = $("#fast")?.checked ?? fast;
  const text = draft.trim().slice(0, 170000);
  const say = (t, err = true) => { ui.importMsg = { text:t, err }; render(true); };
  if (!sample) return say("需要在 Claude 中打开本页并登录，才能让 Claude 整理剧本。示例剧本可以直接游玩。");
  if (SA && !SA.hasKey) { $("#apikey")?.focus(); return say(ERR.no_key); }
  if (!text && !pending.length) return say("先粘贴剧本文字，或添加图片。");
  const files = pending.map(p => p.file);
  if (files.length) { const lim = await sample.limits().catch(() => null);
    if (!lim?.images) return say("这里不能把图片发给 Claude，请改用粘贴文字。");
    if (files.length > lim.images.maxCount) return say(`一次最多处理 ${lim.images.maxCount} 张图片，当前有 ${files.length} 张。可以把部分内容改成粘贴文字。`); }
  ui.busy = true; ui.importMsg = null; ui.steps = { read:{ st:"run", note:"Claude 正在从头到尾阅读全部资料" } }; importCtl = new AbortController(); render(true); setStep("read", "run");
  const base = { signal:importCtl.signal, cache:false, ...(fast ? { modelTier:"default" } : { modelTier:"complex", effort:"high" }) };
  if (files.length) base.images = files;
  const fail = (k, e) => { ui.busy = false; stopReading?.(); setStep(k, "fail", ""); say(ERR[e?.code] || "整理中断了，请重试。" + (e?.message && e.message !== e.code ? `（${String(e.message).slice(0, 160)}）` : ""), e?.code !== "cancelled"); };
  let report, c;
  try { report = await sample.json(prompt1(text, files.length), { ...base, onText:({text:t}) => setStep("read", null, `已写下约 ${t.length} 字的阅读笔记`) });
    setStep("read", "done", `${arr(report?.characters).length} 个角色 · ${arr(report?.flowOutline).length} 个环节 · ${str(report?.roleSelection).slice(0, 40)}`); }
  catch (e) { return fail("read", e); }
  setStep("main", "run", "按通读结论整理");
  try { const A = await sample.json(prompt2(text, files.length, report), { ...base, onText:({text:t}) => setStep("main", null, `已整理约 ${t.length} 字`) }); c = normalizeCase(A, report);
    setStep("main", "done", `${c.flow.length} 个环节 · ${c.clues.length} 条线索 · ${c.endings.length} 个结局`); }
  catch (e) { return fail("main", e); }
  setStep("cards", "run", `0 / ${c.characters.length}`);
  const names = c.characters.map(x => x.name), failed = []; let done = 0, qi = 0;
  const worker = async () => { while (qi < names.length) { const n = names[qi++]; if (importCtl.signal.aborted) return;
    try { const B = await sample.json(prompt3(text, files.length, c, [n]), base); const k = arr(B?.cards).find(x => str(x?.name).trim() === n) || arr(B?.cards)[0]; const ch = c.characters.find(x => x.name === n); if (k && ch) ch.card = normCard(k); if (!ch.card.background && !ch.card.secret) failed.push(n); }
    catch (e) { if (e?.code === "cancelled") return; failed.push(n); }
    done++; setStep("cards", null, `${done} / ${names.length}`); } };
  await Promise.all([worker(), worker()]);
  if (importCtl.signal.aborted) return fail("cards", { code:"cancelled" });
  c.cardsMissing = failed; fixChapters(c);
  setStep("cards", failed.length ? "fail" : "done", failed.length ? `未成功：${failed.join("、")}，可在手册里重试` : `${names.length} 张身份卡`);
  setStep("check", "run", "对照原文核对顺序、线索与分幕");
  try { const r = await sample.json(prompt4(text, files.length, c), base); applyCheck(c, r); fixChapters(c); setStep("check", "done", c.analysis.issues[0] || "已校验"); }
  catch (e) { if (e?.code === "cancelled") return fail("check", e); c.analysis.issues = ["交叉校验没有完成，请人工核对流程顺序。"]; setStep("check", "fail", "校验未完成，已保留整理结果"); }
  setStep("img", "run", "");
  const keep = c.images.filter(im => (im.kind === "map" || im.kind === "cover") && files[im.index]);
  for (const im of keep) { const stored = await storeImage(files[im.index]); if (!stored) continue; if (im.kind === "map") c.map.images.push({ ...stored, caption:im.caption }); else if (!c.cover) c.cover = stored; }
  setStep("img", "done", keep.length ? `已保存 ${keep.length} 张` : "资料中没有地图或封面图片");
  stopReading?.();
  c.id = "g" + Date.now(); c.createdAt = Date.now(); c.sourceText = text.slice(0, 80000);
  state.cases.unshift(c); state.cases = state.cases.slice(0, 8); state.currentId = c.id; seenClues = null; persist();
  ui.busy = false; ui.importMsg = { text:`《${c.title}》已整理完成，请选择身份。`, err:false };
  FX.use(c.motion); location.hash = "#role";
}
async function retryCards(){
  const c = cur(), sample = await caps.sample; if (!sample || !c.cardsMissing?.length) return;
  const text = c.sourceText || draft.trim(), files = pending.map(p => p.file);
  if (!text && !files.length) { ui.syncMsg = "原始材料已不在，请回到首页重新导入。"; render(true); return; }
  const btn = $("#retrycards"); if (btn) { btn.disabled = true; btn.textContent = "正在整理…"; }
  const opts = { cache:false, modelTier:"complex", effort:"high" }; if (files.length) opts.images = files; const left = [];
  for (const n of c.cardsMissing) { try { const B = await sample.json(prompt3(text, files.length, c, [n]), opts); const k = arr(B?.cards)[0]; const ch = c.characters.find(x => x.name === n); if (k && ch) ch.card = normCard(k); else left.push(n); } catch { left.push(n); } }
  c.cardsMissing = left; fixChapters(c); persist(); render(true);
}

/* =========================================================
   牌桌同步（db）
   ========================================================= */
function buildTable(c, g){
  const pub = { tableId:c.id, title:c.title, tagline:c.tagline, genre:c.genre, intro:c.intro, publicGoals:c.publicGoals, rules:c.rules, motion:c.motion, skin:skinOf(c),
    map:{ description:c.map.description, locations:c.map.locations, images:c.map.images.map(im => ({ assetId:im.assetId || null, dataUrl:im.assetId ? null : (im.dataUrl || null) })) },
    characters:c.characters.map(ch => ({ name:ch.name, gender:ch.gender, age:ch.age, identity:ch.identity, publicIntro:ch.publicIntro })),
    flow:c.flow.map(s => ({ id:s.id, title:s.title, kind:s.kind, publicText:s.publicText })),
    scenes:c.scenes.map(s => ({ name:s.name, art:s.art, music:s.music })), updatedAt:Date.now() };
  const cards = c.characters.map((ch, i) => ({ tableId:c.id, idx:i, name:ch.name, identity:ch.identity, gender:ch.gender, age:ch.age, publicIntro:ch.publicIntro, isCulprit:ch.isCulprit, ...ch.card }));
  const s = c.flow[g.step] || c.flow[0];
  const live = { tableId:c.id, step:g.step, stepId:s?.id || "", scene:g.scene, announcement:g.announcement, twist:g.twist,
    released:c.clues.filter(x => g.released.includes(x.id)).map(x => ({ id:x.id, addr:addr(c, x.id), title:x.title, location:x.location, content:x.content })),
    ending:g.endingShown && c.endings[g.ending] ? { name:c.endings[g.ending].name, text:c.endings[g.ending].text, effect:c.endings[g.ending].effect || sanitizeMotion(c.motion).endingEffect, culprit:c.truth.culprit, at:g.endingAt } : null, updatedAt:Date.now() };
  return { pub, cards, live };
}
function table(){
  if (ui.mode === "player") { if (!remote.pub || remote.pub.closed) return null; return { pub:remote.pub, live:remote.live?.tableId === remote.pub.tableId ? remote.live : null, cards:remote.cards.filter(k => k.tableId === remote.pub.tableId).sort((a, b) => a.idx - b.idx) }; }
  return buildTable(cur(), game());
}
async function openTable(){
  if (!DB) return; const c = cur(), t = buildTable(c, game()); ui.syncMsg = "正在同步…"; render(true);
  try {
    if (JSON.stringify(t.pub).length > 240000) t.pub.map.images = [];
    await DB.doc("table/public").set(t.pub);
    for (const k of t.cards) await DB.doc("cards/" + k.idx).set(k);
    const old = await DB.collection("cards").get(); for (const d of old.docs) { const v = d.data(); if (v.tableId !== c.id || v.idx >= t.cards.length) await DB.doc("cards/" + d.id).delete(); }
    await DB.doc("table/live").set(t.live);
    state.tableOpen = c.id; persist(); ui.syncMsg = SA ? `已同步《${c.title}》。如果玩家手机打不开，请确认在同一 Wi-Fi，并在电脑防火墙提示时选择“允许”。` : `已同步《${c.title}》。把本页链接分享给玩家（至少给查看权限），玩家打开后选择“玩家”即可加入。`;
  } catch (e) { ui.syncMsg = e?.code === "quota_exceeded" ? "牌桌数据超出容量，请删减图片后重试。" : "同步失败，请稍后重试。"; }
  render(true);
}
async function closeTable(){ if (!DB) return; try { await DB.doc("table/public").set({ closed:true, updatedAt:Date.now() }); state.tableOpen = null; persist(); ui.syncMsg = "牌桌已关闭。"; } catch { ui.syncMsg = "关闭失败，请重试。"; } render(true); }
let liveBusy = false, liveDirty = false;
async function pushLive(){ if (!DB || state.tableOpen !== cur().id) return; if (liveBusy) { liveDirty = true; return; }
  liveBusy = true; try { do { liveDirty = false; await DB.doc("table/live").set(buildTable(cur(), game()).live); } while (liveDirty); } catch { ui.syncMsg = "同步到玩家设备失败，可点“重新同步”。"; } finally { liveBusy = false; } }
let pubBusy = false;
async function pushPublic(){ if (!DB || pubBusy || state.tableOpen !== cur().id) return; pubBusy = true; try { const p = buildTable(cur(), game()).pub; if (JSON.stringify(p).length > 240000) p.map.images = []; await DB.doc("table/public").set(p); } catch {} finally { pubBusy = false; } }
const seenEvent = { init:false, twist:0, ending:0, rel:new Set() };
function onLive(){
  const l = remote.live; if (!l) return;
  if (!seenEvent.init) { seenEvent.init = true; seenEvent.twist = l.twist?.at || 0; seenEvent.ending = l.ending?.at || 0; arr(l.released).forEach(x => seenEvent.rel.add(x.id)); return; }
  if (l.twist?.at && l.twist.at !== seenEvent.twist) { seenEvent.twist = l.twist.at; if (Date.now() - l.twist.at < 120000) FX.twist(l.twist, l.twist.effect); }
  if (l.ending?.at && l.ending.at !== seenEvent.ending) { seenEvent.ending = l.ending.at; if (Date.now() - l.ending.at < 300000) FX.ending(l.ending, l.ending.culprit); }
  arr(l.released).forEach(x => { if (!seenEvent.rel.has(x.id)) { seenEvent.rel.add(x.id); FX.toast(`新线索 <b>${esc(x.addr || "")} ${esc(x.title)}</b>`); } });
}
function subscribeRemote(){
  if (!DB || remote.subs) return; remote.subs = true; remote.status = "loading";
  const timer = setTimeout(() => { if (remote.status === "loading") { remote.status = "slow"; render(); } }, 10000);
  DB.doc("table/public").onSnapshot(s => { remote.pub = s.exists ? s.data() : null; if (!s.metadata.fromCache) { clearTimeout(timer); remote.status = "ok"; } render(); }, () => { remote.status = "error"; clearTimeout(timer); render(); });
  DB.doc("table/live").onSnapshot(s => { const prevStep = remote.live?.step; remote.live = s.exists ? s.data() : null; onLive();
    if (route() === "play" && prevStep != null && remote.live && remote.live.step !== prevStep) FX.transition(sanitizeMotion(remote.pub?.motion).transition, () => render(true)); else render(); }, () => {});
  DB.collection("cards").onSnapshot(q => { remote.cards = q.docs.map(d => d.data()); render(); }, () => {});
}

/* ---------------- 导出 ---------------- */
function toMarkdown(c){
  const L = [], li = a => arr(a).map(x => `- ${x}`);
  L.push(`# 《${c.title}》`, "", c.tagline ? `> ${c.tagline}` : "", "", "## 通读报告", "", c.analysis?.summary || "", "", `**游玩顺序：** ${c.analysis?.structure || ""}`, "", `**选角时机：** ${c.analysis?.roleSelection || ""}`, "", ...li(c.analysis?.issues), "");
  L.push("## 游戏流程", ""); c.flow.forEach((s, i) => L.push(`### ${i + 1}. ${s.title}（${KIND[s.kind]}）`, "", s.publicText ? `公开朗读：${s.publicText}\n` : "", s.hostScript, s.clues.length ? `\n线索：${s.clues.join("、")}` : "", ""));
  L.push("## 剧情介绍", "", c.intro, "", "## 游戏规则", "", ...li(c.rules), "", "## 地图", "", c.map.description, "", ...c.map.locations.map(l => `- **${l.name}**：${l.desc}`), "");
  L.push("## 故事真相", "", `- 凶手：${c.truth.culprit}`, `- 动机：${c.truth.motive}`, `- 手法：${c.truth.method}`, "", c.truth.story, "", "### 时间线", "", ...c.timeline.map(t => `- ${t.time} ${t.event}`), "");
  L.push("## 线索", "", ...c.clues.map(x => `- **${addr(c, x.id)} ${x.title}**（${x.location}）：${x.content}　〔指向：${x.pointsTo}〕`), "");
  L.push("## 重要转折", "", ...c.twists.map(t => `- **${t.title}**（${t.when}）：${t.content}　主持人操作：${t.hostAction}`), "");
  L.push("## 结局分支", ""); c.endings.forEach(e => L.push(`### ${e.name}`, "", `触发条件：${e.condition}`, "", e.text, ""));
  L.push("## 支持要点", "", ...li(c.keyPoints), "", "## 主持人要求", "", ...li(c.hostRequirements), "", "## 建议", "", ...li(c.suggestions), "");
  const m = sanitizeMotion(c.motion); L.push("## 场景、配乐与动效", "", `动效主题：${MOTION.theme[m.theme]}；标题 ${MOTION.titleEffect[m.titleEffect]}；转场 ${MOTION.transition[m.transition]}；线索 ${MOTION.clueReveal[m.clueReveal]}；转折 ${MOTION.twistEffect[m.twistEffect]}`, "", ...c.scenes.map(s => `- **${s.name}**：${ART.setting[s.art.setting]} · ${ART.time[s.art.time]} · ${ART.particles[s.art.particles]}；配乐 ${MUSIC.mood[s.music.mood]} · ${MUSIC.instrument[s.music.instrument]} · ${s.music.tempo} BPM`), "");
  c.characters.forEach(ch => { const k = ch.card; L.push("---", "", `## 身份卡：${ch.name}${ch.isCulprit ? "（凶手）" : ""}`, "", [ch.identity, ch.gender, ch.age].filter(Boolean).join(" · "), "", `**公开介绍：** ${ch.publicIntro}`, "", "### 你的故事", "", k.background, "", "### 你的秘密", "", k.secret, "", "### 行动时间线", "", ...k.timeline.map(t => `- ${t.time} ${t.action}`), "", "### 你知道的事", "", ...li(k.knows), "", "### 你的目标", "", ...li(k.goals), "", ...k.chapters.flatMap(x => [`### ${x.title}（${stepTitle(c, x.step)}解锁）`, "", x.text, ""]), "### 扮演提示", "", k.tips, ""); });
  return L.join("\n");
}
async function exportCase(id, btn){ const c = allCases().find(x => x.id === id); if (!c) return; const md = toMarkdown(c), d = await caps.downloads;
  if (d) { try { await d.save({ filename:`剧本杀-${c.title}.md`, data:md }); btn.textContent = "已导出"; return; } catch (e) { if (e?.code === "declined") return; } }
  try { await navigator.clipboard.writeText(md); btn.textContent = "已复制全文"; } catch { btn.textContent = "导出不可用"; } }


