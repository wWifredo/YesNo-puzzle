// 默契问答：对手出一道题，参加的人各自暗中作答（别人只看到“已作答”），都答完一起亮。
// 全一样：对手掉血；有一个不一样：参加的人一起挨打（有人能一个人扛下全部）。参加的人都倒下就输。
// 题库写在剧本 stage.combat.quiz.bank：[{ id, opts: 选项个数 }]，题目和选项的字在文案里。抽完重新洗。
// 亮答案的顺序：有两个一样的，先亮那两个，不一样的最后亮（原型）。

import * as H from './harm.js';
import { roll } from '../../core/rng.js';

export default {
  start(ctx, C) {
    C.quiz = { deck: [], qi: 0, round: 0, cur: null, answers: {}, sitOut: {}, ready: {}, phase: 'intro' };
    H.opening(ctx);
    H.log(ctx, { t: 'art', k: 'open' });
    H.log(ctx, { t: 'say', k: 'open' });
  },
  commands: {
    'quiz.next'(ctx, C) {
      const Q = C.quiz;
      if (Q.phase !== 'intro' && Q.phase !== 'shown') return { error: 'not-now' };
      if (ctx.actor.role === 'host') return advance(ctx, C);
      if (!ctx.pc) return { error: 'not-seated' };
      if (!Q.ready) Q.ready = {};
      if (Q.ready[ctx.pc]) return { error: 'submitted' };
      Q.ready[ctx.pc] = true;
      const alive = H.pcsOf(ctx).filter(pc => H.alive(ctx, pc));
      if (alive.every(pc => Q.ready[pc])) return advance(ctx, C);
    },
    // 选择不参加（有这个技能的人自己，或主持人替他点）：只能在两题之间
    'quiz.sit'(ctx, C, a, { can }) {
      const Q = C.quiz;
      if (Q.phase === 'ask') return { error: 'not-now' };
      const h = H.hooksOf(ctx, 'sit').find(x => H.owned(ctx, x) && !Q.sitOut[x.pc] && H.alive(ctx, x.pc));
      if (!h || !can(h.pc)) return { error: 'not-now' };
      Q.sitOut[h.pc] = true;
      H.banner(ctx, h, H.owned(ctx, h), 'ok', { pc: h.pc });
    },
    'quiz.answer'(ctx, C, a) {
      const Q = C.quiz, pc = ctx.pc;
      if (Q.phase !== 'ask') return { error: 'not-now' };
      if (!pc || !standing(ctx, C).includes(pc)) return { error: 'not-yours' };
      if (Q.answers[pc] != null) return { error: 'submitted' };
      const q = cfg(ctx).bank.find(x => x.id === Q.cur);
      if (!(a.opt >= 0 && a.opt < q.opts)) return { error: 'no-choice' };
      Q.answers[pc] = a.opt;
      H.log(ctx, { t: 'cast', k: 'answered', a: { pc } });
      return 'settle';
    },
  },
  mayGamble: (ctx, C) => C.quiz.phase === 'ask',
  answer() { return 'settle'; },
  after(ctx, C) {
    if (H.cfgOf(ctx).anyDeathLose && Object.keys(C.down).length > 0) return H.end(ctx, 'lose');
    const Q = C.quiz, S = standing(ctx, C);
    if (!S.length) return H.end(ctx, 'lose');
    if (Q.phase === 'ask' && S.every(pc => Q.answers[pc] != null)) {
      reveal(ctx, C, S);
      if (C.foe.hp <= 0) return H.end(ctx, 'win');
      if (!H.deaths(ctx)) return;
      if (H.cfgOf(ctx).anyDeathLose && Object.keys(C.down).length > 0) return H.end(ctx, 'lose');
      if (!standing(ctx, C).length) return H.end(ctx, 'lose');
    }
  },
};

const cfg = ctx => H.cfgOf(ctx).quiz;
// 参加这一题的人：还站着、没选择不参加
export const standing = (ctx, C) => H.pcsOf(ctx).filter(pc => H.alive(ctx, pc) && !C.quiz.sitOut[pc]);

function shuffle(ctx, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll(ctx.state) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function advance(ctx, C) {
  const Q = C.quiz, bank = cfg(ctx).bank;
  H.scene(ctx);
  if (Q.qi >= Q.deck.length) {
    if (Q.deck.length) H.log(ctx, { t: 'sys', k: 'reshuffle' });
    Q.deck = shuffle(ctx, bank.map(q => q.id)); Q.qi = 0;
  }
  Q.cur = Q.deck[Q.qi++]; Q.round++; Q.answers = {}; Q.ready = {}; Q.phase = 'ask';
  H.log(ctx, { t: 'art', k: 'ask' });
  H.log(ctx, { t: 'say', k: 'ask', a: { n: Q.round } });
}

function reveal(ctx, C, S) {
  const Q = C.quiz, ans = pc => Q.answers[pc];
  const counts = {};
  for (const pc of S) counts[ans(pc)] = (counts[ans(pc)] || 0) + 1;
  const maj = Object.keys(counts).find(k => counts[k] >= 2);
  const order = maj == null ? S : [...S.filter(pc => String(ans(pc)) === maj), ...S.filter(pc => String(ans(pc)) !== maj)];
  for (const pc of order) H.log(ctx, { t: 'banner', h: 'show', v: 'ok', a: { pc, opt: ans(pc), q: Q.cur } });
  Q.phase = 'shown';
  Q.ready = {};
  const same = S.every(pc => ans(pc) === ans(S[0]));
  Q.last = { same, answers: Object.fromEntries(S.map(pc => [pc, ans(pc)])) };
  if (same) {
    let n = 1;
    for (const h of H.hooksOf(ctx, 'agree')) {
      const by = H.owned(ctx, h); if (!by || !H.alive(ctx, h.pc)) continue;
      H.banner(ctx, h, by, 'ok', { n: h.n }); n += h.n;
    }
    H.log(ctx, { t: 'banner', h: 'same', v: 'ok', a: { n } });
    H.foeHurt(ctx, n);
    H.log(ctx, { t: 'say', k: 'same' });
    H.log(ctx, { t: 'cast', k: 'same', a: { n, left: Math.max(0, C.foe.hp) } });
    return;
  }
  H.log(ctx, { t: 'banner', h: 'differ', v: 'ok' });
  H.log(ctx, { t: 'say', k: 'differ' });
  H.log(ctx, { t: 'cast', k: 'differ' });
  // 有人一个人扛：伤害 = 挨打的人数
  const b = H.hooksOf(ctx, 'bear').find(h => S.includes(h.pc) && H.owned(ctx, h));
  if (b) {
    H.banner(ctx, b, H.owned(ctx, b), 'ok', { pc: b.pc });
    const lost = H.hurt(ctx, b.pc, S.length, { source: 'bear' });
    if (lost) H.log(ctx, { t: 'sys', k: 'lost', a: { pc: b.pc, n: lost } });
    for (const pc of S) if (pc !== b.pc) H.log(ctx, { t: 'sys', k: 'spared', a: { pc } });
    return;
  }
  const min = Math.min(...Object.values(counts));
  for (const pc of S) {
    const lost = H.hurt(ctx, pc, 1, { source: 'miss', tags: counts[ans(pc)] > min ? ['notLeast'] : [] });
    if (lost) H.log(ctx, { t: 'sys', k: 'lost', a: { pc, n: lost } });
  }
}
