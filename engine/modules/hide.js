// 藏匿：每人选一处藏好（锁定），主持人砸一处；被砸中的人生命减少，再重新藏；几轮之后，一次没被砸中的人加生命。
// 藏身点、轮数、扣多少、奖多少写在阶段数据里（stage.hide）。主持人看不到谁藏在哪（服务器的可见性负责）。

export default {
  id: 'hide',
  init(state) { state.hide = null; },
  enterChapter(ctx) { ctx.state.hide = null; },
  onEnter(ctx, st) {
    const pcs = Object.keys(ctx.state.party.pcs);
    const z = () => Object.fromEntries(pcs.map(id => [id, null]));
    ctx.state.hide = { round: 1, rounds: st.hide.rounds, phase: 'pick', spot: z(), locked: Object.fromEntries(pcs.map(id => [id, false])), hits: Object.fromEntries(pcs.map(id => [id, 0])), destroyed: [] };
  },
  canAdvance: (ctx) => ctx.state.hide?.phase === 'done',
  commands: {
    'hide.pick'(ctx, a) {
      const H = ctx.state.hide, st = ctx.stage();
      if (!H || H.phase !== 'pick') return { error: 'not-now' };
      if (!st.hide.spots.includes(a.spot) || H.destroyed.includes(a.spot)) return { error: 'bad-spot' };
      if (H.locked[ctx.pc]) return { error: 'locked' };
      H.spot[ctx.pc] = a.spot;
    },
    'hide.lock'(ctx, a) {
      const H = ctx.state.hide;
      if (!H || H.phase !== 'pick') return { error: 'not-now' };
      if (a.on && !H.spot[ctx.pc]) return { error: 'no-spot' };
      H.locked[ctx.pc] = a.on;
      if (Object.values(H.locked).every(Boolean)) H.phase = 'smash';
    },
    'hide.smash'(ctx, a) {
      const H = ctx.state.hide, st = ctx.stage();
      if (!H || H.phase !== 'smash') return { error: 'not-now' };
      if (!st.hide.spots.includes(a.spot) || H.destroyed.includes(a.spot)) return { error: 'bad-spot' };
      H.destroyed.push(a.spot);
      const victims = Object.keys(H.spot).filter(id => H.spot[id] === a.spot);
      ctx.changes = [];
      for (const id of victims) { H.hits[id]++; ctx.run([{ hp: { pc: id, delta: st.hide.hit } }]); }
      ctx.emit('hide.smash', { spot: a.spot, victims, round: H.round, changes: ctx.changes });
      ctx.changes = null;
      if (H.round >= H.rounds) {
        H.phase = 'done';
        const bonus = Object.keys(H.hits).filter(id => H.hits[id] === 0);
        ctx.changes = [];
        for (const id of bonus) ctx.run([{ hp: { pc: id, delta: st.hide.bonus } }]);
        ctx.emit('hide.done', { bonus, changes: ctx.changes });
        ctx.changes = null;
        return;
      }
      H.round++;
      H.phase = 'pick';
      for (const id of Object.keys(H.spot)) {
        H.locked[id] = false;
        if (H.destroyed.includes(H.spot[id])) H.spot[id] = null;
      }
      ctx.emit('hide.round', { round: H.round });
    },
  },
};
