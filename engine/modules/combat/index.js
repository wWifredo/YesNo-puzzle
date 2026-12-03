// 战斗模块：一场对手战。阶段数据 stage.combat 说用哪种玩法（mode）、对手多少血、有哪些挂接、输了去哪一幕。
// 三种玩法各一个文件（挑洞 slots / 默契问答 quiz / 押骰 wager），公共的伤害、救人、记录在 harm.js。
// 这里只做三件事：开战时建状态；把指令分给对应的玩法；一次结算后统一收尾（对手倒了？有人见底？然后交回玩法往下走）。
//
// 状态 state.combat：
//   mode / foe { hp, max } / goal（押骰的目标线）
//   down 已倒下 / noRevive 不能被救 / hurt 这一战掉过血 / low 已经报过“见底”
//   used 这一战用过几次的挂接 / roundUsed 这一回合用过的
//   prompt 等某个人拍板（推不推门、要不要重掷、要不要用手镯）
//   prop 主动技能 / 道具的提案（全员同意才执行）；propTool 提案通过、等持有者选目标的道具
//   out 'win' | 'lose'；log 这一幕的记录；scene 第几幕；seq 记录序号
//   以及玩法自己的一块（slots / quiz / wager）

import * as H from './harm.js';
import slots from './slots.js';
import quiz from './quiz.js';
import wager, { hostRewind } from './wager.js';

const MODES = { slots, quiz, wager };

