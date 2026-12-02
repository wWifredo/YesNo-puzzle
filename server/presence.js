// 在场感：别人的鼠标、狂点出来的特效（+1、花瓣、礼花、烟花）。全局通用，跟游戏规则无关，不进引擎、不存档。
// 只是转发：谁发来一个位置或一次点击，就推给同一桌的其他玩家和旁观者。
//
// 可见性（这里是唯一算的地方）：
// - 主持人不发也不收：主持人的画面和玩家不一样，位置对不上；也免得主持人从鼠标看出什么。
// - 藏匿阶段整个关掉：鼠标停在哪，就暴露了藏在哪。
// - 不转发真实的 client ID，只给一个座次编号；名字用玩家起的名字，没座位的叫“旁观”。
// - 限速：每人每秒最多 15 次移动、25 次点击，多的直接丢掉。

const QUIET_MODULES = new Set(['hide']);
const LIMIT = { move: 15, tap: 25 };
const EFFECTS = new Set(['party', 'plus', 'confetti', 'firework', 'petals', 'leaves', 'fish']);

export function presence(room) {
  const ids = new Map();      // client → 编号（只增不减，断线重连还是同一个颜色）
  const buckets = new Map();  // client → { sec, move, tap }

  const quiet = () => {
    const st = room.entry.story.chapters.find(c => c.id === room.state.chapter)?.stages.find(s => s.id === room.state.stage);
    if (QUIET_MODULES.has(st?.module)) return true;
    const C = room.state.combat;
    if (st?.module === 'combat' && C) {
      if (C.mode === 'quiz' && C.quiz?.phase === 'ask') return true;
      if (C.mode === 'wager' && C.wager?.phase === 'vote') return true;
    }
    return false;
  };
  const allowed = (client, t) => {
    const sec = Math.floor(room.clock.now() / 1000);
    let b = buckets.get(client);
    if (!b || b.sec !== sec) buckets.set(client, b = { sec, move: 0, tap: 0 });
    return ++b[t] <= LIMIT[t];
  };
  const label = client => {
    const conn = [...room.conns].find(c => c.client === client && !c.host);
    if (!conn) return null;
    const who = room.who(conn);
    const pc = who.role === 'player' || who.role === 'lobby' ? who.pc : null;
    return { name: (pc && room.state.party.pcs[pc]?.name) || room.watchName(client), seat: !!pc };
  };
  const num = client => { if (!ids.has(client)) ids.set(client, ids.size); return ids.get(client); };
  const fanout = (from, fx, includeHost = false) => {
    for (const c of room.conns) if ((includeHost || !c.host) && c.client !== from) c.send({ fx });
  };

  let wasQuiet = false;
  return {
    // 状态变了就调一下：刚进入要关掉的阶段时，叫大家把画面上别人的鼠标全收掉
    sync() {
      const q = quiet();
      if (q && !wasQuiet) for (const c of room.conns) if (!c.host) c.send({ fx: { t: 'clear' } });
      wasQuiet = q;
    },
    // 收到一条：{ t: 'move' | 'tap' | 'out' | 'slot', x, y, ef, i, card, clear }
    input(client, m) {
      const t = m?.t;
      if (t !== 'move' && t !== 'tap' && t !== 'out' && t !== 'slot') return { error: 'bad' };
      if (t === 'out') { fanout(client, { t: 'gone', id: num(client) }); return { ok: true }; }
      if (quiet()) return { ok: true, quiet: true };
      if (t === 'slot') {
        const who = label(client);
        if (!who) return { error: 'not-here' };
        if (m.clear === true) {
          fanout(client, { t: 'slot', id: num(client), name: who.name, clear: true }, true);
          return { ok: true };
        }
        if (m.i !== 0 && m.i !== 1) return { error: 'bad' };
        const card = m.card == null ? null : (typeof m.card === 'string' && m.card.length > 0 && m.card.length <= 40 ? m.card : undefined);
        if (card === undefined) return { error: 'bad' };
        fanout(client, { t: 'slot', id: num(client), name: who.name, i: m.i, card }, true);
        return { ok: true };
      }
      if (!allowed(client, t)) return { ok: true, dropped: true };
      const who = label(client);
      if (!who) return { error: 'not-here' };
      const x = Math.min(1, Math.max(0, Number(m.x) || 0)), y = Math.min(1, Math.max(0, Number(m.y) || 0));
      const ef = t === 'tap' ? (!who.seat ? 'fish' : (EFFECTS.has(m.ef) ? m.ef : null)) : null;
      fanout(client, { t, id: num(client), name: who.name, seat: who.seat, x: +x.toFixed(4), y: +y.toFixed(4), ...(ef ? { ef } : {}) });
      return { ok: true };
    },
    leave(client) {
      if ([...room.conns].some(c => c.client === client)) return;
      if (ids.has(client)) fanout(client, { t: 'gone', id: ids.get(client) });
    },
    quiet,
  };
}
