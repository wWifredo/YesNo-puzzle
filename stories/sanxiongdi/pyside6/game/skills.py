# -*- coding: utf-8 -*-
"""技能执行与玩家基础动作（事件生成器）。

use_skill 的效果分发逐条对应技能定稿；目标由调用方（真人输入 / AI）以 target dict 传入：
  {"cell": c} / {"cells": [..]} / {"ally": pid} / {"amount": n}
  {"orient": "row"|"col", "cell": c} / {"wallOrient": "rows"|"cols", "cells": [c1, c2]}
"""
import math

from . import data
from .data import ORDER
from .engine import (area, area2, cross, rowcol, row_of, col_of,
                     ev_log, ev_slog, ev_sync, ev_float, ev_flash, ev_skill, brief_of)

ICON = {"A": "cat.jpg", "B": "dog.jpg", "C": "turtle.jpg"}


def skill_usable(g, p, d):
    S = g.S
    if d["k"] != "act":
        return False
    if d["id"] == "wanshang":
        if p["ap"] < 2:
            return False
    elif d["id"] == "huludian":
        if p["ap"] < 1:
            return False
    elif p["ap"] < d["ap"]:
        return False
    if S["round"] < p["cds"].get(d["id"], 0):
        return False
    if d.get("limit") and p["usedCount"].get(d["id"], 0) >= d["limit"]:
        return False
    if d["id"] in ("hulu", "bomao") and not any(
            g.S["players"][i]["hp"] < g.S["players"][i]["max"] for i in ORDER):
        return False
    return True


def _cost_of(p, d, target):
    if d["id"] == "wanshang":
        return p["ap"]
    if d["id"] == "huludian":
        return max(1, min(3, (target or {}).get("amount", 1)))
    return d["ap"]


def _random_empty(g):
    while True:
        c = g.rnd(36)
        if not g.player_at(c) and not g.enemy_at(c):
            return c


