# -*- coding: utf-8 -*-
"""第一章 · 密室（标题 + 选角大厅 + 密室脱困 + 藏匿）。

数据唯一口径：data/ch1.json（由正式版 running-man-main2 的 JS 模块程序化导出）。
语义照正式版 engine/modules/{combo,lock,cards,party,hide}.js 实现：
  叙述 narr 先出、系统播报 cast 后出；组合 variants 从上往下第一个条件满足的生效；
  hp 的 actor=提案人、others=其余两人，数值 round 到 2 位小数；
  被困者 reach 为空（什么都不能发起）；角色卡只能用自己的。

整合层接口：run(ctx) 生成器 + auto_action(view) 自动动作（供全流程自动测试）。
ctx 协议见任务契约：ctx.names/hp/maxhp/view/persp/rng + log/banner/big/pause/sync/ask。
"""
import json
import os

_HERE = os.path.dirname(os.path.abspath(__file__))
DATA = json.load(open(os.path.join(_HERE, "..", "data", "ch1.json"), encoding="utf-8"))

PCS = ["A", "B", "C"]
F2S = {"pc.a": "A", "pc.b": "B", "pc.c": "C"}          # 正式版 id -> ctx 短 id
S2F = {v: k for k, v in F2S.items()}
CARDS = DATA["cards"]
COMBOS = DATA["combos"]
CTEXT = DATA["combosText"]
LOCKS = DATA["locks"]
SYS = DATA["system"]
REVIVE = DATA["revive"]


def _basename(p):
    return os.path.basename(p) if p else ""


def _fmt_delta(d):
    s = ("%g" % abs(d))
    return ("+" if d > 0 else "−") + s


def pair_key(a, b):
    return "|".join(sorted([a, b]))


def find_combo(a, b):
    k = pair_key(a, b)
    for e in COMBOS:
        if pair_key(e["pair"][0], e["pair"][1]) == k:
            return e
    for e in COMBOS:
        if "*" in e["pair"] and (a in e["pair"] or b in e["pair"]):
            return e
    return None


# ------------------------------------------------------------------ 状态


