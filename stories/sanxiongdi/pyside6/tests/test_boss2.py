# -*- coding: utf-8 -*-
"""BOSS2 · 百变小鹦测试：FakeCtx 同步驱动 game/boss2.run(ctx)，断言三条路径 + 抽题规则。

运行：.venv/bin/python tests/test_boss2.py
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from game import boss2

NAMES = {"A": "阿猫", "B": "阿狗", "C": "阿龟"}


class FakeCtx:
    """最小 ctx：log/banner/big/pause/sync/ask 都是生成器，ask 的返回值由驱动脚本 send 回来。"""

    def __init__(self, hp=None, seed=1, persp="player"):
        self.names = dict(NAMES)
        self.hp = dict(hp or {"A": 10, "B": 10, "C": 10})
        self.maxhp = dict(self.hp)
        self.view = {}
        self.persp = persp
        self.rng = random.Random(seed)
        self.logs = []      # [(text, cls)]
        self.banners = []
        self.bigs = []

    def log(self, text, cls="narr"):
        self.logs.append((text, cls))
        yield ("log", text)

    def banner(self, text):
        self.banners.append(text)
        yield ("banner", text)

    def big(self, title, sub=""):
        self.bigs.append((title, sub))
        yield ("big", title)

    def pause(self, ms):
        yield ("pause", ms)

    def sync(self):
        yield ("sync", None)

    def ask(self, kind):
        a = yield ("ask", kind)
        return a or {}


def drive(ctx, decide, max_steps=100000):
    """跑完 run(ctx)；decide(ctx) 在每个 ask 时给出 act dict。返回 run 的返回值。"""
    gen = boss2.run(ctx)
    send = None
    started = False
    steps = 0
    while True:
        steps += 1
        if steps > max_steps:
            raise RuntimeError("步数超限，未终局")
        try:
            item = gen.send(send) if started else next(gen)
            started = True
        except StopIteration as e:
            return e.value
        send = None
        if item[0] == "ask":
            send = decide(ctx)


def decide_same(ctx):
    return boss2.auto_action(ctx.view, "same")


def make_decide_differ_first_round():
    def decide(ctx):
        if ctx.view.get("screen") == "quiz" and ctx.view.get("phase") == "ask" \
                and ctx.view.get("round") == 1:
            return boss2.auto_action(ctx.view, "differ")
        return boss2.auto_action(ctx.view, "same")
    return decide


def test_win_path():
    ctx = FakeCtx(seed=3)
    result = drive(ctx, decide_same)
    assert result == "win", result
    assert ctx.view["screen"] == "clear", ctx.view["screen"]
    assert ctx.view["foeHp"] == 0
    assert ctx.view["clear"]["ending"]["title"] == "通 关"
    assert ctx.view["clear"]["all"] == []  # 正式版就是占位，无正文
    assert all(h > 0 for h in ctx.hp.values())
    same_casts = [t for t, c in ctx.logs if c == "cast" and "答案一致：百变小鹦 生命 −" in t]
    assert len(same_casts) == 5, same_casts
    assert "（现 0）" in same_casts[-1]
    print("① 全一致路径：win，落到 clear 屏，小鹦 5 血扣完 ✓")


def test_differ_path():
    ctx = FakeCtx(seed=5)
    result = drive(ctx, make_decide_differ_first_round())
    assert result == "win", result
    for name in NAMES.values():
        line = f"{name} 生命 −1"
        assert any(t == line and c == "sys" for t, c in ctx.logs), line
    assert ctx.hp == {"A": 9, "B": 9, "C": 9}, ctx.hp
    print("② 不一致路径：三人各 −1，log 逐人有「生命 −1」行，之后一致打赢 ✓")


def test_death_path():
    ctx = FakeCtx(hp={"A": 1, "B": 10, "C": 10}, seed=5)
    result = drive(ctx, make_decide_differ_first_round())
    assert result == "lose", result
    assert ctx.hp["A"] == 0
    assert ctx.view["screen"] == "ending", ctx.view["screen"]
    title = ctx.view["ending"]["title"]
    assert "疯" in title and "院" in title, title
    lines = [x.get("t", "") for x in ctx.view["endingLines"]]
    assert any("护士视角" in t for t in lines)
    assert any("玩家视角" in t for t in lines)
    assert any("倒在了羽林里" in t for t, c in ctx.logs)
    print("③ 死亡路径：A 归零判负，落到 ending 屏，结局1·疯人院全文（含双视角）✓")


def test_draw_rules():
    bank = boss2.BANK
    assert len(bank) == 67
    cats = {}
    for q in bank:
        cats[q["cat"]] = cats.get(q["cat"], 0) + 1
    assert cats == {"daily": 20, "truth": 7, "know": 20, "brain": 20}, cats
    assert sum(1 for q in bank if q.get("wild")) == 5
    for seed in range(200):
        rng = random.Random(seed)
        st = boss2.new_draw_state()
        seen = set()
        for i in range(40):
            q, reshuffled = boss2.draw_question(st, rng)
            if reshuffled:
                seen = set()
            assert q["id"] not in seen, (seed, q["id"])
            seen.add(q["id"])
            if i == 0:
                assert not q.get("wild") and q["cat"] != "know", ("第一题必须是普通题", q)
            assert st["wild"] <= 3, st
            assert st["know"] <= 4, st
    print("④ 抽题：200 个种子 × 40 题，第一题必普通题、wild≤3、know≤4、单轮不重复 ✓")


if __name__ == "__main__":
    test_win_path()
    test_differ_path()
    test_death_path()
    test_draw_rules()
    print("test_boss2 全部通过")
