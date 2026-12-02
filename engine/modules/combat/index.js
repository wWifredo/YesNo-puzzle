// 战斗模块：一场对手战。阶段数据 stage.combat 说用哪种玩法（mode）、对手多少血、有哪些挂接、输了去哪一幕。
// 三种玩法各一个文件（挑洞 slots / 默契问答 quiz / 押骰 wager），公共的伤害、救人、记录在 harm.js。
// 这里只做三件事：开战时建状态；把指令分给对应的玩法；一次结算后统一收尾（对手倒了？有人见底？然后交回玩法往下走）。
//
// 状态 state.combat：
//   mode / foe { hp, max } / goal（押骰的目标线）
//   down 已倒下 / noRevive 不能被救 / hurt 这一战掉过血 / low 已经报过“见底”
//   used 这一战用过几次的挂接 / roundUsed 这一回合用过的
//   prompt 等某个人拍板（推不推门、要不要重掷、要不要用手镯）
//   out 'win' | 'lose'；log 这一幕的记录；scene 第几幕；seq 记录序号
//   以及玩法自己的一块（slots / quiz / wager）

import * as H from './harm.js';
import slots from './slots.js';
import quiz from './quiz.js';
import wager from './wager.js';

const MODES = { slots, quiz, wager };

export default {
  id: 'combat',
  init(state) { state.combat = null; },
  onEnter(ctx, st) {
    const cfg = st.combat;
    ctx.state.combat = {
      mode: cfg.mode, foe: cfg.foe ? { hp: cfg.foe.hp, max: cfg.foe.hp } : null, goal: cfg.goal || 0,
      down: {}, noRevive: {}, hurt: {}, low: {}, used: {}, roundUsed: {},
      prompt: null, out: null, log: [], scene: 0, seq: 0,
    };
    MODES[cfg.mode].start(ctx, ctx.state.combat, cfg);
  },
  commands: {
    // 被问到的人拍板（主持人也可以替他点）
    'combat.prompt'(ctx, a) {
      const C = live(ctx); if (!C) return { error: 'not-now' };
      const P = C.prompt;
      if (!P) return { error: 'not-now' };
      if (!can(ctx, P.pc)) return { error: 'not-yours' };
      C.prompt = null;
      const r = P.kind === 'rescue' ? (H.answerRescue(ctx, P, a.yes), 'settle') : MODES[C.mode].answer(ctx, C, P, a.yes);
      return done(ctx, r);
    },
    // 战斗里能拿出来用的道具（例如放大缩小灯）：放大一个人，或者缩小对手
    'combat.tool'(ctx, a) {
      const C = idle(ctx); if (!C) return { error: 'not-now' };
      const t = (H.cfgOf(ctx).tools || []).find(x => x.id === a.tool);
      if (!t || C.used[t.id]) return { error: 'not-now' };
      const by = H.owned(ctx, t); if (!by) return { error: 'no-item' };
      if (!can(ctx, t.pc) || !H.alive(ctx, t.pc)) return { error: 'not-yours' };
      C.used[t.id] = 1;
      if (a.target === 'foe') {
        if (!C.foe) return { error: 'not-now' };
        const n = Math.max(1, Math.floor(C.foe.max * t.shrink));
        H.banner(ctx, t, by, 'ok', { mode: 'shrink', n });
        H.foeHurt(ctx, n);
      } else {
        if (!H.pcsOf(ctx).includes(a.target) || !H.alive(ctx, a.target)) return { error: 'not-now' };
        H.banner(ctx, t, by, 'ok', { mode: 'grow', pc: a.target, n: t.grow });
        H.addHp(ctx, a.target, t.grow);
      }
      return done(ctx, 'settle');
    },
    // 赌命的技能（例如海龟汤）：一半直接赢，一半自己倒下且救不回来
    'combat.gamble'(ctx) {
      const C = idle(ctx); if (!C) return { error: 'not-now' };
      const g = H.cfgOf(ctx).gamble;
      if (!g || C.used[g.id]) return { error: 'not-now' };
      const by = H.owned(ctx, g); if (!by) return { error: 'not-now' };
      if (!can(ctx, g.pc) || !H.alive(ctx, g.pc) || !MODES[C.mode].mayGamble(ctx, C, g)) return { error: 'not-now' };
      C.used[g.id] = 1;
      MODES[C.mode].beforeGamble?.(ctx, C);
      if (H.chance(ctx, g.chance)) {
        H.banner(ctx, g, by, 'ok', { pc: g.pc });
        if (C.foe) { H.foeHurt(ctx, C.foe.hp); }
        H.end(ctx, 'win');
        return done(ctx);
      }
      H.banner(ctx, g, by, 'fail', { pc: g.pc });
      C.noRevive[g.pc] = true;
      H.addHp(ctx, g.pc, -H.hpOf(ctx, g.pc));
      return done(ctx, 'settle');
    },
    ...Object.fromEntries(Object.entries(MODES).flatMap(([id, m]) => Object.entries(m.commands).map(([k, fn]) => [k, (ctx, a) => {
      const C = live(ctx);
      if (!C || C.mode !== id || C.prompt) return { error: 'not-now' };
      const r = fn(ctx, C, a, { can: pc => can(ctx, pc) });
      if (r?.error) return r;
      return done(ctx, r);
    }]))),
  },
  canAdvance(ctx) { const C = ctx.state.combat; return !!C?.out && !C.prompt; },
  // 输了不往下走，跳到剧本写的那一幕
  nextStage(ctx, st) { return ctx.state.combat?.out === 'lose' ? st.combat.lose : null; },
};

const live = ctx => (ctx.stage()?.module === 'combat' && ctx.state.combat && !ctx.state.combat.out) ? ctx.state.combat : null;
const idle = ctx => { const C = live(ctx); return C && !C.prompt ? C : null; };
const can = (ctx, pc) => ctx.actor.role === 'host' || ctx.pc === pc;

// 一次结算之后：对手倒了就赢；有人见底就过救人链（可能停下来等人拍板）；都没事交回玩法往下走
function done(ctx, r) {
  const C = ctx.state.combat;
  if (r === 'settle' && !C.out) {
    if (C.foe && C.foe.hp <= 0) H.end(ctx, 'win');
    else if (H.deaths(ctx)) MODES[C.mode].after(ctx, C);
  }
  ctx.emit('combat.step', { scene: C.scene, seq: C.seq });
}
