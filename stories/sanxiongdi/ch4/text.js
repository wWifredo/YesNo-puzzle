// 第四章的文案。全部原文来自 source/html/chapter4-boss1/2/3-game.html（原型）；阶段、挂接、题库、玩法的 ID 见 chapter.js。
// 战斗画面上的字都在 combat[阶段 ID] 里：
//   head 抬头；foe 对手栏；art 记录里的配图键 → 下面的 art 表；theme / bgm 这一战的画风和曲子
//   say 叙述（记录里的正文）；sys 记录里的系统行；cast 右上角播报；labels 按钮和小标签
//   hooks[挂接 ID]：kind 横幅小字（null 表示原型这里不弹横幅）、note 横幅说明（tryNote：先弹“一半的机会”再出结果）、
//                   say / sys / cast 生效时的句子，fail 没生效时、zero 减到 0 时的句子
//   {pc} 被结算的人；{owner} 挂接的主人；{by} 生效的技能道具名；{n} 数值
// 名字后面带物种括号（第三章起公开）。

const SRC = f => `source/images/${f}.jpg`;
const BGM = f => `source/bgm/${f}.mp3`;

// 一、二关卡相同的被动技能句子（原型两份一样的就写一次）
const DODGE = { kind: '被动技能', note: '生效', sys: '{pc}身形一晃，只剩一道残影——没打着。' };
const YULUN = { kind: '被动技能', note: '生效——伤害无效化', sys: '议论声四起，这一击被生生压了下去。', cast: '舆论的力量：伤害无效化' };
const GUIGE = { kind: '被动技能', note: '生效——这一击没能落下', sys: '{pc}龟格凛然，这一击没能落下。' };
const ZHUTIAO = { kind: '道具', note: '生效——躲避一次致命伤害', sys: '竹蜻蜓转了起来，{pc}贴着地面滑了出去。', cast: '竹蜻蜓：躲避一次致命伤害' };
const ZHIYU = { kind: '被动技能', note: '生效', cast: '治愈系水枪：{pc} 生命 +1' };
const YINQING = { kind: '被动技能', note: '生效——重新点火', say: '沉闷的轰鸣声里，第二引擎重新点火。{pc}站了起来。', cast: '第二引擎：{pc} 以 20 点生命复活' };
const XUNZHANG = { kind: '被动技能', note: '生效——没有倒下', say: '{pc}倒下去，又撑着龟壳站了起来。', cast: '{by}：{pc} 没有倒下' };
const DOOR = { kind: '道具', note: '生效——队友复活', say: '一扇门凭空出现。{pc}从门里走了回来。', cast: '任意门：{pc} 复活（生命 10）' };
const BEAR = { note: '生效——一人承担全部伤害', say: '{pc}横身挡在了所有人前面。' };
// 被问到要不要用：卡片上是技能道具本身的说明，下面一句发生了什么，两个按钮
const PROMPT_DOOR = { line: '{pc}倒下了。', yes: '推开任意门', no: '不使用' };

