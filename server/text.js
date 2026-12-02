// 挑句子：引擎只发语义事件，这里按剧本的文案表、按“谁在看”把事件变成一拍（beat）。
// 一拍 = 叙述（narr，屏幕中上，先出）+ 系统播报（cast，右上角，最后出）+ 大字卡（big）+ 给动画用的数据。
// 顺序由这里定好，客户端只照着播，不自己拼句子。

import { fillNames } from './view.js';

export function sees(ev, who) {
  const to = ev.to;
  if (to === 'all') return true;
  if (to === 'host') return who.role === 'host';
  if (to === 'players') return who.role !== 'host';
  if (to.startsWith('client:')) return who.client === to.slice(7);
  return !!who.pc && who.pc === to;
}

export function beatsFor(events, ctx) {
  const out = [];
  for (const ev of events) {
    if (!sees(ev, ctx.who)) continue;
    const b = beat(ev, ctx);
    if (b) out.push(b);
  }
  return out;
}

function beat(ev, { story, T, state, who }) {
  const ch = story.chapters.find(c => c.id === (ev.chapter || state.chapter));
  const t = T.chapters[ch?.id] || {};
  const S = T.system;
  const names = Object.fromEntries(Object.entries(state.party.pcs).map(([id, p]) => [id, p.name]));
  const fill = s => fillNames(s, names);
  const cardName = id => fill(t.cards?.[id]?.name || '');
  const host = who.role === 'host';
  const { kind, to, ...data } = ev;
  const b = { kind, data };
  const casts = changes => (changes || []).flatMap(c => castOf(c, S, names, cardName));

  switch (kind) {
    case 'stage.enter': {
      if (ev.type === 'over') return { kind: 'over', data };
      const st = t.stages?.[ev.stage] || {};
      if (ev.type === 'gate') {
        const lines = st.byPc ? (who.pc ? st.byPc[who.pc] : null) ?? st.all ?? [] : st.all || [];
        const hostLines = host && st.byPc ? Object.values(st.byPc).find(l => l.length) || [] : null;
        return { kind: 'gate', data, title: st.title || null, bg: t.titleBg && st.title ? t.titleBg : null,
          lines: (hostLines || lines).map(l => ({ ...l, t: fill(l.t) })), btn: st.btn || '继 续', hostNote: host ? st.host || null : null };
      }
      const module = ch.stages.find(s => s.id === ev.stage)?.module;
      return { kind: 'play', data, narr: module === 'hide' ? t.hide?.lines?.start : null };
    }
    case 'combo.proposed': return b;
    case 'combo.cancelled': return { ...b, cast: [fill(S[ev.why] || '')] };
    case 'combo.refused': return { ...b, narr: fill(t.refused?.[ev.why]?.narr) };
    case 'combo.result': {
      const x = t.combos?.[ev.combo] || t.combos?.['combo.none'] || {};
      return { ...b, narr: fill(x.narr), cast: [...(x.cast ? [fill(x.cast)] : []), ...casts(ev.changes)], big: bigOf(x.big, fill) };
    }
    case 'tokens.complete': return { ...b, big: bigOf(t.tokens?.[ev.group]?.big, fill) };
    case 'party.revive': return { ...b, cast: [fillNames(S.revive.replace('{pc}', `{${ev.pc}}`), names)] };
    case 'lock.prompt': return { ...b, title: t.locks[ev.lock].title, hint: t.locks[ev.lock].hint };
    case 'lock.fail': return { ...b, narr: fill(t.locks?.fail?.narr), cast: t.locks?.fail?.cast ? [t.locks.fail.cast] : [] };
    case 'lock.opened': {
      const o = t.locks[ev.lock].opened || {};
      return { ...b, narr: fill(o.narr), cast: [...(o.cast ? [fill(o.cast)] : []), ...casts(ev.changes)], big: bigOf(o.big, fill) };
    }
    case 'hide.round': return { ...b, narr: t.hide.lines.again };
    case 'hide.smash': {
      const L = t.hide.lines, spot = t.hide.spots[ev.spot].name, who2 = ev.victims.map(id => names[id]).join('、');
      const mine = who.pc && ev.victims.includes(who.pc);
      const narr = mine ? L.hitMe : (ev.victims.length ? L.hit : L.miss).replace('{spot}', spot).replace('{who}', who2);
      const pop = (ev.victims.length ? t.hide.pop.hit : t.hide.pop.miss).replace('{who}', who2);
      return { ...b, narr, pop, cast: casts(ev.changes) };
    }
    case 'hide.done': return { ...b, narr: t.hide.lines.gone, cast: casts(ev.changes) };
    case 'soup.asked': return { ...b, data: { ...data, name: names[ev.pc] } };
    case 'soup.answered': return { ...b, data: { ...data, name: names[ev.pc] }, cast: who.pc === ev.pc ? [t.answers[ev.answer]] : [] };
    case 'task.published': return { ...b, cast: [t.tasks[ev.task].title] };
    case 'task.submitted': return { ...b, data: { ...data, name: names[ev.pc] } };
    case 'task.judged': {
      const c = ev.right ? fillNames(t.judged.right.replace('{pc}', `{${ev.pc}}`), names) : (who.pc === ev.pc || host ? t.judged.wrong : null);
      return { ...b, cast: c ? [c] : [] };
    }
    case 'task.done': return { ...b, cast: [t.tasks[ev.task].done] };
    case 'truth.revealed': return b;
    case 'host.note': return { ...b, cast: [t.hostNotes?.[ev.note] || ev.note] };
    default: return b;
  }
}

const bigOf = (big, fill) => big ? { title: fill(big.title), sub: fill(big.sub) } : null;

function castOf(c, S, names, cardName) {
  const pc = id => names[id] || '';
  if (c.type === 'gain') return [S.gain.replace('{card}', cardName(c.card))];
  if (c.type === 'lose') return c.silent ? [] : [S[c.how === 'broken' ? 'broken' : 'gone'].replace('{card}', cardName(c.card))];
  if (c.type === 'hp') return [S.hp.replace('{pc}', pc(c.pc)).replace('{delta}', (c.delta > 0 ? '+' : '−') + Math.abs(c.delta))];
  if (c.type === 'free') return [S.free.replace('{pc}', pc(c.pc))];
  return [];
}
