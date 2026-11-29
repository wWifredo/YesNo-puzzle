/* 自由调查（sandbox）引擎 + 主持人面板。剧本顶层有 sandbox 时，开始游戏后左边换成这个面板。
   状态放在 playOf(it).sbx；每个角色看到的画面在这里算好，经工坊转给玩家（/api/sbx）；玩家的行动经 /api/act 回到这里。 */
/* global S, el, btn, cf, $, playOf, liveOf, persistSoon, toast, api, post, rid, checkBase, gradeOf, passOf, d100, rnd, insanityLines, statName, bump, openRoles, GRADE, LV, syncTable, sbMap */
(() => {
const SBX = { t: 0, open: {}, hostSel: {}, rt: {} };
const sbP = it => playOf(it).sbx;
const sbX = it => it.flow.sandbox;
const sbOn = it => !!(it?.flow?.sandbox && liveOf(it).started && liveOf(it).phase === 'play');
const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const cnNum = n => n <= 10 ? CN[n] : n < 20 ? '十' + CN[n - 10] : String(n);
const chOf = day => day <= 0 ? '出发之前' : `第${cnNum(day)}天`;
const nP = it => sbX(it).periods.length;
const nowAbs = (it, sb = sbP(it)) => sb.day * nP(it) + sb.per;
const absTxt = (it, a) => `${chOf(Math.floor(a / nP(it)))}${sbX(it).periods[a % nP(it)]}`;
const perName = (it, sb = sbP(it)) => sbX(it).periods[sb.per] || '';
const isNight = (it, sb = sbP(it)) => sb.per === nP(it) - 1;
const arr = v => v == null ? [] : Array.isArray(v) ? v : [v];
const roleObj = (it, n) => it.flow.roles.find(r => r.name === n);
const locOf = (it, id) => sbX(it).locs[id];
const short2 = n => String(n || '').split(/[·“]/)[0];
const sbRoles = it => { const sb = sbP(it), seated = Object.keys(S.seats || {}), all = it.flow.roles.map(r => r.name), open = openRoles(it).map(r => r.name);
  const list = seated.length ? all.filter(n => seated.includes(n)) : open; return [...new Set([...list, ...Object.keys(sb?.pos || {})])].filter(n => all.includes(n)); };
const active = it => { const sb = sbP(it); return sbRoles(it).filter(r => !sb.out[r] && !sb.dead[r]); };
const here = (it, loc) => { const sb = sbP(it); return active(it).filter(r => sb.pos[r] === loc && !sb.transit[r]); };
const pname = (it, role) => S.seats?.[role] || '';
const stOf = (it, role) => playOf(it).stats[role] || {};
const maxOf = (it, role, k) => +(roleObj(it, role)?.stats?.[k]) || 0;
const hpOf = (it, r) => +stOf(it, r).hp || 0;
const knows = (it, r, id) => (sbP(it).know[r] || []).some(x => x.id === id);

/* ---------- 条件（role 为空时：有任何一个人满足就算） ---------- */
function sbOk(it, c, role, ctx = {}) {
  if (!c) return true; if (Array.isArray(c)) return c.every(x => sbOk(it, x, role, ctx));
  const sb = sbP(it), p = playOf(it), any = f => role ? f(role) : sbRoles(it).some(f);
  if (c.all && !c.all.every(x => sbOk(it, x, role, ctx))) return false;
  if (c.any && !c.any.some(x => sbOk(it, x, role, ctx))) return false;
  if (c.flag && !arr(c.flag).every(f => sb.flags[f] != null)) return false;
  if (c.not && arr(c.not).some(f => sb.flags[f] != null)) return false;
  if (c.clue && !arr(c.clue).every(k => any(r => knows(it, r, k)))) return false;
  if (c.notclue && arr(c.notclue).some(k => any(r => knows(it, r, k)))) return false;
  if (c.pflag && !arr(c.pflag).every(f => any(r => sb.pf[r]?.[f]))) return false;
  if (c.item && !arr(c.item).every(n => any(r => (p.items[r] || []).includes(n)))) return false;
  if (c.role && !(role && arr(c.role).includes(role))) return false;
  if (c.line && sb.line !== c.line) return false;
  if (c.per && !arr(c.per).includes(sb.per)) return false;
  if (c.time && nowAbs(it) < c.time[0] * nP(it) + c.time[1]) return false;
  if (c.gift != null && !any(r => (+stOf(it, r).gift || 0) >= +c.gift)) return false;
  if (c.acted && !sb.acted[c.acted]) return false;
  if (c.seen && !any(r => (sb.seen[r] || []).includes(c.seen))) return false;
  if (c.since) { const [k, n] = c.since; if (sb.ft[k] == null || nowAbs(it) - sb.ft[k] < n) return false; }
  if (c.anyHere && !(ctx.loc && here(it, ctx.loc).some(r => sbOk(it, c.anyHere, r)))) return false;
  return true; }

/* ---------- 记录：每条记录写明给谁看 ---------- */
function feed(it, e) { const sb = sbP(it); e.loc ??= sb.pos[e.who] || sb.pos[arr(e.to)[0]] || ''; e.i = ++sb.n; e.t = Date.now(); e.day ??= sb.day; e.per ??= sb.per; e.ch ??= chOf(e.day); e.to = [...new Set(arr(e.to))]; sb.feed.push(e); if (sb.feed.length > 3000) sb.feed.splice(0, sb.feed.length - 3000); return e; }
const hostLog = (it, text) => { api.note(text); feed(it, { k: 'host', text, to: [] }); };

/* ---------- 检定 ---------- */
const sbBase = (it, role, c) => { const sb = sbP(it);
  if (c.stat) return +stOf(it, role)[c.stat] || 0;
  let best = 0; for (const k of arr(c.skill)) { const v = checkBase(it, { skill: k }, role) + (+sb.mods[role]?.[k] || 0); if (v > best) best = v; }
  return Math.max(best, +c.base || 0); };
const sbName = c => c.title || `${c.level && c.level !== '常规' ? c.level : ''}${c.stat === 'san' ? '理智' : c.stat === 'luck' ? '幸运' : arr(c.skill).join(' / ')}检定`;
const gIdx = g => GRADE.indexOf(g);
function enqueue(it, role, x) { const sb = sbP(it); (sb.q[role] ||= []).push({ id: rid(), ...x }); }
function enqueueSan(it, role, pair, why) { if (!pair) return; enqueue(it, role, { check: { stat: 'san', title: '理智检定', push: false }, why: why || '', pass: pair[0] && pair[0] !== '0' ? { d: { san: '-' + pair[0] } } : {}, fail: pair[1] && pair[1] !== '0' ? { d: { san: '-' + pair[1] } } : {} }); }
function doRoll(it, role, how) { const sb = sbP(it), q = sb.q[role]; if (!q?.length) return; const x = q[0], c = x.check, loc = sb.pos[role];
  const p = playOf(it), base = sbBase(it, role, c), lvl = c.level || '常规', tgt = Math.floor(base / (LV[lvl] || 1));
  if (how === 'accept') { if (!x.failed) return; q.shift(); applyOut(it, role, x.fail || {}, { loc, label: sbName(c) }); return after(it); }
  if (how === 'luck') { if (!x.failed || !x.luckCost) return; const st = p.stats[role]; st.luck = (+st.luck || 0) - x.luckCost; q.shift();
    feed(it, { k: 'res', who: role, text: `${short2(role)} 花了 ${x.luckCost} 点幸运，${sbName(c)}改判成功。`, to: here(it, loc) }); bump(it, role);
    applyOut(it, role, x.pass || {}, { loc, label: sbName(c) }); return after(it); }
  if (how === 'push') { if (!x.failed || c.push === false || c.stat || x.pushed) return; x.pushed = true; x.failed = false; }
  else if (x.failed) return;
  const tired = (sb.sta[role] ?? 1) <= 0 && !c.stat;
  const bp = (+c.bp || 0) + (c.bpIf && sbOk(it, c.bpIf, role) ? 1 : 0) - (tired ? 1 : 0), roll = d100(bp), g = gradeOf(roll, base), ok = passOf(g, lvl);
  const word = ok ? g : g === '大失败' ? '大失败' : '失败';
  feed(it, { k: 'roll', who: role, title: (x.pushed ? '孤注一掷 · ' : '') + sbName(c) + (tired ? '（累坏了，多一颗惩罚骰）' : ''), roll, tgt, g: word, ok, bp, to: c.hidden ? [] : here(it, loc).includes(role) ? here(it, loc) : [role] });
  hostLog(it, `${role} ${x.pushed ? '孤注一掷 ' : ''}${sbName(c)}：${roll}/${tgt} ${word}`);
  if (ok) { q.shift(); applyOut(it, role, x.pass || {}, { loc, label: sbName(c) }); return after(it); }
  const canPush = !x.pushed && c.push !== false && !c.stat && g !== '大失败';
  const luckCost = !c.stat && g !== '大失败' && roll - tgt <= (+p.stats[role]?.luck || 0) ? roll - tgt : 0;
  if (canPush || luckCost) { x.failed = true; x.roll = roll; x.tgt = tgt; x.luckCost = luckCost; x.canPush = canPush; return after(it); }
  q.shift(); applyOut(it, role, x.pushed ? { ...(x.fail || {}), text: [x.fail?.text, '孤注一掷也失败了——情况比刚才更糟。'].filter(Boolean).join('\n') } : (x.fail || {}), { loc, label: sbName(c) });
  if (x.pushed) hostLog(it, `${role} 孤注一掷失败：主持人可以再加一个后果`); after(it); }

/* ---------- 数值 ---------- */
const rollDice = (expr, db) => { const s = String(expr || '0').replace(/\s/g, '').replace(/db/gi, db || '0'); let tot = 0, mx = 0, mn = 0;
  for (const m of s.matchAll(/([+-]?)(\d*d\d+|\d+)/gi)) { const sg = m[1] === '-' ? -1 : 1, t = m[2], dm = /^(\d*)d(\d+)$/i.exec(t);
    if (dm) { const n = +dm[1] || 1, f = +dm[2]; let v = 0; for (let i = 0; i < n; i++) v += 1 + Math.floor(rnd() * f); tot += sg * v; mx += sg * n * f; mn += sg * n; } else { tot += sg * +t; mx += sg * +t; mn += sg * +t; } }
  return { total: tot, max: mx, min: mn }; };
const diceWords = (expr, db) => String(expr || '').replace(/\+?db/gi, db ? '+' + db : '').replace(/(\d*)d(\d+)/gi, (_, n, f) => `${f}面骰子投${+n || 1}次`);
const NAME = { hp: '生命值', san: '理智值', mp: '精神力', luck: '幸运值', gift: '山谷共鸣' };
function sbD(it, role, d, why) { const f = it.flow, p = playOf(it), sb = sbP(it), st = p.stats[role]; if (!st || !d) return []; const out = [];
  for (const [k, v0] of Object.entries(d)) { const v = typeof v0 === 'number' ? v0 : rollDice(v0).total; if (!v) continue;
    const a = +st[k] || 0; let b = a + v; if (b < 0) b = 0; if (k === 'gift' && b > 7) b = 7; if (k === 'hp') b = Math.min(b, Math.max(maxOf(it, role, 'hp'), a)); st[k] = b;
    out.push(`${NAME[k] || statName(f, k)} ${v > 0 ? '+' : ''}${b - a}（${a}→${b}）`);
    if (k === 'san' && a - b > 0) out.push(...insanityLines(it, role, a - b, b));
    if (k === 'hp' && b <= 0 && a > 0) { const F = sb.fights[sb.pos[role]]; sb.dying[role] = { abs: nowAbs(it), round: F ? F.round : null }; out.push('你倒下了，正在流血。得有人在你死之前给你包扎。');
      feed(it, { k: 'event', title: `${short2(role)}倒下了`, text: `${role} 倒在了地上，快给他包扎！`, to: here(it, sb.pos[role]).filter(r => r !== role) }); }
    if (k === 'hp' && b > 0 && sb.dying[role]) { delete sb.dying[role]; out.push('伤口止住了血。'); } }
  if (out.length) { api.note(`${role}${why ? ' · ' + why : ''}：${out.join('，')}`); bump(it, role); }
  return out; }
function die(it, role, why) { const sb = sbP(it); if (sb.dead[role]) return; delete sb.dying[role]; sb.dead[role] = { loc: sb.pos[role], abs: nowAbs(it) }; delete sb.q[role];
  feed(it, { k: 'event', title: `${short2(role)}死了`, text: `${role} ${why || '没能撑过去'}。`, to: [...active(it), role] }); hostLog(it, `${role} 死亡`); }
const GIFT_LINE = ['', '你忽然觉得浑身舒坦，一种说不出的幸福感从心底漫上来。', '你觉得自己年轻了好几岁，旧伤一点也不疼了，整个人轻飘飘的。',
  '你像是宿醉，又像吃得太饱。皮肤泛着油光，腋下冒出了一个渗着黑脓的疖子。', '周围的一切变得有点不真实。你能感觉到附近每一只活物——它们都在叫你往山里去。',
  '你的皮肉裂开了，渗出腐果般的浓汁。这具身体，你越来越不认得了。', '一个声音在你脑子里呼唤你去崇拜她。你身上长出了不该有的东西。', '你听见母亲在叫你。你要回家了。'];
const GIFT_SAN = { 4: ['1', '1d6'], 5: ['1d3', '1d10'], 6: ['1d6', '1d20'] };
function giftUp(it, role, why, n = 1) { for (let i = 0; i < n; i++) { const st = stOf(it, role), a = +st.gift || 0; if (a >= 7) return; sbD(it, role, { gift: 1 }, why); const b = +st.gift || 0;
  feed(it, { k: 'secret', who: role, text: GIFT_LINE[b] || '', to: [role] }); if (GIFT_SAN[b]) enqueueSan(it, role, GIFT_SAN[b], '母神赠礼'); } }
function giftCheck(it, role, level, why) { const sb = sbP(it);
  if (level === 'auto') return giftUp(it, role, why);
  if (sb.giftT[role] === nowAbs(it)) return; sb.giftT[role] = nowAbs(it);
  const base = sbBase(it, role, { skill: '体质' }), tgt = Math.floor(base / (LV[level] || 1)), roll = d100(), ok = roll <= tgt && roll < 96;
  hostLog(it, `${role} 暗骰${level}体质（母神赠礼）：${roll}/${tgt} ${ok ? '成功' : '失败'}`); if (!ok) giftUp(it, role, why); }

/* ---------- 体力：走得越远越累 ---------- */
const staMax = (it, r) => { const X = sbX(it).stamina || {}; return Math.max(X.min || 5, Math.round(sbBase(it, r, { skill: '体质' }) / (X.per || 10))); };
const distOf = (it, a, b) => { const A = locOf(it, a), B = locOf(it, b); if (!A || !B) return 3; const d = Math.hypot(A.x - B.x, A.y - B.y); return d < 12 ? 1 : d < 32 ? 2 : 3; };
const hasCar = it => sbP(it).flags['车被砸了'] == null;
function travelCost(it, from, to) { const A = locOf(it, from), B = locOf(it, to), t = distOf(it, from, to), car = hasCar(it) && A?.road && B?.road && t > 1;
  return car ? { sta: 1, ap: 1, how: '开车', tier: t } : { sta: t, ap: t >= 3 ? 2 : 1, how: '走路', tier: t }; }
const TIER = ['', '近', '不远', '很远'];

/* ---------- 线索：发现的人和在场的人知道；不在一起的人要见面交换 ---------- */
function learn(it, r, id, by) { const sb = sbP(it), k = (sb.know[r] ||= []); if (k.some(x => x.id === id)) return false; k.push({ id, by: by || '', day: sb.day, t: Date.now() }); return true; }
function addClue(it, id, role, loc) { const sb = sbP(it), c = sbX(it).clues[id]; if (!c) return; const at = loc || sb.pos[role], who = role ? (here(it, at).includes(role) ? here(it, at) : [role]) : here(it, at);
  const fresh = who.filter(r => learn(it, r, id, role)); if (!sb.clues.some(x => x.id === id)) { sb.clues.push({ id, by: role || '', day: sb.day, t: Date.now() }); if (c.host) hostLog(it, c.host); }
  if (fresh.length) feed(it, { k: 'clue', who: role || '', title: c.title, text: c.text, main: !!c.main, to: fresh, loc: at }); }
function swapClues(it, role) { const sb = sbP(it), h = here(it, sb.pos[role]), all = new Map(); for (const r of h) for (const x of sb.know[r] || []) if (!all.has(x.id)) all.set(x.id, x.by);
  const got = {}; for (const r of h) for (const [id, by] of all) if (learn(it, r, id, by)) got[r] = (got[r] || 0) + 1;
  feed(it, { k: 'res', who: role, text: `你们把各自知道的线索都说了一遍。${h.map(r => `${short2(r)}新知道 ${got[r] || 0} 条`).join('，')}。`, to: h }); }
function reveal(it, ids, role) { const sb = sbP(it), names = [];
  for (const id of arr(ids)) { const l = locOf(it, id); if (!l || sb.known[id]) continue; sb.known[id] = true; names.push(l.name); }
  if (names.length) feed(it, { k: 'map', who: role || '', text: '地图上多了：' + names.join('、'), to: active(it) }); }

/* ---------- 结果 ---------- */
function applyOut(it, role, oc, ctx = {}) { if (!oc) return; const sb = sbP(it), p = playOf(it), loc = ctx.loc || sb.pos[role], h = here(it, loc);
  const to = oc.private ? [role] : h.includes(role) ? h : [role].filter(Boolean);
  if (oc.outBy) { const b = oc.outBy.find(x => !x.if || sbOk(it, x.if, role, { loc })); if (b) applyOut(it, role, b, ctx); }
  if (oc.text) feed(it, { k: 'res', who: role, text: oc.text, to, loc });
  if (oc.textBy && role) { const b = oc.textBy.find(x => !x.if || sbOk(it, x.if, role, { loc })); if (b) feed(it, { k: 'res', who: role, text: b.text, to: [role] }); }
  if (oc.me && role) feed(it, { k: 'res', who: role, text: oc.me, to: [role] });
  if (oc.host) hostLog(it, oc.host);
  if (oc.img) feed(it, { k: 'img', who: role, img: oc.img, to });
  for (const f of arr(oc.flag)) if (sb.flags[f] == null) { sb.flags[f] = nowAbs(it); hostLog(it, '记下：' + f); }
  for (const f of arr(oc.unflag)) delete sb.flags[f];
  if (oc.flagTime) sb.ft[oc.flagTime] = nowAbs(it);
  for (const [f, block] of Object.entries(oc.flagIfNot || {})) if (!arr(block).some(b => sb.flags[b] != null) && sb.flags[f] == null) { sb.flags[f] = nowAbs(it); hostLog(it, '记下：' + f); }
  if (role) { for (const f of arr(oc.pflag)) (sb.pf[role] ||= {})[f] = 1; for (const f of arr(oc.unpflag)) if (sb.pf[role]) delete sb.pf[role][f]; }
  for (const r of oc.pflagAll ? h : []) (sb.pf[r] ||= {})[oc.pflagAll] = 1;
  if (role) { const inv = p.items[role] || (p.items[role] = []); for (const n of arr(oc.gain)) if (!inv.includes(n)) { inv.push(n); feed(it, { k: 'item', who: role, text: `${short2(role)} 得到了「${n}」`, to: [role] }); }
    for (const n of arr(oc.lose)) { const k = inv.indexOf(n); if (k >= 0) inv.splice(k, 1); }
    if (oc.gain || oc.lose) bump(it, role); }
  for (const c of arr(oc.clue)) addClue(it, c, role, loc);
  if (oc.reveal) reveal(it, oc.reveal, role);
  const who = oc.all ? h : role ? [role] : [];
  for (const r of who) { if (oc.d) { const ls = sbD(it, r, oc.d, ctx.label); if (ls.length) feed(it, { k: 'stat', who: r, text: ls.join('\n'), to: [r] }); }
    if (oc.set) { const st = p.stats[r]; const d = Object.fromEntries(Object.entries(oc.set).map(([k, v]) => [k, v - (+st[k] || 0)])); const ls = sbD(it, r, d, ctx.label); if (ls.length) feed(it, { k: 'stat', who: r, text: ls.join('\n'), to: [r] }); }
    if (oc.gift) giftCheck(it, r, oc.gift, ctx.label); if (oc.san) enqueueSan(it, r, oc.san, ctx.label); }
  if (oc.sanAll) for (const r of h) enqueueSan(it, r, arr(oc.sanAll.roles).includes(r) ? [oc.sanAll.ok, oc.sanAll.bad] : oc.sanAll.else, ctx.label);
  if (oc.hurtAt) for (const r of active(it).filter(r => arr(oc.hurtAt.loc).includes(sb.pos[r]))) { const ls = sbD(it, r, oc.hurtAt.d, '爆炸'); feed(it, { k: 'stat', who: r, text: ls.join('\n'), to: [r] }); }
  if (oc.heal) { const r2 = oc.heal.who, was = hpOf(it, r2), v = typeof oc.heal.amt === 'number' ? oc.heal.amt : rollDice(oc.heal.amt).total; sbD(it, r2, { hp: Math.max(1, v) }, '包扎');
    feed(it, { k: 'res', who: role, text: `伤口包扎好了：${short2(r2)} 生命值 ${was} → ${hpOf(it, r2)}。`, to: h }); }
  if (oc.revive) revive(it, oc.revive, role);
  if (oc.check && role) enqueue(it, role, { check: oc.check, pass: oc.check.pass || oc.pass, fail: oc.check.fail || oc.fail });
  if (oc.out && role) { sb.out[role] = true; feed(it, { k: 'res', who: role, text: `${short2(role)} 离开了这场调查。`, to: active(it) }); }
  if (oc.arriveAll) for (const r of here(it, oc.arriveAll)) arrive(it, r, oc.arriveAll, true);
  if (oc.move && role) moveTo(it, role, oc.move, { free: true });
  if (oc.moveAll) for (const r of h) moveTo(it, r, oc.moveAll, { free: true });
  if (oc.fight) startFight(it, oc.fight, oc.moveAll || loc);
  if (oc.fightAfter && role) sb.after[role] = { fight: oc.fightAfter, loc };
  if (oc.chase) startFight(it, oc.chase, loc);
  if (oc.end) sb.endQ = true; }

/* ---------- 地点与移动 ---------- */
const zoneOf = (it, id) => locOf(it, id)?.zone;
const visible = (it, id) => { const sb = sbP(it), l = locOf(it, id); return !!l && !!sb.known[id] && (!l.show || sbOk(it, l.show)); };
function arrive(it, role, id, quiet) { const sb = sbP(it), l = locOf(it, id); if (!l) return; const seen = (sb.seen[role] ||= []);
  sb.visitT[role] = Date.now(); sb.known[id] = true;
  const others = here(it, id).filter(r => r !== role);
  if (others.length && !quiet) feed(it, { k: 'go', who: role, loc: id, text: `${short2(role)} 来到了这里。`, to: others });
  if (l.find && !sb.flags['找到:' + id]) { feed(it, { k: 'say', loc: id, title: l.name, text: l.find.hint || '你们来到了这一带，可这里杂草丛生，什么也看不出来。', to: [role] }); return; }
  const first = !seen.includes(id); if (first) seen.push(id);
  feed(it, { k: 'say', loc: id, title: l.name, text: first ? l.enter : (l.back || l.enter), to: [role] });
  if (first && l.arrive) { const a = l.arrive; if (a.text) feed(it, { k: 'res', loc: id, text: a.text, to: [role] });
    if (a.check) enqueue(it, role, { check: a.check, pass: a.pass, fail: a.fail, why: a.check.prompt || '' }); if (a.san) enqueueSan(it, role, a.san, l.name); }
  const F = sb.fights[id];
  if (F) { feed(it, { k: 'fight', title: sbX(it).fights[F.id].title, text: '你赶到的时候，这里正打得不可开交！', loc: id, to: [role] });
    for (const f of F.foes.filter(x => x.in && x.hp > 0 && x.san)) if (!F.seen[role + f.name]) { F.seen[role + f.name] = 1; enqueueSan(it, role, f.san, f.name); } }
  else if (sb.raids[id]) startFight(it, sb.raids[id].fight, id);
  else if (l.onEnter) applyOut(it, role, l.onEnter, { loc: id, label: l.name }); }
function moveTo(it, role, id, o = {}) { const sb = sbP(it), X = sbX(it), from = sb.pos[role], l = locOf(it, id); if (!l || from === id) return false;
  if (sb.fights[from] && fighters(it, from).includes(role) && !o.free) return false;
  const far = zoneOf(it, from) !== l.zone;
  if (far && !o.free) { const a = X.far?.arrive || { day: sb.day + 1, per: sb.per }, at = a.day * nP(it) + a.per;
    sb.transit[role] = { to: id, at: Math.max(at, nowAbs(it) + 1) }; sb.ap[role] = 0; sb.done[role] = true;
    feed(it, { k: 'go', who: role, text: `${short2(role)} 动身前往${l.name}。`, to: here(it, from) }); return true; }
  if (!o.free) { const c = travelCost(it, from, id); sb.ap[role] = Math.max(0, (sb.ap[role] || 0) - c.ap); sb.sta[role] = Math.max(0, (sb.sta[role] ?? 0) - c.sta); }
  const was = here(it, from).filter(r => r !== role);
  if (was.length) feed(it, { k: 'go', who: role, text: `${short2(role)} 去了${l.name}。`, to: was, loc: from });
  sb.pos[role] = id; for (const [d, c] of Object.entries(sb.carry)) if (c === role) sb.pos[d] = id;
  arrive(it, role, id); return true; }

/* ---------- 能做的事 ---------- */
function actsFor(it, role) { const sb = sbP(it), X = sbX(it), loc = sb.pos[role], l = locOf(it, loc), out = []; if (!l || sb.transit[role] || sb.out[role] || sb.dead[role] || hpOf(it, role) <= 0) return out;
  const ap = sb.ap[role] || 0, sta = sb.sta[role] ?? 0, busy = sb.q[role]?.length;
  const add = (a, key, group, dflt) => { const once = a.once || 'me', used = once === 'team' ? sb.used[key] : sb.used[key + '@' + role]; if (used && once) return;
    const okIf = !a.if || sbOk(it, a.if, role, { loc }); if (!okIf && a.hide) return; const cost = a.cost ?? dflt, need = a.stamina || 0, tied = l.bound && sb.pf[role]?.[l.bound.pflag] && key !== `${loc}:${l.bound.act}`;
    const off = tied ? l.bound.why : !okIf ? (a.why || '现在还不行') : cost > ap ? '这个时段的行动次数用完了' : need > sta ? `太累了（体力 ${sta}，要 ${need}）` : busy ? '先把手上的检定掷完' : '';
    const c = a.check; out.push({ key, label: a.label, group, cost, sta: need, off, sub: c ? `${sbName(c)}${c.stat ? '' : ' · ' + sbBase(it, role, c)}` : '' }); };
  if (l.find && !sb.flags['找到:' + loc]) { add({ label: l.find.label, check: l.find.check, once: 'team' }, `${loc}:find`, null, 1); return out; }
  for (const a of l.acts || []) add(a, `${loc}:${a.id}`, null, 1);
  const h = here(it, loc);
  if (h.length > 1) { const mine = new Set((sb.know[role] || []).map(x => x.id)), diff = h.some(r => (sb.know[r] || []).some(x => !mine.has(x.id))) || h.some(r => r !== role && [...mine].some(id => !knows(it, r, id)));
    if (diff) out.push({ key: '@swap', label: '和在场的人交换线索', group: null, cost: 0, sub: '各自知道的线索互相说一遍', off: '' }); }
  for (const r2 of h) { const mx = maxOf(it, r2, 'hp'); if (hpOf(it, r2) >= mx) continue; const done = sb.aidT[r2] === nowAbs(it), med = sbBase(it, role, { skill: '医学' }) > sbBase(it, role, { skill: '急救' });
    out.push({ key: `@aid:${r2}`, label: r2 === role ? '给自己包扎伤口' : `给${short2(r2)}包扎伤口（${hpOf(it, r2)}/${mx}）${sb.dying[r2] ? '——他在流血！' : ''}`, group: null, cost: 1, sub: `${med ? '医学' : '急救'}检定 · ${sbBase(it, role, { skill: med ? '医学' : '急救' })}`,
      off: done ? '这个时段已经包扎过了' : ap < 1 ? '这个时段的行动次数用完了' : busy ? '先把手上的检定掷完' : '' }); }
  for (const d of Object.keys(sb.dead)) { if (sb.out[d] || sb.pos[d] !== loc) continue;
    if (sb.carry[d] !== role) out.push({ key: `@carry:${d}`, label: `背起${short2(d)}的遗体`, group: null, cost: 0, sub: '走到哪儿背到哪儿', off: '' });
    if (l.water) out.push({ key: `@revive:${d}`, label: `把${short2(d)}浸进黑色的溪水里`, group: null, cost: 1, sub: '母亲的馈赠：人会回来，但会变', off: ap < 1 ? '这个时段的行动次数用完了' : '' }); }
  if (sta < staMax(it, role)) out.push({ key: '@rest', label: '歇一会儿', group: null, cost: 1, sub: `体力 +${X.stamina?.rest || 2}`, off: ap < 1 ? '这个时段的行动次数用完了' : '' });
  for (const nid of l.npcs || []) { const n = X.npcs[nid]; if (!n || (n.when && !sbOk(it, n.when, role, { loc }))) continue; for (const t of n.topics) add(t, `npc:${nid}:${t.id}`, n.name, 0); }
  if (l.bound && sb.pf[role]?.[l.bound.pflag]) for (const x of out) if (x.key !== `${loc}:${l.bound.act}`) x.off = l.bound.why;
  return out; }
function findAct(it, key) { const X = sbX(it), [a, b, c] = key.split(':');
  if (a === 'npc') { const t = X.npcs[b]?.topics.find(x => x.id === c); return t && { a: t, npc: b }; }
  const l = X.locs[a]; if (!l) return null; if (b === 'find') return { a: { label: l.find.label, check: l.find.check, once: 'team', find: a } };
  const t = (l.acts || []).find(x => x.id === b); return t && { a: t }; }
function goFor(it, role) { const sb = sbP(it), X = sbX(it), loc = sb.pos[role], z = zoneOf(it, loc), ap = sb.ap[role] || 0, sta = sb.sta[role] ?? 0, out = [];
  if (sb.transit[role] || sb.out[role] || sb.dead[role] || hpOf(it, role) <= 0) return out;
  const lb = locOf(it, loc)?.bound; if (lb && sb.pf[role]?.[lb.pflag]) return out;
  for (const [id, l] of Object.entries(X.locs)) { if (id === loc || !visible(it, id)) continue;
    if (l.zone === z) { const okGo = !l.go || sbOk(it, l.go, role), c = travelCost(it, loc, id);
      out.push({ id, name: l.name, area: l.area, cost: c.ap, sta: c.sta, how: c.how, tier: TIER[c.tier], alert: !!sb.raids[id] || !!sb.fights[id],
        off: !okGo ? (l.why || '还去不了') : ap < c.ap ? '这个时段的行动次数不够' : sta < c.sta ? `太累了，走不动（体力 ${sta}，要 ${c.sta}）` : '' }); }
    else if (X.far && id === X.far.to && z !== 'valley') out.push({ id, name: X.far.label || l.name, area: '路上要走一天', cost: 'all', far: true, off: '' }); }
  if (z === 'valley' && loc === X.far?.to) out.push({ id: '@leave', name: '开车离开黑水溪', area: hasCar(it) ? '这场调查就此结束' : '车被砸了，只能走出去', cost: 'all', far: true, off: '' });
  return out; }
function sleepFor(it, role) { const sb = sbP(it), l = locOf(it, sb.pos[role]); if (!isNight(it) || sb.done[role] || sb.transit[role] || sb.out[role] || sb.dead[role]) return [];
  const list = (l?.sleep || []).filter(s => !s.if || sbOk(it, s.if, role)).map(s => ({ id: s.id, label: s.label }));
  return list.length ? list : [{ id: 'car', label: hasCar(it) ? '在车里将就一夜' : '找个避风的地方将就一夜' }]; }
const fighters = (it, loc) => { const F = sbP(it).fights[loc]; if (!F) return []; return here(it, loc).filter(r => !F.fled[r] && !F.esc[r]); };
const myFight = (it, role) => { const sb = sbP(it), loc = sb.pos[role], F = sb.fights[loc]; return F && fighters(it, loc).includes(role) ? F : null; };

/* ---------- 玩家的行动 ---------- */
function sbAct(m) { const it = S.cur; if (!it || !sbOn(it) || !sbP(it)) return; const sb = sbP(it), role = m.role, a = m.a || {};
  if (!sbRoles(it).includes(role) || sb.over) return;
  if (a.k === 'swap') return swapRole(it, role, String(a.role || ''), m.pid);
  if (sb.dead[role]) return;
  if (a.k === 'do') doAct(it, role, String(a.key || ''));
  else if (a.k === 'go') { if (a.id === '@leave') { if (!goFor(it, role).some(x => x.id === '@leave')) return; sb.out[role] = true; sb.left[role] = true; feed(it, { k: 'go', who: role, text: `${short2(role)} 离开了黑水溪。`, to: active(it).concat(role) }); hostLog(it, `${role} 离开了山谷`); after(it); return; }
    const g = goFor(it, role).find(x => x.id === a.id); if (!g || g.off) return; moveTo(it, role, a.id); after(it); }
  else if (a.k === 'roll') doRoll(it, role, ['push', 'luck', 'accept'].includes(a.how) ? a.how : '');
  else if (a.k === 'sleep') { const s = sleepFor(it, role).find(x => x.id === a.id); if (!s) return; sb.sleep[role] = { loc: sb.pos[role], id: s.id }; sb.done[role] = true;
    feed(it, { k: 'res', who: role, text: `${short2(role)}：${s.label}。`, to: here(it, sb.pos[role]) }); after(it); }
  else if (a.k === 'end') { if (isNight(it)) return; sb.done[role] = true; after(it); }
  else if (a.k === 'resume') { if (sb.ap[role] > 0 && !isNight(it)) { delete sb.done[role]; after(it); } }
  else if (a.k === 'task') { const t = sb.tasks.find(x => x.id === a.id); if (t && t.to.includes(role)) { t.done = !t.done; after(it); } }
  else if (a.k === 'fight') fightPick(it, role, a.c || {}); }
function doAct(it, role, key) { const sb = sbP(it); if (myFight(it, role)) return;
  const av = actsFor(it, role).find(x => x.key === key); if (!av || av.off) return; const loc = sb.pos[role], h = here(it, loc);
  if (key === '@swap') { swapClues(it, role); return after(it); }
  if (key === '@rest') { sb.ap[role] = Math.max(0, sb.ap[role] - 1); sb.sta[role] = Math.min(staMax(it, role), (sb.sta[role] || 0) + (sbX(it).stamina?.rest || 2)); feed(it, { k: 'res', who: role, text: `${short2(role)} 找了个地方坐下歇了歇。`, to: h }); return after(it); }
  if (key.startsWith('@carry:')) { const d = key.slice(7); sb.carry[d] = role; feed(it, { k: 'res', who: role, text: `${short2(role)} 把${short2(d)}的遗体背在了背上。`, to: h }); return after(it); }
  if (key.startsWith('@revive:')) { const d = key.slice(8); sb.ap[role] = Math.max(0, sb.ap[role] - 1); applyOut(it, role, { revive: d }, { loc }); return after(it); }
  if (key.startsWith('@aid:')) { const r2 = key.slice(5), med = /医学/.test(av.sub);
    sb.ap[role] = Math.max(0, (sb.ap[role] || 0) - 1); sb.aidT[r2] = nowAbs(it); feed(it, { k: 'do', who: role, text: av.label, to: h });
    enqueue(it, role, { check: { skill: med ? '医学' : '急救', title: med ? '医学检定' : '急救检定' }, pass: { heal: { who: r2, amt: med ? '1d3' : 1 } }, fail: { text: '伤口还在渗血，没包扎好。' }, why: av.label }); return after(it); }
  const f = findAct(it, key); if (!f) return; const a = f.a;
  sb.ap[role] = Math.max(0, (sb.ap[role] || 0) - (av.cost || 0)); if (a.stamina) sb.sta[role] = Math.max(0, (sb.sta[role] || 0) - a.stamina); delete sb.done[role];
  const once = a.once || 'me'; if (once === 'team') sb.used[key] = 1; else sb.used[key + '@' + role] = 1; sb.acted[loc] = 1;
  feed(it, { k: 'do', who: role, text: (f.npc ? `${sbX(it).npcs[f.npc].name}：` : '') + a.label, to: h });
  if (a.note) hostLog(it, `【${a.label}】${a.note}`);
  if (a.find) { enqueue(it, role, { check: a.check, pass: { flag: '找到:' + a.find, text: '在杂草深处，你们找到了它。', arriveAll: a.find }, fail: { text: locOf(it, a.find).find.fail } }); return after(it); }
  if (a.check) enqueue(it, role, { check: a.check, pass: a.pass, fail: a.fail, why: a.label });
  else applyOut(it, role, a.outBy ? { outBy: a.outBy } : a.out || {}, { loc, label: a.label });
  after(it); }

/* ---------- 死亡、复活、换角色 ---------- */
function revive(it, d, by) { const sb = sbP(it), R = sbX(it).revive || {}; if (!sb.dead[d]) return; delete sb.dead[d]; delete sb.carry[d]; delete sb.dying[d];
  stOf(it, d).hp = 0; const who = short2(d), text = (R.text || '{who}睁开了眼睛。').replaceAll('{who}', who);
  feed(it, { k: 'event', title: '母亲的馈赠', text, to: here(it, sb.pos[d]).concat(d) }); sbD(it, d, R.d || { hp: 1 }, '复活'); giftUp(it, d, '复活', R.gift || 2); if (R.san) enqueueSan(it, d, R.san, '复活');
  sb.ap[d] = 0; sb.done[d] = true; if (R.note) hostLog(it, R.note); hostLog(it, `${by ? short2(by) + ' 用溪水让 ' : ''}${d} 活了过来`); }
const freeRoles = it => { const sb = sbP(it), seated = Object.keys(S.seats || {}), line = sbX(it).start.find(x => x.line === sb.line)?.roles || [];
  return it.flow.roles.map(r => r.name).filter(n => !seated.includes(n) && !sb.dead[n] && !sb.pos[n]).sort((a, b) => line.includes(b) - line.includes(a)); };
async function swapRole(it, old, nw, pid) { const sb = sbP(it); if (!sb.dead[old] || !freeRoles(it).includes(nw) || !pid) return;
  const p = playOf(it); if (p.roleSet && !p.roleSet.includes(nw)) p.roleSet.push(nw); syncTable(it);
  try { await post('/api/seat', { host: true, assign: { id: pid, role: nw } }); } catch { toast('换角色失败'); return; }
  S.seats = { ...(S.seats || {}), [nw]: pname(it, old) || '玩家' }; delete S.seats[old]; sb.out[old] = true; sb.swapped[old] = nw;
  const at = sbX(it).far?.to || sb.pos[old]; sb.pos[nw] = at; sb.ap[nw] = sbX(it).ap; sb.sta[nw] = staMax(it, nw); sb.visitT[nw] = Date.now();
  for (const x of sb.know[old] || []) learn(it, nw, x.id, x.by);
  feed(it, { k: 'say', title: '新的调查员', text: `${nw} 赶到了黑水溪。${short2(old)}留下的笔记，现在在你手上。`, to: [nw] }); arrive(it, nw, at);
  hostLog(it, `${pname(it, old) || '玩家'} 换成了 ${nw}`); syncTable(it); after(it); }

/* ---------- 事件 ---------- */
function fireEvent(it, id, loc, force) { const sb = sbP(it), ev = sbX(it).events[id]; if (!ev) return; sb.fired[id] = (sb.fired[id] || 0) + 1;
  const at = loc || ev.at || ev.raid?.loc, to = (ev.to === 'all' || !at ? active(it) : here(it, at)).filter(r => !ev.who || sbOk(it, ev.who, r)), r0 = here(it, at)[0] || to[0] || '';
  if (to.length) feed(it, { k: 'event', title: ev.title, text: ev.text, loc: at, to });
  for (const r of to) { const b = (ev.textBy || []).find(x => !x.if || sbOk(it, x.if, r)); if (b) feed(it, { k: 'res', who: r, text: b.text, to: [r] }); }
  if (ev.note) hostLog(it, `【${ev.title}】${ev.note}`);
  if (ev.raid) { const R = ev.raid; sb.raids[R.loc] = { id, fight: R.fight, until: nowAbs(it) + (R.wait || 1), title: ev.title, fail: R.fail || {} };
    hostLog(it, `${ev.title}：${locOf(it, R.loc)?.name}，${absTxt(it, nowAbs(it) + (R.wait || 1))}前没人去就会出事`);
    if (here(it, R.loc).length) startFight(it, R.fight, R.loc); }
  if (ev.out) { const oc = { ...ev.out }, fid = oc.fight; delete oc.fight; applyOut(it, r0, oc, { loc: at, label: ev.title }); if (fid && at) startFight(it, fid, at); }
  if (force) hostLog(it, `主持人触发：${ev.title}`); }
function checkEvents(it) { const sb = sbP(it), X = sbX(it); let n = 0;
  for (const [id, ev] of Object.entries(X.events)) { if (ev.night || ev.manual || (ev.once && sb.fired[id])) continue;
    if (ev.at && !here(it, ev.at).length) continue; const r0 = ev.at ? here(it, ev.at)[0] : '';
    if (!sbOk(it, ev.when, r0, { loc: ev.at })) { delete sb.evT[id]; continue; }
    if (ev.delay) { if (sb.evT[id] == null) { sb.evT[id] = nowAbs(it); continue; } if (nowAbs(it) - sb.evT[id] < ev.delay) continue; }
    if (ev.at && sb.fights[ev.at] && ev.out?.fight) continue;
    fireEvent(it, id); if (++n > 5) break; } }
function checkRaids(it) { const sb = sbP(it);
  for (const [loc, R] of Object.entries(sb.raids)) { if (sb.fights[loc] || nowAbs(it) < R.until) continue; delete sb.raids[loc];
    feed(it, { k: 'event', title: R.title, text: R.fail.text || '太迟了。', to: active(it) }); applyOut(it, '', { ...R.fail, text: null }, { loc }); hostLog(it, `${R.title}：没人赶到`); } }
function night(it) { const sb = sbP(it), X = sbX(it), roles = active(it).filter(r => !sb.transit[r]);
  const spot = r => sb.sleep[r] || { loc: sb.pos[r], id: 'car' };
  for (const [id, ev] of Object.entries(X.events)) { if (!ev.night || (ev.once && sb.fired[id]) || (ev.after && !sb.fired[ev.after])) continue;
    if (ev.night === '*') { const who = roles.filter(r => sbOk(it, ev.who, r)); if (!who.length) continue; sb.fired[id] = (sb.fired[id] || 0) + 1;
      for (const r of who) feed(it, { k: 'event', title: ev.title, text: ev.text, to: [r] }); continue; }
    const at = roles.filter(r => spot(r).loc === ev.night && (!ev.spot || spot(r).id === ev.spot)); if (!at.length) continue;
    sb.fired[id] = (sb.fired[id] || 0) + 1; feed(it, { k: 'event', title: ev.title, text: ev.text, loc: ev.night, to: at });
    for (const r of at) { const b = (ev.textBy || []).find(x => !x.if || sbOk(it, x.if, r)); if (b) feed(it, { k: 'res', who: r, text: b.text, to: [r] }); }
    if (ev.barn) for (const r of at.filter(r => /barn/.test(spot(r).id))) { feed(it, { k: 'res', who: r, text: ev.barn.text, to: [r] }); enqueueSan(it, r, ev.barn.san, ev.title); }
    if (ev.note) hostLog(it, `【${ev.title}】${ev.note}`);
    for (const r of at) sb.pos[r] = ev.night;
    if (ev.out) { const oc = { ...ev.out }, fid = oc.fight; delete oc.fight; applyOut(it, at[0], oc, { loc: ev.night, label: ev.title }); if (fid) startFight(it, fid, ev.night); } }
  sb.sleep = {}; }

/* ---------- 时间 ---------- */
const waitingFor = it => { const sb = sbP(it); return active(it).filter(r => (!sb.transit[r] && hpOf(it, r) > 0 && !sb.done[r] && (isNight(it) || (sb.ap[r] || 0) > 0)) || sb.q[r]?.length); };
function snap(it) { const sb = sbP(it), p = playOf(it); const s = JSON.parse(JSON.stringify({ ...sb, snaps: undefined, feed: undefined })); s.feedN = sb.n;
  sb.snaps.push({ t: Date.now(), label: `${chOf(sb.day)} · ${perName(it)}`, sb: s, stats: JSON.parse(JSON.stringify(p.stats)), items: JSON.parse(JSON.stringify(p.items)) }); if (sb.snaps.length > 30) sb.snaps.shift(); }
function advance(it) { const sb = sbP(it), X = sbX(it); if (Object.keys(sb.fights).length) { toast('先打完这场仗'); return; } snap(it);
  for (const r of Object.keys(sb.dying)) if (hpOf(it, r) <= 0 && !sb.dead[r]) die(it, r, '没等到有人来包扎，血流干了');
  if (isNight(it)) { if (!sb.nightDone) { night(it); if (Object.keys(sb.fights).length) { sb.nightDone = true; after(it); toast('夜里出事了'); return; } }
    sb.nightDone = false; sb.day++; sb.per = 0;
    for (const r of active(it)) { sb.sta[r] = staMax(it, r); const h0 = hpOf(it, r); if (h0 > 0 && h0 < maxOf(it, r, 'hp')) { sbD(it, r, { hp: 1 }, '睡了一夜'); feed(it, { k: 'stat', who: r, text: '睡了一夜，伤口好了一点：生命值 +1；体力恢复了。', to: [r] }); } } }
  else sb.per++;
  for (const r of active(it)) { sb.ap[r] = X.ap; delete sb.done[r]; }
  const tr = active(it).filter(r => sb.transit[r]);
  if (tr.length && tr.length === active(it).length) { const at = Math.min(...tr.map(r => sb.transit[r].at)); sb.day = Math.floor(at / nP(it)); sb.per = at % nP(it); }
  for (const r of active(it).filter(r => sb.transit[r] && sb.transit[r].at <= nowAbs(it))) { const to = sb.transit[r].to; delete sb.transit[r]; sb.pos[r] = to; sb.sta[r] = staMax(it, r); }
  for (const r of active(it).filter(r => !sb.transit[r])) { feed(it, { k: 'time', title: `${chOf(sb.day)} · ${perName(it)}`, to: [r] });
    if (sb.per === 0 && !tr.includes(r)) { const l = locOf(it, sb.pos[r]); if (l) feed(it, { k: 'say', loc: sb.pos[r], title: l.name, text: l.back || l.enter, to: [r] }); sb.visitT[r] = Date.now(); } }
  for (const r of tr.filter(r => !sb.transit[r])) arrive(it, r, sb.pos[r]);
  checkRaids(it); after(it); toast(`${chOf(sb.day)} · ${perName(it)}`); }

/* ---------- 战斗：按回合自动算 ---------- */
const weaponsOf = (it, role) => { const r = roleObj(it, role), X = sbX(it), inv = playOf(it).items[role] || [], ws = [...(r?.fight?.weapons || [])];
  for (const n of inv) { const w = X.itemWeapons?.[n]; if (w && !ws.some(x => x.name === w.name)) ws.push(w); } ws.push(X.weapons || { name: '拳脚', skill: '格斗（斗殴）', dmg: '1d3+db' }); return ws; };
function startFight(it, id, loc) { const sb = sbP(it), D = sbX(it).fights[id]; if (!D || !loc) return; if (sb.fights[loc]) { hostLog(it, `「${D.title}」没开打：${locOf(it, loc)?.name}已经在打了`); return; }
  const skip = new Set(Object.entries(D.skipIf || {}).filter(([f]) => sb.flags[f] != null).flatMap(([, ns]) => ns));
  const defs = [...(D.foes || [])]; if (D.henry && sbOk(it, D.henry.if)) defs.push(D.henry.foe);
  const foes = defs.filter(x => !skip.has(x.name)).map(x => { const j = x.join ? (typeof x.join === 'number' ? x.join : 1 + rollDice(x.join).total) : 0; return { ...x, key: rid(), max: x.hp, in: !j, at: j, stun: 0 }; });
  const F = sb.fights[loc] = { id, loc, round: 1, foes, pick: {}, grab: {}, fled: {}, esc: {}, aided: {}, stage: {}, seen: {}, log: [], chase: !!D.chase };
  const fs = fighters(it, loc); feed(it, { k: 'fight', title: D.title, text: D.text || '战斗开始了！', loc, to: fs });
  if (D.note) hostLog(it, `【${D.title}】${D.note}`);
  if (D.san) fs.forEach(r => enqueueSan(it, r, D.san, D.title)); for (const f of foes.filter(x => x.in && x.san)) fs.forEach(r => { F.seen[r + f.name] = 1; enqueueSan(it, r, f.san, f.name); });
  if (D.chase) fs.forEach(r => { F.stage[r] = 0; });
  hostLog(it, `战斗开始：${D.title}（${locOf(it, loc)?.name}）`); }
function fightPick(it, role, c) { const sb = sbP(it), F = myFight(it, role); if (!F || sb.q[role]?.length) return;
  if (c.t === 'wait') { delete F.pick[role]; return after(it); } if (hpOf(it, role) <= 0) return; F.pick[role] = c; after(it); }
function roundReady(it, loc) { const sb = sbP(it), F = sb.fights[loc]; if (!F) return false; const fs = fighters(it, loc).filter(r => hpOf(it, r) > 0); return fs.length > 0 && fs.every(r => F.pick[r] && !sb.q[r]?.length); }
const pickFoe = (F, key) => F.foes.find(f => f.key === key && f.in && f.hp > 0) || F.foes.find(f => f.in && f.hp > 0);
function resolveRound(it, loc) { const sb = sbP(it), F = sb.fights[loc]; if (!F) return; const X = sbX(it), D = X.fights[F.id], fs0 = fighters(it, loc), lines = [], say = (t, r) => lines.push({ t, r });
  if (F.chase) return chaseRound(it, loc);
  const order = [...fs0.filter(r => hpOf(it, r) > 0).map(r => ({ r, dex: +roleObj(it, r)?.fight?.dex || 50 })), ...F.foes.filter(f => f.in && f.hp > 0).map(f => ({ f, dex: f.dex || 50 }))].sort((a, b) => b.dex - a.dex || (a.r ? -1 : 1));
  const dodgeOf = r => sbBase(it, r, { skill: '闪避' });
  for (const o of order) { if (!sb.fights[loc]) return;
    if (o.r) { const r = o.r, c = F.pick[r] || { t: 'dodge' }; if (hpOf(it, r) <= 0 || F.fled[r]) continue;
      if (c.t === 'atk') { const ws = weaponsOf(it, r), w = ws[+c.w] || ws[ws.length - 1], tg = pickFoe(F, c.foe); if (!tg) continue;
        const base = sbBase(it, r, { skill: w.skill }), roll = d100(), g = gradeOf(roll, base);
        if (!passOf(g, '常规')) { say(`${short2(r)} 用${w.name}攻击${tg.name}：${roll}/${base}，没打中。`, r); continue; }
        if (!w.gun && tg.dodge && !tg.still) { const dr = d100(), dg = gradeOf(dr, tg.dodge); if (passOf(dg, '常规') && gIdx(dg) >= gIdx(g)) { say(`${short2(r)} 用${w.name}攻击${tg.name}：${roll}/${base} ${g}——被躲开了（${dr}/${tg.dodge}）。`, r); continue; } }
        const db = roleObj(it, r)?.fight?.db || '', dm = rollDice(w.dmg, db); let dmg = gIdx(g) >= gIdx('极难成功') ? dm.max + (w.gun || /刀/.test(w.name) ? rollDice(w.dmg, db).total : 0) : dm.total;
        if (tg.gunMin && w.gun) dmg = dm.min; dmg = Math.max(0, dmg - (+tg.armor || 0)); tg.hp = Math.max(0, tg.hp - dmg);
        say(`${short2(r)} 用${w.name}攻击${tg.name}：${roll}/${base} ${g}，${dmg} 点伤害${tg.gunMin && w.gun ? '（枪对它几乎没用）' : ''}${tg.hp <= 0 ? `——${tg.name}倒下了！` : `（还剩 ${tg.hp}）`}`, r);
        if (tg.hp <= 0 && D.kills?.[tg.name]) applyOut(it, r, { flag: D.kills[tg.name] }, { loc }); }
      else if (c.t === 'flee') { if (F.grab[r]) { say(`${short2(r)} 想逃，可是被缠住了！`, r); continue; } F.fled[r] = true; say(`${short2(r)} 逃离了战斗。`, r); }
      else if (c.t === 'aid') { const tr = c.who && fs0.includes(c.who) ? c.who : r; if (F.aided[tr]) { say(`${short2(tr)} 这场已经包扎过了。`, r); continue; } const base = Math.max(sbBase(it, r, { skill: '急救' }), sbBase(it, r, { skill: '医学' })), roll = d100();
        if (roll <= base) { F.aided[tr] = 1; const was = hpOf(it, tr); sbD(it, tr, { hp: was <= 0 ? 1 - was : 1 }, '急救'); say(`${short2(r)} 给${tr === r ? '自己' : short2(tr)}急救：${roll}/${base} 成功，生命值 ${was}→${hpOf(it, tr)}。`, r); }
        else say(`${short2(r)} 给${tr === r ? '自己' : short2(tr)}急救：${roll}/${base}，手忙脚乱没包扎好。`, r); }
      else if (c.t === 'free') { const fo = F.foes.find(f => f.key === F.grab[r]); if (!fo) { delete F.grab[r]; continue; } const base = sbBase(it, r, { skill: '力量' }), roll = d100(), g = gradeOf(roll, base), fr = d100(), fg = gradeOf(fr, fo.str || 50);
        if (passOf(g, '常规') && gIdx(g) > gIdx(fg)) { delete F.grab[r]; say(`${short2(r)} 挣脱了${fo.name}：${roll}/${base} ${g}（对方 ${fg}）。`, r); } else say(`${short2(r)} 拼命挣扎，没挣开${fo.name}：${roll}/${base} ${g}（对方 ${fg}）。`, r); }
      else if (c.t === 'talk') { const tg = F.foes.find(f => f.key === c.foe && f.in && f.hp > 0 && f.talk); if (!tg) continue; const t = tg.talk, base = sbBase(it, r, { skill: t.skill }), lv = t.level || '常规', roll = d100(), g = gradeOf(roll, base);
        if (passOf(g, lv)) { tg.in = false; tg.left = true; say(`${short2(r)} 冲${tg.name}喊话：${roll}/${Math.floor(base / (LV[lv] || 1))} ${g}——${tg.name}停手了，退了出去！`, r); } else say(`${short2(r)} 冲${tg.name}喊话：${roll}/${Math.floor(base / (LV[lv] || 1))}，对方根本不听。`, r); }
      else if (c.t === 'x') { const x = (D.extra || []).find(e => e.id === c.id); if (!x || (x.if && !sbOk(it, x.if, r))) continue; let oc = x.out || {};
        if (x.check) { const base = sbBase(it, r, x.check), lv = x.check.level || '常规', roll = d100(), g = gradeOf(roll, base), ok = passOf(g, lv); say(`${short2(r)}：${x.label}——${sbName(x.check)} ${roll}/${Math.floor(base / (LV[lv] || 1))} ${ok ? g : '失败'}`, r); oc = ok ? x.pass || {} : x.fail || {}; }
        else say(`${short2(r)}：${x.label}`, r);
        if (oc.stun) { const fo = F.foes.find(f => f.name === oc.stun.foe && f.hp > 0); if (fo) fo.stun = oc.stun.rounds || 1; }
        if (oc.text) say(oc.text, r);
        applyOut(it, r, { ...oc, text: null, stun: null, chase: null, fight: null, end: null }, { loc, label: x.label });
        if (oc.chase) { endFight(it, loc, 'stop', lines); startFight(it, oc.chase, loc); return; }
        if (oc.end) { endFight(it, loc, 'stop', lines); return; } }
      else say(`${short2(r)} 全神戒备，随时准备闪开或找掩护。`, r);
      continue; }
    const f = o.f; if (!f.in || f.hp <= 0) continue; if (f.stun > 0) { say(`${f.name}僵在那里，没有动。`); continue; }
    for (const a of f.atk || []) { const held = Object.entries(F.grab).find(([r, k]) => k === f.key && fs0.includes(r) && !F.fled[r] && hpOf(it, r) > 0);
      if (a.grab && held) { const r = held[0], gr = a.grab; if (gr.absorb) { giftUp(it, r, f.name, gr.absorb); say(`${f.name}裹着 ${short2(r)}：${gr.text || ''}——山谷共鸣 +${gr.absorb}。`, r); }
        else if (gr.drain) { const v = rollDice(gr.drain).total, k = gr.stat || '力量'; (sb.mods[r] ||= {})[k] = (sb.mods[r][k] || 0) - v; say(`${f.name}缠着 ${short2(r)}，吸走了 ${v} 点${k}。`, r); }
        else if (gr.dmg) { const ls = sbD(it, r, { hp: -gr.dmg }, f.name); say(`${f.name}裹着 ${short2(r)}，${gr.text || ''}：生命值 -${gr.dmg}${ls.some(x => x.includes('倒下')) ? '，倒下了！' : ''}`, r); }
        continue; }
      const ts = fs0.filter(r => !F.fled[r] && hpOf(it, r) > 0); if (!ts.length) break; const r = ts[Math.floor(rnd() * ts.length)];
      const cover = a.gun && F.pick[r]?.t === 'dodge', roll = d100(cover ? -1 : 0), g = gradeOf(roll, a.skill);
      if (!passOf(g, '常规')) { say(`${f.name}的${a.name}${a.gun ? '朝 ' + short2(r) + ' 开火' : '扑向 ' + short2(r)}——落空了（${roll}/${a.skill}${cover ? '，躲在掩体后面' : ''}）。`, r); continue; }
      if (!a.gun) { const bp = F.pick[r]?.t === 'dodge' ? 1 : 0, base = dodgeOf(r), dr = d100(bp), dg = gradeOf(dr, base);
        if (passOf(dg, '常规') && gIdx(dg) >= gIdx(g)) { say(`${f.name}的${a.name}扑向 ${short2(r)}：闪开了（${dr}/${base} ${dg}）。`, r); continue; } }
      if (a.grab) { F.grab[r] = f.key; const gr = a.grab; let t = `${f.name}的${a.name}抓住了 ${short2(r)}！${gr.text || ''}`; if (gr.dmg) { sbD(it, r, { hp: -gr.dmg }, f.name); t += `（生命值 -${gr.dmg}）`; } say(t, r); continue; }
      const dm = rollDice(a.dmg || '1d3'), dmg = gIdx(g) >= gIdx('极难成功') ? dm.max : dm.total, ls = sbD(it, r, { hp: -dmg }, f.name);
      say(`${f.name}的${a.name}击中了 ${short2(r)}：${roll}/${a.skill} ${g}，${dmg} 点伤害${ls.some(x => x.includes('倒下')) ? '——' + short2(r) + ' 倒下了！' : ''}`, r); } }
  for (const t of D.timer || []) if (t.round === F.round && (!t.ifAlive || F.foes.some(f => f.name === t.ifAlive && f.hp > 0))) { say(t.text || ''); applyOut(it, fs0[0], { flag: t.flag }, { loc }); if (t.san) fs0.forEach(r => enqueueSan(it, r, t.san, D.title)); }
  for (const f of F.foes) { if (f.stun > 0) f.stun--; if (f.in && f.hp > 0 && f.regen) { const was = f.hp; f.hp = Math.min(f.max, f.hp + f.regen); if (f.hp > was) say(`${f.name}身上的伤口蠕动着合拢了（+${f.hp - was}）。`); } }
  for (const f of F.foes) if (!f.in && !f.left && f.at === F.round + 1) { f.in = true; say(`${f.name}来了！`); if (f.san) fighters(it, loc).forEach(r => { if (!F.seen[r + f.name]) { F.seen[r + f.name] = 1; enqueueSan(it, r, f.san, f.name); } }); }
  for (const [r, x] of Object.entries(sb.dying)) if (fs0.includes(r) && x.round != null && x.round < F.round && hpOf(it, r) <= 0) die(it, r, '倒在血泊里，没能等到急救');
  F.log.push({ round: F.round, lines }); feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines: lines.map(x => x.t), to: fs0, loc });
  for (const r of Object.keys(F.fled)) if (F.fled[r] && fs0.includes(r) && D.flee) { delete F.grab[r]; moveTo(it, r, D.flee, { free: true }); }
  const alive = F.foes.filter(f => f.hp > 0 && !f.left && (f.in || f.at > F.round)), up = fighters(it, loc).filter(r => hpOf(it, r) > 0);
  if (!alive.length) return endFight(it, loc, 'win');
  if (!up.length) return endFight(it, loc, fighters(it, loc).length ? 'lose' : 'fled');
  F.round++; F.pick = {}; }
