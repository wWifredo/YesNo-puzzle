#!/usr/bin/env python3
# 由玩家版 chapter2-game.html 生成主持人版 chapter2-game-host.html（与第一章同一套规矩）
import pathlib
src = pathlib.Path(__file__).with_name("chapter2-game.html").read_text(encoding="utf-8")
out = src
repls = [
    ("const HOST_BUILD = false;", "const HOST_BUILD = true;"),
]
for a, b in repls:
    assert a in out, "缺少: " + a
    out = out.replace(a, b, 1)
dst = pathlib.Path(__file__).with_name("chapter2-game-host.html")
dst.write_text(out, encoding="utf-8")
print("主持人版已生成:", dst, len(out), "bytes")
