# -*- coding: utf-8 -*-
"""把技能表 v7（xlsx 定稿）的全文并入 data/*.json，供技能详情卡直出。

- 玩家技能：按名称匹配，补 full（效果全文）/limitText（限制原文）/timing（触发时机），
  并从限制原文派生数值 limit（每场限用次数：限1次→1、限2次/限两次→2；与 demo 定稿一致）
- 常驻被动三行 → player_skills.json 的 passives 段
- 敌方技能：按名称匹配，补 full（效果全文）
可重复运行（幂等）。
"""
import json
import os

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = "/home/hatch/workspace/sanxiongdi/boss1-skill-table-v7.xlsx"
NAME_ALIAS = {"灭世荆棘龙龟": "灭世荆棘龙龟·同归于尽的艺术"}


def derive_limit(text):
    if "每回合限" in text:  # 每回合限1次由引擎的回合标志把关，不是每场次数
        return None
    if "限1次" in text or "限用1次" in text:
        return 1
    if "限2次" in text or "限两次" in text:
        return 2
    return None


wb = openpyxl.load_workbook(XLSX, read_only=True)
ws = wb["技能表"]
by_name = {}
passives = {}
ROLE_PID = {"猫": "A", "狗": "B", "龟": "C"}
for r in list(ws.iter_rows(values_only=True))[1:]:
    if not r[2]:
        continue
    role, cat, name = r[0], r[1], r[2]
    entry = {"full": (r[9] or "").strip(), "limitText": (r[7] or "无").strip(),
             "timing": (r[8] or "").strip(), "cat": cat or ""}
    if cat == "常驻被动":
        passives[ROLE_PID[role]] = {"name": name, **entry}
    else:
        by_name[name] = entry

p_path = os.path.join(ROOT, "data", "player_skills.json")
p = json.load(open(p_path))
missed = []
for pid in "ABC":
    for s in p["pool"][pid] + p["innate"].get(pid, []):
        info = by_name.get(NAME_ALIAS.get(s["n"], s["n"]))
        s.pop("limit", None)  # 先清掉旧值（含首版误并入的文本），再按原文派生
        if info:
            s.update(info)
            num = derive_limit(info["limitText"])
            if num:
                s["limit"] = num
        else:
            missed.append(s["n"])
p["passives"] = passives
json.dump(p, open(p_path, "w"), ensure_ascii=False, indent=1)
print("玩家技能未匹配:", missed or "无")

ws2 = wb["敌方技能"]
efull = {}
for r in list(ws2.iter_rows(values_only=True))[1:]:
    if r[1]:
        efull[r[1]] = (r[4] or "").strip()
e_path = os.path.join(ROOT, "data", "enemy_skills.json")
e = json.load(open(e_path))
emissed = []
for s in e["mice"] + e["king"]:
    if s["n"] in efull:
        s["full"] = efull[s["n"]]
    else:
        emissed.append(s["n"])
json.dump(e, open(e_path, "w"), ensure_ascii=False, indent=1)
print("敌方技能未匹配:", emissed or "无")
