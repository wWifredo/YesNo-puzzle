/* 自由调查（sandbox）引擎 + 主持人面板。剧本顶层有 sandbox 时，开始游戏后左边换成这个面板。
   状态放在 playOf(it).sbx；每个角色看到的画面在这里算好，经工坊转给玩家（/api/sbx）；玩家的行动经 /api/act 回到这里。 */
/* global S, el, btn, cf, $, $$, gsap, playOf, liveOf, persistSoon, syncTable, toast, api, post, rid, checkBase, gradeOf, passOf, d100, rnd, insanityLines, statName, burst, mid, bump, openRoles, GRADE, LV */
const SBX = { t: 0, open: {}, hostSel: {} };
const sbP = it => playOf(it).sbx;
const sbX = it => it.flow.sandbox;
const sbOn = it => !!(it?.flow?.sandbox && liveOf(it).started && liveOf(it).phase === 'play');
const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const cnNum = n => n <= 10 ? CN[n] : n < 20 ? '十' + CN[n - 10] : String(n);
const chOf = day => day <= 0 ? '出发之前' : `第${cnNum(day)}天`;
const nowAbs = (it, sb = sbP(it)) => sb.day * sbX(it).periods.length + sb.per;
const perName = (it, sb = sbP(it)) => sbX(it).periods[sb.per] || '';
const isNight = (it, sb = sbP(it)) => sb.per === sbX(it).periods.length - 1;
const arr = v => v == null ? [] : Array.isArray(v) ? v : [v];
const roleObj = (it, n) => it.flow.roles.find(r => r.name === n);
const locOf = (it, id) => sbX(it).locs[id];
const sbRoles = it => { const sb = sbP(it), seated = Object.keys(S.seats || {}); const open = openRoles(it).map(r => r.name);
  const list = seated.length ? open.filter(n => seated.includes(n)) : open; return [...new Set([...list, ...Object.keys(sb?.pos || {})])].filter(n => open.includes(n)); };
const active = it => { const sb = sbP(it); return sbRoles(it).filter(r => !sb.out[r]); };
const here = (it, loc) => { const sb = sbP(it); return active(it).filter(r => sb.pos[r] === loc && !sb.transit[r]); };
const pname = (it, role) => S.seats?.[role] || '';
const stOf = (it, role) => playOf(it).stats[role] || {};
const maxOf = (it, role, k) => { const r = roleObj(it, role); return +(r?.stats?.[k]) || 0; };

/* ---------- 条件 ---------- */
function sbOk(it, c, role, ctx = {}) {
  if (!c) return true; if (Array.isArray(c)) return c.every(x => sbOk(it, x, role, ctx));
  const sb = sbP(it), p = playOf(it);
  if (c.all && !c.all.every(x => sbOk(it, x, role, ctx))) return false;
  if (c.any && !c.any.some(x => sbOk(it, x, role, ctx))) return false;
  if (c.flag && !arr(c.flag).every(f => sb.flags[f] != null)) return false;
  if (c.not && arr(c.not).some(f => sb.flags[f] != null)) return false;
  if (c.clue && !arr(c.clue).every(k => sb.clues.some(x => x.id === k))) return false;
  if (c.notclue && arr(c.notclue).some(k => sb.clues.some(x => x.id === k))) return false;
  if (c.pflag && !(role && arr(c.pflag).every(f => sb.pf[role]?.[f]))) return false;
  if (c.item && !(role && arr(c.item).every(n => (p.items[role] || []).includes(n)))) return false;
  if (c.role && !(role && arr(c.role).includes(role))) return false;
  if (c.line && sb.line !== c.line) return false;
  if (c.per && !arr(c.per).includes(sb.per)) return false;
  if (c.gift != null && !(role && (+stOf(it, role).gift || 0) >= +c.gift)) return false;
  if (c.acted && !sb.acted[c.acted]) return false;
  if (c.seen && !(role && (sb.seen[role] || []).includes(c.seen))) return false;
  if (c.since) { const [k, n] = c.since; if (sb.ft[k] == null || nowAbs(it) - sb.ft[k] < n) return false; }
  if (c.anyHere && !(ctx.loc && here(it, ctx.loc).some(r => sbOk(it, c.anyHere, r)))) return false;
  return true; }

/* ---------- 记录：每条记录写明给谁看 ---------- */
function feed(it, e) { const sb = sbP(it); e.loc ??= sb.pos[e.who] || sb.pos[arr(e.to)[0]] || ''; e.i = ++sb.n; e.t = Date.now(); e.day ??= sb.day; e.per ??= sb.per; e.ch ??= chOf(e.day); e.to = [...new Set(arr(e.to))]; sb.feed.push(e); if (sb.feed.length > 2500) sb.feed.splice(0, sb.feed.length - 2500); return e; }
const hostLog = (it, text) => { api.note(text); feed(it, { k: 'host', text, to: [] }); };

/* ---------- 检定 ---------- */
const sbBase = (it, role, c) => { const sb = sbP(it);
  if (c.stat) return +stOf(it, role)[c.stat] || 0;
  const sks = arr(c.skill); let best = 0;
  for (const k of sks) { const v = checkBase(it, { skill: k }, role) + (+sb.mods[role]?.[k] || 0); if (v > best) best = v; }
  return Math.max(best, +c.base || 0); };
const sbName = c => c.title || `${c.level && c.level !== '常规' ? c.level : ''}${c.stat === 'san' ? '理智' : c.stat === 'luck' ? '幸运' : arr(c.skill).join(' / ')}检定`;
const gIdx = g => GRADE.indexOf(g);
/* 排队掷骰：每人一个队列，队头就是手机上那张「掷骰」卡 */
function enqueue(it, role, x) { const sb = sbP(it); (sb.q[role] ||= []).push({ id: rid(), ...x }); }
function enqueueSan(it, role, pair, why) { if (!pair) return; enqueue(it, role, { check: { stat: 'san', title: '理智检定', push: false }, why: why || '', pass: pair[0] && pair[0] !== '0' ? { d: { san: '-' + pair[0] } } : {}, fail: pair[1] && pair[1] !== '0' ? { d: { san: '-' + pair[1] } } : {} }); }
function doRoll(it, role, how) { const sb = sbP(it), q = sb.q[role]; if (!q?.length) return; const x = q[0], c = x.check, loc = sb.pos[role];
  const p = playOf(it), base = sbBase(it, role, c), lvl = c.level || '常规', tgt = Math.floor(base / (LV[lvl] || 1));
  if (how === 'accept') { if (!x.failed) return; q.shift(); applyOut(it, role, x.fail || {}, { loc, label: sbName(c) }); return after(it); }
  if (how === 'luck') { if (!x.failed || !x.luckCost) return; const st = p.stats[role]; st.luck = (+st.luck || 0) - x.luckCost; q.shift();
    feed(it, { k: 'res', who: role, text: `${role} 花了 ${x.luckCost} 点幸运，${sbName(c)}改判成功。`, to: here(it, loc) }); bump(it, role);
    applyOut(it, role, x.pass || {}, { loc, label: sbName(c) }); return after(it); }
  if (how === 'push') { if (!x.failed || c.push === false || c.stat || x.pushed) return; x.pushed = true; }
  else if (x.failed) return;
  const bp = (+c.bp || 0) + (c.bpIf && sbOk(it, c.bpIf, role) ? 1 : 0), roll = d100(bp), g = gradeOf(roll, base), ok = passOf(g, lvl);
  const word = ok ? g : g === '大失败' ? '大失败' : '失败';
  feed(it, { k: 'roll', who: role, title: (x.pushed ? '孤注一掷 · ' : '') + sbName(c), roll, tgt, g: word, ok, bp, to: c.hidden ? [] : here(it, loc).includes(role) ? here(it, loc) : [role] });
  hostLog(it, `${role} ${x.pushed ? '孤注一掷 ' : ''}${sbName(c)}：${roll}/${tgt} ${word}`);
  if (ok) { q.shift(); applyOut(it, role, x.pass || {}, { loc, label: sbName(c) }); return after(it); }
  const canPush = !x.pushed && c.push !== false && !c.stat && g !== '大失败';
  const luckCost = !c.stat && g !== '大失败' && roll - tgt <= (+p.stats[role]?.luck || 0) ? roll - tgt : 0;
  if (canPush || luckCost) { x.failed = true; x.roll = roll; x.tgt = tgt; x.luckCost = luckCost; x.canPush = canPush; return after(it); }
  q.shift(); applyOut(it, role, x.pushed ? { ...(x.fail || {}), text: [x.fail?.text, '孤注一掷也失败了——情况比刚才更糟。'].filter(Boolean).join('\n') } : (x.fail || {}), { loc, label: sbName(c) });
  if (x.pushed) hostLog(it, `${role} 孤注一掷失败：主持人可以再加一个后果`); after(it); }

/* ---------- 数值 ---------- */
const rollDice = (expr, db) => { let s = String(expr || '0').replace(/\s/g, '').replace(/db/gi, db || '0'), tot = 0, mx = 0, mn = 0;
  for (const m of s.matchAll(/([+-]?)(\d*d\d+|\d+)/gi)) { const sg = m[1] === '-' ? -1 : 1, t = m[2]; const dm = /^(\d*)d(\d+)$/i.exec(t);
    if (dm) { const n = +dm[1] || 1, f = +dm[2]; let v = 0; for (let i = 0; i < n; i++) v += 1 + Math.floor(rnd() * f); tot += sg * v; mx += sg * n * f; mn += sg * n; } else { tot += sg * +t; mx += sg * +t; mn += sg * +t; } }
  return { total: tot, max: mx, min: mn }; };
