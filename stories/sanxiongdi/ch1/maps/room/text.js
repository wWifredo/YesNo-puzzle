// 密室的文案表：玩家看到的字全在这里。
// 叙述（narr）先出在屏幕中上；系统播报（cast）最后出在右上角——没写 cast 时由服务器按结算自动生成（获得 / 消失 / 生命 / 脱困）。
// big：重大发现的大字卡（原型里的「重 大 发 现」）。{pc.a} 这类占位符换成玩家自己起的名字。
// 原文出处：source/html/chapter1-game.html 的 COMBOS（原型文案）、source/docs/chapter1-final.md 第二部分（玩家版）。
// 标了 ◆ 的是原型里没有、按定稿补的句子；标了 ◇ 的是两份原文都没有、我补写的，等你过目（见 README.md）。

const IMG = f => `source/images/${f}.jpg`;

export const cards = {
  'pc.a': { name: '{pc.a}' }, 'pc.b': { name: '{pc.b}' }, 'pc.c': { name: '{pc.c}' },
  'obj.pool': { name: '水潭', desc: '一汪深水，看不见底', img: IMG('card-pool') },
  'obj.wardrobe': { name: '衣柜', desc: '老式木衣柜，门关着', img: IMG('card-wardrobe') },
  'obj.cage': { name: '囚笼', desc: '暗间里的大铁笼', img: IMG('card-cage') },
  'obj.computer': { name: '电脑', desc: '暗间里的台式电脑', img: IMG('card-computer') },
  'obj.door': { name: '大门', desc: '暗间墙上，锁着', img: IMG('card-door') },
  'obj.suitcase': { name: '行李箱', desc: '标签还没摘的新箱子', img: IMG('card-suitcase') },
  'obj.box': { name: '木盒', desc: '从水底摸上来的盒子', img: IMG('card-box') },
  'obj.monitor': { name: '显示器', desc: '从水底搬上来的显示器', img: IMG('card-monitor') },
  'obj.key': { name: '钥匙', desc: '藏在行李箱里的钥匙', img: IMG('card-key') },
  'obj.vase': { name: '花瓶', desc: '暗间里的花瓶', img: IMG('card-vase') },
  'obj.heart': { name: '红水晶爱心', desc: '一颗红水晶，形状像心', img: IMG('card-heart') },
  // 字条：对应的字母还没拿到时显示 ？？？
  'note.first': { name: '字条 · 首', desc: '第一个字母好像是 {hint}', img: IMG('card-ticket') },
  'note.last': { name: '字条 · 尾', desc: '最后一个字母好像是 {hint}', img: IMG('card-ticket') },
  'clue.e': { name: '纸条（E）', img: IMG('card-note-E') },
  'clue.c': { name: '划痕（C）', img: IMG('card-note-C') },
  'clue.h': { name: '屏幕（H）', img: IMG('card-note-H') },
  'clue.o': { name: '纸条（O）', img: IMG('card-note-O') },
};

const HINT_DEEP = '水太深了，凭你似乎无法获得。水底似乎有什么东西。';
const MARK = '他绕着{it}嗅了又嗅，在上面留了个记号。具体有什么用，谁也不知道。';
const NOTHING = '什么都没有发生。';

