// 卡片：队伍手里有哪些卡、收集到的密码片段、扔掉后会回来的卡。
// 每章开局手里有什么写在 chapter.entry.cards；密码片段分组写在 chapter.tokenGroups。

export default {
  id: 'cards',
  init(state) { state.cards = blank(); },
  enterChapter(ctx, ch) {
    ctx.state.cards = blank();
    for (const id of ch.entry?.cards || []) give(ctx.state.cards, id);
  },
  commands: {
    'token.order'(ctx, a) {
      const groups = ctx.chapter()?.tokenGroups || {};
      const [g] = Object.keys(groups);
      const got = ctx.state.cards.tokens[g] || [];
      const order = a.order.map(String);
      if (order.length !== got.length || order.some(v => !got.includes(v))) return { error: 'bad-order' };
      ctx.state.cards.tokens[g] = order;
    },
  },
  effects: {
    gain(ctx, a) { if (give(ctx.state.cards, a.card)) ctx.change({ type: 'gain', card: a.card }); },
    lose(ctx, a) {
      const c = ctx.state.cards;
      if (!c.held[a.card]) return;
      delete c.held[a.card];
      c.order = c.order.filter(x => x !== a.card);
      ctx.change({ type: 'lose', card: a.card, how: a.how || 'gone', silent: !!a.silent });
    },
    token(ctx, a) {
      const t = (ctx.state.cards.tokens[a.group] ||= []);
      if (t.includes(a.value)) return;
      t.push(a.value);
      if (give(ctx.state.cards, a.card)) ctx.change({ type: 'gain', card: a.card });
      const need = ctx.chapter()?.tokenGroups?.[a.group]?.values || [];
      if (need.length && need.every(v => t.includes(v))) ctx.state.cards.complete = a.group;
    },
    respawn(ctx, a) { ctx.state.cards.respawn.push({ card: a.card, left: a.after, unlessToken: a.unlessToken || null }); },
  },
  conditions: {
    has: (ctx, a) => !!ctx.state.cards.held[a.card],
    notHas: (ctx, a) => !ctx.state.cards.held[a.card],
    token: (ctx, a) => (ctx.state.cards.tokens[a.group] || []).includes(a.value),
  },
  settle(ctx) {
    const c = ctx.state.cards;
    if (c.complete) { ctx.emit('tokens.complete', { group: c.complete }); c.complete = null; }
    // 组合每结算一次，扔掉的卡离回来近一步
    if (!ctx.comboResolved) return;
    for (const r of c.respawn) r.left--;
    for (const r of c.respawn.filter(r => r.left <= 0)) {
      const blocked = r.unlessToken && Object.values(c.tokens).some(t => t.includes(r.unlessToken));
      if (!blocked && give(c, r.card)) ctx.emit('combo.result', { combo: `${r.card}.returns`, a: r.card, b: null, actor: null, changes: [{ type: 'gain', card: r.card }] });
    }
    c.respawn = c.respawn.filter(r => r.left > 0);
  },
};

function blank() { return { held: {}, order: [], tokens: {}, respawn: [], complete: null }; }
function give(c, id) { if (c.held[id]) return false; c.held[id] = true; c.order.push(id); return true; }