const NAME = { hp: '生命值', san: '理智值', mp: '精神力', luck: '幸运值', gift: '山谷共鸣' };
function sbD(it, role, d, why) { const f = it.flow, p = playOf(it), st = p.stats[role]; if (!st || !d) return []; const out = [];
  for (const [k, v0] of Object.entries(d)) { const v = typeof v0 === 'number' ? v0 : rollDice(v0).total * (String(v0).trim().startsWith('-') ? 1 : 1); if (!v) continue;
    const a = +st[k] || 0; let b = a + v; if (b < 0) b = 0; if (k === 'gift' && b > 7) b = 7; if (k === 'hp') b = Math.min(b, Math.max(maxOf(it, role, 'hp'), a)); st[k] = b;
    out.push(`${NAME[k] || statName(f, k)} ${v > 0 ? '+' : ''}${b - a}（${a}→${b}）`);
    if (k === 'san' && a - b > 0) out.push(...insanityLines(it, role, a - b, b));
    if (k === 'hp' && b <= 0 && a > 0) out.push('你倒下了。需要同伴急救，或者主持人裁定。'); }
  if (out.length) { api.note(`${role}${why ? ' · ' + why : ''}：${out.join('，')}`); bump(it, role); }
  return out; }
const GIFT_LINE = ['', '你忽然觉得浑身舒坦，一种说不出的幸福感从心底漫上来。', '你觉得自己年轻了好几岁，旧伤一点也不疼了，整个人轻飘飘的。',
  '你像是宿醉，又像吃得太饱。皮肤泛着油光，腋下冒出了一个渗着黑脓的疖子。', '周围的一切变得有点不真实。你能感觉到附近每一只活物——它们都在叫你往山里去。',
  '你的皮肉裂开了，渗出腐果般的浓汁。这具身体，你越来越不认得了。', '一个声音在你脑子里呼唤你去崇拜她。你身上长出了不该有的东西。', '你听见母亲在叫你。你要回家了。'];
const GIFT_SAN = { 4: ['1', '1d6'], 5: ['1d3', '1d10'], 6: ['1d6', '1d20'] };
function giftUp(it, role, why) { const st = stOf(it, role), a = +st.gift || 0; if (a >= 7) return; sbD(it, role, { gift: 1 }, why); const b = +st.gift || 0;
  feed(it, { k: 'secret', who: role, text: GIFT_LINE[b] || '', to: [role] }); if (GIFT_SAN[b]) enqueueSan(it, role, GIFT_SAN[b], '母神赠礼'); }
function giftCheck(it, role, level, why) { const sb = sbP(it);
  if (level === 'auto') return giftUp(it, role, why);
  if (sb.giftT[role] === nowAbs(it)) return; sb.giftT[role] = nowAbs(it);
  const base = sbBase(it, role, { skill: '体质' }), tgt = Math.floor(base / (LV[level] || 1)), roll = d100(), ok = roll <= tgt && roll < 96;
  hostLog(it, `${role} 暗骰${level}体质（母神赠礼）：${roll}/${tgt} ${ok ? '成功' : '失败'}`); if (!ok) giftUp(it, role, why); }

/* ---------- 结果 ---------- */
function addClue(it, id, role) { const sb = sbP(it), c = sbX(it).clues[id]; if (!c || sb.clues.some(x => x.id === id)) return;
  sb.clues.push({ id, by: role || '', day: sb.day, t: Date.now() }); feed(it, { k: 'clue', who: role || '', title: c.title, text: c.text, to: active(it) }); if (c.host) hostLog(it, c.host); }
function reveal(it, ids, role) { const sb = sbP(it), names = [];
  for (const id of arr(ids)) { const l = locOf(it, id); if (!l || sb.known[id]) continue; sb.known[id] = true; names.push(l.name); }
  if (names.length) feed(it, { k: 'map', who: role || '', text: '地图上多了：' + names.join('、'), to: active(it) }); }
function applyOut(it, role, oc, ctx = {}) { if (!oc) return; const sb = sbP(it), p = playOf(it), X = sbX(it), loc = ctx.loc || sb.pos[role], h = here(it, loc);
  const to = oc.private ? [role] : h.includes(role) ? h : [role];
  if (oc.outBy) { const b = oc.outBy.find(x => !x.if || sbOk(it, x.if, role, { loc })); if (b) applyOut(it, role, b, ctx); }
  if (oc.text) feed(it, { k: 'res', who: role, text: oc.text, to });
  if (oc.textBy) { const b = oc.textBy.find(x => !x.if || sbOk(it, x.if, role, { loc })); if (b) feed(it, { k: 'res', who: role, text: b.text, to: [role] }); }
  if (oc.me) feed(it, { k: 'res', who: role, text: oc.me, to: [role] });
  if (oc.host) hostLog(it, oc.host);
  if (oc.img) feed(it, { k: 'img', who: role, img: oc.img, to });
  for (const f of arr(oc.flag)) if (sb.flags[f] == null) { sb.flags[f] = nowAbs(it); hostLog(it, '记下：' + f); }
  for (const f of arr(oc.unflag)) delete sb.flags[f];
  if (oc.flagTime) sb.ft[oc.flagTime] = nowAbs(it);
  for (const [f, block] of Object.entries(oc.flagIfNot || {})) if (!arr(block).some(b => sb.flags[b] != null) && sb.flags[f] == null) { sb.flags[f] = nowAbs(it); hostLog(it, '记下：' + f); }
  if (role) { for (const f of arr(oc.pflag)) (sb.pf[role] ||= {})[f] = 1; for (const f of arr(oc.unpflag)) if (sb.pf[role]) delete sb.pf[role][f]; }
  for (const r of oc.pflagAll ? h : []) (sb.pf[r] ||= {})[oc.pflagAll] = 1;
  if (role) { const inv = p.items[role] || (p.items[role] = []); for (const n of arr(oc.gain)) if (!inv.includes(n)) { inv.push(n); if (!X.locs[n]) feed(it, { k: 'item', who: role, text: `${role} 得到了「${n}」`, to: [role] }); }
    for (const n of arr(oc.lose)) { const k = inv.indexOf(n); if (k >= 0) inv.splice(k, 1); }
    if (oc.gain || oc.lose) bump(it, role); }
  for (const c of arr(oc.clue)) addClue(it, c, role);
  if (oc.reveal) reveal(it, oc.reveal, role);
  const who = oc.all ? h : role ? [role] : [];
  for (const r of who) { if (oc.d) { const ls = sbD(it, r, oc.d, ctx.label); if (ls.length) feed(it, { k: 'stat', who: r, text: ls.join('\n'), to: [r] }); }
    if (oc.set) { const st = p.stats[r]; const d = Object.fromEntries(Object.entries(oc.set).map(([k, v]) => [k, v - (+st[k] || 0)])); const ls = sbD(it, r, d, ctx.label); if (ls.length) feed(it, { k: 'stat', who: r, text: ls.join('\n'), to: [r] }); }
    if (oc.gift) giftCheck(it, r, oc.gift, ctx.label); if (oc.san) enqueueSan(it, r, oc.san, ctx.label); }
  if (oc.sanAll) for (const r of h) enqueueSan(it, r, arr(oc.sanAll.roles).includes(r) ? [oc.sanAll.ok, oc.sanAll.bad] : oc.sanAll.else, ctx.label);
  if (oc.hurtAt) for (const r of active(it).filter(r => arr(oc.hurtAt.loc).includes(sb.pos[r]))) { const ls = sbD(it, r, oc.hurtAt.d, '爆炸'); feed(it, { k: 'stat', who: r, text: ls.join('\n'), to: [r] }); }
  if (oc.check && role) enqueue(it, role, { check: oc.check, pass: oc.check.pass || oc.pass, fail: oc.check.fail || oc.fail });
  if (oc.out && role) { sb.out[role] = true; feed(it, { k: 'res', who: role, text: `${role} 离开了这场调查。`, to: active(it) }); }
  if (oc.heal) { const r2 = oc.heal.who, was = +stOf(it, r2).hp || 0, v = typeof oc.heal.amt === 'number' ? oc.heal.amt : rollDice(oc.heal.amt).total; sbD(it, r2, { hp: Math.max(1, v) }, '包扎');
    feed(it, { k: 'res', who: role, text: `伤口包扎好了：${short2(r2)} 生命值 ${was} → ${stOf(it, r2).hp}。`, to: h }); }
  if (oc.arriveAll) for (const r of here(it, oc.arriveAll)) arrive(it, r, oc.arriveAll, true);
  if (oc.move && role) moveTo(it, role, oc.move, { free: true });
  if (oc.moveAll) for (const r of h) moveTo(it, r, oc.moveAll, { free: true });
  if (oc.fight) startFight(it, oc.fight, oc.moveAll || loc);
  if (oc.fightAfter) { sb.after[role] = { fight: oc.fightAfter, loc }; }
  if (oc.chase) startFight(it, oc.chase, loc); }

