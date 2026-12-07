# -*- coding: utf-8 -*-
"""战斗引擎（纯逻辑层，不依赖 Qt）。

移植自 HTML demo v4 的已验证结算逻辑（chapter4-boss1-grid-demo-v4-player.html），
口径以定稿为准：36 宫格、AP 制、冷却=AP、护盾独立计时、同格误伤、伤害暴露通则、
高亮>暴露、常驻被动、任意一人死亡全队判负。

所有会产生演出的动作都是「事件生成器」：yield 出事件 dict，由驱动层（bridge / 测试）
逐个消费并负责呈现与等待。事件类型：
  log / banner / skill / float / flash / shake / sync / announce / pause / input / over
生成器 yield {'t':'input', ...} 时暂停，等待驱动层 send 回指令 dict。
"""
import math
import random

from . import data
from .data import ORDER, KING_HP, MOUSE_HP, BASE_AP, ROLES, DEF_PICK


def rc(c):
    return divmod(c, 6)


def cross(c):
    r, cl = rc(c)
    o = [c]
    if r > 0:
        o.append(c - 6)
    if r < 5:
        o.append(c + 6)
    if cl > 0:
        o.append(c - 1)
    if cl < 5:
        o.append(c + 1)
    return o


def area(c, n):
    r, cl = rc(c)
    o = []
    h = n // 2
    for dr in range(-h, h + 1):
        for dc in range(-h, h + 1):
            rr, cc = r + dr, cl + dc
            if 0 <= rr < 6 and 0 <= cc < 6:
                o.append(rr * 6 + cc)
    return o


def area2(c):
    r, cl = rc(c)
    o = [c]
    if cl < 5:
        o.append(c + 1)
    if r < 5:
        o.append(c + 6)
    if r < 5 and cl < 5:
        o.append(c + 7)
    return o


def rowcol(c):
    r, cl = rc(c)
    o = []
    for i in range(6):
        o.append(r * 6 + i)
        if i != r:
            o.append(i * 6 + cl)
    return o


def row_of(c):
    r = c // 6
    return [r * 6 + i for i in range(6)]


def col_of(c):
    cl = c % 6
    return [i * 6 + cl for i in range(6)]


def ev_log(text, cls="", icon=""):
    return {"t": "log", "text": text, "cls": cls, "icon": icon}


def ev_slog(sref, sname, text, cls=""):
    """技能生效播报：带技能引用的记录条目（界面渲染为可点击技能条）。

    定版口径：所有角色的每一次技能生效都必须有播报并进战斗记录，
    被动 / 反击 / 结算期触发同样要有条目，不许静默生效。
    sref 如 "A/hulu"、"passive/C"、"king/3"、"mouse/5"（见 data.skill_detail）。
    """
    return {"t": "log", "text": text, "cls": cls, "icon": "",
            "sref": sref, "sname": sname}


def ev_sync():
    return {"t": "sync"}


def ev_float(cell, text, heal=False):
    return {"t": "float", "cell": cell, "text": text, "heal": heal}


def ev_flash(cells):
    return {"t": "flash", "cells": list(cells)}


def ev_banner(text, ms=1700):
    return {"t": "banner", "text": text, "ms": ms}


def ev_skill(who, name, desc, icon=""):
    return {"t": "skill", "who": who, "name": name, "desc": desc, "icon": icon}


def ev_shake(dmg):
    return {"t": "shake", "dmg": dmg}


def brief_of(d):
    s = (d.get("d") or "").split("。")[0]
    return s if len(s) <= 42 else s[:42] + "…"


def _player(pid, name, skill_ids):
    r = data.ROLES[pid]
    return {
        "id": pid, "name": name, "hp": r["hp"], "max": r["hp"], "atk": r["atk"],
        "pos": -1, "ap": BASE_AP, "maxAp": BASE_AP, "shields": [],
        "exp": 0, "hl": 0, "stealth": False, "stealthNext": False,
        "defend": False, "atkUsed": False, "skills": list(skill_ids),
        "cds": {}, "usedCount": {}, "flags": {}, "plague": None,
        "frozen": 0, "missStreak": 0, "rested": False,
    }