class Ch1:
    def __init__(self, ctx):
        self.ctx = ctx
        self.screen = "title"
        self.stage = "ch1.intro"          # 当前 gate/段落 id（主持人宣读稿 at 映射用）
        self.actor = "C"
        self.held = []                    # 持有的卡（正式版 id，获得顺序）
        self.trapped = set()              # 短 id
        self.flags = set()
        self.tokens = []                  # letters，按获得顺序
        self.tokens_done = False
        self.tried = set()                # pairKey 集合
        self.slots = []                   # 卡槽（正式版 id，0~2 张）
        self.proposal = None              # {a,b,by,votes:{短id:True/False/None}}
        self.countdown = 0
        self.lock = None                  # 当前打开的密码盘 {id,...}
        self.lock_seen = set()
        self.lock_open = set()
        self.respawn = []                 # {card,left,unlessToken}
        self.stage_done = False
        self.status = ""
        # 大厅
        self.seats = {p: {"state": "empty", "name": ""} for p in PCS}
        self.spectator = False
        # 藏匿
        self.hide = None
        self.roulette = None
        self.roulette_run = 0
        self.pop = ""
        self.last_hit = None

    # ---------- 名字 / 文案填充 ----------
    def name(self, short):
        return self.ctx.names.get(short) or DATA["seats"][S2F[short]]

    def fill(self, s, it=None):
        if not s:
            return ""
        out = s
        for fid, short in F2S.items():
            out = out.replace("{%s}" % fid, self.name(short))
        if it is not None:
            out = out.replace("{it}", self.card_name(it))
        return out

    def card_name(self, cid):
        c = CARDS.get(cid, {})
        return self.fill(c.get("name", cid))

    def card_desc(self, cid):
        c = CARDS.get(cid, {})
        d = c.get("desc", "")
        if "{hint}" in d:
            hint = c.get("hint", {})
            vals = DATA["tokenGroups"].get(hint.get("group", ""), {}).get("values", [])
            target = ""
            if vals:
                target = vals[0] if hint.get("at") == "first" else vals[-1]
            d = d.replace("{hint}", target if target in self.tokens else "？？？")
        return self.fill(d)

    # ---------- view ----------
    def build_view(self):
        ctx = self.ctx
        v = {}
        v["screen"] = self.screen
        v["persp"] = ctx.persp
        v["title"] = DATA["title"]
        v["names"] = {p: self.name(p) for p in PCS}
        v["hp"] = {p: ctx.hp.get(p, 0) for p in PCS}
        v["maxhp"] = {p: ctx.maxhp.get(p, 0) for p in PCS}
        v["party"] = [{"id": p, "name": self.name(p), "hp": ctx.hp.get(p, 0),
                       "max": ctx.maxhp.get(p, 0), "trapped": p in self.trapped,
                       "actor": p == self.actor} for p in PCS]
        v["actor"] = self.actor
        v["status"] = self.status
        # 大厅
        v["seats"] = [{"pc": p, "seat": DATA["seats"][S2F[p]],
                       "state": self.seats[p]["state"], "name": self.seats[p]["name"],
                       "hp": ctx.maxhp.get(p, 0)} for p in PCS]
        v["spectator"] = self.spectator
        v["canStart"] = all(self.seats[p]["state"] == "confirmed" for p in PCS)
        # gate
        g = DATA["gates"].get(self.stage, {})
        v["gate"] = {"stage": self.stage, "btn": g.get("btn", "继 续"),
                     "lines": g.get("all", []),
                     "host": g.get("host", "") if ctx.persp == "host" else ""}
        # 密室
        v["slots"] = list(self.slots)
        v["slotCards"] = [self._card_view(c) for c in self.slots]
        cards = []
        for p in PCS:
            cards.append(self._card_view(S2F[p]))
        order = {cid: i for i, cid in enumerate(DATA["deckOrder"])}
        objs = [c for c in self.held if CARDS[c]["kind"] != "pc"]
        objs.sort(key=lambda c: (order.get(c, 99), self.held.index(c)))
        for c in objs:
            cards.append(self._card_view(c))
        v["cards"] = cards
        v["proposal"] = None
        if self.proposal:
            pr = self.proposal
            v["proposal"] = {"a": pr["a"], "b": pr["b"], "by": pr["by"],
                             "aName": self.card_name(pr["a"]), "bName": self.card_name(pr["b"]),
                             "byName": self.name(pr["by"]),
                             "votes": dict(pr["votes"])}
        v["countdown"] = self.countdown
        v["lock"] = None
        if self.lock:
            L = LOCKS[self.lock["id"]]
            v["lock"] = {"id": L["id"], "title": L["title"], "hint": L["hint"],
                         "length": len(L["code"]), "charset": L["charset"],
                         "error": self.lock.get("error", "")}
        v["lettersVisible"] = "lock.door" in self.lock_seen
        v["letters"] = list(self.tokens)
        v["tried"] = sorted(self.tried)
        v["flags"] = sorted(self.flags)
        # 主持人：宣读稿 + 实时栏
        v["readSections"] = []
        if ctx.persp == "host":
            for sid in DATA["read"]["at"].get(self.stage, []):
                sec = DATA["read"]["sections"][sid]
                v["readSections"].append({"id": sid, "t": sec["t"], "p": sec["p"],
                                          "note": sec.get("note", "")})
        slot_names = "、".join(self.card_name(c) for c in self.slots) or "（空）"
        st = self.status
        if self.proposal:
            st = "投票中：%s 想使用 %s＋%s" % (self.name(self.proposal["by"]),
                                              self.card_name(self.proposal["a"]),
                                              self.card_name(self.proposal["b"]))
        v["hostLive"] = {"actor": self.actor, "actorName": self.name(self.actor),
                         "slots": slot_names, "status": st}
        # 藏匿
        v["hide"] = self._hide_view()
        v["roulette"] = self.roulette
        v["pop"] = self.pop
        v["lastHit"] = self.last_hit
        return v

    def _card_view(self, cid):
        c = CARDS[cid]
        lock_id = None
        for lid, L in LOCKS.items():
            if L["card"] == cid:
                lock_id = lid
        return {"id": cid, "kind": c["kind"], "name": self.card_name(cid),
                "desc": self.card_desc(cid), "img": _basename(c.get("img", "")),
                "inSlot": cid in self.slots,
                "trapped": (F2S.get(cid) in self.trapped) if cid in F2S else False,
                "lockId": lock_id or "", "lockOpen": lock_id in self.lock_open,
                "triedWith": sorted(x for k in self.tried for x in k.split("|")
                                    if x != cid and pair_key(cid, x) in self.tried)}

    def _hide_view(self):
        h = self.hide
        if not h:
            return None
        ctx = self.ctx
        spots = []
        for sid in DATA["hide"]["spots"]:
            t = DATA["hide"]["spotsText"][sid]
            occ = []
            if ctx.persp == "player":
                occ = [self.name(p) for p in PCS if h["spot"].get(p) == sid]
            spots.append({"id": sid, "name": t["name"], "img": _basename(t["img"]),
                          "smashedImg": _basename(t["smashed"]),
                          "destroyed": sid in h["destroyed"], "occupants": occ})
        party = [{"id": p, "name": self.name(p), "locked": h["locked"][p],
                  "hasSpot": bool(h["spot"].get(p)),
                  "spot": (h["spot"].get(p) if ctx.persp == "player" else None),
                  "spotName": (DATA["hide"]["spotsText"][h["spot"][p]]["name"]
                               if ctx.persp == "player" and h["spot"].get(p) else "")}
                 for p in PCS]
        return {"round": h["round"], "rounds": h["rounds"], "phase": h["phase"],
                "spots": spots, "party": party, "hits": dict(h["hits"])}

    def sync(self):
        self.ctx.view.clear()
        self.ctx.view.update(self.build_view())
        self.ctx.view["persp"] = self.ctx.persp
        yield from self.ctx.sync()

    # ---------- 播报 ----------
    def cast_changes(self, changes):
        out = []
        for c in changes:
            t = c["type"]
            if t == "gain":
                out.append(SYS["gain"].replace("{card}", self.card_name(c["card"])))
            elif t == "lose":
                if c.get("silent"):
                    continue
                key = "broken" if c.get("how") == "broken" else "gone"
                out.append(SYS[key].replace("{card}", self.card_name(c["card"])))
            elif t == "hp":
                out.append(SYS["hp"].replace("{pc}", "{%s}" % S2F[c["pc"]])
                           .replace("{delta}", _fmt_delta(c["delta"])))
            elif t == "free":
                out.append(SYS["free"].replace("{pc}", "{%s}" % S2F[c["pc"]]))
        return [self.fill(s) for s in out]

    # ---------- 效果 ----------
    def test_cond(self, cond, actor):
        if cond is None:
            return True
        if isinstance(cond, list):
            return all(self.test_cond(c, actor) for c in cond)
        (k, a), = cond.items()
        if k == "has":
            return a["card"] in self.held
        if k == "notHas":
            return a["card"] not in self.held
        if k == "trapped":
            return F2S[a["pc"]] in self.trapped
        if k == "free":
            return F2S[a["pc"]] not in self.trapped
        if k == "flag":
            return a["flag"] in self.flags
        if k == "notFlag":
            return a["flag"] not in self.flags
        if k == "token":
            return a["value"] in self.tokens
        if k == "actor":
            return S2F[actor] == a["pc"]
        return True

    def apply_effects(self, effects, actor):
        """返回 (changes, pending_lock)。actor 为短 id。"""
        changes, pending_lock = [], None
        for e in effects or []:
            (k, a), = e.items()
            if k == "gain":
                if a["card"] not in self.held:
                    self.held.append(a["card"])
                    changes.append({"type": "gain", "card": a["card"]})
            elif k == "lose":
                if a["card"] in self.held:
                    self.held.remove(a["card"])
                    changes.append({"type": "lose", "card": a["card"],
                                    "how": a.get("how", "gone"), "silent": a.get("silent", False)})
            elif k == "hp":
                for tgt in self._hp_targets(a["pc"], actor):
                    self.ctx.hp[tgt] = round(self.ctx.hp[tgt] + a["delta"], 2)
                    changes.append({"type": "hp", "pc": tgt, "delta": a["delta"]})
            elif k == "token":
                if a["value"] not in self.tokens:
                    self.tokens.append(a["value"])
                if a.get("card") and a["card"] not in self.held:
                    self.held.append(a["card"])
                    changes.append({"type": "gain", "card": a["card"]})
                need = DATA["tokenGroups"][a["group"]]["values"]
                if all(x in self.tokens for x in need):
                    self.tokens_done = True
            elif k == "flag":
                self.flags.add(a["flag"])
            elif k == "free":
                tgt = F2S[a["pc"]]
                if tgt in self.trapped:
                    self.trapped.discard(tgt)
                    changes.append({"type": "free", "pc": tgt})
            elif k == "openLock":
                if a["lock"] not in self.lock_open:
                    self.lock_seen.add(a["lock"])
                    pending_lock = a["lock"]
            elif k == "respawn":
                self.respawn.append({"card": a["card"], "left": a["after"],
                                     "unlessToken": a.get("unlessToken")})
            elif k == "stageDone":
                self.stage_done = True
            # hostNote：正式版 ch1 无此文案，忽略
        return changes, pending_lock

    def _hp_targets(self, who, actor):
        if who == "actor":
            return [actor]
        if who == "others":
            return [p for p in PCS if p != actor]
        return [F2S[who]]

    def settle_revive(self):
        ctx = self.ctx
        for p in PCS:
            if ctx.hp[p] > 0:
                continue
            each = REVIVE["cost"] / (len(PCS) - 1)
            for o in PCS:
                if o != p:
                    ctx.hp[o] = max(REVIVE["floor"], round(ctx.hp[o] - each, 2))
            ctx.hp[p] = REVIVE["hp"]
            txt = SYS["revive"].replace("{pc}", self.name(p))
            yield from ctx.log(txt, "cast")

    def settle_after_combo(self, resolved_key):
        # tokens 集齐 big（cards.settle）
        if self.tokens_done:
            self.tokens_done = False
            big = DATA["tokensText"]["letters"]["big"]
            yield from self.ctx.big(self.fill(big["title"]), self.fill(big["sub"]))
        # 木盒 respawn：pool-box 之后每再结算 2 个组合回来（本次结算不计数）
        back = []
        for r in self.respawn:
            if pair_key("obj.pool", "obj.box") == resolved_key and r["card"] == "obj.box":
                continue
            r["left"] -= 1
            if r["left"] <= 0:
                back.append(r)
        self.respawn = [r for r in self.respawn if r["left"] > 0]
        for r in back:
            if r.get("unlessToken") and r["unlessToken"] in self.tokens:
                continue
            if r["card"] not in self.held:
                self.held.append(r["card"])
                t = CTEXT.get("%s.returns" % r["card"], {})
                if t.get("narr"):
                    yield from self.ctx.log(self.fill(t["narr"]), "narr")
                yield from self.ctx.log(SYS["gain"].replace("{card}", self.card_name(r["card"])), "cast")


