/* 自由调查（sandbox）玩家画面：章节标题钉在最上面；当前地点的剧情往下排，要做的事接在剧情最后；历史按章节分开。
   画面由主持人页面算好（type:"sbx"），这里只负责显示和把点击发回去（/api/act）。 */
/* global $, el, gsap, pid, name, toast, DiceFX, RM, navigator */
const SV = { v: null, tab: 'scene', seen: 0, sceneKey: '', busy: false, open: {}, rolled: new Set(), first: true };
const sx = (tag, cls, kids) => { const n = el(tag, cls); for (const k of [].concat(kids ?? [])) if (k != null && k !== false) n.append(k); return n; };
const sbBtn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', e => { if (b.disabled) return; fn(e); }); return b; };
const shortN = n => String(n || '').split(/[·“]/)[0];
async function sbSend(a, b) { if (SV.busy) return; SV.busy = true; if (b) { b.classList.add('is-wait'); b.disabled = true; }
  try { const r = await fetch('/api/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: pid, a }) }); if (!r.ok) toast('没发出去，再点一次'); }
  catch { toast('没连上，稍后再试'); }
  setTimeout(() => { SV.busy = false; if (b) { b.classList.remove('is-wait'); b.disabled = false; } }, 700); navigator.vibrate?.(12); }
function sbxSet(v) { const was = SV.v; SV.v = v; if (!v) return; if ($('#v-sbx') && !$('#v-sbx').hidden) sbxRender(was); }
function sbxRender(was) { const v = SV.v, root = $('#v-sbx'); if (!v || !root) return;
  document.documentElement.style.setProperty('--toph', ($('.top')?.offsetHeight || 54) + 'px');
  if (!root.dataset.built) { root.dataset.built = '1'; root.append(sx('header', 'sbh', null), sx('div', 'sbm', [sx('section', 'sbs', [sx('ol', 'sbs__list'), sx('div', 'sbs__now')]), sx('aside', 'sbr', [sx('nav', 'sbr__tabs'), sx('div', 'sbr__body')])]), sx('nav', 'sbtab')); }
  head(v); scene(v, was); now(v); side(v); tabs(v);
  if (v.over) ending(v); }
/* —— 顶部：章节 · 时段 · 地点 · 行动次数 · 生命 / 理智 —— */
function head(v) { const h = $('#v-sbx .sbh'), me = v.me, prev = h.dataset.ch;
  const bar = (k, a, m) => { const w = sx('span', 'sbh__bar sbh__bar--' + k, [el('b', '', k === 'hp' ? '生命' : '理智'), sx('span', 'sbh__track', sx('i', '', null)), el('span', 'sbh__n', `${a}/${m}`)]); w.querySelector('i').style.width = Math.max(0, Math.min(100, a / Math.max(1, m) * 100)) + '%'; return w; };
  const ap = sx('span', 'sbh__ap', null); for (let i = 0; i < me.apMax; i++) ap.append(el('i', i < me.ap ? 'on' : '')); ap.title = `这个时段还能做 ${me.ap} 件事`;
  h.replaceChildren(sx('div', 'sbh__t', [el('b', 'sbh__ch', v.ch), el('span', 'sbh__per' + (v.night ? ' is-night' : ''), v.per)]),
    sx('div', 'sbh__loc', [el('b', '', me.transit ? '在路上' : v.loc.name), el('span', '', me.transit ? '前往' + me.transit.to : v.loc.area)]),
    sx('div', 'sbh__me', [ap, bar('hp', me.hp, me.hpMax), bar('san', me.san, me.sanMax)]));
  if (prev && prev !== v.ch + v.per && !RM) { gsap.fromTo('#v-sbx .sbh__t', { y: -14, opacity: 0, scale: 1.2 }, { y: 0, opacity: 1, scale: 1, duration: .9, ease: 'expo.out' }); }
  h.dataset.ch = v.ch + v.per; }
/* —— 现场：只放这一章、到了这个地点以后的事 —— */
function entryEl(e, mine) { const li = el('li', 'sbe sbe--' + e.k); li.dataset.i = e.i;
  const who = e.who ? (e.who === SV.v.me.role ? '你' : shortN(e.who)) : '';
  if (e.k === 'say') li.append(sx('div', 'sbe__card', [e.title ? el('h3', '', e.title) : null, el('p', '', e.text)]));
  else if (e.k === 'time') li.append(el('span', 'sbe__time', e.title));
  else if (e.k === 'do') li.append(el('span', 'sbe__do', `${who}：${e.text}`));
  else if (e.k === 'roll') { const c = sx('div', 'sbe__roll' + (e.ok ? ' is-ok' : ' is-bad'), [el('span', '', `${who} · ${e.title}`), el('b', '', String(e.roll)), el('span', '', `目标 ≤ ${e.tgt}`), el('em', '', e.g)]); li.append(c); }
  else if (e.k === 'clue') li.append(sx('div', 'sbe__clue', [el('span', 'sbe__tag', '新线索' + (who ? ' · ' + who + '发现' : '')), el('h4', '', e.title), el('p', '', e.text)]));
  else if (e.k === 'map') li.append(el('span', 'sbe__map', e.text));
  else if (e.k === 'go' || e.k === 'item') li.append(el('span', 'sbe__go', e.text.replace(SV.v.me.role, '你')));
  else if (e.k === 'event' || e.k === 'fight' || e.k === 'end') li.append(sx('div', 'sbe__ev', [e.title ? el('h3', '', e.title) : null, el('p', '', e.text)]));
  else if (e.k === 'round') li.append(sx('div', 'sbe__round', [el('b', '', e.title), sx('ul', '', (e.lines || []).map(t => el('li', '', t)))]));
  else if (e.k === 'stat') li.append(el('span', 'sbe__stat', e.text));
  else if (e.k === 'secret') li.append(el('p', 'sbe__secret', e.text));
  else if (e.k === 'host') li.append(sx('div', 'sbe__host', [el('b', '', '主持人'), el('p', '', e.text)]));
  else if (e.k === 'img') { const im = el('img', 'sbe__img'); im.src = e.src; im.alt = '地图'; im.loading = 'lazy'; im.addEventListener('click', () => window.open(e.src, '_blank')); li.append(im); }
  else li.append(sx('p', 'sbe__res', [who && e.k === 'res' && e.who !== SV.v.me.role ? el('b', '', who + '　') : null, e.text]));
  return li; }
function scene(v, was) { const ol = $('#v-sbx .sbs__list'), key = v.ch + '|' + v.loc.id + '|' + (v.scene[0]?.i ?? '');
  const fresh = key !== SV.sceneKey; SV.sceneKey = key;
  const have = new Set([...ol.children].map(x => +x.dataset.i)), add = [];
  if (fresh) ol.replaceChildren();
  for (const e of v.scene) if (fresh || !have.has(e.i)) { const n = entryEl(e); ol.append(n); if (e.i > SV.seen) add.push(n); }
  const newest = Math.max(SV.seen, ...v.scene.map(e => e.i), 0);
  for (const e of v.scene) if (e.k === 'roll' && e.who === v.me.role && e.i > SV.seen && !SV.first && !SV.rolled.has(e.i)) { SV.rolled.add(e.i); window.DiceFX?.throw({ expr: '1d100', rolls: [e.roll], total: e.roll, level: e.g, skill: e.tgt, who: '你', label: e.title, bp: e.bp || 0 }, { small: false }); }
  if (add.length && !RM && !SV.first) { gsap.fromTo(add, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .6, stagger: .08, ease: 'expo.out', clearProps: 'transform,opacity' });
    if (SV.tab === 'scene' || innerWidth >= 960) setTimeout(() => add[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80); }
  if (add.some(n => n.matches('.sbe--clue'))) navigator.vibrate?.([20, 30, 20]);
  SV.seen = newest; SV.first = false; }
/* —— 接在剧情最后：掷骰卡 / 战斗 / 能做的事 —— */
function now(v) { const box = $('#v-sbx .sbs__now'), kids = [], me = v.me;
  if (v.over) { box.replaceChildren(); return; }
  if (me.out) { box.replaceChildren(sx('div', 'sbn__wait', el('p', '', '你已经离开了这场调查。'))); return; }
  if (me.transit) { box.replaceChildren(sx('div', 'sbn__wait', [el('b', '', '在路上'), el('p', '', `正在前往${me.transit.to}，到了会告诉你。`)])); return; }
  if (v.pend) kids.push(pendCard(v.pend));
  else if (me.hp <= 0 && !v.fight) kids.push(sx('div', 'sbn__wait', [el('b', '', '你倒下了'), el('p', '', '等同伴来给你包扎伤口。')]));
  else if (v.fight) kids.push(fightCard(v));
  else {
    const free = v.acts.filter(a => !a.group), npcs = {}; v.acts.filter(a => a.group).forEach(a => (npcs[a.group] ||= []).push(a));
    if (free.length) kids.push(sx('section', 'sbn__sec', [el('h4', '', '在这里你可以'), sx('div', 'sbn__acts', free.map(actBtn))]));
    for (const [n, as] of Object.entries(npcs)) kids.push(sx('section', 'sbn__sec sbn__sec--npc', [el('h4', '', '和' + n + '说话'), sx('div', 'sbn__topics', as.map(actBtn))]));
    if (v.sleep.length) kids.push(sx('section', 'sbn__sec sbn__sec--night', [el('h4', '', '夜深了，今晚睡在哪儿'), sx('div', 'sbn__acts', v.sleep.map(s => sbBtn('sba', s.label, e => sbSend({ k: 'sleep', id: s.id }, e.currentTarget))))]));
    if (v.go.length) kids.push(sx('section', 'sbn__sec sbn__sec--go', [el('h4', '', '去别处'), sx('div', 'sbn__go', v.go.map(g => { const b = sbBtn('sbg2' + (g.far ? ' is-far' : ''), null, e => { if (g.far && !b.dataset.arm) { b.dataset.arm = '1'; b.querySelector('small').textContent = '再点一次确认'; setTimeout(() => { delete b.dataset.arm; b.querySelector('small').textContent = g.area || ''; }, 3000); return; } sbSend({ k: 'go', id: g.id }, e.currentTarget); });
      b.append(el('b', '', g.name), el('small', '', g.off || g.area || '')); if (g.off) { b.disabled = true; b.title = g.off; } return b; }))]));
    const foot = sx('div', 'sbn__foot', null);
    if (me.done && !v.night) foot.append(el('span', 'sbn__wtxt', v.wait.length ? `等${v.wait.map(shortN).join('、')}……` : '等主持人推进时间'), me.ap > 0 ? sbBtn('ghost2', '我还要做点什么', e => sbSend({ k: 'resume' }, e.currentTarget)) : null);
    else if (me.done) foot.append(el('span', 'sbn__wtxt', v.wait.length ? `等${v.wait.map(shortN).join('、')}睡下……` : '天快亮了'));
    else if (!v.night) foot.append(el('span', 'sbn__wtxt', me.ap ? `这个时段还能做 ${me.ap} 件事` : '这个时段的事做完了'), sbBtn('ghost2', me.ap ? '这个时段就这样' : '等其他人', e => sbSend({ k: 'end' }, e.currentTarget)));
    kids.push(foot); }
  box.replaceChildren(...kids); }
function actBtn(a) { const b = sbBtn('sba' + (a.group ? ' sba--topic' : ''), null, e => sbSend({ k: 'do', key: a.key }, e.currentTarget));
  b.append(el('b', '', a.label)); const sub = [a.sub, a.cost ? `花 ${a.cost} 次行动` : ''].filter(Boolean).join(' · '); if (sub || a.off) b.append(el('small', '', a.off || sub));
  if (a.off) { b.disabled = true; b.classList.add('is-off'); } return b; }
function pendCard(p) { const c = sx('section', 'sbn__roll' + (p.failed ? ' is-failed' : ''), [el('span', 'sbn__rk', p.failed ? '没过' : '轮到你掷骰'), el('h3', '', p.title), p.why ? el('p', '', p.why) : null,
  el('p', 'sbn__tgt', `掷 1～100，不超过 ${p.tgt} 就成功${p.level !== '常规' ? `（${p.level}：技能 ${p.base} 的${p.level === '困难' ? '一半' : '五分之一'}）` : ''}${p.bp ? '，多一颗奖励骰' : ''}`)]);
  if (!p.failed) { const b = sbBtn('sbn__die', null, e => { sbSend({ k: 'roll' }, e.currentTarget); if (!RM) gsap.fromTo(e.currentTarget, { rotation: -12, scale: .9 }, { rotation: 0, scale: 1, duration: .8, ease: 'elastic.out(1,.4)' }); }); b.append(el('span', '', '掷骰')); c.append(b); }
  else { c.append(el('p', 'sbn__got', `你掷出了 ${p.roll}。`)); const row = sx('div', 'sbn__opts', null);
    if (p.push) row.append(sbBtn('sba sba--push', '孤注一掷：再掷一次（再失败后果更糟）', e => sbSend({ k: 'roll', how: 'push' }, e.currentTarget)));
    if (p.luck) row.append(sbBtn('sba', `花 ${p.luck} 点幸运，改成成功`, e => sbSend({ k: 'roll', how: 'luck' }, e.currentTarget)));
    row.append(sbBtn('sba', '就这样吧', e => sbSend({ k: 'roll', how: 'accept' }, e.currentTarget))); c.append(row); }
  return c; }
function fightCard(v) { const F = v.fight, c = sx('section', 'sbn__fight', [sx('div', 'sbn__fh', [el('b', '', F.title), el('span', '', `第 ${F.round} 轮`)])]);
  if (F.chase) { const st = F.stage, path = sx('div', 'sbn__path', st.list.map((n, i) => el('span', i < st.at ? 'done' : i === st.at ? 'on' : '', n)));
    c.append(path, el('p', 'sbn__hint', F.round > st.limit ? '三轮已过——每一轮都要先过幸运检定！' : `第 ${F.round} / ${st.limit} 轮。往外冲！`));
    if (F.picked) c.append(el('p', 'sbn__hint', '等其他人……')); else c.append(sbBtn('sbn__die', '冲！', e => sbSend({ k: 'fight', c: { t: 'run' } }, e.currentTarget)));
    return c; }
  c.append(sx('div', 'sbn__foes', F.foes.map(f => { const r = sx('div', 'sbn__foe' + (f.dead ? ' is-dead' : f.left ? ' is-left' : ''), [el('b', '', f.name), sx('span', 'sbn__fbar', el('i', '', null)), el('span', '', f.dead ? '倒下' : f.left ? '跑了' : `${f.hp}/${f.max}`)]);
    r.querySelector('i').style.width = Math.max(0, f.hp / f.max * 100) + '%'; return r; })));
  if (F.log.length) { const last = F.log[F.log.length - 1]; c.append(sx('div', 'sbn__flog', [el('b', '', `第 ${last.round} 轮`), sx('ul', '', last.lines.map(t => el('li', '', t)))])); }
  if (F.down) { c.append(el('p', 'sbn__hint', '你倒下了，等同伴来救你。')); return c; }
  if (F.picked) { c.append(el('p', 'sbn__hint', `你这一轮：${pickTxt(F, F.picked)}。等其他人……`), sbBtn('ghost2', '改主意', e => sbSend({ k: 'fight', c: { t: 'wait' } }, e.currentTarget))); return c; }
  const live = F.foes.filter(f => !f.dead && !f.left), pick = c2 => e => sbSend({ k: 'fight', c: c2 }, e.currentTarget);
  const sec = (t, kids) => sx('div', 'sbn__fsec', [el('h5', '', t), sx('div', 'sbn__acts', kids)]);
  if (F.grabbed) c.append(sec('你被缠住了', [sbBtn('sba sba--hot', '挣脱（力量对抗）', pick({ t: 'free' }))]));
  for (const w of F.weapons) if (live.length) c.append(sec(`用${w.name}攻击（${w.val}）`, live.map(f => sbBtn('sba', f.name, pick({ t: 'atk', w: w.i, foe: f.key })))));
  const more = [sbBtn('sba', '闪避 / 找掩护（近身闪避多一颗奖励骰，对方开枪多一颗惩罚骰）', pick({ t: 'dodge' })), sbBtn('sba', '逃跑', pick({ t: 'flee' }))];
  const hurt = F.allies.filter(a => a.hp < a.max); for (const a of hurt) more.push(sbBtn('sba', `急救${a.role === v.me.role ? '自己' : shortN(a.role)}（${a.hp}/${a.max}）`, pick({ t: 'aid', who: a.role })));
  for (const f of live.filter(f => f.talk)) more.push(sbBtn('sba', `劝${f.name}别打了`, pick({ t: 'talk', foe: f.key })));
  for (const x of F.extra) more.push(sbBtn('sba', x.label, pick({ t: 'x', id: x.id })));
  c.append(sec('或者', more));
  const w = F.allies.filter(a => !a.picked && a.role !== v.me.role).map(a => shortN(a.role)); if (w.length) c.append(el('p', 'sbn__hint', `还在想：${w.join('、')}`));
  return c; }
const pickTxt = (F, p) => p.t === 'atk' ? `用${F.weapons[p.w]?.name || '武器'}攻击${F.foes.find(f => f.key === p.foe)?.name || ''}` : { dodge: '闪避 / 找掩护', flee: '逃跑', aid: '急救', free: '挣脱', talk: '喊话', x: '投降', run: '往外冲', wait: '想一想' }[p.t] || p.t;
/* —— 右边：线索本 / 地图 / 角色 / 历史 —— */
const TABS = [['clues', '线索'], ['map', '地图'], ['me', '角色'], ['hist', '历史']];
function side(v) { const nav = $('#v-sbx .sbr__tabs'), body = $('#v-sbx .sbr__body'); if (SV.tab === 'scene' && innerWidth >= 960) SV.tab = 'clues';
  nav.replaceChildren(...TABS.map(([k, t]) => { const b = sbBtn('sbr__t' + (SV.tab === k ? ' is-on' : ''), t + (k === 'clues' && v.clues.length ? ` ${v.clues.length}` : ''), () => { SV.tab = k; side(v); tabs(v); }); return b; }));
  const k = SV.tab === 'scene' ? 'clues' : SV.tab, keep = body.scrollTop, same = body.dataset.k === k;
  body.dataset.k = k; body.replaceChildren(k === 'clues' ? cluesEl(v) : k === 'map' ? mapEl(v) : k === 'me' ? meEl(v) : histEl(v)); if (same) body.scrollTop = keep; }
function cluesEl(v) { if (!v.clues.length) return el('p', 'sbr__none', '还没有线索。到处看看，问问人。');
  return sx('ol', 'sbclues', v.clues.map((c, i) => { const d = sx('details', 'sbclue2', [sx('summary', '', [el('b', '', c.title), el('span', '', [c.ch, c.by ? shortN(c.by) + '发现' : ''].filter(Boolean).join(' · '))]), el('p', '', c.text)]);
    if (SV.open['c' + c.title] ?? i === 0) d.open = true; d.addEventListener('toggle', () => { SV.open['c' + c.title] = d.open; }); return sx('li', '', d); })); }
function mapEl(v) { const box = sx('div', 'sbmap2', null), ls = v.map; if (!ls.length) return box;
  const xs = ls.map(l => l.x), ys = ls.map(l => l.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const plane = sx('div', 'sbmap2__p', null); plane.style.aspectRatio = ls.length > 3 ? '4 / 5' : '3 / 1';
  for (const l of ls) { const n = sx('div', 'sbmap2__n' + (l.here ? ' is-here' : '') + (l.seen ? '' : ' is-new'), [el('b', '', l.name), l.ppl.length ? el('span', '', l.ppl.map(shortN).join('、')) : null]);
    n.style.left = (x1 > x0 ? (l.x - x0) / (x1 - x0) * 78 + 11 : 50) + '%'; n.style.top = (y1 > y0 ? (l.y - y0) / (y1 - y0) * 84 + 8 : 50) + '%'; plane.append(n); }
  const who = sx('ul', 'sbmap2__who', v.party.map(p => el('li', p.with ? 'is-with' : '', `${shortN(p.role)}${p.name ? '（' + p.name + '）' : ''}：${p.loc}`)));
  box.append(plane, who); return box; }
function meEl(v) { const me = v.me, st = (k, n, a, m) => sx('div', 'sbme__s', [el('span', '', n), el('b', '', m ? `${a} / ${m}` : String(a))]);
  return sx('div', 'sbme', [sx('div', 'sbme__h', [el('b', '', me.role), el('span', '', me.tag)]),
    sx('div', 'sbme__g', [st('hp', '生命值', me.hp, me.hpMax), st('san', '理智值', me.san, me.sanMax), st('luck', '幸运值', me.luck), st('mp', '精神力', me.mp), st('gift', '山谷共鸣', me.gift)]),
    me.items.length ? sx('div', 'sbme__items', [el('h5', '', '身上带着'), sx('div', '', me.items.map(n => el('span', 'chip2', n)))]) : null,
    Object.keys(me.mods || {}).length ? el('p', 'sbme__mod', Object.entries(me.mods).map(([k, x]) => `${k} ${x}`).join('　')) : null,
    sx('details', 'sbme__d', [el('summary', '', '完整角色卡'), el('pre', '', me.detail)])]); }
function histEl(v) { const w = sx('div', 'sbhist', null);
  v.hist.slice().reverse().forEach((c, ci) => { const d = sx('details', 'sbhist__c', [sx('summary', '', [el('b', '', c.ch), el('span', '', `${c.secs.length} 段`)])]);
    if (SV.open['h' + c.ch] ?? ci === 0) d.open = true; d.addEventListener('toggle', () => { SV.open['h' + c.ch] = d.open; });
    for (const s of c.secs) { const sec = sx('section', 'sbhist__s', el('h5', '', s.title)); const ol = sx('ol', 'sbs__list sbs__list--mini', s.items.map(e => entryEl(e))); sec.append(ol); d.append(sec); }
    w.append(d); }); return w; }
/* —— 手机：底部切换 现场 / 线索 / 地图 / 角色 / 历史 —— */
function tabs(v) { const nav = $('#v-sbx .sbtab'), root = $('#v-sbx'); const all = [['scene', '现场'], ...TABS];
  nav.replaceChildren(...all.map(([k, t]) => sbBtn('sbtab__b' + (SV.tab === k ? ' is-on' : ''), t + (k === 'clues' && v.clues.length ? ` ${v.clues.length}` : ''), () => { SV.tab = k; side(v); tabs(v); scrollTo({ top: 0 }); })));
  root.dataset.tab = SV.tab; }
function ending(v) { if ($('#sbend')) return; const o = v.over, w = sx('div', 'sbend', null); w.id = 'sbend';
  const card = o.card; w.append(sx('div', 'sbend__in', [el('span', 'sbend__k', '结局'), el('p', 'sbend__ep', o.epilogue), ...o.texts.map(t => el('p', '', t)),
    card ? sx('div', 'sbend__card', [el('h3', '', card.title), el('p', '', card.text), ...(card.gain || []).map(g => el('span', 'chip2', g))]) : null,
    sbBtn('ghost2', '收起', () => { gsap.to(w, { opacity: 0, duration: .3, onComplete: () => w.remove() }); })]));
  document.body.append(w); if (!RM) gsap.from('.sbend__in > *', { y: 30, opacity: 0, stagger: .25, duration: 1.1, ease: 'expo.out' }); }
