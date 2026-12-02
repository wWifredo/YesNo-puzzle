// 第二章 · 过往（海龟汤）。依据 source/docs/chapter2-design.md + source/html/chapter2-game.html（原型）。
// 没有卡牌组合：玩家和主持人语音问答（不上屏）；两个隐藏任务由主持人发布、玩家填答案、主持人判。

export default {
  id: 'ch2',
  maps: [],
  entry: { trapped: [], cards: [] },
  exit: { carry: ['party.name', 'party.hp'] },
  tasks: ['task.cause', 'task.identity'],
  stages: [
    { id: 'ch2.title', type: 'gate' },
    { id: 'ch2.memory', type: 'play', module: 'tasks' },
    { id: 'ch2.farewell', type: 'gate' },
  ],
};
