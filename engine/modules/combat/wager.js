// 押骰：没有对手血条，三个人拿自己的生命下注。每一回合一种玩法（剧本写好的表，轮完从头再来）。
// 一注由大家投票定：押法要过半（没过半重投）；注额各自下注，赌注是存活者注额之和；然后一个人一个人掷，其余的人看着。
// 判定一律看所有骰子的合计；赢了每人加“自己的注额 × 赔率”，输了扣自己的注额（不够就扣光）。生命合计超过目标线就赢，全倒下就输。
// 最低押注随回合递增（第 5 回合起 10、第 10 回合起 20、第 15 回合起 50）：注额之和不够就不锁定、重投；
// 存活者生命合计低于最低值时强制全押（注额自动等于各自全部生命，只投押法）。
// 玩法表 stage.combat.wager.rounds：[{ id, dice: 每人几颗, choices?: [{ v, odds }], win?: { v: 条件 }, event?: { odd?, even? }, curse?: { face, mult } }]
//   条件：{ gte } { lte } { gt: 'last' } { lt: 'last' } { eq: 'last' } { odd } { even } { between: [a, b] } { in: [..] } { any: [条件..] } { same: true }
//   last：上一回合同样颗数时的合计；same：每个人自己的合计都一样
//   event：不用押，合计单数 / 双数时每人生命加减；curse：谁的骰子里有 face，谁的注额乘 mult 没收；所有骰子都是 face，全员归零

import * as H from './harm.js';

