// 个人线和技能道具栏的视图（view.js 调这里）。只在服务器算谁看得到什么：
//   - 选项能得到什么（「可获得」）、全部路线的技能图鉴：只给主持人（玩家版没有，防剧透）
//   - 能不能点：轮到的人自己和主持人；其余的人看得到全部，但 mine 是 false
//   - 走过的每一步都从状态里重新拼出来（断线重连、读档后一样）

export function kitView(story, T, t0, state, nm) {
  const K = state.kit;
  if (!K) return null;
  // 配图跟着技能道具走，不跟章节：后面的章节也用第三章登记的图
  const t = { ...t0, art: Object.assign({}, ...Object.values(T.chapters).map(c => c.art || {}), t0?.art) };
  // 走完个人线的人，技能卡配上路线肖像（原型如此）
  const face = pc => t.routes?.[state.journey?.done?.[pc]]?.portrait;
  return Object.fromEntries(story.pcs.map(p => [p.id, {
    skills: K.skills[p.id].map(id => skillCard(story, T, t, id, face(p.id))),
    items: K.items[p.id].map(id => itemCard(story, T, t, id)),
  }]));
}

export function journeyView(story, T, t, ch, state, who, nm) {
  const J = state.journey;
  if (!J) return null;
  const host = who.role === 'host';
  const myPc = who.role === 'player' ? who.pc : null;
  const L = t.lines || {};
  const art = k => (k && t.art?.[k]) || null;
  const routeOf = id => ({ id, ...pick(t.routes[id], ['label', 'sub', 'title']), portrait: art(t.routes[id].portrait) });
  const done = Object.fromEntries(Object.entries(J.done).map(([pc, r]) => [pc, routeOf(r)]));
  const canAct = pc => host || myPc === pc;

  const undone = Object.keys(ch.journey.routes).filter(pc => !done[pc]);
  const votes = J.votes || {};
  const voters = story.pcs.filter(p => state.party.pcs[p.id].confirmed);

  const v = {
    phase: J.phase,
    lines: pick(L, ['pick', 'who', 'pickRoute', 'doing', 'watching', 'done', 'notYet', 'advance', 'confirmPick', 'confirmRoute', 'confirmOpt']),
    people: story.pcs.map(p => ({
      pc: p.id, name: nm(p.id), hp: state.party.pcs[p.id].hp, skills: state.kit.skills[p.id].length, items: state.kit.items[p.id].length,
      title: done[p.id]?.title || null,
      img: done[p.id]?.portrait || art(t.base?.[p.id]),
      done: !!done[p.id],
      role: J.cur ? (J.cur === p.id ? 'doing' : 'watching') : null,
      mine: J.phase === 'select' && !done[p.id] && (host || (!!myPc && !votes[myPc])),
      votes: Object.values(votes).filter(x => x === p.id).length,
      votedByMe: !!myPc && votes[myPc] === p.id,
    })),
    vote: J.phase === 'select' ? { cast: Object.keys(votes).length, total: voters.length, mine: (myPc && votes[myPc]) || null, tie: !!J.tie, need: undone.length > 1 } : null,
    allDone: Object.keys(ch.journey.routes).every(pc => J.done[pc]),
  };
  if (!J.cur) return v;

  v.cur = { pc: J.cur, name: nm(J.cur), mine: canAct(J.cur) };
  if (J.phase === 'route') v.routes = ch.journey.routes[J.cur].map(routeOf);
  if (!J.route) return v;
  v.route = routeOf(J.route);
  v.stepNo = Math.min(J.step + 1, ch.routes[J.route].steps.length); // 主持人进度里的「第几节」

  // 走过的路：每一节的配图（和上一张不同才放）、叙述、拿到的东西；做过的选择、结果
  const log = [];
  let lastArt = null;
  const cards = changes => {
    for (const c of changes) {
      if (c.type === 'learn') log.push({ kind: 'skill', syn: !!c.syn, card: skillCard(story, T, t, c.skill, t.routes[J.route].portrait) });
      if (c.type === 'item') log.push({ kind: 'item', card: itemCard(story, T, t, c.item) });
    }
  };
  const steps = ch.routes[J.route].steps;
  for (const h of J.hist) {
    const st = steps.find(s => s.id === h.step), tx = t.steps[h.step];
    const a = art(tx.art);
    if (a && a !== lastArt) { log.push({ kind: 'art', src: a }); lastArt = a; }
    for (const s of tx.say) log.push({ kind: 'say', text: s });
    cards(h.changes);
    if (h.choice) {
      const i = st.choices.findIndex(c => c.id === h.choice), c = t.choices[h.choice];
      log.push({ kind: 'pick', text: `${'ABCDEF'[i]} · ${c.t}` });
      for (const s of c.say) log.push({ kind: 'say', text: s });
      cards(h.choiceChanges);
    }
  }
  if (J.phase === 'item') log.push({ kind: 'say', text: L.askItem?.[stepNow(ch, J).choices.find(c => c.id === J.pending).needItem] || '' });
  if (J.phase === 'linedone') for (const s of L.lineEnd || []) log.push({ kind: 'say', text: s.replace('{name}', state.party.pcs[J.cur].name).replace('{title}', t.routes[J.route].title) });
  v.log = log;

  if (J.phase === 'choose') {
    v.options = stepNow(ch, J).choices.map((c, i) => {
      const o = { id: c.id, t: t.choices[c.id].t, label: `${'ABCDEF'[i]} · ${t.choices[c.id].t}`, need: c.need?.knows ? T.kit.skills[c.need.knows.skill].name : null };
      if (host) o.rewards = rewardsOf(story, T, t, c, J.route);
      return o;
    });
  }
  if (J.phase === 'item') v.pendingItem = stepNow(ch, J).choices.find(c => c.id === J.pending).needItem;
  v.next = J.phase === 'result' ? L.next : J.phase === 'linedone' ? L.back : null;
  return v;
}