/* ---------- 地点与移动 ---------- */
const zoneOf = (it, id) => locOf(it, id)?.zone;
const visible = (it, id) => { const sb = sbP(it), l = locOf(it, id); return !!l && !!sb.known[id] && (!l.show || sbOk(it, l.show)); };
function arrive(it, role, id, quiet) { const sb = sbP(it), l = locOf(it, id); if (!l) return; const seen = (sb.seen[role] ||= []);
  sb.visitT[role] = Date.now(); sb.known[id] = true; sb.lastLoc[role] = id;
  const others = here(it, id).filter(r => r !== role);
  if (others.length && !quiet) feed(it, { k: 'go', who: role, loc: id, text: `${role} 来到了这里。`, to: others });
  if (l.find && !sb.flags['找到:' + id]) { feed(it, { k: 'say', loc: id, title: l.name, text: l.find.hint || '你们来到了这一带，可这里杂草丛生，什么也看不出来。', to: [role] }); return; }
  const first = !seen.includes(id); if (first) seen.push(id);
  feed(it, { k: 'say', loc: id, title: l.name, text: first ? l.enter : (l.back || l.enter), to: [role] });
  if (l.onEnter) applyOut(it, role, l.onEnter, { loc: id, label: l.name });
  if (first && l.arrive) { const a = l.arrive; if (a.text) feed(it, { k: 'res', loc: id, text: a.text, to: [role] });
    if (a.check) enqueue(it, role, { check: a.check, pass: a.pass, fail: a.fail, why: a.check.prompt || '' }); if (a.san) enqueueSan(it, role, a.san, l.name); } }
function moveTo(it, role, id, o = {}) { const sb = sbP(it), X = sbX(it), from = sb.pos[role], l = locOf(it, id); if (!l || from === id) return false;
  if (sb.fight && sb.fight.loc === from && fighters(it).includes(role) && !o.free) return false;
  const far = zoneOf(it, from) !== l.zone;
  if (far && !o.free) { const a = X.far?.arrive || { day: sb.day + 1, per: sb.per }, at = a.day * X.periods.length + a.per;
    sb.transit[role] = { to: id, at: Math.max(at, nowAbs(it) + 1) }; sb.ap[role] = 0; sb.done[role] = true;
    feed(it, { k: 'go', who: role, text: `${role} 动身前往${l.name}。`, to: here(it, from) }); return true; }
  if (!o.free) sb.ap[role] = Math.max(0, (sb.ap[role] || 0) - 1);
  const was = here(it, from).filter(r => r !== role);
  if (was.length) feed(it, { k: 'go', who: role, text: `${role} 去了${l.name}。`, to: was });
  sb.pos[role] = id; arrive(it, role, id); return true; }

/* ---------- 能做的事 ---------- */
function actsFor(it, role) { const sb = sbP(it), X = sbX(it), loc = sb.pos[role], l = locOf(it, loc), out = []; if (!l || sb.transit[role] || sb.out[role] || (+stOf(it, role).hp || 0) <= 0) return out;
  const ap = sb.ap[role] || 0;
  const add = (a, key, group, dflt) => { const once = a.once || 'me', used = once === 'team' ? sb.used[key] : sb.used[key + '@' + role]; if (used && once) return;
    const okIf = !a.if || sbOk(it, a.if, role, { loc }); if (!okIf && a.hide) return; const cost = a.cost ?? dflt, tied = l.bound && sb.pf[role]?.[l.bound.pflag] && key !== `${loc}:${l.bound.act}`;
    const off = tied ? l.bound.why : !okIf ? (a.why || '现在还不行') : cost > ap ? '这个时段的行动次数用完了' : sb.q[role]?.length ? '先把手上的检定掷完' : '';
    const c = a.check; out.push({ key, label: a.label, group, cost, off, sub: c ? `${sbName(c)}${c.stat ? '' : ' · ' + sbBase(it, role, c)}` : '' }); };
  if (l.find && !sb.flags['找到:' + loc]) { add({ label: l.find.label, check: l.find.check, once: 'team' }, `${loc}:find`, null, 1); return out; }
  for (const a of l.acts || []) add(a, `${loc}:${a.id}`, null, 1);
  for (const r2 of here(it, loc)) { const st2 = stOf(it, r2), mx = maxOf(it, r2, 'hp'); if ((+st2.hp || 0) >= mx) continue; const done = sb.aidT[r2] === nowAbs(it), med = sbBase(it, role, { skill: '医学' }) > sbBase(it, role, { skill: '急救' });
    out.push({ key: `@aid:${r2}`, label: r2 === role ? '给自己包扎伤口' : `给${short2(r2)}包扎伤口（${st2.hp}/${mx}）`, group: null, cost: 1, sub: `${med ? '医学' : '急救'}检定 · ${sbBase(it, role, { skill: med ? '医学' : '急救' })}`,
      off: done ? '这个时段已经包扎过了' : ap < 1 ? '这个时段的行动次数用完了' : sb.q[role]?.length ? '先把手上的检定掷完' : '' }); }
  for (const nid of l.npcs || []) { const n = X.npcs[nid]; if (!n || (n.when && !sbOk(it, n.when, role, { loc }))) continue; for (const t of n.topics) add(t, `npc:${nid}:${t.id}`, n.name, 0); }
  return out; }
function findAct(it, key) { const X = sbX(it), [a, b, c] = key.split(':');
  if (a === 'npc') { const t = X.npcs[b]?.topics.find(x => x.id === c); return t && { a: t, npc: b }; }
  const l = X.locs[a]; if (!l) return null; if (b === 'find') return { a: { label: l.find.label, check: l.find.check, once: 'team', find: a } };
  const t = (l.acts || []).find(x => x.id === b); return t && { a: t }; }
function goFor(it, role) { const sb = sbP(it), X = sbX(it), loc = sb.pos[role], z = zoneOf(it, loc), ap = sb.ap[role] || 0, out = []; if (sb.transit[role] || sb.out[role]) return out;
  const lb = locOf(it, loc)?.bound; if ((lb && sb.pf[role]?.[lb.pflag]) || (+stOf(it, role).hp || 0) <= 0) return out;
  for (const [id, l] of Object.entries(X.locs)) { if (id === loc || !visible(it, id)) continue;
    if (l.zone === z) { const okGo = !l.go || sbOk(it, l.go, role); out.push({ id, name: l.name, area: l.area, cost: 1, off: !okGo ? (l.why || '还去不了') : ap < 1 ? '这个时段的行动次数用完了' : '' }); }
    else if (X.far && id === X.far.to && z !== 'valley') out.push({ id, name: X.far.label || l.name, area: X.zones?.[l.zone] || '', cost: 'all', far: true, off: '' }); }
  if (z === 'valley' && loc === X.far?.to) out.push({ id: '@leave', name: '开车离开黑水溪', area: '这场调查就此结束', cost: 'all', far: true, off: '' });
  return out; }
function sleepFor(it, role) { const sb = sbP(it), l = locOf(it, sb.pos[role]); if (!isNight(it) || sb.done[role] || sb.transit[role] || sb.out[role]) return [];
  const list = (l?.sleep || []).filter(s => !s.if || sbOk(it, s.if, role)).map(s => ({ id: s.id, label: s.label }));
  return list.length ? list : [{ id: 'car', label: '在车里将就一夜' }]; }
const fighters = it => { const sb = sbP(it), F = sb.fight; if (!F) return []; return here(it, F.loc).filter(r => !F.fled?.[r] && !F.esc?.[r]); };

/* ---------- 玩家的行动 ---------- */
function sbAct(m) { const it = S.cur; if (!it || !sbOn(it) || !sbP(it)) return; const sb = sbP(it), role = m.role, a = m.a || {};
  if (!sbRoles(it).includes(role) || sb.over) return;
  if (a.k === 'do') doAct(it, role, String(a.key || ''));
  else if (a.k === 'go') { if (a.id === '@leave') { sb.out[role] = true; sb.left[role] = true; feed(it, { k: 'go', who: role, text: `${role} 开车离开了黑水溪。`, to: active(it).concat(role) }); hostLog(it, `${role} 离开了山谷`); after(it); return; }
    const g = goFor(it, role).find(x => x.id === a.id); if (!g || g.off) return; moveTo(it, role, a.id); after(it); }
  else if (a.k === 'roll') doRoll(it, role, ['push', 'luck', 'accept'].includes(a.how) ? a.how : '');
  else if (a.k === 'sleep') { const s = sleepFor(it, role).find(x => x.id === a.id); if (!s) return; sb.sleep[role] = { loc: sb.pos[role], id: s.id }; sb.done[role] = true;
    feed(it, { k: 'res', who: role, text: `${role}：${s.label}。`, to: here(it, sb.pos[role]) }); after(it); }
  else if (a.k === 'end') { if (isNight(it)) return; sb.done[role] = true; after(it); }
  else if (a.k === 'resume') { if (sb.ap[role] > 0 && !isNight(it)) { delete sb.done[role]; after(it); } }
  else if (a.k === 'fight') fightPick(it, role, a.c || {}); }