function chaseRound(it, loc) { const sb = sbP(it), F = sb.fights[loc], D = sbX(it).fights[F.id], C = D.chase, rs = fighters(it, loc).filter(r => hpOf(it, r) > 0), lines = [];
  if (F.round > C.limit) { let boom = false; for (const r of rs) { const base = +stOf(it, r).luck || 0, roll = d100(); lines.push(`${short2(r)} 幸运检定：${roll}/${base} ${roll <= base ? '成功' : '失败'}`); if (roll > base) boom = true; }
    if (boom) { lines.push('炸药引爆了！'); for (const r of rs) { const st = F.stage[r] || 0, b = st >= C.stages.length - 1 ? C.boom.wall : C.boom.stuck; applyOut(it, r, b, { loc, label: '爆炸' });
        if (st >= C.stages.length - 1 && hpOf(it, r) > 0) moveTo(it, r, C.out, { free: true }); else die(it, r, '被埋在了山里'); }
      feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines, to: rs, loc }); return endFight(it, loc, 'chase'); } }
  for (const r of rs) { const s = F.stage[r] || 0, stg = C.stages[s], base = sbBase(it, r, { skill: stg.skill }), roll = d100();
    if (roll <= base) { F.stage[r] = s + 1; if (F.stage[r] >= C.stages.length) { F.esc[r] = true; lines.push(`${short2(r)} 冲过了${stg.label}（${stg.skill} ${roll}/${base}）——逃出了洞口！`); moveTo(it, r, C.out, { free: true }); } else lines.push(`${short2(r)} 冲过了${stg.label}（${stg.skill} ${roll}/${base}），前面是${C.stages[s + 1].label}。`); }
    else lines.push(`${short2(r)} 在${stg.label}：${stg.skill} ${roll}/${base}——${C.fail || '被拖住了'}`); }
  feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines, to: rs.concat(Object.keys(F.esc)), loc });
  if (!fighters(it, loc).length) return endFight(it, loc, 'chase'); F.round++; F.pick = {}; }
