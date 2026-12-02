// 卡片组合：有人把两张卡放进卡槽 → 提议 → 其余人同意 → 按剧本的组合表结算。
// 组合表写在地图包里（chapter.combos）：每条有 pair（两张卡，可以用 * 代表任意卡）、instant（不用表决）、variants（按条件挑一个）。
// 被困的人：自己不能发起，别人也用不了他这张卡；只有 chapter.reach 里列出的组合例外（够得着的东西）。

export default {
  id: 'combo',
  init(state) { state.combo = { next: 1, proposal: null }; },
  enterChapter(ctx) { ctx.state.combo = { next: 1, proposal: null }; },
  commands: {
    'combo.propose'(ctx, a) {
      const { state } = ctx, ch = ctx.chapter(), C = state.combo;
      if (ctx.stage()?.module !== 'combo') return { error: 'not-now' };
      if (C.proposal) return { error: 'busy' };
      if (a.a === a.b) return { error: 'same-card' };
      if (![a.a, a.b].every(id => usable(ctx, id))) return { error: 'no-card' };
      const entry = find(ch, a.a, a.b);
      const key = pairKey(a.a, a.b);
      // 够不着：被困的人参与的组合，只有 reach 里写了的才行
      const trapped = Object.keys(state.party.pcs).filter(id => !state.party.pcs[id].free);
      const reach = ch.reach || {};
      const blockedBy = trapped.find(id => (a.a === id || a.b === id || ctx.pc === id) && !(reach[id] || []).includes(key));
      if (blockedBy) { ctx.emit('combo.refused', { why: ctx.pc === blockedBy ? 'self-trapped' : 'other-trapped', pc: blockedBy }); return; }
      if (entry?.instant) return resolve(ctx, a.a, a.b, ctx.pc);
      const votes = {};
      for (const [id, p] of Object.entries(state.party.pcs)) if (p.confirmed) votes[id] = null;
      votes[ctx.pc] = true;
      C.proposal = { id: C.next++, a: a.a, b: a.b, by: ctx.pc, votes };
      ctx.emit('combo.proposed', { id: C.proposal.id, a: a.a, b: a.b, by: ctx.pc });
      return tally(ctx);
    },
    'combo.vote'(ctx, a) {
      const P = ctx.state.combo.proposal;
      if (!P || P.id !== a.id) return { error: 'no-proposal' };
      if (P.votes[ctx.pc] !== null) return { error: 'voted' };
      P.votes[ctx.pc] = a.yes;
      return tally(ctx);
    },
    'combo.expire'(ctx, a) {
      const P = ctx.state.combo.proposal;
      if (!P || P.id !== a.id) return;
      ctx.state.combo.proposal = null;
      ctx.emit('combo.cancelled', { id: P.id, why: 'expired' });
    },
  },
};

function tally(ctx) {
  const P = ctx.state.combo.proposal, vs = Object.values(P.votes);
  if (vs.some(v => v === false)) {
    ctx.state.combo.proposal = null;
    const by = Object.keys(P.votes).find(k => P.votes[k] === false);
    ctx.emit('combo.cancelled', { id: P.id, why: 'rejected', pc: by });
    return;
  }
  if (vs.every(v => v === true)) {
    ctx.state.combo.proposal = null;
    resolve(ctx, P.a, P.b, P.by);
  }
}

function resolve(ctx, a, b, actor) {
  const entry = find(ctx.chapter(), a, b);
  const extra = { actor };
  const v = entry?.variants.find(x => ctx.test(x.if, extra));
  ctx.changes = [];
  if (v) ctx.run(v.effects || [], extra);
  ctx.emit('combo.result', { combo: v ? v.id : 'combo.none', a, b, actor, changes: ctx.changes });
  ctx.changes = null;
  ctx.comboResolved = true;
}

export const pairKey = (a, b) => [a, b].sort().join('|');

export function find(ch, a, b) {
  const list = ch?.combos || [];
  const k = pairKey(a, b);
  return list.find(e => pairKey(...e.pair) === k)
    || list.find(e => e.pair.includes('*') && (e.pair.includes(a) || e.pair.includes(b)));
}

function usable(ctx, id) {
  const card = ctx.chapter()?.cards?.[id];
  if (!card) return false;
  if (card.kind === 'pc') return true;
  return !!ctx.state.cards.held[id];
}
