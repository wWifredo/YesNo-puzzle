# -*- coding: utf-8 -*-
"""Qt 桥接层：事件泵（生成器栈 + QTimer）+ 状态快照下发 + QML 输入路由。

QML 只做呈现与输入，不持有判定逻辑；所有判定在 engine/skills/ai/flow 中。
"""
import os

from PySide6.QtCore import (QObject, Signal, Slot, Property, QTimer,
                            QAbstractListModel, QModelIndex, Qt)

from . import data, ai, skills as sk, flow as flowmod
from .data import ORDER, KING_SK
from .engine import Game, ev_log

ICON_FILE = {"A": "cat.jpg", "B": "dog.jpg", "C": "turtle.jpg",
             "king": "boss1-rat-king.jpg", "mouse": "boss1-mouse.jpg", "": ""}

DUR = {"log": 30, "sync": 20, "float": 430, "flash": 380, "shake": 240,
       "hurttok": 200, "skill": 1500, "pause": 0, "settle": 30}

class LogModel(QAbstractListModel):
    """战斗记录模型：普通条目 + 技能条目（带 sref，可点击查详情）。"""

    TextRole = Qt.UserRole + 1
    ClsRole = Qt.UserRole + 2
    IconRole = Qt.UserRole + 3
    SrefRole = Qt.UserRole + 4
    SnameRole = Qt.UserRole + 5
    IsSkillRole = Qt.UserRole + 6

    def __init__(self, parent=None):
        super().__init__(parent)
        self.rows = []

    def rowCount(self, parent=QModelIndex()):
        return len(self.rows)

    def data(self, index, role=Qt.DisplayRole):
        if not index.isValid() or index.row() >= len(self.rows):
            return None
        e = self.rows[index.row()]
        return {self.TextRole: e["text"], self.ClsRole: e["cls"],
                self.IconRole: e["icon"], self.SrefRole: e["sref"],
                self.SnameRole: e["sname"], self.IsSkillRole: e["isSkill"]}.get(role)

    def roleNames(self):
        return {self.TextRole: b"text", self.ClsRole: b"cls",
                self.IconRole: b"icon", self.SrefRole: b"sref",
                self.SnameRole: b"sname", self.IsSkillRole: b"isSkill"}

    def append(self, entry):
        if len(self.rows) > 600:
            self.beginRemoveRows(QModelIndex(), 0, 99)
            self.rows = self.rows[100:]
            self.endRemoveRows()
        self.beginInsertRows(QModelIndex(), len(self.rows), len(self.rows))
        self.rows.append(entry)
        self.endInsertRows()

    def clear(self):
        self.beginResetModel()
        self.rows = []
        self.endResetModel()


INTRO_HOST = """（主持人宣读稿 · 读完点「开始战斗」，玩家才进入）

两年不见，你们三个倒是都混出息了。
可这地底下，只认一个王。

看见这三十六个土洞没有？这就是鼠国的王庭。
你们藏，我也藏。谁先沉不住气出的手，谁的位置就露给对方看——打出去的招，只要伤了人，你脚底下这格就藏不住了。倒是放出去的东西不算，放图腾、立墙、摆诱饵，都不露你们的位置。
老鼠崽子们没什么章法，一鼠一回合两招，招招都是十字五格的啃咬。朕也不讲什么行动点，朕一回合，移动一次，出两招。
还有一句丑话：你们三个，谁倒下，这场就算你们输了。
都藏好了吗？——开始。"""

INTRO_PLAYER = "终章 · 鼠鼠大王\n\n三十六个土洞，一位鼠王。\n藏好，活下去，把它找出来。"


class Pump:
    """生成器栈驱动：事件逐个吐出；input 事件暂停等待 respond()。"""

    def __init__(self):
        self.stack = []
        self._send = None
        self._has_send = False

    def push(self, gen):
        self.stack.append(gen)

    def respond(self, value):
        self._send = value
        self._has_send = True

    def next_item(self):
        """返回 ('event', ev) / ('input', req) / ('done', None)。"""
        while self.stack:
            gen = self.stack[-1]
            try:
                if self._has_send:
                    ev = gen.send(self._send)
                    self._has_send = False
                    self._send = None
                else:
                    ev = next(gen)
            except StopIteration:
                self.stack.pop()
                continue
            if isinstance(ev, dict) and ev.get("t") == "input":
                return ("input", ev)
            return ("event", ev)
        return ("done", None)