function doAct(it, role, key) { const sb = sbP(it);
  if (key.startsWith('@aid:')) { const av = actsFor(it, role).find(x => x.key === key); if (!av || av.off || (sb.fight && fighters(it).includes(role))) return; const r2 = key.slice(5), med = /医学/.test(av.sub);
    sb.ap[role] = Math.max(0, (sb.ap[role] || 0) - 1); sb.aidT[r2] = nowAbs(it); feed(it, { k: 'do', who: role, text: av.label, to: here(it, sb.pos[role]) });
    enqueue(it, role, { check: { skill: med ? '医学' : '急救', title: med ? '医学检定' : '急救检定' }, pass: { heal: { who: r2, amt: med ? '1d3' : 1 } }, fail: { text: '伤口还在渗血，没包扎好。' }, why: av.label }); return after(it); }
  const f = findAct(it, key); if (!f || sb.fight && fighters(it).includes(role)) return;
  const av = actsFor(it, role).find(x => x.key === key); if (!av || av.off) return; const a = f.a, loc = sb.pos[role];
  sb.ap[role] = Math.max(0, (sb.ap[role] || 0) - (av.cost || 0)); delete sb.done[role];
  const once = a.once || 'me'; if (once === 'team') sb.used[key] = 1; else sb.used[key + '@' + role] = 1; sb.acted[loc] = 1;
  feed(it, { k: 'do', who: role, text: (f.npc ? `${sbX(it).npcs[f.npc].name}：` : '') + a.label, to: here(it, loc) });
  if (a.note) hostLog(it, `【${a.label}】${a.note}`);
  if (a.find) { enqueue(it, role, { check: a.check, pass: { flag: '找到:' + a.find, text: '在杂草深处，你们找到了它。', arriveAll: a.find }, fail: { text: locOf(it, a.find).find.fail } }); return after(it); }
  if (a.check) enqueue(it, role, { check: a.check, pass: a.pass, fail: a.fail, why: a.label });
  else applyOut(it, role, a.outBy ? { outBy: a.outBy } : a.out || {}, { loc, label: a.label });
  after(it); }

/* ---------- 事件 ---------- */
function fireEvent(it, id, loc, force) { const sb = sbP(it), ev = sbX(it).events[id]; if (!ev) return; sb.fired[id] = (sb.fired[id] || 0) + 1;
  const at = loc || ev.at, to = ev.to === 'all' || !at ? active(it) : here(it, at), r0 = to[0] || '';
  feed(it, { k: 'event', title: ev.title, text: ev.text, loc: at, to });
  for (const r of to) { const b = (ev.textBy || []).find(x => !x.if || sbOk(it, x.if, r)); if (b) feed(it, { k: 'res', who: r, text: b.text, to: [r] }); }
  if (ev.note) hostLog(it, `【${ev.title}】${ev.note}`);
  if (ev.out) { const oc = { ...ev.out }; if (oc.fight) { const fid = oc.fight; delete oc.fight; applyOut(it, r0, oc, { loc: at, label: ev.title }); startFight(it, fid, at); } else applyOut(it, r0, oc, { loc: at, label: ev.title }); }
  if (force) hostLog(it, `主持人触发：${ev.title}`); }
function checkEvents(it) { const sb = sbP(it), X = sbX(it); let n = 0;
  for (const [id, ev] of Object.entries(X.events)) { if (ev.night || ev.manual || (ev.once && sb.fired[id])) continue;
    if (ev.at && !here(it, ev.at).length) continue; const r0 = ev.at ? here(it, ev.at)[0] : '';
    if (!sbOk(it, ev.when, r0, { loc: ev.at })) { delete sb.evT[id]; continue; }
    if (ev.delay) { if (sb.evT[id] == null) { sb.evT[id] = nowAbs(it); continue; } if (nowAbs(it) - sb.evT[id] < ev.delay) continue; }
    if (sb.fight && ev.out?.fight) continue;
    fireEvent(it, id); if (++n > 5) break; } }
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
const waitingFor = it => { const sb = sbP(it); return active(it).filter(r => (!sb.transit[r] && (+stOf(it, r).hp || 0) > 0 && !sb.done[r] && (isNight(it) || (sb.ap[r] || 0) > 0)) || sb.q[r]?.length); };
function snap(it) { const sb = sbP(it), p = playOf(it); const s = JSON.parse(JSON.stringify({ ...sb, snaps: undefined, feed: undefined })); s.feedN = sb.n; sb.snaps.push({ t: Date.now(), label: `${chOf(sb.day)} · ${perName(it)}`, sb: s, stats: JSON.parse(JSON.stringify(p.stats)), items: JSON.parse(JSON.stringify(p.items)) }); if (sb.snaps.length > 30) sb.snaps.shift(); }
function advance(it) { const sb = sbP(it), X = sbX(it); if (sb.fight) { toast('先打完这场仗'); return; } snap(it);
  if (isNight(it)) { if (!sb.nightDone) { night(it); if (sb.fight) { sb.nightDone = true; after(it); toast('夜里出事了'); return; } } sb.nightDone = false; sb.day++; sb.per = 0; for (const r of active(it)) { const st = stOf(it, r); if ((+st.hp || 0) > 0 && (+st.hp || 0) < maxOf(it, r, 'hp')) { sbD(it, r, { hp: 1 }, '睡了一夜'); feed(it, { k: 'stat', who: r, text: '睡了一夜，伤口好了一点：生命值 +1', to: [r] }); } } } else sb.per++;
  for (const r of active(it)) { sb.ap[r] = X.ap; delete sb.done[r]; }
  let tr = active(it).filter(r => sb.transit[r]);
  if (tr.length && tr.length === active(it).length) { const at = Math.min(...tr.map(r => sb.transit[r].at)); sb.day = Math.floor(at / X.periods.length); sb.per = at % X.periods.length; }
  for (const r of active(it).filter(r => sb.transit[r] && sb.transit[r].at <= nowAbs(it))) { const to = sb.transit[r].to; delete sb.transit[r]; sb.pos[r] = to; }
  for (const r of active(it).filter(r => !sb.transit[r])) { feed(it, { k: 'time', title: `${chOf(sb.day)} · ${perName(it)}`, to: [r] }); if (sb.per === 0) { const l = locOf(it, sb.pos[r]); if (l) feed(it, { k: 'say', loc: sb.pos[r], title: l.name, text: l.back || l.enter, to: [r] }); sb.visitT[r] = Date.now(); } }
  for (const r of tr.filter(r => !sb.transit[r])) arrive(it, r, sb.pos[r]);
  after(it); toast(`${chOf(sb.day)} · ${perName(it)}`); }

/* ---------- 战斗：按回合自动算 ---------- */
const weaponsOf = (it, role) => { const r = roleObj(it, role), X = sbX(it), inv = playOf(it).items[role] || [], ws = [...(r?.fight?.weapons || [])];
  for (const n of inv) { const w = X.itemWeapons?.[n]; if (w && !ws.some(x => x.name === w.name)) ws.push(w); } ws.push(X.weapons || { name: '拳脚', skill: '格斗（斗殴）', dmg: '1d3+db' }); return ws; };
function startFight(it, id, loc) { const sb = sbP(it), F = sbX(it).fights[id]; if (!F) return; if (sb.fight) { hostLog(it, `「${F.title}」没开打：已经有一场战斗在进行`); return; }
  const skip = new Set(Object.entries(F.skipIf || {}).filter(([f]) => sb.flags[f] != null).flatMap(([, ns]) => ns));
  const foes = (F.foes || []).filter(x => !skip.has(x.name)).map(x => { const j = x.join ? (typeof x.join === 'number' ? x.join : 1 + rollDice(x.join).total) : 0; return { ...x, key: rid(), max: x.hp, in: !j, at: j }; });
  sb.fight = { id, loc, round: 1, foes, pick: {}, grab: {}, fled: {}, esc: {}, aided: {}, stage: {}, log: [], chase: !!F.chase };
  const fs = fighters(it); feed(it, { k: 'fight', title: F.title, text: F.text || '战斗开始了！', loc, to: fs });
  if (F.note) hostLog(it, `【${F.title}】${F.note}`);
  if (F.san) fs.forEach(r => enqueueSan(it, r, F.san, F.title)); for (const f of foes.filter(x => x.in && x.san)) fs.forEach(r => enqueueSan(it, r, f.san, f.name));
  if (F.chase) fs.forEach(r => { sb.fight.stage[r] = 0; });
  hostLog(it, `战斗开始：${F.title}`); }
function fightPick(it, role, c) { const sb = sbP(it), F = sb.fight; if (!F || !fighters(it).includes(role) || sb.q[role]?.length) return;
  if (c.t === 'wait') { delete F.pick[role]; return after(it); } if ((+stOf(it, role).hp || 0) <= 0) return; F.pick[role] = c; after(it); }
