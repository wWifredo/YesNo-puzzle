// 引擎唯一的入口：createGame(story) 建一局；dispatch(story, state, actor, cmd) → { state, events }。
// 不碰网络、不碰页面、不碰文件，也不认识任何剧情名词。剧情全在 story 数据里。
//
// actor：{ role: 'host' | 'player' | 'system', client: 连接的稳定 ID }
// 玩家坐在哪个角色上，由状态里的 party 决定（服务器是唯一的真相）。

import { checkCommand, COMMANDS } from '../schema/commands.js';
import { EVENTS } from '../schema/events.js';
import { EFFECTS, CONDITIONS } from '../schema/effects.js';
import { seedOf } from './rng.js';
import { MODULES } from '../modules/index.js';
import { enterStage, advance, canAdvance } from './stages.js';

const HANDLERS = {}, EFFECT_FN = {}, COND_FN = {};
for (const m of MODULES) {
  for (const [k, fn] of Object.entries(m.commands || {})) { if (HANDLERS[k]) throw new Error(`指令 ${k} 被两个模块处理`); HANDLERS[k] = { fn, mod: m.id }; }
  for (const [k, fn] of Object.entries(m.effects || {})) { if (!EFFECTS[k]) throw new Error(`效果 ${k} 没在 schema 登记`); EFFECT_FN[k] = fn; }
  for (const [k, fn] of Object.entries(m.conditions || {})) { if (!CONDITIONS[k]) throw new Error(`条件 ${k} 没在 schema 登记`); COND_FN[k] = fn; }
}
for (const k of Object.keys(COMMANDS)) if (!HANDLERS[k]) throw new Error(`指令 ${k} 没有模块处理`);
for (const k of Object.keys(EFFECTS)) if (!EFFECT_FN[k]) throw new Error(`效果 ${k} 没有处理函数`);
for (const k of Object.keys(CONDITIONS)) if (!COND_FN[k]) throw new Error(`条件 ${k} 没有处理函数`);

export function createGame(story, { seed = 1 } = {}) {
  const state = { schema: 1, rng: seedOf(seed), phase: 'lobby', chapter: null, stage: null, flags: {} };
  for (const m of MODULES) m.init?.(state, story);
  return state;
}

export function dispatch(story, state0, actor, cmd, now = 0) {
  const err = checkCommand(cmd);
  if (err) return { state: state0, events: [], error: err };
  const def = COMMANDS[cmd.type];
  const state = structuredClone(state0);
  const ctx = makeCtx(story, state, actor, now);
  const who = def.who;
  if (who === 'host' && actor.role !== 'host') return refuse(state0, 'forbidden');
  if (who === 'system' && actor.role !== 'system') return refuse(state0, 'forbidden');
  if (who === 'seat' && !ctx.pc) return refuse(state0, 'not-seated');
  if (who === 'any' && actor.role === 'system') return refuse(state0, 'forbidden');
  const r = HANDLERS[cmd.type].fn(ctx, cmd.args || {});
  if (r && r.error) return refuse(state0, r.error);
  for (const m of MODULES) m.settle?.(ctx);
  return { state, events: ctx.events };
}

const refuse = (state, error) => ({ state, events: [], error });

function makeCtx(story, state, actor, now) {
  const ctx = {
    story, state, actor, now, events: [], changes: null,
    get pc() { return Object.entries(state.party?.pcs || {}).find(([, p]) => p.client && p.client === actor.client && p.confirmed)?.[0] || null; },
    chapter: () => story.chapters.find(c => c.id === state.chapter) || null,
    stage: () => ctx.chapter()?.stages.find(s => s.id === state.stage) || null,
    emit(kind, data = {}, to) {
      if (!EVENTS[kind]) throw new Error(`没登记的事件：${kind}`);
      let t = to || EVENTS[kind].to;
      if (t === 'actor') t = ctx.pc || `client:${actor.client}`;
      ctx.events.push({ kind, to: t, ...data });
    },
    // 跑一串效果；changes 收集这次结算的变化，给播报用
    run(effects = [], extra = {}) {
      for (const e of effects) { const [k] = Object.keys(e); EFFECT_FN[k](ctx, e[k], extra); }
    },
    test(cond, extra = {}) {
      if (cond == null) return true;
      if (Array.isArray(cond)) return cond.every(c => ctx.test(c, extra));
      const [k] = Object.keys(cond);
      return COND_FN[k](ctx, cond[k], extra);
    },
    change(c) { if (ctx.changes) ctx.changes.push(c); },
    // 阶段切换由核心做：模块只说“这一段完了”，不直接调用别的模块
    advance: () => advance(ctx, MODULES),
    canAdvance: () => canAdvance(ctx, MODULES),
    enterStage: (chapterId, stageId) => enterStage(ctx, MODULES, chapterId, stageId),
  };
  return ctx;
}

export { MODULES };
