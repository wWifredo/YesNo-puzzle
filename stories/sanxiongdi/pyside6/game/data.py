# -*- coding: utf-8 -*-
"""数据层：技能 / 敌方技能 / 数值全部来自 data/*.json，不硬编码进逻辑与界面。

数据源头（定稿）：
- data/player_skills.json ← HTML demo v4 技能池（源自技能表 v7 定稿）逐字提取，
  另补：命运丝线牵引（v7 有、demo 池未收录）与三名角色的常驻技能（v7「常驻技能」行）。
- data/enemy_skills.json  ← 同上提取（小鼠 10 + 鼠王 10，含简述与鼠王技能说明）。
"""
import json
import os

_HERE = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_HERE)
DATA_DIR = os.path.join(_ROOT, "data")
ASSETS_DIR = os.path.join(_ROOT, "assets")


def _load(name):
    with open(os.path.join(DATA_DIR, name), "r", encoding="utf-8") as f:
        return json.load(f)


_PLAYER = _load("player_skills.json")
_ENEMY = _load("enemy_skills.json")

POOL = _PLAYER["pool"]              # {A:[...], B:[...], C:[...]}
DEF_PICK = _PLAYER["defPick"]       # 默认出战 4 技能
INNATE = _PLAYER.get("innate", {})  # 常驻技能（每人 1 个，恒可用）
PASSIVES = _PLAYER.get("passives", {})  # 常驻被动（技能表 v7「常驻被动」行）
MICE_SK = _ENEMY["mice"]
KING_SK = _ENEMY["king"]
MOUSE_SUMS = _ENEMY["mouseSums"]
KING_DESC = _ENEMY["kingDesc"]

# 技能的目标类型（呈现/输入层用；效果逻辑在 engine/skills 内按 id 分发）
TARGETS = {
    "hulu": "ally", "xiaoyu": "ally", "qingyin": "ally", "yinguo": "ally",
    "mingyun": "ally",
    "huludian": "allyflex", "tianyansao": "rowcol", "tanxi": "wall",
    "zhijue": "cell", "nami": "cell", "shengbo": "cell", "guangyu": "cell",
    "maibo": "cell", "banshan": "cell", "taitan": "cell", "gutou": "cell",
    "hongxi": "cell", "zhendang": "cell", "bingshuang": "cell",
    "baofengxue": "cell", "binglao": "cell", "tuteng": "cell",
    "feidan": "cells3", "lieyan": "cells3",
}


def skill_def(pid, sid):
    for s in POOL[pid]:
        if s["id"] == sid:
            return s
    for s in INNATE.get(pid, []):
        if s["id"] == sid:
            return s
    return None


def all_player_skills(pid):
    """出战技能池 + 常驻技能（常驻技能恒在技能栏可选池）。"""
    return list(POOL[pid]) + list(INNATE.get(pid, []))


def skill_detail(sref):
    """技能详情卡数据（战斗记录技能条点击直出，全部来自数据表）。

    sref 格式："A/hulu"（玩家技能）|"passive/A"（常驻被动）|"king/3"|"mouse/5"。
    返回 dict：name/grade/owner/ap/cd/limit/timing/desc/icon，找不到返回 None。
    """
    if not sref or "/" not in sref:
        return None
    side, key = sref.split("/", 1)
    if side == "passive":
        info = PASSIVES.get(key)
        if not info:
            return None
        return {"name": info["name"], "grade": "被动", "owner": ROLES[key]["title"],
                "ap": "0", "cd": "无冷却（常驻生效）", "limit": info.get("limitText", "无"),
                "timing": info.get("timing", ""), "desc": info.get("full", ""),
                "icon": ROLES[key]["img"]}
    if side in ROLES:
        d = skill_def(side, key)
        if not d:
            return None
        ap = d.get("ap", 0)
        return {"name": d["n"], "grade": d.get("g", "—"),
                "owner": ROLES[side]["title"],
                "ap": str(ap) if ap else "被动 0",
                "cd": (f"{ap} 回合（冷却 = AP 消耗）" if d.get("k") == "act" and ap
                       else "无（被动/常驻）"),
                "limit": d.get("limitText", "无"), "timing": d.get("timing", ""),
                "desc": d.get("full") or d.get("d", ""), "icon": ROLES[side]["img"]}
    if side in ("king", "mouse"):
        try:
            idx = int(key)
        except ValueError:
            return None
        lst = KING_SK if side == "king" else MICE_SK
        if not (0 <= idx < len(lst)):
            return None
        s = lst[idx]
        return {"name": s["n"], "grade": f"{s.get('s', '')}技能",
                "owner": "鼠大王" if side == "king" else "鼠小弟",
                "ap": "无 AP（每回合选 2 个技能）", "cd": f"{s.get('cd', 0)} 回合",
                "limit": "无", "timing": "敌方回合",
                "desc": s.get("full") or (KING_DESC.get(s["n"], "") if side == "king"
                                          else MOUSE_SUMS.get(s["n"], "")),
                "icon": "king_c.png" if side == "king" else "mouse_c.png"}
    return None


# 角色基础数值（定版：生命 A24/B26/C34；普攻 猫3/狗6/龟4；AP 2/回合）
ROLES = {
    "A": {"name": "猫", "title": "猫 · 牧师", "hp": 24, "atk": 3, "img": "cat_c.png"},
    "B": {"name": "狗", "title": "狗 · 法师", "hp": 26, "atk": 6, "img": "dog_c.png"},
    "C": {"name": "龟", "title": "龟 · 坦克", "hp": 34, "atk": 4, "img": "turtle_c.png"},
}
ORDER = ["A", "B", "C"]
KING_HP = 100
MOUSE_HP = 40
BASE_AP = 2


def asset(name):
    return os.path.join(ASSETS_DIR, name)
