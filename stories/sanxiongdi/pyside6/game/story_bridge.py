# -*- coding: utf-8 -*-
"""剧情流程桥接：标题 → 选角大厅 → 第一章 → 第二章 →（BOSS1 由 GameBridge 接手）
→ BOSS2 → 通关/结局屏。

与 BOSS1 的 GameBridge 并列：本桥只管剧情章节（game/ch1.py、game/ch2.py、
game/boss2.py）。章节逻辑是生成器，按统一 ctx 协议产出事件：

  ctx.log(text, cls) / ctx.banner(text) / ctx.big(title, sub) / ctx.pause(ms)
  ctx.sync() / a = yield from ctx.ask(kind)

事件经 StoryPump 逐个泵出；banner / big 以 view 字段下发（带 seq，QML 见 seq
变化才播动画——「只加载新的」）；投票类倒计时由 view["countdown"] 驱动，
到 0 时向当前 ask 送 {"action": "__timeout__"}。
"""
import json
import os
import random

from PySide6.QtCore import QObject, Signal, Slot, Property, QTimer

from . import data
from .bridge import LogModel

PIDS = ["A", "B", "C"]
# 第一、二章初始生命：正式版 stories/sanxiongdi/story.js 的 pcs（12/13/17）
STORY_HP = {"A": 12, "B": 13, "C": 17}
DUR = {"log": 30, "sync": 20, "banner": 1250, "big": 1700, "pause": 0}


class Ctx:
    """章节生成器共用的上下文：名字/生命跨章携带，view 是唯一的渲染状态出口。"""

    def __init__(self, names, hp, maxhp):
        self.names = dict(names)
        self.hp = dict(hp)
        self.maxhp = dict(maxhp)
        self.view = {"screen": "", "chapter": "", "persp": "player"}
        self.persp = "player"
        self.rng = random.Random()
        self.result = None

    # —— 事件生成器（章节里用 yield from 调用）——
    def log(self, text, cls=""):
        yield {"t": "log", "text": text, "cls": cls}

    def banner(self, text):
        v = self.view.get("banner") or {}
        self.view["banner"] = {"text": text, "seq": v.get("seq", 0) + 1}
        yield {"t": "banner"}

    def big(self, title, sub):
        v = self.view.get("bigCard") or {}
        self.view["bigCard"] = {"title": title, "sub": sub, "seq": v.get("seq", 0) + 1}
        yield {"t": "big"}

    def pause(self, ms):
        yield {"t": "pause", "ms": ms}

    def sync(self):
        self.view["persp"] = self.persp
        yield {"t": "sync"}

    def ask(self, kind):
        ans = yield {"t": "input", "kind": kind}
        return ans or {}


class StoryPump:
    """生成器栈：章节 run() 依次压栈；捕获 StopIteration.value 作为章节结果。"""

    def __init__(self):
        self.stack = []
        self._send = None
        self._has_send = False
        self.finished = []  # [(gen_name, return_value)]

    def push(self, gen, name):
        # 新生成器尚未启动：上一段遗留的 send 值不能送进它，清掉
        self._send = None
        self._has_send = False
        self.stack.append((gen, name))

    def respond(self, value):
        self._send = value
        self._has_send = True

    def next_item(self):
        while self.stack:
            gen, name = self.stack[-1]
            try:
                if self._has_send:
                    # 先消费再 send：send 让生成器直接结束时抛 StopIteration，
                    # 若先清标志会把旧值留给下一个生成器（曾导致向未启动的
                    # 生成器 send 而崩溃）
                    val, self._send, self._has_send = self._send, None, False
                    ev = gen.send(val)
                else:
                    ev = next(gen)
            except StopIteration as stop:
                self.stack.pop()
                self.finished.append((name, stop.value))
                continue
            if isinstance(ev, dict) and ev.get("t") == "input":
                return ("input", ev)
            return ("event", ev)
        return ("done", None)


