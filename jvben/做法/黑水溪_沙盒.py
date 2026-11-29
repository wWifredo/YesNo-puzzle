# -*- coding: utf-8 -*-
"""《黑水溪》自由调查版：在 黑水溪_生成.py + 黑水溪_修订.py 的输出上运行。
usage: python3 jvben/做法/黑水溪_生成.py && python3 jvben/做法/黑水溪_修订.py && python3 jvben/做法/黑水溪_沙盒.py

原来的 18 步线性流程，走一遍只要十几分钟；原模组是一张可以自由走动的山谷地图。这里把它改成 sandbox：
- 地点：阿卡姆 / 波士顿的出发地点 + 山谷里的十几处地点，线索会解锁新地点，去过的可以回去。
- 每个调查员自己决定去哪儿、做什么（可以分头）；每个时段（清晨 / 上午 / 下午 / 傍晚 / 深夜）每人两次行动。
- 调查行动带检定（侦查、图书馆使用、心理学……），玩家在手机上自己掷；线索进全队共享的线索本。
- NPC 按话题问；心理学看穿他们。
- 时间会走：夜里睡在哪儿决定碰上什么事（贾维农场凌晨三点、梦见母亲）；斯普劳尔斯顿和卡莫迪兄弟会按你们说过的话行动。
- 战斗按回合自动算：按敏捷排序，玩家选攻击 / 闪避 / 逃跑 / 急救 / 挣脱 / 劝降，怪物自动出手。
所有地点、人物、线索、怪物数值都来自原模组和《带团心得：黑水溪》（见 黑水溪_生成.py 里的原文整理）。
"""
import json, re, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "jvben/黑水溪.jbs"
d = json.load(open(SRC, encoding="utf-8"))
OLD = {s["id"]: s for s in d["steps"]}
if "sandbox" in d and "s1-uni" not in OLD: print("已经是自由调查版，跳过"); sys.exit(0)
B = lambda sid, t, n=0: [b for b in OLD[sid]["blocks"] if b["t"] == t][n]
def clue_of(sid, title_part):
    for b in OLD[sid]["blocks"]:
        if b["t"] == "clue" and title_part in b["title"]: return b
    raise KeyError(title_part)

UNI = [r["name"] for r in d["roles"][6:]]; BOOT = [r["name"] for r in d["roles"][:6]]
LULU = "露易丝“露露”·温尼"; CORRIGAN = "斯坦利·科里根"; MICKEY = "米奇·瓦伦汀"; LENNY = "莱尼·瓦伦汀"
CLOSE_HENRY = ["艾略特·霍尔", "克拉拉·班尼特", LENNY]  # 与罗德斯私交深厚
ABBY = ["艾略特·霍尔", "克拉拉·班尼特"]                # 重要之人是阿比盖尔：每晚梦见母亲

# ---------------- 序幕：只剩开场旁白 + 选线投票 ----------------
s0 = OLD["s0-setup"]
for b in s0["blocks"]:
    if b["t"] == "choice":
        for o in b["options"]: o.pop("goto", None)
    if b["t"] == "note" and "沙盒自由跳转" in b["text"]:
        b["text"] = re.sub(r"4\. 沙盒自由跳转：.*", "4. 自由调查：开始游戏后进入山谷地图。每个调查员自己决定去哪、做什么，可以分头；左边是主持面板——谁在哪、正在做什么、刚掷了什么，一眼看全。", b["text"])
s0.pop("next", None)
d["steps"] = [s0]

# ---------------- 小工具 ----------------
def SAN(ok, bad):  # 理智检定：成功扣 ok，失败扣 bad（0 不扣）
    return [ok, bad]
GIFT = {"常规": "常规", "困难": "困难", "极难": "极难"}
def act(id, label, **k): return {"id": id, "label": label, **k}
def chk(skill, level="常规", base=0, **k):
    c = {"skill": skill}
    if level != "常规": c["level"] = level
    if base: c["base"] = base
    c.update(k); return c

# ---------------- 线索 ----------------
CL = {}
def clue(id, title, text, host=""):
    CL[id] = {"title": title, "text": text, **({"host": host} if host else {})}; return id
clue("letter", "亨利·罗德斯致麦克塔维什的信", clue_of("s1-uni", "致麦克塔维什").get("text"))
clue("letter-psy", "信里的语气", "信里一句接一句地道歉，语气紧绷得像在压着什么。写信的人正极度专注于某件事，而且——对妻子的事深感内疚。")
clue("sketch", "返校学生的口述与简图", clue_of("s1-uni", "返校学生").get("text"))
clue("kade", "摘自《伊齐基尔·凯德的忏悔录》", clue_of("s1-uni", "忏悔录").get("text"))
clue("walt", "沃尔特·格里格", "沃尔特瘦得只剩骨头，皮肤蜡黄，黑眼圈很深，手指一直在抽。客厅里堆满了讲梦、精神病学和神话的书。说话时，他每隔一会儿就下意识往楼梯上看一眼。")
clue("walt-carmody", "沃尔特说起那个农夫", "沃尔特终于平静了一点：「有个农夫……带着枪来赶我们。他姓卡莫迪。」")
clue("walt-house", "这屋子里没有女人", "屋子里找不到一件女人用的东西：没有披肩、没有梳子、没有药瓶。沃尔特说楼上住着他生病的母亲，可这房子里，像是从来只住过他一个人。")
clue("walt-room", "楼上的空房间", "二楼那扇半掩的门后是一间空房：一张没铺被褥的床，落满了灰。门口的地板上，并排摆着好几个托盘——有的茶早就凉透了，有的饭菜已经发了霉。没有人住在这里，很久都没有。")
clue("sample", "麦克布莱德的威士忌样品", clue_of("s1-boot", "威士忌样品").get("text"))
clue("driver", "惠兰的送货司机招了什么", "被打死的司机临死前交代：卡莫迪家的玉米威士忌每周往外走一卡车，经黑水溪镇上的巴克斯特杂货店中转；这半年酒质好得邪门，惠兰那边供不应求。")
clue("hector-whisky", "赫克托不碰卡莫迪的酒", "「喝过一次，好几天脑袋里都是女人的哭声！」赫克托说什么也不肯再碰卡莫迪家的酒。")
clue("hector-preach", "斯普劳尔斯顿的布道", "赫克托说，某个礼拜天他在教堂听斯普劳尔斯顿布道——斯普劳尔斯顿不再讲上帝了，而是讲「住在山里的母亲」，讲要怎么「改造这个小镇」。「比他的话更吓人的，是他那双眼睛……」")
clue("hector-hawkins", "霍金斯寡妇不见了", "赫克托说镇上的霍金斯寡妇有好一阵子没露面了，他心里隐隐发毛。")
clue("jar", "屋檐下的泥水罐", clue_of("s3-town", "赫恩兄妹").get("text"))
clue("kids-sheriff", "孩子们说的「母亲」", "「斯普劳尔斯顿先生不再讲耶稣了，」孩子小声说，「他说母亲是真的，就活在我们每个人心里。」")
clue("kids-sore", "孩子们身上的疮", "孩子们腋下和牙龈上长着渗黑脓的溃疡，身上有一股烂水果的臭味。")
clue("church", "教堂里的长凳", "这间能坐五十人的木板教堂里，长凳上沾满了黑色的脓渍——是镇民坐下时从身上渗出来的。讲台上的《圣经》落了厚厚一层灰，后面的小办公室结满了蛛网。")
clue("hawkins", "霍金斯寡妇的棚屋", "桌上摊着《圣经》和宗教小册子，墙上挂着大十字架。衣服和日常的东西都还在原处——人却不见了。")
clue("hawkins-blood", "卧室地板上的痕迹", "卧室的木地板上有一摊干涸的血迹，还有指甲抓出来的划痕。她不是自己走的。")
clue("baxter-dyn", "罗德斯买过炸药", "巴克斯特说：三个月前，罗德斯在店里买过一箱炸药。几天后，镇北的山上传来过一声轰隆的爆炸。")
clue("baxter-gone", "罗德斯失踪", "罗德斯七月初起就没再露过面。他跟卡莫迪兄弟一向不对付，巴克斯特怀疑两边已经动了手。")
clue("feud", "达米恩和斯普劳尔斯顿", "达米恩·卡莫迪搬着酒箱进店，正撞上门外的斯普劳尔斯顿。两人压低声音吵得很凶——这两个人水火不容。")
clue("offer-s", "斯普劳尔斯顿的提议", "「卡莫迪家那两个小子把山谷搅得不得安宁。」他压低声音，「你们要是能替我收拾了他们，镇上的人都会感激你们。」")
clue("s-carmody", "斯普劳尔斯顿说起卡莫迪农场", "卡莫迪家是两兄弟：达米恩和布伦丹，还雇了三个打手，人手一把霰弹枪。最大的那间棚屋改成了酒厂。「那两个小子疯了，」斯普劳尔斯顿说，「你们最好别去。」可他说这话时，嘴角带着笑。")
clue("s-read", "斯普劳尔斯顿想要什么", "他不在乎你们是谁、来干什么。他只关心一件事：你们能不能帮他除掉卡莫迪兄弟。")
clue("jarvey-farm", "贾维农场的怪事", "收割完的小麦又诡异地长了回来；牲畜越来越暴躁，母猪一头接一头发疯、长满黑脓疱死掉。")
clue("jarvey-james", "老卡莫迪不见了", "贾维夫妇说老詹姆斯·卡莫迪为人一直不错，可已经一个多月没人见过他了。")
clue("jarvey-brendan", "玉米田里的布伦丹", "上个月，马尔科姆亲眼看见布伦丹·卡莫迪站在玉米田里，浑身爬满虫子和蜘蛛，脚边围着一圈老鼠。从那以后，马尔科姆一进田就觉得有东西在盯着他。「是巫术。」他说。")
clue("jarvey-young", "贾维夫妇的变化", "马尔科姆这两个月视力好得不用再戴眼镜；伊迪丝嘴里竟又长出了一颗新牙，她总忍不住抽动下巴去咬它——问起来，她害羞地承认了。")
clue("sow", "烧掉的母猪", "死母猪身上长满了渗黑脓的疱，皮下的组织增生得不像任何已知的病。闻起来有一股熟过头的水果味。")
clue("henry-letter", "客房床头柜后的信", clue_of("s4-jarvey", "未写完的信").get("text"))
clue("pete", "老皮特嘴里的东西", "老皮特整天像在嚼烟草，可他嘴里根本没有烟草——他吐出来的是带着烂果味的黑色脓液。他嘴里长着别的东西。")
clue("brutus", "公猪布鲁特斯", "猪圈里那头三百磅的公猪布鲁特斯一直盯着你。它的眼神让你不舒服——那不像畜生的眼睛，像是在想事情。")
clue("chapman", "摘自《东北印第安部落》", clue_of("s4-camp", "东北印第安部落").get("text"))
clue("stansfield", "摘自《旧马萨诸塞的神话与传说》", clue_of("s4-camp", "旧马萨诸塞").get("text"))
clue("camp-tools", "烧毁卡车里的器械", "卡车残骸里烧焦的东西是挖掘工具。这里就是罗德斯探险队的营地。")
clue("camp-age", "营地废弃多久了", "从杂草长势和帆布的霉烂程度看，营地已经被丢下两三个月了。")
clue("camp-blood", "帐篷里的血", "溅满血迹的那顶帐篷里，血是从低处喷上去的——有人腿上中了枪。地上还丢着一把沾血的扳手。")
clue("specks", "溪水里的白色斑点", "黑亮的溪水里游着无数苍白的小斑点。它们像活的一样，会成群包住掉进水里的东西。")
clue("amorph", "水池里的东西", "池底一个水母般扁平、死尸肤色的大东西裹住一只青蛙，把它吞得干干净净，然后慢慢朝岸边爬了过来。")
clue("ditch", "水坝通向哪里", "水坝把乌黑的溪水引向东北——一直通到卡莫迪家的玉米田。")
clue("forest", "黑溪木森林", "林子里没有一声鸟叫。树皮裂开渗出黑油，枝杈像软黏的触手一样无风自摇，树梢上倒挂着一具头颅裂开的干枯鹿尸。")
clue("bones", "挖掘坑里的骸骨", "黑得反常的泥土里，混着十七世纪的箭头和陶片，还有大量发黑畸形的人骨。这些骨头不是被火烧变了形——它们生前就长出了骨刺和增生，头骨扭曲得不像人。不少骨头上还有砍痕：这里是一场屠杀之后被草草掩埋的地方。")
clue("riverbed", "干河床里的细流", "几乎干透的黑泥河床里，还淌着一线细细的水，水里也游着那些活的白色斑点。")
clue("corn", "玉米地", "玉米秆高达十二英尺，遮天蔽日，有些正在腐烂、滴着黑绿色的黏液。没有风，玉米却在沙沙晃动。路边的老鼠、蛇和大蜘蛛一点也不怕人，几十双小眼睛一眨不眨地盯着你们。")
clue("damien-deal", "达米恩的条件", "「钱我有的是。」达米恩说，「你们要是真有本事，就把斯普劳尔斯顿那个老东西给我抓来。抓来了，我就告诉你们那个教授在哪儿。」")
clue("farmhouse", "北边的旧农舍", "农舍外侧的地窖双开门上缠着生锈的大铁链。门缝里传出含糊的、像是嘴里塞满了东西的呼救声。")
clue("james", "二楼卧室", clue_of("s5-farmhouse", "二楼卧室").get("text"))
clue("kitchen", "厨房", "平底锅和脏盘子里剩着半锅白色的增生物——有人在吃这个。")
clue("notes", "罗德斯的野外笔记", clue_of("s5-farmhouse", "野外笔记").get("text"))
clue("plea", "罗德斯的哀求", "「阿比盖尔……母亲……她在山里，被卡莫迪关着……求求你们，带我上去……」他翻来覆去，只会说这几句。")
clue("henry-psy", "罗德斯真正想要的", "他不是想救谁。他无比渴望回到「母亲」的怀抱。")
clue("falls", "瀑布下的崖壁", "溪水从二十英尺高的碎石崖壁上的洞口倾泻而下，水流上覆满了蠕动的苔藓。崖底的瓦砾里，半埋着一只木条箱。")
clue("womb", "大地子宫", "洞窟中央的潭水上方，悬着一团直径超过一百英尺、规律搏动的巨大肉块。无数张长着阿比盖尔面容的嘴和眼睛在表面开合——有的哭着求死，有的发出疯狂淫邪的笑声。")
clue("abby", "阿比盖尔的哀求", "在那团血肉里，阿比盖尔残存的人性还在挣扎。她求你们毁了她，给她一个解脱。")