# ------------------------------------------------------------------ 主流程


def run(ctx):
    st = Ch1(ctx)
    # 初始生命（正式版 story.js pcs / revive）
    for p in DATA["pcs"]:
        short = F2S[p["id"]]
        if not ctx.hp.get(short):
            ctx.hp[short] = p["hp"]
        if not ctx.maxhp.get(short):
            ctx.maxhp[short] = p["hp"]
    yield from _title(st)
    yield from _lobby(st)
    yield from _gate(st, "ch1.intro")
    yield from _room(st)
    yield from _gate(st, "ch1.intruder")
    yield from _hide(st)
    yield from _gate(st, "ch1.end")


def _title(st):
    ctx = st.ctx
    st.screen = "title"
    st.status = "标题"
    yield from st.sync()
    while True:
        a = yield from ctx.ask("title")
        if a.get("action") == "begin":
            return


def _lobby(st):
    ctx = st.ctx
    st.screen = "lobby"
    st.status = "选角大厅"
    yield from st.sync()
    while True:
        a = yield from ctx.ask("lobby")
        act = a.get("action")
        if act == "seatTap":
            pc = a.get("pc")
            if pc in PCS and st.seats[pc]["state"] == "empty":
                nm = str(a.get("name", "")).strip()[:8]
                st.seats[pc] = {"state": "pending", "name": nm}
        elif act == "seatName":
            pc = a.get("pc")
            if pc in PCS and st.seats[pc]["state"] != "confirmed":
                st.seats[pc]["name"] = str(a.get("name", "")).strip()[:8]
                if st.seats[pc]["state"] == "empty" and st.seats[pc]["name"]:
                    st.seats[pc]["state"] = "pending"
        elif act == "seatConfirm":
            pc = a.get("pc")
            if pc in PCS and st.seats[pc]["state"] == "pending":
                nm = st.seats[pc]["name"].strip()
                dup = any(o != pc and st.seats[o]["state"] == "confirmed"
                          and st.seats[o]["name"] == nm for o in PCS)
                if nm and not dup:
                    st.seats[pc] = {"state": "confirmed", "name": nm}
                    ctx.names[pc] = nm
        elif act == "seatCancel":
            pc = a.get("pc")
            if pc in PCS and st.seats[pc]["state"] != "empty":
                st.seats[pc] = {"state": "empty", "name": ""}
                if ctx.names.get(pc):
                    ctx.names[pc] = ""
        elif act == "specTap":
            st.spectator = True
        elif act == "specRelease":
            st.spectator = False
        elif act == "start":
            if all(st.seats[p]["state"] == "confirmed" for p in PCS):
                return
        yield from st.sync()