export default {
  start(ctx, C, cfg) {
    C.goal = cfg.goal;
    C.wager = { round: 0, idx: 0, phase: 'vote', votes: {}, ready: {}, bet: null, queue: [], cur: null, dice: {}, sums: {}, last: {}, prevSums: {}, start: {}, total: null, min: 0, allin: false };
    H.opening(ctx);
    H.log(ctx, { t: 'art', k: 'open' });
    H.log(ctx, { t: 'say', k: 'open' });
    newRound(ctx, C, true);
  },
  commands: {
    'wager.vote'(ctx, C, a) {
      const W = C.wager, pc = ctx.pc, R = rnd(ctx, C);
      if (W.phase !== 'vote') return { error: 'not-now' };
      if (!pc || !H.alive(ctx, pc)) return { error: 'not-yours' };
      if (W.votes[pc]) return { error: 'submitted' };
      if (R.choices) {
        if (!R.choices.some(c => c.v === a.choice)) return { error: 'no-choice' };
        if (W.allin) W.votes[pc] = { v: a.choice, stake: H.hpOf(ctx, pc) }; // 强制全押：注额就是全部生命，不用填
        else {
          if (!(a.stake >= 1 && a.stake <= H.hpOf(ctx, pc))) return { error: 'bad-stake' };
          W.votes[pc] = { v: a.choice, stake: a.stake };
        }
      } else W.votes[pc] = { ok: true };
      const voters = living(ctx);
      if (!voters.every(p => W.votes[p])) return;
      if (!R.choices) return openRolls(ctx, C);
      const tally = {};
      for (const p of voters) tally[W.votes[p].v] = (tally[W.votes[p].v] || 0) + 1;
      const win = Object.keys(tally).find(v => tally[v] * 2 > voters.length);
      if (!win) { H.log(ctx, { t: 'say', k: 'revote', a: { tally } }); W.votes = {}; return; }
      // 注额各自下注（不超过自己当前生命），赌注是注额之和
      const stakes = {}, total = voters.reduce((s, p) => s + (stakes[p] = Math.min(W.votes[p].stake, H.hpOf(ctx, p))), 0);
      // 赌注达不到最低押注：不锁定，整注退回重投（押法票一并作废，和没过半重投同一条回路）
      if (!W.allin && W.min > 0 && total < W.min) { H.log(ctx, { t: 'say', k: 'lowbet', a: { total, n: W.min } }); W.votes = {}; return; }
      const c = R.choices.find(x => x.v === win);
      W.bet = { v: win, odds: c.odds, stakes, total };
      H.log(ctx, { t: 'say', k: 'bet', a: { tally, v: win, total } });
      return openRolls(ctx, C);
    },
    'wager.roll'(ctx, C, a, { can }) {
      const W = C.wager, pc = W.cur;
      if (W.phase !== 'roll' || !pc) return { error: 'not-now' };
      if (!can(pc)) return { error: 'not-yours' };
      const fix = fixHook(ctx, C, pc);
      if (fix ? !(a.face >= 1 && a.face <= 6) : a.face != null) return { error: 'bad-face' };
      if (fix) H.banner(ctx, fix, H.owned(ctx, fix), 'ok', { pc, n: a.face });
      throwDice(ctx, C, pc, fix ? a.face : null);
      const rr = H.hooksOf(ctx, 'reroll').find(h => h.pc === pc && !C.used[h.id] && H.owned(ctx, h));
      if (rr) { C.prompt = { kind: 'reroll', pc, hook: rr.id, by: H.owned(ctx, rr) }; return; }
      return nextRoller(ctx, C);
    },
    'wager.next'(ctx, C) {
      const W = C.wager;
      if (W.phase !== 'done') return { error: 'not-now' };
      if (ctx.actor.role === 'host') return newRound(ctx, C);
      if (!ctx.pc) return { error: 'not-seated' };
      if (!W.ready) W.ready = {};
      if (W.ready[ctx.pc]) return { error: 'submitted' };
      W.ready[ctx.pc] = true;
      if (living(ctx).every(pc => W.ready[pc])) return newRound(ctx, C);
    },
  },
  mayGamble: () => false,
  answer(ctx, C, P, yes) {
    const W = C.wager, h = [...H.hooksOf(ctx, 'reroll'), ...H.hooksOf(ctx, 'undo')].find(x => x.id === P.hook);
    if (P.kind === 'reroll') {
      if (yes) { C.used[h.id] = 1; H.banner(ctx, h, P.by, 'ok', { pc: P.pc }); throwDice(ctx, C, P.pc, null); }
      return nextRoller(ctx, C);
    }
    if (P.kind === 'undo' && yes) {
      ctx.run([{ take: { pc: P.pc, item: P.by, how: 'used' } }]);
      H.addHp(ctx, P.pc, W.start[P.pc] - H.hpOf(ctx, P.pc));
      H.banner(ctx, h, P.by, 'ok', { pc: P.pc, n: W.start[P.pc] });
    }
    return 'settle';
  },
  after(ctx, C) {
    const total = H.pcsOf(ctx).reduce((s, pc) => s + Math.max(0, H.hpOf(ctx, pc)), 0);
    if (total > C.goal) return H.end(ctx, 'win');
    if (!living(ctx).length) return H.end(ctx, 'lose');
    C.wager.phase = 'done';
    C.wager.ready = {};
  },
};

const cfg = ctx => H.cfgOf(ctx).wager;
export const rnd = (ctx, C) => cfg(ctx).rounds[C.wager.idx];
export const living = ctx => H.pcsOf(ctx).filter(pc => !ctx.state.combat.down[pc]);

// 任务系统按当前存活人数实时缩放的判定上下文（与玩家状态严格分开）
export function taskCtx(ctx, C, R) {
  const W = C.wager;
  const alive = living(ctx), aliveCount = alive.length;
  const diceEach = R.dice || 1, n = aliveCount * diceEach;
  const prev = W.prevSums?.[diceEach] || null;
  const last = prev ? alive.reduce((s, pc) => s + (prev[pc] || 0), 0)
    : (aliveCount === H.pcsOf(ctx).length ? (W.last?.[diceEach] ?? null) : null);
  return {
    alive, aliveCount, diceEach, n, last,
    bigAt: Math.floor(3.5 * n) + 1,
    extLo: Math.floor(5 * n / 3),
    extHi: Math.ceil(16 * n / 3),
    six15: [2 * n, 5 * n],
    mid: [3 * n, 4 * n],
    three18: [n, 6 * n],
    th: { t11: Math.ceil(11 * n / 3), t13: Math.ceil(13 * n / 3), t16: Math.ceil(16 * n / 3) },
  };
}
// 这一回合轮到他时能不能自己定点数
export const fixHook = (ctx, C, pc) => H.hooksOf(ctx, 'fix').find(h => h.pc === pc && h.at.includes(C.wager.idx) && H.owned(ctx, h)) || null;

