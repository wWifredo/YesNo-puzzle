# -*- coding: utf-8 -*-
"""offscreen 截图自查：大厅 → 开局 → 战斗中 → 终局，自动打一局并定时抓图。"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtWidgets import QApplication
from PySide6.QtQml import QQmlApplicationEngine
from PySide6.QtCore import QTimer

from game.bridge import GameBridge

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "shots")
os.makedirs(SHOTS, exist_ok=True)

app = QApplication([])
bridge = GameBridge()
bridge.auto = True
bridge.timeScale = 0.3
engine = QQmlApplicationEngine()
engine.rootContext().setContextProperty("bridge", bridge)
engine.load(os.path.join(ROOT, "qml", "Main.qml"))
roots = engine.rootObjects()
if not roots:
    print("QML LOAD FAILED")
    sys.exit(1)
win = roots[0]
state = {"n": 0, "over": False}


def grab(name):
    img = app.primaryScreen().grabWindow(int(win.winId()))
    path = os.path.join(SHOTS, name)
    ok = img.save(path)
    print("saved", path, img.width(), img.height(), ok, flush=True)


def on_over(win_flag, text):
    state["over"] = True
    QTimer.singleShot(1200, lambda: (grab("04-over.png"), app.quit()))


bridge.overShow.connect(on_over)
QTimer.singleShot(1500, lambda: grab("01-setup.png"))
QTimer.singleShot(2200, lambda: bridge.startGame("player", {}, {}))
QTimer.singleShot(6000, lambda: grab("02-battle.png"))
QTimer.singleShot(30000, lambda: bridge.showSkillDetail("C/chaofeng"))
QTimer.singleShot(31800, lambda: grab("05-detail.png"))
QTimer.singleShot(33000, lambda: bridge.closeSkillDetail())


def periodic():
    state["n"] += 1
    if state["n"] == 2:
        grab("03-combat.png")
    if state["n"] > 40 and not state["over"]:
        grab("05-timeout.png")
        app.quit()


timer = QTimer()
timer.timeout.connect(periodic)
timer.start(8000)
QTimer.singleShot(400000, app.quit)
sys.exit(app.exec())
