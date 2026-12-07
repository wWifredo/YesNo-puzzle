# -*- coding: utf-8 -*-
"""BOSS2 · 百变小鹦（默契问答）——纯答题关，没有技能栏、没有技能/道具使用环节。

数据：data/boss2.json（从正式版 running-man-main2 ch4/chapter.js + text.js 程序化抽取）。
规则照正式版 engine/modules/combat/quiz.js 语义：
  - 小鹦生命 5；三名存活玩家每题各自作答，点选→点「确定」才提交，提交后不可改。
  - 抽题：第一题必普通题；普通池 = daily / truth(非 wild) / brain，加权随机（daily 权重 3、其余 1）；
    自上道穿插题后出满 2 道普通题，下一题为穿插位，在 wild / know 两类里随机选一类出；
    wild 每场最多 3、know 每场最多 4（两上限独立）；一局内不重复；两池都空则洗牌重抽
    （used 清空、上限计数不清零）。
  - 揭晓：有两个答案一样时先亮那两个、不一样的最后亮，逐个浮现。
  - 全同 → 小鹦生命 −1；不一致 → 全体各 −1（逐人写进正文 log）。
  - know 题结算后进百科卡阶段，只有主持人能翻页。
  - 任一玩家生命 ≤0 → 立即判负（anyDeathLose）；小鹦生命 ≤0 → 胜利。
正式版 ch4 的 boss2.agree / boss2.bear 均为空数组，本关不挂接任何技能效果。
"""
import json
import os

PCS = ("A", "B", "C")
_DATA_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                          "data", "boss2.json")
with open(_DATA_PATH, encoding="utf-8") as _f:
    DATA = json.load(_f)

BANK = DATA["bank"]
BY_ID = {q["id"]: q for q in BANK}
CFG = DATA["config"]
COMBAT = DATA["combat"]
STAGES = DATA["stages"]
FOE_MAX = CFG["foeHp"]

_AUTO_MODE = "same"   # auto_action 的作答模式："same" 全答一致 / "differ" 故意不一致


def set_auto_mode(mode):
    global _AUTO_MODE
    _AUTO_MODE = mode


# ---------------------------------------------------------------- 抽题（照 quiz.js advance 的 pick 逻辑）

def new_draw_state():
    return {"used": [], "wild": 0, "know": 0, "gap": 0}


def _is_inter(q):
    return bool(q.get("wild")) or q["cat"] == "know"


def draw_question(st, rng):
    """抽一题并更新 st（used/wild/know/gap 就地修改）。返回 (题目 dict, 是否发生了洗牌重抽)。"""
    wild_max = CFG["wildMax"]
    know_max = CFG["knowMax"]

    def capped(q):
        return (q.get("wild") and st["wild"] >= wild_max) or \
               (q["cat"] == "know" and st["know"] >= know_max)

    def pick_inter(inter):
        kinds = []
        if any(q.get("wild") for q in inter):
            kinds.append("wild")
        if any(q["cat"] == "know" for q in inter):
            kinds.append("know")
        kind = kinds[int(rng.random() * 2)] if len(kinds) == 2 else kinds[0]
        pool = [q for q in inter if (q.get("wild") if kind == "wild" else q["cat"] == "know")]
        st["gap"] = 0
        return pool[int(rng.random() * len(pool))]

    def pick():
        ordinary = [q for q in BANK if not _is_inter(q) and q["id"] not in st["used"]]
        inter = [q for q in BANK if _is_inter(q) and not capped(q) and q["id"] not in st["used"]]
        if st["gap"] >= 2 and inter:
            return pick_inter(inter)
        if ordinary:
            weight = lambda x: 3 if x["cat"] == "daily" else 1
            r = rng.random() * sum(weight(x) for x in ordinary)
            q = ordinary[-1]
            for x in ordinary:
                r -= weight(x)
                if r < 0:
                    q = x
                    break
            st["gap"] += 1
            return q
        if inter:
            return pick_inter(inter)
        return None

    reshuffled = False
    q = pick()
    if q is None:
        reshuffled = True
        st["used"] = []
        q = pick() or BANK[int(rng.random() * len(BANK))]
    st["used"].append(q["id"])
    if q.get("wild"):
        st["wild"] += 1
    if q["cat"] == "know":
        st["know"] += 1
    return q, reshuffled


# ---------------------------------------------------------------- 小工具

def _names(ctx):
    n = ctx.names
    if isinstance(n, dict):
        return {pc: n.get(pc) or pc for pc in PCS}
    seq = list(n)
    return {pc: seq[i] if i < len(seq) else pc for i, pc in enumerate(PCS)}


