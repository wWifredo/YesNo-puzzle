// 挑洞玩法：一个人出战，面前一排格子，每回合洗一次；对手藏在其中一格，其余是陷阱、补给、被困的东西、掉进去的队友。
// 挑中对手打它，挑中别的照格子的种类结算。出战的人倒下就换人，没人能上就输。
// 格子的内容 ID 和种类写在剧本 stage.combat.slots：
//   contents [内容 ID…]；kinds { 内容 ID: foe | trap | cache | bite | ally }
//   trap { pcs, n }：踩中的这几个人各挨 n 点；ally { 出战者: 被误伤的人, '*': 其余情况 }
//   fighters { 角色: { plus?: 对对手伤害加几, half?: 对对手伤害减半, bench?: [这些人还站着时不许上] } }
//   maxReveal：每回合最多排除几格
// 洞的布局只有服务器和主持人知道（见 server/combat-view.js）。

import * as H from './harm.js';
import { roll } from '../../core/rng.js';

export default {
  start(ctx, C) {
    C.slots = { fighter: null, layout: [], excluded: {}, picked: {}, picksLeft: 0, same: -1, round: 0, phase: 'choose', votes: {}, tie: false };
    H.opening(ctx);
    H.log(ctx, { t: 'art', k: 'open' });
    H.log(ctx, { t: 'say', k: 'open' });
  },
  commands: {
    'slots.fighter'(ctx, C, a) {
      const S = C.slots;
      if (S.phase !== 'choose') return { error: 'not-now' };
      const ok = eligible(ctx);
      if (!ok.includes(a.pc)) return { error: 'not-now' };
      if (ctx.actor.role === 'host') return pickFighter(ctx, C, a.pc);
      if (!ctx.pc) return { error: 'not-seated' };
      if (ok.length <= 1) return pickFighter(ctx, C, a.pc);
      if (!S.votes) S.votes = {};
      if (S.votes[ctx.pc]) return { error: 'submitted' };
      S.votes[ctx.pc] = a.pc;
      S.tie = false;
      const voters = H.pcsOf(ctx);
      if (!voters.every(pc => S.votes[pc])) return;
      const tally = {};
      for (const pc of voters) tally[S.votes[pc]] = (tally[S.votes[pc]] || 0) + 1;
      const top = Math.max(...Object.values(tally));
      const winners = Object.keys(tally).filter(k => tally[k] === top);
      if (winners.length === 1) return pickFighter(ctx, C, winners[0]);
      S.votes = {};
      S.tie = true;
    },
    'slots.hit'(ctx, C, a, { can }) {
      const S = C.slots, f = S.fighter;
      if (S.phase !== 'hit' || S.picksLeft <= 0) return { error: 'not-now' };
      if (!can(f)) return { error: 'not-yours' };
      const i = a.slot;
      if (!(i >= 0 && i < S.layout.length) || S.excluded[i]) return { error: 'bad-slot' };
      if (S.same >= 0 ? i !== S.same : S.picked[i]) return { error: 'bad-slot' };
      if (S.same === -2) S.same = i;
      S.picked[i] = (S.picked[i] || 0) + 1;
      S.picksLeft--;
      H.scene(ctx);
      return hit(ctx, C, f, S.layout[i], i);
    },
  },
  // 挑洞打起来之后就能赌：持有者还站着就行，不必是出战的人
  mayGamble: (ctx, C, g) => C.slots.phase === 'hit' && H.alive(ctx, g.pc),
  beforeGamble(ctx) { H.scene(ctx); },
  answer() { return 'settle'; },
  // 一次结算完：出战的人倒了就换人；还能挑就接着挑；挑完了洗牌开下一回合
  after(ctx, C) {
    if (H.cfgOf(ctx).anyDeathLose && Object.keys(C.down).length > 0) return H.end(ctx, 'lose');
    const S = C.slots;
    if (S.fighter && C.down[S.fighter]) {
      S.fighter = null;
      if (!eligible(ctx).length) return H.end(ctx, 'lose');
      H.log(ctx, { t: 'say', k: 'fighterDown' });
      S.phase = 'choose';
      S.votes = {};
      S.tie = false;
      return;
    }
    if (!S.fighter) { if (!eligible(ctx).length) H.end(ctx, 'lose'); return; }
    if (S.picksLeft > 0) return;
    C.roundUsed = {};
    H.log(ctx, { t: 'sys', k: 'reshuffle' });
    newRound(ctx, C);
  },
};

