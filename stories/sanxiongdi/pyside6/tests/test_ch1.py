# -*- coding: utf-8 -*-
"""第一章（标题+大厅+密室+藏匿）全流程测试。

FakeCtx 实现整合层 ctx 协议；ask 先消费脚本队列（可按 kind 过滤、可为 callable），
队列空了用 game.ch1.auto_action(view) 自动推进（投票自动投齐）。
运行：.venv/bin/python -m pytest tests/test_ch1.py -q  或直接 python tests/test_ch1.py
"""
import copy
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

from game import ch1


class StopFlow(Exception):
    pass


class FakeCtx:
    def __init__(self, persp="player", script=None, seed=42):
        self.names = {"A": "", "B": "", "C": ""}
        self.hp = {}
        self.maxhp = {}
        self.view = {}
        self.persp = persp
        self.rng = random.Random(seed)
        self.script = list(script or [])
        self.logs = []        # (text, cls)
        self.bigs = []        # (title, sub)
        self.banners = []
        self.snapshots = []   # sync 时的 view 深拷贝

    # ---- 事件型（生成器） ----
    def log(self, text, cls=""):
        self.logs.append((text, cls))
        if False:
            yield

    def banner(self, text):
        self.banners.append(text)
        if False:
            yield

    def big(self, title, sub):
        self.bigs.append((title, sub))
        if False:
            yield

    def pause(self, ms):
        if False:
            yield

    def sync(self):
        self.snapshots.append(copy.deepcopy(self.view))
        if False:
            yield

    # ---- 输入 ----
    def ask(self, kind):
        action = None
        for i, item in enumerate(self.script):
            if isinstance(item, dict) and item.get("kind") not in (None, kind):
                continue
            action = item(self.view, kind) if callable(item) else item
            del self.script[i]
            break
        if action is None:
            action = ch1.auto_action(self.view)
        if action is None:
            raise StopFlow("no action for kind=%s screen=%s" % (kind, self.view.get("screen")))
        result = dict(action)
        result.pop("kind", None)
        if False:
            yield
        return result

    # ---- 断言辅助 ----
    def casts(self):
        return [t for t, c in self.logs if c == "cast"]

    def narrs(self):
        return [t for t, c in self.logs if c == "narr"]


def run_game(persp="player", script=None, seed=42):
    ctx = FakeCtx(persp=persp, script=script, seed=seed)
    gen = ch1.run(ctx)
    while True:
        try:
            next(gen)
        except StopIteration:
            return ctx


# ------------------------------------------------------------------ 速通全通


def test_speedrun_full():
    ctx = run_game()
    casts = ctx.casts()
    narrs = ctx.narrs()
    # 大厅：三人名字全局生效（auto 用座位名 角色一/二/三）
    assert ctx.names == {"A": "角色一", "B": "角色二", "C": "角色三"}
    # C+水潭 -> 木盒；C+衣柜 -> 暗间四卡
    assert "获得：木盒" in casts
    for card in ("囚笼", "花瓶", "电脑", "大门"):
        assert "获得：%s" % card in casts, card
    assert any(t == "发现了同伴！" for t, _ in ctx.bigs)
    # 木盒+囚笼 -> E
    assert "获得：纸条（E）" in casts
    # 行李箱 000 -> A 脱困 + 钥匙；钥匙+囚笼 -> B 脱困
    assert "角色一 已脱困" in casts
    assert "角色二 已脱困" in casts
    assert "获得：钥匙" in casts
    assert sum(1 for t, _ in ctx.bigs if t == "同伴获救！") == 2
    # A+衣柜 -> C；A+花瓶 -> O；B+水潭 -> 显示器；显示器+电脑 -> H
    assert "获得：划痕（C）" in casts
    assert "获得：纸条（O）" in casts
    assert "获得：显示器" in casts
    assert "获得：屏幕（H）" in casts
    assert any(t == "线索集齐！" for t, _ in ctx.bigs)
    # lettersVisible：打开大门密码盘前 False、后 True
    room_snaps = [s for s in ctx.snapshots if s.get("screen") == "room"]
    assert room_snaps[0]["lettersVisible"] is False
    door_lock_idx = next(i for i, s in enumerate(ctx.snapshots)
                         if s.get("lock") and s["lock"]["id"] == "lock.door")
    assert ctx.snapshots[door_lock_idx]["lettersVisible"] is True
    first_true = next(i for i, s in enumerate(ctx.snapshots) if s["lettersVisible"])
    assert all(not s["lettersVisible"] for s in ctx.snapshots[:first_true])
    # 变 True 的那一刻，大门组合已经结算（密码盘已弹出）
    assert "obj.door|obj.pool" in ctx.snapshots[first_true]["tried"] \
        or (ctx.snapshots[first_true].get("lock") or {}).get("id") == "lock.door"
    # 大门 ECHO -> 密室完成（进入藏匿 + 第一章完转场）
    screens = [s.get("screen") for s in ctx.snapshots]
    assert "hide" in screens
    assert any("里面没有人" in n or "被砸中" in n for n in narrs)
    # 藏匿 5 轮跑完
    hide_snaps = [s for s in ctx.snapshots if s.get("screen") == "hide" and s.get("hide")]
    assert max(s["hide"]["round"] for s in hide_snaps) == 5
    assert any(s["hide"]["phase"] == "done" for s in hide_snaps)


