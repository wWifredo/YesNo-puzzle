// 密码锁：组合结果可以给发起人弹出一个密码盘；锁写了 card 的，队伍手里有那张卡就能随时去输。
// 密码只在服务器上，玩家端只知道位数和用什么字符。

export default {
  id: 'lock',
  init(state) { state.locks = { seen: {}, open: {} }; },
  enterChapter(ctx) { ctx.state.locks = { seen: {}, open: {} }; },
  effects: {
    openLock(ctx, a, extra) {
      const L = ctx.chapter()?.locks?.[a.lock];
      if (!L || ctx.state.locks.open[a.lock]) return;
      ctx.state.locks.seen[a.lock] = true;
      ctx.emit('lock.prompt', { lock: a.lock, length: L.code.length, charset: L.charset }, extra.actor || 'actor');
    },
  },
  commands: {
    'lock.try'(ctx, a) {
      const L = ctx.chapter()?.locks?.[a.lock], S = ctx.state.locks;
      if (!L || S.open[a.lock] || !(S.seen[a.lock] || (L.card && ctx.state.cards.held[L.card]))) return { error: 'no-lock' };
      if (!ctx.state.party.pcs[ctx.pc].free) return { error: 'trapped' };
      if (String(a.code).trim().toUpperCase() !== L.code.toUpperCase()) { ctx.emit('lock.fail', { lock: a.lock }); return; }
      S.open[a.lock] = true;
      ctx.changes = [];
      ctx.run(L.onOpen || [], { actor: ctx.pc });
      ctx.emit('lock.opened', { lock: a.lock, actor: ctx.pc, changes: ctx.changes });
      ctx.changes = null;
    },
  },
};
