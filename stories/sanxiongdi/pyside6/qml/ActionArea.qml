import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

Item {
    id: area
    property var battle
    property var inp: bridge.input
    property var st: bridge.state

    function partyName(pid) {
        var arr = (st && st.party) ? st.party : []
        for (var i = 0; i < arr.length; i++) if (arr[i].id === pid) return arr[i].name
        return pid
    }
    function partyList() {
        var arr = (st && st.party) ? st.party : []
        var out = []
        for (var i = 0; i < arr.length; i++) out.push({ pid: arr[i].id, name: arr[i].name })
        return out
    }

    // 无输入：演出中
    Label {
        anchors.centerIn: parent
        visible: !inp || !inp.kind
        text: "演出进行中…"
        font.pixelSize: 15; color: "#7a5a30"
        SequentialAnimation on opacity {
            loops: Animation.Infinite
            NumberAnimation { to: 0.45; duration: 900; easing.type: Easing.InOutSine }
            NumberAnimation { to: 1; duration: 900; easing.type: Easing.InOutSine }
        }
    }

    // 藏匿
    Label {
        anchors.centerIn: parent
        visible: inp && inp.kind === "hide"
        text: inp ? (inp.aimHint || "") : ""
        font.family: "KaiTi"; font.pixelSize: 20; color: "#5a3418"
    }

    // ---------- 行动顺序 ----------
    RowLayout {
        anchors.centerIn: parent
        visible: inp && inp.kind === "order"
        spacing: 10
        Label { text: "行动顺序："; font.pixelSize: 16; color: "#5a3418" }
        WoodComboBox {
            id: ord1
            model: area.partyList()
            textRole: "name"
            Layout.preferredWidth: 130
        }
        Label { text: "→"; font.pixelSize: 16 }
        WoodComboBox {
            id: ord2
            model: area.partyList()
            textRole: "name"
            currentIndex: 1
            Layout.preferredWidth: 130
        }
        Label { text: "→"; font.pixelSize: 16 }
        WoodComboBox {
            id: ord3
            model: area.partyList()
            textRole: "name"
            currentIndex: 2
            Layout.preferredWidth: 130
        }
        WoodButton {
            text: "开始行动"
            onClicked: {
                var list = area.partyList()
                if (list.length < 3) return
                var sel = [list[ord1.currentIndex].pid, list[ord2.currentIndex].pid, list[ord3.currentIndex].pid]
                // 去重：重复的换成缺失的（与 demo 的交换逻辑等效）
                var all = ["A", "B", "C"]
                var seen = {}
                for (var i = 0; i < 3; i++) {
                    if (seen[sel[i]]) {
                        for (var j = 0; j < 3; j++) if (!seen[all[j]] && sel.indexOf(all[j]) === -1) { sel[i] = all[j]; break }
                    }
                    seen[sel[i]] = true
                }
                bridge.setOrder(sel)
            }
        }
    }

    // ---------- 玩家回合 ----------
    ColumnLayout {
        anchors.fill: parent
        visible: inp && inp.kind === "pturn"
        spacing: 5
        RowLayout {
            spacing: 8
            Label {
                text: inp && inp.pname ? (inp.pname + " 行动") : ""
                font.family: "KaiTi"; font.bold: true; font.pixelSize: 17; color: "#5a3418"
            }
            Row {
                spacing: 3
                Repeater {
                    model: inp ? inp.maxAp : 0
                    Rectangle {
                        width: 13; height: 13; radius: 6.5
                        color: index < (inp ? inp.ap : 0) ? "#e8a91c" : "#d8c49a"
                        border.color: "#a8791f"
                    }
                }
            }
            Label {
                text: inp ? (inp.aimHint || "") : ""
                font.pixelSize: 13; color: "#a03a28"
            }
            Item { Layout.fillWidth: true }
            WoodButton {
                visible: !!(inp && inp.aim)
                text: "取消瞄准"
                onClicked: bridge.cancelAim()
            }
        }
        // 基础行动
        RowLayout {
            spacing: 6
            visible: !(inp && inp.aim)
            WoodButton { text: "⚔️ 普攻"; enabled: !!(inp && inp.canAttack); onClicked: bridge.basicAction("attack") }
            WoodButton { text: "👣 移动"; enabled: !!(inp && inp.canBasic); onClicked: bridge.basicAction("move") }
            WoodButton { text: "🔍 侦查"; enabled: !!(inp && inp.canBasic); onClicked: bridge.basicAction("scout") }
            WoodButton { text: "🛡️ 防御"; enabled: !!(inp && inp.canBasic); onClicked: bridge.basicAction("defend") }
            WoodButton { text: "🌙 休息回血"; enabled: !!(inp && inp.canBasic); onClicked: bridge.basicAction("rest") }
            WoodButton { text: "✨ 主动高亮"; enabled: !!(inp && inp.canHighlight); onClicked: bridge.basicAction("highlight") }
            WoodButton { text: "结束行动"; onClicked: bridge.endTurn() }
        }
        // 技能
        Flow {
            Layout.fillWidth: true
            spacing: 6
            visible: !(inp && inp.aim)
            Repeater {
                model: inp ? inp.skills : []
                WoodButton {
                    text: modelData.n + "（" + modelData.ap + "AP）" + (modelData.cdLeft > 0 ? " · CD" + modelData.cdLeft : "")
                    enabled: modelData.usable
                    tipText: modelData.d
                    onClicked: bridge.skillAction(modelData.id)
                }
            }
        }
        // 瞄准子面板：选队友
        RowLayout {
            spacing: 8
            visible: inp && inp.aim === "ally"
            Label { text: "选队友："; font.pixelSize: 15 }
            Repeater {
                model: area.partyList()
                WoodButton {
                    text: modelData.name
                    onClicked: bridge.pickAlly(modelData.pid)
                }
            }
        }
        // 瞄准子面板：选 AP 量
        RowLayout {
            spacing: 8
            visible: inp && inp.aim === "amount"
            Label { text: "消耗 AP："; font.pixelSize: 15 }
            Repeater {
                model: inp ? Math.min(3, inp.ap) : 0
                WoodButton {
                    text: (index + 1) + " 点"
                    onClicked: bridge.pickAmount(index + 1)
                }
            }
        }
        // 瞄准子面板：行/列
        RowLayout {
            spacing: 8
            visible: inp && inp.aim === "orient"
            WoodButton { text: "整行"; onClicked: bridge.pickOrient("row") }
            WoodButton { text: "整列"; onClicked: bridge.pickOrient("col") }
        }
        // 瞄准子面板：墙方向
        RowLayout {
            spacing: 8
            visible: inp && inp.aim === "wallorient"
            WoodButton { text: "按行立墙（2 行）"; onClicked: bridge.pickOrient("row") }
            WoodButton { text: "按列立墙（2 列）"; onClicked: bridge.pickOrient("col") }
        }
    }

    // ---------- 鼠王回合（主持人模式） ----------
    RowLayout {
        anchors.fill: parent
        visible: inp && inp.kind === "king"
        spacing: 10
        ColumnLayout {
            Layout.preferredWidth: 560
            spacing: 4
            Label {
                text: "👑 鼠大王行动（已用 " + (inp ? inp.kingUsed : 0) + "/2 技能" +
                      ((inp && inp.kingMoved) ? " · 已移动" : " · 未移动") +
                      ((inp && inp.chaofeng) ? " · ⚠️嘲讽中" : "") + "）"
                font.pixelSize: 14; color: "#5a3418"
            }
            GridLayout {
                columns: 5
                columnSpacing: 5; rowSpacing: 5
                Repeater {
                    model: inp ? inp.kingSkills : []
                    WoodButton {
                        text: modelData.n + (modelData.cdLeft > 0 ? "(CD" + modelData.cdLeft + ")" : "")
                        highlighted: modelData.sel
                        enabled: modelData.why === "" || modelData.sel
                        tipText: modelData.desc + (modelData.why ? ("\n不可用：" + modelData.why) : "")
                        onClicked: bridge.kingSelect(modelData.idx)
                    }
                }
            }
        }
        ColumnLayout {
            Layout.fillWidth: true
            spacing: 5
            Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                font.pixelSize: 13; color: "#5a3418"
                text: {
                    if (!inp || !inp.kingSkills) return ""
                    var sel = inp.kingSel
                    if (inp.kingMoveAim) return "点一格作为鼠王的新位置，然后点「确定」"
                    if (sel === undefined || sel < 0) return "先在左边选一个鼠王技能"
                    var s = inp.kingSkills[sel]
                    var need = s.need
                    var staged = (inp.aimCells || []).length
                    return s.n + "：" + s.desc + (need > 0 ? ("\n需点 " + need + " 格（已点 " + staged + "）") : "\n无需选格，点「使用」直接发动")
                }
            }
            RowLayout {
                spacing: 6
                WoodButton {
                    text: "使用/开始瞄准"
                    enabled: inp && inp.kingSel >= 0
                    onClicked: bridge.kingUse()
                }
                WoodButton {
                    text: "移动"
                    enabled: inp && !inp.kingMoved && !inp.kingNoMove && !inp.kingFrozen
                    onClicked: bridge.kingMove()
                }
                WoodButton {
                    text: "确定"
                    onClicked: bridge.kingConfirm()
                }
                WoodButton {
                    text: "结束回合"
                    onClicked: bridge.endTurn()
                }
            }
        }
    }
}
