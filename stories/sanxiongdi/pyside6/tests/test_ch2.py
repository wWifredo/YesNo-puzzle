# -*- coding: utf-8 -*-
"""第二章 · 海龟汤移植测试：FakeCtx 实现 ctx 协议驱动 game/ch2.run。

运行：.venv/bin/python tests/test_ch2.py（或 pytest tests/test_ch2.py）
脚本里的 {"action": "__probe__", "fn": callable} 会在该次 ask 前执行断言探针。
"""
import json
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

from game import ch2

NAMES = {"A": "阿橘", "B": "旺财", "C": "慢慢"}
_keepalive = []


class FakeCtx:
    def __init__(self, script=None, auto=False):
        self.names = dict(NAMES)
        self.hp = {"A": 20, "B": 22, "C": 30}
        self.maxhp = dict(self.hp)
        self.view = {}
        self.persp = "host"
        self.rng = random.Random(42)
        self.script = list(script or [])
        self.auto = auto
        self.logs = []
        self.banners = []

    # ctx 协议：全部是生成器（与整合层一致，yield from 消费）
    def log(self, text, cls="narr"):
        self.logs.append((text, cls))
        if False:
            yield

    def banner(self, text):
        self.banners.append(text)
        if False:
            yield

    def big(self, title, sub):
        self.banners.append(title)
        if False:
            yield

    def pause(self, ms):
        if False:
            yield

    def sync(self):
        if False:
            yield

    def ask(self, kind):
        if False:
            yield
        while True:
            if self.script:
                a = self.script.pop(0)
                if a.get("action") == "__probe__":
                    a["fn"](self)
                    continue
                return a
            if self.auto:
                a = ch2.auto_action(self.view)
                if a is None:
                    raise AssertionError("auto_action 无动作但流程未结束")
                return a
            raise AssertionError("脚本耗尽，流程未结束")


def drive(ctx):
    gen = ch2.run(ctx)
    while True:
        try:
            next(gen)
        except StopIteration:
            return


def probe(fn):
    return {"action": "__probe__", "fn": fn}


# ---------------------------------------------------------------------- 测试


def test_data_integrity():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "ch2.json")
    raw = open(path, encoding="utf-8").read()
    for bad in ("天一", "二木", "包子"):
        assert bad not in raw, f"真名泄漏: {bad}"
    d = json.loads(raw)
    assert len(d["faces"]) == 27, len(d["faces"])
    assert d["taskOrder"] == ["cause", "identity", "cry"]
    assert d["sealedTasks"]["identity"] == {"A": "猫", "B": "狗", "C": "龟"}
    assert "{pc.c}" in d["tasks"]["cry"]["desc"]
    assert "{pc.a}" in d["sealedTasks"]["cry"]["text"]
    for key in ("rules", "common", "byPc", "taskGuide", "callbacks"):
        assert d["host"][key], key
    assert d["stages"]["title"]["title"] == "第二章 · 过往"
    assert len(d["stages"]["farewell"]["lines"]) == 3
    assert [r["key"] for r in d["read"]] == ["open", "rules"]


def test_full_flow_with_rejections():
    def p_unpublished(ctx):
        assert ctx.view["screen"] == "soup"
        assert ctx.view["facesShown"] == 27
        assert ctx.view["tasks"]["cause"]["subs"] == {}, "未发布任务不应能提交"

    def p_truth_rejected(ctx):
        assert ctx.view["truth"] == "", "三任务未全 done 前 truth 应被拒"
        assert ctx.view["canContinue"] is False

    def p_wrong(ctx):
        sub = ctx.view["tasks"]["cause"]["subs"]["A"]
        assert sub["verdict"] == "wrong"
        assert ctx.view["tasks"]["cause"]["done"] is False

    def p_cause_done(ctx):
        t = ctx.view["tasks"]["cause"]
        assert t["done"] is True
        rev = [r for r in ctx.view["reveals"] if r["task"] == "cause"]
        assert len(rev) == 1
        joined = "\n".join(rev[0]["lines"])
        assert "阿橘" in joined and "安乐死" in joined
        assert "旺财" in joined and "狗贩子" in joined
        assert "慢慢" in joined and "二十五岁" in joined

    script = [
        {"action": "continue"},                                        # title 转场
        {"action": "submit", "task": "cause", "text": "抢先提交"},      # 未发布 → 拒
        probe(p_unpublished),
        {"action": "truth"},                                           # 太早 → 拒
        probe(p_truth_rejected),
        {"action": "publish", "task": "cause"},
        {"action": "publish", "task": "cause"},                        # 重复发布 → 忽略不报错
        {"action": "submit", "task": "cause", "text": "绝症，被安乐死"},   # actor=A
        {"action": "setActor", "pc": "B"},
        {"action": "submit", "task": "cause", "text": "被狗贩子杀害"},
        {"action": "setActor", "pc": "C"},
        {"action": "submit", "task": "cause", "text": "老死的"},
        {"action": "judge", "task": "cause", "pc": "A", "right": False},   # A 判错
        probe(p_wrong),
        {"action": "setActor", "pc": "A"},
        {"action": "submit", "task": "cause", "text": "绝症，爸爸送它安乐死"},  # 判错可重填
        {"action": "judge", "task": "cause", "pc": "A", "right": True},
        {"action": "judge", "task": "cause", "pc": "B", "right": True},
        {"action": "judge", "task": "cause", "pc": "C", "right": True},
        probe(p_cause_done),
    ]
    ctx = FakeCtx(script, auto=True)   # 剩余 identity/cry/truth/continue/farewell 走 auto
    drive(ctx)
    v = ctx.view
    assert v["screen"] == "gate" and v["gateKey"] == "farewell"
    assert all(v["tasks"][t]["done"] for t in ("cause", "identity", "cry"))
    # identity 揭晓：三人种族与正式版一致
    rev_i = [r for r in v["reveals"] if r["task"] == "identity"][0]
    assert rev_i["lines"] == ["阿橘 —— 猫", "旺财 —— 狗", "慢慢 —— 龟"], rev_i["lines"]
    # cry 揭晓：整段且三名玩家名都已替换
    rev_c = [r for r in v["reveals"] if r["task"] == "cry"][0]
    cry_text = "\n".join(rev_c["lines"])
    for n in NAMES.values():
        assert n in cry_text
    assert "{pc" not in cry_text
    # 汤底：换名完成、无占位符残留
    assert v["truth"] and "{pc" not in v["truth"]
    for n in NAMES.values():
        assert n in v["truth"]
    # 主持人速查全量在 view 里
    hr = v["hostRef"]
    assert hr["rules"] and hr["common"] and hr["taskGuide"] and hr["callbacks"]
    assert set(hr["byPc"]) == {"A", "B", "C"}


