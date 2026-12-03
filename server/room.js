// 一桌：一份状态、一串连接。指令进来 → 引擎结算 → 按每个连接“谁在看”裁出视图和这一拍，推出去。
// 服务器是唯一的真相；计时（表决超时）也在这里，到点了以系统身份发指令。
// 存不存档不归这里管：每次状态变了调 onChange，重开一局调 onReset，由外面决定怎么存。

import { createGame, dispatch } from '../engine/core/game.js';
import { view } from './view.js';
import { beatsFor } from './text.js';

const FISH_NAMES = [
  '摸鱼大肥鱼', '翻身大肥鱼', '圆滚滚大肥鱼', '冒泡大肥鱼', '锦鲤大肥鱼', '吃瓜大肥鱼',
  '躺平大肥鱼', '清蒸大肥鱼', '红烧大肥鱼', '烤大肥鱼', '糖醋大肥鱼', '水煮大肥鱼',
  '金鳞大肥鱼', '干饭大肥鱼', '蹦跶大肥鱼', '打盹大肥鱼', '偷看大肥鱼', '晒太阳肥鱼',
  '吐泡泡肥鱼', '胖嘟嘟肥鱼', '大尾巴肥鱼', '咸鱼大肥鱼', '肥美大肥鱼', '飘过的大肥鱼',
];

export class Room {
  constructor(entry, { seed = Date.now() % 2147483647, clock = Date } = {}) {
    this.entry = entry;
    this.clock = clock;
    this.conns = new Set();
    this.timers = new Map();
    this.watchNames = new Map();
    this.reset(seed);
  }

  reset(seed = this.clock.now() % 2147483647) {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    this.deadlines = {};
    this.watchNames = new Map();
    this.state = createGame(this.entry.story, { seed });
    this.onReset?.();
    this.push([]);
  }

  // 读档。表决计时不进存档：读回来时还挂着的提议，按超时作废（走引擎，大家会看到“超时未表决”）
  restore(state) {
    this.state = state;
    const id = state.combo?.proposal?.id;
    if (id) this.apply({ role: 'system' }, { type: 'combo.expire', args: { id } });
    const cid = state.combat?.prop?.id;
    if (cid) this.apply({ role: 'system' }, { type: 'combat.expire', args: { id: cid } });
  }

  // 这个连接现在是谁：入座确认的是玩家；开局后没座位的是旁观者；大厅里是还没坐下的人
  who(conn) {
    if (conn.host) return { role: 'host', client: 'host' };
    const pcs = this.state.party.pcs;
    const pc = Object.keys(pcs).find(id => pcs[id].client === conn.client && pcs[id].confirmed);
    if (pc && this.state.phase !== 'lobby') return { role: 'player', client: conn.client, pc };
    if (this.state.phase === 'lobby') return { role: 'lobby', client: conn.client, pc: pc || null };
    const follow = pcs[conn.follow] ? conn.follow : Object.keys(pcs)[0];
    return { role: 'spectator', client: conn.client, pc: follow };
  }

  actor(conn) {
    return conn.host ? { role: 'host', client: 'host' } : { role: 'player', client: conn.client };
  }

  apply(actor, cmd) {
    const r = dispatch(this.entry.story, this.state, actor, cmd, this.clock.now());
    if (r.error) return { error: r.error };
    this.state = r.state;
    this.schedule(r.events);
    this.onChange?.(this.state);
    this.push(r.events);
    return { ok: true };
  }

  // 表决超时：秒数写在章节数据里（chapter.vote.seconds）。提议没了（结算 / 拒绝 / 超时），计时也跟着撤掉
  // 战斗提案的计时键加 'c' 前缀，和组合提案的数字 ID 分开
  schedule(events) {
    const ch = this.entry.story.chapters.find(c => c.id === this.state.chapter);
    for (const ev of events) {
      if (ev.kind === 'combo.proposed' && ch?.vote?.seconds) {
        const ms = ch.vote.seconds * 1000;
        this.deadlines[ev.id] = this.clock.now() + ms;
        this.timers.set(ev.id, setTimeout(() => this.apply({ role: 'system' }, { type: 'combo.expire', args: { id: ev.id } }), ms));
      }
      if (ev.kind === 'combat.proposed' && ch?.vote?.seconds) {
        const ms = ch.vote.seconds * 1000, key = 'c' + ev.id;
        this.deadlines[key] = this.clock.now() + ms;
        this.timers.set(key, setTimeout(() => this.apply({ role: 'system' }, { type: 'combat.expire', args: { id: ev.id } }), ms));
      }
    }
    const live = this.state.combo?.proposal?.id;
    const liveC = this.state.combat?.prop ? 'c' + this.state.combat.prop.id : null;
    for (const [k, t] of this.timers) if (k !== live && k !== liveC) { clearTimeout(t); this.timers.delete(k); delete this.deadlines[k]; }
  }

  spectatorCount() {
    const pcs = Object.values(this.state.party.pcs);
    const seen = new Set();
    for (const c of this.conns) {
      if (c.host || !c.client) continue;
      if (this.state.phase === 'lobby') {
        if (c.watch && !pcs.some(p => p.client === c.client)) seen.add(c.client);
      } else if (!pcs.some(p => p.client === c.client && p.confirmed)) {
        seen.add(c.client);
      }
    }
    return seen.size;
  }

  watchName(client) {
    if (!client) return '大肥鱼';
    if (this.watchNames.has(client)) return this.watchNames.get(client);
    const used = new Set(this.watchNames.values());
    const pool = FISH_NAMES.filter(n => !used.has(n));
    const list = pool.length ? pool : FISH_NAMES;
    const base = list[Math.floor(Math.random() * list.length)];
    let name = base, k = 2;
    while (used.has(name)) name = `${base}${k++}`;
    this.watchNames.set(client, name);
    return name;
  }

  snapshot(conn, events = []) {
    const who = this.who(conn);
    const { story, text } = this.entry;
    const v = view(story, text, this.state, who);
    v.spectators = this.spectatorCount();
    v.me.watching = !conn.host && !!conn.watch && !Object.values(this.state.party.pcs).some(p => p.client === conn.client);
    if (v.me.watching || who.role === 'spectator') v.me.watchName = this.watchName(conn.client);
    if (v.proposal) v.proposal.deadline = this.deadlines[v.proposal.id] || null;
    if (v.combat?.prop) v.combat.prop.deadline = this.deadlines['c' + v.combat.prop.id] || null;
    v.now = this.clock.now();
    // 只发给发起人的事件（例如够不着），引擎已经把 to 换成了角色 ID 或 client:xxx
    const beats = beatsFor(events, { story, T: text, state: this.state, who });
    return { view: v, beats };
  }

  push(events) {
    for (const c of this.conns) c.send(this.snapshot(c, events));
  }

  join(conn) {
    this.conns.add(conn);
    if (conn.watch && this.state.phase === 'lobby') this.push([]);
    else conn.send(this.snapshot(conn));
  }
  leave(conn) {
    this.conns.delete(conn);
    if (conn.watch && this.state.phase === 'lobby') this.push([]);
  }
}