def _gate(st, stage_id):
    ctx = st.ctx
    st.screen = "gate"
    st.stage = stage_id
    st.status = "转场"
    yield from st.sync()
    while True:
        a = yield from ctx.ask("gate")
        if a.get("action") == "gateNext":
            return


def _room(st):
    ctx = st.ctx
    st.screen = "room"
    st.stage = "ch1.escape"
    st.status = "密室"
    st.trapped = {F2S[x] for x in DATA["entry"]["trapped"]}
    st.held = list(DATA["entry"]["cards"])
    st.actor = "C"
    yield from st.sync()
    while not st.stage_done:
        a = yield from ctx.ask("room")
        act = a.get("action")
        if act == "setActor" and a.get("pc") in PCS:
            st.actor = a["pc"]
            yield from st.sync()
        elif act == "clearSlots":
            st.slots = []
            yield from st.sync()
        elif act == "tapCard":
            yield from _tap_card(st, a.get("card"))
        elif act == "openLockUi":
            yield from _lock_ui(st, a.get("lock"), via_card=a.get("card"))
        elif act == "letterMove":
            _letter_move(st, a.get("value"), a.get("dir"))
            yield from st.sync()


def _letter_move(st, value, direction):
    t = st.tokens
    if value not in t:
        return
    i = t.index(value)
    j = i + (1 if direction == "right" or direction == 1 else -1)
    if 0 <= j < len(t):
        t[i], t[j] = t[j], t[i]