function endFight(it, loc, how, lines) { const sb = sbP(it), F = sb.fights[loc]; if (!F) return; const D = sbX(it).fights[F.id], fs = fighters(it, loc), all = [...new Set([...fs, ...Object.keys(F.fled), ...Object.keys(F.esc)])].filter(r => sbRoles(it).includes(r));
  if (lines?.length) { F.log.push({ round: F.round, lines }); feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines: lines.map(x => x.t || x), to: all, loc }); }
  delete sb.fights[loc];
  for (const f of F.foes) if (f.hp <= 0 && D.kills?.[f.name]) sb.flags[D.kills[f.name]] ??= nowAbs(it);
  if (how === 'win') { applyOut(it, fs[0] || all[0], D.win || {}, { loc, label: D.title }); if (sb.raids[loc]) delete sb.raids[loc]; }
  else if (how === 'lose') { feed(it, { k: 'event', title: '你们倒下了', text: '眼前一黑。接下来会发生什么，由主持人决定。', to: all }); hostLog(it, `「${D.title}」：所有人都倒下了，请主持人裁定（被俘、被救、或者有人死了）`); }
  else if (how === 'fled') feed(it, { k: 'res', text: '你们逃开了。', to: all });
  else if (how === 'chase') { feed(it, { k: 'event', title: '轰——', text: '身后传来一声闷雷般的巨响，整座山都在发抖。山里的心跳……停了。', to: all }); hostLog(it, '子宫被炸毁。让大家回山谷入口离开，就会进入结局'); }
  hostLog(it, `战斗结束：${D.title}（${{ win: '胜', lose: '败', fled: '逃', chase: '逃亡结束', stop: '中止' }[how] || how}）`); }

