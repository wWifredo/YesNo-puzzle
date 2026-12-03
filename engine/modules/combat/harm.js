// 战斗的公共部分：伤害管线、救人链、开战 / 赢了时的挂接、战斗记录。三种玩法都用这里，不各写一套。
// 挂接（谁有什么技能 → 发生什么）全写在剧本的阶段数据 stage.combat 里，这里只认 schema/combat.js 登记过的 act。
// 生命走 party 模块登记的 hp 效果（不直接改别的模块的状态）；道具用掉走 kit 模块的 take 效果。
//
// 战斗记录 C.log：这一幕的语义条目，句子由服务器按文案表挑。
//   { t: 'say' | 'sys' | 'cast', k: 句子键, a: 参数 }    叙述 / 记录里的系统行 / 右上角播报
//   { t: 'banner', h: 挂接 ID 或文案键, by: 生效的技能道具, v: 'ok' | 'fail' | 'zero', a }   横幅（一条一条弹；失败要不要露面由文案定）
//   { t: 'art', k }  配图；{ t: 'hp', pc, d } 生命变化；{ t: 'foe', d } 对手生命变化；{ t: 'die', pc, v } 掷出的点数
//   host: true 的条目只给主持人

import { roll } from '../../core/rng.js';

export const cfgOf = ctx => ctx.stage()?.combat || null;
export const pcsOf = ctx => ctx.story.pcs.map(p => p.id);
export const hpOf = (ctx, pc) => ctx.state.party.pcs[pc].hp;
export const alive = (ctx, pc) => !ctx.state.combat.down[pc] && hpOf(ctx, pc) > 0;
export const die = (ctx, faces = 6) => 1 + Math.floor(roll(ctx.state) * faces);
export const chance = (ctx, p) => roll(ctx.state) < p;

// 记一条；n 是全局序号，客户端靠它只播新的
export function log(ctx, entry) {
  const C = ctx.state.combat;
  C.log.push({ n: ++C.seq, ...entry });
}
// 换一幕：清掉记录（原型每次挑洞 / 每题 / 每回合都清台面）
export function scene(ctx) { const C = ctx.state.combat; C.log = []; C.scene++; }

// 这个人有没有这条挂接要的技能 / 道具；有的话返回生效的那个 ID
export function owned(ctx, h, pc = h.pc) {
  const K = ctx.state.kit, kit = ctx.story.kit;
  const has = id => (kit.skills[id] ? K.skills[pc] : K.items[pc])?.includes(id);
  if (h.unless && has(h.unless)) return null;
  return [].concat(h.by).find(has) || null;
}
export const hooksOf = (ctx, phase) => (cfgOf(ctx)?.[phase] || []);
const fits = (h, opts) => (!h.source || h.source === opts.source) && (!h.from || h.from === opts.from) && (!h.tag || (opts.tags || []).includes(h.tag));

// 横幅：a 里自动带上挂接的主人（owner），文案里可以写 {owner}
export function banner(ctx, h, by, v = 'ok', a = {}) {
  log(ctx, { t: 'banner', h: h.id, by, v, a: { owner: h.pc, ...a } });
}

function setHp(ctx, pc, value) {
  const d = value - hpOf(ctx, pc);
  if (!d) return;
  ctx.run([{ hp: { pc, delta: d } }]);
  log(ctx, { t: 'hp', pc, d });
}
export function addHp(ctx, pc, d) {
  if (!d) return;
  ctx.run([{ hp: { pc, delta: d } }]);
  log(ctx, { t: 'hp', pc, d });
  if (d < 0) ctx.state.combat.hurt[pc] = true;
}
export function foeHurt(ctx, n) {
  const C = ctx.state.combat;
  if (!C.foe || n <= 0) return;
  C.foe.hp -= n;
  log(ctx, { t: 'foe', d: -n });
}
// 不触发任何挂接的扣血（被波及时用）
export function raw(ctx, pc, n) {
  if (ctx.state.combat.down[pc] || n <= 0) return;
  addHp(ctx, pc, -n);
}

