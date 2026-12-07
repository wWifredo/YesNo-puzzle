import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

// 第一章玩法：密室（room）+ 藏匿（hide）。只渲染 story.state，不持有判定逻辑。
// paper 风色值同 Lobby.qml（正式版 paper.css）。
Item {
    id: root
    visible: story.state && (story.state.screen === "room" || story.state.screen === "hide")

    property string ink: "#2b1e14"
    property string soft: "#6b5138"
    property string paper: "#faf5e6"
    property string cardBg: "#fffdf4"
    property string edge: "#8a6742"
    property string red: "#b22c20"
    property string gold: "#c99327"
    property string clue: "#7d4f9e"

    function act(name, obj) { story.act(name, JSON.stringify(obj || {})) }
    function triedMark(card) {
        var slots = story.state.slots || []
        if (slots.length !== 1) return false
        return (card.triedWith || []).indexOf(slots[0]) >= 0
    }

    Image {
        anchors.fill: parent
        source: story.assetsUrl + "scene.jpg"
        fillMode: Image.PreserveAspectCrop
    }
    Rectangle { anchors.fill: parent; color: root.paper; opacity: 0.78 }

    ColumnLayout {
        anchors.fill: parent; anchors.margins: 14
        spacing: 10

        // ---------- 队伍栏 ----------
        RowLayout {
            Layout.fillWidth: true
            spacing: 10
            Repeater {
                model: story.state.party || []
                Rectangle {
                    Layout.preferredWidth: 190; Layout.preferredHeight: 58
                    radius: 10
                    color: root.cardBg
                    border.color: modelData.actor ? root.gold : root.edge
                    border.width: modelData.actor ? 3 : 1.5
                    // 藏匿砸中受击闪红
                    Rectangle {
                        anchors.fill: parent; radius: 10
                        color: root.red
                        opacity: story.state.lastHit && story.state.lastHit.pc === modelData.id ? 0.35 : 0
                        Behavior on opacity { NumberAnimation { duration: 350 } }
                    }
                    ColumnLayout {
                        anchors.fill: parent; anchors.margins: 7; spacing: 1
                        RowLayout {
                            Label {
                                text: modelData.name
                                font.pixelSize: 16; font.bold: true; color: root.ink
                            }
                            Label {
                                visible: modelData.trapped
                                text: "被困中"
                                font.pixelSize: 11; color: "#ffffff"
                                background: Rectangle { color: "#9a8a76"; radius: 5 }
                                leftPadding: 5; rightPadding: 5
                            }
                        }
                        Label {
                            text: "生命 " + modelData.hp + " / " + modelData.max
                            font.pixelSize: 13; color: root.red
                        }
                    }
                    MouseArea {
                        anchors.fill: parent
                        onClicked: root.act("setActor", { pc: modelData.id })
                    }
                }
            }
            Item { Layout.fillWidth: true }
            // ---------- 线索栏（打开过大门密码盘才出现） ----------
            RowLayout {
                visible: !!story.state.lettersVisible
                spacing: 6
                Repeater {
                    model: story.state.letters || []
                    Rectangle {
                        width: 44; height: 52; radius: 9
                        color: "#f3eafd"
                        border.color: root.clue; border.width: 2
                        Label {
                            anchors.centerIn: parent
                            text: modelData
                            font.pixelSize: 22; font.bold: true; color: root.clue
                        }
                        RowLayout {
                            anchors.bottom: parent.bottom; anchors.horizontalCenter: parent.horizontalCenter
                            spacing: 0
                            ToolButton {
                                text: "‹"; font.pixelSize: 13
                                onClicked: root.act("letterMove", { value: modelData, dir: "left" })
                            }
                            ToolButton {
                                text: "›"; font.pixelSize: 13
                                onClicked: root.act("letterMove", { value: modelData, dir: "right" })
                            }
                        }
                    }
                }
            }
        }

        // ---------- 主持人实时栏 ----------
        Rectangle {
            Layout.fillWidth: true
            visible: story.state.persp === "host"
            color: "#2b1e14"; radius: 8
            height: 30
            Label {
                anchors.verticalCenter: parent.verticalCenter
                x: 10
                color: "#faf5e6"; font.pixelSize: 13
                text: story.state.hostLive
                    ? ("当前：" + story.state.hostLive.actorName + "　卡槽：" + story.state.hostLive.slots + "　状态：" + story.state.hostLive.status)
                    : ""
            }
        }

        // ================= 密室 =================
        Item {
            Layout.fillWidth: true; Layout.fillHeight: true
            visible: story.state.screen === "room"
            RowLayout {
                anchors.fill: parent
                spacing: 12
                // 卡区
                Flickable {
                    Layout.fillWidth: true; Layout.fillHeight: true
                    contentWidth: width; contentHeight: cardFlow.height
                    clip: true
                    Flow {
                        id: cardFlow
                        width: parent.width
                        spacing: 10
                        Repeater {
                            model: story.state.cards || []
                            Rectangle {
                                width: 148; height: 196
                                radius: 10
                                color: root.cardBg
                                border.color: modelData.inSlot ? root.gold : root.edge
                                border.width: modelData.inSlot ? 3.5 : 1.5
                                scale: modelData.inSlot ? 1.04 : 1.0
                                Behavior on scale { NumberAnimation { duration: 160 } }
                                ColumnLayout {
                                    anchors.fill: parent; anchors.margins: 7; spacing: 3
                                    Image {
                                        Layout.alignment: Qt.AlignHCenter
                                        Layout.preferredWidth: 74; Layout.preferredHeight: 74
                                        source: modelData.img ? story.assetsUrl + modelData.img : ""
                                        fillMode: Image.PreserveAspectFit
                                        visible: !!modelData.img
                                    }
                                    Label {
                                        Layout.fillWidth: true
                                        horizontalAlignment: Text.AlignHCenter
                                        text: modelData.name
                                        font.pixelSize: 15; font.bold: true; color: root.ink
                                        wrapMode: Text.Wrap
                                    }
                                    Label {
                                        Layout.fillWidth: true
                                        horizontalAlignment: Text.AlignHCenter
                                        text: modelData.desc || ""
                                        font.pixelSize: 11; color: root.soft
                                        wrapMode: Text.Wrap
                                    }
                                    Item { Layout.fillHeight: true }
                                    RowLayout {
                                        Layout.alignment: Qt.AlignHCenter
                                        Label {
                                            visible: root.triedMark(modelData)
                                            text: "试过"
                                            font.pixelSize: 11; color: "#ffffff"
                                            background: Rectangle { color: root.clue; radius: 5 }
                                            leftPadding: 5; rightPadding: 5
                                        }
                                        Button {
                                            visible: !!modelData.lockId && !modelData.lockOpen
                                            text: "开锁"
                                            onClicked: root.act("openLockUi", { lock: modelData.lockId, card: modelData.id })
                                        }
                                    }
                                }
                                MouseArea {
                                    anchors.fill: parent
                                    z: -1
                                    onClicked: root.act("tapCard", { card: modelData.id })
                                }
                            }
                        }
                    }
                }
                // 卡槽 + 主持人宣读稿
                ColumnLayout {
                    Layout.preferredWidth: 250
                    Layout.minimumWidth: 250
                    Layout.maximumWidth: 250
                    Layout.fillHeight: true
                    spacing: 8
                    Label { text: "卡 槽"; font.family: "KaiTi"; font.pixelSize: 18; font.bold: true; color: root.ink }
                    Repeater {
                        model: story.state.slotCards || []
                        Rectangle {
                            Layout.fillWidth: true; Layout.preferredHeight: 52
                            radius: 9; color: "#f4ecd8"
                            border.color: root.gold; border.width: 2
                            Label {
                                anchors.centerIn: parent
                                text: modelData.name; font.pixelSize: 16; font.bold: true; color: root.ink
                            }
                        }
                    }
                    Rectangle {
                        Layout.fillWidth: true; Layout.preferredHeight: 52
                        visible: (story.state.slots || []).length < 2
                        radius: 9; color: "transparent"
                        border.color: "#b8a888"; border.width: 2
                    }
                    Button {
                        text: "清空卡槽"
                        onClicked: root.act("clearSlots", {})
                    }
                    Rectangle {
                        Layout.fillWidth: true; Layout.fillHeight: true
                        visible: story.state.persp === "host"
                        color: root.cardBg; radius: 10
                        border.color: root.edge; border.width: 1.5
                        Flickable {
                            anchors.fill: parent; anchors.margins: 8
                            contentWidth: width; contentHeight: readCol2.height
                            clip: true
                            ColumnLayout {
                                id: readCol2
                                width: parent.width
                                spacing: 6
                                Repeater {
                                    model: story.state.readSections || []
                                    ColumnLayout {
                                        Layout.fillWidth: true
                                        Label { text: modelData.t; font.bold: true; font.pixelSize: 13; color: root.ink }
                                        Label {
                                            Layout.fillWidth: true; wrapMode: Text.Wrap
                                            text: modelData.p; font.pixelSize: 12; color: root.ink
                                        }
                                        Label {
                                            Layout.fillWidth: true; wrapMode: Text.Wrap
                                            visible: !!modelData.note
                                            text: modelData.note || ""; font.pixelSize: 11; color: root.soft
                                        }
                                    }
                                }
                            }
                        }
                    }
                    Item { Layout.fillHeight: true }
                }
            }
        }

        // ================= 藏匿 =================
        Item {
            Layout.fillWidth: true; Layout.fillHeight: true
            visible: story.state.screen === "hide" && !!story.state.hide
            ColumnLayout {
                anchors.fill: parent
                spacing: 10
                Label {
                    text: story.state.hide ? ("第 " + story.state.hide.round + " / " + story.state.hide.rounds + " 轮") : ""
                    font.family: "KaiTi"; font.pixelSize: 20; font.bold: true; color: root.ink
                }
                GridLayout {
                    Layout.fillWidth: true; Layout.fillHeight: true
                    columns: 4
                    rowSpacing: 10; columnSpacing: 10
                    Repeater {
                        model: story.state.hide ? story.state.hide.spots : []
                        Rectangle {
                            Layout.fillWidth: true; Layout.fillHeight: true
                            radius: 10; clip: true
                            color: root.cardBg
                            border.color: root.edge; border.width: 1.5
                            Image {
                                anchors.fill: parent
                                source: story.assetsUrl + (modelData.destroyed ? modelData.smashedImg : modelData.img)
                                fillMode: Image.PreserveAspectCrop
                                opacity: modelData.destroyed ? 0.85 : 1.0
                            }
                            Rectangle {
                                anchors.bottom: parent.bottom
                                width: parent.width; height: 30
                                color: "#faf5e6"; opacity: 0.88
                            }
                            Label {
                                anchors.bottom: parent.bottom; anchors.bottomMargin: 5
                                anchors.horizontalCenter: parent.horizontalCenter
                                text: modelData.name + (modelData.occupants && modelData.occupants.length ? "：" + modelData.occupants.join("、") : "")
                                font.pixelSize: 14; font.bold: true; color: root.ink
                            }
                            MouseArea {
                                anchors.fill: parent
                                enabled: !modelData.destroyed && !!story.state.hide
                                onClicked: {
                                    if (story.state.hide.phase === "pick")
                                        root.act("pick", { pc: story.state.actor, spot: modelData.id })
                                    else if (story.state.hide.phase === "smash" && story.state.persp === "host")
                                        root.act("smash", { spot: modelData.id })
                                }
                            }
                        }
                    }
                }
                // 每人锁定状态与锁定按钮
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 10
                    Repeater {
                        model: story.state.hide ? story.state.hide.party : []
                        RowLayout {
                            spacing: 6
                            Label {
                                text: modelData.name + (modelData.spotName ? " · " + modelData.spotName : "") + (modelData.locked ? " · 已锁定" : "")
                                font.pixelSize: 14; color: root.ink
                            }
                            Button {
                                text: modelData.locked ? "解锁" : "锁定"
                                enabled: story.state.hide && story.state.hide.phase === "pick" && (modelData.locked || modelData.hasSpot)
                                onClicked: root.act("lock", { pc: modelData.id, on: !modelData.locked })
                            }
                        }
                    }
                    Item { Layout.fillWidth: true }
                    // 主持人砸点（主持人视角点砸点位图由上方网格承担：host 时点网格即砸）
                }
            }
            // 轮盘
            Rectangle {
                anchors.centerIn: parent
                width: 380; height: 120; radius: 14
                visible: !!story.state.roulette
                color: "#2b1e14"; opacity: 0.92
                property int tick: 0
                property string shown: ""
                onVisibleChanged: { tick = 0; flashTimer.restart() }
                Timer {
                    id: flashTimer
                    interval: 90; repeat: true; running: false
                    onTriggered: {
                        var r = story.state.roulette
                        if (!r) { stop(); return }
                        parent.tick++
                        interval = 90 + parent.tick * 22
                        var cand = r.candidates || []
                        if (parent.tick > 26 || cand.length === 0) {
                            parent.shown = spotName(r.target)
                            stop()
                        } else {
                            parent.shown = spotName(cand[parent.tick % cand.length])
                        }
                    }
                }
                function spotName(sid) {
                    var spots = story.state.hide ? story.state.hide.spots : []
                    for (var i = 0; i < spots.length; i++) if (spots[i].id === sid) return spots[i].name
                    return ""
                }
                Label {
                    anchors.centerIn: parent
                    text: parent.shown
                    font.family: "KaiTi"; font.pixelSize: 34; font.bold: true; color: "#ffe9a8"
                }
            }
            // 砸点结果 pop
            Label {
                anchors.centerIn: parent
                visible: !!story.state.pop
                text: story.state.pop || ""
                font.family: "KaiTi"; font.pixelSize: 30; font.bold: true
                color: root.red
            }
        }

        // ---------- 记录 ----------
        Rectangle {
            Layout.fillWidth: true; Layout.preferredHeight: 108
            color: root.cardBg; radius: 8
            border.color: root.edge; border.width: 1
            ListView {
                id: logView
                anchors.fill: parent; anchors.margins: 6
                clip: true
                model: story.logModel
                delegate: Label {
                    width: logView.width
                    text: model.text
                    font.pixelSize: 13
                    wrapMode: Text.Wrap
                    color: model.cls === "bad" ? root.red : model.cls === "cast" ? root.soft : root.ink
                }
                onCountChanged: positionViewAtEnd()
            }
        }
    }

    // ---------- 提案投票 ----------
    Rectangle {
        anchors.fill: parent
        visible: !!story.state.proposal
        color: "#2b1e1466"
        Rectangle {
            anchors.top: parent.top; anchors.topMargin: 70
            anchors.horizontalCenter: parent.horizontalCenter
            width: Math.min(620, root.width - 60)
            height: propCol.height + 28
            radius: 12; color: root.cardBg
            border.color: root.gold; border.width: 3
            // 倒计时条
            Rectangle {
                anchors.top: parent.top; anchors.left: parent.left; anchors.right: parent.right
                height: 6; radius: 3; color: root.red
                width: parent.width * ((story.state.countdown || 0) / 10)
            }
            ColumnLayout {
                id: propCol
                anchors.left: parent.left; anchors.right: parent.right
                anchors.top: parent.top; anchors.margins: 14
                spacing: 8
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    text: story.state.proposal
                        ? (story.state.proposal.byName + " 想使用 " + story.state.proposal.aName + " ＋ " + story.state.proposal.bName)
                        : ""
                    font.pixelSize: 18; font.bold: true; color: root.ink
                }
                Repeater {
                    model: ["A", "B", "C"]
                    RowLayout {
                        Layout.alignment: Qt.AlignHCenter
                        spacing: 8
                        visible: !!story.state.proposal
                        Label {
                            text: {
                                if (!story.state.proposal) return ""
                                var nm = story.state.names[modelData]
                                var v = story.state.proposal.votes[modelData]
                                return nm + "：" + (v === true ? "同意" : v === false ? "拒绝" : "未表决")
                            }
                            font.pixelSize: 14; color: root.ink
                        }
                        Button {
                            text: "同意"
                            visible: !!story.state.proposal && story.state.proposal.votes[modelData] === null
                            onClicked: root.act("vote", { pc: modelData, yes: true })
                        }
                        Button {
                            text: "拒绝"
                            visible: !!story.state.proposal && story.state.proposal.votes[modelData] === null
                            onClicked: root.act("vote", { pc: modelData, yes: false })
                        }
                    }
                }
            }
        }
    }

    // ---------- 密码盘 ----------
    Rectangle {
        anchors.fill: parent
        visible: !!story.state.lock
        color: "#2b1e1466"
        Rectangle {
            anchors.centerIn: parent
            width: 380; height: lockCol.height + 32
            radius: 12; color: root.cardBg
            border.color: root.edge; border.width: 3
            ColumnLayout {
                id: lockCol
                anchors.left: parent.left; anchors.right: parent.right
                anchors.top: parent.top; anchors.margins: 16
                spacing: 10
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    text: story.state.lock ? story.state.lock.title : ""
                    font.family: "KaiTi"; font.pixelSize: 24; font.bold: true; color: root.ink
                }
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    text: story.state.lock ? story.state.lock.hint : ""
                    font.pixelSize: 13; color: root.soft
                }
                TextField {
                    id: codeField
                    Layout.alignment: Qt.AlignHCenter
                    Layout.preferredWidth: 200
                    horizontalAlignment: Text.AlignHCenter
                    font.pixelSize: 22; font.bold: true
                    maximumLength: story.state.lock ? story.state.lock.length : 4
                    color: root.ink
                    background: Rectangle { color: "#f4ecd8"; radius: 8; border.color: root.edge; border.width: 1.5 }
                }
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    visible: !!(story.state.lock && story.state.lock.error)
                    text: story.state.lock ? story.state.lock.error : ""
                    font.pixelSize: 14; color: root.red
                }
                RowLayout {
                    Layout.alignment: Qt.AlignHCenter
                    spacing: 10
                    Button {
                        text: "确定"
                        onClicked: { root.act("lockTry", { code: codeField.text }); codeField.text = "" }
                    }
                    Button {
                        text: "关闭"
                        onClicked: root.act("lockClose", {})
                    }
                }
            }
        }
    }
}