# ---------------- 物品 / 武器 ----------------
items = d.setdefault("items", {})
DRANK = "喝过卡莫迪威士忌"
items.update({
    "一瓶卡莫迪威士忌": {"kind": "道具", "desc": "仓库储酒密室里顺出来的一瓶。熟过头的水果甜味。"},
    "糖果": {"kind": "道具", "desc": "巴克斯特杂货店买的一袋硬糖。镇上的孩子会为了它开口——也会为了它打架。"},
    "20号霰弹枪": {"kind": "武器", "desc": "霍金斯寡妇床底下那支生锈的霰弹枪。"},
    "镰刀": {"kind": "武器", "desc": "贾维农场工具棚里的长柄镰刀。"},
    "受潮的炸药": {"kind": "道具", "desc": "罗德斯留在崖底的 5 支炸药。被溪水淋过，引信受潮，直接点燃要碰运气。"},
    "烘干的炸药": {"kind": "道具", "desc": "小心烘干过引信的 5 支炸药。"},
    "罗德斯的野外笔记": {"kind": "道具", "desc": "沾满鲜血和黑脓的棕色小皮本，里面有一张标出山洞位置的地图。"},
})
WEAPONS = {  # 名字里含这些字就算这件武器
    ".38": {"name": ".38 手枪", "skill": "射击（手枪）", "dmg": "1d10", "gun": True},
    ".32": {"name": ".32 手枪", "skill": "射击（手枪）", "dmg": "1d8", "gun": True},
    ".303": {"name": ".303 步枪", "skill": "射击（步枪/霰弹枪）", "dmg": "2d6+4", "gun": True},
    "12 号霰弹枪": {"name": "12 号霰弹枪", "skill": "射击（步枪/霰弹枪）", "dmg": "4d6", "gun": True},
    "20号霰弹枪": {"name": "20 号霰弹枪", "skill": "射击（步枪/霰弹枪）", "dmg": "2d6", "gun": True},
    "猎刀": {"name": "猎刀", "skill": "格斗（斗殴）", "dmg": "1d4+2+db"},
    "直剃刀": {"name": "直剃刀", "skill": "格斗（斗殴）", "dmg": "1d4+db"},
    "折叠小刀": {"name": "折叠小刀", "skill": "格斗（斗殴）", "dmg": "1d4+db"},
    "手术刀": {"name": "手术刀", "skill": "格斗（斗殴）", "dmg": "1d3+db"},
    "镰刀": {"name": "镰刀", "skill": "格斗（斗殴）", "dmg": "1d8+db"},
}
FIST = {"name": "拳脚", "skill": "格斗（斗殴）", "dmg": "1d3+db"}

# 角色：战斗要用的数（敏捷、力量、伤害加值、随身武器），以及规则书技能基础值
BASE = {"侦查": 25, "聆听": 20, "心理学": 10, "图书馆使用": 20, "急救": 30, "格斗（斗殴）": 25, "射击（手枪）": 20, "射击（步枪/霰弹枪）": 25,
        "攀爬": 20, "潜行": 20, "说服": 10, "话术": 5, "魅惑": 15, "恐吓": 15, "追踪": 10, "博物学": 10, "医学": 1, "生物学": 1, "考古学": 1,
        "历史": 5, "神秘学": 5, "机械维修": 10, "锁匠": 1, "汽车驾驶": 20, "游泳": 20, "跳跃": 20, "投掷": 20, "领航": 10, "妙手": 10, "信用评级": 0}