def use_skill(g, p, d, target=None):
    S = g.S
    target = target or {}
    yield ev_skill(p["name"], d["n"], brief_of(d), ICON[p["id"]])
    cost = _cost_of(p, d, target)
    p["ap"] -= cost
    p["cds"][d["id"]] = S["round"] + cost + 1
    if d.get("limit"):
        p["usedCount"][d["id"]] = p["usedCount"].get(d["id"], 0) + 1
    if g.has(p, "dongli") and not p["flags"].get("dongliUsed"):
        p["flags"]["dongliUsed"] = True
        p["ap"] += 1
        yield ev_slog(f"{p['id']}/dongli", "备用动力核心",
                      "备用动力核心返还 1 AP", "sys")
    if p["id"] == "B" and g.has(p, "fazhang") and not p["flags"].get("fazhangUsed"):
        p["flags"]["fazhangUsed"] = True
        g.add_shield(p, 2)
        yield ev_slog("B/fazhang", "智慧狗头法杖",
                      "智慧狗头法杖：狗获得 2 点护盾", "sys")
    for pid in ORDER:
        q = S["players"][pid]
        if q is not p and g.has(q, "dimai"):
            for o in ORDER:
                if o != pid:
                    g.add_shield(S["players"][o], 2)
            yield ev_slog(f"{pid}/dimai", "地脉共鸣·生生不息",
                          "地脉共鸣：队友各得 2 点护盾", "sys")
            break
    fz = 2 if (p["id"] == "B" and g.has(p, "fazhang")) else 0
    yield ev_slog(f"{p['id']}/{d['id']}", d["n"],
                  f"{p['name']} 使用【{d['n']}】：{brief_of(d)}", "good")
    sid = d["id"]

    def ev_log(text, cls="", icon=""):  # noqa: F811
        # 本技能分支内的效果日志统一归属本技能（渲染为可点击技能条）
        return ev_slog(f"{p['id']}/{sid}", d["n"], text, cls)

    ally = S["players"].get(target.get("ally") or "")
    cell = target.get("cell")

    if sid == "hulu":
        t = ally or g.lowest_ally()
        t["hp"] = min(t["max"], t["hp"] + 6)
        yield ev_float(t["pos"], "+6", heal=True)
        yield ev_log(f"{t['name']} 回复 6 点生命", "good", p["id"])
    elif sid == "huludian":
        t = ally or g.lowest_ally()
        heal = cost * 3
        t["hp"] = min(t["max"], t["hp"] + heal)
        self_heal = heal // 3
        p["hp"] = min(p["max"], p["hp"] + self_heal)
        yield ev_float(t["pos"], f"+{heal}", heal=True)
        yield ev_log(f"{p['name']} 呼噜点滴：{t['name']} 回 {heal} 血，猫自疗 {self_heal}", "good", "A")
    elif sid == "bomao":
        for pid in ORDER:
            q = S["players"][pid]
            if q["hp"] > 0:
                q["hp"] = min(q["max"], q["hp"] + 5)
        yield ev_log("全队每人回复 5 点", "good", p["id"])
    elif sid == "xiaoyu":
        t = ally or g.lowest_ally()
        t["flags"]["xiaoyuDmg"] = True
        t["flags"]["xiaoyuExp"] = True
        yield ev_log(f"{t['name']} 获得小鱼干：下次受伤 −4 并免疫一次暴露", "sys", p["id"])
    elif sid == "lianjie":
        S["lianjie"] = 3
        yield ev_log("生命链接建立（3 回合）", "sys", p["id"])
    elif sid == "zhijue":
        cells = cross(cell)
        n = 0
        for cc in cells:
            for e in g.enemy_at(cc):
                e["ref"]["scouted"] = S["round"]
                n += 1
        yield ev_log(f"竖瞳直觉：十字区域探到 {n} 个敌方单位", "sys", p["id"])
    elif sid == "qingyin":
        t = ally or (S["players"]["B"] if S["players"]["B"]["hp"] > 0 else g.lowest_ally())
        t["flags"]["qingyin"] = True
        yield ev_log(f"{t['name']} 的下一次攻击 +3 伤害", "sys", p["id"])
    elif sid == "shuijing":
        alive = [m for m in S["mice"] if m["alive"]]
        if alive:
            m = g.pick(alive)
            m["frozenAct"] = 1
            yield ev_log("灵视水晶球冻结了一只小鼠", "sys", p["id"])
        for cc in area(S["king"]["pos"], 3):
            for e in g.enemy_at(cc):
                e["ref"]["scouted"] = S["round"]
        S["king"]["scouted"] = S["round"]
        yield ev_log("鼠王所在的 3×3 被揭示", "sys", p["id"])
    elif sid == "mingyun":
        a = target.get("ally")
        b = target.get("ally2")
        if a and b:
            pair = tuple(sorted([a, b]))
        else:
            pair = tuple(sorted([x for x in ORDER if x != p["id"]][:2]))
        S["mingyun"] = {"pair": pair, "hit": set(), "used": {}}
        names = " 与 ".join(S["players"][x]["name"] for x in pair)
        yield ev_log(f"命运丝线牵引：{names} 被丝线相连", "sys", "A")
    elif sid == "yinguo":
        t = ally or (S["players"]["B"] if S["players"]["B"]["hp"] > 0 else p)
        t["flags"]["yinguo"] = True
        yield ev_log(f"因果律猫爪：{t['name']} 本回合攻击必中鼠王本体", "sys", p["id"])
    elif sid == "quanzhi":
        for e in g.enemies():
            e["ref"]["scouted"] = S["round"]
        yield from g.hurt_enemy({"t": "king", "ref": S["king"], "pos": S["king"]["pos"]}, 15, p)
        yield ev_log("全知之眼：全图透视，鼠王受 15 点伤害", "good", p["id"])
    elif sid == "nami":
        cells = area(cell, 3)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 20)
        yield ev_log("纳米蜂群覆盖 3×3（不分敌我）", "bad", p["id"])
    elif sid == "yindai":
        c = _random_empty(g)
        S["decoy"] = {"pos": c, "left": 2}
        yield ev_log("全息诱饵投影到了棋盘上（2 回合）", "sys", p["id"])
    elif sid == "shengbo":
        cells = area2(cell)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 5 + fz)
        for cc in cells:
            for e in g.enemy_at(cc):
                if e["t"] == "mouse":
                    e["ref"]["frozenAct"] = 1
        yield ev_log("声波驱鼠哨：区域内小鼠本回合不能行动", "sys", p["id"])
    elif sid == "doupeng":
        p["flags"]["doupeng"] = True
        p["stealth"] = True
        p["exp"] = 0
        p["hl"] = 0
        yield ev_log("光学迷彩斗篷：猫本回合隐匿", "sys", p["id"])
    elif sid == "guangyu":
        for cc in area2(cell):
            for e in g.enemy_at(cc):
                e["ref"]["scouted"] = S["round"]
        yield ev_log("广域扫描镜揭示了 2×2 区域", "sys", p["id"])
    elif sid == "tianyansao":
        orient = target.get("orient")
        cells = row_of(cell) if orient == "row" else col_of(cell)
        for cc in cells:
            for e in g.enemy_at(cc):
                e["ref"]["scouted"] = S["round"]
        yield ev_log(f"{p['name']} 天眼扫视：整{'行' if orient == 'row' else '列'}的敌方位置暴露", "sys", "B")
    elif sid == "wanshang":
        S["wanshang"] = True
        S["wanshangPool"] = 0
        yield ev_log(f"{p['name']} 使用常驻技能【万伤归壳】：本回合队友的伤害由龟承担，合计 −3", "good", "C")
    elif sid == "suoke":
        p["flags"]["suoke"] = True
        g.add_shield(p, 4)
        yield ev_log("缩壳铁壁：本回合减半 + 4 护盾", "sys", p["id"])
    elif sid == "chaofeng":
        p["hl"] = 1
        S["chaofeng"] = True
        yield ev_log("嘲讽拍肚皮：龟高亮自己，鼠王的攻击必须包含龟的格！", "bad", p["id"])
        yield from g.hurt_player(p, 4, "挑衅声波", direct=True)
    elif sid == "mingwang":
        S["mingwang"] = 2
        for pid in ORDER:
            g.add_shield(S["players"][pid], 3)
        yield ev_log("不动明王阵：全队受伤 −3 并各得 3 护盾（2 回合）", "sys", p["id"])
    elif sid == "tanxi":
        if target.get("wallOrient") == "cols":
            cols = {target["cells"][0] % 6, target["cells"][1] % 6}
            S["wall"] = {"rows": set(), "cols": cols}
        else:
            rows = {target["cells"][0] // 6, target["cells"][1] // 6}
            S["wall"] = {"rows": rows, "cols": set()}
        yield ev_log("叹息之墙立起：墙内我方本回合免疫伤害", "sys", p["id"])
    elif sid == "tongjue":
        S["tongjue"] = 3
        yield ev_log("痛觉共享契约建立（3 回合）", "sys", p["id"])
    elif sid == "jingji":
        p["hl"] = 1
        p["flags"]["jingji"] = True
        S["players"]["A"]["stealth"] = True
        S["players"]["B"]["stealth"] = True
        yield ev_log("荆棘怒吼：龟高亮，队友隐匿 1 回合", "sys", p["id"])
    elif sid == "baofu":
        p["flags"]["baofu"] = {"hits": 0}
        yield ev_log("报复性龟缩：进入蓄力反击姿态", "sys", p["id"])
    elif sid == "ronyan":
        S["ronyan"] = 2
        yield ev_log("炼狱熔岩甲燃起（2 回合）", "sys", p["id"])
    elif sid == "fanshi":
        S["fanshi"] = True
        yield ev_log("因果反噬镜架设：本回合我方受伤全免并反弹", "sys", p["id"])
    elif sid == "mieshi":
        for e in g.enemies():
            yield from g.hurt_enemy(e, 20, p, no_expose=True)
        p["frozen"] = 3
        p["hl"] = 3
        yield ev_log("灭世荆棘龙龟：全图敌人 20 真伤；龟冻结并高亮 3 回合", "bad", p["id"])
    elif sid == "maibo":
        cells = area2(cell)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 5)
        for pid in ORDER:
            g.add_shield(S["players"][pid], 2)
        yield from g.expose_player(p, False)
        yield ev_log("大地脉动：全队各得 2 护盾", "sys", p["id"])
    elif sid == "banshan":
        cells = cross(cell)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 7)
        for cc in cells:
            S["blocked"][cc] = 1
        yield ev_log("搬山填海诀：5 格落石封路 1 回合", "sys", p["id"])
    elif sid == "taitan":
        cells = area2(cell)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 11)
        for cc in cells:
            for e in g.enemy_at(cc):
                e["ref"]["immob"] = max(e["ref"].get("immob", 0), 1)
        yield from g.expose_player(p, False)
        yield ev_log("泰坦之握：命中敌人被禁锢", "sys", p["id"])
    elif sid == "tuteng":
        c = cell if cell is not None else _random_empty(g)
        S["totem"] = {"pos": c, "hp": 14}
        yield ev_log("生命图腾柱立起（14 点生命）", "sys", p["id"])
    elif sid == "gaia":
        for pid in ORDER:
            g.add_shield(S["players"][pid], 10)
        for e in g.enemies():
            yield from g.hurt_enemy(e, 18, p, no_expose=True)
        p["hl"] = 1
        yield ev_log("盖亚之子：全队 10 护盾，全图敌人 18 伤，龟高亮", "bad", p["id"])
    elif sid == "feidan":
        for c in target.get("cells", []):
            yield ev_flash([c])
            if p["flags"].get("yinguo"):
                yield from g.hurt_enemy({"t": "king", "ref": S["king"], "pos": S["king"]["pos"]}, 2 + fz, p)
            else:
                yield from g.deal_to_cells(p, [c], 2 + fz)
        yield ev_log("奥术飞弹三连射", "good", p["id"])
    elif sid == "gutou":
        cells = area(cell, 3)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 7 + fz)
    elif sid == "hongxi":
        cells = area2(cell)
        yield ev_flash(cells)
        hit = yield from g.deal_to_cells(p, cells, 5 + fz)
        if hit:
            S["teamApBonus"] = True
            yield ev_log("法力虹吸命中：全队下回合 +1 AP", "good", p["id"])
    elif sid == "zhendang":
        cells = rowcol(cell)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 11 + fz)
    elif sid == "tianyan":
        yield from g.hurt_enemy({"t": "king", "ref": S["king"], "pos": S["king"]["pos"]}, 16, p, no_expose=True)
        S["king"]["exp"] = 1
        p["hl"] = 2
        yield ev_log("天眼锁定：鼠王 16 真伤并暴露，狗高亮 2 回合", "bad", p["id"])
    elif sid == "xinxing":
        S["king"]["frozen"] = 1
        S["king"]["exp"] = 1
        S["king"]["hl"] = 1
        p["hl"] = 1
        for m in list(S["mice"]):
            if m["alive"]:
                yield from g.hurt_enemy({"t": "mouse", "ref": m, "pos": m["pos"]}, 20, p, no_expose=True)
        yield ev_log("奥术新星：鼠王被冻结并高亮，所有小鼠受 20 伤，狗高亮", "bad", p["id"])
    elif sid == "bingshuang":
        cells = area2(cell)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 5 + fz)
        for cc in cells:
            for e in g.enemy_at(cc):
                e["ref"]["immob"] = max(e["ref"].get("immob", 0), 1)
        yield ev_log("冰霜吠叫：命中敌人下回合不能移动", "sys", p["id"])
    elif sid == "lieyan":
        for c in target.get("cells", []):
            yield ev_flash([c])
            yield from g.deal_to_cells(p, [c], 6 + fz)
    elif sid == "leiting":
        p["flags"]["leiting"] = True
        p["flags"]["leitingUsed"] = False
        yield ev_log("雷霆汪汪步：本回合移动免费并免疫第一次伤害", "sys", p["id"])
    elif sid == "baofengxue":
        cells = area(cell, 3)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 9 + fz)
        S["kingDmgHalf"] = True
        yield ev_log("元素暴风雪：鼠王本回合攻击伤害减半", "sys", p["id"])
    elif sid == "binglao":
        cells = area(cell, 3)
        yield ev_flash(cells)
        yield from g.deal_to_cells(p, cells, 15 + fz)
        for cc in cells:
            for e in g.enemy_at(cc):
                e["ref"]["immob"] = max(e["ref"].get("immob", 0), 2)
        yield ev_log("极寒冰牢：命中敌人不能移动 2 回合", "sys", p["id"])
    elif sid == "tianzai":
        for e in g.enemies():
            yield from g.hurt_enemy(e, 22, p, no_expose=True)
        S["king"]["paralyzed"] = True
        yield ev_log("终焉天灾：全图 22 真伤，鼠王麻痹（本回合不能攻击）", "bad", p["id"])
    yield ev_sync()