/* ---------- 主线 / 支线 ---------- */
function questsFor(it, role) { const sb = sbP(it), X = sbX(it), out = [];
  for (const q of X.quests || []) { if (q.line && q.line !== sb.line) continue; if (q.roles && role && !q.roles.includes(role)) continue; if (q.roles && !role && !q.roles.some(r => sbRoles(it).includes(r))) continue;
    if (q.show && !sbOk(it, q.show, null)) continue; const done = sbOk(it, q.done, null);
    out.push({ id: q.id, title: q.title + (q.roles && !role ? `（${q.roles.map(short2).join('、')}）` : ''), text: q.text, main: !!q.main, done, hints: done ? [] : q.hints.filter(h => !h.if || sbOk(it, h.if, role || null)).map(h => h.text).slice(0, 3) }); }
  const cur = out.find(q => q.main && !q.done); if (cur) cur.now = true;
  return out; }
const doomText = it => { const sb = sbP(it); if (sb.flags['炸毁子宫'] != null) return '山里的心跳：停了'; let t = ''; for (const x of sbX(it).doom || []) if (sb.day >= x.day) t = x.text; return t; };

/* ---------- 每次有动静：查事件、自动结算、同步 ---------- */
function after(it) { const sb = sbP(it);
  for (const [r, x] of Object.entries(sb.after)) if (!sb.q[r]?.length) { delete sb.after[r]; if (x.fight) startFight(it, x.fight, x.loc); }
  checkEvents(it);
  for (const loc of Object.keys(sb.fights)) if (roundReady(it, loc)) { clearTimeout(SBX.rt[loc]); SBX.rt[loc] = setTimeout(() => { if (sb.fights[loc] && roundReady(it, loc)) { resolveRound(it, loc); after(it); } }, 600); }
  if (sbRoles(it).length && sbRoles(it).every(r => sb.out[r] || sb.dead[r]) && !sb.over) { sb.flags['所有人都离开了'] ??= nowAbs(it); sb.endQ = true; }
  if (sb.endQ && !sb.over) { sb.endQ = false; endGame(it); return; }
  persistSoon(); sbSync(it); }

