"""《黑水溪》修订：在 黑水溪_生成.py 的输出上运行（已经修订过的会跳过）。
usage: python3 jvben/做法/黑水溪_生成.py && python3 jvben/做法/黑水溪_修订.py [jvben/黑水溪.jbs]

改了什么：
- 开场选导入：主持人点「导入一 / 导入二」，自动跳到那条导入，不用再在左边手动挪进度。
- 原来让玩家自己报「检定成功 / 失败」的题，改成真正的检定（check）：玩家在手机上掷 d100，按自己角色的技能自动判定、自动结算。
- 理智检定、母神赠礼（体质检定，暗骰）挂在选项结果上（check），选了就自动掷、自动扣理智 / 升山谷共鸣；
  山谷共鸣决定每个人的结局，以前从来不会自己变，现在会了。
- 炸洞逃亡：三轮各一次检定，失败就记下「还困在洞里」，第三轮后只有还困在洞里的人要过幸运检定。
"""
import json, sys, re

SRC = sys.argv[1] if len(sys.argv) > 1 else "jvben/黑水溪.jbs"
d = json.load(open(SRC, encoding="utf-8"))
if d.get("rev", 0) >= 2: print("已经修订过，跳过"); sys.exit(0)
d["rev"] = 2
S = {s["id"]: s for s in d["steps"]}
def ch(sid, n=0): return [b for b in S[sid]["blocks"] if b["t"] == "choice"][n]
def opt(sid, i, n=0): return ch(sid, n)["options"][i]
def strip(t): return re.sub(r"[（(](?:需进行理智检定|理智检定)[^）)]*[）)]", "", t).replace("（需进行理智检定）", "").strip()

SAN = lambda pas, fail, ok="你强迫自己稳住心神。", bad="恐惧像冰水一样灌进你的脑子。": {"stat": "san", "title": "理智检定",
    "pass": {"text": ok, **({"d": {"san": pas}} if pas else {})}, "fail": {"text": bad, "d": {"san": fail}}}
GIFT = lambda level: {"skill": "体质", "level": level, "hidden": True, "title": f"{level}体质检定（母神赠礼）", "fail": {"d": {"gift": 1}}}
d.setdefault("glossary", {})["山谷共鸣"] = d["glossary"].get("山谷共鸣") or "你在黑水溪受到神秘气息浸染的深浅（0～7）。喝了当地的酒、碰了溪水或黑色脓液，都可能悄悄加深；它决定你离开黑水溪之后的余生。"

# ---------- 开场：选导入 ----------
# 选了哪条线，就只开放这条线的角色卡（私酒贩 6 张走码头仓库，学者 / 侦探 4 张走密大）
BOOT = [r["name"] for r in d["roles"][:6]]; UNI = [r["name"] for r in d["roles"][6:]]
HOOK = """两件事都指向那个山谷：

【失踪的考古学家】
密斯卡托尼克大学的考古学家亨利·罗德斯博士带着妻子阿比盖尔，到黑水溪发掘一处两百多年前贵格会教徒留下的定居点遗址。七月起，两人再没有音讯。几个月后系里只收到他一封信——字迹潦草，说返校计划「不可避免地受到了延误」，信纸角落沾着发霉似的污渍，凑近一闻，有一股病态的甜味。系主任麦克塔维什教授坐立不安，想找几个可靠的人去把他带回来。

【怪味的私酒】
波士顿码头，黑帮老大德克兰·麦克布莱德最近弄到一批玉米威士忌，产地正是黑水溪的卡莫迪农场。这酒香得出奇、卖得飞快，可喝过的人都说味道有点怪——像熟透了的水果。他想把这条货源整个抢过来，也想知道那酒里到底掺了什么。

你们打算从哪一边查起？"""
S["s0-setup"]["blocks"].append({"t": "choice", "mode": "vote", "open": True, "prompt": HOOK,
    "options": [{"label": "失踪的考古学家（扮演大学派去的学者与侦探）", "goto": "s1-uni", "outcomes": [{"who": "*", "roles": UNI}]},
                {"label": "怪味的私酒（扮演麦克布莱德手下的私酒贩）", "goto": "s1-boot", "outcomes": [{"who": "*", "roles": BOOT}]}]})