def test_hide_bonus_unhit_plus3():
    # 主持人视角：每轮砸一个没人藏的点位（auto 选位都藏第一个未砸点位）
    smash_spots = ["spot.suitcase", "spot.vase", "spot.corner", "spot.desk", "spot.cage"]
    script = [{"kind": "smash", "action": "smash", "spot": s} for s in smash_spots]
    ctx = run_game(persp="host", script=script)
    # 密室速通路径无人受伤，进藏匿时满血；5 轮全没被砸中 -> 各 +3
    assert ctx.hp == {"A": 12 + 3, "B": 13 + 3, "C": 17 + 3}, ctx.hp
    assert "角色一 生命 +3" in ctx.casts()
    # 主持人视角点位不显示占用者
    hide_snaps = [s for s in ctx.snapshots if s.get("screen") == "hide" and s.get("hide")]
    assert hide_snaps
    for s in hide_snaps:
        for spot in s["hide"]["spots"]:
            assert spot["occupants"] == []


# ------------------------------------------------------------------ 规则拦截


def _lobby_gate_script():
    return []  # 大厅/转场全走 auto


def test_trapped_actor_refused():
    script = [
        {"kind": "room", "action": "setActor", "pc": "A"},
        {"kind": "room", "action": "tapCard", "card": "pc.a"},
        {"kind": "room", "action": "tapCard", "card": "obj.pool"},
    ]
    ctx = run_game(script=script)
    assert "被困中，无法行动" in ctx.casts()


def test_not_own_card_refused():
    script = [
        {"kind": "room", "action": "setActor", "pc": "C"},
        {"kind": "room", "action": "tapCard", "card": "pc.a"},
        {"kind": "room", "action": "tapCard", "card": "obj.pool"},
    ]
    ctx = run_game(script=script)
    assert "请选择自己的角色" in ctx.casts()


def test_vote_timeout_voids():
    script = [{"kind": "vote", "action": "__timeout__"}]
    ctx = run_game(script=script)
    assert "超时未表决，提案作废" in ctx.casts()
    # 超时作废后 auto 重提并最终全通
    assert "获得：木盒" in ctx.casts()


def test_vote_reject_voids():
    script = [{"kind": "vote", "action": "vote", "pc": "A", "yes": False}]
    ctx = run_game(script=script)
    assert "提案被拒绝" in ctx.casts()
    assert "获得：木盒" in ctx.casts()


def test_revive_when_hp_zero():
    # C 反复用 水潭+衣柜（actor −1）把自己扣到 0 -> 其余两人各 −1（最低留 1），C 回 1
    script = []
    for _ in range(17):
        script.append({"kind": "room", "action": "tapCard", "card": "obj.pool"})
        script.append({"kind": "room", "action": "tapCard", "card": "obj.wardrobe"})
    ctx = run_game(script=script)
    revive = [t for t in ctx.casts() if "倒下了" in t]
    assert revive and "角色三" in revive[0]
    assert "把他拉了回来" in revive[0]
    # 复活结算那一拍的快照：倒下者回 1，其余两人各 −1
    snap = next(s for s in ctx.snapshots
                if s.get("screen") == "room"
                and s["hp"] == {"A": 11, "B": 12, "C": 1})
    assert snap is not None