/* ---------- 结局 ---------- */
function endGame(it) { const sb = sbP(it), X = sbX(it), E = X.end || {}, f = it.flow; if (sb.over) return; sb.fights = {};
  const texts = (E.texts || []).filter(x => sbOk(it, x.if)).map(x => x.text), rw = (E.rewards || []).filter(x => sbOk(it, x.if));
  if (sb.flags['山谷沦陷'] != null) texts.unshift('子宫生下了它的长子。黑水溪——还有下游的镇子——一个接一个地，回到了母亲的怀抱。');
  const cards = {}; for (const r of sbRoles(it)) { const g = +stOf(it, r).gift || 0, tiers = f.endings?.byRole?.[r] || [];
    const t = sb.dead[r] ? { title: '长眠于黑水溪', text: `【${r}】你没能走出这座山谷。` } : tiers.find(x => (x.min == null || g >= x.min) && (x.max == null || g <= x.max)) || tiers[tiers.length - 1];
    const gain = []; if (!sb.dead[r] && hpOf(it, r) > 0 && !sb.pf[r]?.['走入了母亲的怀抱']) for (const x of rw) { const v = rollDice(x.san).total; sbD(it, r, { san: v }, x.label); gain.push(`${x.label}：理智 +${v}`); }
    cards[r] = { title: t?.title || '', text: t?.text || '', gain }; }
  sb.over = { texts, epilogue: E.epilogue || '', cards, t: Date.now() };
  feed(it, { k: 'end', title: '结局', text: [E.epilogue, ...texts].filter(Boolean).join('\n\n'), to: sbRoles(it) });
  hostLog(it, '进入结局'); persistSoon(); sbSync(it); }
