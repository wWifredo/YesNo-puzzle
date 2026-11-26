# 在剧本包上补充：交换得来的道具（回魂丹）和它的说明；拍卖每次至少加 1000 两
import json, sys
path = sys.argv[1]
d = json.load(open(path, encoding="utf-8"))
d["items"] = {"回魂丹": {"grade": "S", "effects": [{"for": "自动", "text": "死亡时自动复活 1 次。"}]}}
for s in d["steps"]:
    for b in s.get("blocks", []):
        if b.get("t") == "item":
            b.setdefault("step", 1000)
            if b["name"] == "屠龙宝刀":
                for e in b["effects"]:
                    if e["for"] == "对自己": e["gain"] = ["回魂丹"]
json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", sum(1 for s in d["steps"] for b in s.get("blocks", []) if b.get("t") == "item"), "items")
# 决斗（杀出重围）开始后死亡即出局，回魂丹除外；回魂丹写明自动复活
d = json.load(open(path, encoding="utf-8"))
d["death"]["final"] = "a5-2"
d["death"]["text"] = "死亡：扣 10 好感度复活；「杀出重围」开始后死亡即出局（回魂丹除外）"
d["items"]["回魂丹"]["effects"][0]["revive"] = {"hp": 1}
d["items"]["回魂丹"]["effects"][0]["auto"] = True
json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("death rule:", d["death"])
