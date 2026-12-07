# -*- coding: utf-8 -*-
"""回合流程（事件生成器主循环）与视角快照。

mode: "player" = 真人操控三名玩家、鼠王 AI；"host" = 玩家 AI、真人操控鼠王。
可见性按视角分开计算（总纲：可见性在服务层按视角下发）：
  敌方可见 = 主持人视角 或 已暴露 或 本回合被侦查到
  玩家可见 = 玩家视角 或 已暴露 或 高亮中
"""
from . import data
from .data import ORDER
from .engine import ev_log, ev_slog, ev_sync, ev_banner, ev_float, _mouse
from . import ai, skills as sk


def foe_vis(view, e):
    return view == "host" or e["exp"] > 0 or e.get("scouted", 0) == _round_of(e)


def _round_of(e):
    return e.get("_round", 0)


def build_snapshot(g, view):
    S = g.S
    rnd = S["round"]

    def fvis(e):
        return view == "host" or e["exp"] > 0 or e.get("scouted", 0) == rnd

    def pvis(p):
        return view == "player" or p["exp"] > 0 or p["hl"] > 0

    tokens = []
    king = S["king"]
    tokens.append({"key": "king", "kind": "king", "pos": king["pos"],
                   "vis": king["hp"] > 0 and fvis(king),
                   "hp": max(0, king["hp"]), "turn": S["turnKey"] == "king",
                   "img": "king_c.png"})
    for i, m in enumerate(S["mice"]):
        tokens.append({"key": f"m{i}", "kind": "mouse", "pos": m["pos"],
                       "vis": m["alive"] and fvis(m),
                       "hp": max(0, m["hp"]), "turn": S["turnKey"] == f"m{i}",
                       "img": "mouse_c.png"})
    for pid in ORDER:
        p = S["players"][pid]
        tokens.append({"key": pid, "kind": "player", "pos": p["pos"],
                       "vis": p["hp"] > 0 and pvis(p),
                       "hp": max(0, p["hp"]), "turn": S["turnKey"] == pid,
                       "img": data.ROLES[pid]["img"]})
    if S["decoy"]:
        tokens.append({"key": "decoy", "kind": "decoy", "pos": S["decoy"]["pos"],
                       "vis": True, "hp": -1, "turn": False, "img": ""})
    if S["totem"]:
        tokens.append({"key": "totem", "kind": "totem", "pos": S["totem"]["pos"],
                       "vis": True, "hp": S["totem"]["hp"], "turn": False, "img": ""})

    badges = []
    for c in range(36):
        marks = []
        for pid in ORDER:
            p = S["players"][pid]
            if p["pos"] == c and p["hp"] > 0:
                if p["hl"] > 0:
                    marks.append(("高亮", "hl"))
                elif p["exp"] > 0:
                    marks.append(("暴露", "exp"))
        if (king["pos"] == c and king["exp"] > 0) or any(
                m["alive"] and m["pos"] == c and m["exp"] > 0 for m in S["mice"]):
            marks.append(("敌暴露", "foe"))
        if marks:
            badges.append({"cell": c, "text": marks[0][0], "cls": marks[0][1]})

    cells = []
    for c in range(36):
        revealed = any(e["pos"] == c and (e["ref"]["exp"] > 0 or e["ref"].get("scouted") == rnd)
                       for e in g.enemies())
        cells.append({"revealed": revealed, "blocked": c in S["blocked"]})

    party = []
    for pid in ORDER:
        p = S["players"][pid]
        icons = []
        if p["hl"] > 0:
            icons.append({"ch": "高", "cls": "hl", "desc": "高亮：位置被强行标出，隐匿盖不住"})
        elif p["exp"] > 0:
            icons.append({"ch": "露", "cls": "exp", "desc": "暴露：位置已被敌方看见"})
        if p["stealth"]:
            icons.append({"ch": "隐", "cls": "st", "desc": "隐匿：位置藏得好好的"})
        if g.shield_total(p) > 0:
            icons.append({"ch": "盾", "cls": "sh", "desc": f"临时护盾 {g.shield_total(p)} 点（持续2回合）"})
        if p["plague"]:
            icons.append({"ch": "疫", "cls": "bad", "desc": f"鼠疫：回合结束受 {p['plague']['dmg']} 点伤害，剩 {p['plague']['left']} 回合"})
        if p["frozen"] > 0:
            icons.append({"ch": "冻", "cls": "st", "desc": "冻结：无法行动"})
        if p["defend"]:
            icons.append({"ch": "防", "cls": "sh", "desc": "防御姿态：本回合受伤减半"})
        cds = []
        for sid in list(p["skills"]) + [s["id"] for s in data.INNATE.get(pid, [])]:
            d = data.skill_def(pid, sid)
            left = p["cds"].get(sid, 0) - rnd
            if d and left > 0:
                cds.append(f"{d['n']}⏳{left}")
        party.append({"id": pid, "name": p["name"], "img": data.ROLES[pid]["img"],
                      "hp": max(0, p["hp"]), "max": p["max"],
                      "ap": p["ap"], "maxAp": p["maxAp"], "buffs": icons,
                      "cds": "、".join(cds), "turn": S["turnKey"] == pid,
                      "dead": p["hp"] <= 0})

    phase_names = {"players": "玩家行动", "mice": "小鼠行动", "king": "鼠大王行动",
                   "settle": "回合结算", "order": "排行动顺序", "hide": "藏匿"}
    return {
        "round": rnd, "phase": S["phase"],
        "phaseText": f"第 {rnd} 回合 · {phase_names.get(S['phase'], '')}",
        "over": S["over"], "win": S["win"], "overText": S.get("overText", ""),
        "turnKey": S["turnKey"] or "",
        "kingHp": max(0, king["hp"]), "kingMax": 100,
        "miceHp": " ".join(f"🐭{m['hp']}" for m in S["mice"] if m["alive"]),
        "tokens": tokens, "badges": badges, "cells": cells, "party": party,
        "chaofeng": S["chaofeng"],
    }


