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
    // 主持人跳回段落存档点：整份状态换回进入该段落时的样子（名字、技能、道具、进度都在快照里）；
    // 排在它后面的存档点一并丢弃——时间线改写了，不能再往后跳。回到更早的点后重新进入后面的
    // 段落时，存档点会按新时间线重新记录（enterStage 的 recordCheckpoint）。
    'host.gotoChapter'(ctx, a) {
      const { state, story } = ctx;
      const cp = (state.checkpoints || {})[a.id];
      if (!cp) return { error: 'no-checkpoint' };
      const keep = {};
      for (const c of story.checkpoints || []) {
        if (state.checkpoints[c.stage]) keep[c.stage] = state.checkpoints[c.stage];
        if (c.stage === a.id) break;
      }
      const restored = structuredClone(cp.snap);
      for (const k of Object.keys(state)) delete state[k];
      Object.assign(state, restored);
      state.checkpoints = keep;
      ctx.emit('stage.enter', { chapter: state.chapter, stage: state.stage, type: ctx.stage()?.type });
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
