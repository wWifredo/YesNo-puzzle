// 章节与阶段：剧本 → 章节 → 阶段。阶段只有两种：gate（全黑转场，等主持人继续）和 play（交给一个玩法模块）。
// 换章时只带过“合同”里写的东西（chapter.exit.carry），本章的其余状态全部清掉。
// 一般按顺序往下走；阶段写了 next 就跳过去（next: '@over' 结束整局），玩法模块也可以改道（nextStage）。

export function enterStage(ctx, modules, chapterId, stageId) {
  const { state, story } = ctx;
  const ch = story.chapters.find(c => c.id === chapterId);
  if (!ch) throw new Error(`没有这一章：${chapterId}`);
  if (state.chapter !== chapterId) {
    const prev = story.chapters.find(c => c.id === state.chapter);
    for (const m of modules) m.leaveChapter?.(ctx, prev, ch);
    // 章节旗标只在本章有效
    for (const k of Object.keys(state.flags)) if (prev && k.startsWith(prev.id + '.')) delete state.flags[k];
    state.chapter = chapterId;
    for (const m of modules) m.enterChapter?.(ctx, ch);
  }
  const st = ch.stages.find(s => s.id === stageId) || ch.stages[0];
  state.stage = st.id;
  state.phase = 'play';
  for (const m of modules) if (m.id === st.module) m.onEnter?.(ctx, st);
  recordCheckpoint(ctx);
  ctx.emit('stage.enter', { chapter: ch.id, stage: st.id, type: st.type });
}

// 段落存档点：剧本在 story.checkpoints 里声明（哪个阶段是段落入口、标签叫什么）。
// 进入段落时把整份状态深拷贝一份存进 state.checkpoints（跟着存档走），主持人之后可以整份跳回
// （见 flow 的 host.gotoChapter）。快照里不带 checkpoints 本身：跳回时留哪些存档点，
// 由跳回那一刻的时间线决定，不由快照决定。
function recordCheckpoint(ctx) {
  const { state, story } = ctx;
  const def = (story.checkpoints || []).find(c => c.stage === state.stage);
  if (!def) return;
  if (!state.checkpoints) state.checkpoints = {};
  const snap = structuredClone(state);
  delete snap.checkpoints;
  state.checkpoints[def.stage] = { label: def.label, snap };
}

export function advance(ctx, modules) {
  const { state, story } = ctx;
  const ci = story.chapters.findIndex(c => c.id === state.chapter);
  const ch = story.chapters[ci];
  const si = ch.stages.findIndex(s => s.id === state.stage);
  // 跳转：玩法模块说了算（例如战斗输了去另一幕），否则看阶段自己写的 next；'@over' 是整局结束
  const st = ch.stages[si];
  const jump = modules.find(m => m.id === st.module)?.nextStage?.(ctx, st) || st.next;
  if (jump === '@over') { state.phase = 'over'; return ctx.emit('stage.enter', { chapter: ch.id, stage: null, type: 'over' }); }
  if (jump) return enterStage(ctx, modules, ch.id, jump);
  if (si + 1 < ch.stages.length) return enterStage(ctx, modules, ch.id, ch.stages[si + 1].id);
  const nx = story.chapters[ci + 1];
  if (nx) return enterStage(ctx, modules, nx.id, nx.stages[0].id);
  state.phase = 'over';
  ctx.emit('stage.enter', { chapter: ch.id, stage: null, type: 'over' });
}

export function canAdvance(ctx, modules) {
  const st = ctx.stage();
  if (!st) return false;
  if (st.type === 'gate') return true;
  const m = modules.find(x => x.id === st.module);
  return !!m?.canAdvance?.(ctx, st);
}