// 最低押注（约束赌注 = 存活者注额之和）：第 5 回合起 10、第 10 回合起 20、第 15 回合起 50，之后保持 50
export const minBetFor = round => (round >= 15 ? 50 : round >= 10 ? 20 : round >= 5 ? 10 : 0);

function newRound(ctx, C, first) {
  const W = C.wager;
  W.round++;
  W.idx = (W.round - 1) % cfg(ctx).rounds.length;
  if (!first) H.scene(ctx);
  W.start = Object.fromEntries(H.pcsOf(ctx).map(pc => [pc, H.hpOf(ctx, pc)]));
  Object.assign(W, { phase: 'vote', votes: {}, ready: {}, bet: null, queue: [], cur: null, dice: {}, sums: {}, total: null, min: 0, allin: false });
  // 最低押注只约束有注可下的回合；跨入新档位的回合先全屏播报一次
  const R = rnd(ctx, C);
  if (R.choices) {
    W.min = minBetFor(W.round);
    if (W.min > 0) {
      const aliveTotal = living(ctx).reduce((s, pc) => s + H.hpOf(ctx, pc), 0);
      if (aliveTotal < W.min) { W.allin = true; H.banner(ctx, { id: 'b3.allin' }, null, 'ok', {}); }
      else if (W.round === 5 || W.round === 10 || W.round === 15) H.banner(ctx, { id: 'b3.minup' }, null, 'ok', { n: W.min });
    }
  }
}

function openRolls(ctx, C) {
  const W = C.wager;
  H.log(ctx, { t: 'say', k: 'rollStart' });
  W.phase = 'roll';
  W.queue = living(ctx);
  return nextRoller(ctx, C);
}

function throwDice(ctx, C, pc, face) {
  const W = C.wager, n = rnd(ctx, C).dice;
  const v = Array.from({ length: n }, (_, k) => (k === 0 && face != null ? face : H.die(ctx, 6)));
  W.dice[pc] = v;
  W.sums[pc] = v.reduce((s, x) => s + x, 0);
  H.log(ctx, { t: 'roll', pc, v });
}

function nextRoller(ctx, C) {
  const W = C.wager;
  W.cur = W.queue.shift() || null;
  if (W.cur) return;
  return settleRound(ctx, C);
}

function test(p, c) {
  if (p.any) return p.any.some(x => test(x, c));
  const ref = v => {
    if (v === 'last') return c.last;
    if (v === 'bigAt') return c.bigAt;
    if (v === 'bigMax') return c.bigAt - 1;
    if (v === 'extLo') return c.extLo;
    if (v === 'extHi') return c.extHi;
    if (typeof v === 'string' && c.th?.[v] != null) return c.th[v];
    return v;
  };
  if (p.gte != null && !(c.T >= ref(p.gte))) return false;
  if (p.lte != null && !(c.T <= ref(p.lte))) return false;
  if (p.gt != null && !(c.T > ref(p.gt))) return false;
  if (p.lt != null && !(c.T < ref(p.lt))) return false;
  if (p.eq != null && !(c.T === ref(p.eq))) return false;
  if (p.odd && c.T % 2 !== 1) return false;
  if (p.even && c.T % 2 !== 0) return false;
  if (p.between) {
    const [lo, hi] = Array.isArray(p.between) ? p.between : c[p.between];
    if (!(c.T >= lo && c.T <= hi)) return false;
  }
  if (p.in) {
    const arr = Array.isArray(p.in) ? p.in : c[p.in];
    if (!arr.includes(c.T)) return false;
  }
  if (p.same) {
    const vals = Object.values(c.sums);
    if (c.rolled.length === 1) {
      const d = c.dice[c.rolled[0]] || [];
      if (!(d.length === 2 && d[0] === d[1])) return false;
    } else if (new Set(vals).size !== 1) return false;
  }
  return true;
}

