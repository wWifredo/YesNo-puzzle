# -*- coding: utf-8 -*-
"""第二章 · 过往（海龟汤）移植：正式版 engine/modules/tasks.js 语义。

流程：ch2.title 转场(gate) → memory 阶段(soup) → 三个隐藏任务全完成 + 汤底宣读
→ ch2.farewell 转场(gate) → 返回（整合层接 BOSS1 大厅；本章跳过第三章）。

接口契约（与整合层一致）：
  run(ctx) 生成器；ctx.names/ctx.hp/ctx.maxhp 跨章携带；全部渲染状态写 ctx.view，
  每次 sync 前把 ctx.persp 写入 view["persp"]；交互经 ctx.ask(kind) 拿到
  story.act(action, payloadJson) 送来的 dict（{"action": ..., ...}）。
  auto_action(view) 供自动测试：按当前 view 返回下一步动作 dict 或 None。

数据唯一口径：data/ch2.json（由正式版 ch2/text.js + ch2/chapter.js 程序化抽取）。
{pc.a}/{pc.b}/{pc.c} 占位符运行时用玩家名替换；数据里不含真名。
本章没有任何奖励道具/石板（哭声任务在正式版 ch2 里本就没有）。
"""
import json
import os

PCS = ("A", "B", "C")
DATA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "ch2.json")

with open(DATA_PATH, encoding="utf-8") as f:
    D = json.load(f)

FACES = D["faces"]
TASK_ORDER = D["taskOrder"]            # ["cause", "identity", "cry"]
TASKS = D["tasks"]                     # {key: {id,title,desc,done,reveal}}
SEALED = D["sealedTasks"]              # {key: {pc: 内容} 或 {"text": 整段}}
MAXLEN = 40                            # 答案文本截断（正式版 tasks.js 同口径）


def _names(ctx):
    n = ctx.names
    if isinstance(n, dict):
        return {pc: str(n.get(pc) or n.get(pc.lower()) or pc) for pc in PCS}
    seq = list(n)
    return {pc: str(seq[i]) if i < len(seq) and seq[i] else pc for i, pc in enumerate(PCS)}


def _sub(text, names, pc=None):
    """{pc.a}/{pc.b}/{pc.c} 与单人 {pc} 占位符换名。"""
    out = str(text)
    for p in PCS:
        out = out.replace("{pc.%s}" % p.lower(), names[p])
    if pc:
        out = out.replace("{pc}", names[pc])
    return out


def _reveal_lines(task, names):
    """任务完成时的揭晓行（占位符已换名）。"""
    sealed = SEALED[task]
    if "text" in sealed:               # cry：一整段
        return [_sub(sealed["text"], names)]
    if task == "identity":             # 每人「{玩家名} —— 猫/狗/龟」
        return ["%s —— %s" % (names[pc], sealed[pc]) for pc in PCS]
    return ["%s —— %s" % (names[pc], _sub(sealed[pc], names)) for pc in PCS]


def _all_done(view):
    return all(view["tasks"][t]["done"] for t in TASK_ORDER)


# ------------------------------------------------------------------ 自动动作


def auto_action(view):
    """自动测试用：依次发布三任务 → 三人提交 → 主持人全判对 → 宣读汤底 → 继续。"""
    if not view:
        return None
    if view.get("screen") == "gate":
        return {"action": "continue"}
    if view.get("screen") != "soup":
        return None
    tasks = view.get("tasks") or {}
    for t in TASK_ORDER:
        st = tasks.get(t)
        if st and not st.get("published"):
            return {"action": "publish", "task": t}
    for t in TASK_ORDER:
        st = tasks.get(t)
        if not st or st.get("done"):
            continue
        subs = st.get("subs") or {}
        for pc in PCS:
            s = subs.get(pc)
            if s and s.get("verdict") == "wait":
                return {"action": "judge", "task": t, "pc": pc, "right": True}
        for pc in PCS:
            s = subs.get(pc)
            if not s or s.get("verdict") == "wrong":
                if view.get("actor") != pc:
                    return {"action": "setActor", "pc": pc}
                return {"action": "submit", "task": t, "text": "（自动作答）"}
    if not view.get("truth"):
        return {"action": "truth"}
    if not view.get("continued"):
        return {"action": "continue"}
    return None


# ------------------------------------------------------------------ 主流程