export const combos = {
  'combo.none': { narr: NOTHING },
  'obj.box.returns': { narr: '木盒被水冲回了岸边。' },

  'pool-c.deep': { narr: HINT_DEEP },
  'pool-c.heavy': { narr: '水底那个大家伙，得让力气大的人来搬。' },
  'pool-c.box': { narr: '水比看上去深。你的手在潭底摸到一个硬邦邦的盒子，抱起来，分量不轻。潭底更深处，似乎还沉着个更大的家伙。' },
  'pool-a': { narr: '他跳进了水里。水花响了好一阵，他一声没吭，最后是被人捞上来的。' },
  'pool-b': { narr: '你们两个一起使劲，那个大家伙终于离开水底，被拖上了岸，水淋了一地。' },
  'pool-suitcase': { narr: '行李箱被做成了一艘小船，还起了个名字。可惜还没出发，它就沉了。' },
  'pool-wardrobe': { narr: '搬衣柜的人手一滑，柜角磕在头上，眼前一黑。' },
  'pool-monitor': { narr: '脑子一抽，显示器被扔回了水潭，咕嘟咕嘟沉了下去。' },
  'pool-computer': { narr: '电脑被扔进水潭。不一会儿，水面浮起一个人影，开口问：你掉的是金电脑，还是银电脑？——你说了实话。他点点头，夸你诚实。' },
  'pool-key': { narr: '钥匙在水面上连跳三下，沉了。岸上的人表面夸你，背地里摇头。' },
  'pool-cage.b': { narr: '有人想把整只笼子浸进水潭。笼子里的人破口大骂，趁笼子倾斜咬了搬笼人一口。' },
  'pool-cage': { narr: '空笼子被扔进水潭。河神浮上来，问你掉的是金笼子还是银笼子。你刚说完实话，迎面就是一耳光。' },
  'pool-vase': { narr: '有人拿花瓶接了满满一瓶水，一口干掉，还招呼大家一起喝。到了晚上，他的肚子先投了降。' },
  'pool-box': { narr: '脑子一抽，木盒被扔回了水潭，沉了下去。' },

  'suitcase-c': { narr: '行李箱上了锁，是三位密码。箱子还很新，标签都没摘。' },
  'suitcase-c.open': { narr: NOTHING },
  // ◇ 定稿有「A 撕开行李箱脱困并找到钥匙」，两份原文都没写这句叙述
  'suitcase-a.tear': { narr: '行李箱里刺啦一声，箱面从里面被撕开了。你的同伴钻出来，头发上还沾着一根线头。箱子夹层里，藏着一把钥匙。', big: { title: '同伴获救！', sub: '行李箱打开了——里面的同伴重获自由。' } },
  'suitcase-a': { narr: '他钻进行李箱里又钻出来：还是外面宽敞。' },
  'mark-b': { narr: MARK },
  'suitcase-monitor': { narr: '这个组合奇妙得让人沉默。有人小声建议：要不先去看看脑子。' },
  'suitcase-computer': { narr: '把电脑往行李箱边一靠——像是要出差。有人说：早点回来，顺便看看脑子。' },
  'suitcase-key': { narr: '脑子一抽，钥匙被放回了行李箱里，箱盖合上了。' },
  'suitcase-cage.b': { narr: '有人举起行李箱想砸开笼子——没砸中笼子，砸中了笼子里的人的脑壳。' },
  'suitcase-cage': { narr: '行李箱被锁进了空笼子里。看着它，大家莫名觉得安全多了。' },
  'suitcase-wardrobe': { narr: '行李箱被放进衣柜，顺手把整间屋子都打扫了。三个多小时之后，动手的人才想起来：这不是他的房间。' },
  'suitcase-vase': { narr: '花瓶被放进行李箱，有人打算拿它去鉴宝。旁边的人看了看瓶底的价格标签，劝他把钱省下来看看脑子。' },
  'suitcase-box': { narr: '看着木盒把别的东西锁在里面，有人于心不忍，决定让它也尝尝被锁的滋味——木盒被锁进了行李箱。' },

  'wardrobe-c': { narr: '衣柜底下有个按钮。衣柜无声地滑开，后面是一间小屋——笼子、花瓶，还有一台电脑。笼子里关着你的同伴。', cast: '暗间已打开', big: { title: '发现了同伴！', sub: '衣柜后的暗间里立着一座囚笼——失散的同伴，就关在里面。' } },
  'wardrobe-c.again': { narr: '衣柜滑开着，暗间就在后面。' },
  'wardrobe-a': { narr: '他退后两步才看清——衣柜门上有人划了一个字母，划痕很旧：C。' },
  'wardrobe-a.again': { narr: '衣柜门上那道旧划痕还在：C。' }, // ◇
  'wardrobe-monitor': { narr: '天才的组合！精彩的排列！能想到这个组合的人，智商异于常人——作者的崇拜，如约而至。', cast: '彩蛋：作者的崇拜' },
  'wardrobe-computer': { narr: '电脑被放进衣柜，按下了开机。什么都没发生。身后有人憋笑憋得脸都红了。' },
  'wardrobe-key': { narr: '钥匙打开了衣柜的暗格。里面躺着一颗红水晶做的心，捏在手里，心口跟着热了一下。' },
  'wardrobe-key.empty': { narr: NOTHING },
  'wardrobe-cage.b': { narr: '有人觉得笼子关得还不够严实，把整只笼子锁进了衣柜。笼子里的人察觉意图，隔着栏杆咬了他一口。' },
  'wardrobe-cage': { narr: '有人觉得空笼子挺可爱，从衣柜里拿了件衣服给它穿上——并不合身。' },
  'wardrobe-vase': { narr: '有人觉得花瓶挺可爱，从衣柜里拿了件衣服给它穿上——并不合身。身后的人默默决定离他远点。' },
  'wardrobe-box': { narr: '木盒被放进衣柜。放的人高傲地讲了个冷笑话，旁边的同伴冻感冒了。' },

  'box-a': { narr: '他用尽了全力，木盒纹丝不动。这盒子不是靠蛮力开的——至少不是他的蛮力。' },
  'box-c': { narr: '他用尽了全力，木盒纹丝不动。看来得找个牙口好的。' },
  'box-b': { narr: '盒盖咔地一声开了。里面躺着一张纸条，上面只有一个字母：E。' }, // ◆ 定稿玩家版
  'box-b.again': { narr: NOTHING },
  'box-cage.b': { narr: '木盒被递到笼子边。笼子里的人接过去，咔地一声咬开了——里面躺着一张纸条：E。' },
  'box-cage.again': { narr: NOTHING },
  'box-cage': { narr: '木盒被关进了空笼子。关它的人还放了狠话，不许任何人放它出来。' },
  'box-key': { narr: '钥匙插进木盒，型号对不上。看来这盒子不是用常规方式打开的。' },
  'box-monitor': { narr: '木盒抡起来砸向显示器——显示器碎了。' },
  'box-computer': { narr: '什么都没有发生。辛苦了。（作者：这个组合，我真没想到怎么编。）' },
  'box-vase': { narr: '花瓶抡向木盒——木盒没事，花瓶碎了。碎片里躺着一个字母：O。' },

  'computer-broken': { narr: '他想打开电脑，折腾了半天：电脑是坏的，他也不会修。' },
  'computer-monitor': { narr: '检查之后发现，电脑没问题，坏的是屏幕。换上显示器，屏幕亮了起来——黑底上只有一个白字：H。' },
  'computer-monitor.again': { narr: '屏幕还亮着，黑底上只有一个白字：H。' }, // ◇
  'computer-key': { narr: '钥匙被插进电脑。什么都没有发生。' },
  'cage-computer.b': { narr: '电脑被递进笼子，给里面的人解闷。他对着黑屏，陷入了沉思。' },
  'cage-computer': { narr: '电脑被关进空笼子。这件杰作被命名为：赛博监狱。' },
  'computer-vase.before': { narr: '有人记得小时候电视没信号就要拍一拍，于是拿花瓶砸向电脑——花瓶碎了，手也划破了。碎片里躺着一个字母：O。' },
  'computer-vase.after': { narr: '他把花瓶摆到电脑旁边。屏幕的光照进瓶身——瓶子里面，藏着一张字条。' },
  'computer-vase.done': { narr: '花瓶还摆在电脑旁边。字条已经拿走了。' },

  'cage-key.b': { narr: '钥匙转了两圈，笼门弹开。你的同伴钻出来，先抖了抖身上的灰。', big: { title: '同伴获救！', sub: '囚笼打开了——同伴重获自由。' } },
  'cage-key': { narr: '空笼子被重新锁上了。锁它的人很满意。' },
  'key-monitor': { narr: '有人试图用钥匙撬开显示器——显示器坏了。' },
  'key-vase': { narr: '有人试图用钥匙打开花瓶。旁人决定改天带他去看看脑子。' },
  'key-b': { narr: '他把钥匙含在了嘴里——从小就有的毛病。' },
  'key-a': { narr: '他拿钥匙挠了挠后背，很舒爽。' },
  'key-c': { narr: '他掂了掂钥匙：这应该是用来打开某扇门的。' },

  'monitor-a': { narr: '看着别人辛苦搬上来的显示器，有人觉得它太出风头，把它砸了。' },
  'monitor-b': { narr: '他研究了半天：这台显示器居然是防水的，很高级。' },
  'monitor-c': { narr: '他从显示器的反光里看了看自己的脸，心情大好。' },
  'cage-monitor': { narr: '显示器被关进空笼子。有人认为，这就是它的正确用法。' },
  'monitor-vase': { narr: '冥冥之中有个声音说：去试试显示器和衣柜。', cast: '获得提醒：显示器 ＋ 衣柜' },

  'vase-a': { narr: '他把脑袋探进花瓶里——瓶身深处，有一个字母：O。' },
  'vase-a.again': { narr: NOTHING },
  'vase-c': { narr: '他把花瓶翻来覆去看了半天，没看出什么玄机。看来得让别人试试。' },
  'cage-vase.b': { narr: '花瓶被递进笼子。里面的人一脸疑惑——递花瓶的人贴心地解释：人有三急，关键时刻可以不丢体面。他感动坏了。' },
  'cage-vase': { narr: '花瓶被关进空笼子。除了嘲笑，什么都没发生。' },

  'cage-a.b': { narr: '他看着笼子里的人，哈哈大笑：小样，还困着呐？' },
  'cage-c.b': { narr: '他蹲在笼子边：别急，伙计，我们会想办法救你出去的！' },
  'cage-a': { narr: '他把自己关进了空笼子，哈哈大笑：真好玩！嘿嘿，到你们救我了！' },
  'cage-c': { narr: '他在笼子下面仔细检查——底下压着一张字条。' },
  'cage-c.done': { narr: '笼子底下已经空了。' }, // ◇
  'ab': { narr: '一个嘲笑对方身材不健身，另一个一点就着。两人打了起来——挑事的那个惨败。' },
  'ab.b': { narr: '两个人对视了一眼，都觉得对方眼熟，有种说不清的羁绊。' }, // ◆ 定稿：B＋A 伏笔
  'ac': { narr: '他看着同伴哈哈大笑：你长得真奇怪啊！同伴并没有理会他。' },
  'ac.c': { narr: '「现在还不是松懈的时候，要努力呀！」被劝的人撇撇嘴，腹诽道：真是个装货。' },
  'bc': { narr: '「嘿！谢谢你救我出来。」「没事的！我们一起弄清，我们为什么会在这里，才是关键！」' },
  'bc.c': { narr: '「伙计，我看你骨骼精奇，不如教你一套强身健体的方式如何？」对方开心地学了，身上添了力气。' },

  'heart.eat': { narr: '你把它吃了下去，身上添了些力气。' }, // ◆ 定稿玩家版
  'door': { narr: '' },
};