def test_empty_and_truncated_submit():
    def p_empty(ctx):
        assert ctx.view["tasks"]["identity"]["subs"] == {}, "空文本应被拒"

    def p_long(ctx):
        sub = ctx.view["tasks"]["identity"]["subs"]["A"]
        assert len(sub["text"]) == 40 and sub["verdict"] == "wait"

    script = [
        {"action": "continue"},
        {"action": "publish", "task": "identity"},
        {"action": "submit", "task": "identity", "text": "   "},
        probe(p_empty),
        {"action": "submit", "task": "identity", "text": "答" * 50},
        probe(p_long),
    ]
    ctx = FakeCtx(script, auto=True)
    drive(ctx)
    assert ctx.view["tasks"]["identity"]["done"] is True


def test_auto_action_full_run():
    ctx = FakeCtx([], auto=True)
    drive(ctx)
    v = ctx.view
    assert v["gateKey"] == "farewell" and v["screen"] == "gate"
    assert len(v["reveals"]) == 3
    assert v["truth"] != ""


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

    stub = Stub()
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    data = json.load(open(os.path.join(base, "data", "ch2.json"), encoding="utf-8"))
    tasks = {t: {"published": True, "done": False, "title": data["tasks"][t]["title"],
                 "desc": "x", "doneText": data["tasks"][t]["done"],
                 "subs": {"A": {"text": "答", "verdict": "wait"}}} for t in data["taskOrder"]}
    stub.set_state({
        "screen": "gate", "gateTitle": "第二章 · 过往",
        "gateLines": [{"t": "他的声音消失在黑暗里。", "small": False}],
        "gateBtn": "继 续", "gateKey": "title", "persp": "host",
        "faces": data["faces"], "facesShown": 3, "taskOrder": data["taskOrder"],
        "tasks": tasks, "party": [{"id": p, "name": NAMES[p], "hp": 10, "max": 10} for p in "ABC"],
        "actor": "A", "reveals": [{"task": "identity", "title": "t", "lines": ["阿橘 —— 猫"]}],
        "truth": "", "truthTitle": "汤底", "canContinue": False,
        "hostRead": data["read"], "hostRef": data["host"],
    })
    engine = QQmlApplicationEngine()
    engine.rootContext().setContextProperty("story", stub)
    engine.load(os.path.join(base, "qml", "Ch2.qml"))
    assert engine.rootObjects(), "Ch2.qml 加载失败"
    app.processEvents()
    # 切到 soup 画面再渲染一遍
    s = dict(stub._state); s["screen"] = "soup"
    stub.set_state(s)
    app.processEvents()
    # 受控拆卸：先销毁 engine（stub 仍存活），避免退出时绑定重算读到 null 的 story
    del engine
    app.processEvents()
    _keepalive.append(stub)


if __name__ == "__main__":
    test_data_integrity(); print("ok data")
    test_full_flow_with_rejections(); print("ok full flow")
    test_empty_and_truncated_submit(); print("ok submit rules")
    test_auto_action_full_run(); print("ok auto")
    test_qml_loads_offscreen(); print("ok qml")
    print("ALL PASS")
