# -*- coding: utf-8 -*-
"""AI：小鼠 / 鼠王 / 玩家（主持人模式下三名玩家由 AI 行动，同 demo 策略）。"""
from . import data
from .data import ORDER, MICE_SK, KING_SK, MOUSE_SUMS, KING_DESC
from .engine import cross, area, ev_log, ev_slog, ev_sync, ev_skill, ev_flash, _mouse
from . import skills as sk

KING_ICON = "boss1-rat-king.jpg"
MOUSE_ICON = "boss1-mouse.jpg"


def aim_cell(g, p):
    k = g.known_enemy_cells()
    if k and g.rng.random() < 0.8:
        return g.pick(k)
    return g.rnd(36)


def enemy_target_center(g):
    S = g.S
    exposed = [S["players"][pid] for pid in ORDER
               if S["players"][pid]["hp"] > 0
               and (S["players"][pid]["exp"] > 0 or S["players"][pid]["hl"] > 0)]
    if S["chaofeng"] and S["players"]["C"]["hp"] > 0:
        return S["players"]["C"]["pos"]
    if exposed and g.rng.random() < 0.85:
        return g.pick(exposed)["pos"]
    return g.rnd(36)


def _ai_target_for(g, p, d):
    t = data.TARGETS.get(d["id"], "none")
    if t == "cell":
        return {"cell": aim_cell(g, p)}
    if t == "cells3":
        if d["id"] == "feidan":
            return {"cells": [aim_cell(g, p) for _ in range(3)]}
        cells, seen = [], set()
        while len(cells) < 3:
            c = aim_cell(g, p)
            if c in seen:
                c = g.rnd(36)
            seen.add(c)
            cells.append(c)
        return {"cells": cells}
    if t == "ally":
        if d["id"] in ("hulu", "xiaoyu"):
            return {"ally": g.lowest_ally()["id"]}
        if d["id"] == "yinguo":
            b = g.S["players"]["B"]
            return {"ally": "B" if b["hp"] > 0 else p["id"]}
        return {"ally": g.lowest_ally()["id"]}
    if t == "allyflex":
        t_ = g.lowest_ally()
        need = max(1, min(3, p["ap"], max(1, (t_["max"] - t_["hp"] + 2) // 3)))
        return {"ally": t_["id"], "amount": need}
    if t == "rowcol":
        return {"cell": g.rnd(36), "orient": "row" if g.rng.random() < 0.5 else "col"}
    if t == "wall":
        if g.rng.random() < 0.5:
            return {"wallOrient": "rows", "cells": [g.rnd(6) * 6, g.rnd(6) * 6]}
        return {"wallOrient": "cols", "cells": [g.rnd(6), g.rnd(6)]}
    return {}


def ai_next_action(g, p):
    """玩家 AI 单步决策：返回 ('act', 生成器) 或 ('end', None)。与 demo playerTurn 同策略。"""
    if p["id"] == "C" and p["ap"] >= 2 and g.rng.random() < 0.35:
        d = data.skill_def("C", "wanshang")
        return ("act", sk.use_skill(g, p, d, {}))
    if p["id"] == "A":
        t = g.lowest_ally()
        if t["hp"] <= t["max"] - 6 and p["ap"] >= 1:
            d = data.skill_def("A", "huludian")
            return ("act", sk.use_skill(g, p, d, _ai_target_for(g, p, d)))
    if p["id"] == "B" and p["ap"] >= 2 and not g.known_enemy_cells() and g.rng.random() < 0.5:
        d = data.skill_def("B", "tianyansao")
        return ("act", sk.use_skill(g, p, d, _ai_target_for(g, p, d)))
    acts = [data.skill_def(p["id"], sid) for sid in p["skills"]]
    acts = [d for d in acts if d and sk.skill_usable(g, p, d)]
    if acts and g.rng.random() < 0.6:
        d = g.pick(acts)
        return ("act", sk.use_skill(g, p, d, _ai_target_for(g, p, d)))
    r = g.rng.random()
    if r < 0.5:
        if p["id"] != "B" and p["atkUsed"]:
            return ("end", None)
        return ("act", sk.act_attack(g, p, aim_cell(g, p)))
    if r < 0.65:
        c = g.rnd(36)
        while c == p["pos"]:
            c = g.rnd(36)
        return ("act", sk.act_move(g, p, c))
    if r < 0.8:
        return ("act", sk.act_scout(g, p, g.rnd(36)))
    if r < 0.9:
        return ("act", sk.act_defend(g, p))
    return ("end", None)


def player_ai_turn(g, p):
    """AI 操控一名玩家打完其回合。"""
    S = g.S
    if S["over"] or p["hp"] <= 0:
        return
    if p["frozen"] > 0:
        p["frozen"] -= 1
        yield ev_log(f"🥶 {p['name']} 被冻结，跳过本回合", "sys")
        return
    yield ev_log(f"— {p['name']} 的行动（AP {p['ap']}）—", "sys")
    guard = 0
    while p["ap"] > 0 and not S["over"] and guard < 10:
        guard += 1
        cmd, gen = ai_next_action(g, p)
        if cmd == "end":
            break
        yield from gen
    if p["ap"] > 0 and p["hp"] < p["max"] and g.rng.random() < 0.6 and not S["over"]:
        yield from sk.act_rest(g, p)


def mice_phase(g):
    S = g.S
    for mi, m in enumerate(list(S["mice"])):
        if S["over"] or not m["alive"]:
            continue
        S["turnKey"] = f"m{mi}"
        yield {"t": "announce", "key": f"m{mi}", "label": "小鼠"}
        if m["frozenAct"] > 0:
            m["frozenAct"] = 0
            yield ev_log("🐭 一只小鼠被冻结，本回合不能行动", "sys")
            continue
        if m["immob"] > 0:
            m["immob"] -= 1
            yield ev_log("🐭 一只小鼠被定身，不能移动", "sys")
        elif g.rng.random() < 0.6:
            c = g.rnd(36)
            while c == m["pos"] or c == S["king"]["pos"]:
                c = g.rnd(36)
            m["pos"] = c
            yield ev_log("🐭 一只小鼠换了位置", "sys")
            yield ev_sync()
            yield {"t": "pause", "ms": 400}
        avail = [(s, i) for i, s in enumerate(MICE_SK) if S["round"] >= m["cds"].get(i, 0)]
        chosen = []
        pool = list(avail)
        while len(chosen) < 2 and pool:
            chosen.append(pool.pop(g.rnd(len(pool))))
        for s, i in chosen:
            if S["over"]:
                break
            yield {"t": "pause", "ms": 350}
            m["cds"][i] = S["round"] + s["cd"] + 1
            center = enemy_target_center(g)
            cells = cross(center)
            yield ev_skill("小鼠", s["n"], f"{MOUSE_SUMS[s['n']]}｜十字 {center + 1} 号格", MOUSE_ICON)
            yield ev_slog(f"mouse/{i}", s["n"],
                          f"小鼠使用【{s['n']}】：{MOUSE_SUMS[s['n']]}（十字 {center + 1} 号格）", "bad")
            yield ev_flash(cells)
            dealt = False
            for cc in cells:
                if S["decoy"] and S["decoy"]["pos"] == cc:
                    yield ev_slog("A/yindai", "全息诱饵投影仪",
                                  "攻击打中了全息诱饵！诱饵消失并反弹伤害", "sys")
                    yield from g.hurt_enemy({"t": "mouse", "ref": m, "pos": m["pos"]},
                                            s["dmg"], None, no_expose=True)
                    S["decoy"] = None
                    dealt = True
                    continue
                cdmg = s["center"] if (cc == center and s.get("center")) else s["dmg"]
                for p in g.player_at(cc):
                    d = cdmg + (1 if S["mouseBuffRound"] == S["round"] else 0)
                    if s.get("hits"):
                        for _ in range(s["hits"]):
                            yield from g.hurt_player(p, s["dmg"], "小鼠" + s["n"],
                                                     from_enemy=True, src_enemy=m)
                    else:
                        yield from g.hurt_player(p, d, "小鼠" + s["n"],
                                                 from_enemy=True, src_enemy=m)
                    dealt = True
                    if s.get("expHit"):
                        yield from g.expose_player(p, False)
                    if s.get("breakStealth") and p["hl"] <= 0 and p["stealth"]:
                        p["stealth"] = False
                        yield ev_slog(f"mouse/{i}", s["n"],
                                      f"{p['name']} 的隐匿被震散了", "bad")
                    if s.get("plague"):
                        p["plague"] = {"dmg": s["plague"], "left": 1, "src": i}
                        yield ev_slog(f"mouse/{i}", s["n"],
                                      f"{p['name']} 被鼠疫缠身：回合结束受 {s['plague']} 点伤害", "bad")
                    if s.get("plague2"):
                        p["plague"] = {"dmg": s["plague2"], "left": 2, "src": i}
                        yield ev_slog(f"mouse/{i}", s["n"],
                                      f"{p['name']} 被鼠疫缠身：回合结束受 {s['plague2']} 点伤害，持续 2 回合", "bad")
                for e in g.enemy_at(cc):
                    if e["ref"] is m:
                        continue
                    yield ev_log(f"💥 同格误伤：{'鼠大王' if e['t'] == 'king' else '另一只小鼠'} "
                                 f"也在 {cc + 1} 号格里，一起受到伤害", "bad")
                    yield from g.hurt_enemy(e, cdmg, None, no_expose=True)
                    dealt = True
            if dealt and not s.get("noexp"):
                m["exp"] = 1
            yield ev_sync()


def king_skill_ready(g, i):
    S = g.S
    s = KING_SK[i]
    if S["round"] < S["king"]["cds"].get(i, 0):
        return "冷却中"
    if S["king"]["used"] >= 2:
        return "已用2个"
    if S["king"]["frozen"] > 0:
        return "被冻结"
    if S["king"]["paralyzed"] and s["kind"] in ("cell", "cells2", "cells3", "area3", "line", "heart"):
        return "麻痹不能攻击"
    if s["kind"] == "heart" and not any(
            S["players"][pid]["hp"] > 0 and (S["players"][pid]["exp"] > 0 or S["players"][pid]["hl"] > 0)
            for pid in ORDER):
        return "无人暴露"
    return ""


def king_need_cells(s):
    return {"cell": 1, "cells2": 2, "cells3": 3, "area3": 1, "line": 1, "swap": 1}.get(s["kind"], 0)


def king_affected_cells(s, cells):
    if s["kind"] == "area3":
        return area(cells[0], 3)
    return list(dict.fromkeys(cells))


def king_move_gen(g, cell):
    S = g.S
    if cell in S["blocked"]:
        yield ev_log("⛰️ 那格被巨石封住了，鼠王进不去", "sys")
        return
    S["king"]["pos"] = cell
    S["king"]["moved"] = True
    yield ev_log("👑 鼠大王移动换位", "bad")
    yield ev_sync()


def execute_king_skill(g, i, cells):
    S = g.S
    s = KING_SK[i]
    yield ev_skill("鼠大王", s["n"], KING_DESC[s["n"]], KING_ICON)
    yield ev_slog(f"king/{i}", s["n"],
                  f"鼠大王使用【{s['n']}】：{KING_DESC[s['n']]}", "bad")

    def ev_log(text, cls="", icon=""):  # noqa: F811
        # 本技能的效果日志统一归属本技能（渲染为可点击技能条）
        return ev_slog(f"king/{i}", s["n"], text, cls)

    def hit_players(hit_cells, dmg, extra=None):
        dealt = False
        yield ev_flash(hit_cells)
        for cc in hit_cells:
            if S["decoy"] and S["decoy"]["pos"] == cc:
                yield ev_log("打中了全息诱饵！诱饵消失并反弹", "sys", "A")
                yield from g.hurt_enemy({"t": "king", "ref": S["king"], "pos": S["king"]["pos"]},
                                        dmg, None, no_expose=True)
                S["decoy"] = None
                dealt = True
                continue
            for pl in g.player_at(cc):
                d = dmg + (extra(pl, cc) if extra else 0)
                if S["kingDmgHalf"]:
                    d = -(-d // 2)
                yield from g.hurt_player(pl, d, "鼠大王·" + s["n"],
                                         from_enemy=True, src_enemy=S["king"])
                dealt = True
            for e in g.enemy_at(cc):
                if e["t"] == "king":
                    continue
                yield ev_log(f"💥 同格误伤：小鼠也在 {cc + 1} 号格里，一起受到伤害", "bad")
                yield from g.hurt_enemy(e, dmg, None, no_expose=True)
                dealt = True
        if dealt:
            S["king"]["exp"] = 1
        return dealt

    kind = s["kind"]
    if kind == "buff":
        S["mouseBuffRound"] = S["round"] + 1
        yield ev_log("鼠王咆哮：下回合所有小鼠技能伤害 +1", "bad", "king")
    elif kind == "summon":
        alive = [m for m in S["mice"] if m["alive"]]
        if len(alive) >= 2:
            for m in alive:
                m["hp"] = min(40, m["hp"] + 15)
            yield ev_log("掘地生鼠：场上已满 2 只，改为每只小鼠回 15 血", "bad", "king")
        else:
            used = {S["king"]["pos"]} | {m["pos"] for m in alive}
            c = g.rnd(36)
            while c in used:
                c = g.rnd(36)
            dead = next((m for m in S["mice"] if not m["alive"]), None)
            if dead:
                dead.update({"alive": True, "hp": 40, "pos": c, "cds": {}, "exp": 0,
                             "immob": 0, "frozenAct": 0, "scouted": 0})
            else:
                S["mice"].append(_mouse(c))
            yield ev_log("掘地生鼠：一只满血小鼠加入战场！", "bad", "king")
    elif kind == "heart":
        for pid in ORDER:
            pl = S["players"][pid]
            if pl["hp"] > 0 and (pl["exp"] > 0 or pl["hl"] > 0):
                yield from g.hurt_player(pl, s["dmg"], "鼠王·噬心一击",
                                         from_enemy=True, src_enemy=S["king"])
        S["king"]["exp"] = 1
        yield ev_log("噬心一击：所有暴露/高亮的玩家各受 12 点伤害", "bad", "king")
    elif kind == "swap":
        m = next((m for m in S["mice"] if m["alive"] and m["pos"] == cells[0]), None)
        if m:
            S["king"]["pos"], m["pos"] = m["pos"], S["king"]["pos"]
            S["king"]["exp"] = 0
            S["king"]["hl"] = 0
            m["exp"] = 0
            yield ev_log("鼠国迁都：鼠王与小鼠互换位置，双方清除暴露/高亮", "bad", "king")
    elif kind == "cell":
        dealt = yield from hit_players(cells, s["dmg"])
        if not dealt and s.get("missExp"):
            S["king"]["exp"] = 1
            yield ev_log("真身压顶没打中，鼠王本体暴露了！", "sys", "king")
    elif kind == "area3":
        yield from hit_players(area(cells[0], 3), s["dmg"])
    elif kind == "line":
        yield from hit_players(cells, s["dmg"])
    elif kind in ("cells2", "cells3"):
        extra = (lambda pl, cc: 3 if (pl["exp"] > 0 or pl["hl"] > 0) else 0) if s["n"] == "千鼠噬咬" else None
        yield from hit_players(list(dict.fromkeys(cells)), s["dmg"], extra)
    S["king"]["cds"][i] = S["round"] + s["cd"] + 1
    S["king"]["used"] += 1
    yield ev_sync()


def king_ai_next(g):
    """鼠王 AI 单步：先（可能）移动一次，再出招；返回 ('act', gen) / ('end', None)。"""
    S = g.S
    if S["king"]["frozen"] > 0:
        return ("end", None)
    if not S.get("_kingAiMoved"):
        S["_kingAiMoved"] = True
        if not S.get("_kingNoMove") and g.rng.random() < 0.5:
            c = g.rnd(36)
            while c in S["blocked"]:
                c = g.rnd(36)
            return ("act", king_move_gen(g, c))
    if S["king"]["used"] >= 2:
        return ("end", None)
    avail = [(s, i) for i, s in enumerate(KING_SK) if king_skill_ready(g, i) == ""]
    if not avail:
        return ("end", None)
    s, i = g.pick(avail)
    cells = []
    if s["kind"] in ("cell", "area3"):
        cells = [enemy_target_center(g)]
    elif s["kind"] in ("cells2", "cells3"):
        n = 2 if s["kind"] == "cells2" else 3
        cells = [enemy_target_center(g) for _ in range(n)]
    elif s["kind"] == "line":
        c = enemy_target_center(g)
        cells = [(c // 6) * 6 + k for k in range(6)]
    elif s["kind"] == "swap":
        m = next((m for m in S["mice"] if m["alive"]), None)
        if not m:
            return ("end", None)
        cells = [m["pos"]]
    return ("act", execute_king_skill(g, i, cells))


def king_ai_turn(g):
    S = g.S
    S["_kingAiMoved"] = False
    if S["king"]["frozen"] > 0:
        yield ev_log("👑 鼠大王被冻结，跳过", "sys")
        return
    guard = 0
    while guard < 5:
        guard += 1
        cmd, gen = king_ai_next(g)
        if cmd == "end":
            break
        yield from gen
        yield {"t": "pause", "ms": 300}
        if S["over"]:
            return