def run(ctx):
    names = _names(ctx)
    view = ctx.view
    hp = ctx.hp if isinstance(ctx.hp, dict) else {}
    maxhp = ctx.maxhp if isinstance(ctx.maxhp, dict) else {}

    def sync():
        view["persp"] = ctx.persp
        yield from ctx.sync()

    # ---------- ch2.title 转场 ----------
    st = D["stages"]["title"]
    view.update({
        "screen": "gate",
        "gateTitle": st["title"],
        "gateLines": [{"t": _sub(l["t"], names), "small": l["small"]} for l in st["lines"]],
        "gateBtn": st["btn"],
        "gateKey": "title",
        "continued": False,
    })
    yield from sync()
    yield from _gate(ctx, sync)

    # ---------- memory 阶段 ----------
    view.update({
        "screen": "soup",
        "faces": [_sub(t, names) for t in FACES],
        "facesShown": 0,
        "actor": "A",
        "taskOrder": list(TASK_ORDER),
        "party": [{"id": pc, "name": names[pc],
                   "hp": hp.get(pc, maxhp.get(pc, 0)), "max": maxhp.get(pc, 0)} for pc in PCS],
        "tasks": {t: {"published": False, "done": False,
                      "title": TASKS[t]["title"],
                      "desc": _sub(TASKS[t]["desc"], names),
                      "doneText": TASKS[t]["done"],
                      "subs": {}} for t in TASK_ORDER},
        "reveals": [],
        "truth": "",
        "truthTitle": D["truthTitle"],
        "canContinue": False,
        "continued": False,
        "hostRef": {
            "rules": D["host"]["rules"],
            "common": D["host"]["common"],
            "byPc": {pc: D["host"]["byPc"][pc] for pc in PCS},
            "taskGuide": D["host"]["taskGuide"],
            "callbacks": D["host"]["callbacks"],
        },
        "hostRead": [{"t": r["t"], "p": _sub(r["p"], names),
                      "note": _sub(r["note"], names)} for r in D["read"]],
    })
    yield from sync()
    yield from ctx.big("第二章 · 过往", "")
    # 汤面逐段浮现：逻辑逐段推进，已显示段不重播（QML 只给新行加动画）
    for i in range(len(FACES)):
        view["facesShown"] = i + 1
        yield from sync()
        yield from ctx.pause(110)

    # ---------- 任务问答循环（线下语音提问不上屏，这里只管发布/答题/判定） ----------
    while True:
        a = yield from ctx.ask("ch2")
        if not isinstance(a, dict):
            continue
        act = a.get("action")
        task = str(a.get("task") or "").replace("task.", "")

        if act == "setActor":
            pc = str(a.get("pc") or "").upper()
            if pc in PCS:
                view["actor"] = pc
                yield from sync()

        elif act == "publish":
            stt = view["tasks"].get(task)
            if stt and not stt["published"] and not stt["done"]:
                stt["published"] = True
                yield from ctx.log(stt["title"], "cast")
                yield from sync()

        elif act == "submit":
            stt = view["tasks"].get(task)
            pc = str(a.get("pc") or view["actor"]).upper()
            if stt and stt["published"] and not stt["done"] and pc in PCS:
                cur = stt["subs"].get(pc)
                if not cur or cur["verdict"] == "wrong":
                    text = str(a.get("text") or "").strip()[:MAXLEN]
                    if text:
                        stt["subs"][pc] = {"text": text, "verdict": "wait"}
                        yield from sync()

        elif act == "judge":
            stt = view["tasks"].get(task)
            pc = str(a.get("pc") or "").upper()
            s = stt["subs"].get(pc) if stt else None
            if s and s["verdict"] == "wait":
                right = bool(a.get("right"))
                s["verdict"] = "right" if right else "wrong"
                if right:
                    yield from ctx.log(_sub(D["judged"]["right"], names, pc), "good")
                else:
                    yield from ctx.log(D["judged"]["wrong"], "bad")
                if right and all(stt["subs"].get(p, {}).get("verdict") == "right" for p in PCS):
                    stt["done"] = True
                    view["reveals"].append({
                        "task": task,
                        "title": stt["doneText"],
                        "lines": _reveal_lines(task, names),
                    })
                    yield from ctx.log(stt["doneText"], "good")
                    yield from ctx.banner(stt["doneText"])
                yield from sync()

        elif act == "truth":
            if _all_done(view) and not view["truth"]:
                view["truth"] = _sub(D["truth"], names)
                view["canContinue"] = True
                for line in view["truth"].split("\n"):
                    yield from ctx.log(line, "narr")
                yield from ctx.banner(D["truthTitle"])
                yield from sync()

        elif act == "continue":
            if view["canContinue"]:
                view["continued"] = True
                break

    # ---------- ch2.farewell 转场 ----------
    st = D["stages"]["farewell"]
    view.update({
        "screen": "gate",
        "gateTitle": "",
        "gateLines": [{"t": _sub(l["t"], names), "small": l["small"]} for l in st["lines"]],
        "gateBtn": st["btn"],
        "gateKey": "farewell",
        "continued": False,
    })
    yield from sync()
    yield from _gate(ctx, sync)


def _gate(ctx, sync):
    """转场屏：等 story.act("continue") 才往下走。"""
    while True:
        a = yield from ctx.ask("gate")
        if isinstance(a, dict) and a.get("action") == "continue":
            return
        yield from sync()