def _mouse(pos):
    return {"pos": pos, "hp": MOUSE_HP, "alive": True, "cds": {},
            "immob": 0, "frozenAct": 0, "exp": 0, "scouted": 0}


def new_game(names, picks):
    names = {pid: (names or {}).get(pid) or ROLES[pid]["name"] for pid in ORDER}
    picks = {pid: list((picks or {}).get(pid) or DEF_PICK[pid]) for pid in ORDER}
    return {
        "round": 1, "phase": "setup", "over": False, "win": False,
        "turnKey": None, "overText": "",
        "players": {pid: _player(pid, names[pid], picks[pid]) for pid in ORDER},
        "king": {"pos": -1, "hp": KING_HP, "cds": {}, "used": 0, "moved": False,
                 "immob": 0, "frozen": 0, "paralyzed": False, "exp": 0, "hl": 0,
                 "scouted": 0},
        "mice": [], "decoy": None, "totem": None, "blocked": {},
        "wall": None, "lianjie": 0, "tongjue": 0, "mingwang": 0, "ronyan": 0,
        "fanshi": False, "chaofeng": False, "wanshang": False, "wanshangPool": 0,
        "teamApBonus": False, "teamImmuneNext": False, "kingDmgHalf": False,
        "mouseBuffRound": 0, "hurtSet": set(), "burnSrc": set(), "burnRefs": {},
        "yuanhuUsed": False, "huxuCount": 0, "actOrder": list(ORDER),
        "mingyun": None,
    }