// 主持人的技能图鉴：每个人、每条路线能拿到的全部技能
export function atlasView(story, T, t, ch, nm) {
  if (!ch.routes) return null;
  return Object.entries(ch.journey.routes).map(([pc, list]) => ({
    pc, name: nm(pc),
    routes: list.map(rid => {
      const ids = [];
      const walk = x => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== 'object') return; if (x.learn && !ids.includes(x.learn.skill)) ids.push(x.learn.skill); Object.values(x).forEach(walk); };
      walk(ch.routes[rid].steps);
      return { id: rid, label: t.routes[rid].label, title: t.routes[rid].title, portrait: t.art?.[t.routes[rid].portrait] || null, skills: ids.map(id => skillCard(story, T, t, id, t.routes[rid].portrait)) };
    }),
  }));
}

function stepNow(ch, J) { return ch.routes[J.route].steps[J.step]; }

function rewardsOf(story, T, t, c, rid) {
  const out = [];
  const walk = (list, syn) => {
    for (const e of list) {
      if (e.learn) out.push({ kind: 'skill', syn: !!syn, card: skillCard(story, T, t, e.learn.skill, t.routes[rid].portrait) });
      else if (e.give && !c.run.some(x => x.take?.item === e.give.item && x.take.how === 'became')) out.push({ kind: 'item', card: itemCard(story, T, t, e.give.item) });
      else if (e.hp) out.push({ kind: 'hp', n: e.hp.delta });
    }
  };
  walk(c.run);
  if (c.bonus) walk(c.bonus.run, true);
  return out;
}

function skillCard(story, T, t, id, portrait) {
  const d = story.kit.skills[id], x = T.kit.skills[id];
  const g = k => (T.grades[k] || T.grades.skill).replace('{grade}', d.grade);
  return { id, name: x.name, effect: x.effect, grade: g(d.form ? 'form' : 'skill'), badge: g(d.form ? 'form' : 'badge'), art: t?.art?.[x.art || portrait] || null };
}

function itemCard(story, T, t, id) {
  const d = story.kit.items[id], x = T.kit.items[id];
  return { id, name: x.name, desc: x.desc, grade: d.grade ? T.grades.item.replace('{grade}', d.grade) : T.grades.plain, art: (x.art && t?.art?.[x.art]) || null, usable: !!d.use };
}

const pick = (o, keys) => Object.fromEntries(keys.filter(k => o?.[k] != null).map(k => [k, o[k]]));
