// 问答：玩家提问，主持人只能答几种固定的回答（剧本 chapter.soup.answers 里列出来）。
// 问答记录所有人都能回看。

const on = ctx => { const st = ctx.stage(); return st && (st.module === 'soup' || (st.uses || []).includes('soup')); };

export default {
  id: 'soup',
  init(state) { state.soup = { next: 1, log: [] }; },
  enterChapter(ctx) { ctx.state.soup = { next: 1, log: [] }; },
  commands: {
    'soup.ask'(ctx, a) {
      if (!on(ctx)) return { error: 'not-now' };
      const text = String(a.text).trim().slice(0, 120);
      if (!text) return { error: 'empty' };
      const S = ctx.state.soup;
      if (S.log.some(q => q.pc === ctx.pc && !q.departed && q.answer == null)) return { error: 'waiting' };
      const q = { qid: S.next++, pc: ctx.pc, text, answer: null };
      S.log.push(q);
      ctx.emit('soup.asked', { qid: q.qid, pc: q.pc, text });
    },
    'soup.answer'(ctx, a) {
      if (!on(ctx)) return { error: 'not-now' };
      const answers = ctx.chapter()?.soup?.answers || [];
      if (!answers.includes(a.answer)) return { error: 'bad-answer' };
      const q = ctx.state.soup.log.find(x => x.qid === a.qid);
      if (!q || q.answer != null) return { error: 'no-question' };
      q.answer = a.answer;
      ctx.emit('soup.answered', { qid: q.qid, pc: q.pc, answer: a.answer });
    },
  },
};
