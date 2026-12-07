// 第二章 · 过往（海龟汤）—— blood 风：暗底、血红大字、雾气暗角（克制）。
// 只做呈现与输入：全部状态读 story.state，交互走 story.act(动作, JSON)。
// 汤面逐行浮现：Repeater 只按 facesShown 增量新建行，新行淡入、旧行不重播。
import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

Item {
    id: root
    property var st: story.state || ({})
    property var inputs: ({})
    readonly property string blood: "#d43a2f"
    readonly property string bloodDim: "#b3402f"
    readonly property string bodyInk: "#cf7a63"
    readonly property string faceInk: "#d99a86"
    readonly property string ash: "#a08a7d"
    readonly property string faint: "#6e574e"
    readonly property string gold: "#c99327"
    readonly property string ok: "#7fae5a"
    readonly property string panelEdge: "#5a2d24"

    function act(name, payload) { story.act(name, JSON.stringify(payload || {})) }
    function taskSt(key) { return (st.tasks && st.tasks[key]) ? st.tasks[key] : ({ published: false, done: false, subs: {} }) }
    function subOf(key, pc) { var s = taskSt(key).subs || {}; return s[pc] || null }
    function allDone() {
        var order = st.taskOrder || []
        if (!order.length) return false
        for (var i = 0; i < order.length; i++) if (!taskSt(order[i]).done) return false
        return true
    }

    // ---------- 背景：压暗底图 + 雾气 + 暗角（等待时画面也是活的） ----------
    Image {
        anchors.fill: parent
        source: story.assetsUrl + "chapter2-title-bg.jpg"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.34
    }
    Rectangle { anchors.fill: parent; color: "#070505"; opacity: 0.55 }
    Rectangle {   // 缓慢漂移的雾
        id: fog1
        width: parent.width * 0.7; height: parent.height * 0.44
        radius: width / 2
        color: "#bea89e"; opacity: 0.05
        x: -width * 0.15; y: parent.height * 0.08
        SequentialAnimation on x {
            loops: Animation.Infinite
            NumberAnimation { to: root.width * 0.35; duration: 26000; easing.type: Easing.InOutSine }
            NumberAnimation { to: -fog1.width * 0.15; duration: 26000; easing.type: Easing.InOutSine }
        }
    }
    Rectangle {   // 暗角
        anchors.fill: parent
        gradient: Gradient {
            GradientStop { position: 0.0; color: "#00000000" }
            GradientStop { position: 0.75; color: "#00000000" }
            GradientStop { position: 1.0; color: "#a6000000" }
        }
    }

    // ================= 转场屏（gate） =================
    Item {
        anchors.fill: parent
        visible: st.screen === "gate"
        ColumnLayout {
            anchors.centerIn: parent
            width: Math.min(860, root.width - 60)
            spacing: 26
            Label {
                Layout.alignment: Qt.AlignHCenter
                visible: (st.gateTitle || "") !== ""
                text: st.gateTitle || ""
                font.family: "KaiTi"; font.bold: true; font.pixelSize: 52
                color: root.blood
                style: Text.Raised; styleColor: "#40000000"
                // 血色微光呼吸
                SequentialAnimation on opacity {
                    loops: Animation.Infinite
                    NumberAnimation { to: 0.82; duration: 1700; easing.type: Easing.InOutSine }
                    NumberAnimation { to: 1.0; duration: 1700; easing.type: Easing.InOutSine }
                }
            }
            Rectangle {  // 标题下一滴将落未落的血（克制）
                Layout.alignment: Qt.AlignHCenter
                visible: (st.gateTitle || "") !== ""
                width: 5; radius: 2.5; color: "#8f1610"
                SequentialAnimation on height {
                    loops: Animation.Infinite
                    NumberAnimation { from: 4; to: 20; duration: 3400; easing.type: Easing.InQuad }
                    NumberAnimation { to: 4; duration: 300 }
                }
            }
            Repeater {
                model: st.gateLines || []
                Label {
                    id: gateLineTxt
                    Layout.fillWidth: true
                    horizontalAlignment: Text.AlignHCenter
                    wrapMode: Text.Wrap
                    text: modelData.t
                    font.family: "KaiTi"
                    font.pixelSize: modelData.small ? 20 : 32
                    color: modelData.small ? "#c07a63" : "#e04536"
                    lineHeight: 1.6
                    opacity: 0
                    Component.onCompleted: gateLineAnim.start()
                    NumberAnimation { id: gateLineAnim; target: gateLineTxt; property: "opacity"; to: 1; duration: 900 }
                }
            }
            Button {
                id: gateBtn
                Layout.alignment: Qt.AlignHCenter
                text: st.gateBtn || "继 续"
                font.family: "SimSun"; font.pixelSize: 17; font.bold: true
                leftPadding: 34; rightPadding: 34; topPadding: 12; bottomPadding: 12
                contentItem: Text {
                    text: gateBtn.text; font: gateBtn.font; color: "#efdfae"
                    horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                }
                background: Rectangle {
                    radius: 10; color: "#241a45"; border.color: "#d8b75c"; border.width: 1.5
                    opacity: gateBtn.hovered ? 1 : 0.9
                }
                onClicked: root.act("continue", {})
            }
        }
    }

    // ================= 主界面（soup） =================
    Flickable {
        anchors.fill: parent
        visible: st.screen === "soup"
        contentWidth: width
        contentHeight: mainCol.height + 60
        clip: true
        ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

        ColumnLayout {
            id: mainCol
            width: Math.min(820, root.width - 32)
            x: (root.width - width) / 2
            y: 24
            spacing: 22

            Label {
                Layout.alignment: Qt.AlignHCenter
                text: "第二章 · 过往"
                font.family: "KaiTi"; font.bold: true; font.pixelSize: 32
                color: root.blood
                SequentialAnimation on opacity {
                    loops: Animation.Infinite
                    NumberAnimation { to: 0.85; duration: 1900; easing.type: Easing.InOutSine }
                    NumberAnimation { to: 1.0; duration: 1900; easing.type: Easing.InOutSine }
                }
            }

            // ---------- 队伍栏：点选当前答题人 ----------
            RowLayout {
                Layout.alignment: Qt.AlignHCenter
                spacing: 10
                Repeater {
                    model: st.party || []
                    Button {
                        id: pcBtn
                        property bool on: st.actor === modelData.id
                        text: modelData.name + "  " + modelData.hp + "/" + modelData.max
                        font.pixelSize: 15; font.bold: on
                        leftPadding: 18; rightPadding: 18; topPadding: 7; bottomPadding: 7
                        contentItem: Text {
                            text: pcBtn.text; font: pcBtn.font
                            color: pcBtn.on ? "#ffd9cf" : "#d8a294"
                            horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
                        }
                        background: Rectangle {
                            radius: 10
                            color: pcBtn.on ? "#3d130d" : "#1d100d"
                            border.color: pcBtn.on ? root.blood : "#4a2c24"; border.width: 2
                        }
                        onClicked: root.act("setActor", { pc: modelData.id })
                    }
                }
            }

            // ---------- 汤面：一张卡、全员同看、逐段浮现 ----------
            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: faceCol.height + 56
                color: "#18100eee"; radius: 16
                border.color: root.panelEdge; border.width: 2
                Column {
                    id: faceCol
                    anchors.left: parent.left; anchors.right: parent.right
                    anchors.top: parent.top; anchors.margins: 28
                    spacing: 14
                    Repeater {
                        model: st.facesShown || 0
                        Text {
                            id: faceLineTxt
                            width: faceCol.width
                            wrapMode: Text.Wrap
                            text: (st.faces || [])[index] || ""
                            font.family: "SimSun"; font.pixelSize: 19
                            color: root.faceInk; lineHeight: 1.9
                            opacity: 0
                            Component.onCompleted: opacity = 1
                            Behavior on opacity { NumberAnimation { duration: 850 } }
                        }
                    }
                }
            }

            // ---------- 隐藏任务（主持人发布后才出现答题框） ----------
            Repeater {
                model: st.taskOrder || []
                Rectangle {
                    id: taskCard
                    property string tkey: modelData
                    property var tst: root.taskSt(tkey)
                    Layout.fillWidth: true
                    visible: tst.published || st.persp === "host"
                    Layout.preferredHeight: visible ? taskCol.height + 40 : 0
                    color: "#18100eee"; radius: 16
                    border.color: tst.done ? root.ok : root.bloodDim; border.width: 2
                    opacity: 0
                    Component.onCompleted: { opacity = 1 }
                    Behavior on opacity { NumberAnimation { duration: 450 } }

                    ColumnLayout {
                        id: taskCol
                        anchors.left: parent.left; anchors.right: parent.right
                        anchors.top: parent.top; anchors.margins: 20
                        spacing: 12
                        Label {
                            text: tst.done ? (tst.doneText || "") : (tst.title || "")
                            font.family: "KaiTi"; font.bold: true; font.pixelSize: 21
                            color: tst.done ? root.ok : root.blood
                        }
                        Label {
                            Layout.fillWidth: true; wrapMode: Text.Wrap
                            visible: (tst.desc || "") !== "" && !tst.done
                            text: tst.desc || ""
                            font.pixelSize: 15; color: root.faceInk; lineHeight: 1.8
                        }
                        // 三人作答状态行
                        Repeater {
                            model: st.party || []
                            RowLayout {
                                property var sub: root.subOf(taskCard.tkey, modelData.id)
                                visible: taskCard.tst.published && !taskCard.tst.done
                                spacing: 10
                                Label { text: modelData.name; font.pixelSize: 15; font.bold: true; color: "#e0a090"; Layout.preferredWidth: 76 }
                                Label {
                                    visible: sub !== null && sub.verdict === "wait"
                                    text: "已提交"; font.pixelSize: 14; color: root.faint
                                }
                                Label {
                                    visible: sub !== null && sub.verdict === "right"
                                    text: "对"; font.pixelSize: 15; font.bold: true; color: root.ok
                                }
                                Label {
                                    visible: sub !== null && sub.verdict === "wrong"
                                    text: "答案错误"; font.pixelSize: 15; font.bold: true; color: "#ff5a47"
                                }
                            }
                        }
                        // 当前答题人的输入行（判错可重填；wait/right 时锁定）
                        RowLayout {
                            property var mySub: root.subOf(taskCard.tkey, st.actor)
                            visible: taskCard.tst.published && !taskCard.tst.done
                                     && (mySub === null || mySub.verdict === "wrong")
                            Layout.fillWidth: true
                            spacing: 10
                            TextField {
                                id: ansField
                                Layout.fillWidth: true
                                placeholderText: ""
                                font.pixelSize: 16; color: "#f0d5cb"
                                background: Rectangle { radius: 11; color: "#120806"; border.color: "#4a2c24"; border.width: 2 }
                                onTextChanged: { var m = Object.assign({}, root.inputs); m[taskCard.tkey] = text; root.inputs = m }
                            }
                            Button {
                                id: subBtn
                                text: "提交"
                                font.pixelSize: 16; font.bold: true
                                leftPadding: 24; rightPadding: 24; topPadding: 10; bottomPadding: 10
                                contentItem: Text { text: subBtn.text; font: subBtn.font; color: "#ffd9cf"; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                                background: Rectangle { radius: 11; color: "#3d130d"; border.color: root.blood; border.width: 2 }
                                onClicked: root.act("submit", { task: taskCard.tkey, text: ansField.text })
                            }
                        }
                        Label {
                            property var mySub2: root.subOf(taskCard.tkey, st.actor)
                            visible: taskCard.tst.published && !taskCard.tst.done && mySub2 !== null && mySub2.verdict !== "wrong"
                            text: mySub2 ? mySub2.text : ""
                            font.pixelSize: 16; color: "#e8c4b8"
                        }
                    }
                }
            }

            // ---------- 揭晓 ----------
            Repeater {
                model: st.reveals || []
                Rectangle {
                    id: revCard
                    Layout.fillWidth: true
                    Layout.preferredHeight: revCol.height + 44
                    color: "#1a0a08e6"; radius: 16
                    border.color: root.bloodDim; border.width: 2
                    opacity: 0
                    Component.onCompleted: opacity = 1
                    Behavior on opacity { NumberAnimation { duration: 600 } }
                    Column {
                        id: revCol
                        anchors.left: parent.left; anchors.right: parent.right
                        anchors.top: parent.top; anchors.margins: 22
                        spacing: 10
                        Text {
                            text: modelData.title
                            font.family: "KaiTi"; font.bold: true; font.pixelSize: 21; color: "#ff8d7d"
                        }
                        Repeater {
                            model: modelData.lines || []
                            Text {
                                width: revCol.width
                                wrapMode: Text.Wrap
                                text: modelData
                                font.family: "SimSun"; font.pixelSize: 17
                                color: root.faceInk; lineHeight: 1.85
                            }
                        }
                    }
                }
            }

            // ---------- 汤底 ----------
            Rectangle {
                Layout.fillWidth: true
                visible: (st.truth || "") !== ""
                Layout.preferredHeight: visible ? truthCol.height + 44 : 0
                color: "#1a0a08e6"; radius: 16
                border.color: root.gold; border.width: 2
                Column {
                    id: truthCol
                    anchors.left: parent.left; anchors.right: parent.right
                    anchors.top: parent.top; anchors.margins: 22
                    spacing: 10
                    Text { text: st.truthTitle || "汤底"; font.family: "KaiTi"; font.bold: true; font.pixelSize: 22; color: "#ff8d7d" }
                    Text {
                        width: truthCol.width; wrapMode: Text.Wrap
                        text: st.truth || ""
                        font.family: "SimSun"; font.pixelSize: 17; color: root.faceInk; lineHeight: 1.85
                    }
                }
            }
            Button {
                id: contBtn
                Layout.alignment: Qt.AlignHCenter
                visible: st.canContinue === true
                text: "继 续"
                font.family: "SimSun"; font.pixelSize: 17; font.bold: true
                leftPadding: 34; rightPadding: 34; topPadding: 12; bottomPadding: 12
                contentItem: Text { text: contBtn.text; font: contBtn.font; color: "#efdfae"; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                background: Rectangle { radius: 10; color: "#241a45"; border.color: "#d8b75c"; border.width: 1.5 }
                onClicked: root.act("continue", {})
            }

            // ---------- 系统记录 ----------
            ListView {
                Layout.fillWidth: true
                Layout.preferredHeight: Math.min(150, contentHeight)
                model: story.logModel
                clip: true
                delegate: Text {
                    width: ListView.view.width
                    wrapMode: Text.Wrap
                    text: model.text || ""
                    font.pixelSize: 14
                    color: model.cls === "good" ? root.ok : (model.cls === "bad" ? "#ff5a47" : root.ash)
                }
            }

            // ================= 主持人面板（仅 host 视角） =================
            Rectangle {
                Layout.fillWidth: true
                visible: st.persp === "host"
                Layout.preferredHeight: visible ? hostCol.height + 40 : 0
                color: "#0e0806f0"; radius: 16
                border.color: "#6e3a2e"; border.width: 2
                ColumnLayout {
                    id: hostCol
                    anchors.left: parent.left; anchors.right: parent.right
                    anchors.top: parent.top; anchors.margins: 20
                    spacing: 14
                    Label { text: "主持人"; font.pixelSize: 16; font.bold: true; color: "#ff8d7d" }

                    // 宣读稿
                    Repeater {
                        model: st.hostRead || []
                        Column {
                            Layout.fillWidth: true
                            spacing: 4
                            Text { text: modelData.t; font.bold: true; font.pixelSize: 15; color: "#f0c0b2" }
                            Text { width: hostCol.width - 4; wrapMode: Text.Wrap; text: modelData.p; font.pixelSize: 14; color: "#c9a08f"; lineHeight: 1.8 }
                            Text { width: hostCol.width - 4; wrapMode: Text.Wrap; visible: (modelData.note || "") !== ""; text: modelData.note || ""; font.pixelSize: 13; color: root.ash; lineHeight: 1.8 }
                        }
                    }

                    // 发布按钮
                    RowLayout {
                        spacing: 10
                        Repeater {
                            model: st.taskOrder || []
                            Button {
                                id: pubBtn
                                property var tst: root.taskSt(modelData)
                                enabled: !tst.published && !tst.done
                                text: "发布 · " + (tst.title || modelData)
                                font.pixelSize: 14; font.bold: true
                                leftPadding: 14; rightPadding: 14; topPadding: 8; bottomPadding: 8
                                contentItem: Text { text: pubBtn.text; font: pubBtn.font; color: pubBtn.enabled ? "#f0c0b2" : root.faint; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                                background: Rectangle { radius: 10; color: "#241210"; border.color: tst.done ? root.ok : "#6e3a2e"; border.width: 2; opacity: pubBtn.enabled ? 1 : 0.45 }
                                onClicked: root.act("publish", { task: modelData })
                            }
                        }
                    }

                    // 判定区：每人答案原文 + 判对/判错
                    Repeater {
                        model: st.taskOrder || []
                        ColumnLayout {
                            id: judgeCol
                            property string tkey: modelData
                            property var tst: root.taskSt(tkey)
                            visible: tst.published && !tst.done
                            Layout.fillWidth: true
                            spacing: 6
                            Label { text: tst.title || ""; font.pixelSize: 15; font.bold: true; color: "#f0c0b2" }
                            Repeater {
                                model: st.party || []
                                RowLayout {
                                    property var sub: root.subOf(judgeCol.tkey, modelData.id)
                                    spacing: 10
                                    Label { text: modelData.name; font.pixelSize: 14; color: "#e0a090"; Layout.preferredWidth: 70 }
                                    Label {
                                        Layout.fillWidth: true; wrapMode: Text.Wrap
                                        text: sub ? sub.text : "——"
                                        font.pixelSize: 15; color: "#f0d5cb"
                                    }
                                    Button {
                                        id: rightBtn
                                        visible: sub !== null && sub.verdict === "wait"
                                        text: "判对"; font.pixelSize: 14; font.bold: true
                                        leftPadding: 14; rightPadding: 14; topPadding: 6; bottomPadding: 6
                                        contentItem: Text { text: rightBtn.text; font: rightBtn.font; color: "#cfe3b0"; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                                        background: Rectangle { radius: 8; color: "#180a07"; border.color: "#5f7a45"; border.width: 1.5 }
                                        onClicked: root.act("judge", { task: judgeCol.tkey, pc: modelData.id, right: true })
                                    }
                                    Button {
                                        id: wrongBtn
                                        visible: sub !== null && sub.verdict === "wait"
                                        text: "判错"; font.pixelSize: 14; font.bold: true
                                        leftPadding: 14; rightPadding: 14; topPadding: 6; bottomPadding: 6
                                        contentItem: Text { text: wrongBtn.text; font: wrongBtn.font; color: "#ff9d8d"; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                                        background: Rectangle { radius: 8; color: "#180a07"; border.color: root.blood; border.width: 1.5 }
                                        onClicked: root.act("judge", { task: judgeCol.tkey, pc: modelData.id, right: false })
                                    }
                                }
                            }
                        }
                    }

                    // 汤底宣读
                    Button {
                        id: truthBtn
                        enabled: root.allDone() && (st.truth || "") === ""
                        text: "宣读汤底"
                        font.pixelSize: 15; font.bold: true
                        leftPadding: 20; rightPadding: 20; topPadding: 9; bottomPadding: 9
                        contentItem: Text { text: truthBtn.text; font: truthBtn.font; color: truthBtn.enabled ? "#f0c0b2" : root.faint; horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter }
                        background: Rectangle { radius: 10; color: "#241210"; border.color: "#6e3a2e"; border.width: 2; opacity: truthBtn.enabled ? 1 : 0.45 }
                        onClicked: root.act("truth", {})
                    }

                    // 速查
                    Column {
                        Layout.fillWidth: true
                        spacing: 8
                        Text { width: hostCol.width; wrapMode: Text.Wrap; text: (st.hostRef || {}).rules || ""; font.pixelSize: 14; color: "#c9a08f"; lineHeight: 1.9 }
                        Text { width: hostCol.width; wrapMode: Text.Wrap; text: (st.hostRef || {}).common || ""; font.pixelSize: 14; color: "#c9a08f"; lineHeight: 1.9 }
                        Repeater {
                            model: st.party || []
                            Text {
                                width: hostCol.width; wrapMode: Text.Wrap
                                text: modelData.name + "：" + (((st.hostRef || {}).byPc || {})[modelData.id] || "")
                                font.pixelSize: 14; color: "#c9a08f"; lineHeight: 1.9
                            }
                        }
                        Text { width: hostCol.width; wrapMode: Text.Wrap; text: (st.hostRef || {}).taskGuide || ""; font.pixelSize: 14; color: "#c9a08f"; lineHeight: 1.9 }
                        Text { width: hostCol.width; wrapMode: Text.Wrap; text: (st.hostRef || {}).callbacks || ""; font.pixelSize: 14; color: "#c9a08f"; lineHeight: 1.9 }
                    }
                }
            }
        }
    }
}
