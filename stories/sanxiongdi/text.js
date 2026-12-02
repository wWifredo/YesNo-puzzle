// 剧本级的文案：标题、选角、复活、各章文案入口。

import ch1 from './ch1/text.js';
import ch2 from './ch2/text.js';

export default {
  title: '三兄弟大冒险 2',
  // 选角时的座位名（定稿：选定代号后自己改名，之后只用自拟名）
  seats: { 'pc.a': '角色一', 'pc.b': '角色二', 'pc.c': '角色三' },
  // 系统播报（原型的提示气泡原文）
  system: {
    revive: '{pc}倒下了——同伴们凑了 2 点生命，把他拉了回来',
    rejected: '提案被拒绝',
    expired: '超时未表决，提案作废',
    gain: '获得：{card}',
    gone: '{card}消失了',
    broken: '{card}已损坏',
    hp: '{pc} 生命 {delta}',
    free: '{pc} 已脱困',
  },
  chapters: { ch1, ch2 },
};
