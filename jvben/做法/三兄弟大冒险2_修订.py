"""《三兄弟大冒险2》修订：在原剧本包上做结构修改。
usage: python3 jvben/做法/三兄弟大冒险2_修订.py [jvben/三兄弟大冒险2.jbs]

改了什么：
- 第三幕三人的个人路线：不再让主持人在左边手动「进度移到这里」，改成由那个玩家在手机上选方向（by + goto），
  每道个人题只发给这个玩家，答完自动出下一道；领悟的技能、得到的道具直接进角色卡（items），效果写在说明里。
- 有前提的选项（蓝水晶、粒子炮需要高压水炮）写成条件，不满足时变灰并说明原因；合成（忍者勋章 + 最高龟格）自动判断。
- 三个领主有血条（foe），玩家手机上能看到；百变小鹦的 20 道默契题自动判断「全一样 / 不一样」并扣血，答完自动出下一题。
- 每个领主战结束由主持人点「打赢了 / 全员倒下」，自动去对应结局；个人结局卡按走到的结局给，不再按血量瞎配。
- 清理玩家能看到的地方里的整理备注（「触发后推送」「请主持人……」等）。
只能在修订前的剧本包上运行；已经修订过的（顶层有 "rev": 2）会直接跳过。
"""
import json, re, sys, copy

SRC = sys.argv[1] if len(sys.argv) > 1 else "jvben/三兄弟大冒险2.jbs"
d = json.load(open(SRC, encoding="utf-8"))
if d.get("rev", 0) >= 2: print("已经修订过，跳过"); sys.exit(0)
d["rev"] = 2
steps = {s["id"]: s for s in d["steps"]}
items = d.setdefault("items", {})
ROLE = {"cat": "天一", "tur": "包子", "dog": "二木"}

def blocks(sid, t=None): return [b for b in steps[sid]["blocks"] if t is None or b["t"] == t]
def drop(sid, pred): steps[sid]["blocks"] = [b for b in steps[sid]["blocks"] if not pred(b)]

# ---------- 第三幕：个人路线 ----------
GAIN = re.compile(r"(领悟|获得|持有)\s*([A-Z]+)?\s*级?\s*(技能|道具|形态)：【(.+?)】(?:\s*[（(]效果：(.+?)[）)])?")
def effect_of(text, name):
    m = re.search(r"【" + re.escape(name) + r"】[\s\S]*?效果[^：]*：([\s\S]+?)(?:\n获得|\n领悟|\n\n|$)", text)
    if m: return m.group(1).strip()
    m = re.search(r"【" + re.escape(name) + r"】（效果：(.+?)）", text)
    return m.group(1).strip() if m else ""
for sid, s in steps.items():
    if not re.match(r"a3-(cat|tur|dog)[1-9]$", sid): continue
    who = ROLE[sid[3:6]]
    for b in s["blocks"]:
        if b["t"] != "choice": continue
        b.pop("ask", None); b["by"] = who; b["mode"] = "each"
        for o in b["options"]:
            o["label"] = re.sub(r"（★前提：需要拥有「(.+?)」(开启)?）", "", o["label"]).strip()
            for oc in o["outcomes"]:
                got = []
                for verb, grade, kind, name in [m[:4] for m in GAIN.findall(oc["text"])]:
                    eff = effect_of(oc["text"], name)
                    if eff.count("）") > eff.count("（"): eff = eff[::-1].replace("）", "", 1)[::-1]
                    if "效果 2" in eff and not eff.startswith("效果 1"): eff = "效果 1：" + eff
                    items.setdefault(name, {"kind": "道具" if kind == "道具" else "技能", "desc": f"{grade + ' 级' if grade else ''}{'道具' if kind == '道具' else '技能' if kind == '技能' else '形态'}。{eff}".strip()})
                    got.append(name)
                if got: oc["gain"] = got if len(got) > 1 else got[0]

# 小铃铛：时光机一开始就有（两种回答都拿到）
for o in blocks("a3-cat3", "choice")[0]["options"]:
    for oc in o["outcomes"]: oc["gain"] = "时光机"
