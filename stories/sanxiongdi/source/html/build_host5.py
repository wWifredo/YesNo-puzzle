# -*- coding: utf-8 -*-
"""由玩家版生成主持人版：只翻转 HOST_BUILD 开关，其余内容完全一致。"""
import pathlib
src = pathlib.Path(__file__).with_name("chapter4-boss2-game.html").read_text(encoding="utf-8")
assert "const HOST_BUILD = false;" in src
out = src.replace("const HOST_BUILD = false;", "const HOST_BUILD = true;", 1)
pathlib.Path(__file__).with_name("chapter4-boss2-game-host.html").write_text(out, encoding="utf-8")
print("host build OK")