def act_attack(g, p, cell):
    p["atkUsed"] = True
    p["ap"] -= 1
    yield ev_flash([cell])
    dmg = p["atk"] + (3 if (p["id"] == "A" and g.has(p, "waiguge")) else 0)
    if p["id"] == "A" and g.has(p, "waiguge"):
        yield ev_slog("A/waiguge", "机械外骨骼猫爪",
                      "机械外骨骼猫爪：本次普攻 +3 伤害", "sys")
    if p["flags"].get("yinguo"):
        yield from g.hurt_enemy({"t": "king", "ref": g.S["king"], "pos": g.S["king"]["pos"]}, dmg, p)
        yield ev_slog(f"{p['id']}/yinguo", "因果律猫爪",
                      f"💢 {p['name']} 普攻（因果律必中鼠王）{dmg} 点", "good")
    else:
        yield ev_log(f"💢 {p['name']} 普攻 {cell + 1} 号格", "good")
        yield from g.deal_to_cells(p, [cell], dmg)
    yield ev_sync()


def act_move(g, p, cell):
    free = (p["id"] == "A" and g.has(p, "runhua") and p["flags"].get("runhuaUsed", 0) < 3) \
        or p["flags"].get("leiting")
    if not free:
        p["ap"] -= 1
    elif p["id"] == "A" and g.has(p, "runhua"):
        p["flags"]["runhuaUsed"] = p["flags"].get("runhuaUsed", 0) + 1
    p["pos"] = cell
    yield ev_log(f"🚶 {p['name']} 移动换位", "sys")
    yield ev_sync()