items["时光机"] = {"kind": "道具", "desc": "SSS 级一次性道具。回到战斗开始前那一刻，重新开始本场战斗。"}
# 小铃铛第 3 题：送出去一件、自己留另一件
q3 = blocks("a3-cat3", "choice")[2]
q3["options"][0]["label"] = "A. 把放大缩小灯送给小雄"
q3["options"][1]["label"] = "B. 把任意门送给小雄"
drop("a3-cat3", lambda b: b["t"] == "note" and "第 3 题原文" in b.get("text", ""))

# 水炮龟：蓝水晶、粒子炮要先有高压水炮
for q, oi in ((1, 2), (2, 0)):
    o = blocks("a3-tur2", "choice")[q]["options"][oi]
    o["if"] = {"has": "高压水炮"}; o["why"] = "要在第 1 题选「尝试使用自己背后那两根大炮」领悟「高压水炮」，才能用这种强化。"
drop("a3-tur2", lambda b: b["t"] == "note" and "前提检查" in b.get("text", ""))

# 忍者龟：忍者勋章 + 最高龟格 → 自动合成
med = blocks("a3-tur1", "choice")[2]["options"][3]
base = med["outcomes"][0]
txt = base["text"]; plain, combo = txt.split("\n\n★ 合成判定：")
med["outcomes"] = [
    {"who": "包子", "when": {"has": "最高龟格"}, "tag": "已有最高龟格", "text": plain + "\n\n勋章与你的「最高龟格」产生了共鸣，合成为 SSSSS 道具【至高忍者·最强忍者证明】！\n" + combo.split("\n", 1)[1],
     "gain": "至高忍者·最强忍者证明", "lose": ["忍者勋章", "最高龟格"]},
    {"who": "包子", "text": plain, "gain": "忍者勋章"}]
items["至高忍者·最强忍者证明"] = {"kind": "道具", "desc": "SSSSS 级道具（忍者勋章 + 最高龟格合成）。效果 1：受到伤害时判定，50% 概率本次伤害减免（领主战最终关卡无效）。效果 2：阵亡时判定，50% 概率不死（领主战最终关卡无效）。效果 3：领主战最终关卡，每轮判定获胜时奖励翻倍。"}
for b in blocks("a3-tur1", "note"):
    b["text"] = b["text"].replace("• 若包子在第 2 题选 C 获得【呼朋唤友】", "• 包子的【呼朋唤友】").replace("，且猫咪天一此前已拥有「创意工坊 / 挥金如土」等与龟同出战效果，请手动为天一与包子各 +2 生命值。", "：若天一已有「创意工坊 / 挥金如土」这类同出战效果，给天一和包子各 +2 生命值（角色卡上看得到两人有什么）。")

# 第三类接触：第 3 题按前两题的形态自动配
dog2 = blocks("a3-dog2", "choice")
core = dog2[2]; mixed = core["options"][3]["outcomes"][0]
FORM = [("重型卡车", "天幕战甲"), ("超级跑车", "第二引擎"), ("巨型炮台", "粒子光束炮")]
newopts = []
for i, (o, (f1, f2)) in enumerate(zip(core["options"][:3], FORM)):
    oc = o["outcomes"][0]
    newopts.append({"label": "ABC"[i] + ". " + o["label"].split(". ", 1)[1].replace("（原版搭配）", ""), "outcomes": [
        dict(oc, when={"all": [{"has": f1}, {"has": f2}]}, tag="前两次都选了" + f1[:2]),
        {"who": "二木", "text": mixed["text"], "gain": "卡尔斯纳米核心·特殊混搭"}]})
core["options"] = newopts
core["prompt"] = core["prompt"].rstrip("：:") + "（和前两次的形态一致时，核心会完美融合）："
drop("a3-dog2", lambda b: b["t"] == "note")
steps["a3-dog2"]["blocks"].append({"t": "note", "text": "【超级跑车】第 1 题选了超级跑车的话，到最终关卡前二木的生命值上限固定为 1，后面加血不要超过 1。\n【卡尔斯纳米核心】第 3 题选的形态和前两题一致才是原版效果，否则是「特殊混搭」（原文没写效果，由主持人临场决定）。"})

