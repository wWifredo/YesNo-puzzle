// 第一章 · 密室。依据 source/docs/chapter1-final.md（定稿）+ source/html/chapter1-game.html（原型）。
// 只有一张地图（密室）：关卡 1 脱困（组合），关卡 2 藏匿。

import * as room from './maps/room/map.js';

export default {
  id: 'ch1',
  maps: [room.map],
  // 开局：A、B 被困；手里只有屋里看得见的三样（定稿 · 开场）
  entry: { trapped: ['pc.a', 'pc.b'], cards: ['obj.pool', 'obj.wardrobe', 'obj.suitcase'] },
  // 合同：带到下一章的只有名字和生命
  exit: { carry: ['party.name', 'party.hp'] },
  cards: room.cards,
  deckOrder: room.deckOrder,
  tokenGroups: room.tokenGroups,
  locks: room.locks,
  reach: room.reach,
  combos: room.combos,
  // 提议后其余人 10 秒内表决，超时作废（原型）
  vote: { seconds: 10 },
  stages: [
    { id: 'ch1.intro', type: 'gate' },
    { id: 'ch1.escape', type: 'play', module: 'combo' },
    { id: 'ch1.intruder', type: 'gate' },
    { id: 'ch1.hide', type: 'play', module: 'hide', hide: room.hide },
    { id: 'ch1.end', type: 'gate' },
  ],
};
