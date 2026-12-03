// 对手战的视图（view.js 调这里）。只在服务器算谁看得到什么：
//   - 挑洞：洞里是什么只给主持人（玩家只知道哪几格排掉了、挑过的格子在记录里亮出来）
//   - 问答：亮答案之前，玩家只看得到自己答了什么、别人“已作答”；主持人实时看得到每个人的答案
//   - 押骰：票没投齐之前，玩家只看得到谁投了；主持人看得到每个人押什么、押多少
//   - 记录里标了 host 的条目（例如伤害构成）只给主持人
// 记录（state.combat.log）是语义条目，这里按文案表翻成句子；客户端只照着播。

import { fillNames } from './view.js';
import { standing } from '../engine/modules/combat/quiz.js';
import { rnd, fixHook, taskCtx } from '../engine/modules/combat/wager.js';
import { eligible } from '../engine/modules/combat/slots.js';

const KEYS = 'ABCDEF';

export function combatView(story, T, t, st, state, who, nm) {
  const C = state.combat;
  if (!C || st?.module !== 'combat') return null;
  const c = t.combat[st.id], cfg = st.combat;
  const host = who.role === 'host';
  const myPc = who.role === 'player' ? who.pc : null;
  const can = pc => host || myPc === pc;
  const kitName = id => T.kit.skills[id]?.name || T.kit.items[id]?.name || '';
  const art = k => (k && t.art?.[k]) || null;
  const pcs = story.pcs.map(p => p.id);
  const hpOf = pc => state.party.pcs[pc].hp;
  const alive = pc => !C.down[pc] && hpOf(pc) > 0;

  // 句子里的占位符
  const fill = (s, a = {}, by) => {
    if (s == null) return null;
    let out = String(s);
    const R = {
      pc: a.pc && nm(a.pc), owner: a.owner && nm(a.owner), by: by && kitName(by), n: a.n, left: a.left, hp: a.hp,
      key: a.opt != null ? KEYS[a.opt] : null, opt: a.q ? c.quiz?.[a.q]?.opts[a.opt] : null,
      name: a.name, tally: a.tally && tally(a.tally), v: a.v && choiceLabel(a.v), dice: a.dice && diceText(a.dice), parts: a.parts && partsText(a.parts),
    };
    for (const [k, v] of Object.entries(R)) if (v != null) out = out.split(`{${k}}`).join(v);
    return fillNames(out, Object.fromEntries(pcs.map(p => [p, nm(p)])));
  };
  const R0 = C.wager ? cfg.wager.rounds[C.wager.idx] : null;
  const tc0 = C.wager && R0 ? taskCtx({ story, state, stage: () => st }, C, R0) : null;
  const choiceLabel = v => {
    if (tc0 && R0?.id === 'r.last' && tc0.th[v] != null && c.labels.thAt) return c.labels.thAt.replace('{n}', tc0.th[v]);
    if (tc0 && (R0?.id === 'r.six15' || R0?.id === 'r.three18')) {
      const pair = R0.id === 'r.six15' ? tc0.six15 : tc0.three18;
      if (v === 'lo' && c.labels.oneChoice) return c.labels.oneChoice.replace('{n}', pair[0]);
      if (v === 'hi' && c.labels.oneChoice) return c.labels.oneChoice.replace('{n}', pair[1]);
      if (v === 'both' && c.labels.pairChoice) return c.labels.pairChoice.replace('{a}', pair[0]).replace('{b}', pair[1]);
    }
    return c.rounds?.[R0?.id]?.choices?.[v] || c.choices?.[v] || v;
  };
  const tally = x => Object.entries(x).map(([v, n]) => fill(c.labels.votes, { n }).replace('{label}', choiceLabel(v))).join(' · ');
  const diceText = d => Object.entries(d).map(([pc, v]) => `${nm(pc)} ${v.join('、')}`).join(' · ');
  const partsText = parts => parts.map(p => fill(p.by ? (p.k === 'base' ? c.parts.baseSkill : c.parts.skill) : c.parts[p.k], { n: p.n }, p.by)).join(' · ');

  // 记录 → 一条条要播的东西
  const log = [];
  const line = (n, kind, text) => { if (text) log.push({ n, kind, text }); };
  for (const e of C.log) {
    if (e.host && !host) continue;
    const a = e.a || {};
    if (e.t === 'say') [].concat(c.say?.[e.k] ?? []).forEach(x => line(e.n, 'say', fill(x, a)));
    else if (e.t === 'sys') line(e.n, 'sys', fill(c.sys?.[e.k], a));
    else if (e.t === 'cast') line(e.n, 'cast', fill(c.cast?.[e.k], a));
    else if (e.t === 'art') { const src = art(c.art?.[e.k]); if (src) log.push({ n: e.n, kind: 'art', src }); }
    else if (e.t === 'hp') log.push({ n: e.n, kind: 'hp', pc: e.pc, d: e.d });
    else if (e.t === 'foe') log.push({ n: e.n, kind: 'foe', d: e.d });
    else if (e.t === 'die') log.push({ n: e.n, kind: 'die', pc: e.pc, v: [e.v] });
    else if (e.t === 'roll') log.push({ n: e.n, kind: 'roll', pc: e.pc, v: e.v });
    else if (e.t === 'banner') {
      const x = c.hooks?.[e.h] || {};
      const name = x.name ? fill(x.name, a) : kitName(e.by);
      const show = note => x.kind && log.push({ n: e.n, kind: 'banner', banner: { kind: x.kind, name, note: fill(note, a, e.by), swap: !!x.swap }, slots: a.slots || null, pc: a.pc || null, fx: a.fx || null });
      if (e.v === 'ok') {
        show(x.tryNote || x.note);
        const m = a.mode && x[a.mode] ? x[a.mode] : x;
        line(e.n, 'say', fill(m.say, a, e.by)); line(e.n, 'sys', fill(m.sys, a, e.by)); line(e.n, 'cast', fill(m.cast, a, e.by));
      } else if (e.v === 'fail') {
        if (x.tryNote || x.failNote) show(x.tryNote || x.failNote);
        line(e.n, 'say', fill(x.fail, a, e.by));
      } else if (e.v === 'zero') { show(x.note); line(e.n, 'sys', fill(x.zero, a, e.by)); }
    }
  }

  const v = {
    mode: C.mode, scene: C.scene, seq: C.seq, out: C.out,
    head: { t: c.head.t, sub: c.head.sub },
    foe: C.foe && c.foe ? { name: c.foe.name, sub: c.foe.sub, art: art(c.foe.art), hp: Math.max(0, C.foe.hp), max: C.foe.max } : null,
    bg: art(c.bg),
    goal: C.mode === 'wager' ? C.goal : null,
    people: pcs.map(pc => ({ pc, name: nm(pc), hp: Math.max(0, hpOf(pc)), down: !!C.down[pc] })),
    labels: c.labels,
    log,
    prompt: null, tools: [], prop: null, actives: [],
  };

  // 等某个人拍板：卡片是那件技能道具本身；按钮只有他（和主持人）有
  if (C.prompt && !C.out) {
    const P = C.prompt, pt = c.prompts?.[P.kind] || {};
    v.prompt = { kind: P.kind, mine: can(P.pc), who: nm(P.pc), line: fill(pt.line, { pc: P.target }), yes: fill(pt.yes, { pc: P.target }), no: fill(pt.no, { pc: P.target }), card: card(story, T, t, P.by) };
  }
  const usable = !C.out && !C.prompt;
  // 主动技能 / 道具：现在能发起提案的列出来；详情卡上给有权发起的人挂「使用」按钮（card.act）
  if (usable && !C.prop) {
    const g = cfg.gamble;
    const phaseOk = C.mode === 'slots' ? C.slots.phase === 'hit' : C.mode === 'quiz' && C.quiz.phase === 'ask';
    if (g && phaseOk && !C.used[g.id] && owns(story, state, g.pc, g.by) && alive(g.pc)) {
      const act = { kind: 'gamble', id: g.id, label: c.labels.useSkill };
      v.actives.push({ ...act, by: g.by, pc: g.pc, name: kitName(g.by), mine: can(g.pc), card: card(story, T, t, g.by, can(g.pc) ? act : null) });
    }
    for (const x of cfg.tools || []) {
      if (C.used[x.id] || !owns(story, state, x.pc, x.by) || !alive(x.pc)) continue;
      const act = { kind: 'tool', id: x.id, label: c.labels.useItem };
      v.actives.push({ ...act, by: x.by, pc: x.pc, name: kitName(x.by), mine: can(x.pc), card: card(story, T, t, x.by, can(x.pc) ? act : null) });
    }
  }
  // 提案进行中：谁想用什么、各人投了什么、我能不能投（截止时间由 room 补上）
  if (C.prop && !C.out) {
    const P = C.prop;
    const byId = P.kind === 'gamble' ? cfg.gamble?.by : (cfg.tools || []).find(x => x.id === P.tool)?.by;
    v.prop = { id: P.id, kind: P.kind, name: kitName(byId), by: P.pc, byName: nm(P.pc), votes: P.votes, canVote: !!myPc && P.votes[myPc] === null, deadline: null };
  }
  // 提案通过的道具（放大缩小灯）：持有者（和主持人）在这里选目标
  for (const x of cfg.tools || []) {
    if (C.propTool !== x.id || C.used[x.id] || !owns(story, state, x.pc, x.by) || !can(x.pc) || !alive(x.pc)) continue;
    const L = c.labels;
    v.tools.push({ id: x.id, name: kitName(x.by), card: card(story, T, t, x.by), live: usable,
      targets: [...pcs.filter(alive).map(pc => ({ id: pc, label: fill(L.grow, { name: state.party.pcs[pc].name }) })), ...(C.foe ? [{ id: 'foe', label: L.shrink }] : [])] });
  }

  if (C.mode === 'slots') v.slots = slotsView();
  if (C.mode === 'quiz') v.quiz = quizView();
  if (C.mode === 'wager') v.wager = wagerView();
  if (host) v.host = { notes: c.host?.notes || [], judge: c.host?.judge || '', ...hostExtra() };
  return v;

  function slotsView() {
    const S = C.slots, F = cfg.slots.fighters || {}, ok = eligible({ story, state, stage: () => st });
    const dmg = () => { // 出战的人打中对手的伤害（原型 HUD）
      const f = S.fighter; if (!f) return 0;
      const hk = (cfg.attack || []).filter(h => h.pc === f && owns(story, state, f, h.by) && !(h.once === 'fight' && C.used[h.id]));
      let d = hk.find(h => h.act === 'base')?.n || 1;
      d += hk.filter(h => h.act === 'plus').reduce((s, h) => s + h.n, 0) + (F[f]?.plus || 0);
      return F[f]?.half ? Math.max(1, Math.floor(d / 2)) : d;
    };
    return {
      phase: S.phase, round: S.round, fighter: S.fighter, count: cfg.slots.contents.length,
      excluded: Object.keys(S.excluded).map(Number), picked: Object.keys(S.picked).map(Number),
      picksLeft: S.picksLeft, same: S.same >= 0 ? S.same : null,
      mine: S.phase === 'hit' && !!S.fighter && can(S.fighter) && usable,
      hud: S.fighter ? fill(c.labels.hud, { pc: S.fighter, n: dmg() }) : null,
      slotArt: art(c.art?.slot),
      choose: S.phase === 'choose' ? pcs.map(pc => ({
        pc, name: nm(pc), hp: Math.max(0, hpOf(pc)),
        state: C.down[pc] || !alive(pc) ? 'down' : ok.includes(pc) ? 'ok' : 'benched',
        votes: Object.values(S.votes || {}).filter(x => x === pc).length,
        votedByMe: !!myPc && S.votes?.[myPc] === pc,
      })) : null,
      canChoose: S.phase === 'choose' && usable && (host || (!!myPc && !S.votes?.[myPc])),
      vote: S.phase === 'choose' ? {
        cast: Object.keys(S.votes || {}).length,
        total: pcs.length,
        mine: (myPc && S.votes?.[myPc]) || null,
        tie: !!S.tie,
        need: ok.length > 1,
      } : null,
      tags: Object.fromEntries(pcs.map(pc => [pc, C.down[pc] ? c.labels.down : S.fighter === pc ? c.labels.fighting : S.fighter ? c.labels.inHole : null])),
    };
  }

  function quizView() {
    const Q = C.quiz, S = standing({ story, state }, C);
    const q = Q.cur ? c.quiz[Q.cur] : null;
    const qb = Q.cur ? cfg.quiz.bank.find(x => x.id === Q.cur) : null;
    const shown = Q.phase === 'shown' || Q.phase === 'baike'; // 百科卡阶段答案早已亮完
    const ready = Q.ready || {};
    const canNext = (Q.phase === 'intro' || shown) && usable;
    const readyCast = pcs.filter(pc => ready[pc]).length;
    // 小知识的正确答案与百科：揭晓前只有主持人这份视图里有（备课、念解答用），玩家视图绝不下发
    const knowCard = q && qb?.cat === 'know' ? { key: KEYS[qb.answer], text: q.opts[qb.answer], body: q.baike, src: q.baikeSrc } : null;
    return {
      phase: Q.phase, round: Q.round,
      q: q && Q.phase !== 'intro' ? { no: fill(c.labels.qNo, { n: Q.round }), text: q.q, opts: q.opts.map((o, i) => ({ i, key: KEYS[i], text: o })) } : null,
      cols: pcs.map(pc => {
        const st0 = C.down[pc] || !alive(pc) ? 'down' : Q.answers[pc] != null ? 'done' : 'answer';
        return { pc, name: nm(pc), state: st0, mine: Q.phase === 'ask' && myPc === pc && st0 === 'answer' && usable,
          // 自己的答案自己看得到；别人的，主持人实时看，玩家等亮
          answer: (host || myPc === pc || shown) && Q.answers[pc] != null ? Q.answers[pc] : null };
      }),
      standing: S,
      same: shown ? Q.last?.same ?? null : null,
      // 百科卡：结算后全员可见，停留到主持人翻页
      baike: Q.phase === 'baike' ? knowCard : null,
      // 主持人预览：小知识题一出题就带上正确答案与百科（仅主持人）
      hostKnow: host && Q.phase !== 'intro' ? knowCard : null,
      next: canNext && (host || (Q.phase !== 'baike' && !!myPc && !ready[myPc])) ? (Q.phase === 'intro' ? c.labels.first : c.labels.next) : null,
      nextReady: canNext && Q.phase !== 'baike' ? { cast: readyCast, total: pcs.length, mine: !!(myPc && ready[myPc]) } : null,
    };
  }

  function wagerView() {
    const W = C.wager, R = R0, rt = c.rounds[R.id], tc = tc0;
    const totalPcs = pcs.length;
    const whoText = tc.aliveCount < totalPcs && c.labels.teamAlive
      ? c.labels.teamAlive.replace('{n}', tc.aliveCount)
      : (c.labels.teamAll || rt.rule);
    const ruleText = tc.aliveCount < totalPcs && rt.rule && c.labels.teamAll
      ? rt.rule.replace(c.labels.teamAll, whoText)
      : rt.rule;
    let condText = rt.cond;
    if (tc.aliveCount < totalPcs && c.labels.teamAll) condText = condText.replace(c.labels.teamAll, whoText);
    if (R.id === 'r.bigsmall' && c.labels.condBigSmall) condText = c.labels.condBigSmall.replace('{who}', whoText).replace('{big}', tc.bigAt).replace('{small}', tc.bigAt - 1);
    else if (R.id === 'r.extreme' && c.labels.condExtreme) condText = c.labels.condExtreme.replace('{who}', whoText).replace('{lo}', tc.extLo).replace('{hi}', tc.extHi);
    else if (R.id === 'r.six15' && c.labels.condPair) condText = c.labels.condPair.replace('{who}', whoText).replace('{a}', tc.six15[0]).replace('{b}', tc.six15[1]);
    else if (R.id === 'r.middle' && c.labels.condMiddle) condText = c.labels.condMiddle.replace('{who}', whoText).replace('{lo}', tc.mid[0]).replace('{hi}', tc.mid[1]);
    else if (R.id === 'r.three18' && c.labels.condPair) condText = c.labels.condPair.replace('{who}', whoText).replace('{a}', tc.three18[0]).replace('{b}', tc.three18[1]);
    else if (R.id === 'r.same' && tc.aliveCount === 1 && c.labels.sameOne) condText = c.labels.sameOne;
    else if (R.id === 'r.vs2' && c.labels.condVs2) condText = c.labels.condVs2.replace('{n}', tc.n);
    if (R.id === 'r.vs2' && W.firstSum != null && c.labels.condVs2First) condText += fill(c.labels.condVs2First, { n: W.firstSum });
    const lastTpl = tc.aliveCount < totalPcs ? (c.labels.lastAlive || c.labels.last) : c.labels.last;
    const head = [fill(c.labels.head, { n: W.round }).replace('{name}', rt.name) + ruleText, condText + (rt.last && tc.last != null ? fill(lastTpl, { n: tc.last }) : '')];
    if (R.choices) head.push(c.labels.odds.replace('{list}', R.choices.map(x => `${choiceLabel(x.v)} ${x.odds}`).join(' · ')));
    const total = pcs.reduce((s, pc) => s + Math.max(0, hpOf(pc)), 0);
    const all = W.phase !== 'vote';
    // 赌注展示：锁定后是注额之和；投票阶段先显示已投者的注额之和
    const betTotal = W.bet ? W.bet.total : pcs.reduce((s, pc) => s + (W.votes[pc]?.stake || 0), 0);
    return {
      phase: W.phase, round: W.round, total, head, dice: R.dice,
      bet: { total: betTotal }, min: W.min || 0, allin: !!W.allin,
      choices: R.choices ? R.choices.map(x => ({ v: x.v, label: choiceLabel(x.v), odds: x.odds })) : null,
      seats: pcs.map(pc => ({
        pc, name: nm(pc), hp: Math.max(0, hpOf(pc)), down: !!C.down[pc],
        voted: !!W.votes[pc],
        // 票：自己的自己看，主持人实时看，别人等票齐
        vote: (host || myPc === pc || all) && W.votes[pc] ? W.votes[pc] : null,
        dice: W.dice[pc] || null, rolling: W.cur === pc,
        mineVote: W.phase === 'vote' && myPc === pc && !C.down[pc] && !W.votes[pc] && usable,
      })),
      cur: W.cur,
      mineRoll: W.phase === 'roll' && !!W.cur && can(W.cur) && usable,
      fix: W.phase === 'roll' && W.cur && fixHook({ story, state, stage: () => st }, C, W.cur) ? true : false,
      // 主持人工具（复活 / 回溯）：只给主持人看，玩家视图里没有这一项
      hostTools: host ? {
        revive: !C.out ? pcs.filter(pc => C.down[pc]).map(pc => ({ pc, name: nm(pc) })) : [],
        canRewind: !!C.snap && !C.out,
      } : null,
      next: W.phase === 'done' && usable && (host || (!!myPc && !W.ready?.[myPc])),
      nextReady: W.phase === 'done' && usable ? { cast: tc.alive.filter(pc => W.ready?.[pc]).length, total: tc.aliveCount, mine: !!(myPc && W.ready?.[myPc]) } : null,
    };
  }

  function hostExtra() {
    if (C.mode === 'slots') {
      const S = C.slots;
      return { title: c.host.live, map: S.layout.length ? S.layout.map((id, i) => ({ i, name: c.slots[id], out: !!S.excluded[i], picked: !!S.picked[i] })) : null, none: c.host.none, ex: c.host.excluded, pk: c.host.picked };
    }
    if (C.mode === 'quiz') return { title: c.host.live, deck: c.host.deck.replace('{n}', C.quiz.round).replace('{all}', cfg.quiz.bank.length).replace('{wild}', cfg.quiz.wildMax).replace('{know}', cfg.quiz.knowMax) };
    if (C.mode === 'wager') return { title: fill(c.host.live).replace('{round}', C.wager.round).replace('{total}', pcs.reduce((s, pc) => s + Math.max(0, hpOf(pc)), 0)).replace('{goal}', C.goal) };
    return {};
  }
}

const owns = (story, state, pc, by) => [].concat(by).some(id => (story.kit.skills[id] ? state.kit.skills[pc] : state.kit.items[pc])?.includes(id));

function card(story, T, t, id, act) {
  if (!id) return null;
  const s = story.kit.skills[id], x = s ? T.kit.skills[id] : T.kit.items[id], d = s || story.kit.items[id];
  if (!x) return null;
  const grade = d.grade ? (s ? T.grades[d.form ? 'form' : 'badge'] : T.grades.item).replace('{grade}', d.grade) : T.grades.plain;
  const out = { id, name: x.name, text: x.effect || x.desc, grade };
  if (act) out.act = act;
  return out;
}