export default {
  id: 'combat',
  init(state) { state.combat = null; },
  onEnter(ctx, st) {
    const cfg = st.combat;
    ctx.state.combat = {
      mode: cfg.mode, foe: cfg.foe ? { hp: cfg.foe.hp, max: cfg.foe.hp } : null, goal: cfg.goal || 0,
      down: {}, noRevive: {}, hurt: {}, low: {}, used: {}, roundUsed: {},
      prompt: null, prop: null, propSeq: 0, propTool: null, out: null, log: [], scene: 0, seq: 0,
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
    // 主动技能 / 道具：持有者（或主持人代他）发起提案，存活的人全员表决，全同意才执行
    'combat.propose'(ctx, a) {
      const C = idle(ctx); if (!C) return { error: 'not-now' };
      if (C.prop) return { error: 'busy' };
      const act = activeOf(ctx, C, a.kind, a.id);
      if (!act) return { error: 'not-now' };
      if (!can(ctx, act.pc)) return { error: 'not-yours' };
      const votes = {};
      for (const pc of H.pcsOf(ctx)) if (H.alive(ctx, pc)) votes[pc] = null;
      votes[act.pc] = true; // 发起的人算同意
      C.prop = { id: ++C.propSeq, kind: act.kind, tool: act.id, pc: act.pc, votes };
      ctx.emit('combat.proposed', { id: C.prop.id });
      return tallyProp(ctx, C);
    },
    'combat.vote'(ctx, a) {
      const C = live(ctx); if (!C) return { error: 'not-now' };
      const P = C.prop;
      if (!P || P.id !== a.id) return { error: 'no-proposal' };
      if (!ctx.pc || !(ctx.pc in P.votes)) return { error: 'not-yours' };
      if (P.votes[ctx.pc] !== null) return { error: 'voted' };
      P.votes[ctx.pc] = a.yes;
      return tallyProp(ctx, C);
    },
    // 超时未表决完：作废（服务器计时到点以系统身份发）
    'combat.expire'(ctx, a) {
      const C = live(ctx); if (!C) return;
      if (!C.prop || C.prop.id !== a.id) return;
      C.prop = null;
      H.log(ctx, { t: 'sys', k: 'propNo' });
      return done(ctx, 'settle');
    },
    // 战斗里能拿出来用的道具（例如放大缩小灯）：放大一个人，或者缩小对手。只能在提案通过后选目标
    'combat.tool'(ctx, a) {
      const C = idle(ctx); if (!C) return { error: 'not-now' };
      const t = (H.cfgOf(ctx).tools || []).find(x => x.id === a.tool);
      if (!t || C.used[t.id] || C.propTool !== a.tool) return { error: 'not-now' };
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
      C.propTool = null;
      return done(ctx, 'settle');
    },
    // 主持人工具（只有押骰，指令表里 who 是 host）：把一个倒下的人唤回，给 1 点生命；不限次数、没消耗。
    // 唤回的人这一回合先旁观（sidelined），下一回合起再参与投票 / 投掷，免得半路插队把这一注算乱
    'combat.hostRevive'(ctx, a) {
      const C = live(ctx); if (!C || C.mode !== 'wager') return { error: 'not-now' };
      const pc = a.pc;
      if (!H.pcsOf(ctx).includes(pc)) return { error: 'no-player' };
      if (!C.down[pc] && H.hpOf(ctx, pc) > 0) return { error: 'not-down' };
      delete C.down[pc];
      delete C.noRevive[pc];
      H.addHp(ctx, pc, 1 - H.hpOf(ctx, pc));
      if (!C.wager.sidelined) C.wager.sidelined = {};
      C.wager.sidelined[pc] = true;
      H.log(ctx, { t: 'say', k: 'hostRevive', a: { pc } });
      H.log(ctx, { t: 'cast', k: 'hostRevive', a: { pc, n: 1 } });
      ctx.emit('combat.step', { scene: C.scene, seq: C.seq });
    },
    // 主持人工具（只有押骰）：整份回到本回合还没开始选择时，这一回合重来
    'combat.hostRewind'(ctx) {
      const C = live(ctx); if (!C || C.mode !== 'wager' || !C.snap) return { error: 'not-now' };
      hostRewind(ctx, C);
      ctx.emit('combat.step', { scene: C.scene, seq: C.seq });
    },
    ...Object.fromEntries(Object.entries(MODES).flatMap(([id, m]) => Object.entries(m.commands).map(([k, fn]) => [k, (ctx, a) => {
      const C = live(ctx);
      if (!C || C.mode !== id || C.prompt || C.prop) return { error: 'not-now' };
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

// 现在能发起提案的主动项：赌一把的技能（gamble）和能拿出来用的道具（tools）。没写、已用掉、持有者倒下、阶段不对都不行
function activeOf(ctx, C, kind, id) {
  const cfg = H.cfgOf(ctx);
  if (kind === 'gamble') {
    const g = cfg.gamble;
    if (!g || g.id !== id || C.used[g.id] || !H.owned(ctx, g) || !H.alive(ctx, g.pc)) return null;
    if (!MODES[C.mode].mayGamble(ctx, C, g)) return null;
    return { kind, id: g.id, pc: g.pc };
  }
  if (kind === 'tool') {
    const t = (cfg.tools || []).find(x => x.id === id);
    if (!t || C.used[t.id] || !H.owned(ctx, t) || !H.alive(ctx, t.pc)) return null;
    return { kind, id: t.id, pc: t.pc };
  }
  return null;
}

// 提案表决：有人拒绝就作废（不消耗）；全员同意才执行
function tallyProp(ctx, C) {
  const P = C.prop; if (!P) return;
  const vs = Object.values(P.votes);
  if (vs.some(v => v === false)) {
    C.prop = null;
    H.log(ctx, { t: 'sys', k: 'propNo' });
    return done(ctx, 'settle');
  }
  if (vs.every(v => v === true)) {
    C.prop = null;
    if (P.kind === 'gamble') return execGamble(ctx, C);
    C.propTool = P.tool; // 道具：等持有者选目标，combat.tool 只认这个状态
    return done(ctx);
  }
  return done(ctx);
}

// 执行赌一把的技能（例如海龟汤）：掷一次命运——成了对手掉 foe 点血，败了自己掉 self 点血
// 点数写在阶段数据里；没写 foe 时照旧把对手打倒。整场只能发动一次（used 记着，不重复扣）
function execGamble(ctx, C) {
  const g = H.cfgOf(ctx).gamble;
  if (!g || C.used[g.id]) return done(ctx, 'settle');
  const by = H.owned(ctx, g);
  if (!by || !H.alive(ctx, g.pc) || !MODES[C.mode].mayGamble(ctx, C, g)) return done(ctx, 'settle');
  C.used[g.id] = 1;
  MODES[C.mode].beforeGamble?.(ctx, C);
  if (H.chance(ctx, g.chance)) {
    H.banner(ctx, g, by, 'ok', { pc: g.pc, n: g.foe ?? C.foe?.hp });
    if (C.foe) H.foeHurt(ctx, g.foe ?? C.foe.hp);
    if (C.foe && C.foe.hp <= 0) { H.end(ctx, 'win'); return done(ctx); }
    return done(ctx, 'settle');
  }
  H.banner(ctx, g, by, 'fail', { pc: g.pc, n: g.self ?? 3 });
  H.addHp(ctx, g.pc, -(g.self ?? 3));
  return done(ctx, 'settle');
}

// 一次结算之后：对手倒了就赢；有人见底就过救人链（可能停下来等人拍板）；都没事交回玩法往下走
function done(ctx, r) {
  const C = ctx.state.combat;
  if (r === 'settle' && !C.out) {
    if (C.foe && C.foe.hp <= 0) H.end(ctx, 'win');
    else if (H.deaths(ctx)) MODES[C.mode].after(ctx, C);
  }
  ctx.emit('combat.step', { scene: C.scene, seq: C.seq });
}
