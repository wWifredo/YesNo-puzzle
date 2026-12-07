# -*- coding: utf-8 -*-
"""逻辑层自测：同步驱动事件泵（无 Qt），双模式多局打到终局。"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from game import ai, skills as sk, flow as flowmod
from game.bridge import Pump
from game.data import ORDER
from game.engine import Game


def play(mode, seed):
    g = Game({}, {}, seed=seed)
    pump = Pump()
    pump.push(flowmod.battle_loop(g, mode))
    steps = 0
    while True:
        kind, item = pump.next_item()
        steps += 1
        if steps > 200000:
            raise RuntimeError(f"[{mode} seed={seed}] 步数超限，未终局")
        if kind == "done":
            raise RuntimeError(f"[{mode} seed={seed}] 生成器结束但没打出终局")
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
            if item.get("t") == "over":
                return {"win": item["win"], "rounds": g.S["round"], "steps": steps,
                        "kingHp": g.S["king"]["hp"]}


if __name__ == "__main__":
    wins = losses = 0
    for mode in ("player", "host"):
        for seed in (1, 7, 42):
            r = play(mode, seed)
            tag = "胜" if r["win"] else "负"
            if r["win"]:
                wins += 1
            else:
                losses += 1
            print(f"[{mode}] seed={seed}: {tag} · 打到第 {r['rounds']} 回合 · 鼠王余血 {r['kingHp']} · 事件步 {r['steps']}")
    print(f"自测完成：{wins} 胜 {losses} 负，全部正常终局")