function pickFighter(ctx, C, pc) {
  const S = C.slots;
  S.fighter = pc;
  S.votes = {};
  S.tie = false;
  C.roundUsed = {};
  H.scene(ctx);
  H.log(ctx, { t: 'art', k: 'step' });
  H.log(ctx, { t: 'say', k: 'step', a: { pc } });
  const F = cfg(ctx).fighters?.[pc] || {};
  if (F.plus) H.log(ctx, { t: 'sys', k: 'plus', a: { pc, n: F.plus } });
  if (F.half) H.log(ctx, { t: 'sys', k: 'half', a: { pc } });
  newRound(ctx, C);
}

const cfg = ctx => H.cfgOf(ctx).slots;

// 能上场的人：还站着；写了 bench 的，那几个人都倒了才能上
export function eligible(ctx) {
  const F = cfg(ctx).fighters || {};
  return H.pcsOf(ctx).filter(pc => H.alive(ctx, pc) && !(F[pc]?.bench || []).some(o => H.alive(ctx, o)));
}

function shuffle(ctx, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(ctx) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const rnd = ctx => roll(ctx.state);

function newRound(ctx, C) {
  const S = C.slots, f = S.fighter, K = cfg(ctx);
  S.round++;
  S.layout = shuffle(ctx, K.contents);
  S.excluded = {}; S.picked = {};
  // 一回合挑几次：出战者身上第一条生效的
  const ph = H.hooksOf(ctx, 'picks').find(h => h.pc === f && H.owned(ctx, h));
  S.picksLeft = ph ? ph.n : 1;
  S.same = ph?.same ? -2 : -1;
  // 排除错误的格子（按数据顺序，最多 maxReveal 格）
  let count = 0;
  const wrong = () => S.layout.map((c, i) => i).filter(i => K.kinds[S.layout[i]] !== 'foe' && !S.excluded[i]);
  const take = i => { if (i < 0 || S.excluded[i] || count >= K.maxReveal || K.kinds[S.layout[i]] === 'foe') return false; S.excluded[i] = 1; count++; return true; };
  for (const h of H.hooksOf(ctx, 'reveal')) {
    const by = H.owned(ctx, h); if (!by) continue;
    if (h.need === 'fighter' ? h.pc !== f : !H.alive(ctx, h.pc)) continue;
    const got = [];
    for (const c of h.prefer || []) { const i = S.layout.indexOf(c); if (take(i)) got.push(i); }
    if (!got.length && !(h.prefer && h.only)) { const w = wrong(); if (w.length && count < K.maxReveal) { const i = w[Math.floor(rnd(ctx) * w.length)]; take(i); got.push(i); } }
    if (got.length) H.banner(ctx, h, by, 'ok', { slots: got });
  }
  if (ph) H.banner(ctx, ph, H.owned(ctx, ph), 'ok', { n: ph.n });
  S.phase = 'hit';
}

// 出战者身上的攻击挂接；带 once 的加伤，这一战用过就不再算
function attack(ctx, C, f) {
  const list = H.hooksOf(ctx, 'attack').filter(h => h.pc === f && !(h.once === 'fight' && C.used[h.id])).map(h => ({ h, by: H.owned(ctx, h) })).filter(x => x.by);
  const base = list.find(x => x.h.act === 'base');
  const plus = list.filter(x => x.h.act === 'plus');
  return { kill: list.find(x => x.h.act === 'kill'), base, plus, baseN: base ? base.h.n : 1, plusN: plus.reduce((s, x) => s + x.h.n, 0) };
}

function hit(ctx, C, f, content, i) {
  const K = cfg(ctx), kind = K.kinds[content], A = attack(ctx, C, f), F = K.fighters?.[f] || {};
  H.log(ctx, { t: 'art', k: content });
  if (kind === 'foe') {
    H.log(ctx, { t: 'say', k: 'foe', a: { pc: f } });
    if (A.kill) {
      H.banner(ctx, A.kill.h, A.kill.by, 'ok', { pc: f });
      H.foeHurt(ctx, C.foe.hp);
      return 'settle';
    }
    let dmg = 1;
    const parts = [{ k: 'base', n: 1 }];
    if (A.base) { H.banner(ctx, A.base.h, A.base.by, 'ok', { n: A.base.h.n }); dmg = A.base.h.n; parts[0] = { by: A.base.by, k: 'base', n: dmg }; }
    for (const x of A.plus) { H.banner(ctx, x.h, x.by, 'ok', { n: x.h.n }); dmg += x.h.n; parts.push({ by: x.by, n: x.h.n }); if (x.h.once === 'fight') C.used[x.h.id] = 1; }
    if (F.plus) { H.log(ctx, { t: 'banner', h: 'plus', v: 'ok', a: { pc: f, n: F.plus } }); dmg += F.plus; parts.push({ k: 'plus', n: F.plus }); }
    if (F.half) { dmg = Math.max(1, Math.floor(dmg / 2)); H.log(ctx, { t: 'banner', h: 'half', v: 'ok', a: { pc: f, n: dmg } }); parts.push({ k: 'half', n: dmg }); }
    H.foeHurt(ctx, dmg);
    H.log(ctx, { t: 'cast', k: 'foeHit', a: { n: dmg } });
    H.log(ctx, { t: 'sys', k: 'formula', a: { parts, n: dmg }, host: true });
    return 'settle';
  }
  if (kind === 'trap') {
    H.log(ctx, { t: 'say', k: content });
    for (const pc of K.trap.pcs) {
      const lost = H.hurt(ctx, pc, K.trap.n, { source: 'trap' });
      if (lost) H.log(ctx, { t: 'sys', k: 'lost', a: { pc, n: lost } });
    }
    H.log(ctx, { t: 'cast', k: content, a: { n: K.trap.n } });
    return 'settle';
  }
  if (kind === 'cache') {
    const sp = H.hooksOf(ctx, 'cache').find(h => h.pc === f && H.owned(ctx, h));
    if (sp) {
      H.log(ctx, { t: 'say', k: `${content}.spoil` });
      H.banner(ctx, sp, H.owned(ctx, sp), 'ok', { n: sp.n });
      H.foeHurt(ctx, sp.n);
      H.log(ctx, { t: 'cast', k: 'foeHit', a: { n: sp.n } });
    } else {
      H.log(ctx, { t: 'say', k: content });
      for (const pc of H.pcsOf(ctx)) if (!C.down[pc]) H.addHp(ctx, pc, 1);
      H.log(ctx, { t: 'cast', k: content });
    }
    return 'settle';
  }
  if (kind === 'bite') {
    H.log(ctx, { t: 'say', k: content, a: { pc: f } });
    const n = A.plusN > 0 ? A.plusN : 1;
    const lost = H.hurt(ctx, f, n, { source: 'bite' });
    if (lost) H.log(ctx, { t: 'sys', k: 'lost', a: { pc: f, n: lost } });
    H.log(ctx, { t: 'cast', k: content, a: { pc: f, n } });
    return 'settle';
  }
  if (kind === 'ally') {
    const target = K.ally[f] || K.ally['*'];
    if (C.down[target]) { H.log(ctx, { t: 'say', k: `${content}.gone`, a: { pc: f } }); return 'settle'; }
    const n = A.baseN + A.plusN;
    H.log(ctx, { t: 'say', k: content, a: { pc: f } });
    const lost = H.hurt(ctx, target, n, { source: 'ally', from: f });
    if (lost) H.log(ctx, { t: 'say', k: `${content}.hit`, a: { pc: target, n: lost } });
    H.log(ctx, { t: 'cast', k: content, a: { pc: target, n } });
    return 'settle';
  }
  return 'settle';
}
