// 可见性：同一份状态，按“谁在看”裁出他能看的那部分。只在服务器算。
// who：{ role: 'host' } | { role: 'player', pc } | { role: 'spectator', pc（正在跟随的人，可以为空） } | { role: 'lobby' }
// 规则：
//   - 密码锁的密码从不下发（玩家只知道位数和字符种类）
//   - 主持人看不到谁藏在哪；玩家看得到队友藏在哪（同在一屋）
//   - 汤面：整段字符串给所有人看同一份，按角色拆分的对象则只给本人；汤底等对应的任务完成 / 宣读之后才给玩家
//   - 隐藏任务的答案文字，只给主持人和写的人自己
//   - 个人线选项能得到什么、全部技能图鉴，只给主持人（见 journey-view.js）
//   - 主持人宣读稿只给主持人
//   - 对手战：洞里是什么、没亮的答案、没投齐的票，玩家看不到（见 combat-view.js）

import { journeyView, kitView, atlasView } from './journey-view.js';
import { combatView } from './combat-view.js';

export function view(story, T, state, who) {
  const ch = story.chapters.find(c => c.id === state.chapter) || null;
  const t = ch ? T.chapters[ch.id] : null;
  const st = ch?.stages.find(s => s.id === state.stage) || null;
  const host = who.role === 'host';
  const me = who.pc || null;
  const names = Object.fromEntries(Object.entries(state.party.pcs).map(([id, p]) => [id, p.name]));
  const fill = s => fillNames(s, names);

  const v = {
    me: { role: who.role, pc: me },
    title: T.title,
    phase: state.phase,
    chapter: ch?.id || null,
    stage: st ? { id: st.id, type: st.type, module: st.module || null, uses: st.uses || [] } : null,
    // 界面风格和背景音乐跟着章节走；还没开局时用第一章的
    theme: t?.themeAt?.[state.stage] || (t || T.chapters[story.chapters[0].id]).theme || null,
    bgm: bgmOf(t || T.chapters[story.chapters[0].id], state),
    scene: (t || T.chapters[story.chapters[0].id]).scene || null,
    lobbyArt: (t || T.chapters[story.chapters[0].id]).lobbyArt || null,
    sfx: T.sfx || null, // 全局音效（例如扣血的闷响）
    seats: story.pcs.map(p => {
      const s = state.party.pcs[p.id];
      return { pc: p.id, label: T.seats[p.id], name: s.name, taken: !!s.client, confirmed: s.confirmed, mine: !!who.client && s.client === who.client, hp: s.hp, free: s.free };
    }),
  };
  if (!ch) return v;
  if (st?.type === 'gate') v.gate = gateOf(t, st.id, who, fill, state.combat?.victim || null);
  if (t.head) v.head = { t: fill(t.head.t).replace('{title}', T.title), sub: fill(t.head.sub).replace('{title}', T.title) };

  // 卡：被困的人也看得到全部（原型如此），只是点了做不了；做不做得了由引擎判
  const card = id => cardView(ch, t, state, id, fill);
  const pcs = story.pcs.map(p => p.id);
  if (ch.cards) {
    v.cards = {
      pcs: pcs.map(card),
      items: (t.deckOrder || ch.deckOrder || state.cards.order).filter(id => state.cards.held[id]).map(card),
      clues: state.cards.order.filter(id => ch.cards[id]?.kind === 'clue').map(card),
      // 密码片段：拿到了哪些、按什么顺序摆、一共几个
      // 字母栏：亲手打开过对应密码盘之后才出现；没打开过连总数和已得字母都不下发（防剧透，服务端兜底）
      tokens: Object.entries(ch.tokenGroups || {}).map(([group, g]) => {
        const seen = !!state.locks?.seen?.[g.lock];
        return { group, got: seen ? (state.cards.tokens[group] || []) : [], size: seen ? g.values.length : 0, lock: g.lock };
      }),
    };
  }
  if (state.combo?.proposal) {
    const P = state.combo.proposal;
    v.proposal = { id: P.id, a: card(P.a), b: card(P.b), by: P.by, votes: P.votes };
  }
  // 弹出过、还没打开的密码锁
  if (ch.locks) {
    v.locks = Object.entries(ch.locks).filter(([id, L]) => !state.locks.open[id] && (state.locks.seen[id] || (L.card && state.cards.held[L.card])))
      .map(([id, L]) => ({ lock: id, card: L.card || null, length: L.code.length, charset: L.charset, title: t.locks[id].title, hint: t.locks[id].hint }));
  }
  if (st?.module === 'hide' && state.hide) {
    const H = state.hide;
    v.hide = {
      round: H.round, rounds: H.rounds, phase: H.phase, destroyed: H.destroyed, locked: H.locked, hits: H.hits,
      spots: st.hide.spots.map(id => ({ id, ...t.hide.spots[id] })),
      hammer: t.hide.hammer,
      // 主持人看不到人藏在哪
      spot: host ? {} : H.spot,
    };
  }
  if ((st?.module === 'soup' || st?.uses?.includes('soup')) && state.soup) {
    v.soup = { log: state.soup.log, answers: ch.soup.answers.map(a => ({ id: a, label: t.answers[a] })) };
  }
  if (st?.module === 'tasks' || ch.tasks) v.tasks = tasksView(ch, t, state, host, me, names);
  if (t.faces) {
    v.faces = typeof t.faces === 'string'
      ? { all: fill(t.faces) }
      : host ? fillAll(t.faces, fill) : (me ? { [me]: fill(t.faces[me]) } : {});
  }
  // 第三章起：名字后面带物种（物种已经公开）；技能道具栏、个人线
  const nm = id => names[id] + (t.species?.[id] ? `（${t.species[id]}）` : '');
  const hasKit = Object.values(state.kit?.skills || {}).some(l => l.length) || Object.values(state.kit?.items || {}).some(l => l.length);
  if (story.kit && (hasKit || st?.module === 'journey')) v.kit = kitView(story, T, t, state, nm);
  if (st?.module === 'journey') v.journey = journeyView(story, T, t, ch, state, who, nm);
  if (st?.module === 'combat') v.combat = combatView(story, T, t, st, state, who, nm);
  // 段落存档点：只给主持人（设置菜单里的章节选择用，玩家视图不下发）；
  // 当前段落 = 已记录的存档点里排在最后的一个（记录顺序与推进顺序一致，跳回时后面的已被丢弃）
  if (host && story.checkpoints?.length) {
    const cps = state.checkpoints || {};
    const list = story.checkpoints.filter(c => cps[c.stage]).map(c => ({ id: c.stage, label: cps[c.stage].label, current: false }));
    if (list.length) { list[list.length - 1].current = true; v.checkpoints = list; }
  }
  if (host) v.host = hostView(ch, t, state, names);
  if (host && st?.module === 'journey') v.host.atlas = atlasView(story, T, t, ch, nm);
  return v;
}