# ---------------------------------------------------------------- 主循环


def place_initial(g, mode):
    """藏匿阶段：玩家模式由真人逐个点格；主持人模式自动。敌方恒随机秘密放置。"""
    S = g.S
    used = set()
    if mode == "player":
        for pid in ORDER:
            p = S["players"][pid]
            S["phase"] = "hide"
            S["turnKey"] = pid
            req = yield {"t": "input", "kind": "hide", "pid": pid}
            c = req["cell"]
            while c in used:
                req = yield {"t": "input", "kind": "hide", "pid": pid}
                c = req["cell"]
            p["pos"] = c
            used.add(c)
            yield ev_log(f"{p['name']} 藏好了", "sys")
            yield ev_sync()
    else:
        for pid in ORDER:
            c = g.rnd(36)
            while c in used:
                c = g.rnd(36)
            S["players"][pid]["pos"] = c
            used.add(c)
    kc = g.rnd(36)
    while kc in used:
        kc = g.rnd(36)
    S["king"]["pos"] = kc
    used.add(kc)
    for _ in range(2):
        c = g.rnd(36)
        while c in used:
            c = g.rnd(36)
        S["mice"].append(_mouse(c))
        used.add(c)
    S["turnKey"] = None
    yield ev_sync()


def human_player_turn(g, p):
    S = g.S
    if S["over"] or p["hp"] <= 0:
        return
    if p["frozen"] > 0:
        p["frozen"] -= 1
        yield ev_log(f"🥶 {p['name']} 被冻结，跳过本回合", "sys")
        return
    p["rested"] = False
    while p["ap"] > 0 and not S["over"] and not p["rested"]:
        req = yield {"t": "input", "kind": "pturn", "pid": p["id"]}
        if req.get("cmd") == "end":
            break
        if req.get("cmd") == "act":
            yield from req["gen"]


def human_king_turn(g):
    S = g.S
    while not S["over"]:
        req = yield {"t": "input", "kind": "king"}
        if req.get("cmd") == "end":
            break
        if req.get("cmd") == "act":
            yield from req["gen"]


def battle_loop(g, mode):
    S = g.S
    yield from place_initial(g, mode)
    yield ev_log("双方藏匿完毕。", "sys")
    while not S["over"]:
        yield from _round(g, mode)
    yield {"t": "over", "win": S["win"]}


