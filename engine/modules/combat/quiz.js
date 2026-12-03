// 默契问答：对手出一道题，参加的人各自暗中作答（别人只看到“已作答”），都答完一起亮。
// 全一样：对手掉血；有一个不一样：参加的人一起挨打（有人能一个人扛下全部）。参加的人都倒下就输。
// 题库写在剧本 stage.combat.quiz.bank：[{ id, opts: 选项个数, cat: 分类, wild?: 带无厘头选项, answer?: 小知识正确选项 }]，
// 题目和选项的字在文案里。抽题分两类：普通题（日常 / 脑洞 / 真心话里没无厘头的）加权随机——日常权重 3、其余 1；
// 带无厘头选项的题和小知识是「穿插题」，不进普通池：第一题必是普通题，出满 2 道普通题后的下一题是穿插位，
// 到穿插位时在两类里随机选一类出题。无厘头每场最多 wildMax 道、小知识（cat: 'know'）每场最多 knowMax 道，
// 两条上限互相独立；一类满额只穿插另一类，两类都满额后全程只出普通题。一局内不重复。
// 小知识题结算后先进 baike 阶段（全员看百科卡），只有主持人能从这一阶段点下一题。
// 亮答案的顺序：有两个一样的，先亮那两个，不一样的最后亮（原型）。

import * as H from './harm.js';
import { roll } from '../../core/rng.js';

export default {
  start(ctx, C) {
    C.quiz = { used: [], wild: 0, know: 0, gap: 0, round: 0, cur: null, answers: {}, ready: {}, phase: 'intro' };
    H.opening(ctx);
    H.log(ctx, { t: 'art', k: 'open' });
    H.log(ctx, { t: 'say', k: 'open' });
  },
  commands: {
    'quiz.next'(ctx, C) {
      const Q = C.quiz;
      // 百科卡阶段：只有主持人能翻页，玩家点不动
      if (Q.phase === 'baike') {
        if (ctx.actor.role !== 'host') return { error: 'not-now' };
        return advance(ctx, C);
      }
      if (Q.phase !== 'intro' && Q.phase !== 'shown') return { error: 'not-now' };
      if (ctx.actor.role === 'host') return advance(ctx, C);
      if (!ctx.pc) return { error: 'not-seated' };
      if (!Q.ready) Q.ready = {};
      if (Q.ready[ctx.pc]) return { error: 'submitted' };
      Q.ready[ctx.pc] = true;
      const alive = H.pcsOf(ctx).filter(pc => H.alive(ctx, pc));
      if (alive.every(pc => Q.ready[pc])) return advance(ctx, C);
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
      if (H.deaths(ctx)) {
        if (H.cfgOf(ctx).anyDeathLose && Object.keys(C.down).length > 0) return H.end(ctx, 'lose');
        if (!standing(ctx, C).length) return H.end(ctx, 'lose');
      } else return; // 救人链还没走完（等推门的人回答），结算没完，先不进百科卡
    }
    // 结算完了、战斗没结束：小知识题亮完答案先过百科卡，停在那里等主持人翻页
    if (Q.phase === 'shown' && !C.out && !C.prompt && cfg(ctx).bank.find(x => x.id === Q.cur)?.cat === 'know') Q.phase = 'baike';
  },
};

const cfg = ctx => H.cfgOf(ctx).quiz;
// 参加这一题的人：还站着的人（不许不参战，人人都要答）
export const standing = (ctx, C) => H.pcsOf(ctx).filter(pc => H.alive(ctx, pc));

// 抽题：Q.gap 记自上道穿插题以来出的普通题数（开局为 0，所以第一题必是普通题）。
// 穿插位 = gap 满 2 且穿插池还有没满额的题；普通题抽空时穿插题先顶（不出重复的），
// 两池都空才重新洗一轮——上限计数和 gap 都不清零，满额的类别这一场不再出。
function advance(ctx, C) {
  const Q = C.quiz, conf = cfg(ctx), bank = conf.bank;
  H.scene(ctx);
  if (Q.gap == null) Q.gap = 0; // 老存档没有这个字段
  const capped = q => (q.wild && Q.wild >= (conf.wildMax ?? Infinity)) || (q.cat === 'know' && Q.know >= (conf.knowMax ?? Infinity));
  const isInter = q => q.wild || q.cat === 'know';
  const pickInter = inter => {
    const kinds = [];
    if (inter.some(x => x.wild)) kinds.push('wild');
    if (inter.some(x => x.cat === 'know')) kinds.push('know');
    const kind = kinds.length === 2 ? kinds[Math.floor(roll(ctx.state) * 2)] : kinds[0];
    const pool = inter.filter(x => kind === 'wild' ? x.wild : x.cat === 'know');
    Q.gap = 0;
    return pool[Math.floor(roll(ctx.state) * pool.length)];
  };
  const pick = () => {
    const ordinary = bank.filter(q => !isInter(q) && !Q.used.includes(q.id));
    const inter = bank.filter(q => isInter(q) && !capped(q) && !Q.used.includes(q.id));
    if (Q.gap >= 2 && inter.length) return pickInter(inter);
    if (ordinary.length) {
      // 普通题加权抽：日常权重 3，其余普通题权重 1
      const weight = x => (x.cat === 'daily' ? 3 : 1);
      let r = roll(ctx.state) * ordinary.reduce((s, x) => s + weight(x), 0);
      let q = ordinary[ordinary.length - 1];
      for (const x of ordinary) { r -= weight(x); if (r < 0) { q = x; break; } }
      Q.gap++;
      return q;
    }
    if (inter.length) return pickInter(inter); // 普通题抽空：穿插题先顶，不出重复题
    return null;
  };
  let q = pick();
  if (!q) {
    H.log(ctx, { t: 'sys', k: 'reshuffle' });
    Q.used = [];
    q = pick() || bank[Math.floor(roll(ctx.state) * bank.length)];
  }
  Q.used.push(q.id);
  if (q.wild) Q.wild++;
  if (q.cat === 'know') Q.know++;
  Q.cur = q.id; Q.round++; Q.answers = {}; Q.ready = {}; Q.phase = 'ask';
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