def test_lock_wrong_code():
    script = [
        {"kind": "room", "action": "tapCard", "card": "pc.c"},
        {"kind": "room", "action": "tapCard", "card": "obj.suitcase"},
        {"kind": "lock", "action": "lockTry", "code": "999"},
    ]
    ctx = run_game(script=script)
    assert "密码不对" in ctx.casts()
    # 输错后 auto 继续输对并全通
    assert "角色一 已脱困" in ctx.casts()


def test_data_counts():
    assert len(ch1.COMBOS) == 70
    assert len(ch1.CARDS) == 20
    assert len(ch1.LOCKS) == 2
    assert len(ch1.DATA["hide"]["spots"]) == 8
    assert ch1.DATA["pcs"] == [{"id": "pc.a", "hp": 12}, {"id": "pc.b", "hp": 13},
                                {"id": "pc.c", "hp": 17}]
    assert ch1.REVIVE == {"cost": 2, "hp": 1, "floor": 1}


def _ensure_egl():
    """本机 VM 缺 libEGL.so.1 时生成符号桩库并预加载（offscreen+软件渲染不会真调用 EGL）。"""
    try:
        import PySide6.QtGui  # noqa: F401
        return
    except ImportError:
        pass
    import ctypes
    import subprocess
    import tempfile
    syms = ["eglBindAPI", "eglChooseConfig", "eglCreateContext", "eglCreatePbufferSurface",
            "eglDestroyContext", "eglDestroySurface", "eglGetConfigAttrib", "eglGetConfigs",
            "eglGetCurrentContext", "eglGetCurrentDisplay", "eglGetCurrentSurface",
            "eglGetError", "eglGetProcAddress", "eglMakeCurrent", "eglQueryContext",
            "eglQueryString", "eglSwapBuffers", "eglSwapInterval"]
    d = tempfile.mkdtemp(prefix="egl-stub-")
    src = os.path.join(d, "egl.c")
    with open(src, "w") as f:
        f.write("".join("void* %s(void){return 0;}\n" % s for s in syms))
    out = os.path.join(d, "libEGL.so.1")
    subprocess.run(["gcc", "-shared", "-fPIC", "-Wl,-soname,libEGL.so.1", "-o", out, src],
                   check=True)
    ctypes.CDLL(out, mode=ctypes.RTLD_GLOBAL)


_keepalive = []


def test_qml_loads_offscreen():
    os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
    os.environ.setdefault("QT_QUICK_BACKEND", "software")
    _ensure_egl()
    from PySide6.QtCore import QObject, Property, Signal, Slot
    from PySide6.QtGui import QGuiApplication
    from PySide6.QtQml import QQmlApplicationEngine

    app = QGuiApplication.instance() or QGuiApplication([])

    class Stub(QObject):
        stateChanged = Signal()

        def __init__(self):
            super().__init__()
            self._state = {}
            self.acts = []

        def _get_state(self):
            return self._state

        def set_state(self, s):
            self._state = s
            self.stateChanged.emit()

        state = Property("QVariantMap", _get_state, notify=stateChanged)
        logModel = Property("QVariant", lambda self: [], constant=True)
        assetsUrl = Property(str, lambda self: "file://" + os.path.join(
            os.path.dirname(os.path.abspath(__file__)), "..", "assets") + "/", constant=True)

        @Slot(str, str)
        def act(self, name, payload):
            self.acts.append((name, payload))

    # 用真实 run 的 view 快照喂 QML（每个 screen 各渲染一遍）
    ctx = run_game(persp="host")
    by_screen = {}
    for s in ctx.snapshots:
        by_screen.setdefault(s.get("screen"), s)
    assert {"title", "lobby", "gate", "room", "hide"} <= set(by_screen), set(by_screen)

    stub = Stub()
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    engine = QQmlApplicationEngine()
    engine.rootContext().setContextProperty("story", stub)
    for fname in ("Lobby.qml", "Ch1.qml"):
        stub.set_state(by_screen["room"])
        engine.load(os.path.join(base, "qml", fname))
        assert engine.rootObjects(), fname + " 加载失败"
    for screen in ("title", "lobby", "gate", "room", "hide"):
        stub.set_state(by_screen[screen])
        app.processEvents()
    del engine
    app.processEvents()
    _keepalive.append(stub)


if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for fn in fns:
        fn()
        print("PASS", fn.__name__)
    print("ALL %d TESTS PASS" % len(fns))
