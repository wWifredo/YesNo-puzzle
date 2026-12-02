// 剧本入口：《三兄弟大冒险2》。只拼装各章，不写具体内容。
// 规则数据在各章的 chapter.js（和地图包）；给人看的字在 text.js。

import ch1 from './ch1/chapter.js';
import ch2 from './ch2/chapter.js';

export default {
  schema: 1,
  id: 'story.sanxiongdi',
  // 初始生命（定稿 · 数值系统）
  pcs: [
    { id: 'pc.a', hp: 5 },
    { id: 'pc.b', hp: 6 },
    { id: 'pc.c', hp: 10 },
  ],
  // 生命归零：其余两人合计付 2 点，倒下的人回到 1（定稿 · 数值系统）。floor：付的人不会因此降到 1 以下（◇ 补的，见 README）
  revive: { cost: 2, hp: 1, floor: 1 },
  chapters: [ch1, ch2],
};