def _tap_card(st, cid):
    ctx = st.ctx
    if not cid or cid not in CARDS:
        return
    if CARDS[cid]["kind"] != "pc" and cid not in st.held:
        return
    if cid in st.slots:
        st.slots.remove(cid)
        yield from st.sync()
        return
    if len(st.slots) >= 2:
        return
    st.slots.append(cid)
    yield from st.sync()
    if len(st.slots) < 2:
        return
    a, b = st.slots
    actor = st.actor
    # 被困：reach 为空，什么都不能发起
    reach = DATA.get("reach", {}).get(S2F[actor], [])
    if actor in st.trapped and pair_key(a, b) not in reach:
        st.slots = []
        yield from ctx.log(st.fill(DATA["refused"]["self-trapped"]["cast"]), "cast")
        yield from st.sync()
        return
    # 角色卡只能用自己的
    other = [c for c in (a, b) if c in F2S and F2S[c] != actor]
    if other:
        st.slots = []
        yield from ctx.log(st.fill(DATA["refused"]["not-own"]["cast"]), "cast")
        yield from st.sync()
        return
    entry = find_combo(a, b)
    if entry and entry.get("instant"):
        yield from _resolve(st, a, b, actor)
        return
    # 提案投票：提案人自动同意，其余两人表决，10 秒超时作废
    st.proposal = {"a": a, "b": b, "by": actor,
                   "votes": {p: (True if p == actor else None) for p in PCS}}
    st.countdown = DATA["vote"]["seconds"]
    yield from st.sync()
    while st.proposal:
        va = yield from ctx.ask("vote")
        if va.get("action") == "__timeout__":
            st.proposal = None
            st.countdown = 0
            st.slots = []
            yield from ctx.log(st.fill(SYS["expired"]), "cast")
            yield from st.sync()
            return
        if va.get("action") == "vote":
            pc = va.get("pc")
            if pc in PCS and st.proposal["votes"].get(pc) is None:
                st.proposal["votes"][pc] = bool(va.get("yes"))
            votes = st.proposal["votes"]
            if any(v is False for v in votes.values()):
                st.proposal = None
                st.countdown = 0
                st.slots = []
                yield from ctx.log(st.fill(SYS["rejected"]), "cast")
                yield from st.sync()
                return
            if all(v is True for v in votes.values()):
                pr = st.proposal
                st.proposal = None
                st.countdown = 0
                yield from _resolve(st, pr["a"], pr["b"], pr["by"])
                return
            yield from st.sync()


