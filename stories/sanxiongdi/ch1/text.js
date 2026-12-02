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
    'ch1.intro': {
      btn: '开 始 游 戏',
      // 定稿：只有 C 有开场叙述；A、B 不知道自己在哪，不配开场文本（原型是三人同一句，见 README）
      byPc: {
        'pc.c': [
          { t: '你醒过来的时候，后脑勺还疼。' },
          { t: '屋里没有窗，只有一潭水、一只行李箱、一座衣柜。' },
          { t: '远处有人在哭，哭一阵，停一阵。行李箱里闷闷地响了一声，又没动静了。', small: true },
        ],
        'pc.a': [], 'pc.b': [],
      },
      host: '只有角色三能动。角色一在行李箱里，角色二在暗间的囚笼里，他们自己不知道。',
    },
    'ch1.intruder': {
      btn: '开 始',
      all: [
        { t: '脚步声停在门口。' },
        { t: '进来的人从头到脚裹在黑兜帽里，手里拿着你们从没见过的东西。', small: true },
      ],
    },
    'ch1.end': {
      btn: '继 续',
      all: [
        { t: '他走之前留下一句话：“该来的逃不掉，我找不找得到你，你也在这里了。”' },
        { t: '话音落下，人就没了。' },
        { t: '你们站在敞开的门前，谁也没有先迈出去——脑子里忽然涌进许多画面：草地、奔跑、一个喊你们回去吃饭的声音。', small: true },
        { t: '—— 第一章 · 完 ——', small: true },
      ],
    },
  },
};