class StoryBridge(QObject):
    stateChanged = Signal()
    logsChanged = Signal()
    chainToBoss1 = Signal("QVariantMap")   # 名字表 → Main 切到 BOSS1 大厅
    storyDone = Signal(str)                # BOSS2 结果 win/lose（或 aborted）
    chainChanged = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self._state = {}
        self.log_model = LogModel(self)
        self.ctx = None
        self.pump = StoryPump()
        self.pending = None
        self.auto = False
        self.timeScale = 1.0
        self.chainActive = False
        self._chapter = ""
        self._cur_module = None      # 当前章节模块（取 auto_action）
        self._stage = "idle"         # idle / story(ch1,ch2) / boss1 / boss2 / done
        self._awaiting_boss2 = False
        self._auto_misses = 0
        self.timer = QTimer(self)
        self.timer.setSingleShot(True)
        self.timer.timeout.connect(self._step)
        self._cd_timer = QTimer(self)
        self._cd_timer.setInterval(100)
        self._cd_timer.timeout.connect(self._cd_tick)
        self._cd_left = 0.0

    # ---------------- 属性 ----------------
    state = Property("QVariantMap", lambda self: self._state, notify=stateChanged)
    logModel = Property("QVariant", lambda self: self.log_model, constant=True)

    @Property(str, constant=True)
    def assetsUrl(self):
        return "file://" + data.ASSETS_DIR + "/"

    awaitingBoss2 = Property(bool, lambda self: self._awaiting_boss2,
                             notify=chainChanged)

    @Slot()
    def chainEnded(self):
        """BOSS1 在串联模式下打输（或玩家放弃）：串联到此结束。"""
        self._awaiting_boss2 = False
        self.chainActive = False
        self.chainChanged.emit()

    # ---------------- 流程控制 ----------------
    def start(self):
        """从标题屏开始整条剧情线（第一章 → 第二章）。"""
        from . import ch1, ch2  # 延迟导入：章节模块
        self.ctx = Ctx({"A": "", "B": "", "C": ""}, STORY_HP, STORY_HP)
        self.pump = StoryPump()
        self.log_model.clear()
        self.logsChanged.emit()
        self.chainActive = True
        self._chapter = "ch1"
        self._stage = "story"
        self._cur_module = ch1
        self.pump.push(ch1.run(self.ctx), "ch1")
        self._pending_next = ch2  # 第一章结束后接第二章
        self._sync()
        self.timer.start(60)

    @Slot("QVariantMap", "QVariantMap")
    def startBoss2(self, hp, maxhp):
        self._awaiting_boss2 = False
        self.chainChanged.emit()
        """BOSS1 胜利后由 Main 调用：带 BOSS1 结束时的生命进 BOSS2。"""
        from . import boss2
        names = self.ctx.names if self.ctx else {"A": "猫", "B": "狗", "C": "龟"}
        hp = {pid: int(hp.get(pid, 1)) for pid in PIDS}
        maxhp = {pid: int(maxhp.get(pid, hp[pid])) for pid in PIDS}
        self.ctx = Ctx(names, hp, maxhp)
        self._chapter = "boss2"
        self.ctx.persp = "player"
        self.pump = StoryPump()
        self._stage = "boss2"
        self._cur_module = boss2
        self.pump.push(boss2.run(self.ctx), "boss2")
        self._pending_next = None
        self._sync()
        self.timer.start(60)

    # ---------------- QML 输入 ----------------
    @Slot(str, str)
    def act(self, action, payload_json):
        try:
            payload = json.loads(payload_json) if payload_json else {}
        except Exception:
            payload = {}
        if action == "setPersp":
            if self.ctx is not None:
                self.ctx.persp = "host" if payload.get("persp") == "host" else "player"
                self.ctx.view["persp"] = self.ctx.persp
                self._sync()
            return
        if self.pending is None:
            return
        msg = {"action": action}
        msg.update(payload)
        self._deliver(msg)

    def _deliver(self, msg):
        self.pending = None
        self._cd_timer.stop()
        self.pump.respond(msg)
        self.timer.start(30)

    # ---------------- 事件泵 ----------------
    def _step(self):
        kind, item = self.pump.next_item()
        if self.pump.finished:
            self._on_chapter_finished()
        if kind == "done":
            if self.pump.stack:
                self.timer.start(30)
            return
        if kind == "input":
            self.pending = item
            self._auto_misses = 0
            self._sync()
            self._arm_countdown()
            if self.auto:
                QTimer.singleShot(30, self._auto_answer)
            return
        ms = self._present(item)
        self.timer.start(max(10, int(ms * self.timeScale)))

    def _on_chapter_finished(self):
        done = self.pump.finished[:]
        self.pump.finished.clear()
        for name, value in done:
            if name == "ch1" and self._pending_next is not None:
                from . import ch2
                self._chapter = "ch2"
                self._cur_module = ch2
                self.pump.push(ch2.run(self.ctx), "ch2")
                self._pending_next = None
            elif name == "ch2":
                self._stage = "boss1"
                self._awaiting_boss2 = True
                self.chainChanged.emit()
                names = {pid: (self.ctx.names.get(pid) or data.ROLES[pid]["name"])
                         for pid in PIDS}
                self.chainToBoss1.emit(names)
            elif name == "boss2":
                self._stage = "done"
                self.storyDone.emit(str(value or self.ctx.result or ""))

    def _present(self, ev):
        t = ev.get("t")
        if t == "log":
            self.log_model.append({"text": ev["text"], "cls": ev.get("cls", ""),
                                   "icon": "", "sref": "", "sname": "",
                                   "isSkill": False})
            self.logsChanged.emit()
            return DUR["log"]
        if t == "sync":
            self._sync()
            return DUR["sync"]
        if t == "banner":
            self._sync()
            return DUR["banner"]
        if t == "big":
            self._sync()
            return DUR["big"]
        if t == "pause":
            return ev.get("ms", 0)
        return 60

    def _sync(self):
        if self.ctx is not None:
            if self._chapter:
                self.ctx.view["chapter"] = self._chapter
            self._state = dict(self.ctx.view)
            self.stateChanged.emit()

    # ---------------- 倒计时（投票等） ----------------
    def _arm_countdown(self):
        cd = None
        if self.ctx is not None:
            cd = self.ctx.view.get("countdown")
        if isinstance(cd, (int, float)) and cd > 0 and self.pending is not None:
            self._cd_left = float(cd)
            self._cd_timer.start()
        else:
            self._cd_timer.stop()

    def _cd_tick(self):
        if self.pending is None or self.ctx is None:
            self._cd_timer.stop()
            return
        self._cd_left -= 0.1
        if self._cd_left <= 0:
            self._cd_timer.stop()
            self.ctx.view["countdown"] = 0
            self._sync()
            self._deliver({"action": "__timeout__"})
            return
        self.ctx.view["countdown"] = round(self._cd_left, 1)
        self._sync()

    # ---------------- 自动模式（全流程自测） ----------------
    def _auto_answer(self):
        if self.pending is None or self.ctx is None:
            return
        fn = getattr(self._cur_module, "auto_action", None)
        action = None
        if fn is not None:
            try:
                action = fn(self.ctx.view)
            except TypeError:
                try:
                    action = fn(self.ctx.view, "same")
                except Exception:
                    action = None
            except Exception:
                action = None
        if action:
            self.act(action.get("action", ""), json.dumps(action))
            return
        self._auto_misses += 1
        if self._auto_misses > 200:
            self._deliver({"action": "__timeout__"})
            return
        QTimer.singleShot(30, self._auto_answer)
