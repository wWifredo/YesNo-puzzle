// 客户端主程序：主持人页和玩家页共用。收到服务器的视图就换到对应的画面，收到节拍就排队播。
// 这里只管“显示什么画面”，不判断任何游戏规则：能不能做由服务器说了算，被拒绝了就弹个提示。

import { $, h, wait } from './dom.js';
import { connect } from './net.js';
import { play, toast, idle } from './beats.js';
import { setupSettings, setBgm, volume } from './settings.js';
import { hurt } from './fx/hurt.js';
import { hostRead } from './host-read.js';
import { setupPresence } from './presence.js';
import lobby from './screens/lobby.js';
import gate from './screens/gate.js';
import room from './screens/room.js';
import hide from './screens/hide.js';
import memory from './screens/memory.js';
import over from './screens/over.js';
import journey from './screens/journey.js';
import combat from './screens/combat.js';

const SCREENS = { lobby, gate, room, hide, memory, over, journey, combat };
// 玩法模块 → 画面（模块 ID 是引擎的，不是剧情名词）
const BY_MODULE = { combo: 'room', hide: 'hide', tasks: 'memory', soup: 'memory', journey: 'journey', combat: 'combat' };

const ERR = {
  'not-now': '现在还不行', busy: '还有一个提议没表决完', 'no-card': '这张卡不在手里', 'same-card': '换一张卡',
  'name-taken': '这个名字有人用了', 'name-empty': '先起个名字', 'seat-taken': '这个座位有人了', 'seats-open': '还有人没坐好',
  'not-yet': '还没到时候', locked: '已经锁定了，先取消', 'no-spot': '先选一个地方', 'bad-spot': '那里已经没了',
  waiting: '上一个问题还没回答', submitted: '已经交了', empty: '还没填', trapped: '被困中，无法行动', 'not-yours': '现在轮到别人', done: '这条线已经走完了', 'no-route': '没有这条路', 'no-choice': '没有这个选项', 'wrong-item': '不是这件道具', 'no-item': '没有这件道具', 'not-usable': '这件道具不能直接用', 'no-lock': '现在还不行', offline: '连不上主机',
  'bad-slot': '这一格挑不了', 'bad-stake': '注额不对', 'bad-face': '先定一个点数', down: '已经倒下了', 'not-seated': '先坐下',
  'no-checkpoint': '这个存档点还没有',
};

export function start({ host }) {
  const app = $('#app');
  let screenKey = null, screen = null, V = null, theme = null, chain = Promise.resolve();

  const ctx = {
    host,
    asset: p => (p ? '/game/s/' + p : ''),
    toast,
    async send(type, args) {
      const r = await net.send(type, args);
      if (r?.error) toast(ERR[r.error] || '现在还不行');
      return r;
    },
    follow: pc => net.follow(pc),
    watch: on => net.watch(on),
    reset: () => net.reset(),
    fx: m => net.fx(m),
    get view() { return V; },
  };

  const net = connect({
    host,
    onState: s => $('#netDot')?.classList.toggle('off', s !== 'online'),
    // 消息按到达顺序一条条处理；要换场景时，先等上一幕的节拍（叙述、大字卡）播完
    onMessage(m) {
      if (m.fx) {
        if (m.fx.t === 'slot') { screen?.fx?.(m.fx); return; }
        return presence?.receive(m.fx); // 别人的鼠标和特效：不排队，来了就画
      }
      chain = chain.then(() => apply(m)).catch(e => console.error(e));
    },
  });
  ctx.me = net.me;
  // 在场感只在玩家和旁观者的页面上；主持人的画面不一样，不发也不收
  const presence = host ? null : setupPresence(net, () => V?.me?.role === 'spectator' || !!V?.me?.watching);

  async function apply(m) {
    // 换画面前：先等这一幕的节拍和画面自己的动画（例如对手战的记录）播完
    if (pickScreen(m.view) !== screenKey && screenKey) { await idle(); await screen?.settled?.(); }
    const lost = hpLost(V, m.view);
    V = m.view;
    document.body.classList.toggle('spectating', V.me?.role === 'spectator');
    if (host) hostRead(V);
    if (V.title && document.title !== V.title) document.title = V.title;
    applyTheme(V.theme);
    setBgm(V.bgm ? ctx.asset(V.bgm) : null);
    const key = pickScreen(V);
    if (key !== screenKey) {
      const veil = $('#veil');
      if (screenKey && veil) { veil.classList.add('on'); await wait(280); }
      screen?.unmount?.();
      app.replaceChildren();
      screenKey = key;
      screen = SCREENS[key];
      screen.mount(app, ctx);
      window.scrollTo(0, 0);
      if (veil) requestAnimationFrame(() => veil.classList.remove('on'));
    }
    screen.update(V, m.beats || []);
    if (m.beats?.length) play(m.beats, { before: b => screen.beat?.(b, V), after: b => screen.afterBeat?.(b, V) });
    // 扣血的感觉等这一段的节拍（例如藏匿时的转盘和锤子）演完再来，不提前剧透；自己会按记录一笔笔演的画面（对手战）不在这里演
    if (lost > 0 && !screen.ownsHurt) { const sfx = V.sfx?.hurt; idle().then(() => hurt(lost, { sound: sfx && { ...sfx, src: ctx.asset(sfx.src) }, volume: volume() })); }
  }

  // 扣血：比较前后两次的生命值，算这次一共掉了多少（只用来决定红闪、晃屏、闷响有多重）
  function hpLost(before, after) {
    if (!before?.seats || before.chapter !== after.chapter) return 0;
    return after.seats.reduce((n, s) => n + Math.max(0, (before.seats.find(x => x.pc === s.pc)?.hp ?? s.hp) - s.hp), 0);
  }

  function applyTheme(t) {
    if (!t || t === theme) return;
    theme = t;
    $('#theme').href = new URL(`./style/${t}.css`, import.meta.url).href;
    document.body.dataset.theme = t;
  }

  setupSettings(ctx, presence ? [presence.toggle()] : []);
  document.body.classList.toggle('host-on', host);
}

function pickScreen(v) {
  if (v.phase === 'lobby') return 'lobby';
  if (v.phase === 'over') return 'over';
  if (v.stage?.type === 'gate') return 'gate';
  return BY_MODULE[v.stage?.module] || 'gate';
}

// 页面骨架：主持人页和玩家页一样
export function skeleton() {
  document.body.append(
    h('div', { id: 'app' }),
    h('div', { id: 'veil' }),
    h('div', { id: 'narr' }),
    h('div', { id: 'cast' }),
    h('div', { id: 'bigClue' }, h('div', { class: 'bc-tag' }, '重 大 发 现'), h('div', { class: 'bc-title', id: 'bcTitle' }), h('div', { class: 'bc-sub', id: 'bcSub' })),
    h('div', { id: 'toast' }),
    h('div', { id: 'netDot' }),
  );
}
