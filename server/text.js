// 挑句子：引擎只发语义事件，这里按剧本的文案表、按“谁在看”把事件变成一拍（beat）。
// 一拍 = 叙述（narr，屏幕中上，先出）+ 系统播报（cast，右上角，最后出）+ 大字卡（big）+ 给动画用的数据。
// 顺序由这里定好，客户端只照着播，不自己拼句子。

import { fillNames, gateOf } from './view.js';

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
  // 第三章起名字后面带物种（章节文案里写了 species 才带）
  const names = Object.fromEntries(Object.entries(state.party.pcs).map(([id, p]) => [id, p.name + (t.species?.[id] ? `（${t.species[id]}）` : '')]));
  const fill = s => fillNames(s, names);
  const cardName = id => fill(t.cards?.[id]?.name || '');
  const host = who.role === 'host';
  const { kind, to, ...data } = ev;
  const b = { kind, data };
  const casts = changes => (changes || []).flatMap(c => castOf(c, S, names, cardName, T.kit));

  switch (kind) {
    case 'stage.enter': {
      if (ev.type === 'over') return { kind: 'over', data };
      if (ev.type === 'gate') return { kind: 'gate', data, ...gateOf(t, ev.stage, who, fill, state.combat?.victim || null) };
      const module = ch.stages.find(s => s.id === ev.stage)?.module;
      return { kind: 'play', data, narr: module === 'hide' ? t.hide?.lines?.start : null };
    }
    case 'combo.proposed': return b;
    case 'combo.cancelled': return { ...b, cast: [fill(S[ev.why] || '')] };
    case 'combo.refused': { const r = t.refused?.[ev.why] || {}; return { ...b, narr: fill(r.narr), cast: r.cast ? [fill(r.cast)] : [] }; }
    case 'combo.result': {
      const x = t.combos?.[ev.combo] || t.combos?.['combo.none'] || {};
      const cardInfo = id => ({ id, kind: ch?.cards?.[id]?.kind || 'obj', name: cardName(id), img: t.cards?.[id]?.img || null });
      return { ...b, cards: [cardInfo(ev.a), cardInfo(ev.b)], narr: fill(x.narr), cast: [...(x.cast ? [fill(x.cast)] : []), ...casts(ev.changes)], big: bigOf(x.big, fill) };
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
      const narr = mine && L.hitMe ? L.hitMe : (ev.victims.length ? L.hit : L.miss).replace('{spot}', spot).replace('{who}', who2);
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
    case 'kit.used': {
      const it = T.kit.items[ev.item];
      return { ...b, narr: it.useLine || null, cast: [S.used.replace('{pc}', names[ev.pc]).replace('{item}', it.name), ...casts(ev.changes)] };
    }
    case 'journey.step': case 'journey.chosen': return { ...b, cast: casts(ev.changes) };
    case 'journey.refused': {
      const c = ch.routes[state.journey.route].steps.flatMap(s => s.choices || []).find(x => x.id === ev.choice);
      const sk = c?.need?.knows ? T.kit.skills[c.need.knows.skill].name : '';
      return { ...b, narr: t.lines.needSkill.replace('{skill}', sk) };
    }
    case 'journey.done': return { ...b, cast: [S.lineDone.replace('{pc}', names[ev.pc]).replace('{title}', t.routes[ev.route].title)] };
    case 'journey.all': return { ...b, cast: [S.allDone] };
    default: return b;
  }
}

const bigOf = (big, fill) => big ? { title: fill(big.title), sub: fill(big.sub) } : null;

function castOf(c, S, names, cardName, kit) {
  const pc = id => names[id] || '';
  if (c.type === 'learn' && c.syn && S.synergy) return [S.synergy.replace('{pc}', pc(c.pc)).replace('{skill}', kit.skills[c.skill].name)];
  if (c.type === 'learn') return [S.learn.replace('{pc}', pc(c.pc)).replace('{skill}', kit.skills[c.skill].name)];
  if (c.type === 'item') return [S.item.replace('{pc}', pc(c.pc)).replace('{item}', kit.items[c.item].name)];
  if (c.type === 'item-gone') return [];
  if (c.type === 'gain') return [S.gain.replace('{card}', cardName(c.card))];
  if (c.type === 'lose') return c.silent ? [] : [S[c.how === 'broken' ? 'broken' : 'gone'].replace('{card}', cardName(c.card))];
  if (c.type === 'hp') return [S.hp.replace('{pc}', pc(c.pc)).replace('{delta}', (c.delta > 0 ? '+' : '−') + Math.abs(c.delta))];
  if (c.type === 'free') return [S.free.replace('{pc}', pc(c.pc))];
  return [];
}
