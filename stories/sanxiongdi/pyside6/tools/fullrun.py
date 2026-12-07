# -*- coding: utf-8 -*-
"""全流程 offscreen 实测：标题→选角→第一章（速通+藏匿5轮）→第二章（三任务+汤底）
→ BOSS1 大厅 → BOSS1 一局（AI 对打，输了重开直到赢）→ BOSS2（全答一致打赢）
→ 通关屏。里程碑截图存 shots/full-*.png；全程任何一步卡住都会超时报错退出。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtWidgets import QApplication
from PySide6.QtQml import QQmlApplicationEngine
from PySide6.QtCore import QTimer

from game.bridge import GameBridge
from game.story_bridge import StoryBridge

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "shots")
os.makedirs(SHOTS, exist_ok=True)

app = QApplication([])
bridge = GameBridge()
bridge.auto = True
bridge.timeScale = 0.25
story = StoryBridge()
story.auto = True
story.timeScale = 0.08
engine = QQmlApplicationEngine()
engine.rootContext().setContextProperty("bridge", bridge)
engine.rootContext().setContextProperty("story", story)
engine.load(os.path.join(ROOT, "qml", "Main.qml"))
roots = engine.rootObjects()
if not roots:
    print("QML LOAD FAILED", flush=True)
    sys.exit(1)
win = roots[0]
print("QML loaded ok", flush=True)

M = {"lobby": False, "room": False, "hide": False, "soup": False, "cry": False,
     "b1lobby": False, "b1battle": False, "b2ask": False, "b2reveal": False,
     "clear": False}
boss1_tries = {"n": 0}
state = {"boss1_started": False, "done": False}


def grab(name):
    img = app.primaryScreen().grabWindow(int(win.winId()))
    ok = img.save(os.path.join(SHOTS, name))
    print("saved", name, img.width(), img.height(), ok, flush=True)


def view():
    return story.ctx.view if story.ctx else {}


def start_boss1(names):
    if state["boss1_started"]:
        return
    state["boss1_started"] = True
    # 重开时恢复串联标记（输局时 QML 已按设计 chainEnded，这里仅测试脚手架续上）
    story._awaiting_boss2 = True
    story.chainActive = True
    boss1_tries["n"] += 1
    print("chain -> BOSS1 lobby, names:", names, flush=True)
    QTimer.singleShot(600, lambda: grab("full-05b-boss1-lobby.png"))
    QTimer.singleShot(1400, lambda: bridge.startGame("player", dict(names), {}))


story.chainToBoss1.connect(start_boss1)


def on_over(win_flag, text):
    print("BOSS1 over, win =", win_flag, flush=True)
    if not win_flag:
        state["boss1_started"] = False
        if boss1_tries["n"] < 6:
            print("BOSS1 输了，自动重开（第", boss1_tries["n"] + 1, "次）", flush=True)
            QTimer.singleShot(1500, lambda: start_boss1(
                {k: v for k, v in story.ctx.names.items()} if story.ctx else {}))
        else:
            print("FAIL: BOSS1 连续 6 局未胜", flush=True)
            app.quit()


bridge.overShow.connect(on_over)


def poll():
    if state["done"]:
        return
    v = view()
    ch = v.get("chapter")
    sc = v.get("screen")
    if sc == "lobby" and not M["lobby"]:
        M["lobby"] = True
        QTimer.singleShot(400, lambda: grab("full-01-lobby.png"))
    if ch == "ch1" and sc == "room" and not M["room"]:
        M["room"] = True
        QTimer.singleShot(800, lambda: grab("full-02-room.png"))
    if ch == "ch1" and sc == "hide" and not M["hide"]:
        M["hide"] = True
        QTimer.singleShot(1500, lambda: grab("full-03-hide.png"))
    if ch == "ch2" and sc == "soup":
        if not M["soup"] and (v.get("facesShown") or 0) >= 12:
            M["soup"] = True
            grab("full-04-soup.png")
        tasks = v.get("tasks") or {}
        cry = tasks.get("cry") or {}
        if not M["cry"] and (cry.get("published") or cry.get("done")):
            M["cry"] = True
            QTimer.singleShot(600, lambda: grab("full-05-crytask.png"))
    if ch == "boss2" and sc == "quiz":
        if not M["b2ask"] and v.get("phase") == "ask":
            M["b2ask"] = True
            QTimer.singleShot(700, lambda: grab("full-07-boss2-ask.png"))
        if not M["b2reveal"] and (v.get("phase") in ("shown", "baike") or v.get("shown")):
            M["b2reveal"] = True
            QTimer.singleShot(500, lambda: grab("full-08-boss2-reveal.png"))
    if ch == "boss2" and sc == "clear" and not M["clear"]:
        M["clear"] = True
        grab("full-09-clear.png")
        print("MILESTONES:", M, flush=True)
        print("FULL RUN OK", flush=True)
        state["done"] = True
        QTimer.singleShot(800, app.quit)
    if bridge._screen == "battle" and state["boss1_started"] and not M["b1battle"]:
        M["b1battle"] = True
        QTimer.singleShot(5000, lambda: grab("full-06-boss1.png"))


timer = QTimer()
timer.timeout.connect(poll)
timer.start(300)

story.start()
QTimer.singleShot(900000, lambda: (print("TIMEOUT, milestones:", M, flush=True), app.quit()))
sys.exit(app.exec())