# 每个人选方向：由那个玩家在手机上选，选完自动去对应路线
FORK = {"a3-cat0": ("天一", [("一、打铁还需自身硬，你决定学习功夫", "a3-cat1"), ("二、有钱能使鬼推磨，你决定自主创业", "a3-cat2"), ("三、加入光荣的进化吧，你决定改造身体", "a3-cat3")]),
        "a3-tur0": ("包子", [("一、打铁还需自身硬，你决定学习功夫", "a3-tur1"), ("二、加入光荣的进化吧，你决定改造身体", "a3-tur2"), ("三、有钱能使鬼推磨，你决定自主创业", "a3-tur3")]),
        "a3-dog0": ("二木", [("一、游历天下，寻仙问道", "a3-dog1"), ("二、第三类接触", "a3-dog2")])}
for sid, (who, opts) in FORK.items():
    drop(sid, lambda b: b["t"] in ("note", "choice"))
    steps[sid]["blocks"].append({"t": "choice", "by": who, "mode": "each", "prompt": f"{who}，这两年你打算怎么度过？",
        "options": [{"label": lab, "goto": to, "outcomes": [{"who": who, "text": "你做出了决定。"}]} for lab, to in opts]})
    steps[sid].pop("next", None)
for b in blocks("a3-cat1", "note") + blocks("a3-cat2", "note"):
    b["text"] = b["text"].replace("点击选项下方「天一」按钮，会自动为其增减生命值并将技能卡片私发保存至天一的手机！", "天一在手机上答完，生命值和技能自动结算，技能进他的角色卡。")
drop("a3-cat1", lambda b: b["t"] == "note" and "自动结算" in b.get("text", ""))
for b in blocks("a3-cat2", "note"):
    b["text"] = "【十全大补丹】默认按猫咪（动物身份）直接 +4 生命值；如果玩家想留着转给别人用，在角色栏手动把这 4 点调回去。"

# ---------- 第一幕 ----------
for b in blocks("a1-1", "clue"):
    if b["title"].startswith("小房间布局"):
        b["title"] = "衣柜后的小房间"; b["explain"] = "包子碰衣柜（衣柜+龟）后推送这条。\n" + b.get("explain", "")
for b in blocks("a1-1", "note"):
    b["text"] = b["text"].replace("（可点上方「推送」发送小房间布局）", "（这时推送「衣柜后的小房间」线索）")
# 藏匿：每轮只问藏哪；一次没被打中 +3 按人点
for b in blocks("a1-2", "choice"):
    for o in b["options"]:
        place = o["label"].split(". ", 1)[1]
        o["outcomes"] = [{"who": "*", "text": f"你屏住呼吸，藏进了「{place}」。"}]
steps["a1-2"]["blocks"] = [b for b in steps["a1-2"]["blocks"] if not (b["t"] == "effect" and "大满贯" in b.get("label", ""))]
i = next(k for k, b in enumerate(steps["a1-2"]["blocks"]) if b["t"] == "say" and b["text"].startswith("结束语"))
for who in ("二木", "包子", "天一"):
    steps["a1-2"]["blocks"].insert(i, {"t": "effect", "who": who, "label": f"{who}一次都没被打中 · 生命值 +3", "d": {"hp": 3}}); i += 1
for b in blocks("a1-2", "note"):
    b["text"] = b["text"].replace("（可直接给各幸存达人手动 +3 或用上方效用块）", "（点下面对应玩家的「生命值 +3」）")

# ---------- 第四幕：领主战 ----------
def verdict(sid, win, win_to, lose, lose_to, lose_flag, win_flag=None, extra=None):
    opts = [{"label": win, "goto": win_to, "outcomes": [dict({"text": ""}, **({"flag": win_flag} if win_flag else {}))]},
            {"label": lose, "goto": lose_to, "outcomes": [{"text": "", "flag": lose_flag}]}] + (extra or [])
    steps[sid]["blocks"].append({"t": "choice", "mode": "host", "prompt": "这一关打完了吗？按实际情况点一个：", "options": opts})
    steps[sid].pop("next", None)

