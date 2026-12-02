// 隐藏任务：主持人发布后，玩家端才出现答题框；玩家填答案，主持人判对错；三人都判对，揭晓这一部分。
// 全部揭晓后主持人可以宣读汤底，之后才能进入下一阶段。任务列表写在 chapter.tasks。

export default {
  id: 'tasks',
  init(state) { state.tasks = blank(); },
  enterChapter(ctx) { ctx.state.tasks = blank(); },
  canAdvance: (ctx) => ctx.state.tasks.truth,
  commands: {
    'task.publish'(ctx, a) {
      const T = ctx.state.tasks;
      if (ctx.stage()?.module !== 'tasks') return { error: 'not-now' };
      if (!ctx.chapter().tasks?.includes(a.task) || T.published[a.task]) return { error: 'bad-task' };
      T.published[a.task] = true;
      T.subs[a.task] = {};
      ctx.emit('task.published', { task: a.task });
    },
    'task.submit'(ctx, a) {
      const T = ctx.state.tasks;
      if (!T.published[a.task] || T.done[a.task]) return { error: 'not-now' };
      const cur = T.subs[a.task][ctx.pc];
      if (cur && cur.verdict !== 'wrong') return { error: 'submitted' };
      const text = String(a.text).trim().slice(0, 40);
      if (!text) return { error: 'empty' };
      T.subs[a.task][ctx.pc] = { text, verdict: 'wait' };
      ctx.emit('task.submitted', { task: a.task, pc: ctx.pc });
    },
    'task.judge'(ctx, a) {
      const T = ctx.state.tasks, s = T.subs[a.task]?.[a.pc];
      if (!s || s.verdict !== 'wait') return { error: 'nothing-to-judge' };
      s.verdict = a.right ? 'right' : 'wrong';
      ctx.emit('task.judged', { task: a.task, pc: a.pc, right: a.right });
      const pcs = Object.keys(ctx.state.party.pcs);
      if (a.right && pcs.every(id => T.subs[a.task][id]?.verdict === 'right')) {
        T.done[a.task] = true;
        ctx.emit('task.done', { task: a.task });
      }
    },
    'truth.reveal'(ctx) {
      const T = ctx.state.tasks, all = ctx.chapter().tasks || [];
      if (T.truth || !all.every(t => T.done[t])) return { error: 'not-yet' };
      T.truth = true;
      ctx.emit('truth.revealed', {});
    },
  },
};

function blank() { return { published: {}, subs: {}, done: {}, truth: false }; }