// 伤害管线：扣血之前的挂接按数据顺序一条条试，有一条挡住就停；扣完再跑扣血之后的。返回实际扣了多少
export function hurt(ctx, pc, amount, opts = {}) {
  const C = ctx.state.combat;
  if (C.down[pc] || amount <= 0) return 0;
  for (const h of hooksOf(ctx, 'hurt')) {
    if (h.pc !== pc || !fits(h, opts)) continue;
    const by = owned(ctx, h); if (!by) continue;
    if (h.act === 'dodge' && chance(ctx, h.chance)) { banner(ctx, h, by, 'ok', { pc, n: amount }); return 0; }
    if (h.act === 'redirect' && chance(ctx, h.chance)) { banner(ctx, h, by, 'ok', { pc, n: amount }); foeHurt(ctx, amount); return 0; }
    if (h.act === 'immune') { banner(ctx, h, by, 'ok', { pc, n: amount }); return 0; }
    if (h.act === 'halve') {
      amount = Math.floor(amount / 2);
      banner(ctx, h, by, amount > 0 ? 'ok' : 'zero', { pc });
      if (amount <= 0) return 0;
    }
    if (h.act === 'negate' && (h.limit == null || (C.used[h.id] || 0) < h.limit) && chance(ctx, h.chance)) {
      C.used[h.id] = (C.used[h.id] || 0) + 1;
      banner(ctx, h, by, 'ok', { pc, n: amount }); return 0;
    }
    if (h.act === 'lethal' && !C.used[h.id] && hpOf(ctx, pc) - amount <= 0) { C.used[h.id] = 1; banner(ctx, h, by, 'ok', { pc, n: amount }); return 0; }
  }
  addHp(ctx, pc, -amount);
  for (const h of hooksOf(ctx, 'after')) {
    if (h.pc !== pc || !fits(h, opts)) continue;
    const by = owned(ctx, h); if (!by) continue;
    if (h.act === 'splash') {
      const used = h.once === 'round' ? C.roundUsed : C.used;
      if (h.once && used[h.id]) continue;
      if (h.once) used[h.id] = 1;
      const n = h.n === 'same' ? amount : h.n;
      banner(ctx, h, by, 'ok', { pc, n });
      const to = h.to === 'others' ? pcsOf(ctx).filter(x => x !== pc) : h.to;
      for (const o of to) raw(ctx, o, n);
      if (h.foe) foeHurt(ctx, n);
    }
    if (h.act === 'mend') {
      const others = pcsOf(ctx).filter(o => o !== pc && alive(ctx, o)).sort((a, b) => hpOf(ctx, a) - hpOf(ctx, b));
      if (!others.length) continue;
      banner(ctx, h, by, 'ok', { pc: others[0], n: h.n });
      addHp(ctx, others[0], h.n);
    }
  }
  return amount;
}

// 救人链：所有生命见底、还没倒下的人一个个过。遇到要人决定的（例如推不推门）就停下来等，返回 false
export function deaths(ctx) {
  const C = ctx.state.combat;
  for (const pc of pcsOf(ctx)) {
    if (C.down[pc] || hpOf(ctx, pc) > 0) continue;
    if (!dying(ctx, pc)) return false;
  }
  return true;
}

