// 技能和道具：每个角色自己的技能栏、道具栏。跟着人走，换章不清空（后面的章节、BOSS 战要用）。
// 技能、道具的规则数据写在剧本 story.kit（等级、生命加成、能不能用）；名字和说明写在剧本文案里。
//   story.kit.skills[id] = { grade, hp? }                 hp：领悟时直接加的生命
//   story.kit.items[id]  = { grade?, equip?: { hp }, use?: { hp } }
//                           equip：拿到就生效、留在栏里；use：点了用掉，生效一次

export default {
  id: 'kit',
  init(state, story) {
    state.kit = { skills: {}, items: {} };
    for (const p of story.pcs) { state.kit.skills[p.id] = []; state.kit.items[p.id] = []; }
  },
  commands: {
    'kit.use'(ctx, a) {
      const pc = ctx.pc, K = ctx.state.kit;
      if (!K.items[pc]?.includes(a.item)) return { error: 'no-item' };
      const def = ctx.story.kit?.items?.[a.item];
      if (!def?.use) return { error: 'not-usable' };
      if (ctx.state.party.pcs[pc].hp <= 0) return { error: 'down' }; // 倒下的人吃不了
      ctx.changes = [];
      ctx.run([{ take: { pc, item: a.item, how: 'used' } }]);
      if (def.use.hp) ctx.run([{ hp: { pc, delta: def.use.hp } }]);
      ctx.emit('kit.used', { pc, item: a.item, changes: ctx.changes });
      ctx.changes = null;
    },
  },
  effects: {
    learn(ctx, a, extra) {
      const pc = who(a.pc, extra), K = ctx.state.kit;
      if (!pc || K.skills[pc].includes(a.skill)) return;
      K.skills[pc].push(a.skill);
      ctx.change({ type: 'learn', pc, skill: a.skill });
      const hp = ctx.story.kit?.skills?.[a.skill]?.hp;
      if (hp) ctx.run([{ hp: { pc, delta: hp } }]);
    },
    give(ctx, a, extra) {
      const pc = who(a.pc, extra), K = ctx.state.kit;
      if (!pc || K.items[pc].includes(a.item)) return;
      K.items[pc].push(a.item);
      ctx.change({ type: 'item', pc, item: a.item });
      const hp = ctx.story.kit?.items?.[a.item]?.equip?.hp;
      if (hp) ctx.run([{ hp: { pc, delta: hp } }]);
    },
    take(ctx, a, extra) {
      const pc = who(a.pc, extra), K = ctx.state.kit;
      if (!pc || !K.items[pc].includes(a.item)) return;
      K.items[pc] = K.items[pc].filter(x => x !== a.item);
      ctx.change({ type: 'item-gone', pc, item: a.item, how: a.how || 'used' });
    },
  },
  conditions: {
    knows: (ctx, a, extra) => ctx.state.kit.skills[who(a.pc, extra)]?.includes(a.skill) || false,
    holds: (ctx, a, extra) => ctx.state.kit.items[who(a.pc, extra)]?.includes(a.item) || false,
  },
};

const who = (pc, extra = {}) => (pc === 'actor' ? extra.actor : pc) || null;
