import io
src = io.open("chapter4-boss3-game.html", encoding="utf-8").read()
assert "const HOST_BUILD = false;" in src
out = src.replace("const HOST_BUILD = false;", "const HOST_BUILD = true;", 1)
io.open("chapter4-boss3-game-host.html", "w", encoding="utf-8").write(out)
print("host build OK", len(out))