def _fmt(text, **kw):
    out = text
    for k, v in kw.items():
        out = out.replace("{" + k + "}", str(v))
    return out


def _sync(ctx):
    ctx.view["persp"] = ctx.persp
    yield from ctx.sync()


def _party(ctx, names):
    return [{"id": pc, "name": names[pc], "hp": max(0, ctx.hp[pc]), "max": ctx.maxhp[pc]}
            for pc in PCS]


# ---------------------------------------------------------------- 自动测试

def auto_action(view, mode=None):
    """自动测试驱动：按 view 当前状态给出下一步 act 的 dict（无事可做返回 None）。

    mode="same"（默认）→ 答题全员选同一项（赢的路径）；mode="differ" → B 故意选不同项。
    也可用 set_auto_mode() 预设；显式参数优先。
    """
    mode = mode or _AUTO_MODE
    screen = view.get("screen")
    if screen == "gate":
        return {"action": "next"}
    if screen != "quiz":
        return None
    phase = view.get("phase")
    if phase in ("intro", "shown"):
        return {"action": "next", "role": "host"}
    if phase == "baike":
        return {"action": "next", "role": "host"}
    if phase == "ask":
        answers = view.get("answers") or {}
        opts = view.get("options") or []
        for pc in PCS:
            if answers.get(pc) is None:
                if mode == "differ" and pc == "B" and len(opts) >= 2:
                    return {"action": "answer", "pc": pc, "opt": 1}
                return {"action": "answer", "pc": pc, "opt": 0}
        return None
    return None


# ---------------------------------------------------------------- 转场屏

def _gate(ctx, key, bg_asset):
    """gate 转场：screen='gate'，等 UI 的 next 才继续。"""
    st = STAGES[key]
    v = ctx.view
    v["screen"] = "gate"
    v["gateId"] = "ch4.b2." + key
    v["gateBtn"] = st.get("btn", "")
    v["gateBg"] = bg_asset
    v["gateLines"] = st.get("all", [])
    lines = [x["t"] for x in st.get("all", []) if x.get("t")]
    if lines:
        yield from ctx.big(lines[0], lines[1] if len(lines) > 1 else "")
    yield from _sync(ctx)
    while True:
        a = yield from ctx.ask("gate")
        if (a or {}).get("action") in ("next", "continue"):
            return


def _ending(ctx):
    """结局1 · 疯人院：图先进场（view 先行 sync），再逐行出全文。"""
    fell = STAGES["fell"]
    v = ctx.view
    v["screen"] = "ending"
    v["ending"] = fell.get("ending", {})
    v["endingLines"] = []
    yield from ctx.big(fell["ending"].get("title", ""), fell["ending"].get("sub", ""))
    yield from _sync(ctx)
    yield from ctx.pause(600)
    lines = []
    for item in fell.get("all", []):
        lines.append(item)
        v["endingLines"] = list(lines)
        yield from _sync(ctx)
        yield from ctx.pause(120)


# ---------------------------------------------------------------- 主流程