const endWarn = it => { const sb = sbP(it), w = []; if (sb.flags['炸毁子宫'] == null && sb.flags['只炸塌了洞口'] == null) w.push('子宫还活着'); if (!sb.flags['见过子宫']) w.push('还没人进过山洞');
  return w.length ? `${w.join('、')}——现在结局是坏结局，确认？` : '确认进入结局'; };

/* ---------- 开局 ---------- */
async function sbAsset(it, key) { const sb = sbP(it); if (sb.assets[key]) return sb.assets[key]; const src = it.flow.assets?.[key]; if (!src) return '';
  if (!/^data:/.test(src)) return (sb.assets[key] = src);
  try { const b = await (await fetch(src)).blob(), url = await api.upload(new File([b], key + '.jpg', { type: b.type || 'image/jpeg' })); sb.assets[key] = url; persistSoon(); sbSync(it); return url; } catch { return ''; } }
const SB_KEYS = { pos: {}, ap: {}, sta: {}, done: {}, transit: {}, flags: {}, pf: {}, seen: {}, visitT: {}, used: {}, acted: {}, clues: [], know: {}, known: {}, feed: [], q: {}, after: {}, fights: {}, raids: {}, fired: {}, evT: {},
  sleep: {}, mods: {}, ft: {}, out: {}, left: {}, dead: {}, dying: {}, carry: {}, swapped: {}, tasks: [], giftT: {}, aidT: {}, assets: {}, snaps: [] };
function sbInit(it) { const p = playOf(it); if (p.sbx) return p.sbx; const X = sbX(it), f = it.flow, roles = sbRoles(it);
  const st = X.start.find(s => s.roles.some(r => roles.includes(r))) || X.start[0];
  const sb = p.sbx = { ...JSON.parse(JSON.stringify(SB_KEYS)), day: st.day, per: st.per, line: st.line || '', n: 0, over: null };
  for (const id of X.known || []) sb.known[id] = true; for (const [id, l] of Object.entries(X.locs)) if (l.known) sb.known[id] = true;
  const s0 = f.steps[0], say0 = (s0?.blocks || []).find(b => b.t === 'say'), vb = (s0?.blocks || []).findIndex(b => b.t === 'choice'), pick = vb >= 0 ? p.chosen[`${s0.id}#${vb}`] : null;
  if (say0) feed(it, { ch: '序幕', k: 'say', title: s0.title, text: say0.text, to: roles });
  if (pick != null) feed(it, { ch: '序幕', k: 'res', text: '你们选了：' + (s0.blocks[vb].options[pick]?.label || ''), to: roles });
  for (const r of roles) { sb.pos[r] = st.loc; sb.ap[r] = X.ap; sb.sta[r] = staMax(it, r); }
  feed(it, { k: 'time', title: `${chOf(sb.day)} · ${perName(it)}`, to: roles });
  const br = X.brief?.[sb.line]; if (br) feed(it, { k: 'event', title: br[0], text: br[1], to: roles });
  for (const r of roles) { arrive(it, r, st.loc); sb.visitT[r] = 0; }
  for (const k of Object.keys(it.flow.assets || {})) sbAsset(it, k);
  persistSoon(); return sb; }
function sbSeatNew(it) { const sb = sbP(it), X = sbX(it); for (const r of sbRoles(it)) if (!sb.pos[r]) { const cnt = {}; Object.values(sb.pos).forEach(l => { cnt[l] = (cnt[l] || 0) + 1; });
  const at = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || X.start[0].loc; sb.pos[r] = at; sb.ap[r] = X.ap; sb.sta[r] = staMax(it, r); arrive(it, r, at); } }

/* ---------- 给每个玩家算画面 ---------- */
const eOut = (it, e) => { const sb = sbP(it), o = { i: e.i, k: e.k, ch: e.ch, title: e.title || '', text: e.text || '', who: e.who || '', per: sbX(it).periods[e.per] || '', loc: e.loc ? locOf(it, e.loc)?.name || '' : '' };
  if (e.k === 'roll') Object.assign(o, { roll: e.roll, tgt: e.tgt, g: e.g, ok: e.ok, bp: e.bp || 0 });
  if (e.main) o.main = true; if (e.k === 'img') o.src = sb.assets[e.img] || ''; if (e.lines) o.lines = e.lines; return o; };
function mapFor(it, role) { const sb = sbP(it), X = sbX(it), loc = role ? sb.pos[role] : null, z = role ? zoneOf(it, loc) : SBX.hostZone || 'valley', gos = role ? goFor(it, role) : [];
  return { key: (role ? 'p:' : 'h:') + z, zone: z, zoneName: X.zones?.[z] || '', img: X.zoneMap?.[z] ? sb.assets[X.zoneMap[z]] || '' : '', aspect: X.zoneMap?.[z] ? 1.446 : 0.7,
    locs: Object.entries(X.locs).filter(([id, l]) => l.zone === z && visible(it, id)).map(([id, l]) => { const g = gos.find(x => x.id === id);
      return { id, name: l.name, x: l.x, y: l.y, here: id === loc, alert: !!sb.raids[id] || !!sb.fights[id], sub: sb.fights[id] ? '战斗中' : sb.raids[id] ? '出事了' : '',
        dim: role ? !(sb.seen[role] || []).includes(id) && id !== loc : false, area: l.area, go: g ? { cost: g.cost, sta: g.sta, how: g.how, tier: g.tier, off: g.off } : null,
        ppl: sbRoles(it).filter(o => sb.pos[o] === id && !sb.transit[o] && !sb.out[o]).map(o => ({ name: (sb.dead[o] ? '✝' : '') + short2(o), me: o === role })) }; }) }; }
function meOf(it, role) { const sb = sbP(it), X = sbX(it), f = it.flow, st = stOf(it, role), r = roleObj(it, role), help = X.skillHelp || {}, db = r?.fight?.db || '';
  const sk = Object.entries(r?.skills || {}).map(([k, v]) => ({ name: k, val: (+v || 0) + (+sb.mods[role]?.[k] || 0), help: help[k] || '' }));
  const core = ['力量', '体质', '体型', '敏捷', '外貌', '智力', '意志', '教育'];
  return { role, tag: r?.tag || '', intro: r?.intro || '', detail: r?.detail || '', hp: +st.hp || 0, hpMax: maxOf(it, role, 'hp'), san: +st.san || 0, sanMax: maxOf(it, role, 'san'), luck: +st.luck || 0, mp: +st.mp || 0, gift: +st.gift || 0,
    sta: sb.sta[role] ?? 0, staMax: staMax(it, role), ap: sb.ap[role] || 0, apMax: X.ap, done: !!sb.done[role], out: !!sb.out[role], dead: !!sb.dead[role], dying: !!sb.dying[role],
    statHelp: Object.fromEntries((f.stats || []).map(s => [s.key, s.desc || ''])),
    items: (playOf(it).items[role] || []).map(n => ({ name: n, desc: f.items?.[n]?.desc || f.glossary?.[n] || '' })),
    weapons: weaponsOf(it, role).map(w => ({ name: w.name, skill: w.skill, val: sbBase(it, role, { skill: w.skill }), dmg: diceWords(w.dmg, db), gun: !!w.gun })),
    core: sk.filter(x => core.includes(x.name)), skills: sk.filter(x => !core.includes(x.name)).sort((a, b) => b.val - a.val),
    transit: sb.transit[role] ? { to: locOf(it, sb.transit[role].to)?.name || '' } : null, mods: sb.mods[role] || {} }; }
