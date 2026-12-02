// 本剧本给文案检查器的规则：剧透词、允许出现的英文字母、豁免。
// 豁免分两种：fixed = 你定稿的原文，保留；pending = 原型里有、但和《玩家文案输出规则》冲突，等你定（见 README「待你定」）。

export default {
  // 大门密码的四个字母是剧情里的东西
  allowLetters: 'ECHO',
  // 第一章不能出现：三人的身份和“已经死了”（定稿：未揭晓的事物不标注、不暗示）
  spoilers: {
    ch1: ['猫', '狗', '龟', '宠物', '主人', '死了', '安乐', '贩子'],
    ch2: [],
  },
  // 真名哪里都不出现（只存在密封档案里）——这条由测试扫全部代码，不靠这里
  waivers: [
    { where: 'ch1.combos.pool-c.deep.narr', word: '获得', kind: 'fixed', why: '你定稿的原文：「水太深了，凭你似乎无法获得。」' },
    { where: 'ch1.combos.wardrobe-c.narr', word: '按钮', kind: 'fixed', why: '衣柜底下真的有个按钮，是屋里的东西，不是界面' },
    { where: 'ch1.combos.wardrobe-monitor.narr', word: '作者', kind: 'pending', why: '原型的作者彩蛋，出戏' },
    { where: 'ch1.combos.wardrobe-monitor.narr', word: '！', kind: 'pending', why: '同上' },
    { where: 'ch1.combos.wardrobe-monitor.cast', word: '作者', kind: 'pending', why: '同上' },
    { where: 'ch1.combos.box-computer.narr', word: '作者', kind: 'pending', why: '原型的作者吐槽，出戏' },
    { where: 'ch1.combos.cage-c.b.narr', word: '！', kind: 'pending', why: '原型台词里的感叹号' },
    { where: 'ch1.combos.cage-a.narr', word: '！', kind: 'pending', why: '原型台词里的感叹号' },
    { where: 'ch1.combos.ac.narr', word: '！', kind: 'pending', why: '原型台词里的感叹号' },
    { where: 'ch1.combos.ac.c.narr', word: '！', kind: 'pending', why: '原型台词里的感叹号' },
    { where: 'ch1.combos.bc.narr', word: '！', kind: 'pending', why: '原型台词里的感叹号' },
    { where: 'ch1.combos.suitcase-a.tear.big.title', word: '！', kind: 'pending', why: '原型「重大发现」大字卡' },
    { where: 'ch1.combos.wardrobe-c.big.title', word: '！', kind: 'pending', why: '原型「重大发现」大字卡' },
    { where: 'ch1.combos.cage-key.b.big.title', word: '！', kind: 'pending', why: '原型「重大发现」大字卡' },
    { where: 'ch1.locks.lock.suitcase.big.title', word: '！', kind: 'pending', why: '原型「重大发现」大字卡' },
    { where: 'ch1.tokens.letters.big.title', word: '！', kind: 'pending', why: '原型「重大发现」大字卡' },
    { where: 'ch1.tokens.letters.big.title', word: '线索', kind: 'pending', why: '原型「线索集齐！」，大字卡算叙述还是播报' },
    { where: 'ch1.hide.pop.hit', word: '！', kind: 'pending', why: '原型砸中时的气泡「砸中了 X！」' },
  ],
};
