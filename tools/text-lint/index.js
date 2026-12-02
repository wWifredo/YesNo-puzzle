// 玩家文案检查器（依据《玩家文案输出规则》的禁用词表和三条铁律）。
// 只管文字，不管界面和机制。通用的规则写在这里；跟世界观有关的（剧透词、允许的英文字母、豁免）由剧本自己给（stories/<剧本>/lint.js）。
//
// 输入：[{ where, text, kind }]，kind：narr 叙述 / cast 系统播报 / name 卡名 / big 大字卡
// 输出：[{ where, word, rule }]

// 游戏系统词：系统播报里可以用，其余文字不行
const SYSTEM = ['玩家', '角色', 'NPC', '任务', '目标', '线索', '道具', '物品', '背包', '获得', '解锁', '技能', '属性', '等级', '经验'];
// 数值与判定：只在系统播报里出现
const NUMBERS = ['血量', '生命值', '理智', '行动点', '体力', '伤害', '检定', '判定', '成功率', '概率', '难度', '大成功', '大失败', '倍率', '回合', '先手'];
// 操作与界面、作者口吻：哪里都不出现
const UI = ['点击', '左键', '右键', '长按', '悬浮', '拖动', '按钮', '菜单', '界面', '弹窗', '加载中', '提示：', '注意：'];
const AUTHOR = ['你获得了', '恭喜', '这是一条重要线索', '再试一次', '剧情', '未完待续', '作者'];
const HORROR = ['不可名状', '克苏鲁', '旧日支配者', '邪神'];

export function lint(entries, rules = {}) {
  const out = [];
  const allowLetters = new Set((rules.allowLetters || '').split(''));
  const allowWords = new Set(rules.allowWords || []); // 剧本里本来就有的英文词（例如技能说明里的 BOSS）
  const spoilers = rules.spoilers || [];
  for (const e of entries) {
    const t = String(e.text || '').replace(/\{[^}]*\}/g, ''); // {pc.a} 这类占位符换成名字后才上屏，不算
    const hit = (word, rule) => out.push({ where: e.where, word, rule });
    const plain = e.kind !== 'cast';
    for (const w of [...UI, ...AUTHOR, ...HORROR]) if (t.includes(w)) hit(w, 'banned');
    if (plain) for (const w of [...SYSTEM, ...NUMBERS]) if (t.includes(w)) hit(w, 'system-word');
    for (const m of t.match(/[A-Za-z]+/g) || []) if (!allowWords.has(m) && ![...m].every(ch => allowLetters.has(ch))) hit(m, 'english');
    if (plain && /[0-9０-９]/.test(t)) hit(t.match(/[0-9０-９]+/)[0], 'digit');
    if (/[!！]/.test(t)) hit('！', 'exclaim');
    for (const w of spoilers) if (t.includes(w)) hit(w, 'spoiler');
  }
  // 豁免：等用户定的条目，写清楚为什么
  const waived = rules.waivers || [];
  return out.filter(f => !waived.some(w => w.where === f.where && w.word === f.word));
}