# 鼠鼠大王
s = steps["a4-1"]
s["blocks"].insert(1, {"t": "foe", "name": "鼠鼠大王", "hp": 6, "half": True, "desc": "地下八英尺的王，万鼠膜拜。"})
holes = blocks("a4-1", "choice")[0]
holes["mode"] = "each"
holes["prompt"] = "出战的玩家：你要攻击几号洞？（这一轮没出战的选「不出战」）"
holes["options"] = [{"label": f"洞口 {k}", "outcomes": [{"who": "*", "text": f"你朝「洞口 {k}」发起了攻击！"}]} for k in range(1, 6)] + [{"label": "不出战", "outcomes": [{"who": "*", "text": "这一轮你在场下观战。"}]}]
s["blocks"] = [b for b in s["blocks"] if b["t"] != "effect"]
k = s["blocks"].index(holes) + 1
for blk in ({"t": "effect", "label": "A 击中鼠鼠大王 · 鼠鼠大王 -1", "foe": {"鼠鼠大王": -1}, "who": []},
            {"t": "effect", "label": "B 巧克力酱 · 天一、二木 生命值 -1", "who": ["天一", "二木"], "d": {"hp": -1}},
            {"t": "effect", "label": "C 囤货区 · 全体生命值 +1", "who": "全员", "d": {"hp": 1}}):
    s["blocks"].insert(k, blk); k += 1
for b in blocks("a4-1", "note"):
    b["text"] = b["text"].replace("【操作提示】仅 1～2 人出战时，待出战玩家选好洞口后直接点「按投票结果生效」即可；每回合重新洗洞后点「清空投票」可继续下一轮攻击。", "【操作提示】出战玩家在手机上选洞口，你揭晓那个洞里是什么，点下面对应的效果（A 扣鼠鼠大王血、B 巧克力、C 囤货）；D、E 在角色栏给对应的人扣血。每一轮重新洗洞后点「清空作答」，大家再选一次。").replace("※ 若全员均在此关阵亡，请在左侧跳至「结局零：亡于鼠鼠大王」！", "打完点最下面「打赢了 / 全员倒下」，会自动去下一关或结局零。")
verdict("a4-1", "打赢了：鼠鼠大王倒下", "a4-2", "全员倒下", "e-0", "结局0")

# 百变小鹦：默契题
s = steps["a4-2"]
s["blocks"] = [b for b in s["blocks"] if b["t"] != "effect"]
s["blocks"].insert(1, {"t": "foe", "name": "百变小鹦", "hp": 4, "desc": "百鸟之王、哲学家，最看重团队默契。"})
for b in blocks("a4-2", "choice"):
    for o in b["options"]: o.pop("outcomes", None)
    b["same"] = {"text": "你们的答案完全一致！百变小鹦被你们的默契震住了。", "foe": {"百变小鹦": -1}}
    b["diff"] = {"text": "你们的答案不一样……百变小鹦得意地拍着翅膀。", "d": {"hp": -1}, "all": True}
    b["stop"] = {"foe": "百变小鹦", "lte": 0}
for b in blocks("a4-2", "note"):
    b["text"] = b["text"].replace("（已全内置为手机秘密作答题，依次点「发布题目（玩家作答）」即可！）", "（点第 1 题的「发布题目」，大家都答完会自动判断一致 / 不一致并结算，接着自动出下一题；百变小鹦血量归零就停）").replace("（点「全员-1」后帮其加回 1 血即可）", "（自动扣完后在角色栏给他加回 1 血）").replace("※ 若全员阵亡于本关，请在左侧跳至「结局 1：疯人院」！击败百变小鹦后点「下一步」进第三关卡（最终关卡）！", "打完点最下面「打赢了 / 全员倒下」。")
verdict("a4-2", "打赢了：百变小鹦倒下", "a4-3", "全员倒下", "e-1", "结局1")

# 三神
s = steps["a4-3"]
for b in blocks("a4-3", "clue"):
    b["explain"] = "把赔率表推送给大家方便下注。第 11 轮 4 点直接死；第 13、14 轮投两颗六面骰（玩家手机上选「自定义」选骰子面数和投几次）。线上玩建议另备纸笔记筹码总量。"
for b in blocks("a4-3", "choice"):
    for o in b["options"]:
        for oc in o.get("outcomes", []):
            oc["text"] = re.sub(r"（若天一拥有.+?）", "", oc["text"])
