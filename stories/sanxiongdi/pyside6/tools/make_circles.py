# -*- coding: utf-8 -*-
"""把肖像图裁成圆形 PNG（带木色描边），供 QML 令牌直接使用。"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
from PySide6.QtWidgets import QApplication
from PySide6.QtGui import QImage, QPainter, QPainterPath, QPen, QColor
from PySide6.QtCore import Qt, QRectF

app = QApplication([])
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")
SIZE = 288
for name in ("cat", "dog", "turtle"):
    src = QImage(os.path.join(A, name + ".jpg"))
    out = QImage(SIZE, SIZE, QImage.Format_ARGB32)
    out.fill(Qt.transparent)
    p = QPainter(out)
    p.setRenderHint(QPainter.Antialiasing)
    p.setRenderHint(QPainter.SmoothPixmapTransform)
    path = QPainterPath()
    path.addEllipse(6, 6, SIZE - 12, SIZE - 12)
    p.setClipPath(path)
    # cover 裁剪
    sw, sh = src.width(), src.height()
    side = min(sw, sh)
    src_rect = QRectF((sw - side) / 2, (sh - side) / 2, side, side)
    p.drawImage(QRectF(0, 0, SIZE, SIZE), src, src_rect)
    p.setClipping(False)
    p.setPen(QPen(QColor("#5a3418"), 10))
    p.drawEllipse(5, 5, SIZE - 10, SIZE - 10)
    p.end()
    out.save(os.path.join(A, name + "_c.png"))
    print("made", name)
for name, src_name in (("king", "boss1-rat-king.jpg"), ("mouse", "boss1-mouse.jpg")):
    src = QImage(os.path.join(A, src_name))
    out = QImage(SIZE, SIZE, QImage.Format_ARGB32)
    out.fill(Qt.transparent)
    p = QPainter(out)
    p.setRenderHint(QPainter.Antialiasing)
    p.setRenderHint(QPainter.SmoothPixmapTransform)
    path = QPainterPath()
    path.addEllipse(6, 6, SIZE - 12, SIZE - 12)
    p.setClipPath(path)
    sw, sh = src.width(), src.height()
    side = min(sw, sh)
    src_rect = QRectF((sw - side) / 2, (sh - side) / 2, side, side)
    p.drawImage(QRectF(0, 0, SIZE, SIZE), src, src_rect)
    p.setClipping(False)
    p.setPen(QPen(QColor("#7a1f16" if name == "king" else "#5a3418"), 10))
    p.drawEllipse(5, 5, SIZE - 10, SIZE - 10)
    p.end()
    out.save(os.path.join(A, name + "_c.png"))
    print("made", name)