function dying(ctx, pc) {
  const C = ctx.state.combat;
  if (C.noRevive[pc]) return finish(ctx, pc);
  if (cfgOf(ctx).announceLow && !C.low[pc]) { C.low[pc] = 1; log(ctx, { t: 'say', k: 'low', a: { pc } }); }
  for (const h of hooksOf(ctx, 'death')) {
    if (h.act === 'rescue') {
      if (h.pc === pc || !alive(ctx, h.pc)) continue;
      const by = owned(ctx, h); if (!by) continue;
      C.prompt = { kind: 'rescue', pc: h.pc, target: pc, hook: h.id, by };
      return false;
    }
    if (h.pc !== pc) continue;
    const by = owned(ctx, h); if (!by) continue;
    if (h.act === 'revive') {
      if (h.once && C.used[h.id]) continue;
      if (h.once) C.used[h.id] = 1;
      if (h.chance != null) {
        const ok = chance(ctx, h.chance);
        banner(ctx, h, by, ok ? 'ok' : 'fail', { pc });
        if (!ok) continue;
      } else banner(ctx, h, by, 'ok', { pc });
      setHp(ctx, pc, h.hp);
      return saved(ctx, pc);
    }
    if (h.act === 'streak') {
      if (C.used[h.id]) continue;
      C.used[h.id] = 1;
      let total = 0;
      for (let g = 0; g < 20 && die(ctx, h.die) % 2 === 1; g++) total += h.per;
      if (!total) continue;
      banner(ctx, h, by, 'ok', { pc, n: total });
      setHp(ctx, pc, total);
      return saved(ctx, pc);
    }
    if (h.act === 'lucky') {
      if (C.used[h.id]) continue;
      C.used[h.id] = 1;
      const v = die(ctx, h.die), ok = v % 2 === 1;
      log(ctx, { t: 'die', pc, v });
      banner(ctx, h, by, ok ? 'ok' : 'fail', { pc, n: v + h.plus });
      if (!ok) continue;
      setHp(ctx, pc, v + h.plus);
      return saved(ctx, pc);
    }
  }
  return finish(ctx, pc);
}

// 被救回来：别人身上“救人成功额外加生命”的挂接
function saved(ctx, pc) {
  for (const h of hooksOf(ctx, 'rescued')) {
    if (h.pc === pc) continue;
    const by = owned(ctx, h); if (!by) continue;
    banner(ctx, h, by, 'ok', { pc, n: h.hp });
    addHp(ctx, pc, h.hp);
  }
  return true;
}

function finish(ctx, pc) {
  const C = ctx.state.combat;
  C.down[pc] = true;
  if (!C.victim) C.victim = pc;
  setHp(ctx, pc, 0);
  log(ctx, { t: 'say', k: 'down', a: { pc } });
  log(ctx, { t: 'cast', k: 'down', a: { pc } });
  return true;
}

// 推门的人回答了
export function answerRescue(ctx, P, yes) {
  const h = hooksOf(ctx, 'death').find(x => x.id === P.hook);
  if (!yes) return finish(ctx, P.target);
  ctx.run([{ take: { pc: P.pc, item: P.by, how: 'used' } }]);
  banner(ctx, h, P.by, 'ok', { pc: P.target, by: P.pc });
  setHp(ctx, P.target, h.hp);
  return saved(ctx, P.target);
}

// 开战时的挂接
export function opening(ctx) {
  const C = ctx.state.combat;
  // 对手开战加成（写在阶段数据 foeBonus 里）：某人还在场，对手初始生命 +n，上限跟着涨
  for (const b of cfgOf(ctx)?.foeBonus || []) {
    if (!C.foe || !alive(ctx, b.pc)) continue;
    C.foe.hp += b.n; C.foe.max += b.n;
    log(ctx, { t: 'foe', d: b.n });
    banner(ctx, b, null, 'ok', { pc: b.pc, n: b.n });
  }
  for (const h of hooksOf(ctx, 'start')) {
    const by = owned(ctx, h); if (!by) continue;
    if (h.act === 'copyMax') {
      const mx = Math.max(...pcsOf(ctx).map(p => hpOf(ctx, p)));
      if (mx > hpOf(ctx, h.pc)) { banner(ctx, h, by, 'ok', { pc: h.pc, n: mx }); setHp(ctx, h.pc, mx); }
    }
    if (h.act === 'goal') { const from = C.goal; C.goal += h.delta; banner(ctx, h, by, 'ok', { n: C.goal, fx: { target: 'goal', from, to: C.goal } }); }
  }
}

// 分出胜负
export function end(ctx, out) {
  const C = ctx.state.combat;
  if (C.out) return;
  C.out = out; C.prompt = null; C.prop = null; C.propTool = null;
  if (out === 'win') for (const h of hooksOf(ctx, 'win')) {
    const by = owned(ctx, h); if (!by) continue;
    if (h.act === 'unscathed' && !C.hurt[h.pc] && alive(ctx, h.pc)) { banner(ctx, h, by, 'ok', { pc: h.pc, n: h.hp }); addHp(ctx, h.pc, h.hp); }
  }
  ctx.emit('combat.over', { out });
}