def act_scout(g, p, cell):
    p["ap"] -= 1
    found = g.enemy_at(cell)
    for e in found:
        e["ref"]["scouted"] = g.S["round"]
    yield ev_log(f"🔍 {p['name']} 侦查 {cell + 1} 号格：{'有敌方单位！' if found else '空的'}", "sys")
    yield ev_sync()


def act_defend(g, p):
    p["ap"] -= 1
    p["defend"] = True
    yield ev_log(f"🛡️ {p['name']} 防御（本回合受伤减半）", "sys")
    yield ev_sync()


def act_rest(g, p):
    heal = p["ap"] * 5
    p["hp"] = min(p["max"], p["hp"] + heal)
    if heal > 0:
        yield ev_float(p["pos"], f"+{heal}", heal=True)
    yield ev_log(f"😴 {p['name']} 休息：剩余 AP 转化回复 {heal} 点", "good")
    p["ap"] = 0
    p["rested"] = True
    yield ev_sync()


def act_highlight(g, p):
    """主动暴露（=高亮）：+1 AP；已暴露/高亮不可用；开启时隐匿消失。"""
    if p["exp"] > 0 or p["hl"] > 0:
        yield ev_log(f"{p['name']} 已经处于暴露/高亮状态，不能再主动高亮", "sys")
        return
    p["stealth"] = False
    p["hl"] = max(p["hl"], 1)
    p["ap"] += 1
    yield ev_log(f"✨ {p['name']} 主动高亮自己：+1 AP", "sys")
    yield ev_sync()
