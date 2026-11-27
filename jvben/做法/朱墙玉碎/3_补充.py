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
d["items"]["回魂丹"]["desc"] = "保命仙丹，角色死亡时自动触发，立即复活并恢复至 1 点生命值（一次性）。"
d["items"]["回魂丹"]["effects"][0]["revive"] = {"hp": 1}
d["items"]["回魂丹"]["effects"][0]["auto"] = True
for st in d.get("stats", []):
    if st["key"] == "hp":
        st["desc"] = "代表角色的性命与身体承受力。前期生命值归零会扣除 10 点好感度复活；第五幕「杀出重围」决斗开启后，生命值归零即彻底出局（持有回魂丹除外）。"
    elif st["key"] == "fav":
        st["desc"] = "代表皇帝对你的恩宠程度。决定你的后宫位分（冷宫 → 贵人 20 → 嫔 40 → 妃 60 → 贵妃 80 → 皇贵妃 100），首次晋升贵妃/皇贵妃有额外生命奖励；第五幕还会按 1:1000 折算成拍卖会银两。"
d["glossary"] = {
    "银两": "第五幕拍卖会专用筹码，由当前好感度按 1 点 = 1000 两折算，仅用于竞拍奇珍异宝。",
    "位分": "随皇帝好感度自动升降：低于 -19 打入冷宫，0 无位分，20 贵人，40 嫔，60 妃，80 贵妃（首次 +1 生命值），100 皇贵妃（首次 +2 生命值）。",
    "琴棋书画": "素素自幼精擅的四艺才情，在抚琴伴驾、诗词雅集与才艺比拼中占尽优势。",
    "诗才女红": "擅长刺绣、品鉴锦缎针脚与吟诗作对，能在宫闱细节中明辨真伪。",
    "察言观色": "熟悉宫廷礼仪与圣心揣摩，善于以退为进化解危机。",
    "轻功身法": "海燕独步后宫的江湖轻功，遇险自保、飞身救人或武艺展演时得心应手。",
    "剑术武艺": "精通刀剑武学，微服出巡遇刺或太后寿辰舞剑时能大放异彩。",
    "护驾习武": "常在宫中指点皇子习武强身，颇受皇室武风赏识。",
    "力大无穷": "大壮天生神力，别人救不起的人她能一把捞起，甚至能徒手表演胸口碎大石。",
    "御膳厨艺": "精通各式宫廷膳食与滋补名菜，一盅莲子羹或佛跳墙便能俘获圣心与太后欢心。",
    "干活利落": "一人能顶五人差使，虽不识字却常常歪打正着洗脱嫌疑。",
}
json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("death rule:", d["death"])