for b in S["s0-setup"]["blocks"]:
    if b["t"] == "note":
        b["text"] = b["text"].replace("统一走「导入一：密大（s1-uni）」或「导入二：私酒贩（s1-boot）」，选定后跳过另一条导入即可", "统一走「导入一：密大」或「导入二：私酒贩」——开场时玩家在手机上投票选先查哪一边（也可以在这一步最下面「直接定这个」），工坊自动只开放那条线的角色卡、并跳到对应导入")

# ---------- 喝酒、碰水：母神赠礼（暗骰） ----------
opt("s1-boot", 1)["outcomes"][0]["check"] = GIFT("困难")
opt("s3-sprouston", 0)["outcomes"][0]["check"] = GIFT("困难")
opt("s4-wild", 0)["outcomes"][0]["check"] = GIFT("常规")
for sid in ("s1-boot", "s3-sprouston", "s4-wild"):
    for b in S[sid]["blocks"]:
        if b["t"] in ("note", "clue"):
            for k in ("text", "explain"):
                if b.get(k): b[k] = re.sub(r"请 ?KP 暗骰一次【([^】]+)】", r"工坊会自动替选了这一项的人暗骰【\1】", b[k])

# ---------- 目睹恐怖：理智检定挂在选项上 ----------
o = opt("s4-night", 1); o["label"] = strip(o["label"]); oc = o["outcomes"][0]; oc["text"] = strip(oc["text"]); oc["check"] = SAN(0, "-1d3")
w = ch("s4-wild")
o = w["options"][1]; o["label"] = strip(o["label"]); oc = o["outcomes"][0]; oc["text"] = strip(oc["text"]); oc["check"] = SAN(0, "-1d3")
monster = w["options"][2]
w["options"][2:3] = [
    {"label": "直面水坝池中的不定形怪影", "outcomes": [{"who": "*", "text": "水面下一团非人的肉块缓缓浮起，五彩油膜被它撑开——它朝你游了过来！", "check": SAN(0, "-1d4")}]},
    {"label": "走近林中那棵异变的巨树", "outcomes": [{"who": "*", "text": "树根像血管一样鼓动，树皮裂开的缝里有什么东西在看着你——黑影朝你扑来！", "check": SAN(0, "-1d8")}]}]
o = opt("s5-farmhouse", 0); oc = o["outcomes"][0]; oc["text"] = strip(oc["text"]); oc["check"] = SAN(-1, "-1d6")
for b in S["s5-farmhouse"]["blocks"]:
    if b["t"] == "note": b["text"] += "\n• 与罗德斯私交深厚的调查员（如旁听过他课的莱尼、他的学生）目睹地窖时理智损失按 1～8 算：工坊按 1～6 自动扣了，多扣的在角色栏手动减。"
o = opt("s6-womb", 0); oc = o["outcomes"][0]; oc["text"] = strip(oc["text"]).replace("（心神遭受重创：理智检定通过仍扣 1～6 点，未通过扣 1～20 点理智）", ""); oc["check"] = SAN("-1d6", "-1d20", "你咬紧牙关，没有被那片肉海吞没心智。", "你的心智在那片肉海面前碎成了片。")
o = opt("s6-womb", 2); o["outcomes"][0]["set"] = {"gift": 7}

# ---------- 瀑布：被溪水浸透（心得：必定感染），攀爬检定 ----------
climb = ch("s6-climb")
climb["options"][0]["outcomes"][0]["d"] = {"gift": 1}
o = climb["options"][1]; oc = o["outcomes"][0]
oc["text"] = "你们互相拽着绳索与岩石往上翻，冰冷粘腻的溪水浸透了全身。"; oc["d"] = {"gift": 1}
oc["check"] = {"skill": "攀爬", "title": "攀爬检定", "pass": {"text": "你稳稳翻进了洞口。"}, "fail": {"text": "你脚下一滑摔了下去，又咬牙重新爬上来，随身的小物件可能掉在了崖底。", "d": {"hp": "-1d6"}}}
o["label"] = "搭人梯 / 绳索协作攀登"
i = S["s6-climb"]["blocks"].index(climb)
S["s6-climb"]["blocks"].insert(i, {"t": "check", "stat": "san", "title": "理智检定 · 畸变的森林", "prompt": "森林被极端畸变的植物吞没——进行一次理智检定。",
    "pass": {"text": "你别开视线，强迫自己只看脚下的路。"}, "fail": {"text": "那些滴着黑汁的花和裂开的浆果让你胃里一阵翻涌。", "d": {"san": "-1d4"}}})
