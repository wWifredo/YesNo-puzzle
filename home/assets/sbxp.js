/* 自由调查（sandbox）玩家画面：章节标题钉在最上面；当前地点的剧情往下排，要做的事接在剧情最后；
   右边（手机在底部切换）：目标 / 线索 / 地图 / 角色 / 历史。画面由主持人页面算好（type:"sbx"），这里只负责显示和把点击发回去（/api/act）。 */
/* global $, el, gsap, pid, toast, RM, sbMap */
const SV = { v: null, tab: 'scene', seen: 0, sceneKey: '', busy: false, open: {}, rolled: new Set(), first: true, fsel: null, mapSel: null };
const sx = (tag, cls, kids) => { const n = el(tag, cls); for (const k of [].concat(kids ?? [])) if (k != null && k !== false) n.append(k); return n; };
const sbBtn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', e => { if (b.disabled) return; fn(e); }); return b; };
const shortN = n => String(n || '').split(/[·“]/)[0];
const firstLine = t => String(t || '').split(/[。\n]/)[0] + '。';
async function sbSend(a, b) { if (SV.busy) return; SV.busy = true; if (b) { b.classList.add('is-wait'); b.disabled = true; }
  try { const r = await fetch('/api/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: pid, a }) }); if (!r.ok) toast('没发出去，再点一次'); }
  catch { toast('没连上，稍后再试'); }
  setTimeout(() => { SV.busy = false; if (b) { b.classList.remove('is-wait'); b.disabled = false; } }, 700); navigator.vibrate?.(12); }
function sbxSet(v) { const was = SV.v; SV.v = v; if (!v) return; if ($('#v-sbx') && !$('#v-sbx').hidden) sbxRender(was); }
function sbxRender() { const v = SV.v, root = $('#v-sbx'); if (!v || !root) return;
  document.documentElement.style.setProperty('--toph', ($('.top')?.offsetHeight || 54) + 'px');
  if (!root.dataset.built) { root.dataset.built = '1'; root.append(sx('header', 'sbh', null), sx('div', 'sbalert', null), sx('div', 'sbm', [sx('section', 'sbs', [sx('ol', 'sbs__list'), sx('div', 'sbs__now')]), sx('aside', 'sbr', [sx('nav', 'sbr__tabs'), sx('div', 'sbr__body')])]), sx('nav', 'sbtab')); }
  if (v.fight?.round !== SV.fround) { SV.fsel = null; SV.fround = v.fight?.round; }
  head(v); alerts(v); scene(v); now(v); side(v); tabs(v);
  if (v.over) ending(v); }
/* —— 顶部：章节 · 时段 · 地点 · 行动次数 · 生命 / 理智 / 体力 —— */
function head(v) { const h = $('#v-sbx .sbh'), me = v.me, prev = h.dataset.ch;
  const bar = (k, n, a, m) => { const w = sx('span', 'sbh__bar sbh__bar--' + k, [el('b', '', n), sx('span', 'sbh__track', sx('i', '', null)), el('span', 'sbh__n', `${a}/${m}`)]); w.querySelector('i').style.width = Math.max(0, Math.min(100, a / Math.max(1, m) * 100)) + '%'; return w; };
  const ap = sx('span', 'sbh__ap', null); for (let i = 0; i < me.apMax; i++) ap.append(el('i', i < me.ap ? 'on' : '')); ap.title = `这个时段还能做 ${me.ap} 件事`;
  h.replaceChildren(sx('div', 'sbh__t', [el('b', 'sbh__ch', v.ch), el('span', 'sbh__per' + (v.night ? ' is-night' : ''), v.per)]),
    sx('div', 'sbh__loc', [el('b', '', me.transit ? '在路上' : v.loc.name), el('span', '', me.transit ? '前往' + me.transit.to : [v.loc.area, v.doom].filter(Boolean).join(' · '))]),
    sx('div', 'sbh__me', [ap, bar('hp', '生命', me.hp, me.hpMax), bar('san', '理智', me.san, me.sanMax), bar('sta', '体力', me.sta, me.staMax)]));
  if (prev && prev !== v.ch + v.per && !RM) gsap.fromTo('#v-sbx .sbh__t', { y: -14, opacity: 0, scale: 1.2 }, { y: 0, opacity: 1, scale: 1, duration: .9, ease: 'expo.out' });
  h.dataset.ch = v.ch + v.per; }
/* —— 别处出事了：赶过去 —— */
function alerts(v) { const box = $('#v-sbx .sbalert'), list = v.alerts.filter(a => !a.here);
  box.replaceChildren(...list.map(a => sx('div', 'sbal', [el('b', '', '⚠ ' + a.title), el('span', '', `${a.loc}${a.fight ? '正在打' : ''}${a.until ? ` · ${a.until}前要有人赶到` : ''}`),
    a.go && !a.go.off ? sbBtn('sbal__go', `赶过去（${a.go.how} · 行动 ${a.go.cost} · 体力 ${a.go.sta}）`, e => sbSend({ k: 'go', id: a.id }, e.currentTarget)) : el('small', '', a.go?.off || '')])));
  const key = list.map(a => a.id + a.fight).join(); if (key && key !== box.dataset.k && !RM) { gsap.fromTo(box.children, { scale: .9, opacity: 0 }, { scale: 1, opacity: 1, duration: .7, ease: 'back.out(2)' }); navigator.vibrate?.([60, 40, 60]); }
  box.dataset.k = key; }
/* —— 现场：只放这一章、到了这个地点以后的事 —— */
function entryEl(e) { const li = el('li', 'sbe sbe--' + e.k); li.dataset.i = e.i;
  const me = SV.v.me.role, who = e.who ? (e.who === me ? '你' : shortN(e.who)) : '';
  if (e.k === 'say') li.append(sx('div', 'sbe__card', [e.title ? el('h3', '', e.title) : null, el('p', '', e.text)]));
  else if (e.k === 'time') li.append(el('span', 'sbe__time', e.title));
  else if (e.k === 'do') li.append(el('span', 'sbe__do', `${who}：${e.text}`));
  else if (e.k === 'roll') li.append(sx('div', 'sbe__roll' + (e.ok ? ' is-ok' : ' is-bad'), [el('span', '', `${who} · ${e.title}`), el('b', '', String(e.roll)), el('span', '', `目标 ≤ ${e.tgt}`), el('em', '', e.g)]));
  else if (e.k === 'clue') li.append(sx('div', 'sbe__clue' + (e.main ? ' is-main' : ''), [el('span', 'sbe__tag', (e.main ? '关键线索' : '新线索') + (who ? ' · ' + who + '发现' : '')), el('h4', '', e.title), el('p', '', e.text)]));
  else if (e.k === 'map') li.append(el('span', 'sbe__map', e.text));
  else if (e.k === 'go' || e.k === 'item') li.append(el('span', 'sbe__go', e.text.replace(me, '你').replace(shortN(me) + ' ', '你')));
  else if (e.k === 'event' || e.k === 'fight' || e.k === 'end') li.append(sx('div', 'sbe__ev', [e.title ? el('h3', '', e.title) : null, el('p', '', e.text)]));
  else if (e.k === 'round') li.append(sx('div', 'sbe__round', [el('b', '', e.title), sx('ul', '', (e.lines || []).map(t => el('li', '', t)))]));
  else if (e.k === 'stat') li.append(el('span', 'sbe__stat', e.text));
  else if (e.k === 'secret') li.append(el('p', 'sbe__secret', e.text));
  else if (e.k === 'host') li.append(sx('div', 'sbe__host', [el('b', '', '主持人'), el('p', '', e.text)]));
  else if (e.k === 'img') { const im = el('img', 'sbe__img'); im.src = e.src; im.alt = '地图'; im.loading = 'lazy'; im.addEventListener('click', () => { SV.tab = 'map'; side(SV.v); tabs(SV.v); }); li.append(im); }
  else li.append(sx('p', 'sbe__res', [who && e.k === 'res' && e.who !== me ? el('b', '', who + '　') : null, e.text]));
  return li; }
function scene(v) { const ol = $('#v-sbx .sbs__list'), key = v.ch + '|' + v.loc.id + '|' + (v.scene[0]?.i ?? '');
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
  if (me.dead) kids.push(deadCard(v));
  else if (me.out) kids.push(sx('div', 'sbn__wait', el('p', '', '你已经离开了这场调查。')));
  else if (me.transit) kids.push(sx('div', 'sbn__wait', [el('b', '', '在路上'), el('p', '', `正在前往${me.transit.to}，到了会告诉你。`)]));
  else if (v.pend) kids.push(pendCard(v.pend));
  else if (v.fight) kids.push(fightCard(v));
  else if (me.hp <= 0) kids.push(sx('div', 'sbn__wait', [el('b', '', '你倒下了'), el('p', '', me.dying ? '你在流血。同伴得在这个时段结束前给你包扎，不然你会死。' : '等同伴来给你包扎伤口。')]));
  else {
    const here = v.acts.filter(a => !a.group && !a.key.startsWith('@')), mates = v.acts.filter(a => a.key.startsWith('@')), npcs = {};
    v.acts.filter(a => a.group).forEach(a => (npcs[a.group] ||= []).push(a));
    if (here.length) kids.push(sx('section', 'sbn__sec', [el('h4', '', '在这里你可以'), sx('div', 'sbn__acts', here.map(actBtn))]));
    for (const [n, as] of Object.entries(npcs)) { const k = 'npc' + n, d = sx('details', 'sbn__npc', [sx('summary', '', [el('b', '', '和' + n + '说话'), el('span', '', `${as.filter(a => !a.off).length} 个话题`)]), sx('div', 'sbn__topics', as.map(actBtn))]);
      d.open = SV.open[k] ?? Object.keys(npcs).length === 1; d.addEventListener('toggle', () => { SV.open[k] = d.open; }); kids.push(d); }
    if (mates.length) kids.push(sx('section', 'sbn__sec sbn__sec--mate', [el('h4', '', '同伴'), sx('div', 'sbn__acts', mates.map(actBtn))]));
    if (v.sleep.length) kids.push(sx('section', 'sbn__sec sbn__sec--night', [el('h4', '', '夜深了，今晚睡在哪儿'), sx('div', 'sbn__acts', v.sleep.map(s => sbBtn('sba', s.label, e => sbSend({ k: 'sleep', id: s.id }, e.currentTarget))))]));
    if (v.go.length) { const d = sx('details', 'sbn__npc sbn__go', [sx('summary', '', [el('b', '', '去别处'), el('span', '', `${v.go.filter(g => !g.off).length} 个地方能去 · 也可以在「地图」里点`)]), sx('div', 'sbn__gol', v.go.map(goBtn))]);
      d.open = SV.open.go ?? false; d.addEventListener('toggle', () => { SV.open.go = d.open; }); kids.push(d); }
    const foot = sx('div', 'sbn__foot', null);
    if (me.done && !v.night) foot.append(el('span', 'sbn__wtxt', v.wait.length ? `等${v.wait.join('、')}……` : '等主持人推进时间'), me.ap > 0 ? sbBtn('ghost2', '我还要做点什么', e => sbSend({ k: 'resume' }, e.currentTarget)) : null);
    else if (me.done) foot.append(el('span', 'sbn__wtxt', v.wait.length ? `等${v.wait.join('、')}睡下……` : '天快亮了'));
    else if (!v.night) foot.append(el('span', 'sbn__wtxt', me.ap ? `这个时段还能做 ${me.ap} 件事` : '这个时段的事做完了'), sbBtn('ghost2', me.ap ? '这个时段就这样' : '等其他人', e => sbSend({ k: 'end' }, e.currentTarget)));
    kids.push(foot); }
  box.replaceChildren(...kids); }
function actBtn(a) { const b = sbBtn('sba' + (a.group ? ' sba--topic' : '') + (a.key.startsWith('@') ? ' sba--mate' : ''), null, e => sbSend({ k: 'do', key: a.key }, e.currentTarget));
  b.append(el('b', '', a.label)); const sub = [a.sub, a.cost ? `行动 ${a.cost}` : '', a.sta ? `体力 ${a.sta}` : ''].filter(Boolean).join(' · '); if (sub || a.off) b.append(el('small', '', a.off || sub));
  if (a.off) { b.disabled = true; b.classList.add('is-off'); } return b; }
function goBtn(g) { const b = sbBtn('sbg2' + (g.far ? ' is-far' : '') + (g.alert ? ' is-alert' : ''), null, e => { if (g.far && !b.dataset.arm) { b.dataset.arm = '1'; b.querySelector('small').textContent = '再点一次确认'; setTimeout(() => { delete b.dataset.arm; b.querySelector('small').textContent = goSub(g); }, 3000); return; } sbSend({ k: 'go', id: g.id }, e.currentTarget); });
  b.append(el('b', '', (g.alert ? '⚠ ' : '') + g.name), el('small', '', g.off || goSub(g))); if (g.off) { b.disabled = true; b.title = g.off; } return b; }
const goSub = g => g.far ? g.area || '' : `${g.tier} · ${g.how} · 行动 ${g.cost} · 体力 ${g.sta}`;
function pendCard(p) { const c = sx('section', 'sbn__roll' + (p.failed ? ' is-failed' : ''), [el('span', 'sbn__rk', p.failed ? '没过' : '轮到你掷骰'), el('h3', '', p.title), p.why ? el('p', '', p.why) : null,
  el('p', 'sbn__tgt', `掷 1～100，不超过 ${p.tgt} 就成功${p.level !== '常规' ? `（${p.level}：技能 ${p.base} 的${p.level === '困难' ? '一半' : '五分之一'}）` : ''}${p.bp > 0 ? '，多一颗奖励骰' : ''}`)]);
  if (!p.failed) { const b = sbBtn('sbn__die', null, e => { sbSend({ k: 'roll' }, e.currentTarget); if (!RM) gsap.fromTo(e.currentTarget, { rotation: -12, scale: .9 }, { rotation: 0, scale: 1, duration: .8, ease: 'elastic.out(1,.4)' }); }); b.append(el('span', '', '掷骰')); c.append(b); }
  else { c.append(el('p', 'sbn__got', `你掷出了 ${p.roll}。`)); const row = sx('div', 'sbn__opts', null);
    if (p.push) row.append(sbBtn('sba sba--push', '孤注一掷：再掷一次（再失败后果更糟）', e => sbSend({ k: 'roll', how: 'push' }, e.currentTarget)));
    if (p.luck) row.append(sbBtn('sba', `花 ${p.luck} 点幸运，改成成功`, e => sbSend({ k: 'roll', how: 'luck' }, e.currentTarget)));
    row.append(sbBtn('sba', '就这样吧', e => sbSend({ k: 'roll', how: 'accept' }, e.currentTarget))); c.append(row); }
  return c; }
function deadCard(v) { const c = sx('section', 'sbn__dead', [el('b', 'sbn__dt', '你死了'),
  el('p', '', '还有两条路：'),
  sx('div', 'sbn__dopt', [el('h5', '', '一、等同伴用「母亲的馈赠」把你带回来'), el('p', '', '同伴可以背起你的遗体，带到有黑水的地方（小溪与水坝、瀑布崖下、挖掘现场的干河床），把你浸进溪水里。你会活过来——但山谷共鸣 +2，还要过一次理智检定。')])]);
  if (v.swap?.length) c.append(sx('div', 'sbn__dopt', [el('h5', '', '二、换一个调查员'), el('p', '', '新的调查员会赶到山谷入口，拿着你留下的笔记（你知道的线索他都知道）。'),
    sx('div', 'sbn__acts', v.swap.map(r => { const b = sbBtn('sba', null, e => { if (!b.dataset.arm) { b.dataset.arm = 1; b.querySelector('small').textContent = '再点一次确认'; return; } sbSend({ k: 'swap', role: r.name }, e.currentTarget); }); b.append(el('b', '', r.name), el('small', '', r.tag)); return b; }))]));
  return c; }
/* 战斗：先选做什么，再选对谁 / 用什么 */
function fightCard(v) { const F = v.fight, c = sx('section', 'sbn__fight', [sx('div', 'sbn__fh', [el('b', '', F.title), el('span', '', `第 ${F.round} 轮${F.coming ? ` · 还有 ${F.coming} 个在路上` : ''}`)])]);
  if (F.chase) { const st = F.stage, path = sx('div', 'sbn__path', st.list.map((n, i) => el('span', i < st.at ? 'done' : i === st.at ? 'on' : '', n)));
    c.append(path, el('p', 'sbn__hint', F.round > st.limit ? '三轮已过——每一轮都要先过幸运检定！' : `第 ${F.round} / ${st.limit} 轮。往外冲！`));
    if (F.picked) c.append(el('p', 'sbn__hint', '等其他人……')); else c.append(sbBtn('sbn__die', '冲！', e => sbSend({ k: 'fight', c: { t: 'run' } }, e.currentTarget)));
    return c; }
  c.append(sx('div', 'sbn__foes', F.foes.map(f => { const r = sx('div', 'sbn__foe' + (f.dead ? ' is-dead' : f.left ? ' is-left' : ''), [el('b', '', f.name + (f.stun ? '（僵住了）' : '')), sx('span', 'sbn__fbar', el('i', '', null)), el('span', '', f.dead ? '倒下' : f.left ? '退了' : `${f.hp}/${f.max}`)]);
    r.querySelector('i').style.width = Math.max(0, f.hp / f.max * 100) + '%'; if (f.gunMin && !f.dead) r.title = '枪对它几乎没用'; return r; })));
  if (F.log.length) { const last = F.log[F.log.length - 1]; c.append(sx('details', 'sbn__flog', [sx('summary', '', `第 ${last.round} 轮发生了什么`), sx('ul', '', last.lines.map(t => el('li', '', t)))])); }
  if (F.down) { c.append(el('p', 'sbn__hint', '你倒下了，等同伴来救你。')); return c; }
  if (F.picked) { c.append(el('p', 'sbn__hint', `你这一轮：${pickTxt(F, F.picked)}。等其他人……`), sbBtn('ghost2', '改主意', e => sbSend({ k: 'fight', c: { t: 'wait' } }, e.currentTarget))); return c; }
  const live = F.foes.filter(f => !f.dead && !f.left), hurt = F.allies.filter(a => a.hp < a.max), talk = live.filter(f => f.talk), sel = SV.fsel;
  const types = [['atk', '攻击', live.length], ['dodge', '闪避 / 找掩护', 1], ['flee', '逃跑', 1], ['aid', '急救', hurt.length], ['free', '挣脱', F.grabbed], ['talk', '喊话劝退', talk.length], ['x', '特殊', F.extra.length]].filter(x => x[2]);
  c.append(sx('div', 'sbn__ftype', types.map(([t, n]) => sbBtn('sbn__ft' + (sel?.t === t ? ' is-on' : '') + (t === 'free' ? ' is-hot' : ''), n, () => { SV.fsel = { t, w: bestW(F) }; now(SV.v); }))));
  const go = c2 => e => { SV.fsel = null; sbSend({ k: 'fight', c: c2 }, e.currentTarget); };
  const hint = { dodge: '近身攻击你时，闪避多一颗奖励骰；对方开枪时，他多一颗惩罚骰。', flee: '离开这场战斗（被缠住时跑不了）。', free: '用力量和抓着你的东西较劲。' };
  if (!sel) c.append(el('p', 'sbn__hint', '先选这一轮做什么。大家都选好就自动结算。'));
  else if (sel.t === 'atk') { const ws = F.weapons;
    c.append(sx('div', 'sbn__fsec', [el('h5', '', '用什么'), sx('div', 'sbn__wpn', ws.map(w => sbBtn('sbn__w' + (sel.w === w.i ? ' is-on' : ''), null, () => { SV.fsel.w = w.i; now(SV.v); }))
      .map((b, i) => { b.append(el('b', '', ws[i].name), el('small', '', `${ws[i].skill} ${ws[i].val} · 伤害 ${ws[i].dmg}`)); return b; }))]),
      sx('div', 'sbn__fsec', [el('h5', '', '打谁'), sx('div', 'sbn__acts', live.map(f => sbBtn('sba', `${f.name}${f.gunMin && ws[sel.w]?.gun ? '（枪对它几乎没用）' : ''}`, go({ t: 'atk', w: sel.w, foe: f.key }))))])); }
  else if (sel.t === 'aid') c.append(sx('div', 'sbn__fsec', [el('h5', '', '给谁包扎'), sx('div', 'sbn__acts', hurt.map(a => sbBtn('sba', `${a.role === v.me.role ? '自己' : shortN(a.role)}（${a.hp}/${a.max}）${a.dying ? ' 在流血' : ''}`, go({ t: 'aid', who: a.role }))))]));
  else if (sel.t === 'talk') c.append(sx('div', 'sbn__fsec', [el('h5', '', '冲谁喊话'), sx('div', 'sbn__acts', talk.map(f => sbBtn('sba', f.name, go({ t: 'talk', foe: f.key }))))]));
  else if (sel.t === 'x') c.append(sx('div', 'sbn__fsec', [el('h5', '', '特殊'), sx('div', 'sbn__acts', F.extra.map(x => sbBtn('sba sba--hot', x.label, go({ t: 'x', id: x.id }))))]));
  else c.append(el('p', 'sbn__hint', hint[sel.t] || ''), sbBtn('sbn__ok', '就这么办', go({ t: sel.t })));
  const w = F.allies.filter(a => !a.picked && a.role !== v.me.role).map(a => shortN(a.role)); if (w.length) c.append(el('p', 'sbn__hint', `还在想：${w.join('、')}`));
  return c; }
const bestW = F => F.weapons.reduce((b, w) => w.val > (F.weapons[b]?.val || 0) ? w.i : b, 0);
const pickTxt = (F, p) => p.t === 'atk' ? `用${F.weapons[p.w]?.name || '武器'}攻击${F.foes.find(f => f.key === p.foe)?.name || ''}` : { dodge: '闪避 / 找掩护', flee: '逃跑', aid: '急救', free: '挣脱', talk: '喊话', x: '特殊行动', run: '往外冲' }[p.t] || p.t;
/* —— 右边：目标 / 线索 / 地图 / 角色 / 历史 —— */
const TABS = [['goal', '目标'], ['clues', '线索'], ['map', '地图'], ['me', '角色'], ['hist', '历史']];
function side(v) { const nav = $('#v-sbx .sbr__tabs'), body = $('#v-sbx .sbr__body'); if (SV.tab === 'scene' && innerWidth >= 960) SV.tab = 'goal';
  nav.replaceChildren(...TABS.map(([k, t]) => sbBtn('sbr__t' + (SV.tab === k ? ' is-on' : ''), t + (k === 'clues' && v.clues.length ? ` ${v.clues.length}` : ''), () => { SV.tab = k; side(v); tabs(v); })));
  const k = SV.tab === 'scene' ? 'goal' : SV.tab, keep = body.scrollTop, same = body.dataset.k === k;
  if (k === 'map' && same && body.querySelector('.sbmap3') && SV.mapKey === mapKey(v)) { mapInfo(v, body); return; }
  body.dataset.k = k; body.replaceChildren(k === 'goal' ? goalEl(v) : k === 'clues' ? cluesEl(v) : k === 'map' ? mapEl(v) : k === 'me' ? meEl(v) : histEl(v)); if (same) body.scrollTop = keep; }
function goalEl(v) { const w = sx('div', 'sbgoal', null), main = v.quests.filter(q => q.main), side2 = v.quests.filter(q => !q.main), cur = main.find(q => q.now);
  if (cur) w.append(sx('div', 'sbgoal__now', [el('span', '', '现在要做的事'), el('h3', '', cur.title), el('p', '', cur.text), cur.hints.length ? sx('ul', '', cur.hints.map(h => el('li', '', h))) : null]));
  else if (main.length && main.every(q => q.done)) w.append(sx('div', 'sbgoal__now', [el('span', '', '主线'), el('h3', '', '都完成了')]));
  if (v.tasks.length) w.append(sx('section', 'sbgoal__sec', [el('h5', '', '主持人布置的任务'), ...v.tasks.map(t => sx('div', 'sbgoal__q' + (t.done ? ' is-done' : ''), [el('b', '', t.title), t.text ? el('p', '', t.text) : null, sbBtn('ghost2 ghost2--s', t.done ? '还没做完' : '做完了', e => sbSend({ k: 'task', id: t.id }, e.currentTarget))]))]));
  w.append(sx('section', 'sbgoal__sec', [el('h5', '', `主线 · 关键线索 ${v.mainN[0]} / ${v.mainN[1]}`), sx('div', 'sbgoal__prog', sx('i', '', null)),
    ...main.map(q => sx('div', 'sbgoal__q' + (q.done ? ' is-done' : q.now ? ' is-now' : ''), [el('b', '', (q.done ? '✓ ' : q.now ? '→ ' : '') + q.title), q.done ? null : el('p', '', q.text)]))]));
  w.querySelector('.sbgoal__prog i').style.width = (v.mainN[0] / Math.max(1, v.mainN[1]) * 100) + '%';
  if (side2.length) w.append(sx('section', 'sbgoal__sec', [el('h5', '', '支线'), ...side2.map(q => sx('div', 'sbgoal__q' + (q.done ? ' is-done' : ''), [el('b', '', (q.done ? '✓ ' : '') + q.title), q.done ? null : el('p', '', q.text), !q.done && q.hints.length ? el('small', '', q.hints[0]) : null]))]));
  if (v.party.length) w.append(sx('section', 'sbgoal__sec', [el('h5', '', '同伴在哪儿'), sx('ul', 'sbmap2__who', v.party.map(p => el('li', p.with ? 'is-with' : '', `${shortN(p.role)}${p.name ? '（' + p.name + '）' : ''}：${p.loc}${p.with ? ' · 和你在一起' : ''}`))),
    el('small', 'sbgoal__tip', '线索只有在一起的人才能互相交换：走到同一个地方，点「和在场的人交换线索」。')]));
  return w; }
function cluesEl(v) { if (!v.clues.length) return el('p', 'sbr__none', '还没有线索。到处看看，问问人。');
  return sx('div', '', [el('p', 'sbr__sub', `关键线索 ${v.mainN[0]} / ${v.mainN[1]} · 同伴找到的线索，要见了面交换才知道`),
    sx('ol', 'sbclues', v.clues.map((c, i) => { const d = sx('details', 'sbclue2' + (c.main ? ' is-main' : ''), [sx('summary', '', [el('b', '', (c.main ? '★ ' : '') + c.title), el('span', '', [c.ch, c.by ? shortN(c.by) + '发现' : ''].filter(Boolean).join(' · '))]), el('p', '', c.text)]);
      if (SV.open['c' + c.title] ?? i === 0) d.open = true; d.addEventListener('toggle', () => { SV.open['c' + c.title] = d.open; }); return sx('li', '', d); }))]); }
const mapKey = v => JSON.stringify(v.map.locs.map(l => [l.id, l.here, l.alert, l.ppl.map(p => p.name).join(), l.dim])) + v.map.img + SV.mapSel;
function mapEl(v) { const w = sx('div', 'sbmapw', [el('p', 'sbr__sub', `${v.map.zoneName} · 拖动看地图，点一个地方看看怎么去`), sx('div', 'sbmapw__box', null), sx('div', 'sbmapw__info', null)]);
  requestAnimationFrame(() => { sbMap(w.querySelector('.sbmapw__box'), v.map, { sel: SV.mapSel, onPick: id => { SV.mapSel = id; side(SV.v); } }); SV.mapKey = mapKey(v); mapInfo(v, w); }); return w; }
function mapInfo(v, root) { const box = root.querySelector('.sbmapw__info'); if (!box) return; const l = v.map.locs.find(x => x.id === SV.mapSel) || v.map.locs.find(x => x.here);
  if (!l) { box.replaceChildren(); return; } const kids = [el('b', '', l.name), el('span', '', l.area || '')];
  if (l.ppl.length) kids.push(el('p', '', '在这里：' + l.ppl.map(p => p.me ? '你' : p.name).join('、')));
  if (l.sub) kids.push(el('p', 'is-hot', l.sub));
  if (l.here) kids.push(el('p', '', '你就在这里。'));
  else if (l.go) kids.push(el('p', '', `${l.go.tier} · ${l.go.how} · 花 ${l.go.cost} 次行动、${l.go.sta} 点体力`), l.go.off ? el('p', 'is-off', l.go.off) : sbBtn('sba', '去这里', e => sbSend({ k: 'go', id: l.id }, e.currentTarget)));
  else kids.push(el('p', 'is-off', v.fight ? '打完这一仗才能走' : '现在去不了'));
  box.replaceChildren(sx('div', 'sbmapw__card', kids)); }
function meEl(v) { const me = v.me, help = me.statHelp || {};
  const stat = (k, n, a, m, h) => { const d = sx('details', 'sbme__s', [sx('summary', '', [el('span', '', n), el('b', '', m ? `${a} / ${m}` : String(a))]), el('p', '', h || '')]); if (m) { const bar = sx('i', 'sbme__bar', sx('i', '', null)); bar.firstChild.style.width = Math.min(100, a / Math.max(1, m) * 100) + '%'; d.querySelector('summary').append(bar); } return d; };
  const secs = [sx('div', 'sbme__h', [el('b', '', me.role), el('span', '', me.tag), me.intro ? el('p', '', me.intro) : null]),
    sx('div', 'sbme__g', [stat('hp', '生命值', me.hp, me.hpMax, help.hp), stat('san', '理智值', me.san, me.sanMax, help.san), stat('sta', '体力', me.sta, me.staMax, '走路、干重活都要花体力，越远越累（开车只花 1 点）。睡一觉全部恢复，「歇一会儿」恢复 2 点。体力为 0 时检定多一颗惩罚骰。'),
      stat('luck', '幸运值', me.luck, 0, help.luck + ' 检定差一点没过时，可以花幸运把它改成成功。'), stat('mp', '精神力', me.mp, 0, help.mp), stat('gift', '山谷共鸣', me.gift, 7, help.gift)]),
    sx('section', 'sbme__sec', [el('h5', '', '武器'), ...me.weapons.map(w => sx('div', 'sbme__w', [el('b', '', w.name), el('span', '', `伤害：${w.dmg}`), el('small', '', `用「${w.skill}」${w.val}${w.gun ? ' · 开枪时对方不能闪避' : ' · 近身，对方可以闪避'}`)]))])];
  if (me.items.length) secs.push(sx('section', 'sbme__sec', [el('h5', '', '身上带着'), ...me.items.map(it => sx('details', 'sbme__it', [sx('summary', '', it.name), it.desc ? el('p', '', it.desc) : null]))]));
  const top = me.skills.slice(0, 8), rest = me.skills.slice(8);
  secs.push(sx('section', 'sbme__sec', [el('h5', '', '擅长的技能（点开看有什么用）'), ...top.map(skEl)]));
  if (rest.length) secs.push(sx('details', 'sbme__more', [sx('summary', '', `其他技能 ${rest.length} 项`), ...rest.map(skEl)]));
  secs.push(sx('details', 'sbme__more', [sx('summary', '', '基础属性'), ...me.core.map(skEl)]));
  if (Object.keys(me.mods || {}).length) secs.push(el('p', 'sbme__mod', '被吸走：' + Object.entries(me.mods).map(([k, x]) => `${k} ${x}`).join('　')));
  secs.push(sx('details', 'sbme__more', [sx('summary', '', '完整角色卡（背景、人物关系）'), el('pre', '', me.detail)]));
  return sx('div', 'sbme', secs); }
const skEl = s => sx('details', 'sbme__sk', [sx('summary', '', [el('span', '', s.name), el('b', '', String(s.val))]), s.help ? el('p', '', s.help) : null]);
function histEl(v) { const w = sx('div', 'sbhist', null);
  v.hist.slice().reverse().forEach((c, ci) => { const d = sx('details', 'sbhist__c', [sx('summary', '', [el('b', '', c.ch), el('span', '', `${c.secs.length} 段`)])]);
    if (SV.open['h' + c.ch] ?? ci === 0) d.open = true; d.addEventListener('toggle', () => { SV.open['h' + c.ch] = d.open; });
    for (const s of c.secs) d.append(sx('section', 'sbhist__s', [el('h5', '', s.title), sx('ol', 'sbs__list sbs__list--mini', s.items.map(e => entryEl(e)))]));
    w.append(d); }); return w; }
/* —— 手机：底部切换 —— */
function tabs(v) { const nav = $('#v-sbx .sbtab'), root = $('#v-sbx'); const all = [['scene', '现场'], ...TABS];
  nav.replaceChildren(...all.map(([k, t]) => sbBtn('sbtab__b' + (SV.tab === k ? ' is-on' : ''), t + (k === 'clues' && v.clues.length ? ` ${v.clues.length}` : ''), () => { SV.tab = k; side(v); tabs(v); scrollTo({ top: 0 }); })));
  root.dataset.tab = SV.tab; }
function ending(v) { if ($('#sbend')) return; const o = v.over, w = sx('div', 'sbend', null); w.id = 'sbend';
  const card = o.card; w.append(sx('div', 'sbend__in', [el('span', 'sbend__k', '结局'), el('p', 'sbend__ep', o.epilogue), ...o.texts.map(t => el('p', '', t)),
    card ? sx('div', 'sbend__card', [el('h3', '', card.title), el('p', '', card.text), ...(card.gain || []).map(g => el('span', 'chip2', g))]) : null,
    sbBtn('ghost2', '收起', () => { gsap.to(w, { opacity: 0, duration: .3, onComplete: () => w.remove() }); })]));
  document.body.append(w); if (!RM) gsap.from('.sbend__in > *', { y: 30, opacity: 0, stagger: .25, duration: 1.1, ease: 'expo.out' }); }
