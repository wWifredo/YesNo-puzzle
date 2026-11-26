# 在 build_flow.py 生成的剧本包上补充：开场展示、按幕配乐（jbs/flow@1 的新字段）
import json, sys, os
path = sys.argv[1]
d = json.load(open(path, encoding="utf-8"))
d["cover"] = {
  "title": "朱墙玉碎：血染深宫",
  "subtitle": "三位冒险者一觉醒来，成了深宫里的女人。朱墙之内，有恩宠，也有杀机。",
  "players": "3 人 + 主持人（扮演皇帝）",
  "genre": "宫斗 · 跑团",
  "intro": "三位冒险者醒来后，发现自己来到了一个全新的世界，并有了新的身份。\n\n争宠、自保、推理、夺后位——你们的每一个选择，都会改变皇帝对你的好感，也决定你最后的结局。",
}
d["bgm"] = {"tracks": [
  {"id": "a1", "name": "醒来", "acts": ["第一幕 引子"], "bpm": 60, "key": "D", "lead": "zheng", "chords": "6 4 1 5 6 4 2 5", "bass": "x.......", "bells": "....x...",
   "melody": "3 - - - 5 - 6 - | 5 - - - 0 0 0 0 | 2 - 3 - 5 - 3 - | 2 - - - 0 0 0 0 | 6, - 1 - 2 - 3 - | 5 - 3 - 2 - 1 - | 2 - - - - - 0 0 | 0 0 0 0 0 0 0 0"},
  {"id": "a2", "name": "宫灯", "acts": ["第二幕 宫内生活"], "bpm": 84, "key": "G", "lead": "zheng", "chords": "1 6 4 5 1 6 2 5", "bass": "x...x...", "perc": {"wood": "x...x.x."},
   "melody": "1 2 3 5 6 - 5 3 | 2 3 2 1 6, - 0 0 | 1 2 3 5 3 - 2 1 | 2 - - - 0 0 0 0 | 5 6 1' 6 5 - 3 5 | 6 5 3 2 1 - 0 0 | 2 3 5 3 2 - 1 6, | 1 - - - 0 0 0 0"},
  {"id": "a3", "name": "乘风破浪的妃子", "acts": ["第三幕 百花争艳"], "bpm": 112, "key": "C", "lead": "flute", "chords": "1 4 6 5 4 1 2 5", "bass": "x.x.x.x.", "perc": {"kick": "x...x...", "hat": ".x.x.x.x"},
   "melody": "5 5 6 5 1' - 7 - | 6 6 5 3 5 - 0 0 | 3 5 6 1' 2' 1' 6 5 | 6 - - - 0 0 0 0 | 1' 1' 6 5 6 - 5 3 | 2 3 5 6 5 - 3 2 | 1 2 3 5 2 - 3 2 | 1 - - - 0 0 0 0"},
  {"id": "a4", "name": "暗流", "acts": ["第四幕 暗流涌动"], "bpm": 72, "key": "G", "lead": "zheng", "chords": "6 3 4 3 6 4 2 3", "bass": "x.......", "bells": "......x.", "perc": {"kick": "x.x....."},
   "melody": "6, - - - 7, - 1 - | 7, - - - 0 0 0 0 | 6, - 1 - 3 - 2 - | 1 - 7, - 0 0 0 0 | 3 - - - 4 - 3 - | 2 - 1 - 7, - 0 0 | 6, - 7, - 1 - 7, - | 6, - - - 0 0 0 0"},
  {"id": "a5", "name": "血染深宫", "acts": ["第五幕 血染深宫"], "bpm": 128, "key": "C", "lead": "zheng", "chords": "6 4 5 6 6 4 5 3", "bass": "x..x..x.", "perc": {"taiko": "x..x..x.", "hat": "x.x.x.x."},
   "melody": "6 6 1' 6 5 6 3 - | 6 6 1' 2' 1' 6 5 - | 3 3 5 3 2 3 6, - | 1 2 3 5 3 - 0 0 | 6 1' 2' 3' 2' 1' 6 - | 5 6 1' 6 5 3 2 - | 3 5 3 2 1 2 6, - | 6, - - - 0 0 0 0"},
  {"id": "a6", "name": "朱墙玉碎", "acts": ["第六幕 朱墙玉碎"], "bpm": 56, "key": "F", "lead": "flute", "chords": "1 6 4 1 6 2 5 1", "bass": "x.......", "bells": "x.......",
   "melody": "5 - 6 - 1' - 6 5 | 3 - - - 0 0 0 0 | 2 - 3 - 5 - 3 2 | 1 - - - 0 0 0 0 | 6, - 1 - 2 - 3 5 | 6 - 5 - 3 - 2 - | 1 - 2 - 3 - 2 1 | 1 - - - - - 0 0"},
]}
acts = sorted({s["act"] for s in d["steps"]})
covered = {a for t in d["bgm"]["tracks"] for a in t["acts"]}
assert covered == set(acts), (set(acts) - covered, covered - set(acts))
json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("cover + bgm tracks:", len(d["bgm"]["tracks"]), "acts covered:", len(acts))