function roundReady(it) { const sb = sbP(it), F = sb.fight; if (!F) return false; const fs = fighters(it).filter(r => (+stOf(it, r).hp || 0) > 0); return fs.length > 0 && fs.every(r => F.pick[r] && !sb.q[r]?.length); }
const pickFoe = (F, key) => F.foes.find(f => f.key === key && f.in && f.hp > 0) || F.foes.find(f => f.in && f.hp > 0);
function resolveRound(it) { const sb = sbP(it), F = sb.fight; if (!F) return; const X = sbX(it), D = X.fights[F.id], fs0 = fighters(it), lines = [], say = (t, r) => lines.push({ t, r });
  if (F.chase) return chaseRound(it);
  const order = [...fs0.filter(r => (+stOf(it, r).hp || 0) > 0).map(r => ({ r, dex: +roleObj(it, r)?.fight?.dex || 50 })), ...F.foes.filter(f => f.in && f.hp > 0).map(f => ({ f, dex: f.dex || 50 }))].sort((a, b) => b.dex - a.dex || (a.r ? -1 : 1));
  const dodgeOf = r => sbBase(it, r, { skill: '闪避' });
  for (const o of order) {
    if (o.r) { const r = o.r, c = F.pick[r] || { t: 'dodge' }; if ((+stOf(it, r).hp || 0) <= 0 || F.fled[r]) continue;
      if (c.t === 'atk') { const ws = weaponsOf(it, r), w = ws[+c.w] || ws[ws.length - 1], tg = pickFoe(F, c.foe); if (!tg) continue;
        const base = sbBase(it, r, { skill: w.skill }), roll = d100(), g = gradeOf(roll, base);
        if (!passOf(g, '常规')) { say(`${r} 用${w.name}攻击${tg.name}：${roll}/${base}，没打中。`, r); continue; }
        if (!w.gun && tg.dodge && !tg.still) { const dr = d100(), dg = gradeOf(dr, tg.dodge); if (passOf(dg, '常规') && gIdx(dg) >= gIdx(g)) { say(`${r} 用${w.name}攻击${tg.name}：${roll}/${base} ${g}——被${tg.name}躲开了（${dr}/${tg.dodge}）。`, r); continue; } }
        const db = roleObj(it, r)?.fight?.db || '', dm = rollDice(w.dmg, db); let dmg = gIdx(g) >= gIdx('极难成功') ? dm.max + (w.gun || /刀/.test(w.name) ? rollDice(w.dmg, db).total : 0) : dm.total;
        if (tg.gunMin && w.gun) dmg = dm.min; dmg = Math.max(0, dmg - (+tg.armor || 0)); tg.hp = Math.max(0, tg.hp - dmg);
        say(`${r} 用${w.name}攻击${tg.name}：${roll}/${base} ${g}，造成 ${dmg} 点伤害${tg.hp <= 0 ? `——${tg.name}倒下了！` : `（还剩 ${tg.hp}）`}`, r);
        if (tg.hp <= 0 && D.kills?.[tg.name]) applyOut(it, r, { flag: D.kills[tg.name] }, { loc: F.loc }); }
      else if (c.t === 'flee') { if (F.grab[r]) { say(`${r} 想逃，可是被缠住了，动不了！`, r); continue; } F.fled[r] = true; say(`${r} 逃离了战斗。`, r); }
      else if (c.t === 'aid') { const tr = c.who && fs0.includes(c.who) ? c.who : r; if (F.aided[tr]) { say(`${tr} 这场已经包扎过了。`, r); continue; } const base = sbBase(it, r, { skill: '急救' }), roll = d100();
        if (roll <= base) { F.aided[tr] = 1; const st = stOf(it, tr), was = +st.hp || 0, add = was <= 0 ? 1 - was : 1; sbD(it, tr, { hp: add }, '急救'); say(`${r} 给${tr === r ? '自己' : tr}急救：${roll}/${base} 成功，生命值 ${was}→${stOf(it, tr).hp}。`, r); }
        else say(`${r} 给${tr === r ? '自己' : tr}急救：${roll}/${base}，手忙脚乱没包扎好。`, r); }
      else if (c.t === 'free') { const fk = F.grab[r], fo = F.foes.find(f => f.key === fk); if (!fo) { delete F.grab[r]; continue; } const base = sbBase(it, r, { skill: '力量' }), roll = d100(), g = gradeOf(roll, base), fr = d100(), fg = gradeOf(fr, fo.str || 50);
        if (passOf(g, '常规') && gIdx(g) > gIdx(fg)) { delete F.grab[r]; say(`${r} 挣脱了${fo.name}：${roll}/${base} ${g}（对方 ${fg}）。`, r); } else say(`${r} 拼命挣扎，还是没挣开${fo.name}：${roll}/${base} ${g}（对方 ${fg}）。`, r); }
      else if (c.t === 'talk') { const tg = F.foes.find(f => f.key === c.foe && f.in && f.hp > 0 && f.talk); if (!tg) continue; const t = tg.talk, base = sbBase(it, r, { skill: t.skill }), lv = t.level || '常规', roll = d100(), g = gradeOf(roll, base);
        if (passOf(g, lv)) { tg.in = false; tg.left = true; say(`${r} 冲${tg.name}喊话：${roll}/${Math.floor(base / (LV[lv] || 1))} ${g}——${tg.name}扔下枪跑了！`, r); } else say(`${r} 冲${tg.name}喊话：${roll}/${Math.floor(base / (LV[lv] || 1))}，对方根本不听。`, r); }
      else if (c.t === 'x') { const x = (D.extra || []).find(e => e.id === c.id); if (!x) continue; say(`${r}：${x.label}`, r); const oc = x.out || {}; applyOut(it, r, { ...oc, fight: null }, { loc: F.loc, label: x.label }); if (oc.end) { endFight(it, 'stop', lines); return; } }
      else say(`${r} 全神戒备，随时准备闪开。`, r);
      continue; }
    const f = o.f; if (!f.in || f.hp <= 0) continue;
    for (const a of f.atk || []) { const held = Object.entries(F.grab).find(([r, k]) => k === f.key && fs0.includes(r) && !F.fled[r] && (+stOf(it, r).hp || 0) > 0);
      if (a.grab && held) { const r = held[0], gr = a.grab; if (gr.absorb) { giftUp(it, r, f.name); say(`${f.name}裹着 ${r}：${gr.text || ''}——山谷共鸣 +1。`, r); }
        else if (gr.drain) { const v = rollDice(gr.drain).total; (sb.mods[r] ||= {})[gr.stat || '力量'] = (sb.mods[r][gr.stat || '力量'] || 0) - v; say(`${f.name}缠着 ${r}，吸走了 ${v} 点${gr.stat || '力量'}。`, r); }
        else if (gr.dmg) { const ls = sbD(it, r, { hp: -gr.dmg }, f.name); say(`${f.name}裹着 ${r}，${gr.text || ''}：生命值 -${gr.dmg}${ls.some(x => x.includes('倒下')) ? '，倒下了！' : ''}`, r); }
        continue; }
      const ts = fs0.filter(r => !F.fled[r] && (+stOf(it, r).hp || 0) > 0); if (!ts.length) break; const r = ts[Math.floor(rnd() * ts.length)];
      const cover = a.gun && F.pick[r]?.t === 'dodge', roll = d100(cover ? -1 : 0), g = gradeOf(roll, a.skill); if (!passOf(g, '常规')) { say(`${f.name}的${a.name}${a.gun ? '朝' : '扑向'} ${r}${a.gun ? '开火' : ''}——落空了（${roll}/${a.skill}${cover ? '，' + short2(r) + '躲在掩体后面' : ''}）。`, r); continue; }
      if (!a.gun) { const bp = F.pick[r]?.t === 'dodge' ? 1 : 0, base = dodgeOf(r), dr = d100(bp), dg = gradeOf(dr, base);
        if (passOf(dg, '常规') && gIdx(dg) >= gIdx(g)) { say(`${f.name}的${a.name}扑向 ${r}：${r} 闪开了（${dr}/${base} ${dg}）。`, r); continue; } }
      if (a.grab) { F.grab[r] = f.key; const gr = a.grab; let t = `${f.name}的${a.name}抓住了 ${r}！${gr.text || ''}`; if (gr.dmg) { sbD(it, r, { hp: -gr.dmg }, f.name); t += `（生命值 -${gr.dmg}）`; } say(t, r); continue; }
      const dm = rollDice(a.dmg || '1d3'), dmg = gIdx(g) >= gIdx('极难成功') ? dm.max : dm.total, ls = sbD(it, r, { hp: -dmg }, f.name);
      say(`${f.name}的${a.name}击中了 ${r}：${roll}/${a.skill} ${g}，${dmg} 点伤害${ls.some(x => x.includes('倒下')) ? '——' + r + ' 倒下了！' : ''}`, r); } }
  for (const t of D.timer || []) if (t.round === F.round && (!t.ifAlive || F.foes.some(f => f.name === t.ifAlive && f.hp > 0))) { say(t.text || ''); applyOut(it, fs0[0], { flag: t.flag }, { loc: F.loc }); if (t.san) fs0.forEach(r => enqueueSan(it, r, t.san, D.title)); }
  for (const f of F.foes) if (f.in && f.hp > 0 && f.regen) { const was = f.hp; f.hp = Math.min(f.max, f.hp + f.regen); if (f.hp > was) say(`${f.name}身上的伤口蠕动着合拢了（+${f.hp - was}）。`); }
  for (const f of F.foes) if (!f.in && !f.left && f.at === F.round + 1) { f.in = true; say(`${f.name}赶到了！`); if (f.san) fs0.forEach(r => enqueueSan(it, r, f.san, f.name)); }
  F.log.push({ round: F.round, lines }); feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines: lines.map(x => x.t), to: fs0 });
  const alive = F.foes.filter(f => f.hp > 0 && !f.left && (f.in || f.at > F.round)), up = fighters(it).filter(r => (+stOf(it, r).hp || 0) > 0);
  for (const r of Object.keys(F.fled)) { if (F.fled[r] && fs0.includes(r) && D.flee) { delete F.grab[r]; moveTo(it, r, D.flee, { free: true }); } }
  if (!alive.length) return endFight(it, 'win');
  if (!up.length) return endFight(it, fighters(it).length ? 'lose' : 'fled');
  F.round++; F.pick = {}; }
