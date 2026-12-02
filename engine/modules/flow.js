// 流程：开局、主持人推进阶段、旗标、给主持人的提示。

export default {
  id: 'flow',
  commands: {
    'game.start'(ctx) {
      const { state, story } = ctx;
      if (state.phase !== 'lobby') return { error: 'started' };
      const pcs = Object.values(state.party.pcs);
      if (!pcs.every(p => p.confirmed)) return { error: 'seats-open' };
      const ch = story.chapters[0];
      ctx.enterStage(ch.id, ch.stages[0].id);
    },
    'stage.next'(ctx) {
      if (ctx.state.phase !== 'play') return { error: 'not-playing' };
      if (!ctx.canAdvance()) return { error: 'not-yet' };
      ctx.advance();
    },
  },
  effects: {
    flag(ctx, a) { ctx.state.flags[a.flag] = true; },
    hostNote(ctx, a) { ctx.emit('host.note', { note: a.note }); },
    stageDone(ctx) { ctx.state.pendingAdvance = true; },
  },
  conditions: {
    flag: (ctx, a) => !!ctx.state.flags[a.flag],
    notFlag: (ctx, a) => !ctx.state.flags[a.flag],
  },
  // 等这条指令的其余结算都做完，再换阶段（这样换阶段的事件排在结算之后）
  settle(ctx) {
    if (ctx.state.pendingAdvance) { delete ctx.state.pendingAdvance; ctx.advance(); }
  },
};
