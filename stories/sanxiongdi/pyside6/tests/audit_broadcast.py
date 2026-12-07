# -*- coding: utf-8 -*-
"""播报审计：跑若干局，收集全部记录条目，验证：
1) 技能条目（带 sref）数量充足（施法/被动/反击/结算触发都有）；
2) 每条 sref 都能在数据表查到详情（data.skill_detail 不返回 None）；
3) 敌方技能（小鼠/鼠王）也有技能条目。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from game import ai, data, skills as sk, flow as flowmod
from game.bridge import Pump
from game.data import ORDER
from game.engine import Game


def collect(mode, seed):
    g = Game({}, {}, seed=seed)
    pump = Pump()
    pump.push(flowmod.battle_loop(g, mode))
    logs = []
    steps = 0
    while True:
        kind, item = pump.next_item()
        steps += 1
        if steps > 200000:
            raise RuntimeError("步数超限")
        if kind == "done":
            raise RuntimeError("未终局")
        if kind == "input":
            S = g.S
            k = item.get("kind")
            if k == "hide":
                used = {S["players"][p]["pos"] for p in ORDER if S["players"][p]["pos"] >= 0}
                c = g.rnd(36)
                while c in used:
                    c = g.rnd(36)
                pump.respond({"cell": c})
            elif k == "order":
                order = list(ORDER)
                g.rng.shuffle(order)
                pump.respond({"order": order})
            elif k == "pturn":
                p = S["players"][item["pid"]]
                cmd, gen = ai.ai_next_action(g, p)
                if cmd == "end":
                    if p["ap"] > 0 and p["hp"] < p["max"] and g.rng.random() < 0.6:
                        pump.respond({"cmd": "act", "gen": sk.act_rest(g, p)})
                    else:
                        pump.respond({"cmd": "end"})
                else:
                    pump.respond({"cmd": "act", "gen": gen})
            elif k == "king":
                cmd, gen = ai.king_ai_next(g)
                pump.respond({"cmd": "end"} if cmd == "end" else {"cmd": "act", "gen": gen})
        else:
            if item.get("t") == "log":
                logs.append(item)
            if item.get("t") == "over":
                return logs


if __name__ == "__main__":
    bad = []
    total_skill = 0
    sides = set()
    for mode in ("player", "host"):
        for seed in (3, 11, 42):
            logs = collect(mode, seed)
            skill_logs = [l for l in logs if l.get("sref")]
            total_skill += len(skill_logs)
            for l in skill_logs:
                sides.add(l["sref"].split("/")[0])
                if data.skill_detail(l["sref"]) is None:
                    bad.append((mode, seed, l["sref"], l["text"][:30]))
            print(f"[{mode}] seed={seed}: 记录 {len(logs)} 条，技能条 {len(skill_logs)} 条")
    print("技能条覆盖方:", sorted(sides))
    print("技能条总数:", total_skill)
    print("无法查到详情的 sref:", bad if bad else "无")
    assert not bad and total_skill > 100 and {"king", "mouse"} <= sides
    print("播报审计通过")
