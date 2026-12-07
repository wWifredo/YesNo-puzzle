import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

// BOSS2 · 百变小鹦（默契问答）——纯答题，无技能栏。
// 风格照正式版 grove（羽林）风：森绿底 #0d2019 / 面板 #173f2f / 米白字 #eef5e6 / 金 #e8b64c / 青 #39c2a5。
// 上下文属性 story：story.state / story.logModel / story.assetsUrl；交互 story.act(动作, JSON)。
Item {
    id: root
    property var st: (typeof story !== "undefined" && story && story.state) ? story.state : ({})
    property string screen: st.screen || ""
    property string phase: st.phase || ""
    property var sel: ({ "A": -1, "B": -1, "C": -1 })
    property var readyMap: ({})
    property string lastQid: ""
    property string lastResultSeen: ""

    function partyOf(pc) {
        var p = st.party || []
        for (var i = 0; i < p.length; i++) if (p[i].id === pc) return p[i]
        return { name: pc, hp: 0, max: 0 }
    }
    function answered(pc) {
        return !!(st.answers && st.answers[pc] !== undefined && st.answers[pc] !== null)
    }
    function shownOpt(pc) {
        return (st.shown && st.shown[pc] !== undefined) ? st.shown[pc] : -1
    }
    function setSel(pc, opt) {
        var s = Object.assign({}, sel); s[pc] = opt; sel = s
    }

    // 轮询检查题目切换 / 结果变化（重置本地点选、触发摇晃）
    Timer {
        interval: 250; running: true; repeat: true
        onTriggered: {
            var qid = (st.question && st.question.id) ? st.question.id : ""
            if (qid !== root.lastQid) {
                root.lastQid = qid
                root.sel = ({ "A": -1, "B": -1, "C": -1 })
                root.readyMap = ({})
            }
            var lr = st.lastResult || ""
            if (lr !== root.lastResultSeen) {
                root.lastResultSeen = lr
                if (lr === "differ") shakeAnim.restart()
            }
        }
    }

    // ================= 通用背景 =================
    Rectangle { anchors.fill: parent; color: "#0d2019" }

    // ================= gate 转场屏 =================
    Item {
        anchors.fill: parent
        visible: root.screen === "gate"
        Image {
            anchors.fill: parent
            source: story.assetsUrl + (st.gateBg || "boss2-throne.jpg")
            fillMode: Image.PreserveAspectCrop
            opacity: 0.6
            scale: 1.0
            SequentialAnimation on scale {
                loops: Animation.Infinite
                NumberAnimation { to: 1.04; duration: 6000; easing.type: Easing.InOutSine }
                NumberAnimation { to: 1.0; duration: 6000; easing.type: Easing.InOutSine }
            }
        }
        Rectangle { anchors.fill: parent; color: "#0d2019"; opacity: 0.45 }
        ColumnLayout {
            anchors.centerIn: parent
            width: Math.min(820, root.width - 80)
            spacing: 16
            Repeater {
                model: st.gateLines || []
                Label {
                    Layout.fillWidth: true
                    horizontalAlignment: Text.AlignHCenter
                    wrapMode: Text.Wrap
                    text: modelData.t || ""
                    visible: !!modelData.t
                    font.family: "KaiTi"
                    font.pixelSize: modelData.small ? 19 : 40
                    font.bold: !modelData.small
                    color: modelData.small ? "#eef5e6" : "#ffd977"
                    opacity: 0
                    Component.onCompleted: opacity = 1
                    Behavior on opacity { NumberAnimation { duration: 600 } }
                }
            }
            Button {
                Layout.alignment: Qt.AlignHCenter
                text: st.gateBtn || "继 续"
                font.pixelSize: 17
                onClicked: story.act("next", "{}")
                background: Rectangle {
                    radius: 8; color: "#2f7a5c"; border.color: "#e8b64c"; border.width: 1.5
                    implicitWidth: 150; implicitHeight: 44
                }
                contentItem: Text {
                    text: parent.text; color: "#fffbe8"; font.pixelSize: 17
                    horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                }
            }
        }
    }

    // ================= 答题主屏 =================
    Item {
        id: quizRoot
        anchors.fill: parent
        visible: root.screen === "quiz"
        Image {
            anchors.fill: parent
            source: story.assetsUrl + "boss2-parrot.jpg"
            fillMode: Image.PreserveAspectCrop
            opacity: 0.28
            SequentialAnimation on opacity {
                loops: Animation.Infinite
                NumberAnimation { to: 0.34; duration: 4000; easing.type: Easing.InOutSine }
                NumberAnimation { to: 0.28; duration: 4000; easing.type: Easing.InOutSine }
            }
        }
        Rectangle { anchors.fill: parent; color: "#0d2019"; opacity: 0.35 }
        SequentialAnimation {
            id: shakeAnim
            NumberAnimation { target: quizRoot; property: "x"; to: -12; duration: 50 }
            NumberAnimation { target: quizRoot; property: "x"; to: 11; duration: 60 }
            NumberAnimation { target: quizRoot; property: "x"; to: -8; duration: 60 }
            NumberAnimation { target: quizRoot; property: "x"; to: 6; duration: 60 }
            NumberAnimation { target: quizRoot; property: "x"; to: 0; duration: 60 }
        }

        RowLayout {
            anchors.fill: parent; anchors.margins: 16; spacing: 14

            // ---- 左：题目 + 三列作答 ----
            ColumnLayout {
                Layout.fillWidth: true; Layout.fillHeight: true; spacing: 12

                // 小鹦栏：名字 + 5 根羽毛
                Rectangle {
                    Layout.fillWidth: true; Layout.preferredHeight: 64
                    radius: 10; color: "#173f2f"; border.color: "#3d7a5f"; border.width: 1.5
                    RowLayout {
                        anchors.fill: parent; anchors.margins: 10; spacing: 12
                        Label {
                            text: (st.foeName || "百变小鹦") + " · 百鸟之王"
                            font.family: "KaiTi"; font.pixelSize: 22; font.bold: true; color: "#ffd977"
                        }
                        Item { Layout.fillWidth: true }
                        Repeater {
                            model: 5
                            Rectangle {
                                width: 13; height: 30; radius: 6
                                color: index % 2 ? "#39c2a5" : "#e8b64c"
                                opacity: (st.foeHp || 0) > index ? 1 : 0.15
                                rotation: -8 + index * 4
                                Behavior on opacity { NumberAnimation { duration: 500 } }
                                SequentialAnimation on rotation {
                                    loops: Animation.Infinite
                                    NumberAnimation { to: -4 + index * 4; duration: 2200 + index * 300; easing.type: Easing.InOutSine }
                                    NumberAnimation { to: -12 + index * 4; duration: 2200 + index * 300; easing.type: Easing.InOutSine }
                                }
                            }
                        }
                        Label {
                            text: (st.foeHp || 0) + " / " + (st.foeMax || 5)
                            font.pixelSize: 15; color: "#b9cfb2"
                        }
                    }
                }

                // 题目卡
                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: qCol.height + 28
                    radius: 10; color: "#123528"; border.color: "#4f9a78"; border.width: 1.5
                    ColumnLayout {
                        id: qCol
                        anchors.left: parent.left; anchors.right: parent.right; anchors.top: parent.top
                        anchors.margins: 14; spacing: 6
                        Label {
                            text: root.phase === "intro" ? "百变小鹦" : ("第 " + (st.round || 0) + " 题")
                            font.pixelSize: 14; color: "#39c2a5"
                        }
                        Label {
                            Layout.fillWidth: true; wrapMode: Text.Wrap
                            text: root.phase === "intro" ? "想过去？先证明你们——心有灵犀。"
                                                         : ((st.question && st.question.q) || "")
                            font.family: "KaiTi"; font.pixelSize: 21; color: "#eef5e6"; lineHeight: 1.4
                        }
                    }
                }

                // 三列作答区（左 A 中 B 右 C）
                RowLayout {
                    Layout.fillWidth: true; Layout.fillHeight: true; spacing: 12
                    Repeater {
                        model: ["A", "B", "C"]
                        Rectangle {
                            id: colCard
                            property string pc: modelData
                            Layout.fillWidth: true; Layout.fillHeight: true
                            radius: 10
                            color: "#173f2f"
                            border.width: 2.5
                            border.color: root.shownOpt(pc) >= 0
                                ? ((st.lastResult === "differ") ? "#ff7a6b" : "#7be0a3")
                                : "#3d7a5f"
                            Behavior on border.color { ColorAnimation { duration: 300 } }
                            ColumnLayout {
                                anchors.fill: parent; anchors.margins: 10; spacing: 8
                                RowLayout {
                                    Layout.fillWidth: true
                                    Label {
                                        text: root.partyOf(colCard.pc).name
                                        font.family: "KaiTi"; font.pixelSize: 19; font.bold: true; color: "#ffd977"
                                    }
                                    Item { Layout.fillWidth: true }
                                    Label {
                                        text: "生命 " + root.partyOf(colCard.pc).hp + " / " + root.partyOf(colCard.pc).max
                                        font.pixelSize: 13; color: "#b9cfb2"
                                    }
                                }
                                // 已作答（提交后只显示这个，主持人视角额外显示所选答案）
                                Label {
                                    Layout.fillWidth: true
                                    visible: root.answered(colCard.pc)
                                    text: "已作答" + ((st.persp === "host" && root.answered(colCard.pc))
                                            ? " · " + ((st.options || [])[st.answers[colCard.pc]] || "") : "")
                                    font.pixelSize: 15; color: "#39c2a5"
                                }
                                // 选项（未提交时可点选）
                                Repeater {
                                    model: (root.phase === "ask" && !root.answered(colCard.pc)) ? (st.options || []) : []
                                    Button {
                                        Layout.fillWidth: true
                                        text: modelData
                                        font.pixelSize: 15
                                        onClicked: root.setSel(colCard.pc, index)
                                        background: Rectangle {
                                            radius: 7
                                            color: root.sel[colCard.pc] === index ? "#2f7a5c" : "#0e2a1e"
                                            border.color: root.sel[colCard.pc] === index ? "#e8b64c" : "#3d7a5f"
                                            border.width: 1.5
                                            implicitHeight: 38
                                        }
                                        contentItem: Text {
                                            text: parent.text; color: "#eef5e6"; font.pixelSize: 15
                                            horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                                            wrapMode: Text.Wrap
                                        }
                                    }
                                }
                                Item { Layout.fillHeight: true }
                                // 揭晓浮现
                                Rectangle {
                                    Layout.fillWidth: true; Layout.preferredHeight: 58
                                    radius: 7
                                    color: "#0e2a1e"
                                    border.color: root.shownOpt(colCard.pc) >= 0
                                        ? ((st.lastResult === "differ") ? "#ff7a6b" : "#7be0a3") : "#3d7a5f"
                                    opacity: root.shownOpt(colCard.pc) >= 0 ? 1 : 0
                                    Behavior on opacity { NumberAnimation { duration: 450 } }
                                    Label {
                                        anchors.fill: parent; anchors.margins: 6
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        wrapMode: Text.Wrap
                                        text: root.shownOpt(colCard.pc) >= 0
                                            ? ((st.options || [])[root.shownOpt(colCard.pc)] || "") : ""
                                        font.pixelSize: 16; color: "#eef5e6"
                                    }
                                }
                                Button {
                                    Layout.fillWidth: true
                                    visible: root.phase === "ask" && !root.answered(colCard.pc)
                                    enabled: root.sel[colCard.pc] >= 0
                                    text: "确定"
                                    font.pixelSize: 16
                                    onClicked: story.act("answer", JSON.stringify({ pc: colCard.pc, opt: root.sel[colCard.pc] }))
                                    background: Rectangle {
                                        radius: 8; implicitHeight: 42
                                        color: enabled ? "#2f7a5c" : "#0e2a1e"
                                        border.color: "#e8b64c"; border.width: 1.5
                                    }
                                    contentItem: Text {
                                        text: parent.text; color: "#fffbe8"; font.pixelSize: 16
                                        horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                                    }
                                }
                            }
                        }
                    }
                }

                // intro / shown 阶段推进区
                RowLayout {
                    Layout.fillWidth: true
                    visible: root.phase === "intro" || root.phase === "shown"
                    spacing: 10
                    Repeater {
                        model: ["A", "B", "C"]
                        Button {
                            Layout.fillWidth: true
                            property string pc: modelData
                            text: (root.readyMap[pc] ? "已准备 · " : "准备好了 · ") + root.partyOf(pc).name
                            enabled: !root.readyMap[pc]
                            font.pixelSize: 15
                            onClicked: {
                                var m = Object.assign({}, root.readyMap); m[pc] = true; root.readyMap = m
                                story.act("ready", JSON.stringify({ pc: pc }))
                            }
                            background: Rectangle {
                                radius: 8; implicitHeight: 40; color: "#1d4a37"
                                border.color: "#4f9a78"; border.width: 1.5
                            }
                            contentItem: Text {
                                text: parent.text; color: "#eef5e6"; font.pixelSize: 15
                                horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                            }
                        }
                    }
                    Button {
                        visible: st.persp === "host"
                        text: "下一题（主持人）"
                        font.pixelSize: 15
                        onClicked: story.act("next", "{}")
                        background: Rectangle {
                            radius: 8; implicitHeight: 40; implicitWidth: 170; color: "#2f7a5c"
                            border.color: "#e8b64c"; border.width: 1.5
                        }
                        contentItem: Text {
                            text: parent.text; color: "#fffbe8"; font.pixelSize: 15
                            horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                        }
                    }
                }
            }

            // ---- 右：记录 ----
            Rectangle {
                Layout.preferredWidth: 330; Layout.fillHeight: true
                radius: 10; color: "#0e2a1e"; border.color: "#3d7a5f"; border.width: 1.5
                ListView {
                    id: logView
                    anchors.fill: parent; anchors.margins: 10
                    clip: true
                    model: story.logModel
                    spacing: 5
                    onCountChanged: positionViewAtEnd()
                    delegate: Text {
                        width: logView.width
                        wrapMode: Text.Wrap
                        text: model.text || ""
                        font.pixelSize: model.cls === "narr" ? 14 : 13
                        lineHeight: 1.35
                        color: model.cls === "cast" ? "#ffe9a8"
                             : model.cls === "bad" ? "#ff7a6b"
                             : model.cls === "good" ? "#7be0a3"
                             : model.cls === "sys" ? "#b9cfb2" : "#eef5e6"
                    }
                }
            }
        }

        // ---- 百科卡（know 题结算后；只有主持人能翻页）----
        Rectangle {
            anchors.fill: parent
            color: "#081a12cc"
            visible: root.phase === "baike" && !!st.baike
            Rectangle {
                anchors.centerIn: parent
                width: Math.min(640, root.width - 80)
                height: baikeCol.height + 36
                radius: 12; color: "#173f2f"; border.color: "#e8b64c"; border.width: 2.5
                ColumnLayout {
                    id: baikeCol
                    anchors.left: parent.left; anchors.right: parent.right; anchors.top: parent.top
                    anchors.margins: 18; spacing: 10
                    Label {
                        Layout.fillWidth: true; wrapMode: Text.Wrap
                        text: st.baike ? st.baike.q : ""
                        font.family: "KaiTi"; font.pixelSize: 19; font.bold: true; color: "#ffd977"
                    }
                    Label {
                        text: "正确答案：" + (st.baike ? st.baike.answerText : "")
                        font.pixelSize: 15; color: "#7be0a3"
                    }
                    Rectangle { Layout.fillWidth: true; height: 1; color: "#3d7a5f" }
                    Label {
                        Layout.fillWidth: true; wrapMode: Text.Wrap
                        text: st.baike ? st.baike.baike : ""
                        font.pixelSize: 15; color: "#eef5e6"; lineHeight: 1.5
                    }
                    Label {
                        text: st.baike ? ("出处：" + st.baike.baikeSrc) : ""
                        font.pixelSize: 12; color: "#b9cfb2"
                    }
                    Button {
                        Layout.alignment: Qt.AlignHCenter
                        visible: st.persp === "host"
                        text: "下一题"
                        font.pixelSize: 16
                        onClicked: story.act("next", "{}")
                        background: Rectangle {
                            radius: 8; implicitWidth: 150; implicitHeight: 42; color: "#2f7a5c"
                            border.color: "#e8b64c"; border.width: 1.5
                        }
                        contentItem: Text {
                            text: parent.text; color: "#fffbe8"; font.pixelSize: 16
                            horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                        }
                    }
                    Label {
                        Layout.alignment: Qt.AlignHCenter
                        visible: st.persp !== "host"
                        text: "等主持人翻页…"
                        font.pixelSize: 13; color: "#b9cfb2"
                    }
                }
            }
        }
    }

    // ================= 通关屏（正式版 ch4.clear 只有标题，无正文） =================
    Item {
        anchors.fill: parent
        visible: root.screen === "clear"
        Rectangle { anchors.fill: parent; color: (st.clear && st.clear.ending && st.clear.ending.bg) || "#1d1a24" }
        Label {
            anchors.centerIn: parent
            text: (st.clear && st.clear.ending && st.clear.ending.title) || "通 关"
            font.family: "KaiTi"; font.pixelSize: 64; font.bold: true
            color: (st.clear && st.clear.ending && st.clear.ending.accent) || "#f0c75e"
            opacity: 0
            Component.onCompleted: opacity = 1
            Behavior on opacity { NumberAnimation { duration: 900 } }
        }
    }

    // ================= 结局1 · 疯人院 =================
    Item {
        anchors.fill: parent
        visible: root.screen === "ending"
        Rectangle { anchors.fill: parent; color: (st.ending && st.ending.bg) || "#e9e6da" }
        Image {
            anchors.fill: parent
            source: story.assetsUrl + "ending1.jpg"
            fillMode: Image.PreserveAspectCrop
            opacity: 0
            onStatusChanged: if (status === Image.Ready) opacity = 0.35
            Behavior on opacity { NumberAnimation { duration: 1400 } }
        }
        ColumnLayout {
            anchors.fill: parent; anchors.margins: 30; spacing: 10
            Label {
                Layout.alignment: Qt.AlignHCenter
                text: (st.ending && st.ending.title) || ""
                font.family: "KaiTi"; font.pixelSize: 40; font.bold: true
                color: (st.ending && st.ending.accent) || "#7c5f14"
            }
            Label {
                Layout.alignment: Qt.AlignHCenter
                text: (st.ending && st.ending.sub) || ""
                font.pixelSize: 16; color: (st.ending && st.ending.ink) || "#39413c"
            }
            Flickable {
                Layout.fillWidth: true; Layout.fillHeight: true
                contentWidth: width; contentHeight: endCol.height
                clip: true
                Column {
                    id: endCol
                    width: parent.width; spacing: 7
                    Repeater {
                        model: st.endingLines || []
                        Text {
                            width: endCol.width
                            wrapMode: Text.Wrap
                            visible: !!modelData.t
                            text: modelData.t || ""
                            font.family: "KaiTi"
                            font.pixelSize: modelData.head ? 21 : 16
                            font.bold: !!modelData.head
                            color: (root.st.ending && root.st.ending.ink) || "#39413c"
                            lineHeight: 1.45
                            opacity: 0
                            Component.onCompleted: opacity = 1
                            Behavior on opacity { NumberAnimation { duration: 550 } }
                        }
                    }
                }
            }
        }
    }
}
