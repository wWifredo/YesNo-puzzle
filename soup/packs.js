const { check, field } = require('./validation');
const defaultScoreBase = 20;

function validate(item) {
  check(item && Array.isArray(item.clues) && item.clues.length <= 20, '每道题需要 clues 数组，最多 20 条线索');
  const {scoreBase = defaultScoreBase} = item;
  check(Number.isInteger(scoreBase) && scoreBase > 0 && scoreBase <= 2147483647,'评分基准应为正整数');
  let story;
  if (item.chapters !== undefined) {
    check(Array.isArray(item.chapters) && item.chapters.length >= 1 && item.chapters.length <= 10, '分幕题需要 1 至 10 幕');
    story = {
      minutes:field(item.minutes ?? '未计时', 16, '预计时长'),
      cast:field(item.cast, 1500, '人物关系'),
      timeline:field(item.timeline, 3000, '时间线'),
      chapters:item.chapters.map(c => ({
        title:field(c?.title,32,'幕名'), page:field(c?.page,1500,'幕内材料'), guide:field(c?.guide,1500,'主持提示')
      }))
    };
  }
  return {
    ...story,
    scoreBase,
    title: field(item.title, 32, '标题'),
    tag: field(item.tag ?? '定制', 8, '分类'),
    difficulty: field(item.difficulty ?? '进阶', 6, '难度'),
    cover: [0,1,2,3].includes(item.cover) ? item.cover : 4,
    surface: field(item.surface, 1500, '汤面'),
    truth: field(item.truth, 5000, '汤底'),
    clues: item.clues.map(c => {
      check(Array.isArray(c?.keys) && c.keys.length <= 20, '每条线索需要 keys 数组，最多 20 个关键词');
      const clue = { keys:c.keys.map(k => field(k, 20, '关键词')), text:field(c.text, 240, '线索') };
      if (story) {
        check(Number.isInteger(c.act) && c.act >= 1 && c.act <= story.chapters.length,'线索所属幕次无效');
        clue.act = c.act;
        clue.point = field(c.point,120,'推理点');
      }
      return clue;
    })
  };
}

// 私人题名和存档不变。只给冲突的内置题加显示后缀，按原题名恢复内置局。
function builtins(catalog, extra) {
  const stories = [];
  check(Array.isArray(catalog), '内置题库格式错误');
  if (catalog.length) importPack(stories,catalog);
  for (const [i, {endings}] of catalog.entries()) {
    if (endings !== undefined) {
      stories[i].endings = {
        reverse:field(endings?.reverse,3000,'反轮结局'),
        normal:field(endings?.normal,3000,'正轮结局')
      };
    }
  }
  const used = new Set(extra.map(p=>p.title));
  const reserved = new Set(stories.map(p=>p.title));
  for (const item of stories) {
    if (!used.has(item.title)) continue;
    const name = item.title;
    for (let n=1;used.has(item.title) || reserved.has(item.title);n++) {
      const suffix = '（内置'+(n===1?'':n)+'）';
      item.title = name.slice(0,32-suffix.length).replace(/[\uD800-\uDBFF]$/,'') + suffix;
    }
    used.add(item.title);
  }
  return stories;
}

function importPack(extra, pack, included = []) {
  const list = Array.isArray(pack) ? pack : [pack];
  check(list.length > 0 && list.length <= 50 && extra.length + list.length <= 500, '一次可导入 1 至 50 题，题库最多增加 500 题');
  const names = new Set(included.concat(extra).map(item => item.title));
  const items = list.map(validate);
  for (const item of items) {
    check(!names.has(item.title), '标题重复，未导入任何题目：' + item.title);
    names.add(item.title);
  }
  extra.push(...items);
  return { imported:items.length };
}

module.exports = { builtins, importPack, defaultScoreBase };