function cardView(ch, t, state, id, fill) {
  const c = ch.cards[id] || {}, x = t.cards?.[id] || {};
  let desc = x.desc || '';
  if (c.hint) {
    const vals = ch.tokenGroups[c.hint.group].values;
    const v = c.hint.at === 'first' ? vals[0] : vals[vals.length - 1];
    const got = (state.cards.tokens[c.hint.group] || []).includes(v);
    desc = desc.replace('{hint}', got ? v : '？？？');
  }
  const pc = state.party.pcs[id];
  return { id, kind: c.kind, name: fill(x.name || id), desc: fill(desc), img: x.img || null, ...(pc ? { trapped: !pc.free } : {}) };
}

function tasksView(ch, t, state, host, me, names) {
  const T = state.tasks;
  const list = (ch.tasks || []).filter(id => T.published[id]).map(id => {
    const subs = Object.fromEntries(Object.entries(T.subs[id] || {}).map(([pc, s]) => [pc, (host || pc === me) ? s : { verdict: s.verdict }]));
    return { id, title: t.tasks[id].title, done: !!T.done[id], subs };
  });
  // 汤底：任务完成一个，揭晓对应的一块；宣读之后全部给
  const S = t.sealed || { tasks: {} }, reveal = [];
  for (const id of ch.tasks || []) if ((T.done[id] || T.truth) && S.tasks[id])
    reveal.push({ task: id, title: t.tasks[id].reveal, rows: Object.entries(S.tasks[id]).map(([pc, x]) => ({ pc, name: names[pc], text: x })) });
  const truth = T.truth ? { title: S.truthTitle, text: fillNames(S.truth, names) } : null;
  // 还没发布的任务，玩家端连有没有都不知道
  return { list, truth, reveal, all: !host ? null : (ch.tasks || []).map(id => ({ id, title: t.tasks[id].title, published: !!T.published[id], done: !!T.done[id] })) };
}

