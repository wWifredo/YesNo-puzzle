// 剧本级的文案：标题、选角、复活、各章文案入口。

import ch1 from './ch1/text.js';
import ch2 from './ch2/text.js';
import ch3 from './ch3/text.js';
import ch4 from './ch4/text.js';
import kit from './kit-text.js';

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
    gone: '{card}消失',
    broken: '{card}已损坏',
    hp: '{pc} 生命 {delta}',
    free: '{pc} 已脱困',
    // 第三章起：技能、道具、个人线（原型的播报原文）
    learn: '{pc} 获得技能「{skill}」',
    synergy: '合成！{pc} 获得「{skill}」',
    item: '{pc} 获得道具「{item}」',
    used: '{pc} 使用了「{item}」',
    lineDone: '{pc} 成为「{title}」',
    allDone: '三条个人线 · 完',
  },
  // 全局音效：扣血时放受伤音效里最响的那一下（0.8 秒，原型如此），音量跟着扣的多少变
  sfx: { hurt: { src: 'source/bgm/受伤音效.mp3', from: 0, len: 0.8 } },
  // 技能、道具的名字和说明；等级的显示写法
  kit,
  // grade：技能栏里的短写法；badge：卡片上的印章（原型：技能卡写「A级技能」，形态不加）
  grades: { skill: '{grade}级', form: '{grade}级形态', badge: '{grade}级技能', item: '{grade}级道具', plain: '道具' },
  chapters: { ch1, ch2, ch3, ch4 },
};
