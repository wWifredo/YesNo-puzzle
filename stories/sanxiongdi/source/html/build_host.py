# 由玩家版生成主持人版：身份切换常显 + 主持人标记。每次更新玩家版后运行。
src = open("chapter1-game.html", encoding="utf-8").read()

old_css = '.me-row{ display:none; gap:8px; justify-content:flex-end; margin-bottom:6px; }'
assert old_css in src
src = src.replace(old_css, '.me-row{ display:flex; gap:8px; justify-content:flex-end; margin-bottom:6px; }')

old_row = '<div class="me-row" id="meRow">'
assert old_row in src
src = src.replace(old_row, '<div class="me-row" id="meRow"><span style="align-self:center;font-size:12px;font-weight:800;color:#b22c20;border:2px solid #b22c20;border-radius:8px;padding:2px 8px;">主持人版</span>')

old_live = '<div id="hostLive" style="display:none">'
assert old_live in src
src = src.replace(old_live, '<div id="hostLive">')

old_start = '#pickStartWrap{ display:none; }'
assert old_start in src
src = src.replace(old_start, '#pickStartWrap{ display:block; }\n  #pickReady .ready-wait{ display:none; }')

old_exit = '#specExit{ display:none; }'
assert old_exit in src
src = src.replace(old_exit, '#specExit{ display:inline-block; }')

old_hb = 'const HOST_BUILD = false;'
assert old_hb in src
src = src.replace(old_hb, 'const HOST_BUILD = true;')

open("chapter1-game-host.html", "w", encoding="utf-8").write(src)
print("host version built")