// 主持人才有的：每个座位的真实状态、汤底速查、提示
function hostView(ch, t, state, names) {
  const h = { notes: t.hostNotes || {} };
  if (t.host) h.sheet = { ...t.host, byPc: fillAll(t.host.byPc || {}, s => s), names };
  if (t.sealed) h.sealed = { tasks: Object.fromEntries(Object.entries(t.sealed.tasks).map(([id, rows]) => [id, { title: t.tasks[id].reveal, rows }])), truth: fillNames(t.sealed.truth, names) };
  if (state.hide) h.hideLocked = state.hide.locked;
  // 宣读稿：这一幕要读的几段（手册原文，只给主持人）
  const read = t.read?.at?.[state.stage];
  if (read) h.read = read.map(k => t.read.sections[k]).filter(Boolean);
  return h;
}

// 背景音乐：章节一首；按幕换的放这一幕的；按人分曲的（第三章个人线）放正在走线的人的，两条线之间接着放上一位的
function bgmOf(t, state) {
  if (t?.bgmAt?.[state.stage]) return t.bgmAt[state.stage]; // 按幕换曲（第四章三场战斗各一首）
  if (!t?.bgmBy) return t?.bgm || null;
  const J = state.journey;
  const pc = J?.cur || Object.keys(J?.done || {}).pop();
  return (pc && t.bgmBy[pc]) || t.bgm || null;
}

// 转场大字：按角色分开写的给本人那份；按死者分开写的取 victim；主持人看第一份不空的，外加给主持人的提示
export function gateOf(t, stageId, who, fill, victim = null) {
  const st = t.stages?.[stageId] || {};
  const host = who.role === 'host';
  let lines = st.all || [];
  if (st.byPc) lines = host ? Object.values(st.byPc).find(l => l.length) || [] : (who.pc ? st.byPc[who.pc] : null) ?? st.all ?? [];
  else if (st.byVictim) {
    const mid = (victim && st.byVictim[victim]) || Object.values(st.byVictim)[0] || [];
    lines = [...(st.intro || []), { gap: true }, ...mid, { gap: true }, ...(st.outro || [])];
  }
  const ending = st.ending ? { ...st.ending, art: t.art?.[st.ending.art] || null } : null;
  return {
    stage: stageId,
    title: st.title || null,
    bg: st.bg ? t.art?.[st.bg] || null : st.title ? t.titleBg || null : null,
    lines: lines.map(l => (l.gap ? { gap: true } : { ...l, t: fill(l.t), art: l.art ? t.art?.[l.art] || null : l.art })),
    btn: st.btn || '继 续',
    hostNote: host ? st.host || null : null,
    ending,
  };
}

export function fillNames(s, names) {
  return String(s ?? '').replace(/\{(pc\.[a-z0-9]+)\}/g, (_, id) => names[id] || '');
}
const fillAll = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