class GameBridge(QObject):
    stateChanged = Signal()
    logsChanged = Signal()
    buffChanged = Signal()
    detailChanged = Signal()
    inputChanged = Signal()
    viewChanged = Signal()
    screenChanged = Signal()
    bannerShow = Signal(str)
    bannerHide = Signal()
    skillShow = Signal("QVariantMap")
    skillHide = Signal()
    floatShow = Signal(int, str, bool)
    flashShow = Signal("QVariantList")
    shakeShow = Signal(float)
    hurtTok = Signal(str)
    settleShow = Signal(bool)
    overShow = Signal(bool, str)

    def __init__(self, parent=None):
        super().__init__(parent)
        self._state = {"tokens": [], "cells": [], "badges": [], "party": [],
                       "kingHp": 100, "miceHp": "", "phaseText": "", "turnKey": ""}
        self._buff_text = "点状态图标看说明"
        self.log_model = LogModel(self)
        self._detail = {}
        self._detail_visible = False
        self._input = {}
        self._view = "player"
        self._screen = "setup"
        self._mode = "player"
        self.game = None
        self.pump = Pump()
        self.pending = None          # 当前 input 请求
        self.aim = None              # 瞄准状态机
        self.king_sel = None
        self.king_staged = []
        self.king_line_cell = None
        self.king_move_aim = False
        self.king_move_staged = None
        self.auto = False            # 自测：AI 自动应答全部 input
        self.timeScale = 1.0         # 演出速度倍率（自测截图时调快）
        self._skill_open = False
        self._banner_open = False
        self.timer = QTimer(self)
        self.timer.setSingleShot(True)
        self.timer.timeout.connect(self._step)

    # ---------------- 属性 ----------------
    def _get_state(self):
        return self._state

    def _get_input(self):
        return self._input

    def _get_view(self):
        return self._view

    def _get_screen(self):
        return self._screen

    state = Property("QVariantMap", _get_state, notify=stateChanged)
    logModel = Property("QVariant", lambda self: self.log_model, constant=True)
    skillDetail = Property("QVariantMap", lambda self: self._detail, notify=detailChanged)
    detailVisible = Property(bool, lambda self: self._detail_visible, notify=detailChanged)
    buffText = Property(str, lambda self: self._buff_text, notify=buffChanged)

    @Slot(str)
    def showSkillDetail(self, sref):
        """打开技能详情卡（数据从技能数据表直出）。"""
        d = data.skill_detail(sref)
        if not d:
            return
        self._detail = dict(d)
        self._detail["icon"] = "file://" + data.asset(d["icon"])
        self._detail_visible = True
        self.detailChanged.emit()

    @Slot()
    def closeSkillDetail(self):
        self._detail_visible = False
        self.detailChanged.emit()

    @Slot(str)
    def setBuffText(self, text):
        self._buff_text = text
        self.buffChanged.emit()
    input = Property("QVariantMap", _get_input, notify=inputChanged)
    viewMode = Property(str, _get_view, notify=viewChanged)
    screen = Property(str, _get_screen, notify=screenChanged)

    @Property("QVariantMap", constant=True)
    def setupData(self):
        cols = []
        for pid in ORDER:
            r = data.ROLES[pid]
            cols.append({
                "pid": pid, "title": f"{r['title']}（生命 {r['hp']}）",
                "img": r["img"],
                "skills": [{"id": s["id"], "n": s["n"], "g": s["g"], "ap": s["ap"],
                            "k": s["k"], "d": s["d"],
                            "def": s["id"] in data.DEF_PICK[pid]}
                           for s in data.POOL[pid]],
                "innate": [{"n": s["n"], "d": s["d"]} for s in data.INNATE.get(pid, [])],
            })
        return {"cols": cols}

    @Property(str, constant=True)
    def assetsUrl(self):
        return "file://" + data.ASSETS_DIR + "/"

    @Property(str, constant=True)
    def introHostText(self):
        return INTRO_HOST

    @Property(str, constant=True)
    def introPlayerText(self):
        return INTRO_PLAYER

    # ---------------- 开局 ----------------
    @Slot(str, "QVariantMap", "QVariantMap")
    def startGame(self, mode, names, picks):
        self._mode = mode
        self._view = "host" if mode == "host" else "player"
        self.viewChanged.emit()
        names = {pid: (names.get(pid) or data.ROLES[pid]["name"]) for pid in ORDER}
        picks = {pid: list(picks.get(pid) or data.DEF_PICK[pid]) for pid in ORDER}
        self.game = Game(names, picks)
        self.pump = Pump()
        self.pump.push(flowmod.battle_loop(self.game, mode))
        self.log_model.clear()
        self.logsChanged.emit()
        self._screen = "battle"
        self.screenChanged.emit()
        self._sync()
        self.timer.start(60)

    @Slot(result="QVariantMap")
    def partyHp(self):
        """串联模式用：BOSS1 当前（结束时）三名玩家的生命/上限。"""
        if self.game is None:
            return {"hp": {}, "maxhp": {}}
        S = self.game.S
        return {"hp": {pid: S["players"][pid]["hp"] for pid in ORDER},
                "maxhp": {pid: S["players"][pid]["max"] for pid in ORDER}}

    @Slot()
    def backToSetup(self):
        self.timer.stop()
        self._screen = "setup"
        self.screenChanged.emit()

    @Slot()
    def toggleView(self):
        self._view = "host" if self._view == "player" else "player"
        self.viewChanged.emit()
        self._sync()

    def _append_log(self, text, cls="", icon="", sref="", sname=""):
        is_skill = bool(sref)
        icon_url = ""
        if is_skill:
            d = data.skill_detail(sref)
            if d:
                icon_url = "file://" + data.asset(d["icon"])
        else:
            icon_file = ICON_FILE.get(icon, "")
            if icon_file:
                icon_url = "file://" + data.asset(icon_file)
        self.log_model.append({"text": text, "cls": cls, "icon": icon_url,
                               "sref": sref, "sname": sname, "isSkill": is_skill})
        self.logsChanged.emit()

    # ---------------- 事件泵 ----------------
    def _step(self):
        if self._skill_open:
            self._skill_open = False
            self.skillHide.emit()
        if self._banner_open:
            self._banner_open = False
            self.bannerHide.emit()
        kind, item = self.pump.next_item()
        if kind == "done":
            return
        if kind == "input":
            self.pending = item
            self._refresh_input()
            if self.auto:
                QTimer.singleShot(30, self._auto_answer)
            return
        ev = item
        ms = self._present(ev)
        self.timer.start(max(10, int(ms * self.timeScale)))

    def _present(self, ev):
        t = ev.get("t")
        if t == "log":
            self._append_log(ev["text"], ev.get("cls", ""), ev.get("icon", ""),
                             ev.get("sref", ""), ev.get("sname", ""))
            return DUR["log"]
        if t == "sync":
            self._sync()
            return DUR["sync"]
        if t == "float":
            self.floatShow.emit(ev["cell"], ev["text"], ev["heal"])
            return DUR["float"]
        if t == "flash":
            self.flashShow.emit(ev["cells"])
            return DUR["flash"]
        if t == "shake":
            self.shakeShow.emit(float(ev["dmg"]))
            return DUR["shake"]
        if t == "hurttok":
            self.hurtTok.emit(ev["key"])
            return DUR["hurttok"]
        if t == "skill":
            self._skill_open = True
            self.skillShow.emit({"who": ev["who"], "name": ev["name"], "desc": ev["desc"],
                                 "icon": ("file://" + data.asset(ev["icon"])) if ev.get("icon") else ""})
            return DUR["skill"]
        if t == "banner":
            self._banner_open = True
            self.bannerShow.emit(ev["text"])
            return ev["ms"] + 200
        if t == "announce":
            self.game.S["turnKey"] = ev["key"]
            self._banner_open = True
            self.bannerShow.emit(f"{ev['label']} 的回合")
            self._sync()
            return 1250
        if t == "pause":
            return ev["ms"]
        if t == "settle":
            self.settleShow.emit(bool(ev["on"]))
            return DUR["settle"]
        if t == "over":
            self._sync()
            self.overShow.emit(bool(ev["win"]), self.game.S.get("overText", ""))
            return 100
        return 350

    def _sync(self):
        if self.game is not None:
            self._state = flowmod.build_snapshot(self.game, self._view)
            self.stateChanged.emit()

    def _respond(self, value):
        self.pending = None
        self.aim = None
        self.pump.respond(value)
        self._refresh_input()
        self.timer.start(30)

    # ---------------- 输入状态（给 QML 渲染操作区） ----------------
    def _refresh_input(self):
        g = self.game
        inp = {"kind": "", "aimHint": ""}
        if g is not None and self.pending is not None:
            kind = self.pending.get("kind", "")
            inp["kind"] = kind
            S = g.S
            if kind == "hide":
                p = S["players"][self.pending["pid"]]
                inp["pid"] = p["id"]
                inp["aimHint"] = f"点一格，让 {p['name']} 藏进去"
            elif kind == "order":
                inp["aimHint"] = "排定本回合行动顺序"
            elif kind == "pturn":
                p = S["players"][self.pending["pid"]]
                inp.update(self._pturn_input(p))
            elif kind == "king":
                inp.update(self._king_input())
            if self.aim:
                inp["aimHint"] = self.aim.get("hint", inp["aimHint"])
                inp["aim"] = self.aim.get("stage", "")
                inp["aimCells"] = list(self.aim.get("cells", []))
            if kind == "king":
                staged = list(self.king_staged)
                if self.king_line_cell is not None:
                    staged.append(self.king_line_cell)
                if self.king_move_staged is not None:
                    staged.append(self.king_move_staged)
                inp["aimCells"] = staged
        self._input = inp
        self.inputChanged.emit()

    def _pturn_input(self, p):
        g = self.game
        skills = []
        for sid in list(p["skills"]) + [s["id"] for s in data.INNATE.get(p["id"], [])]:
            d = data.skill_def(p["id"], sid)
            if not d or d["k"] != "act":
                continue
            cd_left = p["cds"].get(sid, 0) - g.S["round"]
            skills.append({"id": sid, "n": d["n"], "g": d["g"], "ap": d["ap"],
                           "d": d["d"], "usable": sk.skill_usable(g, p, d),
                           "cdLeft": max(0, cd_left)})
        return {
            "pid": p["id"], "pname": p["name"], "ap": p["ap"], "maxAp": p["maxAp"],
            "canAttack": p["ap"] >= 1 and (p["id"] == "B" or not p["atkUsed"]),
            "canBasic": p["ap"] >= 1,
            "canHighlight": p["exp"] <= 0 and p["hl"] <= 0,
            "skills": skills,
        }

    def _king_input(self):
        g = self.game
        S = g.S
        skills = []
        for i, s in enumerate(KING_SK):
            why = ai.king_skill_ready(g, i)
            cd_left = S["king"]["cds"].get(i, 0) - S["round"]
            skills.append({"idx": i, "n": s["n"], "s": s["s"], "cd": s["cd"],
                           "desc": data.KING_DESC[s["n"]], "why": why,
                           "need": ai.king_need_cells(s),
                           "cdLeft": max(0, cd_left), "sel": self.king_sel == i})
        return {
            "kingSkills": skills, "kingUsed": S["king"]["used"],
            "kingMoved": S["king"]["moved"], "kingNoMove": bool(S.get("_kingNoMove")),
            "kingFrozen": S["king"]["frozen"] > 0,
            "kingSel": -1 if self.king_sel is None else self.king_sel,
            "kingStaged": list(self.king_staged),
            "kingMoveAim": self.king_move_aim,
            "kingMoveStaged": -1 if self.king_move_staged is None else self.king_move_staged,
            "chaofeng": S["chaofeng"],
            "turtlePos": S["players"]["C"]["pos"],
        }

    # ---------------- QML 输入：通用 ----------------
    @Slot(int)
    def cellClicked(self, c):
        if self.pending is None or self.game is None:
            return
        kind = self.pending.get("kind")
        if kind == "hide":
            self._respond({"cell": c})
            return
        if kind == "pturn":
            self._pturn_cell(c)
            return
        if kind == "king":
            self._king_cell(c)
            return

    @Slot("QVariantList")
    def setOrder(self, order):
        if self.pending and self.pending.get("kind") == "order":
            self._respond({"order": [str(x) for x in order]})

    @Slot()
    def endTurn(self):
        if self.pending and self.pending.get("kind") in ("pturn", "king"):
            self.king_sel = None
            self.king_staged = []
            self.king_move_aim = False
            self.king_move_staged = None
            self._respond({"cmd": "end"})

    @Slot()
    def cancelAim(self):
        self.aim = None
        self._refresh_input()

    # ---------------- QML 输入：玩家回合 ----------------
    def _cur_player(self):
        return self.game.S["players"][self.pending["pid"]]

    @Slot(str)
    def basicAction(self, kind):
        if not self.pending or self.pending.get("kind") != "pturn":
            return
        p = self._cur_player()
        g = self.game
        if kind == "defend":
            self._respond({"cmd": "act", "gen": sk.act_defend(g, p)})
        elif kind == "rest":
            self._respond({"cmd": "act", "gen": sk.act_rest(g, p)})
        elif kind == "highlight":
            self._respond({"cmd": "act", "gen": sk.act_highlight(g, p)})
        elif kind in ("attack", "move", "scout"):
            self.aim = {"stage": "cell", "basic": kind,
                        "hint": {"attack": "点一格攻击", "move": "点一格移动过去",
                                 "scout": "点一格侦查"}[kind]}
            self._refresh_input()

    @Slot(str)
    def skillAction(self, sid):
        if not self.pending or self.pending.get("kind") != "pturn":
            return
        p = self._cur_player()
        g = self.game
        d = data.skill_def(p["id"], sid)
        if not d or not sk.skill_usable(g, p, d):
            return
        t = data.TARGETS.get(sid, "none")
        if t == "none":
            self._respond({"cmd": "act", "gen": sk.use_skill(g, p, d, {})})
        elif t == "ally":
            self.aim = {"stage": "ally", "skill": sid, "hint": f"选【{d['n']}】的目标队友"}
            self._refresh_input()
        elif t == "allyflex":
            self.aim = {"stage": "ally", "skill": sid, "next": "amount",
                        "hint": f"先选【{d['n']}】要治疗的队友"}
            self._refresh_input()
        elif t == "cell":
            self.aim = {"stage": "cell", "skill": sid, "hint": f"点一格作为【{d['n']}】的中心/锚点"}
            self._refresh_input()
        elif t == "cells3":
            self.aim = {"stage": "cells", "skill": sid, "cells": [],
                        "hint": f"连点 3 格作为【{d['n']}】的目标（已选 0/3）"}
            self._refresh_input()
        elif t == "rowcol":
            self.aim = {"stage": "cell", "skill": sid, "next": "orient",
                        "hint": f"先点一格定【{d['n']}】的位置"}
            self._refresh_input()
        elif t == "wall":
            self.aim = {"stage": "wallorient", "skill": sid,
                        "hint": f"【{d['n']}】：先选立墙方向（2 行 / 2 列）"}
            self._refresh_input()

    @Slot(str)
    def pickAlly(self, pid):
        if not self.aim or self.aim.get("stage") != "ally":
            return
        p = self._cur_player()
        g = self.game
        sid = self.aim["skill"]
        d = data.skill_def(p["id"], sid)
        if sid == "mingyun" and not self.aim.get("ally1"):
            self.aim["ally1"] = pid
            self.aim["hint"] = "再选第二名要连接的队友"
            self._refresh_input()
            return
        if self.aim.get("next") == "amount":
            self.aim = {"stage": "amount", "skill": sid, "ally": pid,
                        "hint": "选消耗几点 AP（每点回 3 点生命）"}
            self._refresh_input()
            return
        target = {"ally": pid}
        if sid == "mingyun":
            target = {"ally": self.aim.get("ally1"), "ally2": pid}
        self._respond({"cmd": "act", "gen": sk.use_skill(g, p, d, target)})

    @Slot(int)
    def pickAmount(self, n):
        if not self.aim or self.aim.get("stage") != "amount":
            return
        p = self._cur_player()
        d = data.skill_def(p["id"], self.aim["skill"])
        target = {"ally": self.aim["ally"], "amount": n}
        self._respond({"cmd": "act", "gen": sk.use_skill(self.game, p, d, target)})

    @Slot(str)
    def pickOrient(self, orient):
        if not self.aim:
            return
        p = self._cur_player()
        g = self.game
        if self.aim.get("stage") == "orient":
            d = data.skill_def(p["id"], self.aim["skill"])
            target = {"cell": self.aim["cell"], "orient": orient}
            self._respond({"cmd": "act", "gen": sk.use_skill(g, p, d, target)})
        elif self.aim.get("stage") == "wallorient":
            self.aim = {"stage": "wallcells", "skill": self.aim["skill"],
                        "wallOrient": "rows" if orient == "row" else "cols",
                        "cells": [],
                        "hint": "点 2 格，取它们所在的" + ("两行" if orient == "row" else "两列")}
            self._refresh_input()

    def _pturn_cell(self, c):
        if not self.aim:
            return
        p = self._cur_player()
        g = self.game
        stage = self.aim.get("stage")
        if stage == "cell":
            if "basic" in self.aim:
                kind = self.aim["basic"]
                gen = {"attack": sk.act_attack, "move": sk.act_move,
                       "scout": sk.act_scout}[kind](g, p, c)
                self._respond({"cmd": "act", "gen": gen})
                return
            sid = self.aim["skill"]
            d = data.skill_def(p["id"], sid)
            if self.aim.get("next") == "orient":
                self.aim = {"stage": "orient", "skill": sid, "cell": c,
                            "hint": "打整行还是整列？"}
                self._refresh_input()
                return
            self._respond({"cmd": "act", "gen": sk.use_skill(g, p, d, {"cell": c})})
        elif stage == "cells":
            sid = self.aim["skill"]
            cells = self.aim["cells"]
            if sid == "lieyan" and c in cells:
                return
            cells.append(c)
            if len(cells) < 3:
                self.aim["hint"] = f"连点 3 格作为目标（已选 {len(cells)}/3）"
                self._refresh_input()
                return
            d = data.skill_def(p["id"], sid)
            self._respond({"cmd": "act", "gen": sk.use_skill(g, p, d, {"cells": list(cells)})})
        elif stage == "wallcells":
            cells = self.aim["cells"]
            key = (lambda x: x // 6) if self.aim["wallOrient"] == "rows" else (lambda x: x % 6)
            if cells and key(cells[0]) == key(c):
                return
            cells.append(c)
            if len(cells) < 2:
                self.aim["hint"] = "再点 1 格取另一" + ("行" if self.aim["wallOrient"] == "rows" else "列")
                self._refresh_input()
                return
            d = data.skill_def(p["id"], self.aim["skill"])
            target = {"wallOrient": self.aim["wallOrient"], "cells": list(cells)}
            self._respond({"cmd": "act", "gen": sk.use_skill(g, p, d, target)})

    # ---------------- QML 输入：鼠王回合（主持人模式） ----------------
    @Slot(int)
    def kingSelect(self, idx):
        if not self.pending or self.pending.get("kind") != "king":
            return
        self.king_sel = idx
        self.king_staged = []
        self.king_line_cell = None
        self.king_move_aim = False
        self._refresh_input()

    @Slot()
    def kingUse(self):
        if not self.pending or self.pending.get("kind") != "king" or self.king_sel is None:
            return
        g = self.game
        s = KING_SK[self.king_sel]
        if ai.king_skill_ready(g, self.king_sel) != "":
            return
        if ai.king_need_cells(s) == 0:
            idx = self.king_sel
            self.king_sel = None
            self._respond({"cmd": "act", "gen": ai.execute_king_skill(g, idx, [])})
        else:
            self._refresh_input()

    @Slot()
    def kingMove(self):
        if not self.pending or self.pending.get("kind") != "king":
            return
        S = self.game.S
        if S["king"]["moved"] or S.get("_kingNoMove") or S["king"]["frozen"] > 0:
            return
        self.king_move_aim = True
        self.king_move_staged = None
        self.king_sel = None
        self._refresh_input()

    def _king_cell(self, c):
        g = self.game
        S = g.S
        if self.king_move_aim:
            self.king_move_staged = c
            self._refresh_input()
            return
        if self.king_sel is None:
            return
        s = KING_SK[self.king_sel]
        if s["kind"] == "line" and self.king_line_cell is None:
            self.king_line_cell = c
            self._refresh_input()
            return
        if S["chaofeng"] and s["kind"] == "cell" and c != S["players"]["C"]["pos"]:
            self._append_log("⚠️ 嘲讽生效中：单格攻击只能打龟所在的格", "sys")
            return
        if len(self.king_staged) < ai.king_need_cells(s):
            self.king_staged.append(c)
        self._refresh_input()

    @Slot()
    def kingConfirm(self):
        if not self.pending or self.pending.get("kind") != "king":
            return
        g = self.game
        S = g.S
        if self.king_move_aim and self.king_move_staged is not None:
            cell = self.king_move_staged
            self.king_move_aim = False
            self.king_move_staged = None
            self._respond({"cmd": "act", "gen": ai.king_move_gen(g, cell)})
            return
        if self.king_sel is None:
            return
        s = KING_SK[self.king_sel]
        cells = list(self.king_staged)
        if s["kind"] == "line":
            if self.king_line_cell is None:
                return
            last = cells[-1] if cells else None
            if last is None or last == self.king_line_cell:
                r = self.king_line_cell // 6
                cells = [r * 6 + i for i in range(6)]
            else:
                cl = last % 6
                cells = [i * 6 + cl for i in range(6)]
        if S["chaofeng"] and s["kind"] in ("cell", "cells2", "cells3", "area3", "line"):
            turtle = S["players"]["C"]
            if turtle["hp"] > 0 and turtle["pos"] not in ai.king_affected_cells(s, cells):
                self._append_log("⚠️ 嘲讽拍肚皮生效中：鼠王的攻击必须包含龟所在的格，已拦下，重新选格", "sys")
                self.king_staged = []
                self.king_line_cell = None
                self._refresh_input()
                return
        idx = self.king_sel
        self.king_sel = None
        self.king_staged = []
        self.king_line_cell = None
        self._respond({"cmd": "act", "gen": ai.execute_king_skill(g, idx, cells)})

    # ---------------- 自测自动应答 ----------------
    def _auto_answer(self):
        if self.pending is None or self.game is None:
            return
        g = self.game
        S = g.S
        kind = self.pending.get("kind")
        if kind == "hide":
            used = {S["players"][p]["pos"] for p in ORDER if S["players"][p]["pos"] >= 0}
            c = g.rnd(36)
            while c in used:
                c = g.rnd(36)
            self._respond({"cell": c})
        elif kind == "order":
            order = list(ORDER)
            g.rng.shuffle(order)
            self._respond({"order": order})
        elif kind == "pturn":
            p = S["players"][self.pending["pid"]]
            cmd, gen = ai.ai_next_action(g, p)
            if cmd == "end":
                if p["ap"] > 0 and p["hp"] < p["max"] and g.rng.random() < 0.6:
                    self._respond({"cmd": "act", "gen": sk.act_rest(g, p)})
                else:
                    self._respond({"cmd": "end"})
            else:
                self._respond({"cmd": "act", "gen": gen})
        elif kind == "king":
            cmd, gen = ai.king_ai_next(g)
            if cmd == "end":
                self._respond({"cmd": "end"})
            else:
                self._respond({"cmd": "act", "gen": gen})
