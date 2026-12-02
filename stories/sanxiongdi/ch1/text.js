// 第一章的文案：转场大字 + 密室地图的文案表。
// 转场 lines：按角色分开写（byPc），没写的角色用 all；host 是主持人额外看到的提示。

import * as room from './maps/room/text.js';

export default {
  ...room,
  theme: 'paper', // 界面风格：client/shared/style/paper.css
  bgm: 'source/bgm/三兄弟大冒险2-第一章BGM.mp3',
  scene: 'source/images/scene.jpg',
  head: { t: '{title} · 第一章', sub: '密 室' }, // 原型的页眉
  stages: {
    // 转场大字一律用原型的（用户定：以 HTML 原型为准）
    'ch1.intro': {
      btn: '开 始 游 戏',
      all: [
        { t: '醒来时，屋里只有一潭水、一只行李箱、一座衣柜。' },
        { t: '远处有人在哭。' },
      ],
      host: '只有角色三能动。角色一在行李箱里，角色二在暗间的囚笼里。',
    },
    'ch1.intruder': {
      btn: '开 始',
      all: [
        { t: '门开了一条缝，外面的光漏进来。' },
        { t: '脚步声。一个黑兜帽的男人走了进来，手里拿着从没见过的武器。' },
      ],
    },
    'ch1.end': {
      btn: '继 续',
      all: [
        { t: '该来的逃不掉，我找不找得到你，你也在这里了。' },
        { t: '—— 第一章 · 完 ——', small: true },
      ],
    },
  },
};
