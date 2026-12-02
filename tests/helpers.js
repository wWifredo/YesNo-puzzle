// 测试用的小工具：开一局、三人入座、发指令。
import { createGame, dispatch } from '../engine/core/game.js';

export const HOST = { role: 'host', client: 'host' };
export const P = { 'pc.a': { role: 'player', client: 'ca' }, 'pc.b': { role: 'player', client: 'cb' }, 'pc.c': { role: 'player', client: 'cc' } };

export function table(story, seed = 1) {
  const t = { s: createGame(story, { seed }), events: [], errors: [] };
  t.do = (actor, type, args = {}) => {
    const r = dispatch(story, t.s, actor, { type, args });
    t.s = r.state; t.events.push(...r.events);
    if (r.error) t.errors.push(`${type}:${r.error}`);
    return r;
  };
  // 提议并让其余人都同意
  t.combo = (pc, a, b) => {
    const r = t.do(P[pc], 'combo.propose', { a, b });
    const pr = t.s.combo.proposal;
    if (pr) for (const [id, v] of Object.entries(pr.votes)) if (v === null) t.do(P[id], 'combo.vote', { id: pr.id, yes: true });
    return r;
  };
  t.last = kind => [...t.events].reverse().find(e => e.kind === kind);
  return t;
}

export function seated(story, seed) {
  const t = table(story, seed);
  for (const [pc, n] of [['pc.a', '甲'], ['pc.b', '乙'], ['pc.c', '丙']]) { t.do(P[pc], 'seat.claim', { pc, name: n }); t.do(P[pc], 'seat.confirm'); }
  return t;
}