for r in d["roles"]:
    sk = r.setdefault("skills", {})
    for k, v in BASE.items(): sk.setdefault(k, v)
    sk.setdefault("闪避", int(sk.get("敏捷", 50)) // 2)
    m = re.search(r"近战加成 ([^|\n]+)", r["detail"]); db = (m.group(1) if m else "").strip()
    db = "1d6" if "6" in db else "1d4" if "4" in db else ""
    carry = re.search(r"【随身物品】([^\n]+)", r["detail"]); carry = carry.group(1) if carry else ""
    ws = []
    for key, w in WEAPONS.items():
        if key in carry and not any(x["name"] == w["name"] for x in ws): ws.append(dict(w))
    r["fight"] = {"dex": int(sk.get("敏捷", 50)), "str": int(sk.get("力量", 50)), "db": db, "weapons": ws}

# ---------------- 地点 ----------------
L = {}
def loc(id, name, zone, area, x, y, enter, **k):
    L[id] = {"name": name, "zone": zone, "area": area, "x": x, "y": y, "enter": enter, "acts": [], **k}; return L[id]

say = lambda sid, n=0: B(sid, "say", n)["text"]

# —— 阿卡姆（学院线） ——
o = loc("mu-office", "密大考古系办公室", "arkham", "阿卡姆", 0, 0, say("s1-uni"),
    back="系主任办公室里还飘着咖啡味。麦克塔维什教授抬起头：「还有什么要问的？」", show={"line": "uni"})
o["acts"] = [
    act("letter", "细读亨利的信", out={"clue": "letter", "text": "信纸角落有一块发霉似的污渍，凑近闻，是一股淡淡的、病态的甜味。"}, once="team",
        note="心理学检定可以读出写信人的状态（下一个行动）。"),
    act("letter-psy", "琢磨信里的语气", check=chk("心理学"), once="me", **{"if": {"clue": "letter"}, "why": "先读一读那封信"},
        pass_={"clue": "letter-psy"}, fail={"text": "你读了好几遍，只觉得这是一封再普通不过的道歉信。"}),
    act("sketch", "看学生画的简图、听他们的口述", out={"clue": "sketch", "reveal": ["town", "jarvey", "carmody-corn", "camp", "dig"], "text": "麦克塔维什把阿格尼丝和克拉伦斯画的简图摊在桌上，一处一处指给你们看。"}, once="team"),
]
o["npcs"] = ["mctavish"]

o = loc("mu-library", "密大图书馆", "arkham", "阿卡姆", 1, 0, "奥恩图书馆的阅览室里只有翻书声。新英格兰殖民史的书架在二楼最里面，积着灰。", show={"line": "uni"})
o["acts"] = [
    act("kade", "查「凯德栖所」的史料", check=chk("图书馆使用"), once="team", cost=1,
        pass_={"clue": "kade", "text": "在一本残破的十七世纪手抄本里，你找到了伊齐基尔·凯德的忏悔录。"},
        fail={"text": "一下午翻了几十本书，没找到什么有用的。"}, pushText="再多花些时间，一本一本翻。"),
]

o = loc("mu-walt", "沃尔特·格里格家", "arkham", "阿卡姆", 2, 0,
    "阿卡姆郊区，一栋荒废的高窄木屋。敲了很久的门，一个瘦骨嶙峋、皮肤蜡黄的年轻人才把门拉开一条缝。看了麦克塔维什的介绍信，他犹豫着让你们进了屋。",
    show={"line": "uni"}, known=False)
o["acts"] = [
    act("walt-look", "打量这间屋子", check=chk("智力"), once="team", pass_={"clue": "walt-house"}, fail={"text": "屋里乱糟糟的，到处是书，你没看出什么门道。"}),
    act("walt-up", "趁他不注意，上二楼看看", once="team", **{"if": {"flag": "沃尔特端茶上楼"}, "why": "还没有理由上楼"},
        check=chk("潜行"), pass_={"clue": "walt-room", "san": SAN(0, "1d2"), "text": "你轻手轻脚地上了楼。"},
        fail={"text": "楼梯吱呀一响，沃尔特猛地回过头盯着你，脸色白得吓人：「别上去！她在睡觉！」", "flag": "沃尔特起了疑心"}),
]
o["npcs"] = ["walt"]

# —— 波士顿（私酒线） ——
o = loc("bos-wh", "波士顿码头仓库", "boston", "波士顿", 0, 0, say("s1-boot"),
    back="仓库里还是那股血腥味。麦克布莱德靠在桌边，等着你们出发。", show={"line": "boot"})
o["acts"] = [
    act("sample", "看看麦克布莱德给的样品", out={"clue": "sample"}, once="team"),
    act("taste", "尝一口样品", once="me", out={"gift": "困难", "pflag": DRANK, "gain": DRANK, "text": "你接过酒瓶尝了一口……那股熟果甜香顺着喉咙散开，一丝莫名的暖意和自信悄悄浮了上来。"}),
    act("office", "看看那间溅满血的办公室", check=chk("侦查"), once="team",
        pass_={"clue": "driver", "text": "椅子上剪断的绳子还在。抽屉里压着司机的送货单和几张记着日期的纸条。"},
        fail={"text": "地上、椅子上全是血，别的什么也看不出来。"}),
    act("cellar", "溜进储酒密室，顺一瓶上等货", once="me", **{"if": {"role": [CORRIGAN]}, "hide": True},
        out={"gain": "一瓶卡莫迪威士忌", "text": "你熟门熟路地摸进储酒密室——最里面一排，摆的全是卡莫迪家的货。你顺了一瓶揣进怀里。"}),
    act("drink-bottle", "喝一口怀里那瓶卡莫迪威士忌", once="me", **{"if": {"item": "一瓶卡莫迪威士忌"}, "hide": True},
        out={"gift": "困难", "pflag": DRANK, "gain": DRANK, "text": "你拧开瓶盖灌了一口。甜。甜得发腻，像熟透了的果子。"}),
]
o["npcs"] = ["declan"]

# —— 山谷 ——
o = loc("road", "山谷入口 · 赫克托的棚屋", "valley", "黑水溪", 30, 92,
    "从阿卡姆或波士顿出发，在密斯卡托尼克山谷崎岖泥泞的土路上颠簸了一天有余。越往深处走，村落越显原始与排外。\n\n天色已近黄昏，乌云低垂。路边一间木头、帆布和废铁皮搭成的棚屋前，一个衣衫褴褛、瘦得脱相的老头正挥手拦下你们的车，手里拎着几条刚钓上来的鲜鱼……",
    back="南边的入镇口。赫克托的棚屋还歪在河岸边。",
    arrive={"check": chk("意志", "困难", push=False, title="困难意志检定", prompt="汽车翻过敦威治山口的那一刻，空气骤然沉重。"),
            "pass": {"text": "在你的知觉边缘，某种缓慢而深沉的节拍正穿透大地跳动——每四十秒一次。与其说是声音，不如说是深埋地下的心脏在跳。", "pflag": "听见了脉搏"},
            "fail": {"text": "你只觉得山谷阴冷潮湿，叫人喘不过气。"}})
o["acts"] = [act("map", "摊开周边地图对照", out={"img": "bigmap", "reveal": ["town", "jarvey", "carmody-corn", "dig", "forest", "dam", "camp"], "text": "你们把地图摊在车头上，对着远处的屋顶和林线一处处认。"}, once="team")]
o["npcs"] = ["hector"]

o = loc("town", "黑水溪镇广场", "valley", "黑水溪", 40, 70, say("s3-town"),
    back="泥泞的小广场。野狗和衣衫破烂的孩子还在雨里乱跑。")
o["acts"] = [
    act("jar", "凑过去看孩子们的泥水罐", once="team", check=chk("侦查"), pass_={"clue": "jar"},
        fail={"text": "两个孩子把罐子往怀里一抱，警惕地瞪着你。"}),
    act("jar-touch", "伸手进罐子里捞那些白点", once="me", **{"if": {"clue": "jar"}, "why": "先看清罐子里是什么"},
        out={"gift": "常规", "text": "白色的小点碰到皮肤，一下子钻了进去。一阵灼痛，接着是奇异的麻痒。"}),
    act("kids", "跟孩子们打听镇上的事", once="me", check=chk(["话术", "魅惑", "恐吓", "说服"], bpIf={"item": "糖果"}),
        note="当地孩子不主动开口：骗他们用话术，交朋友用魅惑，吓唬用恐吓，讲道理用说服（取最高）。给糖果多一颗奖励骰——但其他孩子会一拥而上把他打倒、抢走糖果。",
        pass_={"clue": ["kids-sheriff", "kids-sore"]}, fail={"text": "孩子们一哄而散，躲到了屋檐下面，远远地看着你。"}),
    act("church", "进那座木板教堂看看", once="team", out={"clue": "church"}),
    act("hawkins", "推开霍金斯寡妇的棚屋", once="team", out={"clue": "hawkins", "reveal": []},
        note="真相：霍金斯寡妇因为对小镇的变化表示担忧，被斯普劳尔斯顿和狂热镇民绑去山洞，献给了大地子宫。调查员要是深夜在这里借宿，会被路过的镇民发现，斯普劳尔斯顿会连夜带人来赶。"),
    act("hawkins-search", "仔细搜查霍金斯家的卧室", once="team", **{"if": {"clue": "hawkins"}, "why": "先进棚屋看看"}, check=chk("侦查"),
        pass_={"clue": "hawkins-blood", "gain": "20号霰弹枪", "text": "床底下还藏着一支生了锈的 20 号霰弹枪，你把它拖了出来。"},
        fail={"text": "屋里收拾得还算整齐，你没发现什么。"}),
]
o["npcs"] = []
o["sleep"] = [{"id": "hawkins", "label": "在霍金斯寡妇的空棚屋里过夜", "if": {"clue": "hawkins"}}]

o = loc("sprouston", "斯普劳尔斯顿的门廊", "valley", "黑水溪", 46, 62, say("s3-sprouston"),
    back="斯普劳尔斯顿还坐在门廊的摇椅上，锡杯里的酒没见少，那杆猎枪也还靠在椅边。")
o["npcs"] = ["sprouston"]

o = loc("baxter", "巴克斯特杂货店", "valley", "黑水溪", 36, 66,
    "巴克斯特杂货店里生活物资一应俱全，粮食、衣物、猎枪弹药堆得满满当当。墙角摆着几大桶当地的玉米，靠近时飘出一股熟悉的烂果味。柜台后，年迈暴躁的老板纳撒尼尔·巴克斯特不耐烦地斜睨着你们。",
    back="杂货店里还是那股烂果味。巴克斯特在柜台后面抬了抬眼皮。")
o["acts"] = [act("candy", "买一袋糖果", out={"gain": "糖果", "text": "巴克斯特从玻璃罐里抓了一把硬糖，包进油纸里扔给你。"}, once="me", cost=0)]
o["npcs"] = ["baxter"]

o = loc("jarvey", "贾维农场", "valley", "贾维农场", 84, 38, say("s4-jarvey"),
    back="贾维家刚刷白的农舍。屋里飘着烤苹果派的香味，院子里那堆火已经熄了，还冒着焦臭的烟。")
o["acts"] = [
    act("sow", "帮马尔科姆看看那头死猪", once="team", check=chk(["生物学", "医学", "博物学"]), pass_={"clue": "sow"},
        fail={"text": "猪身上长满了脓疱，烧焦的皮肉臭不可闻，你看不出是什么病。"}),
    act("sow-touch", "徒手翻动死猪身上的脓疱", once="me", **{"hide": True, "if": {"clue": "sow"}}, out={"gift": "常规", "text": "黑色的脓液沾了你一手，温热，黏腻。"}),
    act("guestroom", "翻找罗德斯夫妇住过的客房", once="team", **{"if": {"flag": "贾维家留你们住"}, "why": "得先在贾维家住下"}, check=chk("侦查"),
        pass_={"clue": "henry-letter", "text": "床头柜后面卡着一团揉皱的纸。"}, fail={"text": "客房收拾得干干净净，什么也没留下。"}, pushText="把家具一件件挪开再找一遍"),
    act("pete", "去矮棚看看老皮特", once="team", check=chk("侦查"), pass_={"clue": "pete"},
        fail={"text": "老皮特嘟嘟囔囔说着谁也听不懂的方言，一边嚼着烟草，一边朝地上吐黑色的唾沫。"},
        note="老皮特处于母神赠礼第 4 阶段。满口含糊的方言，需要贾维家帮忙翻译。"),
    act("pigs", "去猪圈看看", once="team", out={"clue": "brutus"}, note="猪圈里有 9 头母猪和 300 磅的公猪布鲁特斯；猪圈后面有一个夜里很容易掉进去的露天粪坑。"),
    act("tools", "去工具棚找件趁手的家伙", once="me", out={"gain": "镰刀", "text": "工具棚里挂着长短柄的镰刀和镐斧。你拿了一把镰刀。"}),
]
o["npcs"] = ["jarveys"]
o["sleep"] = [{"id": "jarvey-room", "label": "睡在贾维家的客房", "if": {"flag": "贾维家留你们住"}},
              {"id": "jarvey-barn", "label": "睡在谷仓的干草堆上", "if": {"flag": "贾维家留你们住"}}]

o = loc("camp", "罗德斯营地", "valley", "黑溪木森林", 34, 30, say("s4-camp"),
    back="杂草里的旧营地。烧空的卡车还歪在那里，帆布碎条在风里飘。",
    find={"check": chk("侦查", "困难", title="困难侦查检定"), "label": "在林边的杂草里找营地", "fail": "杂草长得比人还高，你们来回走了两趟，什么也没找到。",
          "hint": "道路北侧几百码的森林边缘，杂草几乎没过了人。学生们说的营地应该就在这一带，可放眼望去什么也看不出来。"},
    note="7 月 5 日，卡莫迪兄弟在这里打伤了罗德斯的腿，用扳手敲晕绑走，然后烧了卡车，免得有人逃走。这里现在没有危险。")
o["acts"] = [
    act("tents", "翻翻溅血的帐篷", once="team", out={"clue": ["chapman", "stansfield"], "text": "几本皮面书散在帐篷里。"}),
    act("truck", "看看烧毁的卡车", once="team", check=chk(["考古学", "教育"], level="常规"), pass_={"clue": "camp-tools"},
        fail={"text": "只是一堆烧焦扭曲的铁皮。"}, note="原模组：考古学，或困难教育检定，认出是挖掘工具。工坊取两者里较高的按常规判。"),
    act("age", "判断营地荒废了多久", once="team", check=chk(["生物学", "博物学"]), pass_={"clue": "camp-age"}, fail={"text": "你说不准。"}),
    act("blood", "细看帐篷里的血迹", once="team", check=chk(["医学", "侦查"]), pass_={"clue": "camp-blood", "san": SAN(0, "1")}, fail={"text": "血已经干成了黑褐色。"}),
]

o = loc("dam", "小溪与水坝", "valley", "黑溪木森林", 52, 32,
    "一条用树干和泥土筑成的水坝，把乌黑发亮的溪水引向东北。水面漂着五彩的油膜，散发着烂桃和腐肉的味道。",
    back="水坝边，乌黑的溪水还在不紧不慢地流。")
o["acts"] = [
    act("water", "盯着池水看", once="team", check=chk("侦查"), pass_={"clue": ["specks", "amorph"], "san": SAN(1, "1d4"), "fightAfter": "amorph"},
        fail={"clue": "specks"}, note="看到池底的东西要过理智检定（成功扣 1，失败扣 1～4）。它会爬上岸攻击最近的人；用棍子捅它，它会顺着棍子爬上来。"),
    act("poke", "拿根棍子捅一捅池底那东西", once="team", **{"if": {"clue": "amorph"}, "hide": True}, out={"fight": "amorph", "text": "它顺着棍子爬了上来！"}),
    act("scoop", "伸手捞水里的白点", once="me", out={"gift": "常规", "text": "白色的小点碰到皮肤的一瞬间就钻了进去。灼痛之后，是一阵奇异的麻痒。"}),
    act("drinkw", "喝一口溪水", once="me", out={"gift": "极难", "text": "水是甜的。甜得像熟透了的果子。"}),
    act("ditch", "顺着水渠往下走", once="team", out={"clue": "ditch", "reveal": ["carmody-corn"]}),
]

o = loc("forest", "黑溪木森林", "valley", "黑溪木森林", 46, 44,
    "本该鸟语花香的林子里鸦雀无声。树皮开裂，渗出黑油；枝杈像软黏的触手一样无风自摇。树梢上倒挂着一具头颅裂开的干枯鹿尸。",
    back="死寂的林子。那具鹿尸还挂在树梢上。")
o["acts"] = [
    act("look", "仔细看看这些树", once="team", check=chk(["博物学", "生物学"]), pass_={"clue": "forest"}, fail={"clue": "forest"}),
    act("tree", "走近林子深处那棵最大的树", once="team", out={"fight": "goat", "text": "树根像血管一样鼓动起来，树皮裂开的缝里有什么东西在看着你——"},
        note="莎布·尼古拉丝的黑山羊幼崽胚胎。靠近树木就会触发。"),
    act("north", "穿过林子往北走", once="team", out={"reveal": ["hills"], "text": "林子北边，地势一点点高了起来。远处是连绵的丘陵。"}),
]

o = loc("dig", "挖掘现场与干河床", "valley", "黑溪木森林", 20, 52,
    "林子西边的干河床旁，留着三条被仓促回填的深坑。河床几乎干透了，一座木桥咯吱作响，勉强能过卡车。",
    back="三条回填的深坑，和那条干河床。")
o["acts"] = [
    act("dig", "挖开回填的坑", once="team", cost=2, check=chk(["考古学", "医学"]),
        pass_={"clue": "bones", "san": SAN(0, "1d3")}, fail={"text": "挖了好几个小时，挖出一堆黑泥和碎骨头，你看不出名堂。", "san": SAN(0, "1")},
        note="凯德当年屠杀并焚烧自己的追随者和黑土部落之后的埋骨地。"),
    act("bed", "看看河床里的细流", once="team", check=chk("侦查"), pass_={"clue": "riverbed"}, fail={"text": "只有一线黑泥水。"}),
]

o = loc("carmody-corn", "卡莫迪农场 · 玉米地", "valley", "卡莫迪农场", 66, 30,
    "从镇上往农场方向走上一英里多，道路两侧突然立起一堵令人窒息的绿色高墙。",
    back="十二英尺高的玉米地。那些小眼睛还在盯着你们。")
o["acts"] = [act("corn", "盯着玉米地里那些东西看", once="team", out={"clue": "corn"},
    note="玉米地里的一切虫鼠都是布伦丹·卡莫迪意识的延伸——任何调查员都不可能在不惊动他的情况下潜进农场。")]
o["onEnter"] = {"flag": "布伦丹知道你们来了"}

o = loc("carmody", "卡莫迪农场 · 酒厂院子", "valley", "卡莫迪农场", 72, 24,
    "沿着泥路冲出遮天的玉米地，农场庭院豁然开朗。最大的那间棚屋改成了酒厂，里面机器轰鸣。壮实阴沉的达米恩·卡莫迪正和两个抄着霰弹枪的打手在蒸馏器旁干活。说话间，北边那栋破败的农舍里传来一声低沉的闷响……",
    back="酒厂的蒸馏器还在轰鸣。打手们端着枪，盯着你们。",
    note=B("s5-cornfield", "note")["text"])
o["acts"] = [
    act("attack", "直接动手", once="team", **{"if": {"not": "和卡莫迪讲和"}, "why": "你们和达米恩谈妥了"}, out={"fight": "carmody", "flag": "和卡莫迪开战", "text": "枪声划破了农庄！"}),
    act("sneak", "趁他们不注意，溜去北边的旧农舍", once="me", **{"if": {"not": "能去旧农舍"}, "hide": True}, check=chk("潜行", "困难"),
        pass_={"move": "farmhouse", "text": "你贴着棚屋的阴影溜了过去。"},
        fail={"text": "「站住！」一个打手端着枪拦在你面前，「那边没你的事。」"}, pushText="再找机会试一次"),
    act("fire", "往酒厂里扔火", once="team", **{"if": {"flag": "和卡莫迪开战"}, "hide": True},
        out={"flag": "酒厂着火", "text": "火舌舔上了酒桶。用不了多久，整间酒厂都会炸上天——"},
        note="酒厂里有两台工业蒸馏器和十几桶高度烈酒。着火后 20面骰子投1次 轮引发大爆炸（原模组：屋内全员受 10 个 6面骰子 伤害），烧毁周边所有建筑、车辆和玉米地。工坊在下一时段结算爆炸。"),
    act("hand-over", "把斯普劳尔斯顿交给达米恩", once="team", **{"if": {"all": [{"flag": "抓到斯普劳尔斯顿"}, {"clue": "damien-deal"}]}, "hide": True},
        out={"flag": ["和卡莫迪讲和", "能去旧农舍"], "clue": "farmhouse", "text": "达米恩看着被捆住的斯普劳尔斯顿，咧嘴笑了。「说话算话。」他朝北边那栋旧农舍扬了扬下巴，「你们要找的人，在地窖里。」"}),
]
o["npcs"] = ["damien"]

o = loc("farmhouse", "卡莫迪农场 · 旧农舍", "valley", "卡莫迪农场", 76, 16, say("s5-farmhouse"),
    back="霉菌和菌丝爬满了这栋农舍。地窖门外的铁链垂在地上。",
    go={"flag": "能去旧农舍"}, why="打手们守着，不让人靠近那栋房子")
o["acts"] = [
    act("upstairs", "上二楼，循着那股尸臭", once="team", out={"clue": "james", "san": SAN(0, "1d6")}),
    act("kitchen", "看看厨房", once="team", out={"clue": "kitchen"}),
    act("mold", "伸手摸一摸那些白霉", once="me", **{"hide": True, "if": {"clue": "kitchen"}}, out={"gift": "常规", "text": "又湿又黏。凉意顺着指尖往上爬。"}),
    act("ask-door", "隔着地窖门问话", once="team", **{"if": {"not": "救出罗德斯"}, "hide": True}, out={"clue": "plea"}),
    act("cellar", "砸开地窖的挂锁", once="team", **{"if": {"not": "救出罗德斯"}, "hide": True}, check=chk(["力量", "锁匠"]),
        pass_={"flag": "救出罗德斯", "flagTime": "罗德斯获救", "clue": "notes", "gain": "罗德斯的野外笔记", "reveal": ["falls"],
               "text": "提灯照亮了长满肥硕白蛆状增生物的地窖墙面。尽头的木架上锁着衣衫褴褛、皮肤开裂渗出黑脓的罗德斯教授——他一战失去的那条腿，假肢就丢在瓦砾堆旁，可断掉的腿竟然重新长了出来！",
               "sanAll": {"roles": CLOSE_HENRY, "ok": "1", "bad": "1d8", "else": SAN("1", "1d6")}},
        fail={"text": "锁锈死了，铁链纹丝不动。"}, pushText="找根铁棍硬撬"),
]
o["npcs"] = ["henry"]

o = loc("hills", "北边的丘陵", "valley", "斯凯欧克丘陵", 50, 12,
    "斯凯欧克丘陵连绵起伏。越往北走，草木长得越怪：野草与人等高、粗如手臂，花朵大得像井盖。", known=False,
    back="北边的丘陵。")
o["acts"] = [act("trace", "沿着黑水溪往上游找", once="team", check=chk(["追踪", "领航", "侦查"]),
    pass_={"reveal": ["falls"], "text": "你们顺着黑亮的溪水一路往上走，水声越来越响——前面是一道瀑布。"},
    fail={"text": "溪水钻进了乱石堆里，你们跟丢了。"}, pushText="多花些时间，一段一段地找")]

o = loc("falls", "瀑布崖下", "valley", "斯凯欧克丘陵", 54, 4, say("s6-climb"),
    back="二十英尺高的崖壁，溪水从洞口倾泻而下。", known=False, bound={"pflag": "被绑着", "act": "struggle", "why": "你还被绑着"},
    arrive={"san": SAN(0, "1d4"), "text": "目睹这片畸变的植物——"},
    note=B("s6-climb", "note")["text"])
o["acts"] = [
    act("crate", "在瓦砾里翻那只木条箱", once="team", check=chk("侦查"), pass_={"gain": "受潮的炸药", "text": "箱子里是五支炸药，被溪水淋得湿透，引信受了潮。"},
        fail={"text": "瓦砾太多，箱子卡得死死的，一时没拖出来。"}, pushText="把石头一块块搬开"),
    act("dry", "生火，小心烘干炸药的引信", once="me", cost=2, **{"if": {"item": "受潮的炸药"}, "hide": True},
        out={"lose": "受潮的炸药", "gain": "烘干的炸药", "text": "你守着火堆，一支一支地把引信烘干。"}),
    act("climb", "抓着湿滑的苔藓爬上洞口", once="me", check=chk("攀爬", push=False),
        pass_={"move": "cave", "gift": "auto", "text": "你翻进了洞口。冰冷黏腻的溪水把你浇透了，擦破的皮肤底下，仿佛有什么东西在轻轻搏动……"},
        fail={"move": "cave", "gift": "auto", "d": {"hp": "-1d6"}, "text": "你脚下一滑摔了下去，又咬牙重新爬上来。溪水把你浇了个透。"}),
    act("ladder", "搭人梯、拴绳子慢慢上去", once="me", cost=2,
        out={"move": "cave", "gift": "auto", "text": "你们互相拽着绳子和岩石往上翻，花了不少工夫。冰冷黏腻的溪水浸透了全身。"}),
    act("struggle", "挣开松松垮垮的绳子", once="me", **{"if": {"pflag": "被绑着"}, "hide": True}, check=chk(["力量", "敏捷"]),
        pass_={"unpflag": "被绑着", "text": "镇民们发着狂，绳子绑得很松。你挣开了。"}, fail={"text": "绳子勒进了手腕。"}),
]

o = loc("cave", "山洞通道", "valley", "斯凯欧克丘陵", 56, 0,
    "洞穴通道狭窄曲折，岩壁上树胶般的分泌物散发着淡紫色的磷光，混着腐肉和熟透果实的腻人甜香。越往深处走，洞壁上竟贴着无数仍在搏动的内脏。再往前，岩壁上睁开一只只眼睛和嘴唇，用女人的声音哭泣、恳求——",
    back="紫光幽幽的通道。墙上的嘴还在哭。", known=False, go={"flag": "进过山洞"}, why="得先从瀑布那里爬上去")
o["onEnter"] = {"flag": "进过山洞"}
o["acts"] = [
    act("voices", "停下来听那些声音", once="me", out={"textBy": [
        {"if": {"role": ABBY + CLOSE_HENRY}, "text": "你听出来了——那是阿比盖尔的声音。她在叫你的名字。"},
        {"text": "那是你母亲的声音。她在黑暗里温柔地呼唤你，说她一直在等你回家。"}]}),
    act("deeper", "继续往深处走", once="me", out={"move": "womb"}),
]

o = loc("womb", "大地子宫", "valley", "斯凯欧克丘陵", 58, -4, say("s6-womb"),
    back="洞窟中央，那团百英尺的血肉还在搏动。", known=False, go={"flag": "见过子宫"}, why="得先穿过山洞通道",
    arrive={"san": SAN("1d6", "1d20")}, note=B("s6-womb", "note")["text"] + "\n\n" + B("s6-womb", "truth")["text"])
o["onEnter"] = {"flag": "见过子宫", "clue": "womb"}
o["acts"] = [
    act("bomb", "把烘干的炸药塞进肉团中央，点燃引信", once="team", **{"if": {"item": "烘干的炸药"}, "hide": True},
        out={"lose": "烘干的炸药", "flag": "炸毁子宫", "chase": "escape", "text": "引信嘶嘶地烧了起来！"}),
    act("bomb-wet", "把受潮的炸药塞进去，赌一把引信", once="team", **{"if": {"item": "受潮的炸药"}, "hide": True}, check=chk("幸运", push=False, stat="luck", title="幸运检定 · 引信"),
        pass_={"lose": "受潮的炸药", "flag": "炸毁子宫", "chase": "escape", "text": "受潮的引信嗤嗤冒了几下烟——着了！"},
        fail={"text": "引信冒了一缕青烟，灭了。肉团上那些眼睛齐刷刷地转向了你。"}),
    act("cave-in", "退出去，在洞口把山炸塌", once="team", **{"if": {"any": [{"item": "烘干的炸药"}, {"item": "受潮的炸药"}]}, "hide": True},
        out={"lose": ["烘干的炸药", "受潮的炸药"], "flag": "只炸塌了洞口", "moveAll": "falls", "text": "你们退到洞外，点燃了炸药。一声闷响，碎石把洞口埋得严严实实。"}),
    act("embrace", "放下武器，走向「母亲」", once="me",
        out={"set": {"gift": 7}, "flag": "有人走入了母亲的怀抱", "pflag": "走入了母亲的怀抱", "out": True,
             "text": "触须温柔地缠住你的四肢，再没有伤痛和恐惧。温热的羊水一点点渗进你的毛孔……你终于回到了母亲身边。"}),
    act("fightw", "举枪朝它开火", once="team", out={"fight": "womb"}),
    act("run", "转身逃出山洞", once="me", out={"move": "falls", "flagIfNot": {"子宫原封不动": ["炸毁子宫", "只炸塌了洞口"]}, "text": "你转身就跑。身后那团血肉没有追来，只是一声声地哭着，叫着你的名字。"}),
]
o["npcs"] = ["abigail"]

# ---------------- NPC：按话题问 ----------------
N = {}
def npc(id, name, tag, desc, topics, note="", when=None):
    N[id] = {"name": name, "tag": tag, "desc": desc, "topics": topics, **({"note": note} if note else {}), **({"when": when} if when else {})}
def tp(id, label, **k): k.setdefault("cost", 0); return {"id": id, "label": label, **k}

npc("mctavish", "欧内斯特·麦克塔维什", "考古系主任", "穿着一套时髦定制西装、系着花哨领带，端着咖啡，焦虑不安。", [
    tp("henry", "罗德斯夫妇去黑水溪做什么", once="team", out={"text": "「找『凯德栖所』的遗址——十七世纪一群贵格会教徒在山谷里建的定居点。亨利为这个准备了好几年。」"}),
    tp("abby", "为什么担心阿比盖尔", once="team", out={"text": "「以往都是阿比盖尔写信。可最后这封是亨利亲笔，返校的学生也说最后是亨利一个人送他们上的车，阿比盖尔根本没露面……我怕她是病了。亨利拖着那条假腿，照顾不了她。」"}),
    tp("students", "跟去的学生现在怎么样", once="team", out={"text": "「阿格尼丝和克拉伦斯都回来上课了。还有一个，沃尔特·格里格……他回来以后就休了学，整天关在家里。」他写下了一个地址。", "reveal": ["mu-walt"]}),
    tp("go", "我们现在就动身", once="team", out={"text": "「拜托各位了。车票和路费系里出。」"}),
])
npc("walt", "沃尔特·格里格", "休学的研究生", "瘦骨嶙峋、皮肤蜡黄、黑眼圈深重、手指抽搐，每分钟都下意识往楼梯上张望好几次。", [
    tp("calm", "让他平静下来，问黑水溪发生了什么", once="team", check=chk("心理学"), pass_={"clue": ["walt", "walt-carmody"]},
        fail={"clue": "walt", "text": "他越说越乱，最后只是反复念叨着：「别去那儿……别去……」"}),
    tp("mother", "问起他的母亲", once="team", **{"if": {"flag": "沃尔特端茶上楼"}, "why": "他还没提起过母亲"},
        out={"text": "沃尔特笑了笑，像没听见你的问题：「她身体不好，不爱见人。」他又往楼梯上看了一眼。"}),
], note="真相：沃尔特的母亲在他小时候就去世了。他和大地子宫产生过强烈的心灵感应，脑子里给自己造出了一个需要照顾的病母。心理学帮他冷静后，他会想起赶人的农夫姓卡莫迪。")
npc("declan", "德克兰·麦克布莱德", "黑帮老大 · 37岁", "正悠闲地给自己包扎拳头。", [
    tp("driver", "那个司机交代了什么", once="team", out={"clue": "driver"}),
    tp("job", "具体要我们做什么", once="team", out={"text": "「告诉那对乡巴佬兄弟，以后老板换人了，让他们替我供货。」他把一沓钞票拍在桌上，「一万，预付。没有我的允许，不准空手回来。别把那对兄弟弄死——除非你们搞清楚了他们是怎么酿出这种酒的。」"}),
    tp("burn", "万一谈不拢，能不能直接把酒厂接管了", once="team", check=chk(["说服", "话术"]),
        pass_={"text": "麦克布莱德眯起眼想了很久：「……要是能把酿法弄到手，那对兄弟死活我不在乎。」"},
        fail={"text": "「我要的是酒，不是一堆烧焦的木头。」麦克布莱德的语气冷了下来，「照我说的办。」"},
        note="《带团心得》：麦克布莱德本质要的是酿酒秘方或稳定的货源，有钱赚才最重要。玩家试探「谈不拢能不能炸了」，别让他太快点头。"),
], note=B("s1-boot", "note")["text"])
npc("hector", "赫克托·温尼", "醉鬼猎户", "消瘦老态、破衣烂衫，靠打猎捕鱼换私酒，常醉倒在街头。", [
    tp("fish", "买他的鱼，听他聊聊本地的事", once="team", out={"text": "赫克托接过钱，眼睛一亮，立刻打听起外面的新闻，然后絮絮叨叨讲起镇上的事：杂货店的巴克斯特、东边体面的贾维家、北边那两个凶巴巴的卡莫迪小子……", "reveal": ["town", "baxter", "jarvey"]}),
    tp("whisky", "请他喝一口卡莫迪家的酒", once="team", out={"clue": "hector-whisky"}),
    tp("sheriff", "问他那个「警长」", once="team", out={"clue": "hector-preach", "reveal": ["sprouston"]}),
    tp("hawkins", "镇上最近有什么怪事", once="team", out={"clue": "hector-hawkins"}),
    tp("lulu", "（露露）爸爸……", once="me", **{"if": {"role": [LULU]}, "hide": True},
        out={"text": "赫克托愣愣地看着你，过了好一会儿，眼泪涌了出来：「露易丝？……是你吗，露易丝？」他抓住你的手不放，一会儿问你在城里过得好不好，一会儿又求你给他点钱，或者干脆带他离开黑水溪。"}),
], note=B("s2-road", "note", 2)["text"])
npc("sprouston", "迪克·斯普劳尔斯顿", "「警长」 · 63岁", "身材高瘦，五官冷峻，灰发梳成背头，深色的眼睛在阴影里打量着你们。", [
    tp("drink", "接过他递来的酒喝下", once="me", out={"gift": "困难", "pflag": DRANK, "gain": DRANK, "clue": "offer-s", "text": "酒液入喉，带着一丝奇异的熟果甜香。斯普劳尔斯顿的眼神变得意味深长，像在透过那杯酒感应你身体里的什么东西。然后他满意地点了点头。"}),
    tp("carmody", "打听卡莫迪兄弟和那两家农场", once="team", out={"clue": "s-carmody", "flag": "斯普劳尔斯顿知道你们要找卡莫迪", "reveal": ["carmody-corn"],
        "host": "斯普劳尔斯顿记下了你们要去找卡莫迪：去卡莫迪农场的路上，他会带 6 个镇民埋伏。"}),
    tp("cave", "问他山里那个洞", once="team", out={"flag": "向斯普劳尔斯顿提过山洞", "text": "斯普劳尔斯顿的脸一下子沉了下来。他放下锡杯，很久没说话，然后笑了笑：「山里没什么好看的，外乡人。」",
        "host": "他认定你们威胁了母神：会用锤子砸坏你们的汽车引擎，并带追随者在洞口外见人就开枪。"}),
    tp("mother", "装作对他讲的「母亲」很感兴趣", once="me", outBy=[
        {"if": {"pflag": DRANK}, "clue": "offer-s", "text": "他盯着你看了很久，像在闻你身上的味道，然后笑了：「你身上有母亲的味道。」他压低声音讲起山里的母亲怎样治愈一切，又怎样容不下卡莫迪家那两个亵渎者。"},
        {"flag": "被斯普劳尔斯顿拆穿", "text": "他冷笑一声：「你身上没有母亲的味道，别在我面前装。」之后他再没给过你好脸色。"}]),
    tp("read", "（心理学）看看他到底想要什么", once="me", cost=1, check=chk("心理学"), pass_={"clue": "s-read"}, fail={"text": "他的眼睛深得看不见底。"}),
    tp("ally", "答应替他收拾卡莫迪兄弟", once="team", **{"if": {"clue": "offer-s"}, "why": "他还没开口提这件事"},
        out={"flag": "答应了斯普劳尔斯顿", "text": "斯普劳尔斯顿慢慢点了点头：「我就知道你们是明白人。」他告诉你们，农场里一共有三个打手，第三个总在农舍旁边的木棚里睡觉。"}),
    tp("seize", "趁他不备，把他捆起来", once="team", **{"if": {"clue": "damien-deal"}, "hide": True}, check=chk(["格斗（斗殴）", "潜行"], level="困难"),
        pass_={"flag": "抓到斯普劳尔斯顿", "text": "你们一拥而上，把老家伙按倒在门廊上，捆了个结实。他没挣扎，只是一直在笑。"},
        fail={"text": "斯普劳尔斯顿一把抄起了猎枪——", "fight": "sprouston"}),
], note=B("s3-sprouston", "note")["text"])
npc("baxter", "纳撒尼尔·巴克斯特", "杂货店老板", "年迈暴躁，不耐烦地斜睨着你们。", [
    tp("chat", "跟巴克斯特搭话", once="team", **{"if": {"not": "巴克斯特肯说话"}, "hide": True}, check=chk(["外貌", "信用评级"], push=False),
        pass_={"flag": "巴克斯特肯说话", "text": "巴克斯特哼了一声，脸色倒是缓和了些：「问吧。」"},
        fail={"text": "「买东西就买，不买就滚。」巴克斯特连头都没抬。"},
        note="原模组：掷 1～100 对比调查员的外貌或信用评级（取高的），不超过则态度积极，否则极其暴躁敷衍。失败了可以用说服再试。"),
    tp("persuade", "好言好语再求他一次", once="team", **{"if": {"all": [{"not": "巴克斯特肯说话"}, {"flag": "问过巴克斯特"}]}, "hide": True}, check=chk("说服"),
        pass_={"flag": "巴克斯特肯说话", "text": "巴克斯特叹了口气：「行行行，问吧。」"}, fail={"text": "巴克斯特把抹布往柜台上一摔。"}),
    tp("dyn", "罗德斯在店里买过什么", once="team", **{"if": {"flag": "巴克斯特肯说话"}, "why": "他不肯搭理你们"}, out={"clue": "baxter-dyn", "reveal": ["hills"]}),
    tp("gone", "罗德斯后来去哪儿了", once="team", **{"if": {"flag": "巴克斯特肯说话"}, "why": "他不肯搭理你们"}, out={"clue": "baxter-gone"}),
    tp("stay", "镇上哪儿能住", once="team", out={"text": "「这破镇哪来的酒店？」巴克斯特嘲笑道，「往东走，贾维家。那家人还算正派。」", "reveal": ["jarvey"]}),
    tp("legend", "这山谷以前有过什么传说", once="team", **{"if": {"all": [{"flag": "巴克斯特肯说话"}, {"notclue": "kade"}]}, "hide": True}, check=chk("说服"),
        pass_={"clue": "kade", "text": "巴克斯特讲起了凯德栖所的血腥往事。"}, fail={"text": "「老掉牙的故事，谁记得。」"}),
], note=B("s3-baxter", "note")["text"])
npc("jarveys", "马尔科姆与伊迪丝·贾维", "农场主夫妇", "经营这座农场四十年了。儿子西奥多和三个长工也住在这里。", [
    tp("stay", "请他们留宿", once="team", out={"flag": "贾维家留你们住", "text": "「当然，当然。」伊迪丝把你们让进屋，「之前大学里的教授也在这儿住过。客房还空着，人多的话谷仓里也能睡。」"}),
    tp("odd", "农场最近有什么怪事", once="team", out={"clue": "jarvey-farm"}),
    tp("james", "问起邻居卡莫迪家", once="team", out={"clue": ["jarvey-james", "jarvey-brendan"], "reveal": ["carmody-corn"]}),
    tp("young", "（侦查）留意他们身上的变化", once="team", cost=1, check=chk(["侦查", "心理学"]), pass_={"clue": "jarvey-young"}, fail={"text": "他们看上去只是一对硬朗的老夫妇。"}),
    tp("expedition", "问起罗德斯夫妇借宿的事", once="team", out={"text": "「六月初他们在这儿住了几天，后来下雨就搬去林子边扎营了。」伊迪丝说，「罗德斯太太人很好……后来就再没见过她。」"}),
], note=B("s4-jarvey", "note")["text"])
npc("damien", "达米恩·卡莫迪", "私酒贩 · 34岁", "拳击手出身，壮实阴沉，手里擦着一把十二号霰弹枪。", [
    tp("talk", "跟达米恩谈条件", once="team", **{"if": {"not": "和卡莫迪开战"}, "hide": True}, check=chk(["说服", "话术", "魅惑"], base=10),
        pass_={"clue": "damien-deal", "text": "达米恩上下打量了你一番，终于松了口。"},
        fail={"flag": "和达米恩谈崩了", "text": "达米恩把霰弹枪往桌上一拍：「你们是惠兰派来的吧？」他身后的打手抬起了枪口。"},
        note="《带团心得》：学院线也能谈；私酒线别给钱就完事——不管哪条线，达米恩的核心条件都是「把斯普劳尔斯顿抓来，一切好谈」。尽量把交易地点约在农场，方便引出地窖里的罗德斯。"),
    tp("money", "把麦克布莱德的一万美金拍在桌上", once="team", **{"if": {"all": [{"line": "boot"}, {"not": "和卡莫迪开战"}]}, "hide": True},
        out={"text": "达米恩瞟了一眼那沓钞票，没动：「我的酒供不应求。钱？谁都有钱。」他把钞票推了回来，「想要货，先帮我办件事。」", "clue": "damien-deal"}),
    tp("henry", "问他罗德斯教授在哪", once="team", **{"if": {"not": "和卡莫迪开战"}, "hide": True}, out={"text": "达米恩的眼神闪了一下：「什么教授？没听说过。」"}),
    tp("hirelings", "劝那几个打手别替他卖命", once="team", **{"if": {"not": "打手跑了"}, "hide": True}, check=chk(["说服", "恐吓"], level="困难"),
        pass_={"flag": "打手跑了", "text": "打手们互相看了一眼——他们也怕那个浑身爬满虫子的布伦丹。没过多久，三个人收拾东西开车跑了。"},
        fail={"text": "打手们冷笑着，把枪口对准了你。"}),
    tp("read", "（心理学）看他在怕什么", once="me", cost=1, check=chk("心理学"), pass_={"text": "达米恩很多疑，怀疑你们是惠兰或者仇家派来杀他的。而且他在怕——每次北边的旧农舍里传来动静，他的眼角都会抽一下。"}, fail={"text": "他脸上什么也看不出来。"}),
], note=B("s5-carmody", "note")["text"])
npc("henry", "亨利·罗德斯", "失踪的考古学家", "皮肤开裂渗出黑脓，说话含糊不清，像嘴里塞满了东西。", [
    tp("abby", "阿比盖尔在哪儿", once="team", out={"text": "「母亲……母亲在山里……」他抓住你的袖子，「被卡莫迪关着……带我上去……」"}),
    tp("cave", "那个洞在哪儿", once="team", out={"reveal": ["falls"], "text": "罗德斯哆嗦着翻开笔记，指着里面的一张地图：「瀑布……瀑布后面……」"}),
    tp("what", "这几个月发生了什么", once="team", out={"text": "罗德斯说一会儿清醒，一会儿糊涂。一被问到要紧的地方，他就开始胡言乱语，呼唤「母亲」。"}),
    tp("read", "（心理学）看他到底想要什么", once="me", cost=1, check=chk("心理学"), pass_={"clue": "henry-psy"}, fail={"text": "他的眼神浑浊，你读不出什么。"}),
], when={"flag": "救出罗德斯"}, note=B("s5-farmhouse", "note")["text"])
npc("abigail", "阿比盖尔", "大地子宫", "无数张长着阿比盖尔面容的嘴和眼睛。", [
    tp("talk", "叫她的名字", once="team", out={"clue": "abby", "text": "一张嘴停止了尖笑，转向你，用阿比盖尔的声音轻轻说：「求求你……杀了我。」另一张嘴却在笑，温柔地说：「过来，孩子，到母亲这里来。」"}),
])

# ---------------- 事件 ----------------
E = {}
def ev(id, **k): E[id] = k
ev("walt-tray", at="mu-walt", when={"acted": "mu-walt"}, once=True, title="茶盘",
   text="交谈到一半，沃尔特道了声歉，说要给楼上生病的母亲送茶。他端着一托盘茶具上了楼。过了一会儿，他下来了——托盘上换成了一盘没动过的、冰凉的炖肉、沙拉和柠檬水。你们问起，他只是含糊地笑笑，岔开了话题。",
   out={"flag": "沃尔特端茶上楼"})
ev("baxter-feud", at="baxter", when={"per": [1, 2, 3]}, once=True, title="两派当众冲突",
   text="屋外传来卡车引擎声。达米恩·卡莫迪搬着酒箱走进店里，正撞上门外的斯普劳尔斯顿，两人当即压低声音狠狠吵了起来。达米恩把酒箱往柜台上一放，瞪了你们一眼，开车走了。",
   out={"clue": "feud"}, note="《带团心得》：刻意把两派水火不容摆在明面上，让调查员嗅到可以借力打力的博弈空间。不论帮哪边，获胜的一方都随时乐意背刺调查员。")
ev("sprouston-smell", at="sprouston", when={"anyHere": {"pflag": DRANK}}, once=True, title="他闻出来了",
   text="斯普劳尔斯顿的目光在你们身上一个一个扫过，最后停在喝过卡莫迪酒的人身上，停了很久。他笑了。")
ev("ambush-road", at="carmody-corn", when={"flag": "斯普劳尔斯顿知道你们要找卡莫迪"}, once=True, title="路上的埋伏",
   text="去卡莫迪农场的土路上，两辆旧卡车横在路中间。斯普劳尔斯顿带着六个端着枪的镇民从车后站了出来：「以私酿酒的罪名，你们被捕了。」",
   out={"fight": "townsfolk"}, note="只要玩家去收拾卡莫迪，斯普劳尔斯顿就会集结 6 名持枪镇民在公路埋伏活捉，绑赴山洞献祭。镇民发着狂、精神不集中，绳子绑得很松，可以逃脱。")
ev("car-smashed", at="falls", when={"flag": "向斯普劳尔斯顿提过山洞"}, once=True, title="洞外的伏击",
   text="车停在林边时，你们发现引擎盖被撬开了，引擎被锤子砸得稀烂。洞口外的树林里，传来一声拉枪栓的轻响——",
   out={"flag": "车被砸了", "fight": "cultists"})
ev("farm-night", at="carmody", when={"per": [4]}, once=True, title="夜里的玉米地",
   text="夜里的农场一片死寂。你们刚走近那几间棚屋，玉米地里就刮起了风——成千上万只甲虫、毒蛇和老鼠像黑色的潮水一样漫过院子。一个浑身长满脓疱和白色根须、一只手是爪子、一只手是羊蹄的庞然怪物咆哮着冲出了田野！",
   out={"fight": "brendan"}, note="《带团心得》：夜访时不要在潜入途中设过多障碍，等调查员靠近农场建筑之后再开始计算回合——布伦丹 1～6 轮后带着虫潮赶到。")
ev("henry-runs", when={"all": [{"flag": "救出罗德斯"}, {"not": "见过子宫"}, {"since": ["罗德斯获救", 2]}]}, once=True, title="罗德斯不见了", to="all",
   text="一转眼，罗德斯不见了。地上留着一串歪歪扭扭的脚印，一路往北，朝着山里去了。", out={"flag": "罗德斯跑了"},
   note="《带团心得》：调查员不上当、不带他去洞穴，他会伺机逃跑，甚至半路跳车奔向山洞。")
ev("distillery", when={"flag": "酒厂着火"}, once=True, title="酒厂爆炸", to="all", delay=1,
   text="北边传来一声震耳欲聋的巨响。卡莫迪农场的方向腾起一团火球，烧红了半边天——酒厂、棚屋、车，还有那一大片玉米地，全烧了起来。",
   out={"flag": "酒厂炸了", "hurtAt": {"loc": ["carmody", "carmody-corn", "farmhouse"], "d": {"hp": "-4d10"}}},
   note="原模组：屋内全员受 10 个 6面骰子 伤害；《带团心得》可参考按 4 个 10面骰子 结算。工坊按后者扣还留在农场的人。")
# 夜里：睡在哪儿
ev("brutus", night="jarvey", once=True, title="凌晨三点", text=say("s4-night"),
   textBy=[{"if": {"flag": "沃尔特端茶上楼"}, "text": "在一片尖嚎声里，你忽然想起了沃尔特——想起他端着那盘冰凉的炖肉从楼上走下来时的眼神。他楼上那位「生病的母亲」，和此刻在山谷深处哭泣的，是同一个声音。"}],
   barn={"san": SAN(0, "1"), "text": "睡在谷仓的人点亮提灯，汗毛一下子竖了起来——几十只老鼠围成一道严丝合缝的半圆，死死盯着你们。"},
   out={"fight": "brutus"}, note=B("s4-night", "note")["text"])
ev("dream", night="*", repeat=True, title="梦", who={"any": [{"gift": 1}, {"role": ABBY}]},
   text="你梦见了母亲。她把你紧紧抱在怀里，越抱越紧，紧得你喘不过气。你想挣开，她却在你耳边温柔地说：「别走，孩子。回家来。」",
   note="《带团心得》：背景里着重写了「母亲」或重要之人是阿比盖尔的调查员，以及山谷共鸣不为 0 的人，在黑水溪的每一晚都会梦见母亲。")
ev("dream3", night="*", repeat=True, title="被吞下去的梦", who={"gift": 3}, after="brutus",
   text="你梦见自己被一个巨大的、没有形状的东西整个吞了下去。")
ev("hawkins-night", night="town", spot="hawkins", once=True, title="夜里来人", text="半夜，门外亮起了提灯。斯普劳尔斯顿带着几个镇民站在门口：「这房子不是给外乡人住的。滚出去。」你们被连夜赶到了广场上。",
   out={"moveAll": "town"})
# 主持人手里的「推进节奏」（原模组 p.8，玩家一时没头绪时用）
ev("k-gift", manual=True, title="某人的母神赠礼当场显现", text="你突然觉得浑身发烫。低头一看，手背上冒出了一颗渗着黑脓的疖子。", note="对一名山谷共鸣 ≥1 的调查员发")
ev("k-carmody", manual=True, title="卡莫迪兄弟闻讯找上门", text="一辆卡车轰鸣着停在你们面前。达米恩·卡莫迪跳下车，身后跟着两个端着霰弹枪的打手：「听说有外乡人在打听我们家的事？」", out={"reveal": ["carmody-corn", "carmody"]})
ev("k-henry", manual=True, title="亨利·罗德斯逃出地窖求救", text="一个皮肤开裂、渗着黑脓的人跌跌撞撞地扑到你们面前，嘴里含混地喊着：「救救……阿比盖尔……卡莫迪……」",
   out={"flag": ["救出罗德斯", "能去旧农舍"], "flagTime": "罗德斯获救", "clue": "plea", "reveal": ["carmody", "farmhouse"]})
ev("k-townsman", manual=True, title="受惊的镇民悄悄吐露秘密", text="一个镇民趁四下无人凑过来，压低声音说：「霍金斯寡妇……是被斯普劳尔斯顿带走的。带到山里去了。」", out={"reveal": ["hills"]})
ev("k-car", manual=True, title="汽车被破坏", text="你们回到车边，发现轮胎被人扎破了，油箱盖开着。", out={"flag": "车被砸了"})

# ---------------- 战斗 ----------------
F = {}
TOWN = lambda n, gun: {"name": f"镇民{n}", "hp": 12, "dex": 50, "str": 55, "dodge": 25, "atk": [gun]}
# 霰弹枪：原模组 4D6/2D6/1D6（近/中/远），埋伏和院子里按中距离
SHOT = {"name": "12 号霰弹枪", "skill": 30, "dmg": "2d6", "gun": True}; PIST = {"name": ".38 手枪", "skill": 60, "dmg": "1d10", "gun": True}
SPROUSTON = {"name": "斯普劳尔斯顿", "hp": 12, "dex": 60, "str": 55, "dodge": 45, "atk": [{"name": ".303 步枪", "skill": 60, "dmg": "2d6+4", "gun": True}]}
F["brutus"] = {"title": "疯猪布鲁特斯", "flee": "jarvey",
    "foes": [{"name": "布鲁特斯", "hp": 15, "dex": 50, "str": 95, "armor": 1, "dodge": 30, "atk": [{"name": "冲撞、獠牙", "skill": 60, "dmg": "1d3+1d6"}]}],
    "timer": [{"round": 1, "ifAlive": "布鲁特斯", "flag": "马尔科姆死了", "text": "来不及了——布鲁特斯把老马尔科姆撞翻在地，獠牙刺穿了他的胸膛！", "san": SAN(0, "1d3")}],
    "win": {"flagIfNot": {"救下马尔科姆": ["马尔科姆死了"]}, "text": "布鲁特斯轰然倒地。五分钟后，一切骤然平息，农场陷入死一般的寂静。"},
    "note": "只有一轮时间出手：第 1 轮结束时布鲁特斯还活着，马尔科姆就死了。杀掉马尔科姆后它会攻击最近的人。"}
F["amorph"] = {"title": "不定形之物", "flee": "forest", "san": SAN(1, "1d4"),
    "foes": [{"name": "不定形之物", "hp": 6, "dex": 60, "str": 40, "dodge": 30, "atk": [{"name": "包裹吞噬", "skill": 60, "grab": {"dmg": 2, "text": "它黏在了你身上，开始一点点消化你"}}]}],
    "win": {"text": "那团东西抽搐了几下，化成一摊发臭的黏液。"}}
F["goat"] = {"title": "林中的巨树", "flee": "forest", "san": SAN(1, "1d8"),
    "foes": [{"name": "黑山羊幼崽胚胎", "hp": 16, "dex": 40, "str": 80, "armor": 1, "gunMin": True, "dodge": 20, "still": True,
              "atk": [{"name": "树根", "skill": 70, "dmg": "1d6+1d6"}, {"name": "擒抱", "skill": 70, "grab": {"drain": "1d10", "stat": "力量", "text": "树根把你缠住，一点点吸走你的力气"}}]}],
    "win": {"text": "巨树的枝杈软软地垂了下来，树干里那团东西不动了。"}, "note": "移动力 0：不追人，逃跑一定成功。枪械只造成最小伤害。"}
HIRE = lambda n, join=0: {"name": n, "hp": 12, "dex": 60, "str": 70, "dodge": 45, "talk": {"skill": ["说服", "恐吓"], "level": "困难"}, **({"join": join} if join else {}),
                          "atk": [{"name": "12 号霰弹枪", "skill": 50, "dmg": "2d6", "gun": True}]}
BRENDAN = {"name": "布伦丹·卡莫迪", "hp": 12, "dex": 50, "str": 65, "dodge": 25, "regen": 4, "san": SAN(1, "1d6"),
           "atk": [{"name": "虫潮", "skill": 50, "dmg": "1d3"}, {"name": "鼠群", "skill": 50, "dmg": "1d3"}]}
F["carmody"] = {"title": "卡莫迪农场的枪战", "flee": "carmody-corn",
    "foes": [{"name": "达米恩·卡莫迪", "hp": 15, "dex": 70, "str": 60, "dodge": 55, "atk": [{"name": "12 号霰弹枪", "skill": 50, "dmg": "2d6", "gun": True}]},
             HIRE("库尔特·丹齐格"), HIRE("拉尔夫·汉农"), HIRE("阿奇·科顿", 5), {**BRENDAN, "join": "1d6"}],
    "skipIf": {"打手跑了": ["库尔特·丹齐格", "拉尔夫·汉农", "阿奇·科顿"]},
    "win": {"flag": ["能去旧农舍", "卡莫迪兄弟倒下了"], "text": "枪声停了。院子里只剩下蒸馏器还在轰鸣。"},
    "kills": {"布伦丹·卡莫迪": "杀死了布伦丹", "达米恩·卡莫迪": "杀死了达米恩"}, "note": "第 3 个打手在农舍旁的木棚里睡觉，5 轮后赶到；布伦丹 1～6 轮后带着虫潮赶到，只要没被直接打死，每轮自动恢复 4 点生命值。"}
F["brendan"] = {"title": "布伦丹和虫潮", "flee": "carmody-corn", "foes": [{**BRENDAN}, {"name": "达米恩·卡莫迪", "hp": 15, "dex": 70, "str": 60, "dodge": 55, "join": 3, "atk": [{"name": "12 号霰弹枪", "skill": 50, "dmg": "2d6", "gun": True}]}],
    "win": {"flag": ["能去旧农舍"], "text": "虫潮退回了玉米地。"}, "kills": {"布伦丹·卡莫迪": "杀死了布伦丹", "达米恩·卡莫迪": "杀死了达米恩"}}
F["townsfolk"] = {"title": "公路上的埋伏", "flee": "town",
    "foes": [SPROUSTON] + [TOWN(i + 1, SHOT if i < 3 else PIST) for i in range(6)],
    "extra": [{"id": "surrender", "label": "举手投降", "all": True, "out": {"moveAll": "falls", "pflagAll": "被绑着", "flag": "被绑上了山", "end": True,
        "text": "你们被缴了枪，绑上卡车，一路颠到了北边山里的瀑布下面。镇民们发着狂，嘴里念念有词——绳子绑得很松。"}}],
    "win": {"text": "镇民们扔下斯普劳尔斯顿，四散逃进了林子。"}, "kills": {"斯普劳尔斯顿": "斯普劳尔斯顿死了"}}
F["cultists"] = {"title": "洞口外的伏击", "flee": "hills", "foes": [SPROUSTON] + [TOWN(i + 1, SHOT if i < 3 else PIST) for i in range(6)],
    "win": {"text": "枪声停了。林子里只剩下瀑布的水声。"}, "kills": {"斯普劳尔斯顿": "斯普劳尔斯顿死了"}}
F["sprouston"] = {"title": "门廊上的枪声", "flee": "town", "foes": [SPROUSTON], "win": {"text": "斯普劳尔斯顿倒在了自己的门廊上。"}, "kills": {"斯普劳尔斯顿": "斯普劳尔斯顿死了"}}
F["womb"] = {"title": "大地子宫", "flee": "cave",
    "foes": [{"name": "大地子宫", "hp": 45, "dex": 80, "str": 150, "gunMin": True, "dodge": 30, "still": True,
              "atk": [{"name": "触须", "skill": 60, "grab": {"dmg": 8, "absorb": 1, "text": "触须缠住了你。温热的羊水渗进你的毛孔"}}, {"name": "触须", "skill": 60, "grab": {"dmg": 8, "absorb": 1, "text": "触须缠住了你。温热的羊水渗进你的毛孔"}}]}],
    "win": {"flag": "炸毁子宫", "text": "那团血肉发出一声让整座山都在发抖的哀号，慢慢塌了下去。"}, "note": "枪械只造成最小伤害。被抓住后不再扣血，而是每持续一轮山谷共鸣 +1。"}
F["escape"] = {"title": "三轮逃亡", "chase": {"stages": [{"label": "洞窟", "skill": "闪避"}, {"label": "狭窄通道", "skill": "敏捷"}, {"label": "洞口崖壁", "skill": "攀爬"}],
    "limit": 3, "out": "falls", "boom": {"stuck": {"set": {"hp": 0}, "pflag": "被埋在了山里", "text": "震耳欲聋的爆炸撕裂了山腹。塌方和血肉把你永远埋在了里面。"},
                                          "wall": {"d": {"hp": "-1d10"}, "text": "爆炸的气浪把你从崖壁上掀了下去！"}},
    "fail": "黏腻的触须抽中了你，你被拖慢了一步！"},
    "text": "百英尺的肉团爆发出一声让整座山体战栗的凄厉号叫，数条巨大的触须疯狂扫来！你们只有三轮时间逃出洞窟、通道和崖壁——三轮过后，每一轮都要先过一次幸运检定，失败炸药就会引爆！",
    "note": B("s6-escape", "note")["text"]}

# ---------------- 结局 ----------------
END = {"texts": [
    {"if": {"flag": "炸毁子宫"}, "text": "山腹里那团血肉，连同阿比盖尔一起，被埋进了碎石底下。几个月后，黑水溪的水慢慢变回了普通的颜色。"},
    {"if": {"flag": "只炸塌了洞口"}, "text": "你们以为一切都结束了。一个月后，敦威治一带开始有人说，夜里能听见山里传来每四十秒一次的心跳……接着，有人在林子里看见了从没见过的东西。"},
    {"if": {"all": [{"not": "炸毁子宫"}, {"not": "只炸塌了洞口"}]}, "text": "你们离开了山谷，可那团血肉还活着。溪水继续流向密斯卡托尼克河，流向下游的每一个镇子。"},
    {"if": {"flag": "有人走入了母亲的怀抱"}, "text": "有人永远留在了山里。"},
    {"if": {"flag": "救下马尔科姆"}, "text": "贾维农场的灯还亮着。马尔科姆活了下来。"},
    {"if": {"flag": "马尔科姆死了"}, "text": "贾维农场再也没人在夜里点灯。"},
    {"if": {"flag": "救出罗德斯"}, "text": "亨利·罗德斯被你们从地窖里救了出来。他还活着——至于他还剩下多少是他自己，没人说得清。"},
    {"if": {"flag": "罗德斯跑了"}, "text": "罗德斯最后一次被人看见，是在北边的山里，朝着瀑布走去。"},
    {"if": {"flag": "酒厂炸了"}, "text": "卡莫迪农场烧成了一片白地。那批酒，再也流不出山谷了。"},
    {"if": {"all": [{"line": "boot"}, {"not": "酒厂炸了"}, {"any": [{"flag": "和卡莫迪讲和"}, {"flag": "卡莫迪兄弟倒下了"}]}]},
     "text": "麦克布莱德把这种威士忌卖遍了波士顿。喝过的人起初神清气爽，接着怪病频发——到了第四阶段的人，会不受控制地循着呼唤走进黑水溪。"},
], "rewards": [
    {"if": {"flag": "酒厂炸了"}, "san": "1d4", "label": "阻止受污染的威士忌外泄"},
    {"if": {"flag": "杀死了布伦丹"}, "san": "2", "label": "杀死布伦丹·卡莫迪"},
    {"if": {"flag": "救出罗德斯"}, "san": "2", "label": "释放亨利·罗德斯教授"},
    {"if": {"flag": "只炸塌了洞口"}, "san": "1d4", "label": "封住大地子宫入口"},
    {"if": {"flag": "炸毁子宫"}, "san": "1d6", "label": "彻底摧毁大地子宫"},
], "epilogue": B("s7-endings", "say")["text"], "note": B("s7-endings", "note")["text"], "truth": B("s7-endings", "truth")["text"]}


# ======================= 第二轮：主线、末日倒计时、袭击、Boss、复活、地图与体力 =======================
# —— 开场：讲清楚你们是谁、谁派你们去、去干什么 ——
HOOK2 = """1926 年 9 月，两件怪事都指向同一个地方——敦威治东边山谷里的小镇「黑水溪」。你们得先决定：这一次，你们是谁。

【第一条线 · 失踪的考古学家】
你们扮演：密斯卡托尼克大学派出的人——罗德斯的同事、学生，一位医生，一位前警探。
谁派你们去：考古系主任麦克塔维什。
为什么要去：考古学家亨利·罗德斯带着妻子阿比盖尔去黑水溪发掘一处十七世纪的定居点遗址，七月以后就没了音讯。系里只收到亨利一封信，字迹潦草，信纸上有发霉似的污渍和一股病态的甜味；以往写信的都是阿比盖尔，这一封却是亨利亲笔。返校的学生说，当地有个农夫带着枪赶过他们。
你们的任务：找到罗德斯夫妇，把他们平安带回阿卡姆。

【第二条线 · 怪味的私酒】
你们扮演：波士顿黑帮老大德克兰·麦克布莱德手下的人——保镖、枪手、舞女、司机、少爷、账房律师。
谁派你们去：麦克布莱德本人。
为什么要去：禁酒令年代，黑水溪卡莫迪农场出的玉米威士忌香得出奇、卖得飞快，喝过的人都说有一股熟透了的水果味。老板刚从对手的送货司机嘴里撬出了货源。
你们的任务：去黑水溪找到卡莫迪兄弟，让他们以后只给麦克布莱德供货，并且弄清这酒为什么这么香。不准空手回来。

两条线的人物、起点和目的都不一样，但最后都会走进同一个山谷，碰上同一件事。你们想从哪一边开始？"""
for b in s0["blocks"]:
    if b["t"] == "choice":
        b["prompt"] = HOOK2
        b["options"][0]["label"] = "失踪的考古学家：扮演大学派去的人，找回罗德斯夫妇"
        b["options"][1]["label"] = "怪味的私酒：扮演黑帮的人，去抢卡莫迪家的货源"
BRIEF = {
    "uni": ("你们的任务", "你们是麦克塔维什找来的人。目标：找到罗德斯夫妇，把他们平安带回阿卡姆。\n\n系主任担心阿比盖尔生了重病；返校的学生说，当地有个带枪的农夫赶过他们。出发前可以先在阿卡姆做功课——读那封信、去图书馆查「凯德栖所」、拜访休学的学生沃尔特——也可以直接动身。从阿卡姆开车到黑水溪要一天。"),
    "boot": ("你们的任务", "你们是麦克布莱德的人。目标：在黑水溪找到卡莫迪兄弟，让他们以后只给麦克布莱德供货；弄清这酒为什么这么香。\n\n老板的规矩：不准空手回来；别把那对兄弟弄死——除非你们搞到了酿法。出发前可以在仓库里看看样品、问问老板的底线。从波士顿开车到黑水溪要一天。"),
}

# —— 地图：山谷用原模组第 9 页的周边大地图（坐标是图上的百分比），其余区域是示意 ——
POS = {"road": (45, 86), "town": (61, 57), "sprouston": (56, 54.5), "baxter": (64.5, 60.5), "jarvey": (88.5, 32), "camp": (29.5, 31), "dam": (45, 36),
       "forest": (51, 46), "dig": (38.5, 56), "carmody-corn": (63, 32), "carmody": (67, 27.5), "farmhouse": (70.5, 24), "hills": (49, 23), "falls": (62, 19.5),
       "cave": (65.5, 15.5), "womb": (68.5, 12), "mu-office": (28, 45), "mu-library": (70, 30), "mu-walt": (62, 75), "bos-wh": (50, 50)}
for k, (x, y) in POS.items(): L[k]["x"], L[k]["y"] = x, y
ROAD = {"road", "town", "sprouston", "baxter", "dig", "jarvey", "carmody-corn", "carmody", "farmhouse"}   # 开车能到
WATER = {"dam", "falls", "dig"}                                                                       # 黑水溪的水
for k in L: L[k]["road"] = k in ROAD or L[k]["zone"] != "valley"
for k in WATER: L[k]["water"] = True
L["dig"]["acts"][0]["stamina"] = 2
for a in L["falls"]["acts"]:
    if a["id"] in ("climb", "ladder"): a["stamina"] = 1
    if a["id"] == "struggle": a["stamina"] = 1

# 私酒线要弄清「酒为什么这么香」：农场里看蒸馏器（原模组：水坝把黑水引进卡莫迪家的玉米地）
clue("recipe", "卡莫迪威士忌的秘密", "酒厂里的水全是从水坝那条渠里引来的黑水；玉米地也是用这水浇大的。达米恩说，自从山上那声爆炸以后，溪水就变了——玉米长得比人高，酒也一天比一天香。", host="私酒线主线：知道了酿法。")
L["carmody"]["acts"].insert(2, act("still", "看看蒸馏器和酒桶", once="team", **{"if": {"any": [{"flag": "和卡莫迪讲和"}, {"flag": "卡莫迪兄弟倒下了"}, {"clue": "damien-deal"}]}, "why": "打手们端着枪，不让你们靠近酒厂"},
    check=chk(["侦查", "机械维修"]), pass_={"clue": "recipe"}, fail={"text": "蒸馏器轰隆隆地响，你看不出什么名堂。"}))
L["dam"]["acts"][4]["out"]["clue"] = ["ditch"]

# —— 关键线索（主线进度） ——
MAIN = ["letter", "sketch", "kade", "driver", "baxter-dyn", "baxter-gone", "feud", "jarvey-brendan", "henry-letter", "camp-blood", "specks", "ditch", "recipe", "damien-deal", "farmhouse", "notes", "falls", "womb", "abby"]
for k in MAIN: CL[k]["main"] = True

# —— 主线和支线：玩家随时看得到「现在要干什么」 ——
Q = []
def quest(id, title, text, done, line=None, main=True, show=None, roles=None, hints=()):
    Q.append({"id": id, "title": title, "text": text, "done": done, "main": main, **({"line": line} if line else {}), **({"show": show} if show else {}),
              **({"roles": roles} if roles else {}), "hints": [{"if": h[0], "text": h[1]} if isinstance(h, tuple) else {"text": h} for h in hints]})
quest("u1", "到黑水溪去", "罗德斯夫妇最后出现在黑水溪。先到那儿去。", {"seen": "road"}, "uni",
      hints=["在「去别处」里选「动身前往黑水溪」，路上要走一天。", "出发前也可以先读信、查史料、拜访沃尔特，多知道一点。"])
quest("u2", "打听罗德斯夫妇的下落", "镇上的人、贾维一家、探险队的营地，都可能知道他们去了哪儿。", {"any": [{"clue": "baxter-gone"}, {"clue": "camp-blood"}, {"clue": "henry-letter"}, {"clue": "jarvey-brendan"}]}, "uni",
      hints=["杂货店老板巴克斯特什么都卖给过罗德斯。", "学生说探险队在贾维农场借宿过——客房里也许留着什么。", "营地在通往敦威治那条路北边的林子边上，得仔细找。"])
quest("u3", "找到亨利·罗德斯", "种种迹象都指向卡莫迪兄弟。", {"flag": "救出罗德斯"}, "uni",
      hints=[({"clue": "camp-blood"}, "营地里的血说明罗德斯腿上中了枪，被人带走了。"), "卡莫迪农场北边有一栋旧农舍。", "达米恩·卡莫迪想要斯普劳尔斯顿的命——这也许能换来罗德斯的下落。"])
quest("u4", "找到阿比盖尔", "罗德斯嘴里的「母亲」在山里。", {"flag": "见过子宫"}, "uni", show={"any": [{"flag": "救出罗德斯"}, {"clue": "henry-letter"}, {"clue": "baxter-dyn"}]},
      hints=["罗德斯的野外笔记里有一张标出山洞的地图。", "巴克斯特说过：罗德斯买炸药几天后，镇北的山上传来过爆炸声。", "顺着黑水溪往上游走。"])
quest("b1", "找到卡莫迪兄弟", "货源在黑水溪的卡莫迪农场。", {"seen": "carmody"}, "boot",
      hints=["在「去别处」里选「动身前往黑水溪」，路上要走一天。", "镇上的人都知道卡莫迪家在哪儿——问问赫克托或斯普劳尔斯顿。"])
quest("b2", "谈下货源", "让卡莫迪兄弟以后只给麦克布莱德供货。", {"any": [{"flag": "和卡莫迪讲和"}, {"flag": "卡莫迪兄弟倒下了"}]}, "boot",
      hints=["达米恩不缺钱，他要的是斯普劳尔斯顿那个老东西。", "斯普劳尔斯顿也想借你们的手除掉卡莫迪——两边都可以谈。", "硬抢也行，但他们有三个打手，还有一个不像人的弟弟。"])
quest("b3", "弄清这酒为什么这么香", "老板要的是酿法。", {"clue": "recipe"}, "boot", show={"seen": "carmody"},
      hints=["酒厂里的蒸馏器和酒桶——得先让达米恩松口，或者把他们打趴下。", "水坝那条渠通向哪里？"])
quest("b4", "找到源头", "溪水为什么会变？山上那声爆炸之后到底出了什么事？", {"flag": "见过子宫"}, "boot", show={"any": [{"clue": "recipe"}, {"clue": "ditch"}, {"clue": "baxter-dyn"}]},
      hints=["巴克斯特说过：罗德斯买炸药几天后，镇北的山上传来过爆炸声。", "顺着黑水溪往上游走。", "旧农舍地窖里关着的人也许知道。"])
quest("m5", "结束这一切", "山洞里那团血肉就要分娩了。毁掉它，或者至少把它封在山里。", {"any": [{"flag": "炸毁子宫"}, {"flag": "只炸塌了洞口"}]}, show={"flag": "见过子宫"},
      hints=["罗德斯留下的炸药就在瀑布下的瓦砾里，受了潮，最好先烘干。", "子宫里的阿比盖尔还没完全死去——叫她的名字，她也许会停一停。", "枪对它几乎没用。"])
quest("m6", "活着离开黑水溪", "一切结束了。回到山谷入口，开车离开。", {"flag": "所有人都离开了"}, show={"any": [{"flag": "炸毁子宫"}, {"flag": "只炸塌了洞口"}]},
      hints=["回到「山谷入口 · 赫克托的棚屋」，选「开车离开黑水溪」。"])
# 支线（按角色背景）
quest("s-malcolm", "救下马尔科姆", "贾维家对你们很好。", {"flag": "救下马尔科姆"}, main=False, show={"flag": "贾维家留你们住"}, hints=["在贾维农场过夜。"])
quest("s-hawkins", "霍金斯寡妇去哪了", "她的棚屋里有血迹。", {"clue": "s-hawkins-truth"}, main=False, show={"clue": "hawkins"}, hints=["镇上的人也许知道——但他们不敢说。"])
quest("s-walt", "沃尔特的母亲", "楼上那位「生病的母亲」是怎么回事？", {"clue": "walt-room"}, "uni", main=False, show={"flag": "沃尔特端茶上楼"}, hints=["趁他不注意，上二楼看看。"])
quest("s-lulu", "回家", "黑水溪是你的故乡，你的父亲赫克托还住在河边。", {"flag": "露露见到了父亲"}, main=False, roles=[LULU], hints=["山谷入口那间棚屋。"])
quest("s-mickey", "还他一颗子弹", "达米恩·卡莫迪当年打瘸了你的腿。", {"flag": "杀死了达米恩"}, main=False, roles=[MICKEY])
quest("s-lulu2", "布伦丹", "当年把你带到波士顿又抛弃你的人，就是布伦丹·卡莫迪。", {"flag": "杀死了布伦丹"}, main=False, roles=[LULU], show={"seen": "carmody"})
quest("s-lenny", "教授", "你旁听过亨利·罗德斯的课。他失踪了。", {"flag": "救出罗德斯"}, main=False, roles=[LENNY], show={"clue": "farmhouse"})
clue("s-hawkins-truth", "霍金斯寡妇的下落", "她说了几句担心镇子的话，就被斯普劳尔斯顿和几个镇民绑走了，带去了北边的山里。")
E["k-townsman"]["out"]["clue"] = "s-hawkins-truth"
N["hector"]["topics"][-1]["out"]["flag"] = "露露见到了父亲"

# —— 末日倒计时：子宫就要分娩（原文：新生的畸形怪物即将破体而出；只炸塌洞口的话一个月后会爬出来） ——
NOT_DONE = {"not": ["炸毁子宫", "只炸塌了洞口"]}
SWARM = {"name": "鼠群", "hp": 10, "dex": 70, "str": 30, "dodge": 40, "atk": [{"name": "撕咬", "skill": 45, "dmg": "1d3"}, {"name": "撕咬", "skill": 45, "dmg": "1d3"}]}
BUGS = {"name": "虫潮", "hp": 8, "dex": 60, "str": 20, "dodge": 30, "atk": [{"name": "叮咬", "skill": 40, "dmg": "1d2"}]}
CHILD = lambda n, join=0: {"name": n, "hp": 8, "dex": 50, "str": 60, "dodge": 30, "san": SAN(0, "1d4"), **({"join": join} if join else {}), "atk": [{"name": "爪子", "skill": 45, "dmg": "1d6"}]}
F["swarm"] = {"title": "虫潮进镇", "flee": "road", "foes": [{**SWARM, "name": "鼠群"}, {**SWARM, "name": "鼠群（二）"}, {**BUGS}],
    "text": "一阵沙沙声从玉米地方向涌过来——成千上万只老鼠、甲虫和蜘蛛漫过泥泞的广场，扑向屋檐下的孩子！",
    "win": {"flag": "打退了虫潮", "text": "虫潮退回了北边的田里。孩子们从屋里探出头来，盯着你们看。"},
    "note": "工坊补充：布伦丹·卡莫迪知道你们来了、又还活着，他会放出虫鼠（原文：玉米地里的虫鼠都是他意识的延伸，十码内能召唤鼠群和毒蛇）。数值参照规则书的鼠群。"}
F["spawn1"] = {"title": "溪水里爬出来的东西", "flee": "road", "foes": [CHILD("新生的孩子"), CHILD("新生的孩子（二）", 2)],
    "text": "贾维家的猪圈后面，一个湿漉漉、死尸肤色的东西从排水沟里爬了出来。它有手，有脚，有太多张嘴。伊迪丝的尖叫声划破了农场。",
    "win": {"flag": "保住了贾维一家", "text": "那东西不动了，化成一摊冒着甜味的黑水。马尔科姆拿着猎枪站在门口，手一直在抖。"},
    "note": "工坊补充：原文写子宫里「新生的畸形怪物即将破体而出」。这是第一批爬出来的。"}
FIRST = {"name": "母亲的长子", "hp": 30, "dex": 50, "str": 120, "armor": 2, "regen": 2, "dodge": 20, "san": SAN("1", "1d8"),
         "atk": [{"name": "触须", "skill": 60, "dmg": "1d6+1d4"}, {"name": "践踏", "skill": 50, "dmg": "2d6"}]}
F["firstborn"] = {"title": "母亲的长子", "flee": "road", "foes": [FIRST, CHILD("新生的孩子", 2), CHILD("新生的孩子（二）", 3), CHILD("新生的孩子（三）", 4)],
    "text": "山里传来一声长长的、像女人分娩一样的嚎叫。天亮前，一个比谷仓还高的东西踩着溪水走下了山，身后跟着一群更小的。它朝着镇上的灯光走来。",
    "win": {"flag": "杀死了长子", "text": "长子轰然倒在广场上，像一座塌下来的肉山。山里的心跳停了一拍——然后又开始跳。子宫还在。"},
    "note": "工坊补充：子宫没在第六天前被毁掉，它就生下来了。打不赢、或者没人来，山谷就沦陷了（结局）。"}
E["doom-pulse"] = {"when": {"time": [2, 0]}, "to": "all", "once": True, "title": "心跳", "text": "夜里，山里传来的那种心跳更响了。每四十秒一次——不，好像更快了一点。", "who": {"any": [{"pflag": "听见了脉搏"}, {"gift": 1}]}}
E["doom-swarm"] = {"when": {"all": [{"time": [3, 2]}, {"not": "杀死了布伦丹"}, {"flag": "布伦丹知道你们来了"}]}, "once": True, "title": "镇上出事了", "to": "all",
    "text": "镇上传来孩子的尖叫——虫潮涌进了广场！", "raid": {"loc": "town", "fight": "swarm", "wait": 2, "fail": {"flag": "虫潮毁了镇子", "text": "等你们想起来的时候，广场上已经安静了。好几户人家的门开着，屋里没有人。"}}}
E["doom-spawn"] = {"when": {"all": [{"time": [4, 1]}, NOT_DONE]}, "once": True, "title": "贾维农场遭到袭击", "to": "all",
    "text": "东边贾维农场的方向传来枪声和尖叫——有什么东西从溪水里爬出来了！", "raid": {"loc": "jarvey", "fight": "spawn1", "wait": 2, "fail": {"flag": "贾维一家遇害", "text": "贾维农场再也没有亮起灯。"}}}
E["doom-cult"] = {"when": {"all": [{"time": [5, 3]}, NOT_DONE, {"not": "斯普劳尔斯顿死了"}, {"not": "抓到斯普劳尔斯顿"}]}, "once": True, "title": "镇民上山", "to": "all",
    "text": "傍晚，镇上的人一个接一个走出家门，跟在提着灯的斯普劳尔斯顿身后，往北边的山里走去。他们在唱歌。他们要去迎接「母亲的孩子」。", "out": {"flag": "邪教徒守在洞口"}}
E["car-smashed"]["when"] = {"any": [{"flag": "向斯普劳尔斯顿提过山洞"}, {"flag": "邪教徒守在洞口"}]}
E["doom-birth"] = {"when": {"all": [{"time": [6, 4]}, NOT_DONE]}, "once": True, "title": "分娩", "to": "all",
    "text": "山谷里所有的狗同时叫了起来。山里传来一声长长的、像女人分娩一样的嚎叫——它生了。一个巨大的东西正踩着溪水朝镇子走来。", "raid": {"loc": "town", "fight": "firstborn", "wait": 1, "fail": {"flag": "山谷沦陷", "end": True, "text": "天亮的时候，黑水溪已经没有一盏灯还亮着。"}}}
DOOM = [{"day": 0, "text": ""}, {"day": 1, "text": "山里的心跳：每四十秒一次"}, {"day": 3, "text": "山里的心跳：越来越快了"}, {"day": 5, "text": "山里的心跳：急得像在喘气"}, {"day": 6, "text": "山里的心跳：今夜就要生了"}]

# Boss：子宫这一仗——会生出孩子、叫阿比盖尔的名字能让她停一停、跑进山里的罗德斯会挡在前面、炸药可以在战斗里点
F["womb"]["foes"] += [CHILD("新生的孩子", 2), CHILD("新生的孩子（二）", 4)]
F["womb"]["henry"] = {"if": {"flag": "罗德斯跑了"}, "foe": {"name": "亨利·罗德斯", "hp": 12, "dex": 70, "str": 50, "dodge": 35, "talk": {"skill": ["说服", "心理学"], "level": "困难"}, "atk": [{"name": "扑抱", "skill": 50, "dmg": "1d3"}]}}
F["womb"]["extra"] = [
    {"id": "bomb", "label": "点燃烘干的炸药，塞进肉团", "if": {"item": "烘干的炸药"}, "out": {"lose": "烘干的炸药", "flag": "炸毁子宫", "chase": "escape", "text": "引信嘶嘶地烧了起来！"}},
    {"id": "bomb-wet", "label": "点燃受潮的炸药（碰运气）", "if": {"item": "受潮的炸药"}, "check": {"stat": "luck", "title": "幸运检定 · 引信"},
     "pass": {"lose": "受潮的炸药", "flag": "炸毁子宫", "chase": "escape", "text": "受潮的引信嗤嗤冒了几下烟——着了！"}, "fail": {"text": "引信冒了一缕青烟，灭了。"}},
    {"id": "abby", "label": "叫阿比盖尔的名字（说服 / 心理学，困难）", "check": {"skill": ["说服", "心理学"], "level": "困难"},
     "pass": {"stun": {"foe": "大地子宫", "rounds": 1}, "text": "肉团上那张阿比盖尔的脸停止了尖笑。「……杀了我。」触须全都僵住了。"}, "fail": {"text": "那些嘴一起笑了起来。"}},
]
F["womb"]["win"] = {"flag": ["炸毁子宫", "杀死了子宫"], "text": "那团血肉发出一声让整座山都在发抖的哀号，慢慢塌了下去，再也不动了。"}
F["womb"]["text"] = "触须从潭水里升起来。肉团上的眼睛一齐转向了你们，那些嘴开始唱歌——是摇篮曲。"
for a in L["womb"]["acts"]:
    if a["id"] in ("bomb", "bomb-wet"): a["why"] = "这些在战斗里也能做"
L["falls"]["onEnter"] = {"clue": "falls"}
# 走到子宫面前就开打（它不会放你们走）
L["womb"]["onEnter"]["fight"] = "womb"

# 复活：母亲的馈赠（原文：母神赠礼能治愈一切、让断肢重生；卡莫迪兄弟想用它让老父亲复活——尸体会动，但那已经不是人了）
REVIVE = {"text": "你们把{who}浸进黑色的溪水里。水是温的。过了很久，{who}猛地吸了一口气，睁开了眼睛——那双眼睛比以前亮，亮得不太对劲。",
          "d": {"hp": 1}, "gift": 2, "san": SAN("1", "1d6"), "note": "工坊补充：按原文母神赠礼「治愈一切」改写。复活的人山谷共鸣 +2，自己过一次理智检定（成功 -1，失败 -1～6）。"}
SKILL_HELP = {
    "侦查": "找出藏起来的东西、看出不对劲的细节。", "聆听": "听见动静、偷听别人说话。", "心理学": "看穿别人在想什么、有没有说谎。", "图书馆使用": "在书堆里查到要找的资料。",
    "急救": "给人包扎，救回倒下的人（生命 +1）。", "医学": "更好的治疗（生命 +1～3），也能看懂伤口和尸体。", "格斗（斗殴）": "拳脚和刀子这类近身攻击。",
    "射击（手枪）": "开手枪。被枪打中的人不能闪避，只能找掩护。", "射击（步枪/霰弹枪）": "开步枪、霰弹枪。", "闪避": "躲开近身攻击；对方开枪时可以找掩护。",
    "攀爬": "爬墙、爬崖壁。", "潜行": "不被人发现地靠近、溜走。", "说服": "讲道理让人同意你。", "话术": "连哄带骗。", "魅惑": "靠讨人喜欢。", "恐吓": "吓唬人。",
    "追踪": "顺着痕迹找人、找路。", "领航": "在野外认路。", "考古学": "认出古物和遗址。", "历史": "知道过去发生过什么。", "人类学": "了解部落和习俗。",
    "生物学": "看懂动植物的异变。", "博物学": "认识野外的动植物。", "神秘学": "知道一些不该知道的传说。", "锁匠": "开锁。", "机械维修": "修车、看懂机器。",
    "汽车驾驶": "开车。", "力量": "撬门、搬东西、挣脱抓你的东西。", "体质": "身体扛不扛得住——喝了脏东西、碰了黑水，要过体质检定。", "意志": "精神扛不扛得住。",
    "敏捷": "动作快不快——战斗里谁先出手按敏捷排。", "智力": "能不能想明白。", "外貌": "第一眼给人的印象。", "教育": "读过多少书。", "幸运": "纯靠运气的时候。",
    "信用评级": "身份体面不体面，别人肯不肯理你。"}

d["sandbox"] = {
    "periods": ["清晨", "上午", "下午", "傍晚", "深夜"], "ap": 2,
    "start": [{"roles": UNI, "loc": "mu-office", "day": 0, "per": 1, "line": "uni"}, {"roles": BOOT, "loc": "bos-wh", "day": 0, "per": 3, "line": "boot"}],
    "far": {"arrive": {"day": 1, "per": 3}, "to": "road", "label": "动身前往黑水溪"},
    "zones": {"arkham": "阿卡姆", "boston": "波士顿", "valley": "黑水溪山谷"}, "zoneMap": {"valley": "bigmap"},
    "brief": BRIEF, "quests": Q, "doom": DOOM, "revive": REVIVE, "skillHelp": SKILL_HELP, "stamina": {"per": 10, "min": 5, "rest": 2},
    "known": ["road"], "itemWeapons": {"20号霰弹枪": WEAPONS["20号霰弹枪"], "镰刀": WEAPONS["镰刀"]}, "locs": L, "npcs": N, "clues": CL, "events": E, "fights": F, "weapons": FIST, "end": END,
    "notes": [b["text"] for b in s0["blocks"] if b["t"] == "note"],
}
# 卡莫迪农场院子：只要到过玉米地就看得到
L["carmody"]["known"] = False
L["carmody-corn"]["onEnter"]["reveal"] = ["carmody"]
L["farmhouse"]["known"] = False
L["carmody"]["onEnter"] = {"reveal": ["farmhouse"]}
for k in ("mu-office", "mu-library", "bos-wh"): L[k]["known"] = True
d["cover"]["duration"] = "长篇 · 可分多次跑完"

# 给人看的文字不用「1D6」这种写法
_PAT = re.compile(r"(?<![A-Za-z0-9])(\d*)[dD](\d+)(?![A-Za-z0-9])")
SKIP = {"dmg", "d", "san", "join", "drain", "ok", "bad", "hp", "set"}
def _words(x, k=None):
    if k in SKIP: return x
    if isinstance(x, dict): return {kk: _words(v, kk) for kk, v in x.items()}
    if isinstance(x, list): return [_words(v, k) for v in x]
    if isinstance(x, str) and not x.startswith("data:"):
        return _PAT.sub(lambda m: f"{m.group(2)}面骰子投{int(m.group(1) or 1)}次", x)
    return x
d["sandbox"] = _words(d["sandbox"])
# python 里 pass 是保留字：数据里写 pass_，存成 pass
def _fix(x):
    if isinstance(x, dict): return {("pass" if k == "pass_" else k): _fix(v) for k, v in x.items()}
    if isinstance(x, list): return [_fix(v) for v in x]
    return x
d["sandbox"] = _fix(d["sandbox"])
d["rev"] = 3
json.dump(d, open(sys.argv[2] if len(sys.argv) > 2 else SRC, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", len(L), "地点", sum(len(l["acts"]) for l in L.values()), "行动", len(N), "人物", sum(len(n["topics"]) for n in N.values()), "话题", len(CL), "线索", len(E), "事件", len(F), "战斗")