function settleRound(ctx, C) {
  const W = C.wager, R = rnd(ctx, C), rolled = Object.keys(W.dice);
  const tc = taskCtx(ctx, C, R);
  const T = rolled.reduce((s, pc) => s + W.sums[pc], 0);
  W.total = T; W.phase = 'settle';
  H.log(ctx, { t: 'say', k: 'rolled', a: { dice: W.dice, n: T } });
  if (!W.prevSums) W.prevSums = {};
  W.prevSums[R.dice] = Object.fromEntries(rolled.map(pc => [pc, W.sums[pc]]));
  W.last[R.dice] = T;
  if (R.event) {
    const d = T % 2 === 1 ? R.event.odd : R.event.even;
    if (!d) { H.log(ctx, { t: 'say', k: 'quiet' }); return 'settle'; }
    H.log(ctx, { t: 'banner', h: `event.${R.id}`, v: 'ok' });
    for (const pc of rolled) { H.addHp(ctx, pc, d); H.log(ctx, { t: 'sys', k: d < 0 ? 'loss' : 'gain', a: { pc, n: Math.abs(d), hp: Math.max(0, H.hpOf(ctx, pc)) } }); }
    return 'settle';
  }
  const lost = {};
  if (R.curse && rolled.every(pc => W.dice[pc].every(v => v === R.curse.face))) {
    H.log(ctx, { t: 'banner', h: 'curseAll', v: 'ok' });
    for (const pc of rolled) H.addHp(ctx, pc, -H.hpOf(ctx, pc)); // 全员归零：手镯也救不了（原型）
  } else {
    const B = W.bet, won = test(R.win[B.v], { ...tc, T, sums: W.sums, dice: W.dice, rolled });
    H.log(ctx, { t: 'banner', h: won ? 'verdictWin' : 'verdictLose', v: 'ok', a: { n: T, v: B.v } });
    H.log(ctx, { t: 'say', k: won ? 'hit' : 'miss', a: { n: T, v: B.v } });
    for (const pc of rolled) {
      const paid = Math.min(B.stakes[pc] ?? 0, H.hpOf(ctx, pc));
      if (R.curse && W.dice[pc].includes(R.curse.face)) {
        lost[pc] = paid * R.curse.mult; H.addHp(ctx, pc, -lost[pc]);
        H.log(ctx, { t: 'sys', k: 'cursed', a: { pc, n: lost[pc], hp: Math.max(0, H.hpOf(ctx, pc)) } });
      } else if (won) {
        H.addHp(ctx, pc, paid * B.odds);
        H.log(ctx, { t: 'sys', k: 'gain', a: { pc, n: paid * B.odds, hp: H.hpOf(ctx, pc) } });
      } else {
        lost[pc] = paid; H.addHp(ctx, pc, -paid);
        H.log(ctx, { t: 'sys', k: 'loss', a: { pc, n: paid, hp: Math.max(0, H.hpOf(ctx, pc)) } });
      }
    }
  }
  // 输了的人身上有“让失败不曾发生”的道具：问他用不用
  const u = H.hooksOf(ctx, 'undo').find(h => lost[h.pc] > 0 && H.owned(ctx, h));
  if (u) { C.prompt = { kind: 'undo', pc: u.pc, hook: u.id, by: H.owned(ctx, u) }; return; }
  return 'settle';
}