// 被困时做不了的组合（原型的提示）
export const refused = {
  'self-trapped': { narr: '你被困着，什么也够不着。' }, // ◇ 原型是「被困中，无法行动」（说明性文字）
  'other-trapped': { narr: '他还困在里面，够不着这个。' },
};

export const locks = {
  'lock.suitcase': {
    title: '行 李 箱', hint: '新箱子，标签还没摘。',
    opened: { narr: '锁开了。箱盖掀起，你的同伴从里面坐起来，头发上还沾着一根线头。箱子夹层里，藏着一把钥匙。', big: { title: '同伴获救！', sub: '行李箱打开了——里面的同伴重获自由。' } },
  },
  'lock.door': {
    title: '大 门', hint: '锁着。',
    opened: { narr: '四个字母按下去，门锁里传来一声脆响。门开了一条缝，外面的光漏进来，细细的一条。', cast: '大门已打开' },
  },
  fail: { narr: '锁纹丝不动。' }, // ◇ 原型是气泡「密码不对」
};

export const tokens = {
  letters: { big: { title: '线索集齐！', sub: 'E、C、H、O——四个字母凑齐了。大门的密码，就藏在这四个字母里。' } },
};

export const hostNotes = {
  'monitor-gone': '显示器没了，H 拿不到了：提示玩家改走猜密码的路线。',
};