def run(ctx):
    names = _names(ctx)
    v = ctx.view
    say, sys_, cast = COMBAT["say"], COMBAT["sys"], COMBAT["cast"]

    yield from _gate(ctx, "title", "boss2-throne.jpg")
    yield from _gate(ctx, "intro", "boss2-parrot.jpg")

    foe_hp = FOE_MAX
    st = new_draw_state()
    v["screen"] = "quiz"
    v["foeHp"] = foe_hp
    v["foeMax"] = FOE_MAX
    v["foeName"] = COMBAT["foe"]["name"]
    v["party"] = _party(ctx, names)
    v["phase"] = "intro"
    v["round"] = 0
    v["answers"] = {}
    v["shown"] = {}
    v["lastResult"] = ""
    v["baike"] = None
    v["question"] = None
    yield from _sync(ctx)
    for line in say["open"]:
        yield from ctx.log(line, "narr")
    yield from _wait_next(ctx, host_only=False)

    while True:
        q, reshuffled = draw_question(st, ctx.rng)
        if reshuffled:
            yield from ctx.log(sys_["reshuffle"], "sys")
        rnd = v["round"] + 1
        v["round"] = rnd
        v["phase"] = "ask"
        v["cur"] = q["id"]
        v["cat"] = q["cat"]
        v["question"] = {"id": q["id"], "q": q["q"], "options": q["options"],
                         "no": rnd}
        v["options"] = q["options"]
        answers = {}
        v["answers"] = {}
        v["shown"] = {}
        v["lastResult"] = ""
        v["baike"] = None
        yield from ctx.log(_fmt(say["ask"], n=rnd), "narr")
        yield from _sync(ctx)

        # ---- 作答：逐个收 act("answer", {pc, opt})，提交后不可改 ----
        while len(answers) < len(PCS):
            a = yield from ctx.ask("quiz")
            if not a or a.get("action") != "answer":
                continue
            pc, opt = a.get("pc"), a.get("opt")
            if pc not in PCS or pc in answers:
                continue
            if not isinstance(opt, int) or not (0 <= opt < len(q["options"])):
                continue
            answers[pc] = opt
            v["answers"] = dict(answers)
            yield from ctx.log(_fmt(cast["answered"], pc=names[pc]), "cast")
            yield from _sync(ctx)

        # ---- 揭晓：有多数先亮多数，逐个浮现 ----
        counts = {}
        for pc in PCS:
            counts[answers[pc]] = counts.get(answers[pc], 0) + 1
        maj = next((k for k, c in counts.items() if c >= 2), None)
        if maj is None:
            order = list(PCS)
        else:
            order = [pc for pc in PCS if answers[pc] == maj] + \
                    [pc for pc in PCS if answers[pc] != maj]
        shown = {}
        for pc in order:
            shown[pc] = answers[pc]
            v["shown"] = dict(shown)
            yield from ctx.banner(f"{names[pc]} · {q['options'][answers[pc]]}")
            yield from _sync(ctx)
            yield from ctx.pause(700)

        same = len(set(answers.values())) == 1
        dead = None
        if same:
            foe_hp -= 1
            v["foeHp"] = max(0, foe_hp)
            v["lastResult"] = "same"
            yield from ctx.log(say["same"], "narr")
            yield from ctx.log(_fmt(cast["same"], n=1, left=max(0, foe_hp)), "cast")
        else:
            v["lastResult"] = "differ"
            yield from ctx.log(say["differ"], "narr")
            yield from ctx.log(cast["differ"], "cast")
            for pc in PCS:
                ctx.hp[pc] -= 1
                yield from ctx.log(_fmt(sys_["lost"], pc=names[pc], n=1), "sys")
            v["party"] = _party(ctx, names)
        yield from _sync(ctx)
        yield from ctx.pause(500)

        # ---- 死亡判定（任一倒下即判负）----
        for pc in PCS:
            if ctx.hp[pc] <= 0:
                dead = pc
                break
        if dead is not None:
            yield from ctx.log(_fmt(say["down"], pc=names[dead]), "narr")
            yield from ctx.log(_fmt(cast["down"], pc=names[dead]), "cast")
            yield from _gate(ctx, "lost", "boss2-throne.jpg")
            yield from _ending(ctx)
            return "lose"

        # ---- 胜利判定 ----
        if foe_hp <= 0:
            yield from _gate(ctx, "won", "boss2-throne.jpg")
            yield from _gate(ctx, "pass", "boss2-throne.jpg")
            v["screen"] = "clear"
            v["clear"] = STAGES["clear"]
            yield from ctx.big(STAGES["clear"]["ending"]["title"],
                               STAGES["clear"]["ending"].get("sub", ""))
            yield from _sync(ctx)
            return "win"

        # ---- 百科卡 / 等待下一题 ----
        if q["cat"] == "know":
            v["phase"] = "baike"
            v["baike"] = {"q": q["q"],
                          "answerText": q["options"][q["answer"]],
                          "baike": q.get("baike", ""),
                          "baikeSrc": q.get("baikeSrc", "")}
            yield from _sync(ctx)
            yield from _wait_next(ctx, host_only=True)
        else:
            v["phase"] = "shown"
            yield from _sync(ctx)
            yield from _wait_next(ctx, host_only=False)


def _wait_next(ctx, host_only):
    """等推进：主持人 act('next') 直接过；非 host_only 时三名玩家各 act('ready',{pc}) 全到也过。
    host_only（百科卡阶段）只有带 host 身份的 next 能翻页。"""
    ready = set()
    while True:
        a = yield from ctx.ask("quiz")
        if not a:
            continue
        is_host = ctx.persp == "host" or a.get("role") == "host" or a.get("persp") == "host"
        if a.get("action") == "next":
            if is_host:
                return
            if host_only:
                continue  # 百科卡阶段：玩家点不动
            # 玩家的「下一题」照 quiz.next 语义 = 给自己记 ready
            pc = a.get("pc")
            if pc in PCS:
                ready.add(pc)
                if len(ready) >= len(PCS):
                    return
            continue
        if not host_only and a.get("action") == "ready":
            pc = a.get("pc")
            if pc in PCS:
                ready.add(pc)
                if len(ready) >= len(PCS):
                    return
