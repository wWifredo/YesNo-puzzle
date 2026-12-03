// 第三章 · 分别（个人线）。依据：source/html/chapter3-game.html（原型，规则以它为准）+ source/docs/chapter3-design.md。
// 三个人一个一个来：轮到的人选路线，一节一节做选择，得技能、道具、生命；其余两人旁观。全部走完，主持人继续到重聚。
// ID 规则：路线 route.<角色>.<路线>；节 <角色>.<路线>.<第几节，0 是开场>；选项 节 ID + .a/.b/.c/.d。
// 这里只有规则（谁能选什么、选了得到什么）；所有句子在 text.js，技能和道具的名字、效果说明在 ../kit-text.js。

const L = skill => ({ learn: { pc: 'actor', skill } });
const G = item => ({ give: { pc: 'actor', item } });
const T = (item, how) => ({ take: { pc: 'actor', item, how } });
const HP = delta => ({ hp: { pc: 'actor', delta } });
const KNOWS = skill => ({ knows: { pc: 'actor', skill } });

export default {
  id: 'ch3',
  maps: [],
  entry: { trapped: [], cards: [] },
  exit: { carry: ['party.name', 'party.hp', 'kit'] },
  // 每个人能选的路线（原型里的顺序）
  journey: { routes: {
      'pc.a': ['route.a.kungfu', 'route.a.zhaocai', 'route.a.xiaolingdang'],
      'pc.c': ['route.c.ninja', 'route.c.watercannon', 'route.c.groom'],
      'pc.b': ['route.b.dogtaoist', 'route.b.steel'],
    } },
  routes: {
    'route.a.kungfu': { steps: [
      { id: 'a.kungfu.0' },
      {
        id: 'a.kungfu.1',
        choices: [
          { id: 'a.kungfu.1.a', run: [L('skill.a.kungfu.1.a')] },
          { id: 'a.kungfu.1.b', run: [L('skill.a.kungfu.1.b')] },
          { id: 'a.kungfu.1.c', run: [L('skill.a.kungfu.1.c')] },
          { id: 'a.kungfu.1.d', run: [L('skill.a.kungfu.1.d')] },
        ],
      },
      {
        id: 'a.kungfu.2',
        choices: [
          { id: 'a.kungfu.2.a', run: [L('skill.a.kungfu.2.a')] },
          { id: 'a.kungfu.2.b', run: [L('skill.a.kungfu.2.b')] },
          { id: 'a.kungfu.2.c', run: [L('skill.a.kungfu.2.c')] },
          { id: 'a.kungfu.2.d', run: [L('skill.a.kungfu.2.d')] },
        ],
      },
      {
        id: 'a.kungfu.3',
        run: [G('item.sausage')],
        choices: [
          { id: 'a.kungfu.3.a', run: [L('skill.a.kungfu.3.a')] },
          { id: 'a.kungfu.3.b', run: [L('skill.a.kungfu.3.b')] },
          { id: 'a.kungfu.3.c', run: [] },
          {
            id: 'a.kungfu.3.d',
            needItem: 'item.sausage',
            run: [
              G('item.scroll'),
              T('item.scroll', 'became'),
              L('skill.a.kungfu.3.d'),
            ],
          },
        ],
      },
    ] },
    'route.a.zhaocai': { steps: [
      { id: 'a.zhaocai.0' },
      {
        id: 'a.zhaocai.1',
        choices: [
          { id: 'a.zhaocai.1.a', run: [L('skill.a.zhaocai.1.a')] },
          { id: 'a.zhaocai.1.b', run: [L('skill.a.zhaocai.1.b')] },
          { id: 'a.zhaocai.1.c', run: [L('skill.a.zhaocai.1.c')] },
          { id: 'a.zhaocai.1.d', run: [L('skill.a.zhaocai.1.d')] },
        ],
      },
      {
        id: 'a.zhaocai.2',
        choices: [
          { id: 'a.zhaocai.2.a', run: [L('skill.a.zhaocai.2.a')] },
          { id: 'a.zhaocai.2.b', run: [L('skill.a.zhaocai.2.b')] },
          { id: 'a.zhaocai.2.c', run: [L('skill.a.zhaocai.2.c')] },
          { id: 'a.zhaocai.2.d', run: [L('skill.a.zhaocai.2.d')] },
        ],
      },
      {
        id: 'a.zhaocai.3',
        choices: [
          { id: 'a.zhaocai.3.a', run: [L('skill.a.zhaocai.3.a')] },
          { id: 'a.zhaocai.3.b', run: [G('item.dabu')] },
          { id: 'a.zhaocai.3.c', run: [] },
          { id: 'a.zhaocai.3.d', run: [L('skill.a.zhaocai.3.d')] },
        ],
      },
    ] },
    'route.a.xiaolingdang': { steps: [
      { id: 'a.xiaolingdang.0' },
      {
        id: 'a.xiaolingdang.1',
        choices: [{ id: 'a.xiaolingdang.1.a', run: [HP(1)] }, { id: 'a.xiaolingdang.1.b', run: [] }],
      },
      {
        id: 'a.xiaolingdang.2',
        choices: [
          { id: 'a.xiaolingdang.2.a', run: [G('item.zhutiao')] },
          { id: 'a.xiaolingdang.2.b', run: [G('item.qiubite')] },
          { id: 'a.xiaolingdang.2.c', run: [G('item.linghun')] },
        ],
      },
      {
        id: 'a.xiaolingdang.3',
        choices: [
          { id: 'a.xiaolingdang.3.a', run: [G('item.fangda')] }, // 原型发反了，改成选什么给什么（用户定）
          { id: 'a.xiaolingdang.3.b', run: [G('item.renyimen')] },
        ],
      },
    ] },
    'route.c.ninja': { steps: [
      { id: 'c.ninja.0' },
      {
        id: 'c.ninja.1',
        choices: [
          { id: 'c.ninja.1.a', run: [L('skill.c.ninja.1.a')] },
          { id: 'c.ninja.1.b', run: [L('skill.c.ninja.1.b')] },
          { id: 'c.ninja.1.c', run: [L('skill.c.ninja.1.c')] },
          { id: 'c.ninja.1.d', run: [L('skill.c.ninja.1.d')] },
        ],
      },
      {
        id: 'c.ninja.2',
        choices: [
          { id: 'c.ninja.2.a', run: [G('item.ruanwei')] },
          { id: 'c.ninja.2.b', run: [L('skill.c.ninja.2.b')] },
          { id: 'c.ninja.2.c', run: [L('skill.c.ninja.2.c')] },
        ],
      },
      {
        id: 'c.ninja.3',
        choices: [
          { id: 'c.ninja.3.a', run: [G('item.chaijie')] },
          { id: 'c.ninja.3.b', run: [G('item.yanwu')] },
          { id: 'c.ninja.3.c', run: [G('item.huojian')] },
          {
            id: 'c.ninja.3.d',
            run: [G('item.xunzhang')],
            bonus: {
              when: KNOWS('skill.c.ninja.2.b'),
              run: [L('skill.c.ninja.3.d.x')],
            },
          },
          { id: 'c.ninja.3.e', run: [G('item.bingliang')] },
        ],
      },
    ] },
    'route.c.watercannon': { steps: [
      { id: 'c.watercannon.0' },
      {
        id: 'c.watercannon.1',
        choices: [
          { id: 'c.watercannon.1.a', run: [L('skill.c.watercannon.1.a')] },
          { id: 'c.watercannon.1.b', run: [G('item.cuimian')] },
          { id: 'c.watercannon.1.c', run: [L('skill.c.watercannon.1.c')] },
        ],
      },
      {
        id: 'c.watercannon.2',
        choices: [
          { id: 'c.watercannon.2.a', run: [L('skill.c.watercannon.2.a')] },
          { id: 'c.watercannon.2.b', run: [L('skill.c.watercannon.2.b')] },
          {
            id: 'c.watercannon.2.c',
            run: [L('skill.c.watercannon.2.c')],
            need: KNOWS('skill.c.watercannon.1.a'),
          },
        ],
      },
      {
        id: 'c.watercannon.3',
        choices: [
          {
            id: 'c.watercannon.3.a',
            run: [L('skill.c.watercannon.3.a')],
            need: KNOWS('skill.c.watercannon.1.a'),
          },
          { id: 'c.watercannon.3.b', run: [G('item.shuijing')] },
          { id: 'c.watercannon.3.c', run: [L('skill.c.watercannon.3.c')] },
          { id: 'c.watercannon.3.d', run: [G('item.yiyan')] },
        ],
      },
    ] },
    'route.c.groom': { steps: [
      { id: 'c.groom.0' },
      {
        id: 'c.groom.1',
        choices: [
          { id: 'c.groom.1.a', run: [L('skill.c.groom.1.a')] },
          { id: 'c.groom.1.b', run: [L('skill.c.groom.1.b')] },
          {
            id: 'c.groom.1.c',
            run: [G('item.noodles'), L('skill.c.groom.1.c')],
          },
        ],
      },
      {
        id: 'c.groom.2',
        choices: [
          { id: 'c.groom.2.a', run: [L('skill.c.groom.2.a')] },
          {
            id: 'c.groom.2.b',
            run: [G('item.report'), L('skill.c.groom.2.b')],
          },
          { id: 'c.groom.2.c', run: [L('skill.c.groom.2.c')] },
        ],
      },
      {
        id: 'c.groom.3',
        choices: [
          { id: 'c.groom.3.a', run: [L('skill.c.groom.3.a')] },
          { id: 'c.groom.3.b', run: [L('skill.c.groom.3.b')] },
          { id: 'c.groom.3.c', run: [L('skill.c.groom.3.c')] },
        ],
      },
    ] },
    'route.b.dogtaoist': { steps: [
      { id: 'b.dogtaoist.0' },
      {
        id: 'b.dogtaoist.1',
        choices: [
          { id: 'b.dogtaoist.1.a', run: [L('skill.b.dogtaoist.1.a')] },
          { id: 'b.dogtaoist.1.b', run: [L('skill.b.dogtaoist.1.b')] },
          { id: 'b.dogtaoist.1.c', run: [L('skill.b.dogtaoist.1.c')] },
        ],
      },
      {
        id: 'b.dogtaoist.2',
        run: [G('item.pearl')],
        choices: [
          { id: 'b.dogtaoist.2.a', run: [L('skill.b.dogtaoist.2.a')] },
          { id: 'b.dogtaoist.2.b', run: [L('skill.b.dogtaoist.2.b')] },
        ],
      },
      {
        id: 'b.dogtaoist.3',
        run: [
          T('item.pearl', 'returned'),
          G('item.treasure'),
          T('item.treasure', 'became'),
          L('skill.b.dogtaoist.3'),
        ],
      },
    ] },
    'route.b.steel': { steps: [
      { id: 'b.steel.0' },
      {
        id: 'b.steel.1',
        choices: [
          {
            id: 'b.steel.1.a',
            run: [
              L('skill.b.steel.1.a1'),
              L('skill.b.steel.1.a2'),
            ],
          },
          {
            id: 'b.steel.1.b',
            run: [
              L('skill.b.steel.1.b1'),
              L('skill.b.steel.1.b2'),
            ],
          },
          {
            id: 'b.steel.1.c',
            run: [
              L('skill.b.steel.1.c1'),
              L('skill.b.steel.1.c2'),
            ],
          },
        ],
      },
      {
        id: 'b.steel.2',
        choices: [
          { id: 'b.steel.2.a', run: [L('skill.b.steel.2.a')] },
          { id: 'b.steel.2.b', run: [L('skill.b.steel.2.b')] },
          { id: 'b.steel.2.c', run: [L('skill.b.steel.2.c')] },
        ],
      },
      { id: 'b.steel.3', run: [G('item.kaersi')] },
    ] },
  },
  stages: [
    { id: 'ch3.parting', type: 'gate' },
    { id: 'ch3.lines', type: 'play', module: 'journey' },
    { id: 'ch3.reunion', type: 'gate' },
    { id: 'ch3.end', type: 'gate' },
  ],
};