def _round(g, mode):
    S = g.S
    yield ev_banner(f"第 {S['round']} 回合")
    S["phase"] = "players"
    for pid in ORDER:
        p = S["players"][pid]
        p["ap"] = 2 + (1 if S["teamApBonus"] else 0)
        p["maxAp"] = p["ap"]
        p["defend"] = False
        p["atkUsed"] = False
        for k in ("dongliUsed", "fazhangUsed", "suoke", "jingji", "doupeng", "leitingUsed"):
            p["flags"][k] = False
        p["flags"]["baofu"] = None
        if p["stealthNext"]:
            p["stealth"] = True
            p["stealthNext"] = False
        elif not p["flags"].get("doupeng"):
            p["stealth"] = False
        if pid in S["hurtSet"] and p["hp"] > 0:
            c = g.rnd(36)
            while c == p["pos"]:
                c = g.rnd(36)
            p["pos"] = c
            yield ev_log(f"🏃 {p['name']} 上回合被打中，免费重新藏匿", "sys")
        if g.has(p, "huxin") and S["round"] % 2 == 1:
            t = g.lowest_ally()
            g.add_shield(t, 3)
            yield ev_log(f"厚土护心镜：{t['name']} 获得 3 点护盾", "sys", "C")
    if S["teamImmuneNext"]:
        S["wall"] = {"rows": set(range(6)), "cols": set()}
        S["teamImmuneNext"] = False
        yield ev_log("绝对领域：本回合全队免疫伤害", "sys", "C")
    if S["lianjie"] > 0:
        for pid in ORDER:
            g.add_shield(S["players"][pid], 2)
    S["teamApBonus"] = False
    S["hurtSet"] = set()
    S["yuanhuUsed"] = False
    S["mingyun"] = None
    yield ev_sync()
    # 行动顺序
    S["phase"] = "order"
    req = yield {"t": "input", "kind": "order"}
    order = req.get("order") or list(ORDER)
    S["actOrder"] = order
    yield ev_log("🎲 本回合行动顺序：" + " → ".join(S["players"][i]["name"] for i in order), "sys")
    yield ev_banner("行动顺序：" + " → ".join(S["players"][i]["name"] for i in order), 1300)
    S["phase"] = "players"
    for pid in order:
        p = S["players"][pid]
        S["turnKey"] = pid
        yield {"t": "announce", "key": pid, "label": p["name"]}
        if mode == "player":
            yield from human_player_turn(g, p)
        else:
            yield from ai.player_ai_turn(g, p)
        if S["over"]:
            return
    S["turnKey"] = None
    # 报复性龟缩结算
    C = S["players"]["C"]
    if C["flags"].get("baofu") and C["flags"]["baofu"]["hits"] > 0 and not S["over"]:
        n = min(2, C["flags"]["baofu"]["hits"])
        yield ev_slog("C/baofu", "报复性龟缩",
                      f"报复性龟缩：向鼠王本体发射 {n} 发骨刺", "good")
        for _ in range(n):
            yield from g.hurt_enemy({"t": "king", "ref": S["king"], "pos": S["king"]["pos"]},
                                    6, None, no_expose=True)
    for e in g.enemies():
        e["ref"]["exp"] = 0
        e["ref"]["scouted"] = 0
    if S["over"]:
        return
    # 小鼠阶段
    S["phase"] = "mice"
    yield from ai.mice_phase(g)
    S["turnKey"] = None
    yield ev_sync()
    if S["over"]:
        return
    # 鼠王阶段
    S["phase"] = "king"
    S["king"]["used"] = 0
    S["king"]["moved"] = False
    S["_kingAiMoved"] = False
    S["_kingNoMove"] = S["king"]["immob"] > 0
    if S["king"]["immob"] > 0:
        S["king"]["immob"] -= 1
        yield ev_log("👑 鼠大王被定身，本回合不能移动", "sys")
    S["turnKey"] = "king"
    yield {"t": "announce", "key": "king", "label": "鼠大王"}
    if mode == "host":
        if S["king"]["frozen"] > 0:
            yield ev_log("👑 鼠大王被冻结，本回合不能行动", "sys")
        else:
            yield from human_king_turn(g)
    else:
        yield from ai.king_ai_turn(g)
    S["turnKey"] = None
    if S["over"]:
        return
    yield from _settle(g)