def _resolve(st, a, b, actor):
    ctx = st.ctx
    key = pair_key(a, b)
    st.tried.add(key)
    entry = find_combo(a, b)
    variant = None
    if entry:
        for var in entry["variants"]:
            if st.test_cond(var.get("if"), actor):
                variant = var
                break
    vid = variant["id"] if variant else "combo.none"
    changes, pending_lock = [], None
    if variant:
        changes, pending_lock = st.apply_effects(variant.get("effects", []), actor)
    text = CTEXT.get(vid) or CTEXT.get("combo.none", {})
    it = b if a == S2F[actor] else a if b == S2F[actor] else b
    narr = st.fill(text.get("narr", ""), it=it)
    if narr:
        yield from ctx.log(narr, "narr")
    if text.get("big"):
        yield from ctx.big(st.fill(text["big"]["title"]), st.fill(text["big"]["sub"]))
    casts = []
    if text.get("cast"):
        casts.append(st.fill(text["cast"], it=it))
    casts += st.cast_changes(changes)
    for c in casts:
        yield from ctx.log(c, "cast")
    st.slots = []
    yield from st.settle_revive()
    yield from st.settle_after_combo(key)
    yield from st.sync()
    if pending_lock:
        yield from _lock_ui(st, pending_lock)


def _lock_ui(st, lock_id, via_card=None):
    ctx = st.ctx
    if not lock_id:
        # 由卡上的开锁入口进来：按卡找锁
        for lid, L in LOCKS.items():
            if L["card"] == via_card:
                lock_id = lid
    if not lock_id or lock_id not in LOCKS or lock_id in st.lock_open:
        return
    L = LOCKS[lock_id]
    if lock_id not in st.lock_seen and L["card"] not in st.held:
        return
    if st.actor in st.trapped:
        yield from ctx.log(st.fill(DATA["refused"]["self-trapped"]["cast"]), "cast")
        yield from st.sync()
        return
    st.lock_seen.add(lock_id)
    st.lock = {"id": lock_id, "error": ""}
    yield from st.sync()
    while st.lock:
        a = yield from ctx.ask("lock")
        act = a.get("action")
        if act == "lockClose":
            st.lock = None
            yield from st.sync()
            return
        if act == "setActor" and a.get("pc") in PCS:
            st.actor = a["pc"]
            yield from st.sync()
            continue
        if act != "lockTry":
            continue
        if st.actor in st.trapped:
            yield from ctx.log(st.fill(DATA["refused"]["self-trapped"]["cast"]), "cast")
            continue
        code = str(a.get("code", "")).strip().upper()
        if code != L["code"].upper():
            st.lock["error"] = DATA["lockFail"]["cast"]
            yield from ctx.log(st.fill(DATA["lockFail"]["cast"]), "cast")
            yield from st.sync()
            continue
        # 开锁成功
        st.lock = None
        st.lock_open.add(lock_id)
        changes, _ = st.apply_effects(L["onOpen"], st.actor)
        opened = L.get("opened", {})
        if opened.get("narr"):
            yield from ctx.log(st.fill(opened["narr"]), "narr")
        if opened.get("big"):
            yield from ctx.big(st.fill(opened["big"]["title"]), st.fill(opened["big"]["sub"]))
        casts = []
        if opened.get("cast"):
            casts.append(st.fill(opened["cast"]))
        casts += st.cast_changes(changes)
        for c in casts:
            yield from ctx.log(c, "cast")
        yield from st.settle_revive()
        yield from st.sync()
        return