function chaseRound(it) { const sb = sbP(it), F = sb.fight, D = sbX(it).fights[F.id], C = D.chase, rs = fighters(it).filter(r => (+stOf(it, r).hp || 0) > 0), lines = [];
  if (F.round > C.limit) { let boom = false; for (const r of rs) { const base = +stOf(it, r).luck || 0, roll = d100(); lines.push(`${r} 幸运检定：${roll}/${base} ${roll <= base ? '成功' : '失败'}`); if (roll > base) boom = true; }
    if (boom) { lines.push('炸药引爆了！'); for (const r of rs) { const st = F.stage[r] || 0, b = st >= C.stages.length - 1 ? C.boom.wall : C.boom.stuck; applyOut(it, r, b, { loc: F.loc, label: '爆炸' }); if (st >= C.stages.length - 1 && (+stOf(it, r).hp || 0) > 0) moveTo(it, r, C.out, { free: true }); else sb.out[r] = true; }
      feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines, to: rs }); return endFight(it, 'chase'); } }
  for (const r of rs) { const s = F.stage[r] || 0, stg = C.stages[s], base = sbBase(it, r, { skill: stg.skill }), roll = d100();
    if (roll <= base) { F.stage[r] = s + 1; if (F.stage[r] >= C.stages.length) { F.esc[r] = true; lines.push(`${r} 冲过了${stg.label}（${stg.skill} ${roll}/${base}）——逃出了洞口！`); moveTo(it, r, C.out, { free: true }); } else lines.push(`${r} 冲过了${stg.label}（${stg.skill} ${roll}/${base}），前面是${C.stages[s + 1].label}。`); }
    else lines.push(`${r} 在${stg.label}：${stg.skill} ${roll}/${base}——${C.fail || '被拖住了'}`); }
  feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines, to: rs });
  if (!fighters(it).length) return endFight(it, 'chase'); F.round++; F.pick = {}; }
function endFight(it, how, lines) { const sb = sbP(it), F = sb.fight, D = sbX(it).fights[F.id], fs = fighters(it).length ? fighters(it) : here(it, F.loc), all = [...new Set([...fs, ...Object.keys(F.fled), ...Object.keys(F.esc)])].filter(r => active(it).includes(r));
  if (lines?.length) feed(it, { k: 'round', title: `第 ${F.round} 轮`, lines: lines.map(x => x.t || x), to: all });
  sb.fight = null;
  if (how === 'win') applyOut(it, fs[0] || all[0], D.win || {}, { loc: F.loc, label: D.title });
  else if (how === 'lose') { feed(it, { k: 'event', title: '你们倒下了', text: '眼前一黑。接下来会发生什么，由主持人决定。', to: all }); hostLog(it, `「${D.title}」：所有人都倒下了，请主持人裁定（被俘、被救，或者结局）`); }
  else if (how === 'fled') feed(it, { k: 'res', text: '你们逃开了。', to: all });
  else if (how === 'chase') feed(it, { k: 'event', title: '轰——', text: '身后传来一声闷雷般的巨响，整座山都在发抖。', to: all });
  for (const f of F.foes) if (f.hp <= 0 && D.kills?.[f.name]) sb.flags[D.kills[f.name]] ??= nowAbs(it);
  hostLog(it, `战斗结束：${D.title}（${{ win: '胜', lose: '败', fled: '逃', chase: '逃亡结束', stop: '中止' }[how] || how}）`); }

/* ---------- 每次有动静：查事件、自动结算、同步 ---------- */
function after(it) { const sb = sbP(it);
  for (const [r, x] of Object.entries(sb.after)) if (!sb.q[r]?.length) { delete sb.after[r]; if (x.fight) startFight(it, x.fight, x.loc); }
  checkEvents(it);
  if (sb.fight && roundReady(it)) { clearTimeout(SBX.rt); SBX.rt = setTimeout(() => { if (sb.fight && roundReady(it)) { resolveRound(it); after(it); } }, 600); }
  if (!sb.over && sbRoles(it).length && sbRoles(it).every(r => sb.out[r])) endGame(it);
  persistSoon(); sbSync(it); }

/* ---------- 结局 ---------- */
function endGame(it) { const sb = sbP(it), X = sbX(it), E = X.end || {}, f = it.flow; if (sb.over) return; sb.fight = null;
  const texts = (E.texts || []).filter(x => sbOk(it, x.if)).map(x => x.text), rw = (E.rewards || []).filter(x => sbOk(it, x.if));
  const cards = {}; for (const r of sbRoles(it)) { const g = +stOf(it, r).gift || 0, tiers = f.endings?.byRole?.[r] || [];
    const t = tiers.find(x => (x.min == null || g >= x.min) && (x.max == null || g <= x.max)) || tiers[tiers.length - 1];
    const gain = []; if ((+stOf(it, r).hp || 0) > 0 && !sb.pf[r]?.['被埋在了山里'] && !sb.pf[r]?.['走入了母亲的怀抱']) for (const x of rw) { const v = rollDice(x.san).total; sbD(it, r, { san: v }, x.label); gain.push(`${x.label}：理智 +${v}`); }
    cards[r] = { title: t?.title || '', text: t?.text || '', gain }; }
  sb.over = { texts, epilogue: E.epilogue || '', cards, t: Date.now() };
  feed(it, { k: 'end', title: '结局', text: [E.epilogue, ...texts].filter(Boolean).join('\n\n'), to: sbRoles(it) });
  hostLog(it, '进入结局'); persistSoon(); sbSync(it); }

/* ---------- 开局 ---------- */
async function sbAsset(it, key) { const sb = sbP(it); if (sb.assets[key]) return sb.assets[key]; const src = it.flow.assets?.[key]; if (!src) return '';
  if (!/^data:/.test(src)) return (sb.assets[key] = src);
  try { const b = await (await fetch(src)).blob(), url = await api.upload(new File([b], key + '.jpg', { type: b.type || 'image/jpeg' })); sb.assets[key] = url; persistSoon(); sbSync(it); return url; } catch { return ''; } }
function sbInit(it) { const p = playOf(it); if (p.sbx) return p.sbx; const X = sbX(it), f = it.flow, roles = sbRoles(it);
  const st = X.start.find(s => s.roles.some(r => roles.includes(r))) || X.start[0];
  const sb = p.sbx = { day: st.day, per: st.per, line: st.line || '', pos: {}, ap: {}, done: {}, transit: {}, flags: {}, pf: {}, seen: {}, visitT: {}, lastLoc: {}, used: {}, acted: {}, clues: [], known: {}, feed: [], q: {}, after: {}, fight: null, fired: {}, evT: {}, sleep: {}, mods: {}, ft: {}, out: {}, left: {}, giftT: {}, aidT: {}, assets: {}, n: 0, snaps: [], over: null };
  for (const id of X.known || []) sb.known[id] = true; for (const [id, l] of Object.entries(X.locs)) if (l.known) sb.known[id] = true;
  const s0 = f.steps[0], say0 = (s0?.blocks || []).find(b => b.t === 'say'), vb = (s0?.blocks || []).findIndex(b => b.t === 'choice'), pick = vb >= 0 ? p.chosen[`${s0.id}#${vb}`] : null;
  if (say0) feed(it, { ch: '序幕', k: 'say', title: s0.title, text: say0.text, to: roles });
  if (pick != null) feed(it, { ch: '序幕', k: 'res', text: '你们决定先查：' + (s0.blocks[vb].options[pick]?.label || '').replace(/（.*?）/, ''), to: roles });
  for (const r of roles) { sb.pos[r] = st.loc; sb.ap[r] = X.ap; }
  feed(it, { k: 'time', title: `${chOf(sb.day)} · ${perName(it)}`, to: roles });
  for (const r of roles) arrive(it, r, st.loc);
  if (Object.keys(it.flow.assets || {}).length) for (const k of Object.keys(it.flow.assets)) sbAsset(it, k);
  persistSoon(); return sb; }
/* 后来入座的角色：放到大多数人所在的地方 */
function sbSeatNew(it) { const sb = sbP(it), X = sbX(it); for (const r of sbRoles(it)) if (!sb.pos[r]) { const cnt = {}; Object.values(sb.pos).forEach(l => { cnt[l] = (cnt[l] || 0) + 1; });
  const at = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || X.start[0].loc; sb.pos[r] = at; sb.ap[r] = X.ap; arrive(it, r, at); } }

/* ---------- 给每个玩家算画面 ---------- */
const eOut = (it, e) => { const sb = sbP(it), o = { i: e.i, k: e.k, ch: e.ch, title: e.title || '', text: e.text || '', who: e.who || '', per: sbX(it).periods[e.per] || '', loc: e.loc ? locOf(it, e.loc)?.name || '' : '' };
  if (e.k === 'roll') Object.assign(o, { roll: e.roll, tgt: e.tgt, g: e.g, ok: e.ok, bp: e.bp || 0 });
  if (e.k === 'img') o.src = sb.assets[e.img] || ''; if (e.lines) o.lines = e.lines; return o; };