def _settle(g):
    S = g.S
    S["phase"] = "settle"
    yield {"t": "settle", "on": True}
    yield ev_banner("回合结算", 1500)
    if S["wanshang"]:
        total = max(0, S["wanshangPool"] - 3)
        S["wanshang"] = False
        yield ev_slog("C/wanshang", "万伤归壳",
                      f"万伤归壳结算：龟承担合计 {total} 点伤害", "bad")
        if total > 0:
            yield from g.hurt_player(S["players"]["C"], total, "万伤归壳", direct=True)
        if S["over"]:
            yield {"t": "settle", "on": False}
            return
    yield {"t": "pause", "ms": 450}
    healed = 0
    for pid in ORDER:
        p = S["players"][pid]
        if p["hp"] > 0 and p["hp"] < p["max"]:
            p["hp"] = min(p["max"], p["hp"] + 1)
            healed += 1
            yield ev_float(p["pos"], "+1", heal=True)
    if healed:
        yield ev_slog("passive/A", "猫的常驻被动",
                      "回合结束：猫的常驻被动使所有玩家回复 1 点生命", "sys")
    yield ev_sync()
    yield {"t": "pause", "ms": 500}
    A = S["players"]["A"]
    if g.has(A, "lingdang"):
        t = g.lowest_ally()
        g.add_shield(t, 3)
        yield ev_slog("A/lingdang", "圣光猫铃铛护符",
                      f"圣光猫铃铛护符：{t['name']} 获得 3 点护盾", "sys")
    if g.has(A, "nuanyang") and len(S["hurtSet"]) == 1:
        t = S["players"][next(iter(S["hurtSet"]))]
        if t["hp"] > 0:
            t["hp"] = min(t["max"], t["hp"] + 4)
            yield ev_float(t["pos"], "+4", heal=True)
            yield ev_slog("A/nuanyang", "暖阳午睡结界",
                          f"暖阳午睡结界：{t['name']} 回复 4 点", "sys")
    yield {"t": "pause", "ms": 450}
    for pid in ORDER:
        p = S["players"][pid]
        if p["plague"] and p["hp"] > 0:
            src = p["plague"].get("src", 9)
            sname = data.MICE_SK[src]["n"] if 0 <= src < len(data.MICE_SK) else "狂暴鼠疫"
            yield ev_slog(f"mouse/{src}", sname,
                          f"鼠疫发作：{p['name']} 受 {p['plague']['dmg']} 点伤害", "bad")
            yield from g.hurt_player(p, p["plague"]["dmg"], "鼠疫", direct=True)
            p["plague"]["left"] -= 1
            if p["plague"]["left"] <= 0:
                p["plague"] = None
    yield {"t": "pause", "ms": 400}
    if S["burnRefs"]:
        yield ev_slog("C/ronyan", "炼狱熔岩甲",
                      "炼狱熔岩甲：攻击过龟的敌人受 5 点灼烧", "bad")
    for ref in list(S["burnRefs"].values()):
        if ref is S["king"]:
            yield from g.hurt_enemy({"t": "king", "ref": ref, "pos": ref["pos"]}, 5, None, no_expose=True)
        elif ref.get("alive"):
            yield from g.hurt_enemy({"t": "mouse", "ref": ref, "pos": ref["pos"]}, 5, None, no_expose=True)
    S["burnRefs"] = {}
    S["burnSrc"] = set()
    # 状态衰减
    for pid in ORDER:
        p = S["players"][pid]
        for sh in p["shields"]:
            sh["left"] -= 1
        p["shields"] = [s for s in p["shields"] if s["left"] > 0 and s["amt"] > 0]
        if p["exp"] > 0:
            p["exp"] -= 1
        if p["hl"] > 0:
            p["hl"] -= 1
        p["flags"]["yinguo"] = False
    if S["king"]["hl"] > 0:
        S["king"]["hl"] -= 1
    S["king"]["frozen"] = 0
    S["king"]["paralyzed"] = False
    for k in ("lianjie", "tongjue", "mingwang", "ronyan"):
        if S[k] > 0:
            S[k] -= 1
    S["fanshi"] = False
    S["wall"] = None
    S["chaofeng"] = False
    S["kingDmgHalf"] = False
    if S["decoy"]:
        S["decoy"]["left"] -= 1
        if S["decoy"]["left"] <= 0:
            S["decoy"] = None
    for c in list(S["blocked"]):
        S["blocked"][c] -= 1
        if S["blocked"][c] <= 0:
            del S["blocked"][c]
    yield {"t": "settle", "on": False}
    if S["over"]:
        return
    yield ev_sync()
    yield {"t": "pause", "ms": 600}
    S["round"] += 1
    yield ev_log(f"══ 第 {S['round']} 回合 ══", "r")