export default {
  theme: 'burrow',
  bgm: BGM('BOSS1-鼠国之战'),
  head: { t: '第四章 · 三名领主', sub: '{title}' },
  species: { 'pc.a': '猫', 'pc.b': '狗', 'pc.c': '龟' },
  // 每一幕的画风和曲子（三场战斗各一套，原型三份 HTML 各自的风格）
  themeAt: {
    'ch4.b2.title': 'grove', 'ch4.b2.intro': 'grove', 'ch4.b2': 'grove', 'ch4.b2.won': 'grove', 'ch4.b2.pass': 'grove', 'ch4.b2.lost': 'grove', 'ch4.b2.fell': 'grove',
    'ch4.b3.intro': 'temple', 'ch4.b3': 'temple', 'ch4.b3.won': 'temple', 'ch4.end3': 'temple', 'ch4.b3.lost': 'temple', 'ch4.end2': 'temple',
  },
  bgmAt: {
    'ch4.b2.title': BGM('BOSS2-羽林问答'), 'ch4.b2.intro': BGM('BOSS2-羽林问答'), 'ch4.b2': BGM('BOSS2-羽林问答'), 'ch4.b2.won': BGM('BOSS2-羽林问答'),
    'ch4.b2.pass': BGM('BOSS2-羽林问答'), 'ch4.b2.lost': BGM('BOSS2-羽林问答'), 'ch4.b2.fell': BGM('BOSS2-羽林问答'),
    'ch4.b3.intro': BGM('BOSS3-回响神殿'), 'ch4.b3': BGM('BOSS3-回响神殿'), 'ch4.b3.won': BGM('BOSS3-回响神殿'), 'ch4.end3': BGM('BOSS3-回响神殿'),
    'ch4.b3.lost': BGM('BOSS3-回响神殿'), 'ch4.end2': BGM('BOSS3-回响神殿'),
  },
  art: {
    kingdom: SRC('boss1-kingdom'), king: SRC('boss1-king'), holes: SRC('boss1-holes'), choco: SRC('boss1-choco'), hoard: SRC('boss1-hoard'),
    dog: SRC('boss1-dog'), mate: SRC('boss1-mate'), parrot: SRC('boss2-parrot'), throne: SRC('boss2-throne'),
    god: SRC('boss3-god'), table: SRC('boss3-table'), temple: SRC('boss3-temple'),
  },
  // 主持人宣读稿（原型主持人版照抄，手册原文）：只发给主持人
  read: {
    sections: {
      open: { t: '【终章开场】', p: '你刚到不久，其他二人也来到了密室处，看着模样大变的伙伴们，你知道大家都提升了很多实力。\n凭借着这两年的阅历，你们得知这个世界的真相被少数人掌握着，如果想明白密室里的哭声与记忆片段中关于动物身份的秘密，就需要——打败他们。接下来，你们开启了新的旅行，前往世界各地，去挑战那些掌握着真相的人！',
        note: '玩法介绍：恭喜来到终章，一共三名领主，根据挑战情况触发不同结局，请认真对待。' },
      b1: { t: '【鼠鼠大王 · 介绍】', p: '鼠鼠大王，生命值 6：原本是一只宠物仓鼠，刚来到这个世界受尽了欺负，因此经常挖洞躲在地下，久而久之，凭借着自己的努力，自己建立了地下世界，常年生活在地下八英尺左右的位置，现在是 underground 的 king，万鼠膜拜。' },
      b1rules: { t: '【对战规则】', p: '个人出战。鼠鼠大王拥有良好的教养，并不会使用暴力，他在你们面前挖了五个大洞，每个洞都有鼠鼠大王珍藏的道具与陷阱，鼠鼠大王也藏在其中，请选择洞口进行攻击。请选择一人参战。',
        note: '参战备注：猫——天敌克制，对鼠鼠大王伤害 +1；狗——多管闲事，本关卡不允许登场（其余玩家全部阵亡后失效）；龟——师傅压制，对鼠鼠大王伤害减半。阵亡后换人出战。选择出战者后，其余两名玩家不小心陷入洞中，小心误伤队友。' },
      b2: { t: '【第二关卡 · 百变小鹦】', p: '百变小鹦，生命值4\n介绍：掌握多国语言的天才鹦鹉，是这个世界的百鸟之王、哲学家，喜欢提出各种生活上的问题难倒敌人。\n对战规则：\n团队出战\n百变小鹦最看重的就是团队默契了，他会向你们提出一些问题、刁钻的小问题，若玩家的选择相同，则小鹦生命值−1（固定伤害，不参与加成），若不相同，全体玩家生命值−1\n主持人玩法：\n本环节开始后，全体玩家禁止私聊或任何场外因素，不可讨论任何有关本环节内容。\n线上玩法：主持人禁止玩家互相之间私聊，出题后玩家私聊主持人发送自己的答案。\n线下玩法1：主持人出题后，玩家用手机私聊主持人发送选择。\n线下玩法2：主持人出题后，玩家进行思考，随后主持人倒计时投票，玩家举票。\n举票方法：任何形式皆可，例如：1根手指代表A，2根手指代表B，3根手指代表C。\n只需要玩家保持游戏素质，不作弊。',
        note: '注：题库为手册原 20 题。原第 12 题选项是真人名字，已换成小名版；原第 18 题 C 选项的真人名已换成「借钱不还」。新题库（50 题）定稿后可整体替换。' },
      b3: { t: '【终章开场 · 原手册】', p: '两年后，三人再次回到了那个密室。这次他们为寻求真相而来——打败三名领主，弄清这一切到底是怎么回事。前两名领主已经倒下，只剩最后一位。' },
      b3intro: { t: '【三神介绍 · 原手册】', p: '三神：三人生命值总和为筹码；十五回合内赢得超过一千点生命值即为胜利，超过回合数或者生命值见底则失败。骰子由玩家投掷。' },
      b3rules: { t: '【改版说明 · 本桌规则（主持人心里有数即可）】', p: '- 三颗骰子，一人一颗；每一轮的胜负都看三颗骰子的合计点数，不再各自为战。\n- 一注由三个人投票定：押法取过半的票（没过半就重投），注额取三人所出注额的中间数；每人从自己的生命里出这注，赢了各加注额×赔率，输了各扣注额。谁的生命见底谁倒下，救人技能照常触发；三人生命合计超过目标（1000，有粒子光束炮则 900）即胜，三人全倒下则败。\n- 没有回合上限：十五种玩法轮流循环，直到分出胜负。\n- 流程：三人先各自投票（选押法、定注额、点「投票」）；票定下这一注后开始投掷，一个人投、另外两人看着他的骰子停稳，再轮下一个人。' },
    },
    at: {
      'ch4.title': ['open'], 'ch4.b1.intro': ['open', 'b1', 'b1rules'], 'ch4.b1': ['b1', 'b1rules'],
      'ch4.b2.title': ['b2'], 'ch4.b2.intro': ['b2'], 'ch4.b2': ['b2'],
      'ch4.b3.intro': ['b3', 'b3intro', 'b3rules'], 'ch4.b3': ['b3intro', 'b3rules'],
    },
  },
  stages: {
    'ch4.title': {
      btn: '继 续',
      bg: 'kingdom',
      all: [
        { t: '两年后' },
        { t: '三个人回到了密室处，凭着这两年的阅历得知——', small: true },
        { t: '这个世界的真相，被少数人掌握着。想要知道，就得先打败三名领主。', small: true },
        { t: '第一名领主，就在地底下。', small: true },
      ],
    },
    'ch4.b1.intro': {
      btn: '开 始',
      bg: 'kingdom',
      all: [
        { t: '鼠鼠大王' },
        { t: '它在你们面前挖了五个大洞，每个洞里都有它珍藏的道具与陷阱。', small: true },
        { t: '它自己，也藏在其中。', small: true },
      ],
      host: '宣读稿已在左边展开。读完点开始。',
    },
    'ch4.b1.won': {
      btn: '继 续',
      bg: 'king',
      all: [
        { t: '鼠鼠大王' },
        { t: '王冠滚落在地。它抱着最后一把粮食，缩回了最小的那个洞里。', small: true },
        { t: '地下王国，安静了下来。', small: true },
      ],
    },
    'ch4.b1.pass': {
      btn: '继 续',
      title: '第一关卡 · 过关',
      all: [
        { t: '鼠鼠大王败了。', small: true },
        { t: '前面还有两位领主，在等着你们。', small: true },
      ],
    },
    'ch4.b2.title': {
      btn: '继 续',
      bg: 'throne',
      all: [
        { t: '第二关卡' },
        { t: '羽林深处，百鸟之王在等你们。', small: true },
        { t: '它不比力气，只比默契。', small: true },
      ],
    },
    'ch4.b2.intro': {
      btn: '开 始',
      bg: 'parrot',
      all: [
        { t: '百变小鹦' },
        { t: '掌握多国语言的天才鹦鹉，是这个世界的百鸟之王、哲学家。', small: true },
        { t: '它最看重的，就是团队默契。', small: true },
      ],
      host: '宣读稿已在左边展开。读完点开始。',
    },
    'ch4.b2.won': {
      btn: '继 续',
      bg: 'throne',
      all: [
        { t: '百变小鹦' },
        { t: '最后一根羽毛落下，小鹦忽然换上了庄重的腔调。', small: true },
        { t: '「心有灵犀者，过。」它侧开身子，让出了通往深处的路。', small: true },
      ],
    },
    'ch4.b2.pass': {
      btn: '继 续',
      title: '第二关卡 · 过关',
      all: [
        { t: '百变小鹦让路了。', small: true },
        { t: '前面只剩最后一位领主，在等着你们。', small: true },
      ],
    },
    'ch4.b3.intro': {
      btn: '开 始',
      bg: 'temple',
      all: [
        { t: '回响神殿 · 最深处' },
        { t: '三神坐在光里，等你们很久了', small: true },
      ],
      host: '宣读稿已在左边展开。读完点开始。',
    },
    'ch4.b3.won': {
      btn: '结 局',
      bg: 'god',
      all: [
        { t: '骰子停下的声音，传出去很远' },
        { t: '神殿的光，落了下来', small: true },
      ],
    },
    'ch4.end3': {
      btn: '结 束',
      title: '再一次奔向你',
      all: [{ t: '三神输了。', small: true }],
      host: '结局三的正文还没写（原型留空），先停在这里。',
    },
    'ch4.b1.lost': {
      btn: '继 续',
      bg: 'kingdom',
      all: [
        { t: '全员倒下' },
        { t: '洞口一个接一个暗了下去。', small: true },
        { t: '鼠鼠大王抱着粮食，哼了一声。', small: true },
      ],
    },
    'ch4.b1.fell': {
      btn: '结 束',
      title: '倒在了鼠鼠大王面前',
      all: [{ t: '地下王国还是老样子。', small: true }],
      host: '全员倒在第一关卡之后去哪个结局，还没定（原型留空），先停在这里。',
    },
    'ch4.b2.lost': {
      btn: '继 续',
      bg: 'throne',
      all: [
        { t: '全员倒下' },
        { t: '羽林里只剩下小鹦自言自语的声音。', small: true },
        { t: '「默契这种东西，急不得。」', small: true },
      ],
    },
    'ch4.b2.fell': {
      btn: '结 束',
      title: '倒在了百变小鹦面前',
      all: [{ t: '羽林还是老样子。', small: true }],
      host: '全员倒在第二关卡之后去哪个结局，还没定（原型留空），先停在这里。',
    },
    'ch4.b3.lost': {
      btn: '结 局',
      bg: 'temple',
      all: [
        { t: '神殿安静下来' },
        { t: '光，一点一点暗了', small: true },
      ],
    },
    'ch4.end2': {
      btn: '结 束',
      title: '我也永远爱你',
      all: [{ t: '三个人留在了神殿里。', small: true }],
      host: '结局二的正文还没写（原型留空），先停在这里。',
    },
  },

  combat: {
    // ───────── 第一关卡 · 鼠鼠大王（挑洞） ─────────
    'ch4.b1': {
      head: { t: '鼠鼠大王', sub: '地下王国 · 五个老鼠洞' },
      foe: { name: '鼠鼠大王', sub: '地下王国之主 · 原是一只宠物仓鼠', art: 'king' },
      art: { open: 'kingdom', step: 'holes', 'hole.king': 'king', 'hole.choco': 'choco', 'hole.hoard': 'hoard', 'hole.dog': 'dog', 'hole.mate': 'mate', slot: 'holes' },
      say: {
        open: [
          '地底深处，粮食堆成了山。山顶上，坐着一只戴王冠的仓鼠。',
          '它曾经也是被人捧在手心里的。如今，它只信洞里的粮食。',
          '五只老鼠洞排成一排，黑漆漆的，谁也不知道里面是什么。',
        ],
        step: '{pc}站到了洞口前。其余两人退到一边——脚下一空，陷进了洞里。',
        fighterDown: '出战的人倒下了。洞口还开着。',
        foe: '{pc}扑进洞里——正是鼠鼠大王！',
        'hole.choco': '洞里涌出浓稠的巧克力酱，香气扑鼻。',
        'hole.hoard': '满洞的粮食坚果，三个人饱饱地吃了一顿。',
        'hole.hoard.spoil': '洞口堆满了吃食。',
        'hole.dog': '洞里蹲着一只被困的小狗——{pc}刚探头，就被咬了一口。',
        'hole.mate': '{pc}一头扎进洞里——洞里是自己人！',
        'hole.mate.gone': '{pc}一头扎进洞里——洞里的人已经倒下了。',
        down: '{pc}倒在了洞口边上。',
      },
      sys: {
        plus: '猫对鼠鼠，天生克制——它对鼠鼠大王的伤害 +{n}。',
        half: '师傅压制——它对鼠鼠大王的伤害减半。',
        reshuffle: '洞口深处传来窸窸窣窣的声音——里面的东西，全换了位置。',
        lost: '{pc}生命 −{n}',
        'hole.mate.hit': '{pc}被打了个正着，闷哼了一声。（生命 −{n}）',
        formula: '伤害构成：{parts} = {n}',
      },
      cast: {
        foeHit: '鼠鼠大王生命 −{n}',
        'hole.choco': '巧克力酱：误食者生命 −{n}',
        'hole.hoard': '囤货区：全体生命 +1',
        'hole.dog': '{pc} 被狗咬伤：生命 −{n}',
        'hole.mate': '误伤：{pc} 生命 −{n}',
        down: '{pc} 阵亡',
      },
      // 主持人的伤害构成里，固定规则的叫法
      parts: { base: '基础 {n}', plus: '天敌克制 +{n}', half: '师傅压制减半 → {n}', skill: '{by} +{n}', baseSkill: '{by} 基础 {n}' },
      labels: {
        pickFighter: '先选择出战者', confirmFighter: '确定出战 · {pc}', benched: '多管闲事', down: '阵亡', fighting: '出战中', inHole: '在洞中',
        slot: '洞 {n}', confirmSlot: '确定攻击 · 洞 {n}', hud: '{pc} 出战 · 伤害 {n}', gamble: '发动「海龟汤」——掷一回命运',
        grow: '放大 {name}', shrink: '缩小鼠鼠大王', toolCancel: '收起',
      },
      // 主持人看的洞口实况
      slots: { 'hole.king': '鼠鼠大王', 'hole.choco': '巧克力酱', 'hole.hoard': '囤货区', 'hole.dog': '被困的狗狗', 'hole.mate': '队友' },
      host: {
        live: '本回合洞口实况（玩家看不到）', none: '尚未洗牌', excluded: '（已排除）', picked: '（已挑）',
        judge: '裁定备忘（原型标「裁定」的，引擎不自动结算）',
        notes: [
          '创意工坊（猫）：可以拉龟一同出战。（共战由主持人裁定）',
          '挥金如土（猫）：三位玩家均可出战。（与本关规则冲突，主持人裁定）',
          '呼朋沟友（龟）：可以与猫一同出战。（共战由主持人裁定）',
          '花瓶？哼！（龟）：与猫一同出战时基础伤害变为 4。（依赖共战，主持人裁定）',
          '百吨大王的守护（狗）/ 男强人（龟）：在你阵亡之前，所有伤害由你一人承担。（与个人出战冲突，主持人裁定）',
          '龟壳拆卸器（龟）：可用龟壳替其他玩家承伤。（主持人裁定）',
          '催眠瓦斯（龟）：休息时可催眠登场玩家替换出场。（原型未接，主持人裁定）',
        ],
      },
      hooks: {
        'b1.kaobei': { kind: null },
        'b1.hajimi': { kind: '被动技能', note: '生效' },
        'b1.shiren': { kind: '被动技能', note: '生效' },
        'b1.cibei': { kind: '被动技能', note: '生效' },
        'b1.duxin': { kind: '被动技能', note: '生效' },
        'b1.huojian': { kind: '道具', note: '生效' },
        'b1.yiyan': { kind: '道具', note: '生效' },
        'b1.gaoya': { kind: '被动技能', note: '本回合可连攻同一个洞 {n} 次' },
        'b1.jieli': { kind: '被动技能', note: '本回合可攻击 {n} 个洞' },
        'b1.xueshenghui': { kind: '被动技能', note: '本回合可攻击 {n} 个洞' },
        'b1.wanfute': { kind: '被动技能', note: '本回合可攻击 {n} 个洞' },
        'b1.juhe': { kind: '技能', note: '生效——秒杀', say: '{pc}的居合一闪——洞里的身影僵住了。', cast: '居合：秒杀' },
        'b1.yanjiang': { kind: '技能', note: '生效——基础伤害 {n}' },
        'b1.miaohou': { kind: '技能', note: '生效——伤害 +{n}' },
        'b1.shulei': { kind: '技能', note: '生效——伤害 +{n}' },
        'b1.poshui': { kind: '技能', note: '生效——伤害 +{n}' },
        plus: { kind: '天敌克制', name: '{pc}', note: '对鼠鼠大王伤害 +{n}' },
        half: { kind: '师傅压制', name: '{pc}', note: '伤害减半 → {n}' },
        'b1.heian': { kind: '技能', note: '生效——不吃，全砸向王座', say: '满洞的吃食被翻了个底朝天——一口没吃，全砸向了王座。' },
        'b1.chaoyin': DODGE,
        'b1.biluo': { kind: '被动技能', note: '生效——伤害转移', sys: '伤害在半空拐了个弯，落到了鼠鼠大王身上。', cast: '鼠鼠大王生命 −{n}' },
        'b1.zhishui': { kind: '被动技能', note: '生效——免疫', sys: '{pc}心如止水，看都没看那酱一眼。' },
        'b1.renfeng': { kind: '被动技能', note: '生效——毫发无损', sys: '刃风之盾亮起，{pc}毫发无损。' },
        'b1.qiubite': { kind: '道具', note: '生效——伤害减半' },
        'b1.yulun': YULUN,
        'b1.guige': GUIGE,
        'b1.zhutiao': ZHUTIAO,
        'b1.wulei': { kind: '被动技能', note: '生效——全场 −1', sys: '五道雷光同时炸开——除了{owner}，谁都没躲开。', cast: '五雷法：全场 −1' },
        'b1.wulang': { kind: '被动技能', note: '生效——同等伤害转移', sys: '五郎八卦棍顺势一带，棍风扫向了别处。', cast: '五郎八卦棍：同等伤害转移' },
        'b1.shichong': { kind: '被动技能', note: '生效——同等伤害蔓延', sys: '{owner}一疼，所有人都跟着一疼。', cast: '恃宠而骄：同等伤害蔓延' },
        'b1.zhiyu': ZHIYU,
        'b1.yinqing': YINQING,
        'b1.xunzhang': XUNZHANG,
        'b1.qizi': { kind: '被动技能', note: '生效', say: '洞口传来一声轻唤。{pc}睁开眼，撑着站了起来。', cast: '妻子登场：{pc} 以 {n} 点生命回来' },
        'b1.renyimen': DOOR,
        'b1.tutian': { kind: null, cast: '吐天纳地：{pc} 生命 +{n}' },
        'b1.haigui': { kind: null, say: '{pc}端起那碗汤，一饮而尽。鼠鼠大王怔住了——王座之上，胜负已分。', cast: '海龟汤生效：本关胜利', fail: '汤碗落地，碎成两半。' },
        'b1.fangda': { kind: null, grow: { say: '灯光照在{pc}身上，身形涨大了一圈。', cast: '{pc} 生命 +{n}' }, shrink: { say: '灯光一闪，鼠鼠大王缩成了一小团。', cast: '鼠鼠大王生命 −{n}' } },
      },
      prompts: { rescue: PROMPT_DOOR },
    },

    // ───────── 第二关卡 · 百变小鹦（默契问答） ─────────
    'ch4.b2': {
      head: { t: '百变小鹦', sub: '百鸟之王 · 哲学家' },
      foe: { name: '百变小鹦', sub: '百鸟之王 · 哲学家', art: 'parrot' },
      art: { open: 'throne', ask: 'parrot' },
      say: {
        open: [
          '羽林深处，一只鹦鹉立在最高的枝头，羽毛像打翻了的颜料盘。',
          '它歪着头，用三种腔调说了同一句话：「想过去？先证明你们——心有灵犀。」',
          '规则很简单：它出问题，你们三个各自答。全选得一样，它掉一根羽毛；只要有一个人不一样，你们三个一起疼。',
        ],
        ask: '百变小鹦清了清嗓子，抛出了第 {n} 个问题。',
        same: '三个人异口同声——小鹦的一根羽毛打着旋儿落了下来。',
        differ: '答案对不上——小鹦笑得直拍翅膀。',
        down: '{pc}倒在了羽林里。',
      },
      sys: {
        reshuffle: '题库翻了个底朝天——小鹦把题目重新洗了一遍。',
        lost: '{pc} 生命 −{n}',
        spared: '{pc}毫发无损。',
      },
      cast: {
        answered: '{pc} 已作答',
        same: '答案一致：百变小鹦 生命 −{n}（现 {left}）',
        differ: '答案不一：全体玩家 生命 −1',
        down: '{pc} 倒下',
      },
      labels: {
        first: '第一题', next: '下一题', qNo: '第 {n} 题', answered: '已作答', sitOut: '不参与本关', down: '已倒下',
        confirm: '确定', confirmOpt: '确定 · {key}', gamble: '海龟汤 · {name}发动', sit: '水上漂', live: '已答', wait: '未答',
      },
      host: { live: '实时作答（只有主持人看得到）', deck: '题库进度：第 {n} 题（题库共 {all} 题，抽完自动洗牌重抽）',
        judge: '备忘', notes: [
          '明文写给本关的技能已自动生效（粒子炮按其原文「无视固定伤害」作唯一破例，暂行）。',
          '承伤口径暂行：龟壳拆卸器 / 男强人（龟）、百吨大王的守护（狗）按此顺序，一人吃下全份。',
          '玩家生命归零后：倒下者不再作答，余下的人继续，判定按在场者全同算（暂行）。',
        ] },
      hooks: {
        show: { kind: '亮出答案', name: '{pc}', note: '{key} · {opt}' },
        same: { kind: '默契', name: '答案一致', note: '百变小鹦 生命 −{n}' },
        differ: { kind: '答案不一', name: '全体玩家', note: '生命 −1' },
        'b2.shuishang': { kind: '被动技能', note: '不参与本关' },
        'b2.lizi': { kind: '技能', note: '生效——无视固定伤害，伤害 +{n}' },
        'b2.chaijie': { kind: '道具', ...BEAR },
        'b2.nanqiang': { kind: '被动技能', ...BEAR },
        'b2.baidun': { kind: '被动技能', ...BEAR },
        'b2.taxue': { kind: '被动技能', note: '生效——你的选择不是最少人选的那个', sys: '{pc}脚步轻得没出声，这一疼没落到他头上。' },
        'b2.yanwu': { kind: '道具', note: '生效——你的选择不是最少人选的那个', sys: '一团烟雾散开，{pc}这一疼落了空。' },
        'b2.chaoyin': { ...DODGE, note: '生效——闪避' },
        'b2.yulun': { ...YULUN, cast: null },
        'b2.guige': GUIGE,
        'b2.qiubite': { kind: '道具', note: '生效——伤害减半', zero: '{pc}受到的伤害减半之后，什么都不剩了。' },
        'b2.zhutiao': { ...ZHUTIAO, cast: null },
        'b2.zhiyu': ZHIYU,
        'b2.yinqing': YINQING,
        'b2.xunzhang': XUNZHANG,
        'b2.qizi': { kind: '被动技能', note: '生效', say: '林间传来一声轻唤。{pc}睁开眼，撑着站了起来。', cast: '妻子登场：{pc} 以 {n} 点生命回来' },
        'b2.renyimen': DOOR,
        'b2.haigui': { kind: '技能', note: '生效——胜负已分', failNote: '失败', say: '{pc}端起那碗汤，一饮而尽。小鹦怔住了——这一关，不用答了。', cast: '海龟汤生效：本关胜利', fail: '汤碗落地，碎成两半。' },
      },
      prompts: { rescue: PROMPT_DOOR },
      // 题库（原型 20 题；第 12 题的真人名字已换成小名版，第 18 题 C 选项换成「借钱不还」）
      quiz: {
        'q.01': { q: '你的同学带了很多零食，分给了周围同学，但是没分给你，你会选择：', opts: ['毫不在意', '笑着问是不是把你忘了'] },
        'q.02': { q: '你在村口听八卦，发现八卦的对象是你，你会选择：', opts: ['跟他们解释', '默默吃瓜', '编个更离谱的八卦'] },
        'q.03': { q: '你上学要迟到了，下一趟公交车不知道什么时候到，你兜里有8块，正好够打车，但是就不够吃午饭了，你会选择：', opts: ['等公交但会迟到', '打车但不够吃午饭'] },
        'q.04': { q: '你刷到了一个很好看的视频小说，但是看到精彩之处提示你要收费，你会选择：', opts: ['看', '不看'] },
        'q.05': { q: '你认为以下三种美食哪个更权威：', opts: ['番茄炒蛋盖饭', '尖椒炒肉盖饭', '肉末茄条盖饭'] },
        'q.06': { q: '未来如果想要孩子，你更想要男孩还是女孩？', opts: ['男孩', '女孩'] },
        'q.07': { q: '你刚看完恐怖片，非常害怕，这时你想上卫生间，你会选择：', opts: ['憋着等朋友回来再去', '憋着对身体不好只能去'] },
        'q.08': { q: '考试开始了是选择题但你不会，你决定瞎蒙，你会蒙哪个答案：', opts: ['A', 'B', 'C'] },
        'q.09': { q: '你无意中找到了爸爸的私房钱，你会选择：', opts: ['告诉妈妈，妈妈会奖励你一半，但爸爸会打你', '告诉爸爸，爸爸会奖励你一半，但妈妈会打你'] },
        'q.10': { q: '领导在电梯里放了个屁，领导说是你放的，而你女神正看着你，你会选择：', opts: ['承认是你放的', '捂住鼻子说不是我'] },
        'q.11': { q: '你把电脑扔进水潭，不一会出来了一个河神，他问你丢的是金电脑还是银电脑还是电脑：', opts: ['金电脑', '银电脑', '电脑'] },
        'q.12': { q: '隔壁老王生孩子了，想让你帮忙取个小名，请选择：', opts: ['狗蛋', '铁柱', '小石头'] },
        'q.13': { q: '你死后投胎，请选择下辈子你想成为什么：', opts: ['蚊子', '苍蝇'] },
        'q.14': { q: '过年了，你会选择放什么烟花：', opts: ['二踢脚', '窜天猴'] },
        'q.15': { q: '你认为你们这题的答案是一致的吗？', opts: ['一致', '不一致'] },
        'q.16': { q: '你猜猜本期的MVP是哪种动物？', opts: ['狗', '龟', '猫'] },
        'q.17': { q: '你更喜欢奇数还是偶数？', opts: ['奇数', '偶数'] },
        'q.18': { q: '哪种行为让你觉得下头？', opts: ['打野不帮忙', '随地大小B', '借钱不还'] },
        'q.19': { q: '送分题，你要分吗？', opts: ['不要', '不要'] },
        'q.20': { q: '你最喜欢的星座是？', opts: ['白羊', '十二'] },
      },
    },

    // ───────── 最终关卡 · 三神（押骰） ─────────
    'ch4.b3': {
      head: { t: '三 神', sub: '' },
      foe: null,
      bg: 'table',
      art: { open: null },
      say: {
        open: ['三神坐在光里，面目看不真切。', '骰子在你们手里，冰凉。'],
        revote: '投票——{tally}。没有过半，重投。',
        bet: '投票——{tally}。这一注押「{v}」，每人 {n} 点。',
        rollStart: '三个人都定住了手。骰子，一个一个来。',
        rolled: '骰子停稳——{dice}。合计 {n}。',
        quiet: '合计是偶数，什么也没发生。',
        hit: '合计 {n}——押「{v}」，中了。',
        miss: '合计 {n}——押「{v}」，没中。',
        low: '{pc} 的生命见底了。',
        down: '{pc} 倒下了。',
      },
      sys: {
        gain: '{pc} 生命 +{n}（{hp}）',
        loss: '{pc} 生命 −{n}（{hp}）',
        cursed: '{pc} 的骰子里有 4——押注双倍没收。生命 −{n}（{hp}）',
      },
      cast: { down: null },
      labels: {
        round: '回合', total: '合计生命', goal: '目标', head: '【第 {n} 回合 · {name}】', last: '（上一回合合计 {n}）', odds: '赔率：{list}',
        vote: '投票', voted: '已投票', ok: '确定', okDone: '已确定', roll: '投 掷', fix: '定骰', watching: '看着 {pc} 投', next: '下一回合',
        all: '全部', down: '倒下了', votes: '{label} {n} 票',
      },
      host: { live: '实时 · 回合 {round} ｜ 合计生命 {total} / 目标 {goal}', judge: '备忘', notes: [
        '① 一注三人投票定（押法过半、注额取中间数、没过半重投），判定一律看三人合计（同数轮看三人各自的合计是否相同）；',
        '② 有人倒下后，剩下的人继续投，合计按在场的骰子算；',
        '③ 精准打击在狗投完后当场决定，用了就重投他的全部骰子；',
        '④ 救人顺序：机械躯体 → 啸天 → 第二引擎 → 妻子登场 → 任意门；超级跑车在别人被救成功时额外 +5；',
        '⑤ 海龟汤本关不启用。',
      ] },
      // 十五种玩法（原型 v5）
      rounds: {
        'r.bigsmall': { name: '大小', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计 11 以上为大，10 以下为小' },
        'r.vs': { name: '比上轮', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计大于上一回合为大，小于为小（相同则两边都不赢）', last: true },
        'r.vs5': { name: '比上轮', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计大于上一回合为大，小于为小，正好相同为等于', last: true },
        'r.vs10': { name: '比上轮', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计大于上一回合为大，小于为小，正好相同为等于', last: true },
        'r.parity': { name: '奇偶', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计为奇数是奇，偶数是偶' },
        'r.extreme': { name: '极端', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计在 5 以下，或 16 以上' },
        'r.punish': { name: '天罚', rule: '这一轮不用选。', cond: '三人合计为奇数，每人生命 −5；偶数，无事发生' },
        'r.gift': { name: '天赐', rule: '这一轮不用选。', cond: '三人合计为奇数，每人生命 +5；偶数，无事发生' },
        'r.six15': { name: '押 6 或 15', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计正好是 6，或正好是 15', choices: { n: '押 6 或 15' } },
        'r.middle': { name: '合计中段', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计在 9 到 12 之间' },
        'r.curse': { name: '大小 · 四之咒', rule: '三人各投一颗骰子。', cond: '胜利条件同大小；谁的骰子是 4，谁的押注双倍没收；三颗骰子都是 4，全员生命归零' },
        'r.three18': { name: '押 3 或 18', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计正好是 3，或正好是 18', choices: { n: '押 3 或 18' } },
        'r.same': { name: '同数', rule: '每人投两颗骰子。', cond: '胜利条件：三个人各自的合计，两两相同' },
        'r.vs2': { name: '双骰比上轮', rule: '每人投两颗骰子。', cond: '胜利条件：这一轮六颗骰子的合计，大于上一轮为大，小于为小，正好相同为等于', last: true },
        'r.last': { name: '最后一掷', rule: '三人各投一颗骰子。', cond: '胜利条件：三人合计达到自己所押的门槛' },
      },
      // 押法的叫法（回合里没单独写的用这里）
      choices: { big: '大', small: '小', eq: '等于', odd: '奇', even: '偶', ext: '押极端', mid: '押中段', same: '押同数', t11: '合计 ≥ 11', t13: '合计 ≥ 13', t16: '合计 ≥ 16' },
      hooks: {
        'b3.guangshu': { kind: '技能生效', note: '达标线降到 {n}' },
        'b3.paotai': { kind: null },
        'b3.jingzhun': { kind: '技能生效', note: '{pc} 重新投出自己的骰子' },
        'b3.linghun': { kind: '道具生效', note: '{pc} 的生命回到本轮开始时（{n}）', say: '这一轮的失败，不曾发生。' },
        'b3.jixie': { kind: '技能生效', note: '{pc} 以 20 点生命回来' },
        'b3.xiaotian': { kind: '技能生效', tryNote: '一半的机会', sys: '{pc} 回来了。生命 100', fail: '啸天没有回应。' },
        'b3.yinqing': { kind: '技能生效', tryNote: '一半的机会', sys: '{pc} 回来了。生命 20', fail: '第二引擎熄火了。' },
        'b3.qizi': { kind: '技能生效', tryNote: '玳瑁小姐在赶来的路上', sys: '玳瑁小姐赶到了——{pc} 生命 {n}', fail: '玳瑁小姐没能赶上。' },
        'b3.renyimen': { kind: '道具生效', note: '{pc} 推门回来，生命 10' },
        'b3.paoche': { kind: null, sys: '超级跑车赶到——{pc} 生命 +{n}' },
        'event.r.punish': { kind: '天罚', name: '天罚', note: '合计是奇数' },
        'event.r.gift': { kind: '天赐', name: '天赐', note: '合计是奇数' },
        curseAll: { kind: '四之咒', name: '三颗骰子都是 4', note: '全员生命归零' },
      },
      prompts: {
        rescue: { line: '{pc} 的生命见底了。', yes: '任意门 · 让 {pc} 回来（生命 10）', no: '不用' },
        reroll: { line: '', yes: '精准打击 · 重投', no: '就这样' },
        undo: { line: '', yes: '灵魂互换手镯', no: '不用' },
      },
    },
  },
};
