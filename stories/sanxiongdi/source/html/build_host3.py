import pathlib
src = pathlib.Path(__file__).with_name("chapter3-game.html")
dst = pathlib.Path(__file__).with_name("chapter3-game-host.html")
html = src.read_text(encoding="utf-8")
old = "const HOST_BUILD = false;"
assert html.count(old) == 1
dst.write_text(html.replace(old, "const HOST_BUILD = true;"), encoding="utf-8")
print("主持人版已生成:", dst, dst.stat().st_size, "bytes")
