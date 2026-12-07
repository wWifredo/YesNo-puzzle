# -*- coding: utf-8 -*-
"""逐状态帧抓取：剧情段每个 (chapter, screen, 子状态) 变化都存一帧到 shots/frames/。"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
from PySide6.QtWidgets import QApplication
from PySide6.QtQml import QQmlApplicationEngine
from PySide6.QtCore import QTimer
from game.bridge import GameBridge
from game.story_bridge import StoryBridge

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots", "frames")
os.makedirs(OUT, exist_ok=True)
app = QApplication([])
bridge = GameBridge()
story = StoryBridge(); story.auto = True; story.timeScale = 0.45
eng = QQmlApplicationEngine()
eng.rootContext().setContextProperty("bridge", bridge)
eng.rootContext().setContextProperty("story", story)
eng.load(os.path.join(ROOT, "qml", "Main.qml"))
roots = eng.rootObjects(); assert roots, "QML load failed"
win = roots[0]
seq = {"n": 0, "last": None}

def grab(tag):
    seq["n"] += 1
    name = "%03d-%s.png" % (seq["n"], tag)
    img = app.primaryScreen().grabWindow(int(win.winId()))
    img.save(os.path.join(OUT, name))
    print("frame", name, flush=True)

import time
room_last = {"t": 0.0}

def poll():
    v = story.ctx.view if story.ctx else {}
    if v.get("screen") == "room" and time.time() - room_last["t"] > 2.2:
        room_last["t"] = time.time()
        grab("room-live")
    tasks = v.get("tasks") or {}
    cry = tasks.get("cry") or {}
    key = (v.get("chapter"), v.get("screen"),
           (v.get("facesShown") or 0) // 9,
           bool(cry.get("published")), bool(cry.get("done")),
           (v.get("hide") or {}).get("round") if isinstance(v.get("hide"), dict) else None)
    if key != seq["last"]:
        seq["last"] = key
        grab("%s-%s" % (v.get("chapter"), v.get("screen")))

t = QTimer(); t.timeout.connect(poll); t.start(200)
story.chainToBoss1.connect(lambda names: (grab("chain-boss1"), QTimer.singleShot(1200, app.quit)))
story.start()
QTimer.singleShot(420000, app.quit)
sys.exit(app.exec())