function viewFor(it, role) { const sb = sbP(it), X = sbX(it), f = it.flow, p = playOf(it), st = stOf(it, role), loc = sb.pos[role], l = locOf(it, loc) || {}, r = roleObj(it, role);
  const mine = sb.feed.filter(e => e.to.includes(role)), chNow = chOf(sb.day), t0 = Math.max(sb.visitT[role] || 0, (mine.filter(e => e.ch === chNow)[0] || {}).t || 0);
  const scene = mine.filter(e => e.t >= t0 && e.ch === chNow), hist = [];
  for (const e of mine) { let c = hist[hist.length - 1]; if (!c || c.ch !== e.ch) hist.push(c = { ch: e.ch, secs: [] });
    const sec = e.k === 'say' && e.title ? e.title : e.k === 'time' ? e.title : null; let s = c.secs[c.secs.length - 1];
    if (!s || (sec && sec !== s.title)) c.secs.push(s = { title: sec || (e.loc ? locOf(it, e.loc)?.name : '') || c.ch, items: [] }); s.items.push(eOut(it, e)); }
  const q = sb.q[role]?.[0], F = sb.fight, inF = F && fighters(it).includes(role);
  const v = { on: true, ch: chNow, per: perName(it), day: sb.day, night: isNight(it),
    loc: { id: loc, name: l.name || '', area: l.area || '', zone: X.zones?.[l.zone] || '' },
    me: { role, hp: +st.hp || 0, hpMax: maxOf(it, role, 'hp'), san: +st.san || 0, sanMax: maxOf(it, role, 'san'), luck: +st.luck || 0, mp: +st.mp || 0, gift: +st.gift || 0,
      ap: sb.ap[role] || 0, apMax: X.ap, done: !!sb.done[role], out: !!sb.out[role], items: [...(p.items[role] || [])], tag: r?.tag || '', detail: r?.detail || '',
      transit: sb.transit[role] ? { to: locOf(it, sb.transit[role].to)?.name || '' } : null, mods: sb.mods[role] || {} },
    scene: scene.map(e => eOut(it, e)), hist,
    acts: inF ? [] : actsFor(it, role), go: inF ? [] : goFor(it, role), sleep: inF ? [] : sleepFor(it, role),
    pend: q ? { id: q.id, title: sbName(q.check), why: q.why || '', tgt: Math.floor(sbBase(it, role, q.check) / (LV[q.check.level || '常规'] || 1)), base: sbBase(it, role, q.check),
      level: q.check.level || '常规', failed: !!q.failed, roll: q.roll || 0, push: !!q.canPush, luck: q.luckCost || 0, hidden: !!q.check.hidden, bp: (+q.check.bp || 0) + (q.check.bpIf && sbOk(it, q.check.bpIf, role) ? 1 : 0) } : null,
    clues: sb.clues.map(c => ({ title: X.clues[c.id]?.title || '', text: X.clues[c.id]?.text || '', by: c.by, ch: chOf(c.day) })).reverse(),
    map: Object.entries(X.locs).filter(([id, x]) => x.zone === l.zone && visible(it, id)).map(([id, x]) => ({ id, name: x.name, area: x.area, x: x.x, y: x.y, here: id === loc,
      ppl: active(it).filter(o => sb.pos[o] === id && !sb.transit[o] && o !== role).map(o => o), seen: (sb.seen[role] || []).includes(id) })),
    party: sbRoles(it).filter(o => o !== role).map(o => ({ role: o, name: pname(it, o), loc: sb.transit[o] ? '在路上' : sb.out[o] ? '已离开' : locOf(it, sb.pos[o])?.name || '', with: sb.pos[o] === loc && !sb.transit[o], hp: +stOf(it, o).hp || 0 })),
    wait: waitingFor(it).filter(o => o !== role).map(o => o), over: sb.over ? { texts: sb.over.texts, epilogue: sb.over.epilogue, card: sb.over.cards[role] || null } : null };
  if (inF) { const D = X.fights[F.id]; v.fight = { title: D.title, round: F.round, chase: F.chase, foes: F.foes.filter(x => x.in || x.hp <= 0 || x.left).map(x => ({ key: x.key, name: x.name, hp: x.hp, max: x.max, dead: x.hp <= 0, left: !!x.left, talk: !!x.talk })),
    picked: F.pick[role] || null, grabbed: !!F.grab[role], down: (+st.hp || 0) <= 0, weapons: weaponsOf(it, role).map((w, i) => ({ i, name: w.name, val: sbBase(it, role, { skill: w.skill }) })),
    allies: fighters(it).map(o => ({ role: o, hp: +stOf(it, o).hp || 0, max: maxOf(it, o, 'hp'), picked: !!F.pick[o] })), extra: (D.extra || []).map(e => ({ id: e.id, label: e.label })),
    stage: F.chase ? { at: F.stage[role] || 0, list: D.chase.stages.map(s => s.label), limit: D.chase.limit } : null,
    log: F.log.slice(-3).map(x => ({ round: x.round, lines: x.lines.map(y => y.t) })) }; }
  return v; }
function sbSync(it) { clearTimeout(SBX.t); SBX.t = setTimeout(() => { if (!sbOn(it) || !sbP(it) || S.cur !== it) return; sbSeatNew(it); const views = {}; for (const r of sbRoles(it)) views[r] = viewFor(it, r);
  post('/api/sbx', { views }).catch(() => {}); renderSbx(it); }, 120); }

/* ======================= 主持人面板 ======================= */
const H = (tag, cls, kids) => { const n = el(tag, cls); for (const k of arr(kids)) if (k != null && k !== false) n.append(k); return n; };
function sbxPane(it) { const p = el('section', 'pane sbx'); p.id = 'sbxpane'; p.append(el('div', 'sbx__body')); return p; }
function renderSbx(it) { const pane = $('#sbxpane'); if (!pane || !sbP(it)) return; const sb = sbP(it), X = sbX(it), body = pane.querySelector('.sbx__body'), keep = body.scrollTop;
  const head = el('div', 'sbx__head'), ttl = H('div', 'sbx__when', [el('b', '', chOf(sb.day)), el('span', '', perName(it))]);
  const wait = waitingFor(it), adv = btn('btn btn--primary sbx__adv', isNight(it) ? '天亮' : `推进到${X.periods[(sb.per + 1) % X.periods.length]}`);
  if (sb.fight || sb.over) adv.disabled = true; else if (wait.length) cf(adv, `还有 ${wait.length} 人没行动完，确认推进`, () => advance(it)); else adv.addEventListener('click', () => advance(it));
  const undo = btn('ghost sbx__undo', '回到本时段开始'); if (sb.snaps.length) cf(undo, '确认撤回这个时段', () => undoSnap(it)); else undo.disabled = true;
  const endB = btn('ghost sbx__end', sb.over ? '已进入结局' : '进入结局'); if (sb.over) endB.disabled = true; else cf(endB, '确认进入结局', () => endGame(it));
  head.append(ttl, el('span', 'sbx__wait', sb.over ? '结局' : wait.length ? `等 ${wait.map(r => short2(r)).join('、')}` : '所有人都行动完了'), adv, undo, endB);
  const kids = [head];
  if (sb.fight) kids.push(fightBox(it));
  const groups = el('div', 'sbx__groups'), byLoc = {};
  for (const r of sbRoles(it)) { const k = sb.out[r] ? '@out' : sb.transit[r] ? '@road' : sb.pos[r]; (byLoc[k] ||= []).push(r); }
  for (const [loc, rs] of Object.entries(byLoc)) groups.append(groupCard(it, loc, rs));
  kids.push(groups, mapBox(it), clueBox(it), flagBox(it), logBox(it));
  body.replaceChildren(...kids); body.scrollTop = keep; }
const short2 = n => n.split(/[·“]/)[0];
function groupCard(it, loc, rs) { const sb = sbP(it), X = sbX(it), l = locOf(it, loc), c = el('article', 'sbg');
  const h = el('div', 'sbg__h'); h.append(el('b', '', loc === '@out' ? '已离开' : loc === '@road' ? '在路上' : l?.name || loc), el('span', '', l?.area || ''));
  const ppl = el('div', 'sbg__ppl');
  for (const r of rs) { const st = stOf(it, r), q = sb.q[r]?.[0], chip = el('div', 'sbp' + (sb.done[r] ? ' is-done' : '') + ((+st.hp || 0) <= 0 ? ' is-down' : ''));
    const dots = el('span', 'sbp__ap'); for (let i = 0; i < X.ap; i++) dots.append(el('i', i < (sb.ap[r] || 0) ? 'on' : ''));
    chip.append(el('b', '', short2(r)), el('span', 'sbp__n', pname(it, r) || '未入座'), dots, el('span', 'sbp__st', `生命 ${st.hp ?? '?'} · 理智 ${st.san ?? '?'} · 共鸣 ${st.gift ?? 0}`));
    if (q) chip.append(el('span', 'sbp__q', `${q.failed ? '失败待定：' : '待掷：'}${sbName(q.check)}`));
    if (sb.transit[r]) chip.append(el('span', 'sbp__q', '→ ' + (locOf(it, sb.transit[r].to)?.name || '')));
    const tools = el('div', 'sbp__tools');
    const mv = el('select', 'sbp__mv'); mv.append(new Option('移到…', '')); for (const [id, x] of Object.entries(X.locs)) if (sb.known[id]) mv.append(new Option(x.name, id));
    mv.addEventListener('change', () => { if (!mv.value) return; snapOnce(it); moveTo(it, r, mv.value, { free: true }); hostLog(it, `主持人把 ${r} 移到了${locOf(it, mv.value).name}`); after(it); });
    tools.append(mv);
    if (!sb.done[r] && !sb.out[r]) tools.append(cf(btn('mini-b mini-b--ghost', '替他结束时段'), '确认', () => { sb.done[r] = true; after(it); }));
    if (q) tools.append(cf(btn('mini-b mini-b--ghost', '替他掷'), '确认替他掷', () => doRoll(it, r, q.failed ? 'accept' : '')));
    if (sb.out[r] && !sb.over) tools.append(cf(btn('mini-b mini-b--ghost', '让他回来'), '确认', () => { delete sb.out[r]; delete sb.left[r]; after(it); }));
    chip.append(tools); ppl.append(chip); }
  c.append(h, ppl);
  if (l) { const recent = sb.feed.filter(e => e.loc === loc && e.k !== 'time').slice(-10), ol = el('ol', 'sbg__feed');
    for (const e of recent) ol.append(feedLi(it, e)); c.append(ol);
    const notes = [l.note, ...(l.npcs || []).map(n => X.npcs[n]).filter(Boolean).map(n => `【${n.name}】${n.desc || ''}${n.note ? '\n' + n.note : ''}`)].filter(Boolean);
    if (notes.length) { const d = el('details', 'sbg__note'); d.append(el('summary', '', '主持资料'), el('pre', '', notes.join('\n\n'))); if (SBX.open[loc]) d.open = true; d.addEventListener('toggle', () => { SBX.open[loc] = d.open; }); c.append(d); }
    const tools = el('div', 'sbg__tools'), ta = el('textarea', 'sbg__say'); ta.rows = 2; ta.placeholder = '对这里的人说……'; ta.value = SBX.hostSel['say:' + loc] || ''; ta.addEventListener('input', () => { SBX.hostSel['say:' + loc] = ta.value; });
    const send = btn('mini-b', '发给这里', () => { const t = ta.value.trim(); if (!t) return; feed(it, { k: 'host', title: '主持人', text: t, loc, to: here(it, loc), pub: true }); SBX.hostSel['say:' + loc] = ''; after(it); toast('已发送'); });
    const evs = el('select', 'sbg__ev'); evs.append(new Option('触发事件…', ''));
    for (const [id, ev] of Object.entries(X.events)) if (ev.manual || (!ev.night && !sb.fired[id])) evs.append(new Option((ev.manual ? '★ ' : '') + ev.title, id));
    evs.addEventListener('change', () => { const id = evs.value; if (!id) return; evs.value = ''; snapOnce(it); fireEvent(it, id, loc, true); after(it); });
    const fs = el('select', 'sbg__ev'); fs.append(new Option('开始战斗…', '')); for (const [id, F] of Object.entries(X.fights)) fs.append(new Option(F.title, id));
    fs.addEventListener('change', () => { const id = fs.value; if (!id) return; fs.value = ''; snapOnce(it); startFight(it, id, loc); after(it); });
    const cs = el('select', 'sbg__ev'); cs.append(new Option('给线索…', '')); for (const [id, x] of Object.entries(X.clues)) if (!sb.clues.some(c2 => c2.id === id)) cs.append(new Option(x.title, id));
    cs.addEventListener('change', () => { const id = cs.value; if (!id) return; cs.value = ''; addClue(it, id, ''); after(it); });
    tools.append(ta, send, evs, fs, cs); c.append(tools); }
  return c; }