def _hide(st):
    ctx = st.ctx
    st.screen = "hide"
    st.stage = "ch1.hide"
    st.status = "藏匿"
    hd = DATA["hide"]
    st.hide = {"round": 1, "rounds": hd["rounds"], "phase": "pick",
               "spot": {p: None for p in PCS}, "locked": {p: False for p in PCS},
               "hits": {p: 0 for p in PCS}, "destroyed": []}
    yield from ctx.log(st.fill(hd["lines"]["start"]), "narr")
    yield from st.sync()
    h = st.hide
    while h["phase"] != "done":
        # ---- 选位/锁定 ----
        h["phase"] = "pick"
        yield from st.sync()
        while not all(h["locked"].values()):
            a = yield from ctx.ask("hide")
            act = a.get("action")
            if act == "setActor" and a.get("pc") in PCS:
                st.actor = a["pc"]
            elif act == "pick":
                pc = a.get("pc") or st.actor
                spot = a.get("spot")
                if pc in PCS and not h["locked"][pc] and spot in hd["spots"] \
                        and spot not in h["destroyed"]:
                    h["spot"][pc] = spot
            elif act == "lock":
                pc = a.get("pc") or st.actor
                if pc in PCS:
                    if a.get("on"):
                        if h["spot"].get(pc):
                            h["locked"][pc] = True
                    else:
                        h["locked"][pc] = False
            yield from st.sync()
        # ---- 砸 ----
        h["phase"] = "smash"
        yield from ctx.log(st.fill(hd["lines"]["ready"]), "narr")
        yield from st.sync()
        candidates = [s for s in hd["spots"] if s not in h["destroyed"]]
        if ctx.persp == "host":
            target = None
            while target not in candidates:
                a = yield from ctx.ask("smash")
                if a.get("action") == "smash":
                    target = a.get("spot")
        else:
            target = ctx.rng.choice(candidates)
        st.roulette_run += 1
        st.roulette = {"candidates": candidates, "target": target, "runId": st.roulette_run}
        yield from st.sync()
        yield from ctx.pause(4000)
        st.roulette = None
        h["destroyed"].append(target)
        victims = [p for p in PCS if h["spot"].get(p) == target]
        changes = []
        for p in victims:
            h["hits"][p] += 1
            ctx.hp[p] = round(ctx.hp[p] + hd["hit"], 2)
            changes.append({"type": "hp", "pc": p, "delta": hd["hit"]})
        spot_name = hd["spotsText"][target]["name"]
        who = "、".join(st.name(p) for p in victims)
        line = hd["lines"]["hit"] if victims else hd["lines"]["miss"]
        yield from ctx.log(line.replace("{spot}", spot_name).replace("{who}", who), "narr")
        st.pop = (hd["pop"]["hit"] if victims else hd["pop"]["miss"]).replace("{who}", who)
        if victims:
            st.last_hit = {"pc": victims[0], "round": h["round"]}
        for c in st.cast_changes(changes):
            yield from ctx.log(c, "cast")
        yield from st.settle_revive()
        yield from st.sync()
        yield from ctx.pause(600)
        st.pop = ""
        if h["round"] >= h["rounds"]:
            h["phase"] = "done"
            bonus = [p for p in PCS if h["hits"][p] == 0]
            bchanges = []
            for p in bonus:
                ctx.hp[p] = round(ctx.hp[p] + hd["bonus"], 2)
                bchanges.append({"type": "hp", "pc": p, "delta": hd["bonus"]})
            yield from ctx.log(st.fill(hd["lines"]["gone"]), "narr")
            for c in st.cast_changes(bchanges):
                yield from ctx.log(c, "cast")
            yield from st.settle_revive()
            yield from st.sync()
            return
        h["round"] += 1
        for p in PCS:
            h["locked"][p] = False
            if h["spot"].get(p) in h["destroyed"]:
                h["spot"][p] = None
        yield from ctx.log(st.fill(hd["lines"]["again"]), "narr")
        yield from st.sync()


