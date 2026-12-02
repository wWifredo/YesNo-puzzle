// 队伍：入座、起名、生命、被困 / 脱困、倒下后同伴凑生命复活。
// 角色的初始生命写在剧本 story.pcs；每章开局谁被困写在 chapter.entry.trapped；复活规则写在 story.revive（章节写 revive: null 就不用）。

const NAME_MAX = 8;

export default {
  id: 'party',
  init(state, story) {
    state.party = { pcs: {} };
    for (const p of story.pcs) state.party.pcs[p.id] = { name: '', client: null, confirmed: false, hp: p.hp, free: true };
  },
  enterChapter(ctx, ch) {
    for (const [id, p] of Object.entries(ctx.state.party.pcs)) p.free = !(ch.entry?.trapped || []).includes(id);
  },
  commands: {
    'seat.claim'(ctx, a) {
      const { state } = ctx, pcs = state.party.pcs, me = ctx.actor.client;
      if (state.phase !== 'lobby') return { error: 'started' };
      if (ctx.actor.role !== 'player' || !me) return { error: 'forbidden' };
      const p = pcs[a.pc];
      if (!p) return { error: 'no-such-seat' };
      if (p.confirmed && p.client !== me) return { error: 'seat-taken' };
      const name = String(a.name || '').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'name-empty' };
      if (Object.entries(pcs).some(([id, o]) => id !== a.pc && o.confirmed && o.name === name)) return { error: 'name-taken' };
      // 一个人只能占一个座位
      for (const o of Object.values(pcs)) if (o.client === me) { o.client = null; o.confirmed = false; }
      p.client = me; p.name = name; p.confirmed = false;
    },
    'seat.confirm'(ctx) {
      if (ctx.state.phase !== 'lobby') return { error: 'started' };
      const p = mine(ctx);
      if (!p) return { error: 'not-seated' };
      p.confirmed = true;
    },
    'seat.release'(ctx) {
      if (ctx.state.phase !== 'lobby') return { error: 'started' };
      const p = mine(ctx);
      if (!p) return { error: 'not-seated' };
      p.client = null; p.confirmed = false; p.name = '';
    },
  },
  effects: {
    hp(ctx, a, extra) {
      const ids = targets(ctx, a.pc, extra);
      for (const id of ids) {
        const p = ctx.state.party.pcs[id];
        p.hp = round(p.hp + a.delta);
        ctx.change({ type: 'hp', pc: id, delta: a.delta });
      }
    },
    free(ctx, a) {
      const p = ctx.state.party.pcs[a.pc];
      if (p.free) return;
      p.free = true;
      ctx.change({ type: 'free', pc: a.pc });
    },
  },
  conditions: {
    free: (ctx, a) => !!ctx.state.party.pcs[a.pc]?.free,
    trapped: (ctx, a) => !ctx.state.party.pcs[a.pc]?.free,
    actor: (ctx, a, extra) => extra.actor === a.pc,
  },
  // 生命归零：其余的人各付一点（不会因此降到 1 以下），倒下的人回到 1
  settle(ctx) {
    const ch = ctx.chapter();
    const R = ch && 'revive' in ch ? ch.revive : ctx.story.revive; // 章节可以关掉（例如战斗章：倒下就是倒下）
    if (!R || ctx.state.phase !== 'play') return;
    const pcs = ctx.state.party.pcs, ids = Object.keys(pcs);
    for (const id of ids) {
      if (pcs[id].hp > 0) continue;
      const others = ids.filter(x => x !== id), each = R.cost / others.length;
      for (const o of others) pcs[o].hp = Math.max(R.floor, round(pcs[o].hp - each));
      pcs[id].hp = R.hp;
      ctx.emit('party.revive', { pc: id, by: others });
    }
  },
};

const mine = ctx => ctx.actor.client ? Object.values(ctx.state.party.pcs).find(o => o.client === ctx.actor.client) : null;

function targets(ctx, who, extra) {
  const ids = Object.keys(ctx.state.party.pcs);
  if (who === 'actor') return extra.actor ? [extra.actor] : [];
  if (who === 'others') return ids.filter(x => x !== extra.actor);
  return ids.includes(who) ? [who] : [];
}

const round = n => Math.round(n * 100) / 100;