const KLABEL = { say: '到达', res: '', do: '行动', roll: '检定', clue: '线索', map: '地图', go: '移动', event: '事件', fight: '战斗', round: '战斗', stat: '数值', secret: '暗', item: '物品', time: '时间', host: '主持', img: '图', end: '结局' };
function feedLi(it, e) { const li = el('li', 'sbf sbf--' + e.k); const who = e.who ? short2(e.who) : '';
  if (e.k === 'go') li.classList.add('is-dim');
  let t = e.k === 'roll' ? `${sbName({ title: e.title })}：${e.roll}/${e.tgt} ${e.g}` : e.k === 'round' ? `${e.title}：${(e.lines || []).join(' / ')}` : e.k === 'clue' ? `${e.title}` : e.k === 'say' ? `${e.title}` : e.text || e.title || '';
  li.append(el('span', 'sbf__k', KLABEL[e.k] ?? e.k)); if (who) li.append(el('b', '', who)); li.append(el('span', 'sbf__t', t.length > 160 ? t.slice(0, 160) + '…' : t)); return li; }
function fightBox(it) { const sb = sbP(it), F = sb.fight, D = sbX(it).fights[F.id], box = el('section', 'sbfight');
  box.append(H('div', 'sbfight__h', [el('b', '', D.title), el('span', '', `第 ${F.round} 轮 · ${locOf(it, F.loc)?.name || ''}`)]));
  if (!F.chase) { const fl = el('div', 'sbfight__foes'); for (const f of F.foes) { const row = el('div', 'sbfoe' + (f.hp <= 0 ? ' is-dead' : '') + (!f.in ? ' is-wait' : ''));
      const bar = el('span', 'sbfoe__bar'), fill = el('i'); fill.style.width = Math.max(0, f.hp / f.max * 100) + '%'; bar.append(fill);
      row.append(el('b', '', f.name), bar, el('span', 'sbfoe__n', f.left ? '跑了' : !f.in ? `第 ${f.at} 轮到` : `${f.hp}/${f.max}`),
        btn('mini-b mini-b--ghost', '−', () => { f.hp = Math.max(0, f.hp - 1); after(it); }), btn('mini-b mini-b--ghost', '+', () => { f.hp = Math.min(f.max, f.hp + 1); after(it); }),
        ...(!f.in && !f.left ? [btn('mini-b mini-b--ghost', '现在到', () => { f.in = true; after(it); })] : []));
      fl.append(row); } box.append(fl); }
  const ws = fighters(it).map(r => `${short2(r)}${F.pick[r] ? '✓' : '…'}`).join('　'); box.append(el('p', 'sbfight__who', ws));
  if (F.log.length) box.append(el('pre', 'sbfight__log', F.log.slice(-2).map(x => `第 ${x.round} 轮\n` + x.lines.map(y => '· ' + y.t).join('\n')).join('\n')));
  const act = el('div', 'sbfight__act');
  act.append(cf(btn('btn btn--primary', '立即结算本轮'), '没选的按闪避处理', () => { resolveRound(it); after(it); }),
    cf(btn('ghost', '我方胜'), '确认我方胜', () => { endFight(it, 'win'); after(it); }), cf(btn('ghost', '中止战斗'), '确认中止', () => { endFight(it, 'stop'); after(it); }));
  box.append(act); return box; }
function mapBox(it) { const sb = sbP(it), X = sbX(it), d = el('details', 'sbmap'); d.open = SBX.open['@map'] ?? true; d.addEventListener('toggle', () => { SBX.open['@map'] = d.open; });
  d.append(el('summary', '', '地图'));
  const zones = [...new Set(Object.values(X.locs).map(l => l.zone))];
  for (const z of zones) { const ls = Object.entries(X.locs).filter(([id, l]) => l.zone === z && sb.known[id]); if (!ls.length) continue;
    const g = el('div', 'sbmap__z'); g.append(el('b', '', X.zones?.[z] || z));
    const grid = el('div', 'sbmap__g'); for (const [id, l] of ls) { const ppl = active(it).filter(r => sb.pos[r] === id && !sb.transit[r]); const n = el('div', 'sbmap__n' + (ppl.length ? ' is-on' : ''));
      n.append(el('span', '', l.name), ...ppl.map(r => el('i', '', short2(r)))); grid.append(n); }
    g.append(grid); d.append(g); }
  return d; }
function clueBox(it) { const sb = sbP(it), X = sbX(it), d = el('details', 'sbclue'); d.open = !!SBX.open['@clue']; d.addEventListener('toggle', () => { SBX.open['@clue'] = d.open; });
  d.append(el('summary', '', `线索本 · ${sb.clues.length} / ${Object.keys(X.clues).length}`));
  const ol = el('ol'); for (const c of sb.clues) ol.append(H('li', '', [el('b', '', X.clues[c.id]?.title || c.id), el('span', '', c.by ? ' · ' + short2(c.by) : '')])); d.append(ol); return d; }
function flagBox(it) { const sb = sbP(it), d = el('details', 'sbflag'); d.open = !!SBX.open['@flag']; d.addEventListener('toggle', () => { SBX.open['@flag'] = d.open; });
  d.append(el('summary', '', '已经发生的事')); const w = el('div', 'sbflag__w');
  for (const f of Object.keys(sb.flags).filter(f => !f.startsWith('找到:'))) w.append(cf(btn('chipx', f), '撤掉这条？', () => { delete sb.flags[f]; after(it); }));
  const notes = el('details', 'sbg__note'); notes.append(el('summary', '', '控场总则'), el('pre', '', (sbX(it).notes || []).join('\n\n'))); d.append(w, notes); return d; }
function logBox(it) { const sb = sbP(it), d = el('details', 'sblog'); d.open = !!SBX.open['@log']; d.addEventListener('toggle', () => { SBX.open['@log'] = d.open; });
  d.append(el('summary', '', '完整记录')); const ol = el('ol', 'sbg__feed'); for (const e of sb.feed.slice(-200).reverse()) ol.append(feedLi(it, e)); d.append(ol); return d; }
function snapOnce(it) { const sb = sbP(it); if (!sb.snaps.length || Date.now() - sb.snaps[sb.snaps.length - 1].t > 1000) snap(it); }
function undoSnap(it) { const sb = sbP(it), s = sb.snaps.pop(); if (!s) return; const p = playOf(it), snaps = sb.snaps;
  p.sbx = { ...s.sb, feed: sb.feed.filter(e => e.i <= (s.sb.feedN ?? Infinity)), snaps }; p.stats = s.stats; p.items = s.items; it.flow.roles.forEach(r => bump(it, r.name)); hostLog(it, `回到「${s.label}」开始`); after(it); toast('已撤回到 ' + s.label); }
const SB_KEYS = { pos: {}, ap: {}, done: {}, transit: {}, flags: {}, pf: {}, seen: {}, visitT: {}, lastLoc: {}, used: {}, acted: {}, clues: [], known: {}, feed: [], q: {}, after: {}, fired: {}, evT: {}, sleep: {}, mods: {}, ft: {}, out: {}, left: {}, giftT: {}, aidT: {}, assets: {}, snaps: [] };
function sbEnter(it) { if (!sbP(it)) sbInit(it); const sb = sbP(it); for (const [k, v] of Object.entries(SB_KEYS)) if (sb[k] == null || typeof sb[k] !== 'object') sb[k] = JSON.parse(JSON.stringify(v)); after(it); }