# ------------------------------------------------------------------ 自动动作


def _next_pair(v):
    """速通路径：按当前状态推导下一步组合（正式版 id 对）。"""
    held = {c["id"] for c in v.get("cards", [])}
    trapped = {p["id"] for p in v.get("party", []) if p["trapped"]}
    letters = v.get("letters", [])
    flags = set(v.get("flags", []))
    if "obj.box" not in held:
        return ("pc.c", "obj.pool")
    if "ch1.hidden-room" not in flags:
        return ("pc.c", "obj.wardrobe")
    if "E" not in letters:
        return ("obj.box", "obj.cage")
    if "A" in trapped:
        return ("pc.c", "obj.suitcase")
    if "B" in trapped:
        return ("obj.key", "obj.cage")
    if "C" not in letters:
        return ("pc.a", "obj.wardrobe")
    if "O" not in letters:
        return ("pc.a", "obj.vase")
    if "obj.monitor" not in held:
        return ("pc.b", "obj.pool")
    if "H" not in letters:
        return ("obj.computer", "obj.monitor")
    return ("obj.door", "obj.pool")


def auto_action(view):
    if not view:
        return None
    screen = view.get("screen")
    if screen == "title":
        return {"action": "begin"}
    if screen == "lobby":
        for s in view.get("seats", []):
            if s["state"] == "empty":
                return {"action": "seatTap", "pc": s["pc"], "name": s["seat"]}
            if s["state"] == "pending":
                return {"action": "seatConfirm", "pc": s["pc"]}
        return {"action": "start"}
    if screen == "gate":
        return {"action": "gateNext"}
    if screen == "room":
        if view.get("lock"):
            lid = view["lock"]["id"]
            return {"action": "lockTry", "code": LOCKS[lid]["code"]}
        pr = view.get("proposal")
        if pr:
            for pc, val in pr["votes"].items():
                if val is None:
                    return {"action": "vote", "pc": pc, "yes": True}
            return None
        pair = _next_pair(view)
        need_actor = None
        for c in pair:
            if c in F2S:
                need_actor = F2S[c]
        if need_actor and view.get("actor") != need_actor:
            return {"action": "setActor", "pc": need_actor}
        slots = view.get("slots", [])
        if not slots:
            return {"action": "tapCard", "card": pair[0]}
        if len(slots) == 1:
            if slots[0] == pair[0]:
                return {"action": "tapCard", "card": pair[1]}
            if slots[0] == pair[1]:
                return {"action": "tapCard", "card": pair[0]}
            return {"action": "clearSlots"}
        return {"action": "clearSlots"}
    if screen == "hide":
        h = view.get("hide")
        if not h:
            return None
        if h["phase"] == "pick":
            alive = [s["id"] for s in h["spots"] if not s["destroyed"]]
            if not alive:
                return None
            for p in h["party"]:
                if not p["locked"]:
                    if not p.get("hasSpot"):
                        return {"action": "pick", "pc": p["id"], "spot": alive[0]}
                    return {"action": "lock", "pc": p["id"], "on": True}
            return None
        if h["phase"] == "smash" and view.get("persp") == "host":
            alive = [s["id"] for s in h["spots"] if not s["destroyed"]]
            return {"action": "smash", "spot": alive[0]} if alive else None
    return None
