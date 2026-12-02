// 剧本级的文案：标题、选角、复活、各章文案入口。

import ch1 from './ch1/text.js';
import ch2 from './ch2/text.js';

export default {
  title: '三兄弟大冒险 2',
  // 选角时的座位名（定稿：选定代号后自己改名，之后只用自拟名）
  seats: { 'pc.a': '角色一', 'pc.b': '角色二', 'pc.c': '角色三' },
  revive: { narr: '{pc}倒下了。同伴们咬咬牙，把他拉了回来。' }, // ◇ 两份原文都没写复活的叙述
  chapters: { ch1, ch2 },
};