for b in blocks("a4-3", "note"):
    b["text"] = b["text"].replace("※ 结果分支：若超过 15 回合仍未达标或筹码归 0 → 请点左侧【结局 2：我也永远爱你（e-2）】；若挑战成功 → 直接点「下一步」进入【结局 3：再一次奔向你（e-3a）】！", "打完点最下面「挑战成功 / 挑战失败」，自动去对应结局。")
verdict("a4-3", "挑战成功：15 轮内超过目标", "e-3a", "挑战失败：超过 15 轮或筹码归零", "e-2", "结局2", win_flag="结局3")

# 结局：走到哪个结局就发哪张个人卡
for sid, nxt in (("e-0", "a4-mvp"), ("e-1", "a4-mvp"), ("e-2", "a4-mvp"), ("e-3b", "a4-mvp")): steps[sid]["next"] = nxt
E = d["endings"]
for who, tiers in E["byRole"].items():
    keep = [t for t in tiers if not t["title"].startswith("阵亡")]
    for t in keep:
        t.pop("min", None); t.pop("max", None)
        for k in ("3", "2", "1"):
            if t["title"].startswith(f"结局 {k}"): t["when"] = {"used": f"结局{k}"}
    keep.append({"when": {"used": "结局0"}, "title": "结局零 · 亡于鼠鼠大王", "text": "牛，为你点赞！"})
    E["byRole"][who] = keep
for b in blocks("a4-mvp", "note"):
    b["text"] = re.sub(r"· 可点击上方「结局」卡片中对应的结局分页（结局 0 / 1 / 2 / 3），私发给每位玩家的专属回顾卡。", "· 上面「结局」卡片已按你们走到的结局选好，点「全部私发」发给每位玩家。", b["text"])
for b in blocks("e-0", "note"): b["text"] = "全员在第一关卡「鼠鼠大王」倒下时到这里。点「下一步」进入落幕寄语。"

# ---------- 记录 ----------
for k in [k for k, v in items.items() if v.get("kind") == "技能" and not v.get("desc")]: items[k]["desc"] = "技能。"
add = []
for g in ["第三幕三人的个人路线由该玩家在手机上选方向、逐题作答（只发给他本人），技能与道具自动进角色卡；效果写在说明里，大多数效果仍由主持人在领主战里执行。",
          "第三类接触第 3 题：前两题形态一致时给原版核心，不一致给「特殊混搭」（原文没写效果）。",
          "领主战的胜负由主持人按实际情况裁定（打赢了 / 全员倒下），个人结局卡按走到的结局发。"]:
    add.append(g)
if isinstance(d.get("gaps"), list): d["gaps"] += [g for g in add if g not in d["gaps"]]
else: d["gaps"] = (d.get("gaps") or "").rstrip() + "\n" + "\n".join("· " + g for g in add if g not in (d.get("gaps") or ""))

# ---------- 给人看的文字里不用「1D6 / 3d6」这种写法，一律写成「6面骰子投1次」（数值里的 "-1d3" 是给工坊算的，不改） ----------
# ---------- 开局选角色由工坊自动做（进房间 → 选角色 → 开始），第一步不再放角色列表，也不再叫大家选角色 ----------
for _s in d["steps"]:
    if _s["id"] == "a1-0":
        _s["title"] = "序幕 · 醒来"
        _s["blocks"] = [b for b in _s["blocks"] if b["t"] != "roles"]
        for b in _s["blocks"]:
            if b["t"] == "say":
                b["text"] = b["text"].replace("\n\n请各位调查员选择自己的角色，并在私密角色卡背面查看完整技能与人物关系。", "\n\n翻开你的角色卡背面，看看自己的技能和人物关系。")
_PAT = re.compile(r"(?<![A-Za-z0-9])(\d*)[dD](\d+)(?![A-Za-z0-9])")
_FORM = re.compile(r"^[+-]?\d*d\d+([+-]\d+)?$", re.I)
def _words(x):
    if isinstance(x, dict): return {k: _words(v) for k, v in x.items()}
    if isinstance(x, list): return [_words(v) for v in x]
    if isinstance(x, str) and not _FORM.match(x.strip()) and not x.startswith("data:"):
        return _PAT.sub(lambda m: f"{m.group(2)}面骰子投{int(m.group(1) or 1)}次", x)
    return x
d = _words(d)
out = sys.argv[2] if len(sys.argv) > 2 else SRC
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", out, len(items), "items")
