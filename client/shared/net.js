// 联网：一条推送（SSE）收状态和节拍，一个 POST 发指令。客户端不算规则，只发指令、只播节拍。

const KEY = 'game.client';
function identity() {
  let me = null;
  try { me = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  if (!me?.id) {
    const r = () => Math.random().toString(36).slice(2, 10);
    me = { id: r() + r(), key: r() + r() };
    try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {}
  }
  return me;
}

export function connect({ host = false, follow = '', onMessage, onState }) {
  const me = identity();
  let es = null, followNow = follow, watchNow = false;
  const open = () => {
    es?.close();
    const q = host ? 'role=host' : `client=${me.id}&key=${me.key}&follow=${encodeURIComponent(followNow)}${watchNow ? '&watch=1' : ''}`;
    es = new EventSource(`/game/api/live?${q}`);
    es.onmessage = e => { try { onMessage(JSON.parse(e.data)); } catch (err) { console.error(err); } };
    es.onopen = () => onState?.('online');
    es.onerror = () => onState?.('offline');
  };
  open();
  return {
    me,
    async send(type, args = {}) {
      const r = await fetch('/game/api/cmd', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-game-client': me.id, 'x-game-key': me.key },
        body: JSON.stringify({ type, args, host }),
      }).catch(() => null);
      if (!r) return { error: 'offline' };
      return r.json().catch(() => ({ error: 'bad' }));
    },
    // 在场感：鼠标、点击和卡槽实时预览，丢了就丢了，不等回音（不加 keepalive，避免移动端 WebKit/代理限流丢包）
    fx(m) {
      fetch('/game/api/fx', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-game-client': me.id, 'x-game-key': me.key },
        body: JSON.stringify(m),
      }).catch(() => {});
    },
    async reset() { return fetch('/game/api/reset', { method: 'POST' }).then(r => r.json()).catch(() => ({ error: 'offline' })); },
    follow(pc) { followNow = pc; open(); },
    watch(on) { watchNow = !!on; open(); },
  };
}
