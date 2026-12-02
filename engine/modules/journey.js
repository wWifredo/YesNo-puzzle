// 个人线：几个人一个一个来，轮到的人选一条路线，一节一节往下走、做选择、得技能和道具；其余的人旁观。
// 剧本数据（chapter.journey / chapter.routes）：
//   journey: { routes: { 'pc.a': [路线 ID…] } }            每个角色能选哪几条路线
//   routes[id] = { steps: [ { id, run?: [效果], choices?: [选项] } ] }
//   选项 = { id, need?: 条件, needItem?: 道具 ID, run: [效果], bonus?: { when: 条件, run: [效果] } }
//     need：选之前要满足（例如先领悟某个技能），不满足只告诉选的人；
//     needItem：选了以后要先把这件道具拿出来（道具用掉），拿出来才结算；手里没有就直接结算（原型如此）；
//     bonus：结算时满足条件就多得一份（例如合成技能）。
// 谁能操作：轮到的那个人自己，或者主持人。别人只能看。

export default {
  id: 'journey',
  init(state) { state.journey = null; },
  enterChapter(ctx, ch) { ctx.state.journey = ch.journey ? blank() : null; },
  commands: {
    'journey.begin'(ctx, a) {
      const J = on(ctx); if (!J) return { error: 'not-now' };
      if (J.phase !== 'select') return { error: 'busy' };
      if (!ctx.chapter().journey.routes[a.pc]) return { error: 'no-such-seat' };
      if (J.done[a.pc]) return { error: 'done' };
      const start = pc => {
        Object.assign(J, { cur: pc, phase: 'route', route: null, step: 0, pending: null, hist: [], votes: {}, tie: false });
        ctx.emit('journey.begun', { pc });
      };
      if (ctx.actor.role === 'host') return start(a.pc);
      if (!ctx.pc) return { error: 'not-seated' };
      const undone = Object.keys(ctx.chapter().journey.routes).filter(pc => !J.done[pc]);
      if (undone.length <= 1) return start(a.pc);
      J.votes ||= {};
      if (J.votes[ctx.pc]) return { error: 'submitted' };
      J.votes[ctx.pc] = a.pc;
      J.tie = false;
      const voters = Object.keys(ctx.state.party.pcs).filter(pc => ctx.state.party.pcs[pc].confirmed);
      if (!voters.every(pc => J.votes[pc])) return;
      const tally = {};
      for (const pc of voters) tally[J.votes[pc]] = (tally[J.votes[pc]] || 0) + 1;
      const max = Math.max(...Object.values(tally));
      const winners = Object.keys(tally).filter(pc => tally[pc] === max);
      if (winners.length === 1) return start(winners[0]);
      J.votes = {};
      J.tie = true;
    },
    'journey.route'(ctx, a) {
      const J = mine(ctx); if (J.error) return J;
      if (J.phase !== 'route') return { error: 'not-now' };
      if (!ctx.chapter().journey.routes[J.cur].includes(a.route)) return { error: 'no-route' };
      J.route = a.route; J.step = 0;
      enterStep(ctx, J);
    },
    'journey.choose'(ctx, a) {
      const J = mine(ctx); if (J.error) return J;
      if (J.phase !== 'choose') return { error: 'not-now' };
      const opt = stepOf(ctx, J).choices?.find(c => c.id === a.choice);
      if (!opt) return { error: 'no-choice' };
      const extra = { actor: J.cur };
      if (opt.need && !ctx.test(opt.need, extra)) { ctx.emit('journey.refused', { pc: J.cur, choice: opt.id, why: 'need' }); return; }
      if (opt.needItem && ctx.state.kit.items[J.cur]?.includes(opt.needItem)) {
        J.pending = opt.id; J.phase = 'item';
        ctx.emit('journey.ask', { pc: J.cur, choice: opt.id, item: opt.needItem });
        return;
      }
      resolve(ctx, J, opt);
    },
    'journey.give'(ctx, a) {
      const J = mine(ctx); if (J.error) return J;
      if (J.phase !== 'item') return { error: 'not-now' };
      const opt = stepOf(ctx, J).choices.find(c => c.id === J.pending);
      if (opt.needItem !== a.item) return { error: 'wrong-item' };
      J.pending = null;
      resolve(ctx, J, opt, [{ take: { pc: J.cur, item: a.item, how: 'used' } }]);
    },
    'journey.next'(ctx) {
      const J = mine(ctx); if (J.error) return J;
      if (J.phase === 'result') { J.step++; return enterStep(ctx, J); }
      if (J.phase === 'linedone') {
        Object.assign(J, { cur: null, phase: 'select', route: null, step: 0, pending: null, hist: [], votes: {}, tie: false });
        const all = Object.keys(ctx.chapter().journey.routes);
        if (all.every(pc => J.done[pc])) ctx.emit('journey.all', {});
        return;
      }
      return { error: 'not-now' };
    },
  },
  canAdvance(ctx) {
    const J = ctx.state.journey;
    return !!J && J.phase === 'select' && Object.keys(ctx.chapter().journey.routes).every(pc => J.done[pc]);
  },
};

function blank() { return { phase: 'select', cur: null, route: null, step: 0, pending: null, hist: [], done: {}, votes: {}, tie: false }; }

function on(ctx) { return ctx.stage()?.module === 'journey' ? ctx.state.journey : null; }

// 只有轮到的人自己（或主持人）能往下走
function mine(ctx) {
  const J = on(ctx);
  if (!J || !J.cur) return { error: 'not-now' };
  if (!(ctx.actor.role === 'host' || ctx.pc === J.cur)) return { error: 'not-yours' };
  return J;
}

const stepOf = (ctx, J) => ctx.chapter().routes[J.route].steps[J.step];

// 进入一节：先结算这一节自带的东西（拿到道具、自动领悟），有选项就等选，没有就等“继续”
function enterStep(ctx, J) {
  const st = ctx.chapter().routes[J.route].steps[J.step];
  if (!st) {
    J.done[J.cur] = J.route; J.phase = 'linedone';
    ctx.emit('journey.done', { pc: J.cur, route: J.route });
    return;
  }
  ctx.changes = [];
  ctx.run(st.run || [], { actor: J.cur });
  const changes = ctx.changes; ctx.changes = null;
  J.hist.push({ step: st.id, changes, choice: null, choiceChanges: [] });
  J.phase = st.choices?.length ? 'choose' : 'result';
  ctx.emit('journey.step', { pc: J.cur, route: J.route, step: st.id, changes });
}

function resolve(ctx, J, opt, pre = []) {
  const extra = { actor: J.cur };
  ctx.changes = [];
  ctx.run(pre, extra);
  ctx.run(opt.run || [], extra);
  if (opt.bonus && ctx.test(opt.bonus.when, extra)) {
    const n = ctx.changes.length;
    ctx.run(opt.bonus.run, extra);
    for (const c of ctx.changes.slice(n)) c.syn = true; // 合成得到的：播报和卡片上要标出来
  }
  const changes = ctx.changes; ctx.changes = null;
  const h = J.hist[J.hist.length - 1];
  h.choice = opt.id; h.choiceChanges = changes;
  J.phase = 'result';
  ctx.emit('journey.chosen', { pc: J.cur, route: J.route, step: h.step, choice: opt.id, changes });
}