class Game:
    def __init__(self, names, picks, seed=None):
        self.rng = random.Random(seed)
        self.S = new_game(names, picks)

    def rnd(self, n):
        return self.rng.randrange(n)

    def pick(self, a):
        return a[self.rng.randrange(len(a))]

    def has(self, p, sid):
        return sid in p["skills"] or sid in [s["id"] for s in data.INNATE.get(p["id"], [])]

    def enemies(self):
        S = self.S
        o = []
        if S["king"]["hp"] > 0:
            o.append({"t": "king", "ref": S["king"], "pos": S["king"]["pos"]})
        for m in S["mice"]:
            if m["alive"]:
                o.append({"t": "mouse", "ref": m, "pos": m["pos"]})
        return o

    def enemy_at(self, c):
        return [e for e in self.enemies() if e["pos"] == c]

    def player_at(self, c):
        S = self.S
        return [S["players"][pid] for pid in ORDER
                if S["players"][pid]["hp"] > 0 and S["players"][pid]["pos"] == c]

    def lowest_ally(self):
        S = self.S
        alive = [S["players"][pid] for pid in ORDER if S["players"][pid]["hp"] > 0]
        return sorted(alive, key=lambda p: p["hp"] / p["max"])[0]

    @staticmethod
    def shield_total(p):
        return sum(s["amt"] for s in p["shields"])

    @staticmethod
    def add_shield(p, amt):
        if amt > 0:
            p["shields"].append({"amt": amt, "left": 2})

    def expose_player(self, p, hl):
        if p["flags"].get("doupeng") and not hl:
            yield ev_slog(f"{p['id']}/doupeng", "光学迷彩斗篷",
                          f"{p['name']} 的光学迷彩斗篷挡住了一次暴露", "sys")
            return
        if not hl and p["flags"].get("xiaoyuExp"):
            p["flags"]["xiaoyuExp"] = False
            yield ev_slog(f"{p['id']}/xiaoyu", "奶香小鱼干",
                          f"{p['name']} 的奶香小鱼干免疫了一次暴露", "sys")
            return
        if hl:
            if p["hl"] <= 0:
                yield ev_log(f"✨ {p['name']} 的位置被高亮了！", "bad")
            p["hl"] = max(p["hl"], 1)
        else:
            if p["exp"] <= 0 and p["hl"] <= 0:
                yield ev_log(f"👁️ {p['name']} 的位置暴露了", "bad")
            p["exp"] = max(p["exp"], 1)

    def hurt_enemy(self, e, dmg, src_p, no_expose=False, placed=False):
        S = self.S
        if dmg <= 0 or S["over"]:
            return
        ref = e["ref"]
        ref["hp"] -= dmg
        yield ev_float(e["pos"], f"-{dmg}")
        yield {"t": "hurttok", "key": "king" if e["t"] == "king" else "mouse"}
        yield ev_log(f"💥 {'鼠大王' if e['t'] == 'king' else '小鼠'} 受到 {dmg} 点伤害"
                     f"（剩 {max(0, ref['hp'])}）", "bad")
        if src_p is not None and not no_expose and not placed:
            yield from self.expose_player(src_p, False)
        if e["t"] == "king" and src_p is not None and S.get("mingyun"):
            S["mingyun"]["hit"].add(src_p["id"])
        if e["t"] == "mouse" and ref["hp"] <= 0:
            ref["alive"] = False
            yield ev_log("🐭 一只小鼠被打倒了！", "good")
        if e["t"] == "king" and ref["hp"] <= 0:
            self.game_over(True)
        yield ev_sync()

    def hurt_player(self, p, dmg, src_label, from_enemy=False, src_enemy=None,
                    direct=False, shared=False, no_reflect=False):
        S = self.S
        if dmg <= 0 or S["over"] or p["hp"] <= 0:
            return
        d = dmg
        if S["wall"] and (p["pos"] // 6 in S["wall"]["rows"] or p["pos"] % 6 in S["wall"]["cols"]):
            yield ev_slog("C/tanxi", "叹息之墙·玄武印",
                          f"🧱 {p['name']} 在叹息之墙内，免疫伤害", "sys")
            return
        if S["fanshi"] and not no_reflect:
            back = min(d, 18)
            yield ev_slog("C/fanshi", "因果反噬镜",
                          f"因果反噬镜反弹 {back} 点给鼠大王", "good")
            yield from self.hurt_enemy(
                {"t": "king", "ref": S["king"], "pos": S["king"]["pos"]},
                back, None, no_expose=True)
            return
        if S["wanshang"] and p["id"] != "C" and not direct:
            S["wanshangPool"] += d
            yield ev_slog("C/wanshang", "万伤归壳",
                          f"万伤归壳把 {p['name']} 的 {d} 点伤害转移给龟", "sys")
            return
        C = S["players"]["C"]
        if (not direct and p["id"] != "C" and C["hp"] > 0 and self.has(C, "yuanhu")
                and not S["yuanhuUsed"]):
            S["yuanhuUsed"] = True
            p["stealthNext"] = True
            yield ev_slog("C/yuanhu", "援护冲锋",
                          f"援护冲锋：龟替 {p['name']} 承受伤害，{p['name']} 下回合隐匿", "sys")
            yield from self.hurt_player(C, d, src_label, from_enemy=from_enemy,
                                        src_enemy=src_enemy, direct=True)
            return
        if S["lianjie"] > 0 and not shared:
            each = max(1, math.ceil(d / 3))
            yield ev_slog("A/lianjie", "生命链接毛线球",
                          f"生命链接：伤害均摊，每人 {each} 点", "sys")
            for pid in ORDER:
                yield from self.hurt_player(S["players"][pid], each, src_label,
                                            from_enemy=from_enemy, src_enemy=src_enemy,
                                            shared=True)
            return
        if S["totem"] and S["totem"]["hp"] > 0 and not shared:
            take = math.ceil(d * 0.25)
            S["totem"]["hp"] -= take
            d -= take
            yield ev_slog("C/tuteng", "生命图腾柱",
                          f"图腾替全队分担 {take} 点（图腾剩 {max(0, S['totem']['hp'])}）", "sys")
            if S["totem"]["hp"] <= 0:
                yield ev_slog("C/tuteng", "生命图腾柱", "图腾倒了", "sys")
                S["totem"] = None
        if S["mingwang"] > 0:
            red = min(d, 3)
            d = max(0, d - 3)
            if red > 0:
                yield ev_slog("C/mingwang", "不动明王阵",
                              f"不动明王阵：{p['name']} 的伤害 −{red}", "sys")
        if p["flags"].get("leiting") and not p["flags"].get("leitingUsed"):
            p["flags"]["leitingUsed"] = True
            yield ev_slog("B/leiting", "雷霆汪汪步",
                          f"{p['name']} 雷霆汪汪步免疫了第一次伤害", "sys")
            return
        if p["flags"].get("xiaoyuDmg"):
            p["flags"]["xiaoyuDmg"] = False
            d = max(0, d - 4)
            yield ev_slog("A/xiaoyu", "奶香小鱼干",
                          f"奶香小鱼干使 {p['name']} 的伤害 −4", "sys")
        if p["defend"]:
            nd = math.ceil(d / 2)
            if nd < d:
                yield ev_log(f"🛡️ {p['name']} 防御姿态：伤害 {d}→{nd}", "sys")
            d = nd
        if p["flags"].get("suoke"):
            nd = math.ceil(d / 2)
            if nd < d:
                yield ev_slog("C/suoke", "缩壳铁壁",
                              f"缩壳铁壁：{p['name']} 的伤害 {d}→{nd}", "sys")
            d = nd
        if p["id"] == "A" and self.has(p, "huxu") and from_enemy:
            S["huxuCount"] += 1
            if S["huxuCount"] % 2 == 1 and self.rng.random() < 0.5:
                yield ev_slog("A/huxu", "胡须测风术",
                              f"胡须测风术：{p['name']} 闪避了这次攻击！", "good")
                return
        if p["id"] == "C":
            if d > 0:
                yield ev_slog("passive/C", "龟的常驻被动",
                              f"龟的常驻被动：{p['name']} 的伤害 −1", "sys")
            d -= 1
            if self.has(p, "xuanwu"):
                if d > 0:
                    yield ev_slog("C/xuanwu", "玄武背甲",
                                  f"玄武背甲：{p['name']} 的伤害再 −3", "sys")
                d -= 3
            if dmg > 0:
                d = max(1 if self.has(p, "xuanwu") else 0, d)
        if d <= 0:
            yield ev_log(f"🛡️ {p['name']} 完全挡下了伤害", "sys")
            return
        left = d
        for sh in p["shields"]:
            if left <= 0:
                break
            ab = min(sh["amt"], left)
            sh["amt"] -= ab
            left -= ab
        p["shields"] = [s for s in p["shields"] if s["amt"] > 0]
        lost = left
        if lost > 0:
            p["hp"] -= lost
            S["hurtSet"].add(p["id"])
            yield ev_float(p["pos"], f"-{lost}")
            yield {"t": "hurttok", "key": p["id"]}
            yield ev_shake(lost)
            extra = f"（护盾吸收 {d - lost}）" if d > lost else ""
            yield ev_log(f"❤️ {p['name']} 受到 {lost} 点伤害（剩 {max(0, p['hp'])}）{extra}", "bad")
        else:
            yield ev_log(f"🛡️ {p['name']} 的护盾吸收了全部伤害", "sys")
        if p["id"] == "C" and p["flags"].get("jingji") and lost > 0:
            yield ev_slog("C/jingji", "荆棘怒吼",
                          f"荆棘怒吼反弹 {math.floor(lost * 0.5)} 点伤害给鼠大王", "good")
            yield from self.hurt_enemy(
                {"t": "king", "ref": S["king"], "pos": S["king"]["pos"]},
                math.floor(lost * 0.5), None, no_expose=True)
        if p["id"] == "C" and S["tongjue"] > 0 and lost > 0:
            yield ev_slog("C/tongjue", "痛觉共享契约",
                          f"痛觉共享：鼠大王同步掉 {min(lost, 9)} 点血", "good")
            yield from self.hurt_enemy(
                {"t": "king", "ref": S["king"], "pos": S["king"]["pos"]},
                min(lost, 9), None, no_expose=True)
        if p["id"] == "C" and self.has(p, "jianci") and from_enemy and d > 0 and not S["over"]:
            yield ev_slog("C/jianci", "尖刺龟壳",
                          "尖刺龟壳反击鼠大王 4 点（龟的位置暴露了）", "good")
            yield from self.hurt_enemy(
                {"t": "king", "ref": S["king"], "pos": S["king"]["pos"]},
                4, None, no_expose=True)
            yield from self.expose_player(p, False)
        if p["id"] == "C" and S["ronyan"] > 0 and src_enemy is not None:
            S["burnRefs"][id(src_enemy)] = src_enemy
        if p["id"] == "C" and p["flags"].get("baofu") and from_enemy:
            p["flags"]["baofu"]["hits"] += 1
        if p["hp"] <= 0:
            yield from self.on_player_down(p)
        yield ev_sync()

    def on_player_down(self, p):
        S = self.S
        A, C = S["players"]["A"], S["players"]["C"]
        if self.has(A, "jiuming") and not A["usedCount"].get("jiuming"):
            A["usedCount"]["jiuming"] = 1
            p["hp"] = 10
            p["ap"] = p["maxAp"]
            yield ev_log(f"九命猫神·真名唤回：{p['name']} 以 10 点生命复活，并补满 AP！", "good", "A")
            return
        if self.has(C, "yongsheng") and not C["usedCount"].get("yongsheng"):
            C["usedCount"]["yongsheng"] = 1
            p["hp"] = 1
            S["teamImmuneNext"] = True
            yield ev_log(f"永生神龟：{p['name']} 被锁血至 1 点，全队下回合免疫一切伤害！", "good", "C")
            return
        self.game_over(False, p)

    def game_over(self, win, p=None):
        S = self.S
        if S["over"]:
            return
        S["over"] = True
        S["win"] = win
        S["overText"] = ("🎉 玩家小队获胜！鼠大王被打倒了" if win else
                         f"💀 {p['name'] if p else ''} 倒下了，全队判负（结局零）")

    def deal_to_cells(self, p, cells, per_dmg, directed=False):
        S = self.S
        hit = False
        seen = set()
        mg = S.get("mingyun")
        if (mg and p["id"] in mg["pair"] and not mg["used"].get(p["id"])
                and any(x != p["id"] and x in mg["hit"] for x in mg["pair"])):
            mg["used"][p["id"]] = True
            yield ev_log(f"命运丝线牵引：{p['name']} 的攻击被丝线牵引，直击鼠大王本体！", "good", "A")
            yield from self.hurt_enemy(
                {"t": "king", "ref": S["king"], "pos": S["king"]["pos"]}, per_dmg, p)
            return True
        for c in cells:
            for e in self.enemy_at(c):
                if id(e["ref"]) in seen:
                    continue
                seen.add(id(e["ref"]))
                hit = True
                d = per_dmg
                if p["flags"].get("qingyin"):
                    d += 3
                    p["flags"]["qingyin"] = False
                    yield ev_slog("A/qingyin", "铃铛清音",
                                  "铃铛清音：这次攻击 +3 伤害", "good")
                yield from self.hurt_enemy(e, d, p)
        if not directed:
            for c in cells:
                for q in self.player_at(c):
                    if q is p:
                        continue
                    yield ev_log(f"💥 同格误伤：{q['name']} 也在 {c + 1} 号格里，一起受到伤害", "bad")
                    yield from self.hurt_player(q, per_dmg, "同格误伤", direct=True)
        if p["id"] == "B":
            if hit:
                p["missStreak"] = 0
            else:
                p["missStreak"] = p.get("missStreak", 0) + 1
                if p["missStreak"] >= 2 and self.has(p, "xiezuo"):
                    p["missStreak"] = 0
                    yield ev_log("协奏魔典：狗连续两次打空，全敌人受 2 点伤害", "good", "B")
                    for e in self.enemies():
                        yield from self.hurt_enemy(e, 2, None, no_expose=True)
        return hit

    def known_enemy_cells(self):
        S = self.S
        return [e["pos"] for e in self.enemies()
                if e["ref"]["exp"] > 0 or e["ref"].get("scouted") == S["round"]]