S["s6-climb"]["blocks"][0]["text"] = S["s6-climb"]["blocks"][0]["text"].replace("（目睹诡异植物需进行理智检定，未通过扣 1～4 点理智）", "")

# ---------- 进山谷：困难意志检定 ----------
road = S["s2-road"]; old = ch("s2-road")
k = road["blocks"].index(old)
road["blocks"][k] = {"t": "check", "skill": "意志", "level": "困难", "title": "困难意志检定", "prompt": "汽车翻过敦威治山口的那一刻，空气骤然沉重——进行一次困难意志检定。",
    "pass": {"text": old["options"][0]["outcomes"][0]["text"]}, "fail": {"text": old["options"][1]["outcomes"][0]["text"]}}

# ---------- 炸洞逃亡 ----------
esc = S["s6-escape"]; olds = [b for b in esc["blocks"] if b["t"] == "choice"]
TRAP = "还困在洞里"
d.setdefault("items", {})[TRAP] = {"kind": "状态", "desc": "第三轮结束时还没逃出洞口。每一轮都要先过一次幸运检定，失败炸药就会引爆。"}
new = [
    {"t": "check", "skill": "闪避", "title": "第 1 轮 · 闪避检定", "prompt": "穿过大肉团所在的洞窟——进行一次闪避检定。",
     "pass": {"text": olds[0]["options"][0]["outcomes"][0]["text"]}, "fail": {"text": olds[0]["options"][1]["outcomes"][0]["text"], "gain": TRAP}},
    {"t": "check", "skill": "敏捷", "title": "第 2 轮 · 敏捷检定", "prompt": "穿过扭曲滴液的狭窄通道——进行一次敏捷检定。",
     "pass": {"text": olds[1]["options"][0]["outcomes"][0]["text"]}, "fail": {"text": olds[1]["options"][1]["outcomes"][0]["text"], "gain": TRAP}},
    {"t": "check", "skill": "攀爬", "title": "第 3 轮 · 攀爬检定", "prompt": "顺二十英尺湿滑岩壁向下攀爬——进行一次攀爬检定。",
     "pass": {"text": olds[2]["options"][0]["outcomes"][0]["text"]}, "fail": {"text": "湿滑的碎石从你手下滚落，你被卡在了崖壁上——时间到了！", "gain": TRAP}},
    {"t": "check", "stat": "luck", "title": "幸运检定 · 爆炸之前", "only": {"has": TRAP}, "prompt": "你还没逃出去——过一次幸运检定，失败炸药就会引爆！",
     "pass": {"text": "就在引爆前的一瞬，你终于连滚带爬冲出了洞口！", "lose": TRAP},
     "fail": {"text": olds[2]["options"][1]["outcomes"][0]["text"], "d": {"hp": "-1d10"}, "lose": TRAP}}]
k = esc["blocks"].index(olds[0])
esc["blocks"] = [b for b in esc["blocks"] if b["t"] != "choice"]
esc["blocks"][k:k] = new
for b in esc["blocks"]:
    if b["t"] == "note": b["text"] = re.sub(r"（第 2、3 轮题目请逐轮点击下方「发布题目（玩家作答）」）", "（点第 1 轮「发起检定」，大家都掷完会自动出下一轮；第三轮后只有还困在洞里的人要掷幸运）", b["text"])

