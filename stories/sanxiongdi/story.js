// 剧本入口：《三兄弟大冒险2》。只拼装各章，不写具体内容。
// 规则数据在各章的 chapter.js（和地图包）；给人看的字在 text.js。

import ch1 from './ch1/chapter.js';
import ch2 from './ch2/chapter.js';
import ch3 from './ch3/chapter.js';
import ch4 from './ch4/chapter.js';
import kit from './kit.js';

export default {
  schema: 1,
  id: 'story.sanxiongdi',
  // 初始生命：原型 2026-12-02 版全体 +7（第一至三章统一，见 source/给Claude的改动清单.md）
  pcs: [
    { id: 'pc.a', hp: 12 },
    { id: 'pc.b', hp: 13 },
    { id: 'pc.c', hp: 17 },
  ],
  // 生命归零：其余两人各付 1 点（最低留 1），倒下的人回到 1（原型）
  revive: { cost: 2, hp: 1, floor: 1 },
  // 技能和道具（第三章起有，跟着人走；第四章的三场战斗用）
  kit,
  // 段落存档点：进入这些阶段时自动存一份整局状态，主持人可在设置里跳回重开这一段
  checkpoints: [
    { stage: 'ch1.intro', label: '第一章 · 密室' },
    { stage: 'ch1.intruder', label: '第一章 · 藏匿' },
    { stage: 'ch2.title', label: '第二章 · 海龟汤' },
    { stage: 'ch3.parting', label: '第三章 · 分别' },
    { stage: 'ch4.b1', label: '终章 · 鼠鼠大王' },
    { stage: 'ch4.b2', label: '终章 · 百变小鹦' },
    { stage: 'ch4.b3', label: '终章 · 三神' },
  ],
  chapters: [ch1, ch2, ch3, ch4],
};