function viewFor(it, role) { const sb = sbP(it), X = sbX(it), loc = sb.pos[role], l = locOf(it, loc) || {};
  const mine = sb.feed.filter(e => e.to.includes(role)), chNow = chOf(sb.day), t0 = Math.max(sb.visitT[role] || 0, (mine.filter(e => e.ch === chNow)[0] || {}).t || 0);
  const scene = mine.filter(e => e.t >= t0 && e.ch === chNow), hist = [];
  for (const e of mine) { let c = hist[hist.length - 1]; if (!c || c.ch !== e.ch) hist.push(c = { ch: e.ch, secs: [] });
    const sec = e.k === 'say' && e.title ? e.title : e.k === 'time' ? e.title : null; let s = c.secs[c.secs.length - 1];
    if (!s || (sec && sec !== s.title)) c.secs.push(s = { title: sec || (e.loc ? locOf(it, e.loc)?.name : '') || c.ch, items: [] }); s.items.push(eOut(it, e)); }
  const q = sb.q[role]?.[0], F = myFight(it, role), know = (sb.know[role] || []), gos = goFor(it, role);
  const v = { on: true, ch: chNow, per: perName(it), day: sb.day, night: isNight(it), doom: doomText(it),
    loc: { id: loc, name: l.name || '', area: l.area || '', zone: X.zones?.[l.zone] || '', water: !!l.water },
    me: meOf(it, role), scene: scene.map(e => eOut(it, e)), hist,
    acts: F ? [] : actsFor(it, role), go: F ? [] : gos, sleep: F ? [] : sleepFor(it, role),
    pend: q ? { id: q.id, title: sbName(q.check), why: q.why || '', tgt: Math.floor(sbBase(it, role, q.check) / (LV[q.check.level || '常规'] || 1)), base: sbBase(it, role, q.check),
      level: q.check.level || '常规', failed: !!q.failed, roll: q.roll || 0, push: !!q.canPush, luck: q.luckCost || 0, bp: (+q.check.bp || 0) + (q.check.bpIf && sbOk(it, q.check.bpIf, role) ? 1 : 0) } : null,
    clues: know.map(c => ({ title: X.clues[c.id]?.title || '', text: X.clues[c.id]?.text || '', by: c.by, ch: chOf(c.day), main: !!X.clues[c.id]?.main })).reverse(),
    mainN: [know.filter(c => X.clues[c.id]?.main).length, Object.values(X.clues).filter(c => c.main).length],
    quests: questsFor(it, role), tasks: sb.tasks.filter(t => t.to.includes(role)).map(t => ({ id: t.id, title: t.title, text: t.text, done: t.done })),
    map: mapFor(it, role), alerts: Object.entries(sb.raids).concat(Object.keys(sb.fights).filter(k => !sb.raids[k] && k !== loc).map(k => [k, { title: '那边打起来了', until: nowAbs(it) }]))
      .map(([id, R]) => ({ id, title: R.title, loc: locOf(it, id)?.name || '', fight: !!sb.fights[id], until: sb.raids[id] ? absTxt(it, R.until) : '', here: id === loc, go: gos.find(g => g.id === id) || null })),
    party: sbRoles(it).filter(o => o !== role).map(o => ({ role: o, name: pname(it, o), loc: sb.dead[o] ? '死了' : sb.transit[o] ? '在路上' : sb.out[o] ? '已离开' : locOf(it, sb.pos[o])?.name || '', with: sb.pos[o] === loc && !sb.transit[o], hp: hpOf(it, o) })),
    wait: waitingFor(it).filter(o => o !== role).map(short2), car: hasCar(it),
    swap: sb.dead[role] ? freeRoles(it).map(n => ({ name: n, tag: roleObj(it, n)?.tag || '', intro: roleObj(it, n)?.intro || '' })) : null,
    over: sb.over ? { texts: sb.over.texts, epilogue: sb.over.epilogue, card: sb.over.cards[role] || null } : null };
  if (F) { const D = X.fights[F.id]; v.fight = { title: D.title, round: F.round, chase: F.chase, foes: F.foes.filter(x => x.in || x.hp <= 0 || x.left).map(x => ({ key: x.key, name: x.name, hp: x.hp, max: x.max, dead: x.hp <= 0, left: !!x.left, talk: !!x.talk, gunMin: !!x.gunMin, stun: x.stun > 0 })),
    coming: F.foes.filter(x => !x.in && !x.left).length, picked: F.pick[role] || null, grabbed: !!F.grab[role], down: hpOf(it, role) <= 0,
    weapons: v.me.weapons.map((w, i) => ({ i, ...w })), allies: fighters(it, loc).map(o => ({ role: o, hp: hpOf(it, o), max: maxOf(it, o, 'hp'), picked: !!F.pick[o], dying: !!sb.dying[o] })),
    extra: (D.extra || []).filter(e => !e.if || sbOk(it, e.if, role)).map(e => ({ id: e.id, label: e.label })),
    stage: F.chase ? { at: F.stage[role] || 0, list: D.chase.stages.map(s => s.label), limit: D.chase.limit } : null,
    log: F.log.slice(-2).map(x => ({ round: x.round, lines: x.lines.map(y => y.t || y) })) }; }
  return v; }
function sbSync(it) { clearTimeout(SBX.t); SBX.t = setTimeout(() => { if (!sbOn(it) || !sbP(it) || S.cur !== it) return; sbSeatNew(it); const views = {}; for (const r of sbRoles(it)) views[r] = viewFor(it, r);
  post('/api/sbx', { views }).catch(() => {}); renderSbx(it); }, 120); }

/* ======================= 主持人面板 ======================= */
const H = (tag, cls, kids) => { const n = el(tag, cls); for (const k of arr(kids)) if (k != null && k !== false) n.append(k); return n; };
function sbxPane() { const p = el('section', 'pane sbx'); p.id = 'sbxpane'; p.append(el('div', 'sbx__body')); return p; }
function renderSbx(it) { const pane = $('#sbxpane'); if (!pane || !sbP(it)) return; const sb = sbP(it), X = sbX(it), body = pane.querySelector('.sbx__body'), keep = body.scrollTop;
  const ae = document.activeElement; if (body.contains(ae) && /TEXTAREA|INPUT|SELECT/.test(ae.tagName)) { clearTimeout(SBX.rr); SBX.rr = setTimeout(() => renderSbx(it), 1500); return; }
  const head = el('div', 'sbx__head'), ttl = H('div', 'sbx__when', [el('b', '', chOf(sb.day)), el('span', '', perName(it)), el('em', '', doomText(it))]);
  const wait = waitingFor(it), fighting = Object.keys(sb.fights).length, adv = btn('btn btn--primary sbx__adv', isNight(it) ? '天亮' : `推进到${X.periods[(sb.per + 1) % nP(it)]}`);
  if (fighting || sb.over) adv.disabled = true; else if (wait.length) cf(adv, `还有 ${wait.length} 人没行动完，确认推进`, () => advance(it)); else adv.addEventListener('click', () => advance(it));
  const undo = btn('ghost sbx__undo', '回到本时段开始'); if (sb.snaps.length) cf(undo, '确认撤回这个时段', () => undoSnap(it)); else undo.disabled = true;
  const endB = btn('ghost sbx__end', sb.over ? '已进入结局' : '进入结局'); if (sb.over) endB.disabled = true; else cf(endB, endWarn(it), () => endGame(it));
  head.append(ttl, el('span', 'sbx__wait', sb.over ? '结局' : fighting ? '有战斗在进行' : wait.length ? `等 ${wait.map(short2).join('、')}` : '所有人都行动完了'), adv, undo, endB);
  const kids = [head, upcoming(it), pubBox(it)];
  for (const loc of Object.keys(sb.fights)) kids.push(fightBox(it, loc));
  const groups = el('div', 'sbx__groups'), byLoc = {};
  for (const r of sbRoles(it)) { const k = sb.dead[r] ? '@dead' : sb.out[r] ? '@out' : sb.transit[r] ? '@road' : sb.pos[r]; (byLoc[k] ||= []).push(r); }
  for (const [loc, rs] of Object.entries(byLoc)) groups.append(groupCard(it, loc, rs));
  kids.push(groups, mapBox(it), questBox(it), clueBox(it), flagBox(it), logBox(it));
  body.replaceChildren(...kids.filter(Boolean)); body.scrollTop = keep; }
function upcoming(it) { const sb = sbP(it), X = sbX(it), list = [];
  const findTime = c => { if (!c) return null; if (c.time) return c.time[0] * nP(it) + c.time[1]; for (const k of ['all', 'any']) for (const x of c[k] || []) { const t = findTime(x); if (t != null) return t; } return null; };
  for (const [id, ev] of Object.entries(X.events)) { if (ev.night || ev.manual || sb.fired[id]) continue; const t = findTime(ev.when); if (t == null) continue; list.push({ at: t, text: ev.title + (ev.raid ? `（${locOf(it, ev.raid.loc)?.name}）` : '') + (sbOk(it, ev.when) || t > nowAbs(it) ? '' : '（条件不满足，不会发生）') }); }
  for (const [loc, R] of Object.entries(sb.raids)) list.push({ at: R.until, text: `${R.title}：${absTxt(it, R.until)}前没人赶到${locOf(it, loc)?.name}就会出事`, hot: true });
  list.sort((a, b) => a.at - b.at); if (!list.length) return null;
  return H('div', 'sbx__up', [el('b', '', '接下来'), ...list.slice(0, 6).map(x => el('span', x.hot ? 'is-hot' : '', `${absTxt(it, x.at)} · ${x.text}`))]); }
function suggest(it, loc, rs) { const sb = sbP(it), X = sbX(it), l = locOf(it, loc), out = [];
  const q = rs.length ? questsFor(it, rs[0]).find(x => x.now) : null; if (q) for (const h of q.hints) out.push({ kind: '主线提示', text: h, task: { title: q.title, text: h } });
  const undone = (l?.acts || []).filter(a => !(sb.used[`${loc}:${a.id}`] || rs.some(r => sb.used[`${loc}:${a.id}@${r}`])) && !a.hide && (!a.if || sbOk(it, a.if, rs[0], { loc })));
  for (const a of undone.slice(0, 3)) out.push({ kind: '这里还没人做', text: `你们注意到这里还可以：${a.label}。` });
  for (const nid of l?.npcs || []) { const n = X.npcs[nid]; if (!n || (n.when && !sbOk(it, n.when, rs[0], { loc }))) continue; const t = n.topics.find(t => !sb.used[`npc:${nid}:${t.id}`] && !rs.some(r => sb.used[`npc:${nid}:${t.id}@${r}`]) && !t.hide && (!t.if || sbOk(it, t.if, rs[0], { loc }))); if (t) out.push({ kind: n.name, text: `${n.name}似乎还有话想说。（可以问：${t.label}）` }); }
  return out.slice(0, 6); }
function pubBox(it) { const sb = sbP(it), d = el('details', 'sbpub'); d.open = SBX.open['@pub'] ?? false; d.addEventListener('toggle', () => { SBX.open['@pub'] = d.open; });
  d.append(el('summary', '', `发布给全体 / 布置任务${sb.tasks.length ? ` · 任务 ${sb.tasks.filter(t => !t.done).length}` : ''}`));
  const tt = el('input', 'sbpub__t'); tt.placeholder = '任务标题（布置任务时填）'; tt.value = SBX.hostSel['task:@all'] || ''; tt.addEventListener('input', () => { SBX.hostSel['task:@all'] = tt.value; });
  const ta = el('textarea', 'sbg__say'); ta.rows = 2; ta.placeholder = '写给所有玩家的话，或者任务说明……'; ta.value = SBX.hostSel['say:@all'] || ''; ta.addEventListener('input', () => { SBX.hostSel['say:@all'] = ta.value; });
  const send = btn('mini-b', '发给全体', () => { const t = ta.value.trim(); if (!t) return; feed(it, { k: 'host', title: '主持人', text: t, to: active(it) }); SBX.hostSel['say:@all'] = ''; ta.blur(); after(it); toast('已发给全体'); });
  const task = btn('mini-b', '布置成任务', () => { const t = tt.value.trim() || ta.value.trim().slice(0, 16); if (!t) return; addTask(it, t, ta.value.trim(), active(it)); SBX.hostSel['say:@all'] = ''; SBX.hostSel['task:@all'] = ''; ta.blur(); after(it); });
  const ev = el('select', 'sbg__ev'); ev.append(new Option('推进节奏（原模组冷场急救包）…', ''));
  for (const [id, e] of Object.entries(sbX(it).events)) if (e.manual) ev.append(new Option(e.title, id));
  ev.addEventListener('change', () => { const id = ev.value; if (!id) return; ev.value = ''; ev.blur(); snapOnce(it); fireEvent(it, id, sb.pos[active(it)[0]], true); after(it); });
  d.append(tt, ta, H('div', 'sbg__tools', [send, task, ev]));
  if (sb.tasks.length) d.append(H('ol', 'sbpub__tasks', sb.tasks.map(t => H('li', t.done ? 'is-done' : '', [el('b', '', t.title), el('span', '', ` · ${t.to.map(short2).join('、')}`), cf(btn('mini-b mini-b--ghost', t.done ? '恢复' : '完成'), '确认', () => { t.done = !t.done; after(it); })]))));
  return d; }