# ---------- 临时疯狂（COC 7 版）：一次失去 5 点以上理智，自动智力检定，成功就发作 ----------
d["insanity"] = {"stat": "san", "at": 5, "skill": "智力",
    "ok": "你完全明白了刚才看到的是什么，理智的堤坝塌了一角。",
    "no": "你的大脑把这段记忆压了下去，暂时没有发作。",
    "zero": "你的理智值归零——你永久地疯了。这位调查员到此退场，主持人会和你商量接下来怎么办。",
    "table": ["失忆：想不起刚才这几分钟发生了什么（持续 1～10 轮）", "假性残疾：突然看不见、听不见，或手脚不听使唤（持续 1～10 轮）",
              "暴力倾向：对身边的人或东西大打出手（持续 1～10 轮）", "偏执：坚信同伴里有人要害你（持续 1～10 轮）",
              "依恋：死死抓住身边某个人或某件东西不放（持续 1～10 轮）", "昏厥：当场晕倒（持续 1～10 轮）",
              "逃跑：不顾一切地往远处跑（持续 1～10 轮）", "歇斯底里：大哭、大笑或尖叫，停不下来（持续 1～10 轮）",
              "恐惧：对眼前的东西产生恐惧症，无法靠近（持续 1～10 轮）", "躁狂：做出某种无法控制的怪异举动（持续 1～10 轮）"]}

# 逃亡是追逐，按规则不能孤注一掷；意志、幸运检定也不能
for b in S["s6-escape"]["blocks"] + S["s2-road"]["blocks"]:
    if b.get("t") == "check": b["push"] = False

# ---------- 角色卡没写的技能按规则书基础值补上（检定要用） ----------
for r in d["roles"]:
    sk = r.setdefault("skills", {})
    sk.setdefault("攀爬", 20); sk.setdefault("闪避", int(sk.get("敏捷", 50)) // 2)

# ---------- 记录 ----------
add = ["进山谷的意志检定、炸洞逃亡的三轮检定和幸运检定改成工坊检定：玩家自己掷 d100，按角色技能自动判定。",
       "理智检定（目睹农场骚乱、畸形人骨、水池怪影、异变巨树、地窖里的罗德斯、大地子宫、畸变森林）按原文的损失自动结算；与罗德斯私交深厚者多扣的部分由主持人手动补。",
       "检定按 COC 7 版成功等级判定（大成功 / 极难 / 困难 / 成功 / 失败 / 大失败）；一次失去 5 点以上理智自动过智力检定，成功则临时疯狂发作（效果表为工坊自写的十种发作，参照 7 版的即时症状）；逃亡和意志、幸运检定不能孤注一掷。",
       "母神赠礼：喝卡莫迪威士忌按困难体质、碰溪水白斑按常规体质，工坊替选了这一项的人暗骰，失败山谷共鸣 +1；瀑布攀爬按《带团心得》直接 +1。走入肉团怀抱的人山谷共鸣直接变为 7。"]
if isinstance(d.get("gaps"), list): d["gaps"] += add
else: d["gaps"] = (d.get("gaps") or "").rstrip() + "\n" + "\n".join("· " + g for g in add)
# ---------- 给人看的文字里不用「1D6 / 3d6」这种写法，一律写成「6面骰子投1次」（数值里的 "-1d3" 是给工坊算的，不改） ----------
d["pickText"] = "请各位调查员选择自己的角色"
# ---------- 开局选角色由工坊自动做（进房间 → 选角色 → 开始），第一步不再放角色列表，也不再叫大家选角色 ----------
for _s in d["steps"]:
    if _s["id"] == "s0-setup":
        _s["title"] = "序幕 · 阴雨中的山谷"
        _s["blocks"] = [b for b in _s["blocks"] if b["t"] != "roles"]
        for b in _s["blocks"]:
            if b["t"] == "say":
                b["text"] = b["text"].replace("\n\n请各位调查员选择自己的角色，并在私密角色卡背面查看完整技能与人物关系。", "")
_PAT = re.compile(r"(?<![A-Za-z0-9])(\d*)[dD](\d+)(?![A-Za-z0-9])")
_FORM = re.compile(r"^[+-]?\d*d\d+([+-]\d+)?$", re.I)
def _words(x):
    if isinstance(x, dict): return {k: _words(v) for k, v in x.items()}
    if isinstance(x, list): return [_words(v) for v in x]
    if isinstance(x, str) and not _FORM.match(x.strip()) and not x.startswith("data:"):
        return _PAT.sub(lambda m: f"{m.group(2)}面骰子投{int(m.group(1) or 1)}次", x)
    return x
d = _words(d)
json.dump(d, open(sys.argv[2] if len(sys.argv) > 2 else SRC, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok")