export const hide = {
  spots: {
    'spot.pool': { name: '水潭', img: IMG('pool'), smashed: IMG('smash-pool') },
    'spot.wardrobe': { name: '衣柜', img: IMG('wardrobe'), smashed: IMG('smash-wardrobe') },
    'spot.room': { name: '小房间', img: IMG('room'), smashed: IMG('smash-room') },
    'spot.cage': { name: '囚笼', img: IMG('cage'), smashed: IMG('smash-cage') },
    'spot.desk': { name: '电脑桌', img: IMG('computer'), smashed: IMG('smash-desk') },
    'spot.corner': { name: '墙角', img: IMG('corner'), smashed: IMG('smash-corner') },
    'spot.vase': { name: '花瓶', img: IMG('vase'), smashed: IMG('smash-vase') },
    'spot.suitcase': { name: '行李箱', img: IMG('suitcase'), smashed: IMG('smash-suitcase') },
  },
  hammer: IMG('hammer'),
  lines: {
    start: '他们屏住呼吸，各自找地方藏起来。',
    ready: '都藏好了。他举起了手里的东西。',
    sweep: '他的目光扫过屋子……',
    hit: '{spot}被砸得粉碎——{who}被砸中了。',
    miss: '{spot}被砸得粉碎。里面没有人。',
    again: '他环视四周，又举起了手里的东西。',
    gone: '他转了一圈，什么也没找到，影子一样消失了。',
    // ◆ 定稿玩家版：被砸中的人自己看到的那句
    hitMe: '你听见头顶的东西碎了。他的脚步在你面前停了一下，又走开了。',
  },
  pop: { hit: '砸中了 {who}！', miss: '里面空空如也' },
};