function addTask(it, title, text, to) { const sb = sbP(it); sb.tasks.push({ id: rid(), title, text, to, done: false }); feed(it, { k: 'event', title: '新任务：' + title, text: text || title, to }); toast('任务已布置'); }
function groupCard(it, loc, rs) { const sb = sbP(it), X = sbX(it), l = locOf(it, loc), c = el('article', 'sbg' + (sb.fights[loc] ? ' is-fight' : '') + (sb.raids[loc] ? ' is-raid' : ''));
  c.append(H('div', 'sbg__h', [el('b', '', { '@out': '已离开', '@road': '在路上', '@dead': '死了' }[loc] || l?.name || loc), el('span', '', l?.area || '')]));
  const ppl = el('div', 'sbg__ppl');
  for (const r of rs) { const st = stOf(it, r), q = sb.q[r]?.[0], chip = el('div', 'sbp' + (sb.done[r] ? ' is-done' : '') + (hpOf(it, r) <= 0 ? ' is-down' : ''));
    const dots = el('span', 'sbp__ap'); for (let i = 0; i < X.ap; i++) dots.append(el('i', i < (sb.ap[r] || 0) ? 'on' : ''));
    chip.append(el('b', '', short2(r)), el('span', 'sbp__n', pname(it, r) || '未入座'), dots, el('span', 'sbp__st', `生命 ${st.hp ?? '?'} · 理智 ${st.san ?? '?'} · 体力 ${sb.sta[r] ?? 0}/${staMax(it, r)} · 共鸣 ${st.gift ?? 0} · 线索 ${(sb.know[r] || []).length}${sb.dying[r] ? ' · 在流血！' : ''}`));
    if (q) chip.append(el('span', 'sbp__q', `${q.failed ? '失败待定：' : '待掷：'}${sbName(q.check)}`));
    if (sb.transit[r]) chip.append(el('span', 'sbp__q', '→ ' + (locOf(it, sb.transit[r].to)?.name || '')));
    const tools = el('div', 'sbp__tools');
    if (!sb.dead[r]) { const mv = el('select', 'sbp__mv'); mv.append(new Option('移到…', '')); for (const [id, x] of Object.entries(X.locs)) if (sb.known[id]) mv.append(new Option(x.name, id));
      mv.addEventListener('change', () => { if (!mv.value) return; const to = mv.value; mv.blur(); snapOnce(it); moveTo(it, r, to, { free: true }); hostLog(it, `主持人把 ${r} 移到了${locOf(it, to).name}`); after(it); }); tools.append(mv); }
    if (!sb.done[r] && !sb.out[r] && !sb.dead[r]) tools.append(cf(btn('mini-b mini-b--ghost', '替他结束时段'), '确认', () => { sb.done[r] = true; after(it); }));
    if (q) tools.append(cf(btn('mini-b mini-b--ghost', '替他掷'), '确认替他掷', () => doRoll(it, r, q.failed ? 'accept' : '')));
    if (sb.dead[r] && !sb.out[r]) tools.append(cf(btn('mini-b mini-b--ghost', '救回来'), '确认让他活过来', () => { revive(it, r, ''); after(it); }));
    if (sb.out[r] && !sb.over && !sb.dead[r]) tools.append(cf(btn('mini-b mini-b--ghost', '让他回来'), '确认', () => { delete sb.out[r]; delete sb.left[r]; after(it); }));
    chip.append(tools); ppl.append(chip); }
  c.append(ppl);
  if (sb.raids[loc]) c.append(el('p', 'sbg__raid', `${sb.raids[loc].title}：${absTxt(it, sb.raids[loc].until)}前要有人赶到`));
  if (!l) return c;
  const ol = el('ol', 'sbg__feed'); for (const e of sb.feed.filter(e => e.loc === loc && e.k !== 'time').slice(-10)) ol.append(feedLi(it, e)); c.append(ol);
  const sug = suggest(it, loc, rs);
  if (sug.length) c.append(H('div', 'sbg__sug', [el('b', '', '推荐发布'), ...sug.map(s => H('div', 'sbsug', [el('span', 'sbsug__k', s.kind), el('span', 'sbsug__t', s.text),
    btn('mini-b', '发', () => { feed(it, { k: 'host', title: '主持人', text: s.text, loc, to: here(it, loc) }); after(it); toast('已发给这里'); }),
    s.task ? btn('mini-b mini-b--ghost', '设为任务', () => { addTask(it, s.task.title, s.task.text, here(it, loc)); after(it); }) : null]))]));
  const notes = [l.note, ...(l.npcs || []).map(n => X.npcs[n]).filter(Boolean).map(n => `【${n.name}】${n.desc || ''}${n.note ? '\n' + n.note : ''}`)].filter(Boolean);
  if (notes.length) { const d = el('details', 'sbg__note'); d.append(el('summary', '', '主持资料'), el('pre', '', notes.join('\n\n'))); if (SBX.open[loc]) d.open = true; d.addEventListener('toggle', () => { SBX.open[loc] = d.open; }); c.append(d); }
  const ta = el('textarea', 'sbg__say'); ta.rows = 2; ta.placeholder = '对这里的人说……'; ta.value = SBX.hostSel['say:' + loc] || ''; ta.addEventListener('input', () => { SBX.hostSel['say:' + loc] = ta.value; });
  const send = btn('mini-b', '发给这里', () => { const t = ta.value.trim(); if (!t) return; feed(it, { k: 'host', title: '主持人', text: t, loc, to: here(it, loc) }); SBX.hostSel['say:' + loc] = ''; ta.blur(); after(it); toast('已发送'); });
  const pick = (label, opts, fn) => { const s = el('select', 'sbg__ev'); s.append(new Option(label, '')); opts.forEach(([v, t]) => s.append(new Option(t, v))); s.addEventListener('change', () => { const v = s.value; if (!v) return; s.value = ''; s.blur(); fn(v); }); return s; };
  c.append(H('div', 'sbg__tools', [ta, send,
    pick('触发事件…', Object.entries(X.events).filter(([id, ev]) => ev.manual || (!ev.night && !sb.fired[id])).map(([id, ev]) => [id, (ev.manual ? '★ ' : '') + ev.title]), id => { snapOnce(it); fireEvent(it, id, loc, true); after(it); }),
    pick('开始战斗…', Object.entries(X.fights).map(([id, F]) => [id, F.title]), id => { snapOnce(it); startFight(it, id, loc); after(it); }),
    pick('给线索…', Object.entries(X.clues).filter(([id]) => !here(it, loc).every(r => knows(it, r, id))).map(([id, x]) => [id, x.title]), id => { addClue(it, id, '', loc); after(it); })]));
  return c; }
const KLABEL = { say: '到达', res: '', do: '行动', roll: '检定', clue: '线索', map: '地图', go: '移动', event: '事件', fight: '战斗', round: '战斗', stat: '数值', secret: '暗', item: '物品', time: '时间', host: '主持', img: '图', end: '结局' };
function feedLi(it, e) { const li = el('li', 'sbf sbf--' + e.k); const who = e.who ? short2(e.who) : '';
  const t = e.k === 'roll' ? `${e.title}：${e.roll}/${e.tgt} ${e.g}` : e.k === 'round' ? `${e.title}：${(e.lines || []).join(' / ')}` : e.k === 'clue' || e.k === 'say' ? `${e.title}` : e.text || e.title || '';
  li.append(el('span', 'sbf__k', KLABEL[e.k] ?? e.k)); if (who) li.append(el('b', '', who)); li.append(el('span', 'sbf__t', t.length > 160 ? t.slice(0, 160) + '…' : t)); return li; }
function fightBox(it, loc) { const sb = sbP(it), F = sb.fights[loc], D = sbX(it).fights[F.id], box = el('section', 'sbfight');
  box.append(H('div', 'sbfight__h', [el('b', '', D.title), el('span', '', `第 ${F.round} 轮 · ${locOf(it, loc)?.name || ''}`)]));
  if (!F.chase) { const fl = el('div', 'sbfight__foes'); for (const f of F.foes) { const row = el('div', 'sbfoe' + (f.hp <= 0 ? ' is-dead' : '') + (!f.in ? ' is-wait' : ''));
      const bar = el('span', 'sbfoe__bar'), fill = el('i'); fill.style.width = Math.max(0, f.hp / f.max * 100) + '%'; bar.append(fill);
      row.append(el('b', '', f.name), bar, el('span', 'sbfoe__n', f.left ? '退了' : !f.in ? `第 ${f.at} 轮到` : `${f.hp}/${f.max}${f.stun ? ' 僵住' : ''}`),
        btn('mini-b mini-b--ghost', '−', () => { f.hp = Math.max(0, f.hp - 1); after(it); }), btn('mini-b mini-b--ghost', '+', () => { f.hp = Math.min(f.max, f.hp + 1); after(it); }),
        ...(!f.in && !f.left ? [btn('mini-b mini-b--ghost', '现在到', () => { f.in = true; after(it); })] : []));
      fl.append(row); } box.append(fl); }
  box.append(el('p', 'sbfight__who', fighters(it, loc).map(r => `${short2(r)}${F.pick[r] ? '✓' : '…'}`).join('　')));
  if (F.log.length) box.append(el('pre', 'sbfight__log', F.log.slice(-2).map(x => `第 ${x.round} 轮\n` + x.lines.map(y => '· ' + (y.t || y)).join('\n')).join('\n')));
  box.append(H('div', 'sbfight__act', [cf(btn('btn btn--primary', '立即结算本轮'), '没选的按闪避处理', () => { resolveRound(it, loc); after(it); }),
    cf(btn('ghost', '我方胜'), '确认我方胜', () => { endFight(it, loc, 'win'); after(it); }), cf(btn('ghost', '中止战斗'), '确认中止', () => { endFight(it, loc, 'stop'); after(it); })])); return box; }
function mapBox(it) { const sb = sbP(it), X = sbX(it), d = el('details', 'sbmap'), box = el('div', 'sbmap__box'); d.open = SBX.open['@map'] ?? true; d.addEventListener('toggle', () => { SBX.open['@map'] = d.open; if (d.open && !box.firstChild) sbMap(box, mapFor(it, null), {}); });
  const zones = [...new Set(Object.values(X.locs).map(l => l.zone))].filter(z => Object.entries(X.locs).some(([id, l]) => l.zone === z && sb.known[id]));
  SBX.hostZone = zones.includes(SBX.hostZone) ? SBX.hostZone : zones.includes('valley') ? 'valley' : zones[0];
  d.append(H('summary', '', ['地图 ', H('span', 'sbmap__tabs', zones.map(z => btn('chipx' + (z === SBX.hostZone ? ' is-on' : ''), X.zones?.[z] || z, e => { e.preventDefault(); SBX.hostZone = z; renderSbx(it); })))]));
  d.append(box);
  if (d.open) requestAnimationFrame(() => sbMap(box, mapFor(it, null), {})); return d; }
function questBox(it) { const d = el('details', 'sbclue'); d.open = !!SBX.open['@q']; d.addEventListener('toggle', () => { SBX.open['@q'] = d.open; });
  const qs = questsFor(it, null); d.append(el('summary', '', `主线 · ${qs.filter(q => q.main && q.done).length} / ${qs.filter(q => q.main).length}`));
  d.append(H('ol', '', qs.map(q => H('li', q.done ? 'is-done' : q.now ? 'is-now' : '', [el('b', '', (q.main ? '' : '支线 · ') + q.title), el('span', '', q.done ? ' ✓' : q.now ? ' ← 现在' : '')])))); return d; }
function clueBox(it) { const sb = sbP(it), X = sbX(it), d = el('details', 'sbclue'); d.open = !!SBX.open['@clue']; d.addEventListener('toggle', () => { SBX.open['@clue'] = d.open; });
  const mainAll = Object.values(X.clues).filter(c => c.main).length, mainGot = sb.clues.filter(c => X.clues[c.id]?.main).length;
  d.append(el('summary', '', `线索 · ${sb.clues.length} / ${Object.keys(X.clues).length}（关键 ${mainGot} / ${mainAll}）`));
  const ol = el('ol'); for (const c of sb.clues) ol.append(H('li', '', [el('b', '', X.clues[c.id]?.title || c.id), el('span', '', ' · ' + sbRoles(it).filter(r => knows(it, r, c.id)).map(short2).join('、'))])); d.append(ol); return d; }
function flagBox(it) { const sb = sbP(it), d = el('details', 'sbflag'); d.open = !!SBX.open['@flag']; d.addEventListener('toggle', () => { SBX.open['@flag'] = d.open; });
  d.append(el('summary', '', '已经发生的事')); const w = el('div', 'sbflag__w');
  for (const f of Object.keys(sb.flags).filter(f => !f.startsWith('找到:'))) w.append(cf(btn('chipx', f), '撤掉这条？', () => { delete sb.flags[f]; after(it); }));
  const notes = el('details', 'sbg__note'); notes.append(el('summary', '', '控场总则'), el('pre', '', (sbX(it).notes || []).join('\n\n'))); d.append(w, notes); return d; }
function logBox(it) { const sb = sbP(it), d = el('details', 'sblog'); d.open = !!SBX.open['@log']; d.addEventListener('toggle', () => { SBX.open['@log'] = d.open; });
  d.append(el('summary', '', '完整记录')); const ol = el('ol', 'sbg__feed'); for (const e of sb.feed.slice(-200).reverse()) ol.append(feedLi(it, e)); d.append(ol); return d; }
function snapOnce(it) { const sb = sbP(it); if (!sb.snaps.length || Date.now() - sb.snaps[sb.snaps.length - 1].t > 1000) snap(it); }
function undoSnap(it) { const sb = sbP(it), s = sb.snaps.pop(); if (!s) return; const p = playOf(it), snaps = sb.snaps;
  p.sbx = { ...s.sb, feed: sb.feed.filter(e => e.i <= (s.sb.feedN ?? Infinity)), snaps }; p.stats = s.stats; p.items = s.items; it.flow.roles.forEach(r => bump(it, r.name)); hostLog(it, `回到「${s.label}」开始`); after(it); toast('已撤回到 ' + s.label); }
function sbEnter(it) { if (!sbP(it)) sbInit(it); const sb = sbP(it);
  if (sb.fight !== undefined) { if (sb.fight) (sb.fights ||= {})[sb.fight.loc] = sb.fight; delete sb.fight; }
  for (const [k, v] of Object.entries(SB_KEYS)) if (sb[k] == null || typeof sb[k] !== 'object') sb[k] = JSON.parse(JSON.stringify(v));
  if (!Object.keys(sb.know).length && sb.clues.length) for (const r of sbRoles(it)) for (const c of sb.clues) learn(it, r, c.id, c.by);
  for (const r of sbRoles(it)) if (sb.sta[r] == null) sb.sta[r] = staMax(it, r);
  for (const F of Object.values(sb.fights)) F.seen ||= {};
  after(it); }

Object.assign(window, { sbOn, sbP, sbxPane, sbEnter, sbAct, sbSync });
window.SBXI = { sbRoles, moveTo, after, startFight, endFight, advance, endGame, fireEvent, addClue, here, active, viewFor, questsFor, staMax };
})();
