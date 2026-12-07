# -*- coding: utf-8 -*-
"""剧情段截图专用：慢速自动跑 ch1→ch2，按屏变化抓图（密室/藏匿/汤面/哭声任务）。"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
from PySide6.QtWidgets import QApplication
from PySide6.QtQml import QQmlApplicationEngine
from PySide6.QtCore import QTimer
from game.bridge import GameBridge
from game.story_bridge import StoryBridge

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "shots")
app = QApplication([])
bridge = GameBridge()
story = StoryBridge(); story.auto = True; story.timeScale = 0.3
eng = QQmlApplicationEngine()
eng.rootContext().setContextProperty("bridge", bridge)
eng.rootContext().setContextProperty("story", story)
eng.load(os.path.join(ROOT, "qml", "Main.qml"))
roots = eng.rootObjects(); assert roots, "QML load failed"
win = roots[0]
got = set()

def grab(name):
    if name in got: return
    got.add(name)
    img = app.primaryScreen().grabWindow(int(win.winId()))
    print("saved", name, img.save(os.path.join(SHOTS, name)), flush=True)

def poll():
    v = story.ctx.view if story.ctx else {}
    ch, sc = v.get("chapter"), v.get("screen")
    if ch == "ch1" and sc == "room":
        QTimer.singleShot(600, lambda: grab("full-02-room.png"))
    if ch == "ch1" and sc == "hide":
        QTimer.singleShot(900, lambda: grab("full-03-hide.png"))
    if ch == "ch2" and sc == "soup":
        if (v.get("facesShown") or 0) >= 20:
            grab("full-04-soup.png")
        cry = (v.get("tasks") or {}).get("cry") or {}
        if cry.get("published") or cry.get("done"):
            QTimer.singleShot(500, lambda: grab("full-05-crytask.png"))

t = QTimer(); t.timeout.connect(poll); t.start(250)
story.chainToBoss1.connect(lambda names: (print("story part done", flush=True), QTimer.singleShot(1500, app.quit)))
story.start()
QTimer.singleShot(420000, app.quit)
sys.exit(app.exec())
