# -*- coding: utf-8 -*-
"""《三兄弟大冒险2》BOSS1 鼠鼠大王 · PySide6 桌面版入口。

运行（Windows / 本机均可）：
    python -m venv .venv
    .venv\\Scripts\\pip install PySide6        （Windows）
    .venv/Scripts/pip install PySide6          （macOS/Linux 用 /）
    .venv\\Scripts\\python main.py

参数：--auto 自测模式（AI 自动打一局）；--mode host 主持人模式。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from PySide6.QtWidgets import QApplication
from PySide6.QtQml import QQmlApplicationEngine
from PySide6.QtCore import QTimer

from game.bridge import GameBridge
from game.story_bridge import StoryBridge


def main():
    app = QApplication(sys.argv)
    app.setApplicationName("三兄弟大冒险2 · 鼠鼠大王")
    bridge = GameBridge()
    story = StoryBridge()
    engine = QQmlApplicationEngine()
    engine.rootContext().setContextProperty("bridge", bridge)
    engine.rootContext().setContextProperty("story", story)
    qml_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "qml", "Main.qml")
    engine.load(qml_path)
    if not engine.rootObjects():
        print("QML 加载失败", file=sys.stderr)
        return 1
    story.start()
    if "--auto" in sys.argv:
        bridge.auto = True
        mode = "host" if "--mode" in sys.argv and sys.argv[sys.argv.index("--mode") + 1] == "host" else "player"
        QTimer.singleShot(800, lambda: bridge.startGame(mode, {}, {}))
    return app.exec()


if __name__ == "__main__":
    sys.exit(main())
